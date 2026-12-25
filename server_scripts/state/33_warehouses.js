// priority: 0
// 86 State v0.4.0
state86Register('33_warehouses', function(S86) {

  S86.warehouseTypes=['municipal','state','military','industrial','transit']
  S86.validateWarehouses=function(d){var seen={};Object.keys(d.warehouses).forEach(function(k){var w=d.warehouses[k];S86.idOf(k);if(w.id!==k||S86.warehouseTypes.indexOf(w.type)<0||typeof w.active!=='boolean')throw Error('invalid warehouse');S86.idOf(w.settlement);S86.dimOf(w.dimension);S86.number(w.x,-30000000,30000000,true,'x');S86.number(w.y,-2048,2048,true,'y');S86.number(w.z,-30000000,30000000,true,'z');var key=[w.dimension,w.x,w.y,w.z].join(':');if(S86.own(seen,key))throw Error('duplicate warehouse coordinate');seen[key]=true})}
  S86.editWarehouse=function(d,op,a){if(op==='warehouse'){var id=S86.econNew(d.warehouses,a.shift()),s=S86.econSettlement(d,a.shift()),type=a.shift(),x=S86.intArg(a.shift(),-30000000,30000000),y=S86.intArg(a.shift(),-2048,2048),z=S86.intArg(a.shift(),-30000000,30000000);if(S86.warehouseTypes.indexOf(type)<0||a.length||x<s.bounds.x1||x>s.bounds.x2||z<s.bounds.z1||z>s.bounds.z2)throw Error('invalid warehouse position or type');d.warehouses[id]={id:id,settlement:s.id,type:type,dimension:s.dimension,x:x,y:y,z:z,active:true}}else{var w=S86.registered(d.warehouses,a[0]);S86.econSettlement(d,w.settlement);if(['true','false'].indexOf(a[1])<0)throw Error('true|false');w.active=a[1]==='true'}}
  S86.intakeWarehouse=function(d,id){var w=S86.registered(d.warehouses,id),s=S86.econSettlement(d,w.settlement);if(!w.active||['municipal','state'].indexOf(w.type)<0||!S86.popReady()||!s.population||w.dimension!==s.dimension||w.x<s.bounds.x1||w.x>s.bounds.x2||w.z<s.bounds.z1||w.z>s.bounds.z2)throw Error('warehouse not eligible for intake');return w}

})
