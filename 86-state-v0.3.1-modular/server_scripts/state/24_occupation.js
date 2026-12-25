// priority: 0
// 86 State — 24_occupation. Registers a factory; no world access at load time.
state86Register('24_occupation', function(S86) {
  S86.occSignature = function(s,size){return [s.dimension,s.bounds.x1,s.bounds.z1,s.bounds.x2,s.bounds.z2,size].join(':')}

  S86.occupationCurrent = function(s){if(!S86.config.modules.occupation)return 'disabled';var f=S86.frontStatus(),o=S86.occFresh[s.id];if(f.mode!=='ready'||!o||o.signature!==S86.occSignature(s,f.zoneSize)||S86.scheduler.tick-o.tick>Math.max(1200,S86.config.performance.syncSeconds*60))return 'unknown';return s.occupation?s.occupation.mode:'unknown'}

  S86.requireFree = function(s){var o=S86.occupationCurrent(s);if(s.affiliation!=='state'||s.ruins||['free','disabled'].indexOf(o)<0)throw Error('active free state settlement required; occupation='+o)}

  S86.requireLocalAuthority = function(source,s){if(S86.isOperator(source)||!S86.config.modules.occupation)return;var m=S86.occupationCurrent(s);if(m==='full'||m==='unknown')throw Error('local authority suspended; occupation='+m)}

  S86.areaOf = function(b){return (b.x2-b.x1+1)*(b.z2-b.z1+1)}

  S86.intersection = function(a,b){return Math.max(0,Math.min(a.x2,b.x2)-Math.max(a.x1,b.x1)+1)*Math.max(0,Math.min(a.z2,b.z2)-Math.max(a.z1,b.z1)+1)}

  S86.zoneBounds = function(x,z,size){return {x1:x*size,z1:z*size,x2:(x+1)*size-1,z2:(z+1)*size-1}}

  S86.occupationJob = function(s,size){var b=s.bounds,x=Math.floor(b.x1/size),z=Math.floor(b.z1/size),xx=Math.floor(b.x2/size),zz=Math.floor(b.z2/size),width=xx-x+1,count=width*(zz-z+1);if(count>S86.popRules.surveyZoneLimit)return null;return {signature:S86.occSignature(s,size),x:x,z:z,width:width,count:count,cursor:0,sum:0}}

  S86.finishOccupation = function(s,j){var c=j.sum/S86.areaOf(s.bounds),mode=c===0?'free':c>=S86.popRules.fullThreshold?'full':'partial',previous=s.occupation,signature=j.signature;var next={mode:mode,control:c,signature:signature};if(!previous||previous.mode!==mode||previous.control!==c||previous.signature!==signature){s.occupation=next;S86.storage.dirty=true}S86.occFresh[s.id]={tick:S86.scheduler.tick,signature:signature};if(S86.popReady()&&S86.popRules.effects&&previous&&previous.signature===signature&&(previous.mode==='partial'||previous.mode==='full')&&mode==='free'&&s.population){var p=s.population;if(p.lastLiberationDay===null||p.days-p.lastLiberationDay>=S86.popRules.liberationCooldownDays){p.indicators.loyaltyState=S86.cap100(p.indicators.loyaltyState+S86.popRules.liberationBonus);p.lastLiberationDay=p.days;S86.storage.dirty=true}}}

  S86.occupationStep = function(){if(!S86.storageReady()||!S86.config.modules.occupation)return true;var f=S86.frontStatus();if(f.mode!=='ready'){S86.occPass=null;S86.occFresh={};return true}if(!S86.occPass){S86.occPass={ids:Object.keys(S86.storage.data.settlements),cursor:0,remaining:0,done:{},jobs:{},size:f.zoneSize};S86.occPass.remaining=S86.occPass.ids.length;if(!S86.occPass.remaining){S86.occPass=null;return true}}if(S86.occPass.size!==f.zoneSize){S86.occPass=null;S86.occFresh={};return false}var pass=S86.occPass,id=pass.ids[pass.cursor];pass.cursor=(pass.cursor+1)%pass.ids.length;if(S86.own(pass.done,id))return false;var s=S86.storage.data.settlements[id];function done(){pass.done[id]=true;delete pass.jobs[id];pass.remaining--;if(!pass.remaining){S86.occPass=null;return true}return false}if(!s||s.dimension!=='minecraft:overworld'){delete S86.occFresh[id];return done()}var sig=S86.occSignature(s,f.zoneSize),j=pass.jobs[id];if(!j||j.signature!==sig){j=S86.occupationJob(s,f.zoneSize);if(!j){delete S86.occFresh[id];return done()}pass.jobs[id]=j}var start=S86.clock();try{var n=0;while(j.cursor<j.count&&n<S86.popRules.surveyBatch&&(n===0||S86.clock()-start<S86.config.performance.budgetMs)){var x=j.x+j.cursor%j.width,z=j.z+Math.floor(j.cursor/j.width);if(fdAllowedSector(x,z)){var ctrl=S86.number(fdControl(x,z),0,100,true,'front.control');j.sum+=ctrl*S86.intersection(s.bounds,S86.zoneBounds(x,z,f.zoneSize))}j.cursor++;n++}}catch(e){delete S86.occFresh[id];return done()}if(j.cursor===j.count){S86.finishOccupation(s,j);return done()}return false}

  S86.previewMultiplier = function(s){if(!s.population||s.ruins||!S86.popRules.multiplierPreview)return 1;var i=s.population.indicators,w=S86.popRules.weights;var a=((50-i.loyaltyState)*w.loyalty+(i.fearRobots-50)*w.fear+(i.fatigue-50)*w.fatigue+(50-i.supply)*w.supply)/50;return a>=0?1+a*(S86.popRules.maxMultiplier-1):1+a*(1-S86.popRules.minMultiplier)}

  S86.occupationCommand = function(c,line){try{if(!S86.storageReady()||!S86.config.modules.occupation||!S86.isOperator(c.source))throw Error('occupation unavailable or permission denied');var a=String(line).trim().split(/\s+/),op=a.shift();if(op==='show'){var s=S86.registered(S86.storage.data.settlements,a[0]);S86.reply(c,JSON.stringify({id:s.id,status:S86.occupationCurrent(s),lastKnown:s.occupation||null,affiliation:s.affiliation,previewMultiplier:S86.popReady()?S86.previewMultiplier(s):1}));return 1}if(op==='preview'){var f=S86.frontStatus();if(f.mode!=='ready')throw Error('front unavailable');var x=S86.intArg(a[0],-30000000,30000000),z=S86.intArg(a[1],-30000000,30000000),sx=Math.floor(x/f.zoneSize),sz=Math.floor(z/f.zoneSize),b=S86.zoneBounds(sx,sz,f.zoneSize),sum=0;if(!fdAllowedSector(sx,sz)){S86.reply(c,'preview=1 outside war area');return 1}var ids=Object.keys(S86.storage.data.settlements);if(ids.length>10000)throw Error('preview registry limit');ids.forEach(function(id){var s=S86.storage.data.settlements[id];if(s.dimension==='minecraft:overworld'&&S86.popReady())sum+=(S86.previewMultiplier(s)-1)*S86.intersection(s.bounds,b)});S86.reply(c,'[86 State] preview='+Math.max(S86.popRules.minMultiplier,Math.min(S86.popRules.maxMultiplier,1+sum/S86.areaOf(b))).toFixed(4)+'; diagnostic only; not applied to FD');return 1}throw Error('occupation show <id>|preview <x> <z>')}catch(e){S86.reply(c,'[86 State] '+e);return 0}}

  S86.occPass = null

  S86.occFresh = {}
})
