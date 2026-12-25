// Run outside Minecraft: node tests/storage.test.js
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const code=fs.readFileSync(path.join(__dirname,'../server_scripts/state/00_core.js'),'utf8');
const files=new Map();let writes=0, failWrite=false;
const P=s=>({resolve:x=>P(s+'/'+x),toString:()=>s});
function boot(world='world',enabled=true,level=2){
 let events={},messages=[],root;
 const node=name=>({name,children:{},requires(fn){this.permission=fn;return this},then(n){this.children[n.name]=n;return this},executes(fn){this.run=fn;return this}});
 const server={getWorldPath:()=>P(world)};
 vm.runInNewContext(code,{console:{info(){},error(){}},Java:{loadClass:()=>({ROOT:'ROOT'})},JsonIO:{read:p=>{let v=JSON.parse(fs.readFileSync(path.join(__dirname,'../',p.replace('kubejs/',''))));if(p.endsWith('general.json'))v.enabled=enabled;return v},readJson:p=>{let v=files.get(String(p));return v===undefined?null:JSON.parse(v)},toString:JSON.stringify,parseRaw:JSON.parse,write:(p,v)=>{writes++;if(failWrite){files.set(String(p),'{');throw Error('disk error')}files.set(String(p),JSON.stringify(v))}},Text:{of:x=>x},ServerEvents:{loaded:f=>events.loaded=f,tick:f=>events.tick=f,commandRegistry:f=>f({commands:{literal:node},register:n=>root=n})}});
 events.tick({server}); const source={hasPermission:n=>n<=level,getTextName:()=>"GM\nTest",sendSystemMessage:m=>messages.push(m)};
 return {source,cmd:(...names)=>{let n=root;for(let x of names)n=n.children[x];return n.run({source})},last:()=>messages.at(-1),messages,tick:()=>events.tick({server}),permission:root.permission};
}
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
const low=boot('low',true,1),admin=boot('admin');
const actions=[['status'],['config'],['modules'],['permissions'],['storage','status'],['storage','init'],['storage','save'],['storage','recover'],['log','recent'],['log','audit']];
test('all handlers independently reject OP1',()=>{for(const a of actions)assert.equal(low.cmd(...a),0);assert.equal(writes,0)});
test('root rejects missing or throwing permission API',()=>{assert.equal(admin.permission(null),false);assert.equal(admin.permission({hasPermission(){throw Error('api')}}),false)});
test('OP2 diagnostics',()=>{assert.equal(admin.cmd('permissions'),1);assert.match(admin.last(),/storage.init/)});
test('permission revoked after registration',()=>{admin.source.hasPermission=()=>false;assert.equal(admin.cmd('storage','init'),0);assert.equal(writes,0);admin.source.hasPermission=n=>n<=2});
test('UUID from server player recorded in audit',()=>{admin.source.getPlayer=()=>({getUUID:()=> 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'});assert.equal(admin.cmd('storage','init'),1);const data=JSON.parse(JSON.parse(files.get('admin/state/snapshot-a.json')).payload);assert.equal(data.metadata.audit[0].actor,'player:aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee GM Test')});
test('invalid UUID falls back to label',()=>{admin.source.getPlayer=()=>({getUUID:()=> 'not-uuid'});assert.equal(admin.cmd('storage','save'),1);const data=JSON.parse(JSON.parse(files.get('admin/state/snapshot-b.json')).payload);assert.equal(data.metadata.audit.at(-1).actor,'GM Test')});
test('source name cannot elevate privileges',()=>{low.source.getTextName=()=> 'Console';assert.equal(low.cmd('storage','init'),0)});
test('permission checks remain active when disabled',()=>{const disabled=boot('disabled',false,0);assert.equal(disabled.cmd('permissions'),0);assert.equal(disabled.cmd('status'),0)});
console.log(n+' tests passed');
