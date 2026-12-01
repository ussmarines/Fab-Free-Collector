import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, mkdtemp, copyFile, rm } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { inflateRawSync } from 'node:zlib';
const root=resolve(import.meta.dirname,'..');
test('release packages are reproducible and reject an unreviewed browser export', async()=>{
  const scratch=join(root,'.local');await mkdir(scratch,{recursive:true});
  const dir=await mkdtemp(join(scratch,'build-test-'));
  try{
    await mkdir(join(dir,'tools'),{recursive:true});await copyFile(join(root,'tools/build.mjs'),join(dir,'tools/build.mjs'));
    await writeFile(join(dir,'package.json'),JSON.stringify({version:'0.1.0'}));
    await mkdir(join(dir,'extension'),{recursive:true});
    await copyFile(join(root,'extension/manifest.json'),join(dir,'extension/manifest.json'));
    for(const file of ['background.js','content.js','core/policy.js','core/store.js','core/collector.js','dashboard/index.html','dashboard/styles.css','dashboard/app.js','icons/icon.svg']){
      await mkdir(resolve(dir,'extension',file,'..'),{recursive:true});
      await writeFile(join(dir,'extension',file),file.endsWith('.js')?'/* Synthetic package fixture */\r\n':'Synthetic fixture\r\n');
    }
    const build=()=>spawnSync(process.execPath,[join(dir,'tools/build.mjs')],{cwd:dir,encoding:'utf8'});
    assert.equal(build().status,0);const first=await readFile(join(dir,'dist/SHA256SUMS'),'utf8');
    assert.equal(build().status,0);assert.equal(await readFile(join(dir,'dist/SHA256SUMS'),'utf8'),first);
    const zip=await readFile(join(dir,'dist/fab-free-collector-0.1.0-chromium.zip'));
    const entries=new Map();let cursor=0;
    while(zip.readUInt32LE(cursor)===0x04034b50){
      const length=zip.readUInt32LE(cursor+18),nameLength=zip.readUInt16LE(cursor+26),extra=zip.readUInt16LE(cursor+28);
      const name=zip.subarray(cursor+30,cursor+30+nameLength).toString('utf8');const start=cursor+30+nameLength+extra;
      entries.set(name,inflateRawSync(zip.subarray(start,start+length)));cursor=start+length;
    }
    assert.equal(entries.size,13);assert.deepEqual([...entries.keys()].filter(name=>name.endsWith('.json')),['manifest.json']);
    const manifest=JSON.parse(entries.get('manifest.json').toString('utf8'));
    assert.equal(manifest.version,'0.1.0');assert.ok(!manifest.browser_specific_settings);
    assert.ok(!entries.get('background.js').includes(Buffer.from('\r\n')));
    await writeFile(join(dir,'extension/cookies.json'),'Synthetic browser export: must never be shipped');
    const denied=build();assert.notEqual(denied.status,0);assert.match(denied.stderr,/reviewed release allowlist/);
  }finally{if(!relative(scratch,dir).startsWith('..'))await rm(dir,{recursive:true,force:true});}
});
