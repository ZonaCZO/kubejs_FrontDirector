// priority: 0
// 86 State — 22_supplies. Registers a factory; no world access at load time.
state86Register('22_supplies', function(S86) {
  S86.onePopulationDay = function(s){var p=s.population,i=p.indicators,prior=p.shortageDays;S86.economyDay(s);var people=S86.totalPop(p)+(S86.homeCounts[s.id]||0),food=people*S86.popRules.foodPerPerson,med=Math.ceil(people*S86.popRules.medicinePerThousand/1000);var foodUsed=Math.min(p.stocks.food,food),medUsed=Math.min(p.stocks.medicine,med);p.stocks.food-=foodUsed;p.stocks.medicine-=medUsed;i.supply=Math.round(100*((food?foodUsed/food:1)+(med?medUsed/med:1))/2);p.shortageDays=(foodUsed<food||medUsed<med)?p.shortageDays+1:0;var o=S86.occupationCurrent(s),fraction=(o==='full'||o==='partial')?s.occupation.control/100:0;if(p.shortageDays>0){i.loyaltyGovernment=S86.cap100(i.loyaltyGovernment-1);i.fatigue=S86.cap100(i.fatigue+1)}else if(fraction===0){i.fatigue=S86.cap100(i.fatigue-1);i.fearRobots=S86.cap100(i.fearRobots-1)}if(S86.popRules.effects&&fraction>0){i.fearRobots=S86.cap100(i.fearRobots+2*fraction);i.fatigue=S86.cap100(i.fatigue+2*fraction);i.loyaltyGovernment=S86.cap100(i.loyaltyGovernment-fraction)}if(people>S86.housingCapacity(p)){i.fatigue=S86.cap100(i.fatigue+1);i.loyaltyGovernment=S86.cap100(i.loyaltyGovernment-1)}if(prior===0&&p.shortageDays>0){if(foodUsed<food)S86.eventAdd(S86.storage.data,'food_shortage','settlement',s.id,'Food shortage',s.name,0,false);if(medUsed<med)S86.eventAdd(S86.storage.data,'medicine_shortage','settlement',s.id,'Medicine shortage',s.name,0,false)}if(p.shortageDays===3)S86.eventAdd(S86.storage.data,'humanitarian_crisis','settlement',s.id,'Humanitarian crisis',s.name,0,false);if(prior>0&&p.shortageDays===0)S86.eventAdd(S86.storage.data,'supply_restored','settlement',s.id,'Supply restored',s.name,0,false);S86.politicalPopulationDay(s);p.days++;p.dayProgress-=S86.popRules.dailyTicks}

  S86.populationStep = function(){if(!S86.popReady())return true;if(!S86.popPass){S86.popPass={ids:Object.keys(S86.storage.data.settlements),cursor:0};if(!S86.popPass.ids.length){S86.popPass=null;return true}}var id=S86.popPass.ids[S86.popPass.cursor++],s=S86.storage.data.settlements[id];if(s&&s.population){var p=s.population,now=S86.scheduler.simulationTick,old=S86.own(S86.popClock,id)?S86.popClock[id]:0;S86.popClock[id]=now;var delta=Math.max(0,now-old);if(!s.ruins&&(delta>0||p.dayProgress>=S86.popRules.dailyTicks)){if(delta>0)p.dayProgress+=delta;if(p.dayProgress>=S86.popRules.dailyTicks)S86.onePopulationDay(s);S86.storage.dirty=true}}if(S86.popPass.cursor>=S86.popPass.ids.length){S86.popPass=null;return true}return false}

  S86.popClock = {}

  S86.popPass = null

  S86.setStock = function(p,a) {
    var k;
    k=a[0];if(['food','medicine'].indexOf(k)<0)throw Error('food|medicine');p.stocks[k]=S86.intArg(a[1],0,9007199254740991)
  }
})
