import { readFile, readdir, mkdir, writeFile, rm } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { deflateRawSync, deflateSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error('Expected a stable semantic version');
const base = JSON.parse(await readFile(join(root, 'extension/manifest.json'), 'utf8'));
if (base.version !== version) throw Error('Package and manifest versions differ');
const dist = join(root, 'dist');
// Only this project's generated output directory may be replaced.
if (relative(root, dist) !== 'dist') throw Error('Unsafe output directory');
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
async function files(dir, prefix = '') {
  const found = [];
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    if (entry.isSymbolicLink()) throw Error('Symlinks are not allowed in extension packages');
    const name = prefix + entry.name;
    if (entry.isDirectory()) found.push(...await files(join(dir, entry.name), `${name}/`));
    else if (entry.isFile() && /\.(?:js|html|css|svg|png|json)$/.test(name)) found.push({ name, data: await readFile(join(dir, entry.name)) });
    else throw Error(`Unexpected extension file: ${name}`);
  }
  return found;
}
const source = await files(join(root, 'extension'));
const allowed = new Set(['background.js','content.js','manifest.json','core/policy.js','core/store.js','core/collector.js','dashboard/index.html','dashboard/privacy.html','dashboard/styles.css','dashboard/app.js','icons/icon.svg']);
for (const file of source) {
  if (!allowed.has(file.name)) throw Error(`File is not on the reviewed release allowlist: ${file.name}`);
  if (!file.name.endsWith('.png')) file.data = Buffer.from(file.data.toString('utf8').replace(/\r\n/g, '\n'));
}
const table = Array.from({ length: 256 }, (_, n) => { let x = n; for (let bit = 0; bit < 8; bit++) x = (x >>> 1) ^ ((x & 1) ? 0xedb88320 : 0); return x >>> 0; });
function crc32(data) { let crc = 0xffffffff; for (const byte of data) crc = table[(crc ^ byte) & 255] ^ (crc >>> 8); return (crc ^ 0xffffffff) >>> 0; }
function zip(entries) {
  const locals = [], central = []; let offset = 0;
  for (const { name, data } of entries) {
    const filename = Buffer.from(name), compressed = deflateRawSync(data, { level: 9 }), crc = crc32(data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x800, 6); local.writeUInt16LE(8, 8); local.writeUInt16LE(33, 12); local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(filename.length, 26);
    locals.push(local, filename, compressed);
    const header = Buffer.alloc(46); header.writeUInt32LE(0x02014b50, 0); header.writeUInt16LE(20, 4); header.writeUInt16LE(20, 6); header.writeUInt16LE(0x800, 8); header.writeUInt16LE(8, 10); header.writeUInt16LE(33, 14); header.writeUInt32LE(crc, 16); header.writeUInt32LE(compressed.length, 20); header.writeUInt32LE(data.length, 24); header.writeUInt16LE(filename.length, 28); header.writeUInt32LE(offset, 42);
    central.push(header, filename); offset += local.length + filename.length + compressed.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
function png(size) {
  const chunk = (type, data) => { const name = Buffer.from(type), out = Buffer.alloc(data.length + 12); out.writeUInt32BE(data.length); name.copy(out, 4); data.copy(out, 8); out.writeUInt32BE(crc32(Buffer.concat([name, data])), data.length + 8); return out; };
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const p = y * (size * 4 + 1) + 1 + x * 4, u = x / size, v = y / size;
    const mark = u > .27 && u < .42 && v > .2 && v < .8 || u > .27 && u < .75 && v > .2 && v < .34 || u > .27 && u < .66 && v > .44 && v < .58;
    rows[p] = mark ? 224 : 19; rows[p + 1] = mark ? 242 : 37; rows[p + 2] = mark ? 210 : 34; rows[p + 3] = 255;
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const hashes = [];
const license = Buffer.from((await readFile(join(root, 'LICENSE'), 'utf8')).replace(/\r\n/g, '\n'));
const bundleEntries = [{ name: 'INSTALL.md', data: Buffer.from((await readFile(join(root, 'docs/INSTALL.md'), 'utf8')).replace(/\r\n/g, '\n')) }];
for (const browser of ['chromium', 'firefox']) {
  const manifest = structuredClone(base);
  manifest.icons = { 16: 'icons/icon16.png', 48: 'icons/icon48.png', 128: 'icons/icon128.png' };
  manifest.action.default_icon = manifest.icons;
  if (browser === 'chromium') { delete manifest.background.scripts; delete manifest.browser_specific_settings; }
  else { delete manifest.background.service_worker; delete manifest.minimum_chrome_version; }
  const entries = source.filter(file => file.name !== 'manifest.json' && !/^icons\/icon(?:16|48|128)\.png$/.test(file.name));
  entries.push({ name: 'LICENSE', data: license });
  entries.push({ name: 'manifest.json', data: Buffer.from(JSON.stringify(manifest, null, 2) + '\n') });
  for (const size of [16, 48, 128]) entries.push({ name: `icons/icon${size}.png`, data: png(size) });
  entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const folder = join(dist, browser); await mkdir(folder, { recursive: true });
  for (const entry of entries) { const target = join(folder, entry.name); await mkdir(resolve(target, '..'), { recursive: true }); await writeFile(target, entry.data); }
  const name = `fab-free-collector-${version}-${browser}.zip`, archive = zip(entries);
  await writeFile(join(dist, name), archive);
  hashes.push(`${createHash('sha256').update(archive).digest('hex')}  ${name}`);
  bundleEntries.push(...entries.map(entry => ({ name: `${browser}/${entry.name}`, data: entry.data })));
  console.log(`${name}: ${archive.length} bytes, ${entries.length} files`);
}
bundleEntries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
const bundleName = `fab-free-collector-${version}.zip`, bundle = zip(bundleEntries);
await writeFile(join(dist, bundleName), bundle);
hashes.push(`${createHash('sha256').update(bundle).digest('hex')}  ${bundleName}`);
console.log(`${bundleName}: ${bundle.length} bytes, ${bundleEntries.length} files`);
await writeFile(join(dist, 'SHA256SUMS'), hashes.join('\n') + '\n');
