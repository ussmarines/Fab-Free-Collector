import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, mkdtemp, copyFile, rm } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { inflateRawSync } from 'node:zlib';
const root=resolve(import.meta.dirname,'..');
const {version}=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
function zipEntries(zip){
  const entries=new Map();let cursor=0;
  while(zip.readUInt32LE(cursor)===0x04034b50){
    const length=zip.readUInt32LE(cursor+18),nameLength=zip.readUInt16LE(cursor+26),extra=zip.readUInt16LE(cursor+28);
    const name=zip.subarray(cursor+30,cursor+30+nameLength).toString('utf8');const start=cursor+30+nameLength+extra;
    assert.ok(!entries.has(name),'duplicate archive entry');
    entries.set(name,inflateRawSync(zip.subarray(start,start+length)));cursor=start+length;
  }
  return entries;
}
test('release packages are reproducible and reject an unreviewed browser export', async()=>{
  const scratch=join(root,'.local');await mkdir(scratch,{recursive:true});
  const dir=await mkdtemp(join(scratch,'build-test-'));
  try{
    await mkdir(join(dir,'tools'),{recursive:true});await copyFile(join(root,'tools/build.mjs'),join(dir,'tools/build.mjs'));
    await writeFile(join(dir,'package.json'),JSON.stringify({version}));
    await copyFile(join(root,'LICENSE'),join(dir,'LICENSE'));
    await mkdir(join(dir,'docs'),{recursive:true});await copyFile(join(root,'docs/INSTALL.md'),join(dir,'docs/INSTALL.md'));
    await mkdir(join(dir,'extension'),{recursive:true});
    await copyFile(join(root,'extension/manifest.json'),join(dir,'extension/manifest.json'));
    for(const file of ['background.js','content.js','core/policy.js','core/store.js','core/collector.js','dashboard/index.html','dashboard/privacy.html','dashboard/styles.css','dashboard/app.js','icons/icon.svg']){
      await mkdir(resolve(dir,'extension',file,'..'),{recursive:true});
      await writeFile(join(dir,'extension',file),file.endsWith('.js')?'/* Synthetic package fixture */\r\n':'Synthetic fixture\r\n');
    }
    const build=()=>spawnSync(process.execPath,[join(dir,'tools/build.mjs')],{cwd:dir,encoding:'utf8'});
    assert.equal(build().status,0);const first=await readFile(join(dir,'dist/SHA256SUMS'),'utf8');
    assert.equal(build().status,0);assert.equal(await readFile(join(dir,'dist/SHA256SUMS'),'utf8'),first);
    const zip=await readFile(join(dir,`dist/fab-free-collector-${version}-chromium.zip`));
    const entries=zipEntries(zip);
    assert.equal(entries.size,15);assert.deepEqual([...entries.keys()].filter(name=>name.endsWith('.json')),['manifest.json']);
    assert.equal(entries.get('LICENSE').toString('utf8'),(await readFile(join(root,'LICENSE'),'utf8')).replace(/\r\n/g,'\n'));
    assert.match(entries.get('LICENSE').toString('utf8'),/Copyright \(c\) 2026 ussmarines/);
    const manifest=JSON.parse(entries.get('manifest.json').toString('utf8'));
    assert.equal(manifest.version,version);assert.ok(!manifest.browser_specific_settings);
    assert.equal(manifest.incognito,'not_allowed');assert.ok(entries.has('dashboard/privacy.html'));
    assert.ok(!entries.get('background.js').includes(Buffer.from('\r\n')));
    const bundle=zipEntries(await readFile(join(dir,`dist/fab-free-collector-${version}.zip`)));
    assert.equal(bundle.size,31);assert.ok(bundle.has('INSTALL.md'));
    for(const browser of ['chromium','firefox']){
      assert.equal(bundle.get(browser+'/LICENSE').toString('utf8'),entries.get('LICENSE').toString('utf8'));
      const m=JSON.parse(bundle.get(browser+'/manifest.json').toString('utf8'));
      assert.equal(m.version,version);
      assert.equal(Boolean(m.background.service_worker),browser==='chromium');
      assert.equal(Boolean(m.background.scripts),browser==='firefox');
    }
    assert.equal(first.trim().split('\n').length,3);
    await writeFile(join(dir,'extension/cookies.json'),'Synthetic browser export: must never be shipped');
    const denied=build();assert.notEqual(denied.status,0);assert.match(denied.stderr,/reviewed release allowlist/);
  }finally{if(!relative(scratch,dir).startsWith('..'))await rm(dir,{recursive:true,force:true});}
});
