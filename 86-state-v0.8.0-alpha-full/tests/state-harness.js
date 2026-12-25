const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const {loadState}=require('./load-state');
const files=new Map();const P=s=>({resolve:x=>P(s+'/'+x),toString:()=>s});
const U='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',V='bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee';
function boot(world='admin',options={}){
 let events={},messages=[],root,writes=0,gameTime=0,runtime=null;
 const node=name=>({name,children:{},requires(fn){this.permission=fn;return this},then(n){this.children[n.name]=n;return this},executes(fn){this.run=fn;return this}});
 const server={getWorldPath:()=>P(world),getPlayerList:()=>({getPlayerCount:()=>options.players===undefined?1:options.players}),overworld:()=>({getGameTime:()=>gameTime})};
 const C={literal:node,argument:node};const arg={create:()=>null,getResult:c=>c.input};
 const sandbox={...options.fd,...options.extraGlobals,console:{info(){},error(){}},Java:{loadClass:()=>({ROOT:'ROOT'})},JsonIO:{read:p=>{let v=JSON.parse(fs.readFileSync(path.join(__dirname,'../',p.replace('kubejs/',''))));if(p.endsWith('modules.json'))Object.assign(v.modules,options.modules||{});if(p.endsWith('factions.json'))Object.assign(v,options.factions||{});if(p.endsWith('events.json'))Object.assign(v,options.events||{});if(p.endsWith('politics.json'))Object.assign(v,options.politics||{});if(p.endsWith('economy.json'))Object.assign(v,options.economy||{});if(p.endsWith('population.json'))Object.assign(v,options.rules||{});if(p.endsWith('performance.json')&&options.syncSeconds)v.profiles.standard.syncSeconds=options.syncSeconds;if(p.endsWith('general.json'))Object.assign(v,options.general||{});return v},readJson:p=>{let v=files.get(String(p));return v===undefined?null:JSON.parse(v)},toString:JSON.stringify,parseRaw:JSON.parse,write:(p,v)=>{writes++;files.set(String(p),JSON.stringify(v))}},Text:{of:x=>x},PlayerEvents:{loggedIn:f=>events.login=f},EntityEvents:{death:f=>events.death=f},ServerEvents:{loaded:f=>events.loaded=f,unloaded:f=>events.unloaded=f,tick:f=>events.tick=f,commandRegistry:f=>f({commands:C,arguments:{GREEDY_STRING:arg},register:n=>root=n})}};
 if(options.code) { // Optional legacy v0.3.0 source for migration regression.
   const expose=options.code.replace(/\}\)\(\)\s*$/, 'globalThis.probe={data:()=>storage.data,revision:()=>storage.revision,scheduler:()=>scheduler,dirty:()=>storage.dirty};})()');
   vm.runInNewContext(expose,sandbox);
 } else {const r=loadState(sandbox,options.loadOptions);runtime=r;if(options.inventory)r.inventory=options.inventory;sandbox.probe={data:()=>r.storage.data,revision:()=>r.storage.revision,scheduler:()=>r.scheduler,dirty:()=>r.storage.dirty};}
 events.loaded({server});
 const player=u=>({getUUID:()=>u});const source=(u,op)=>({server:server,hasPermission:n=>op&&n<=2,getPlayer:()=>u?player(u):null,getTextName:()=>u||'Console',sendSystemMessage:m=>messages.push(m)});
 function cmd(names,input,u=null,op=true){let n=root;for(let x of names.split(' '))n=n.children[x];if(input!==undefined)n=n.children.input;return n.run({source:source(u,op),input})}
 return {runtime,cmd,admin:(s,u=null,op=true)=>cmd('admin',s,u,op),citizen:(s,u)=>cmd('citizen',s,u,false),login:u=>events.login({player:player(u)}),data:sandbox.probe.data,rev:sandbox.probe.revision,messages,writes:()=>writes,tick:()=>events.tick({server}),day:d=>{gameTime=d*24000},death:e=>events.death({entity:e,server}),last:()=>messages.at(-1),scheduler:sandbox.probe.scheduler,dirty:sandbox.probe.dirty,shutdown:()=>events.unloaded({server})};
}
module.exports={boot,U,V,files};
