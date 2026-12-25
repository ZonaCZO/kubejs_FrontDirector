// priority: 0
// 86 State v0.4.0
state86Register('32_enterprises', function(S86) {

  S86.validateEnterprises=function(d){Object.keys(d.enterprises).forEach(function(k){var v=d.enterprises[k];S86.idOf(k);if(v.id!==k||['state','private','independent'].indexOf(v.owner)<0||typeof v.active!=='boolean')throw Error('invalid enterprise');S86.idOf(v.settlement);S86.labelOf(v.name);S86.econNum(v.tax);S86.idOf(v.ownerId);S86.dimOf(v.dimension);S86.number(v.x,-30000000,30000000,true,'enterprise.x');S86.number(v.y,-2048,2048,true,'enterprise.y');S86.number(v.z,-30000000,30000000,true,'enterprise.z')})}
  S86.editEnterprise=function(d,op,a){if(op==='enterprise'){var id=S86.econNew(d.enterprises,a.shift()),s=S86.econSettlement(d,a.shift()),owner=a.shift(),ownerId=S86.idOf(a.shift()),tax=S86.intArg(a.shift(),0,1000000),x=S86.intArg(a.shift(),-30000000,30000000),y=S86.intArg(a.shift(),-2048,2048),z=S86.intArg(a.shift(),-30000000,30000000);if(x<s.bounds.x1||x>s.bounds.x2||z<s.bounds.z1||z>s.bounds.z2)throw Error('output outside settlement');if(['state','private','independent'].indexOf(owner)<0)throw Error('owner state|private|independent');d.enterprises[id]={id:id,settlement:s.id,owner:owner,ownerId:ownerId,tax:tax,dimension:s.dimension,x:x,y:y,z:z,active:true,name:S86.labelOf(a.join(' '))}}else{var v=S86.registered(d.enterprises,a[0]);S86.econSettlement(d,v.settlement);if(['true','false'].indexOf(a[1])<0)throw Error('true|false');v.active=a[1]==='true'}}

})
