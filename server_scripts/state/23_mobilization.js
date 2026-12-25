// priority: 0
// 86 State — 23_mobilization. Registers a factory; no world access at load time.
state86Register('23_mobilization', function(S86) {
  S86.freeCohort = function(p,k){return p[k]-p.physical[k]-(k==='maleWorkers'?p.mobilized.male:k==='femaleWorkers'?p.mobilized.female:0)}

  S86.availableWorkers = function(p){return S86.freeCohort(p,'maleWorkers')+S86.freeCohort(p,'femaleWorkers')}

  S86.editMobilization = function(d,s,p,op,a) {
    var sex,k,n;
    if(op==='mobilize'||op==='demobilize'||op==='loss'){sex=a[0];if(['male','female'].indexOf(sex)<0)throw Error('male|female');k=sex+'Workers';n=S86.intArg(a[1],1,10000000);if(op==='mobilize'){S86.requireFree(s);if(n>S86.freeCohort(p,k))throw Error('insufficient free virtual workers');p.mobilized[sex]+=n}else{if(n>p.mobilized[sex])throw Error('insufficient mobilized residents');if(op==='loss'){var oid=S86.idOf(a[2]),log=d.metadata.lossOperations||(d.metadata.lossOperations={});if(S86.own(log,oid))throw Error('loss operation already recorded');if(Object.keys(log).length>=100000)throw Error('loss operation limit; archive needed');log[oid]=true;p[k]-=n}p.mobilized[sex]-=n}}
  }
})
