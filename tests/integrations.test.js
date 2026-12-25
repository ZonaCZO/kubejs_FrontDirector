// Run outside Minecraft: node tests/storage.test.js
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const code=fs.readFileSync(path.join(__dirname,'../server_scripts/state/00_core.js'),'utf8');
const files=new Map();let writes=0, failWrite=false;
const P=s=>({resolve:x=>P(s+'/'+x),toString:()=>s});
function boot(world='world',enabled=true,options={}){
 let events={},messages=[],root;
 const node=name=>({name,children:{},requires(fn){this.permission=fn;return this},then(n){this.children[n.name]=n;return this},executes(fn){this.run=fn;return this}});
 const server={getWorldPath:()=>P(world),getPlayerList:()=>({getPlayerCount:()=>options.players||0})};
 let expose=code.replace(/\}\)\(\)\s*$/, 'globalThis.probe={integrations:function(){return integrations}};})()');
 const sandbox={Platform:options.platform,console:{info(){},error(){}},Java:{loadClass:()=>({ROOT:'ROOT'})},JsonIO:{read:p=>{let v=JSON.parse(fs.readFileSync(path.join(__dirname,'../',p.replace('kubejs/',''))));if(p.endsWith('modules.json'))Object.assign(v.modules,options.modules||{});if(p.endsWith('general.json')){v.enabled=enabled;Object.assign(v,options.general||{})}if(p.endsWith('performance.json'))v.profiles.standard.saveSeconds=5;return v},readJson:p=>{let v=files.get(String(p));return v===undefined?null:JSON.parse(v)},toString:JSON.stringify,parseRaw:JSON.parse,write:(p,v)=>{writes++;if(failWrite){files.set(String(p),'{');throw Error('disk error')}files.set(String(p),JSON.stringify(v))}},Text:{of:x=>x},ServerEvents:{loaded:f=>events.loaded=f,unloaded:f=>events.unloaded=f,tick:f=>events.tick=f,commandRegistry:f=>f({commands:{literal:node},register:n=>root=n})}};vm.runInNewContext(expose,sandbox);
 events.tick({server}); const source={hasPermission:n=>n<=2,sendSystemMessage:m=>messages.push(m)};
 return {probe:sandbox.probe,shutdown:()=>events.unloaded({server}),cmd:(...names)=>{let n=root;for(let x of names)n=n.children[x];return n.run({source})},last:()=>messages.at(-1),messages,tick:()=>events.tick({server}),permission:root.permission};
}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
const find=(a,id)=>a.probe.integrations().find(x=>x.id===id);
let calls=[];let a=boot('integrations',true,{platform:{isLoaded:id=>{calls.push(id);return id==='create'}}});
test('presence is not an active adapter',()=>{assert.equal(find(a,'create').presence,'detected');assert.equal(find(a,'create').adapter,'not-implemented')});
test('missing candidate is not detected',()=>assert.equal(find(a,'numismatics').presence,'not-detected'));
test('unknown mod ID is not guessed',()=>assert.equal(find(a,'without_honor').presence,'unknown'));
test('standalone and excluded policies',()=>{assert.equal(find(a,'armed_mobs').adapter,'standalone');assert.equal(find(a,'lost_cities').adapter,'standalone');assert.equal(find(a,'sovereign_villages').adapter,'excluded');assert(!calls.includes('lostcities'))});
test('disabled module skips probe',()=>{let b=boot('disabled-module',true,{modules:{economy:false},platform:{isLoaded:()=>true}});assert.equal(find(b,'create').adapter,'module-disabled');assert.equal(find(b,'create').presence,'unknown')});
test('missing Platform is safe',()=>{let b=boot('no-platform');assert.equal(find(b,'create').presence,'unknown');assert.equal(b.cmd('integrations'),1)});
test('probe errors isolated',()=>{let b=boot('broken-probe',true,{platform:{isLoaded:id=>{if(id==='create')throw Error('probe');return true}}});assert.equal(find(b,'create').presence,'probe-error');assert.equal(find(b,'numismatics').presence,'detected');assert.equal(b.cmd('status'),1)});
test('disabled core skips all probes',()=>{let b=boot('off',false,{platform:{isLoaded:()=>{throw Error('unexpected')}}});assert.equal(b.probe.integrations().length,0);assert.equal(b.cmd('integrations'),0)});
test('probes once, read-only command',()=>{let before=calls.length,w=writes;for(let i=0;i<100;i++)a.tick();assert.equal(a.cmd('integrations'),1);assert.equal(calls.length,before);assert.equal(writes,w);assert(a.messages.some(x=>x.includes('no active adapters')))});
console.log(n+' tests passed');
