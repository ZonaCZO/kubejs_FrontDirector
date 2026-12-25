// Run outside Minecraft: node tests/diagnostics.test.js
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const code=fs.readFileSync(path.join(__dirname,'../server_scripts/state/00_core.js'),'utf8');
const files=new Map();let writes=0, failWrite=false;
const P=s=>({resolve:x=>P(s+'/'+x),toString:()=>s});
function boot(world='world',enabled=true,options={}){
 let events={},messages=[],root;
 const node=name=>({name,children:{},requires(fn){this.permission=fn;return this},then(n){this.children[n.name]=n;return this},executes(fn){this.run=fn;return this}});
 const server={getWorldPath:()=>P(world),getPlayerList:()=>({getPlayerCount:()=>options.players||0})};
 let expose=code.replace(/\}\)\(\)\s*$/, 'globalThis.probe={diagnosticReport:diagnosticReport};})()');
 const sandbox={...options.fd,Platform:options.platform,console:{info(){},error(){}},Java:{loadClass:()=>({ROOT:'ROOT'})},JsonIO:{read:p=>{let v=JSON.parse(fs.readFileSync(path.join(__dirname,'../',p.replace('kubejs/',''))));if(p.endsWith('modules.json'))Object.assign(v.modules,options.modules||{});if(p.endsWith('general.json')){v.enabled=enabled;Object.assign(v,options.general||{})}if(p.endsWith('performance.json'))v.profiles.standard.saveSeconds=5;return v},readJson:p=>{let v=files.get(String(p));return v===undefined?null:JSON.parse(v)},toString:JSON.stringify,parseRaw:JSON.parse,write:(p,v)=>{writes++;if(failWrite){files.set(String(p),'{');throw Error('disk error')}files.set(String(p),JSON.stringify(v))}},Text:{of:x=>x},ServerEvents:{loaded:f=>events.loaded=f,unloaded:f=>events.unloaded=f,tick:f=>events.tick=f,commandRegistry:f=>f({commands:{literal:node},register:n=>root=n})}};vm.runInNewContext(expose,sandbox);
 events.tick({server}); const source={getPlayer:()=>options.player,hasPermission:n=>options.denied!==true && n<=2,sendSystemMessage:m=>messages.push(m)};
 return {probe:sandbox.probe,shutdown:()=>events.unloaded({server}),cmd:(...names)=>{let n=root;for(let x of names)n=n.children[x];return n.run({source})},last:()=>messages.at(-1),messages,tick:()=>events.tick({server}),permission:root.permission};
}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
const a=boot('diag');
test('uninitialized warns without error',()=>{let r=a.probe.diagnosticReport();assert.equal(r.errors,0);assert(r.warnings>=1);assert.equal(a.cmd('diagnostics'),1)});
test('empty disk validation fails without writing',()=>{let w=writes;assert.equal(a.cmd('validate'),0);assert.equal(writes,w)});
test('initialized slot validates',()=>{assert.equal(a.cmd('storage','init'),1);assert.equal(a.cmd('validate'),1)});
test('two slots validate read-only',()=>{assert.equal(a.cmd('storage','save'),1);let w=writes;assert.equal(a.cmd('validate'),1);assert.equal(writes,w)});
test('corruption detected without repairing',()=>{let p='diag/state/snapshot-b.json';let old=files.get(p);files.set(p,'{');let w=writes;assert.equal(a.cmd('validate'),0);assert(a.last().includes('B=invalid'));assert.equal(writes,w);files.set(p,old)});
test('external newer snapshot detected',()=>{let b=boot('diag');assert.equal(b.cmd('storage','save'),1);assert.equal(a.cmd('validate'),0);assert(a.last().includes('runtimeMismatch=true'))});
test('disabled core reported without false error',()=>{let b=boot('off',false);assert.equal(b.probe.diagnosticReport().status,'disabled');assert.equal(b.cmd('validate'),0)});
test('blocked storage reported',()=>{files.set('bad/state/snapshot-a.json','{');let b=boot('bad');assert.equal(b.cmd('diagnostics'),0);assert(b.probe.diagnosticReport().errors>0)});
test('permissions independently enforced',()=>{let b=boot('denied',true,{denied:true});assert.equal(b.cmd('diagnostics'),0);assert.equal(b.cmd('validate'),0)});
test('diagnostics never writes or queries control',()=>{let b=boot('fd',true,{fd:{fdInitialized:true,fdConfig:{enabled:true},fdZoneSize:()=>64,fdAllowedSector:()=>true,fdControl:()=>{throw Error('must not query')}}});let w=writes;assert.equal(b.cmd('diagnostics'),1);assert.equal(writes,w)});
console.log(n+' tests passed');
