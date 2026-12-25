// priority: 0
// 86 State — 13_settlements. Registers a factory; no world access at load time.
state86Register('13_settlements', function(S86) {
  S86.dimOf = function(v){var s=String(v||'');if(!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(s)||s.length>100)throw Error('invalid dimension');return s}

  S86.boundsOf = function(a){if(a.length!==4)throw Error('four coordinates required');var x=S86.intArg(a[0],-30000000,30000000),z=S86.intArg(a[1],-30000000,30000000),xx=S86.intArg(a[2],-30000000,30000000),zz=S86.intArg(a[3],-30000000,30000000);var b={x1:Math.min(x,xx),z1:Math.min(z,zz),x2:Math.max(x,xx),z2:Math.max(z,zz)};if(b.x2-b.x1>=4096||b.z2-b.z1>=4096)throw Error('maximum settlement width/depth is 4096 blocks');return b}

  S86.overlap = function(a,b){return a.x1<=b.x2&&a.x2>=b.x1&&a.z1<=b.z2&&a.z2>=b.z1}

  S86.registered = function(map,id){id=S86.idOf(id);if(!S86.own(map,id))throw Error('unknown id '+id);return map[id]}

  S86.editSettlement = function(c,d,op,a) {
    var s,k,b;
    if(op==='settlement'){k=S86.idOf(a.shift());if(S86.own(d.settlements,k))throw Error('duplicate settlement');var dim=S86.dimOf(a.shift());b=S86.boundsOf(a.splice(0,4));var affiliation=a.shift();if(['state','independent','unclaimed'].indexOf(affiliation)<0)throw Error('invalid affiliation');Object.keys(d.settlements).forEach(function(id){var v=d.settlements[id];if(v.dimension===dim&&S86.overlap(v.bounds,b))throw Error('overlap with '+id)});d.settlements[k]={id:k,name:S86.labelOf(a.join(' ')),dimension:dim,bounds:b,affiliation:affiliation,region:null,ruins:false,source:'manual'}}
    else if(['rename','bounds','affiliation','attach','ruins'].indexOf(op)>=0){s=S86.registered(d.settlements,a.shift());S86.requireLocalAuthority(c.source,s);if(op==='rename')s.name=S86.labelOf(a.join(' '));if(op==='bounds'){b=S86.boundsOf(a);Object.keys(d.settlements).forEach(function(id){var v=d.settlements[id];if(id!==s.id&&v.dimension===s.dimension&&S86.overlap(v.bounds,b))throw Error('overlap with '+id)});s.bounds=b;delete s.occupation;delete S86.occFresh[s.id];S86.occPass=null}if(op==='affiliation'){if(['state','independent','unclaimed'].indexOf(a[0])<0)throw Error('invalid affiliation');s.affiliation=a[0];if(a[0]!=='state')s.region=null}if(op==='attach'){if(s.affiliation!=='state')throw Error('state settlement required');s.region=a[0]==='none'?null:S86.registered(d.regions,a[0]).id}if(op==='ruins'){if(['true','false'].indexOf(a[0])<0)throw Error('true|false');s.ruins=a[0]==='true';S86.popClock[s.id]=S86.scheduler.simulationTick}}
  }
})
