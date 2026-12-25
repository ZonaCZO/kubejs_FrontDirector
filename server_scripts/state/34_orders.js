// priority: 0
// 86 State v0.4.0
state86Register('34_orders', function(S86) {

  S86.editOrder=function(d,e,op,a){if(op==='order'){var id=S86.econNew(e.orders,a[0]),s=S86.econSettlement(d,a[1]),resource=a[2],q=S86.intArg(a[3],1,1000000),price=S86.intArg(a[4],1,1000000),supplier=S86.idOf(a[5]),cost=S86.econNum(q*price);if(['food','medicine'].indexOf(resource)<0||!S86.popReady()||!s.population||cost>e.balance-e.reserved)throw Error('invalid order or insufficient funds');e.reserved+=cost;e.orders[id]={id:id,settlement:s.id,resource:resource,quantity:q,price:price,supplier:supplier,delivered:0,status:'open'}}else{var o=S86.registered(e.orders,a[0]);if(o.status!=='open')throw Error('order not open');if(Object.keys(e.receipts).some(function(k){var t=e.receipts[k];return t.order===o.id&&['prepared','extracted'].indexOf(t.status)>=0}))throw Error('unresolved receipt');e.reserved-=(o.quantity-o.delivered)*o.price;o.status='cancelled'}}
  S86.checkOrderReceipt=function(e,t){if(t.order===null)return null;var o=S86.registered(e.orders,t.order);if(o.status!=='open'||o.settlement!==t.settlement||o.resource!==t.resource||o.delivered+t.count>o.quantity)throw Error('receipt does not match open order');return o}
  S86.applyReceipt=function(d,e,t){var w=S86.intakeWarehouse(d,t.warehouse),s=S86.registered(d.settlements,t.settlement);if(w.settlement!==s.id)throw Error('warehouse moved');var o=S86.checkOrderReceipt(e,t);s.population.stocks[t.resource]=S86.econAdd(s.population.stocks[t.resource],t.count);if(o){var cost=t.count*o.price;e.reserved-=cost;e.balance-=cost;e.supplierCredits[o.supplier]=S86.econAdd(e.supplierCredits[o.supplier]||0,cost);o.delivered+=t.count;if(o.delivered===o.quantity)o.status='closed'}t.status='confirmed'}

})
