// Run outside Minecraft: node tests/storage.test.js
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const code=fs.readFileSync(path.join(__dirname,'../server_scripts/state/00_core.js'),'utf8');
const files=new Map();let writes=0, failWrite=false;
const P=s=>({resolve:x=>P(s+'/'+x),toString:()=>s});
function boot(world='world',enabled=true,options={}){
 let events={},messages=[],root;
 const node=name=>({name,children:{},requires(fn){this.permission=fn;return this},then(n){this.children[n.name]=n;return this},executes(fn){this.run=fn;return this}});
 const server={getWorldPath:()=>P(world),getPlayerList:()=>({getPlayerCount:()=>options.players||0})};
 let expose=code.replace(/\}\)\(\)\s*$/, 'globalThis.probe={scheduler:scheduler,registerTask:registerTask,dirty:function(){storage.dirty=true},setClock:function(f){clock=f}};})()');
 const sandbox={console:{info(){},error(){}},Java:{loadClass:()=>({ROOT:'ROOT'})},JsonIO:{read:p=>{let v=JSON.parse(fs.readFileSync(path.join(__dirname,'../',p.replace('kubejs/',''))));if(p.endsWith('general.json')){v.enabled=enabled;Object.assign(v,options.general||{})}if(p.endsWith('performance.json'))v.profiles.standard.saveSeconds=5;return v},readJson:p=>{let v=files.get(String(p));return v===undefined?null:JSON.parse(v)},toString:JSON.stringify,parseRaw:JSON.parse,write:(p,v)=>{writes++;if(failWrite){files.set(String(p),'{');throw Error('disk error')}files.set(String(p),JSON.stringify(v))}},Text:{of:x=>x},ServerEvents:{loaded:f=>events.loaded=f,unloaded:f=>events.unloaded=f,tick:f=>events.tick=f,commandRegistry:f=>f({commands:{literal:node},register:n=>root=n})}};vm.runInNewContext(expose,sandbox);
 events.tick({server}); const source={hasPermission:n=>n<=2,sendSystemMessage:m=>messages.push(m)};
 return {probe:sandbox.probe,shutdown:()=>events.unloaded({server}),cmd:(...names)=>{let n=root;for(let x of names)n=n.children[x];return n.run({source})},last:()=>messages.at(-1),tick:()=>events.tick({server}),permission:root.permission};
}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
function ticks(a,count){for(let i=0;i<count;i++)a.tick()}
let a=boot('sched');
test('no initialization by scheduler',()=>{ticks(a,200);assert.equal(writes,0)});
test('clean storage does not autosave',()=>{assert.equal(a.cmd('storage','init'),1);let w=writes;ticks(a,200);assert.equal(writes,w)});
test('dirty storage saves at interval',()=>{let w=writes;a.probe.dirty();ticks(a,100);assert.equal(writes,w+1);ticks(a,100);assert.equal(writes,w+1)});
test('shutdown flushes dirty once',()=>{let w=writes;a.probe.dirty();a.shutdown();a.shutdown();assert.equal(writes,w+1)});
test('disabled scheduler remains idle',()=>{let b=boot('disabled',false);ticks(b,20);assert.equal(b.probe.scheduler.tick,0);assert.equal(b.cmd('scheduler'),0)});
test('simulation pauses without players, maintenance continues',()=>{let options={general:{simulateWithoutPlayers:false,simulationSpeed:2}};let b=boot('pause',true,options);b.cmd('storage','init');let calls=0;b.probe.registerTask('sim',2,true,()=>{calls++});ticks(b,100);assert.equal(calls,0);assert.equal(b.probe.scheduler.simulationTick,0);assert(b.probe.scheduler.runs>0);options.players=1;b.tick();assert.equal(calls,1)});
test('cooperative work resumes next tick',()=>{let calls=0;a.probe.registerTask('yield',1,false,()=>++calls>=3);ticks(a,3);assert.equal(calls,3)});
test('failed task isolated',()=>{let calls=0;a.probe.registerTask('bad',1,false,()=>{throw Error('test')});a.probe.registerTask('good',1,false,()=>{calls++});ticks(a,3);assert.equal(a.probe.scheduler.errors,1);assert.equal(calls,3)});
test('step cap and round robin',()=>{let b=boot('cap');let hits=Array(40).fill(0);b.probe.setClock(()=>0);for(let i=0;i<40;i++)b.probe.registerTask('t'+i,1,false,()=>{hits[i]++});b.tick();assert.equal(hits.reduce((x,y)=>x+y),16);ticks(b,3);assert(hits.every(x=>x>0))});
test('budget stops additional work',()=>{let b=boot('budget');let time=0,calls=0;b.probe.setClock(()=>time);b.probe.registerTask('slow',1,false,()=>{time+=4});b.probe.registerTask('next',1,false,()=>{calls++});b.tick();assert.equal(calls,0);assert.equal(b.probe.scheduler.overruns,1);b.tick();assert.equal(calls,1)});
test('failed autosave blocks storage',()=>{let b=boot('fail');b.cmd('storage','init');b.probe.dirty();failWrite=true;ticks(b,100);failWrite=false;b.cmd('storage','status');assert.match(b.last(),/blocked/);assert.equal(b.probe.scheduler.errors,1)});
test('diagnostics',()=>{assert.equal(a.cmd('scheduler'),1);assert.match(a.last(),/bad:failed/)});
console.log(n+' tests passed');
