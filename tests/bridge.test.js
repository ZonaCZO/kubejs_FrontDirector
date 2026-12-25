// Run outside Minecraft: node tests/bridge.test.js
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const code=fs.readFileSync(path.join(__dirname,'../server_scripts/state/00_core.js'),'utf8');
const files=new Map();let writes=0, failWrite=false;
const P=s=>({resolve:x=>P(s+'/'+x),toString:()=>s});
function boot(world='world',enabled=true,options={}){
 let events={},messages=[],root;
 const node=name=>({name,children:{},requires(fn){this.permission=fn;return this},then(n){this.children[n.name]=n;return this},executes(fn){this.run=fn;return this}});
 const server={getWorldPath:()=>P(world),getPlayerList:()=>({getPlayerCount:()=>options.players||0})};
 let expose=code.replace(/\}\)\(\)\s*$/, 'globalThis.probe={frontStatus:frontStatus,frontControlAt:frontControlAt};})()');
 const sandbox={...options.fd,Platform:options.platform,console:{info(){},error(){}},Java:{loadClass:()=>({ROOT:'ROOT'})},JsonIO:{read:p=>{let v=JSON.parse(fs.readFileSync(path.join(__dirname,'../',p.replace('kubejs/',''))));if(p.endsWith('modules.json'))Object.assign(v.modules,options.modules||{});if(p.endsWith('general.json')){v.enabled=enabled;Object.assign(v,options.general||{})}if(p.endsWith('performance.json'))v.profiles.standard.saveSeconds=5;return v},readJson:p=>{let v=files.get(String(p));return v===undefined?null:JSON.parse(v)},toString:JSON.stringify,parseRaw:JSON.parse,write:(p,v)=>{writes++;if(failWrite){files.set(String(p),'{');throw Error('disk error')}files.set(String(p),JSON.stringify(v))}},Text:{of:x=>x},ServerEvents:{loaded:f=>events.loaded=f,unloaded:f=>events.unloaded=f,tick:f=>events.tick=f,commandRegistry:f=>f({commands:{literal:node},register:n=>root=n})}};vm.runInNewContext(expose,sandbox);
 events.tick({server}); const source={getPlayer:()=>options.player,hasPermission:n=>n<=2,sendSystemMessage:m=>messages.push(m)};
 return {probe:sandbox.probe,shutdown:()=>events.unloaded({server}),cmd:(...names)=>{let n=root;for(let x of names)n=n.children[x];return n.run({source})},last:()=>messages.at(-1),messages,tick:()=>events.tick({server}),permission:root.permission};
}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
let calls=[];const fd={fdInitialized:true,fdConfig:{enabled:true},fdZoneSize:()=>64,fdAllowedSector:(x,z)=>x!==5,fdControl:(x,z)=>{calls.push([x,z]);return x===0?0:75}};
const a=boot('bridge',true,{fd});
test('ready with read-only API',()=>{assert.equal(a.probe.frontStatus().zoneSize,64);assert.equal(a.cmd('bridge','status'),1)});
test('missing FD fails closed',()=>assert.equal(boot().probe.frontStatus().mode,'api-unavailable'));
test('not initialized and disabled FD',()=>{assert.equal(boot('x',true,{fd:{...fd,fdInitialized:false}}).probe.frontStatus().mode,'front-not-ready');assert.equal(boot('x',true,{fd:{...fd,fdConfig:{enabled:false}}}).probe.frontStatus().mode,'front-not-ready')});
test('disabled core and module',()=>{assert.equal(boot('x',false,{fd}).probe.frontStatus().mode,'core-unavailable');assert.equal(boot('x',true,{fd,modules:{occupation:false}}).probe.frontStatus().mode,'module-disabled')});
test('negative coordinates and boundaries',()=>{let q=a.probe.frontControlAt('minecraft:overworld',-1,64);assert.equal(q.sx,-1);assert.equal(q.sz,1);assert.equal(q.robotControl,75);assert.equal(a.probe.frontControlAt('minecraft:overworld',64,63).sx,1)});
test('zero does not claim ownership',()=>{let q=a.probe.frontControlAt('minecraft:overworld',0,0);assert.equal(q.robotControl,0);assert(!('owner' in q))});
test('outside area and other dimension never query',()=>{let before=calls.length;assert.equal(a.probe.frontControlAt('minecraft:overworld',320,0).mode,'outside-war-area');assert.equal(a.probe.frontControlAt('minecraft:the_nether',0,0).mode,'unsupported-dimension');assert.equal(calls.length,before)});
test('invalid zone size and invalid control',()=>{assert.equal(boot('x',true,{fd:{...fd,fdZoneSize:()=>0}}).probe.frontStatus().mode,'probe-error');assert.equal(boot('x',true,{fd:{...fd,fdControl:()=>101}}).probe.frontControlAt('minecraft:overworld',0,0).mode,'query-error')});
test('no background FD reads or disk writes',()=>{let c=calls.length,w=writes;for(let i=0;i<200;i++)a.tick();assert.equal(calls.length,c);assert.equal(writes,w)});
test('player command and console fallback',()=>{assert.equal(a.cmd('bridge','here'),0);let b=boot('x',true,{fd,player:{blockPosition:()=>({getX:()=>-1,getZ:()=>64}),level:()=>({dimension:()=>({location:()=> 'minecraft:overworld'})})}});assert.equal(b.cmd('bridge','here'),1);assert(b.last().includes('"robotControl":75'))});
console.log(n+' tests passed');
