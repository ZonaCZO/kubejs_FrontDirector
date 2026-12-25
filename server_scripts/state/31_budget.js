// priority: 0
// 86 State v0.4.0
state86Register('31_budget', function(S86) {

  S86.editBudget=function(c,d,e,op,a){if(!S86.isOperator(c.source))throw Error('OP2 required for treasury adjustments');var n=S86.intArg(a[0],1,S86.econLimit);if(op==='credit')e.balance=S86.econAdd(e.balance,n);else if(op==='spend'){if(n>e.balance-e.reserved)throw Error('insufficient available budget');e.balance-=n}else if(op==='ougrant'){if(e.ou+n>S86.ecoRules.ouCap)throw Error('OU cap');e.ou+=n}else if(op==='ouspend'){if(n>e.ou)throw Error('insufficient OU');e.ou-=n}else throw Error('unknown budget action')}

})
