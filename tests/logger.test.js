// Run outside Minecraft: node tests/storage.test.js
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const code=fs.readFileSync(path.join(__dirname,'../server_scripts/state/00_core.js'),'utf8');
const files=new Map();let writes=0, failWrite=false;
const P=s=>({resolve:x=>P(s+'/'+x),toString:()=>s});
function boot(world='world',enabled=true){
 let events={},messages=[],root;
 const node=name=>({name,children:{},requires(fn){this.permission=fn;return this},then(n){this.children[n.name]=n;return this},executes(fn){this.run=fn;return this}});
 const server={getWorldPath:()=>P(world)};
 vm.runInNewContext(code,{console:{info(){},error(){}},Java:{loadClass:()=>({ROOT:'ROOT'})},JsonIO:{read:p=>{let v=JSON.parse(fs.readFileSync(path.join(__dirname,'../',p.replace('kubejs/',''))));if(p.endsWith('general.json'))v.enabled=enabled;return v},readJson:p=>{let v=files.get(String(p));return v===undefined?null:JSON.parse(v)},toString:JSON.stringify,parseRaw:JSON.parse,write:(p,v)=>{writes++;if(failWrite){files.set(String(p),'{');throw Error('disk error')}files.set(String(p),JSON.stringify(v))}},Text:{of:x=>x},ServerEvents:{loaded:f=>events.loaded=f,tick:f=>events.tick=f,commandRegistry:f=>f({commands:{literal:node},register:n=>root=n})}});
 events.tick({server}); const source={hasPermission:n=>n<=2,getTextName:()=>"GM\nTest",sendSystemMessage:m=>messages.push(m)};
 return {cmd:(...names)=>{let n=root;for(let x of names)n=n.children[x];return n.run({source})},last:()=>messages.at(-1),messages,tick:()=>events.tick({server}),permission:root.permission};
}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
let a=boot(); const A='world/state/snapshot-a.json',B='world/state/snapshot-b.json';
function audit(p){return JSON.parse(JSON.parse(files.get(p)).payload).metadata.audit}
test('runtime startup',()=>{a.cmd('log','recent');assert.match(a.last(),/core.initialize/)})
test('init persists actor and revision',()=>{a.cmd('storage','init');assert.equal(audit(A)[0].actor,'GM Test');assert.match(audit(A)[0].detail,/revision=1/)})
test('save persists history',()=>{a.cmd('storage','save');assert.equal(audit(B).length,2)})
test('reload restores audit',()=>{a=boot();a.cmd('log','audit');assert.match(a.last(),/storage.save/)})
test('read only logs',()=>{let w=writes;a.cmd('log','audit');a.cmd('log','recent');assert.equal(writes,w)})
test('bounded persisted history',()=>{for(let i=0;i<260;i++)assert.equal(a.cmd('storage','save'),1);assert.equal(audit(B).length,256)})
test('bounded runtime history',()=>{a.cmd('log','recent');assert.match(a.messages.slice(-11)[0],/entries=64/)})
test('failed write not committed',()=>{let old=files.get(B);failWrite=true;assert.equal(a.cmd('storage','save'),0);failWrite=false;assert.equal(files.get(B),old);a.cmd('log','recent');assert.match(a.last(),/error storage.save/)})
test('recovery audit',()=>{a=boot();assert.equal(a.cmd('storage','recover'),1);assert.match(audit(A).at(-1).action,/recover/)})
test('disabled diagnostics available',()=>{a=boot('disabled',false);assert.equal(a.cmd('log','recent'),1);assert.equal(a.cmd('log','audit'),0)})
console.log(n+' tests passed');
