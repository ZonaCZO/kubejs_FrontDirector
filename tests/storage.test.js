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
 events.tick({server}); const source={hasPermission:n=>n<=2,sendSystemMessage:m=>messages.push(m)};
 return {cmd:(...names)=>{let n=root;for(let x of names)n=n.children[x];return n.run({source})},last:()=>messages.at(-1),tick:()=>events.tick({server}),permission:root.permission};
}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
let a=boot();const A='world/state/snapshot-a.json',B='world/state/snapshot-b.json';
test('new world no writes',()=>{assert.equal(writes,0);a.cmd('storage','status');assert.match(a.last(),/uninitialized/)});
test('OP2 required',()=>{assert.equal(a.permission({hasPermission:n=>n<=1}),false);assert.equal(a.permission({hasPermission:n=>n<=2}),true)});
test('explicit init',()=>{assert.equal(a.cmd('storage','init'),1);assert(files.has(A));assert(!files.has(B))});
test('duplicate init refused',()=>assert.equal(a.cmd('storage','init'),0));
test('save rotates',()=>{let old=files.get(A);assert.equal(a.cmd('storage','save'),1);assert.equal(files.get(A),old);assert.equal(JSON.parse(files.get(B)).revision,2)});
test('reload selects latest',()=>{a=boot();a.cmd('storage','status');assert.match(a.last(),/revision=2/)});
test('idle ticks do not write',()=>{let w=writes;for(let i=0;i<1000;i++)a.tick();assert.equal(writes,w)});
test('corrupt latest blocks normal save',()=>{files.set(B,'{');a=boot();a.cmd('storage','status');assert.match(a.last(),/recovery-required; revision=1/);assert.equal(a.cmd('storage','save'),0)});
test('explicit recover preserves good slot',()=>{let old=files.get(A);assert.equal(a.cmd('storage','recover'),1);assert.equal(files.get(A),old)});
test('failed write preserves active slot',()=>{let old=files.get(B);failWrite=true;assert.equal(a.cmd('storage','save'),0);failWrite=false;assert.equal(files.get(B),old);a.cmd('storage','status');assert.match(a.last(),/blocked/)});
test('future schema blocks',()=>{files.set(A,JSON.stringify({schemaVersion:2}));a=boot();a.cmd('storage','status');assert.match(a.last(),/blocked/);assert.equal(a.cmd('storage','recover'),0)});
test('both corrupt no overwrite',()=>{files.set(A,'{');files.set(B,'{');a=boot();assert.equal(a.cmd('storage','init'),0)});
test('different world isolated',()=>{a=boot('other');a.cmd('storage','status');assert.match(a.last(),/uninitialized/);assert.equal(a.cmd('storage','init'),1);assert(files.has('other/state/snapshot-a.json'));assert.equal(files.get(A),'{')});
test('disabled no writes',()=>{let w=writes;a=boot('disabled',false);assert.equal(a.cmd('storage','init'),0);assert.equal(writes,w)});
console.log(n+' tests passed');
