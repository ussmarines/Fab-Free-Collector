// Optional native Firefox extension proof. No Fab page or real account is used.
// node tools/firefox-runtime-smoke.mjs --web-ext-module /path/to/web-ext/index.js [--firefox /path/to/firefox]
// Uses web-ext's official module API and Firefox's local RDP actor protocol:
// https://extensionworkshop.com/documentation/develop/web-ext-command-reference/
// https://firefox-source-docs.mozilla.org/devtools/backend/protocol.html
import assert from 'node:assert/strict';
import net from 'node:net';
import {EventEmitter} from 'node:events';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values} = parseArgs({options: {'web-ext-module': {type:'string'}, firefox: {type:'string'}}});
if (!values['web-ext-module']) throw Error('Pass --web-ext-module pointing to an installed official web-ext/index.js');
const root = resolve(import.meta.dirname, '..');
const {default:webExt} = await import(pathToFileURL(resolve(values['web-ext-module'])).href);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// Only one request per actor is outstanding. Asynchronous target/evaluation events
// are separate packets, and must never accidentally satisfy a request promise.
class Rdp extends EventEmitter {
  constructor(socket) {
    super(); this.socket=socket; this.buffer=Buffer.alloc(0); this.pending=new Map(); this.events=[];
    socket.on('data', data => {
      try { this.read(data); } catch(error) { this.fail(error); socket.destroy(); }
    });
    socket.on('error', error => this.fail(error));
    socket.on('close', () => this.fail(Error('Firefox debugger disconnected')));
  }
  fail(error) {
    for (const task of this.pending.values()) { clearTimeout(task.timer); task.reject(error); }
    this.pending.clear(); this.emit('failure', error);
  }
  static async connect(port) {
    const client = new Rdp(net.createConnection({host:'127.0.0.1', port}));
    await client.wait(packet => packet.from === 'root'); return client;
  }
  read(data) {
    this.buffer=Buffer.concat([this.buffer,data]);
    if (this.buffer.length > 8*1024*1024) throw Error('Oversized debugger response');
    while (true) {
      const separator=this.buffer.indexOf(58); if (separator<0) return;
      const length=Number(this.buffer.subarray(0,separator).toString());
      if (!Number.isSafeInteger(length) || length<0 || length>8*1024*1024) throw Error('Invalid debugger packet');
      if (this.buffer.length<separator+1+length) return;
      const packet=JSON.parse(this.buffer.subarray(separator+1,separator+1+length).toString());
      this.buffer=this.buffer.subarray(separator+1+length);
      const task=!packet.type && this.pending.get(packet.from);
      if (task) {
        this.pending.delete(packet.from); clearTimeout(task.timer);
        if (packet.error) task.reject(Error(`${packet.error}: ${packet.message}`)); else task.resolve(packet);
      } else {
        this.events.push(packet);
        if (this.events.length>2000) this.events.shift();
        this.emit('packet',packet);
      }
    }
  }
  request(to,type,fields={}) {
    if (this.pending.has(to)) throw Error('Concurrent debugger actor request');
    return new Promise((resolve,reject) => {
      const timer=setTimeout(() => { this.pending.delete(to); reject(Error(`Debugger timeout: ${type}`)); },10000);
      this.pending.set(to,{resolve,reject,timer});
      const data=Buffer.from(JSON.stringify({to,type,...fields}));
      this.socket.write(Buffer.concat([Buffer.from(`${data.length}:`),data]));
    });
  }
  wait(predicate) {
    const previous=this.events.find(predicate); if (previous) return Promise.resolve(previous);
    return new Promise((resolve,reject) => {
      const finish=(error,packet) => { clearTimeout(timer); this.off('packet',listener); this.off('failure',failure); error ? reject(error) : resolve(packet); };
      const listener=packet => { if (predicate(packet)) finish(null,packet); };
      const failure=error => finish(error);
      const timer=setTimeout(() => finish(Error('Debugger event timeout')),10000);
      this.on('packet',listener); this.on('failure',failure);
    });
  }
  async evaluate(actor,text) {
    const response=await this.request(actor,'evaluateJSAsync',{text});
    const event=await this.wait(packet => packet.type==='evaluationResult' && packet.resultID===response.resultID);
    if (event.hasException || event.exceptionMessage) throw Error(`Fixture evaluation: ${event.exceptionMessage}`);
    assert.equal(typeof event.result,'string','Fixture results must be small JSON strings');
    return JSON.parse(event.result);
  }
  close() { this.fail(Error('Debugger closed')); this.socket.destroy(); }
}

// Evaluated only in the installed extension's own isolated test background.
// Replacing every tab operation prevents both Fab navigation and content-script
// requests. Unexpected paths fail the fixture instead of reaching a network.
function installFixture() {
  const uid='c6f6bf49-5311-4cbf-a2e4-db3f63b1256e', bundle='c6f6bf49-5311-4cbf-a2e4-db3f63b1256f';
  const promo='c6f6bf49-5311-4cbf-a2e4-db3f63b12570', seller='45ea3429-f62c-4f17-aa15-5bb9dfcd0079';
  const proof=globalThis.__ffcNativeSmoke={owned:false,writes:0,counts:0,requests:0};
  globalThis.fetch=() => { throw Error('Fixture forbids background network'); };
  const tab={id:123456,url:'https://www.fab.com/sellers/Quixel%20Megascans#ffc-work',active:false};
  const rows=[{uid,title:'Synthetic ordinary',listingType:'3d-model'}, {uid:bundle,title:'Synthetic bundle',listingType:'bundle'}, {uid:promo,title:'Synthetic promotion',listingType:'3d-model'}];
  const replace=(name,value) => Object.defineProperty(browser.tabs,name,{configurable:true,value});
  replace('query',async()=>[tab]); replace('get',async id => { if(id!==tab.id) throw Error('Unexpected tab'); return tab; });
  replace('create',async()=>{throw Error('Fixture forbids tab creation');});
  replace('update',async()=>{throw Error('Fixture forbids tab updates');});
  replace('sendMessage',async(id,message)=>{
    if(id!==tab.id || message.type!=='FFC_REQUEST' || !FFC.policy.validRequest(message.request)) throw Error('Unexpected fixture request');
    const request=message.request, url=new URL(request.path,'https://www.fab.com'); proof.requests++;
    let json;
    if (url.pathname==='/i/users/me') json={uid:'synthetic-native-firefox-account',isAnonymous:false};
    else if (url.pathname==='/i/listings/search') {
      if(url.searchParams.get('count')==='0') { proof.counts++; json={aggregations:{listingType:{othersCount:0,buckets:{'3d-model':{docCount:proof.counts===1?3:2},bundle:{docCount:1}}}}}; }
      else json={results:rows.map(row=>({...row,user:{uid:seller}})),cursors:{next:null}};
    } else if (url.pathname.startsWith('/i/users/me/listings-states')) {
      const state=id=>({uid:id,acquired:id===uid&&proof.owned,ownership:id===uid&&proof.owned?[{slug:'personal'}]:null});
      json=url.search ? url.searchParams.getAll('listing_ids').map(state) : state(url.pathname.split('/').at(-1));
    } else if (request.method==='POST') {
      if(url.pathname!==`/i/listings/${uid}/add-to-library` || proof.counts!==2 || proof.writes!==0) throw Error('Unsafe or duplicate fixture write');
      proof.owned=true; proof.writes++; json={};
    } else {
      const row=rows.find(row=>url.pathname===`/i/listings/${row.uid}`); if(!row) throw Error('Unmocked fixture path');
      json={...row,user:{uid:seller},licenses:[{slug:'personal',offerId:'e6efacc62f0944aabbaaee03df960d78',priceTier:{price:row.uid===promo?49.99:0,discountedPrice:row.uid===promo?0:null,currencyCode:'EUR'}}]};
    }
    return {ok:true,result:{status:200,json,retryAfter:null}};
  });
  return {installed:true};
}

let runner,client;
try {
  runner=await webExt.cmd.run({sourceDir:resolve(root,'dist/firefox'),...(values.firefox?{firefox:values.firefox}:{}),
    noReload:true,noInput:true,startUrl:['about:blank'],args:['-headless']},{shouldExitProgram:false});
  client=await Rdp.connect(runner.extensionRunners[0].runningInfo.debuggerPort);
  const {addons}=await client.request('root','listAddons');
  const addon=addons.find(item=>item.id==='fab-free-collector@ussmarines.github.io');
  assert.ok(addon?.temporarilyInstalled && addon.debuggable,'Expected actual temporary Firefox extension');
  assert.deepEqual(addon.warnings,[]);
  const watcher=await client.request(addon.actor,'getWatcher',{isServerTargetSwitchingEnabled:true});
  await client.request(watcher.actor,'watchTargets',{targetType:'frame'});
  const background=(await client.wait(packet=>packet.type==='target-available-form' && packet.target.url?.endsWith('/_generated_background_page.html'))).target;
  const dashboard=(await client.wait(packet=>packet.type==='target-available-form' && packet.target.url?.endsWith('/dashboard/index.html'))).target;
  assert.deepEqual(await client.evaluate(background.consoleActor,`JSON.stringify((${installFixture})())`),{installed:true});
  const command=async message=>{
    await client.evaluate(dashboard.consoleActor,`globalThis.__ffcNativeReply=null;browser.runtime.sendMessage(${JSON.stringify(message)}).then(value=>{globalThis.__ffcNativeReply=value},()=>{globalThis.__ffcNativeReply={ok:false,error:'MESSAGE_FAILED'}});JSON.stringify({sent:true})`);
    for(let i=0;i<100;i++) {
      const value=await client.evaluate(dashboard.consoleActor,'JSON.stringify(globalThis.__ffcNativeReply)');
      if(value!==null) return value; await delay(50);
    }
    throw Error('Dashboard message timeout');
  };
  assert.equal((await command({type:'FFC_STATUS'})).state.phase,'idle');
  assert.equal((await command({type:'FFC_START',scope:'quixel'})).ok,true);
  let state;
  for(let i=0;i<240;i++) {
    state=(await command({type:'FFC_STATUS'})).state;
    if(['complete','error'].includes(state.phase)) break;
    await delay(100);
  }
  assert.equal(state.phase,'complete',JSON.stringify(state));
  assert.equal(state.catalogChanged,true);
  assert.equal(state.confirmed,1); assert.equal(state.skipped,2); assert.equal(state.total,3);
  assert.deepEqual(await client.evaluate(background.consoleActor,'JSON.stringify({writes:__ffcNativeSmoke.writes,counts:__ffcNativeSmoke.counts})'),{writes:1,counts:2});
  // Keep RDP results small while checking the actual safe-export path in Firefox.
  await client.evaluate(dashboard.consoleActor,"globalThis.__ffcNativeReport=null;browser.runtime.sendMessage({type:'FFC_EXPORT'}).then(value=>{globalThis.__ffcNativeReport={ok:value.ok,rows:value.report.records.map(r=>({status:r.status,reason:r.reason})),leaked:JSON.stringify(value).includes('synthetic-native-firefox-account')}});JSON.stringify({sent:true})");
  let report;
  for(let i=0;i<100;i++) { report=await client.evaluate(dashboard.consoleActor,'JSON.stringify(globalThis.__ffcNativeReport)'); if(report) break; await delay(50); }
  assert.equal(report.ok,true); assert.equal(report.leaked,false);
  assert.equal(report.rows.filter(row=>row.status==='added').length,1);
  assert.deepEqual(report.rows.filter(row=>row.status==='skipped').map(row=>row.reason).sort(),['BUNDLE_REQUIRES_SITE_FLOW','PROMOTION_REQUIRES_SITE_FLOW']);
  await client.evaluate(background.consoleActor,"globalThis.__ffcNativeDb=null;(async()=>{const store=new FFC.IndexedDbStore();await store.init();const meta=await store.loadMeta();const records=await store.getMany(['c6f6bf49-5311-4cbf-a2e4-db3f63b1256e','c6f6bf49-5311-4cbf-a2e4-db3f63b1256f','c6f6bf49-5311-4cbf-a2e4-db3f63b12570']);globalThis.__ffcNativeDb={state:meta.state,rows:records.map(row=>row.status),version:store.db.version};store.close()})().catch(()=>{globalThis.__ffcNativeDb={error:true}});JSON.stringify({sent:true})");
  let persisted;
  for(let i=0;i<100;i++) { persisted=await client.evaluate(background.consoleActor,'JSON.stringify(globalThis.__ffcNativeDb)'); if(persisted) break; await delay(50); }
  assert.deepEqual(persisted,{state:'completed',rows:['added','skipped','skipped'],version:2});
  console.log('PASS: native Firefox temporary extension, real dashboard/runtime/background/IndexedDB, mock-only zero acquisition, skipped bundle/promotion, shrinking catalog without rescan and safe export');
  console.log('LIMIT: tab/content transport is synthetic; this does not prove real Fab compatibility, AMO acceptance or signed installation.');
} finally {
  client?.close();
  // web-ext owns this isolated Firefox process and its automatically generated profile.
  runner?.extensionRunners[0].remoteFirefox?.disconnect();
  if(runner) await runner.exit();
}
