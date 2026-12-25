// priority: 0
// 86 State — 20_population. Registers a factory; no world access at load time.
state86Register('20_population', function(S86) {
  S86.popRules = null






  S86.cohorts = ['maleWorkers','femaleWorkers','maleDependents','femaleDependents']

  S86.indicators = ['loyaltyState','loyaltyGovernment','fearState','fearRobots','fearFactions','fatigue','infrastructure','supply']


  S86.popReady = function(){return S86.storageReady()&&S86.config.modules.population}

  S86.popConfig = function(){var r=S86.read('population',false),out={};
      ;[['dailyTicks',20,2400000,true],['foodPerPerson',0,10000,true],['medicinePerThousand',0,10000,true],['fullThreshold',1,100,false],['surveyBatch',1,64,true],['surveyZoneLimit',1,65536,true],['liberationBonus',0,100,false],['liberationCooldownDays',0,365,true],['maxMultiplier',1,5,false],['minMultiplier',0.1,1,false]].forEach(function(f){out[f[0]]=S86.number(r[f[0]],f[1],f[2],f[3],'population.'+f[0])});out.effects=S86.bool(r.effects,'population.effects');out.multiplierPreview=S86.bool(r.multiplierPreview,'population.multiplierPreview');var w=S86.object(r.weights,'population.weights');out.weights={};var sum=0;['loyalty','fear','fatigue','supply'].forEach(function(k){out.weights[k]=S86.number(w[k],0,1,false,'weight.'+k);sum+=out.weights[k]});if(Math.abs(sum-1)>0.000001)throw Error('occupation weights must sum to 1');return out}

  S86.totalPop = function(p){return S86.cohorts.reduce(function(n,k){return n+p[k]},0)}

  S86.physicalCount = function(p){return S86.cohorts.reduce(function(n,k){return n+p.physical[k]},0)}

  S86.settlementClass = function(n){return n===0?'empty':n<50?'hamlet':n<250?'village':n<1000?'town':n<5000?'small_city':n<20000?'city':'large_city'}

  S86.cap100 = function(n){return Math.max(0,Math.min(100,n))}

  S86.newPopulation = function(a){var p={physical:{},mobilized:{male:0,female:0},capacity:S86.intArg(a[4],0,100000000),stocks:{food:0,medicine:0},indicators:{loyaltyState:50,loyaltyGovernment:50,fearState:0,fearRobots:0,fearFactions:0,fatigue:0,infrastructure:100,supply:100},dayProgress:0,days:0,lastLiberationDay:null,shortageDays:0};S86.cohorts.forEach(function(k,i){p[k]=S86.intArg(a[i],0,10000000);p.physical[k]=0});return p}

  S86.popValidate = function(p){S86.object(p,'population');S86.object(p.physical,'physical');S86.object(p.mobilized,'mobilized');S86.object(p.indicators,'indicators');S86.object(p.stocks,'stocks');S86.cohorts.forEach(function(k){S86.number(p[k],0,10000000,true,k);S86.number(p.physical[k],0,p[k],true,'physical.'+k)});['male','female'].forEach(function(k){S86.number(p.mobilized[k],0,p[k+'Workers']-p.physical[k+'Workers'],true,'mobilized.'+k)});S86.indicators.forEach(function(k){S86.number(p.indicators[k],0,100,false,k)});['food','medicine'].forEach(function(k){S86.number(p.stocks[k],0,9007199254740991,true,k)});S86.number(p.capacity,0,100000000,true,'capacity');S86.number(p.days,0,9007199254740991,true,'days');S86.number(p.dayProgress,0,9007199254740991,false,'dayProgress');S86.number(p.shortageDays,0,9007199254740991,true,'shortageDays');if(p.lastLiberationDay!==null)S86.number(p.lastLiberationDay,0,p.days,true,'lastLiberationDay');return p}

  S86.validatePopData = function(d){var links=d.metadata.residentLinks,counts={};Object.keys(d.settlements).forEach(function(id){var s=d.settlements[id];if(s.population!==undefined)S86.popValidate(s.population)});if(links!==undefined){S86.object(links,'residentLinks');Object.keys(links).forEach(function(u){S86.uuidOf(u);var l=links[u],s=S86.registered(d.settlements,l.settlement);if(!s.population||S86.cohorts.indexOf(l.cohort)<0)throw Error('invalid resident link');var k=l.settlement+':'+l.cohort;counts[k]=(counts[k]||0)+1})}Object.keys(d.settlements).forEach(function(id){var p=d.settlements[id].population;if(p)S86.cohorts.forEach(function(k){if(p.physical[k] !== (counts[id+':'+k]||0))throw Error('resident counter mismatch '+id+':'+k)})});if(d.metadata.lossOperations!==undefined){S86.object(d.metadata.lossOperations,'lossOperations');Object.keys(d.metadata.lossOperations).forEach(function(k){S86.idOf(k);if(d.metadata.lossOperations[k]!==true)throw Error('invalid loss operation')})}}

  S86.getPop = function(d,id){var s=S86.registered(d.settlements,id);if(!s.population)throw Error('population not initialized');return s}

  S86.commitPopulation = function(c,op,fn){if(!S86.popReady())throw Error('population unavailable');var d=JSON.parse(JSON.stringify(S86.storage.data));fn(d);S86.writeSnapshot(S86.storage,S86.auditedData(d,'population.'+op,S86.actorOf(c),S86.storage.revision+1));S86.operational('info','population.'+op,S86.actorOf(c),'revision='+S86.storage.revision)}

  S86.populationCommand = function(c,line){try{if(!S86.popReady())throw Error('population unavailable');if(!S86.may(c.source,'population.edit'))throw Error('permission denied');var a=String(line).trim().split(/\s+/),op=a.shift(),id=S86.idOf(a.shift());var existing=S86.registered(S86.storage.data.settlements,id);
      if(op==='show'){var p=S86.getPop(S86.storage.data,id).population;var players=S86.homeCounts[id]||0;S86.reply(c,JSON.stringify({id:id,total:S86.totalPop(p)+players,citizens:players,npcAndVirtual:S86.totalPop(p),physical:S86.physicalCount(p),virtual:S86.totalPop(p)-S86.physicalCount(p),freeVirtualWorkers:S86.availableWorkers(p),laborReserve:p.maleWorkers+p.femaleWorkers-p.mobilized.male-p.mobilized.female,effectiveCapacity:S86.housingCapacity(p),overcrowded:S86.totalPop(p)+players>S86.housingCapacity(p),settlementClass:S86.settlementClass(S86.totalPop(p)+players),occupation:S86.occupationCurrent(existing),data:p}));return 1}
      if(['init','stock','indicator','capacity','link','unlink','loss','migrate'].indexOf(op)>=0&&!S86.isOperator(c.source))throw Error('OP2 required for diagnostic operations');
      S86.commitPopulation(c,op,function(d){var s=S86.registered(d.settlements,id),p=s.population,k,n,u,l,sex;
        if(op==='init'){if(p)throw Error('already initialized');if(a.length!==5)throw Error('init <id> <maleWorkers> <femaleWorkers> <maleDependents> <femaleDependents> <capacity>');s.population=S86.newPopulation(a);return}
        if(!p)throw Error('population not initialized');
        if(op==='stock') S86.setStock(p,a)
        else if(op==='indicator'||op==='capacity'){var before=p.indicators.infrastructure;S86.editIndicator(p,op,a);if(before<100&&p.indicators.infrastructure===100)S86.eventAdd(d,'infrastructure_restored','settlement',s.id,'Infrastructure restored',s.name,0,false)}
        else if(op==='link'||op==='unlink') S86.editResidentLink(d,p,id,op,a)
        else if(['mobilize','demobilize','loss'].indexOf(op)>=0) S86.editMobilization(d,s,p,op,a)
        else if(op==='migrate'){var target=S86.getPop(d,a[0]);if(target.id===id)throw Error('same settlement');S86.requireFree(s);S86.requireFree(target);k=a[1];n=S86.intArg(a[2],1,10000000);if(S86.cohorts.indexOf(k)<0||S86.freeCohort(p,k)<n)throw Error('insufficient free virtual residents');p[k]-=n;target.population[k]+=n}
        else throw Error('unknown population operation');
      });if(op==='init')S86.popClock[id]=S86.scheduler.simulationTick;S86.reply(c,'[86 State] population '+op+' OK; revision='+S86.storage.revision);return 1
    }catch(e){S86.reply(c,'[86 State] '+e);return 0}}

  S86.setupPopulation = function(){if(!S86.config.modules.population&&!S86.config.modules.occupation)return;S86.popRules=S86.popConfig();if(S86.config.modules.population)S86.registerTask('population.daily',S86.config.performance.syncSeconds*20,true,S86.populationStep);if(S86.config.modules.occupation)S86.registerTask('occupation.survey',S86.config.performance.syncSeconds*20,false,S86.occupationStep)}
})
