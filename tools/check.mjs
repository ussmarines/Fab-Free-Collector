import { readdir, readFile } from 'node:fs/promises';
import { join, resolve, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
const root = resolve(import.meta.dirname, '..');
const errors = [];
async function walk(dir) {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'dist', '.local', '.codex', 'graphify-out'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) { errors.push(`Unexpected symlink: ${relative(root, path)}`); continue; }
    if (entry.isDirectory()) found.push(...await walk(path)); else found.push(path);
  }
  return found;
}
const secretPatterns = [
  /gh[pousr]_[A-Za-z0-9]{30,}/,
  /github_pat_[A-Za-z0-9_]{50,}/,
  /sk-(?:proj-)?[A-Za-z0-9_-]{24,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:Authorization|authorization)["']?\s*[:=]\s*["'](?:Bearer|Basic) [A-Za-z0-9+/_.=-]{20,}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/
];
for (const path of await walk(root)) {
  if (!/\.(?:[cm]?js|json|md|ya?ml|html|css|svg|txt)$/.test(path)) continue;
  const source = await readFile(path, 'utf8'), name = relative(root, path).replaceAll('\\', '/');
  if (/\.[cm]?js$/.test(path)) {
    const result = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
    if (result.status !== 0) errors.push(`JavaScript syntax: ${name}`);
  }
  if (secretPatterns.some(pattern => pattern.test(source))) errors.push(`Potential secret in ${name}; inspect privately (value omitted).`);
  if (/^extension\/.*\.js$/.test(name) && /\beval\s*\(|\bnew\s+Function\s*\(|\.innerHTML\s*=|\.outerHTML\s*=/.test(source)) errors.push(`Unsafe executable/HTML sink: ${name}`);
  let networkSource = source.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
  if (name === 'extension/dashboard/index.html') {
    // This is a user-clicked navigation link, not an extension network permission or request.
    networkSource = networkSource.replace(/href="https:\/\/www\.paypal\.com\/paypalme\/ussmarinesdot"/g, 'href="reviewed-donation-navigation"');
  }
  if (/^extension\//.test(name) && /https?:\/\/(?!www\.fab\.com(?:\/|["']))/.test(networkSource)) errors.push(`Unexpected remote URL in extension: ${name}`);
}
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const manifest = JSON.parse(await readFile(join(root, 'extension/manifest.json'), 'utf8'));
assert.equal(pkg.version, manifest.version);
assert.deepEqual([...manifest.permissions].sort(), ['alarms', 'storage']);
assert.deepEqual(manifest.host_permissions, ['https://www.fab.com/*']);
assert.equal(manifest.incognito, 'not_allowed');
assert.deepEqual([...manifest.browser_specific_settings.gecko.data_collection_permissions.required].sort(), ['authenticationInfo', 'websiteActivity', 'websiteContent']);
assert.ok(!manifest.externally_connectable);
assert.ok(!manifest.web_accessible_resources);
assert.ok(!manifest.content_security_policy.extension_pages.includes('unsafe-'));
assert.ok(!pkg.dependencies || Object.keys(pkg.dependencies).length === 0);
const tracked = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' });
if (tracked.status === 0) for (const path of tracked.stdout.split('\0').filter(Boolean)) {
  if (/(?:^|\/)(?:\.env(?:\.|$)|\.local\/|browser-profile\/|cookies\.json|storage-state\.json)|\.(?:har|pem|pfx|p12|key)$/.test(path)) errors.push(`Private artifact tracked: ${path}`);
}
if (errors.length) { for (const error of errors) console.error(error); process.exitCode = 1; }
else console.log('PASS: source syntax, zero production dependencies, permissions, executable sinks and secret-pattern boundaries');
