// priority: 0
// 86 State — 21_infrastructure. Registers a factory; no world access at load time.
state86Register('21_infrastructure', function(S86) {
  S86.housingCapacity = function(p){return Math.floor(p.capacity*p.indicators.infrastructure/100)}

  S86.editIndicator = function(p,op,a) {
    var k;
    if(op==='indicator'){k=a[0];if(S86.indicators.indexOf(k)<0)throw Error('unknown indicator');p.indicators[k]=S86.intArg(a[1],0,100)}
    else if(op==='capacity')p.capacity=S86.intArg(a[0],0,100000000);
  }
})
