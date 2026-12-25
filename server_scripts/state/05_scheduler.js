// priority: 0
// 86 State — 05_scheduler. Registers a factory; no world access at load time.
state86Register('05_scheduler', function(S86) {
  S86.scheduler = {tick:0, simulationTick:0, tasks:[], cursor:0, runs:0, errors:0, overruns:0, lastMs:0, maxMs:0}

  S86.clock = function(){return Date.now()}

  S86.registerTask = function(id, interval, simulation, step) {
      if(S86.scheduler.tasks.length>=64 || S86.scheduler.tasks.some(function(t){return t.id===id})) throw new Error('task limit or duplicate: '+id)
      S86.number(interval,1,72000,true,'task.interval')
      if(typeof step!=='function') throw new Error('task step required')
      S86.scheduler.tasks.push({id:id,interval:interval,simulation:simulation,step:step,due:(simulation?S86.scheduler.simulationTick:S86.scheduler.tick)+interval,failed:false})
    }

  S86.flushDirty = function(reason) {
      if(S86.status!=='ready' || !S86.storage || S86.storage.mode!=='ready' || !S86.storage.dirty) return false
      S86.writeSnapshot(S86.storage,S86.storage.data)
      S86.operational('info','storage.autosave','system',reason+' revision='+S86.storage.revision)
      return true
    }

  S86.setupScheduler = function() {
      // Optional high-resolution clock; coarse clock fallback is still bounded by step count.
      try { var System=Java.loadClass('java.lang.System'); var origin=Number(System.nanoTime()); if(isFinite(origin)) S86.clock=function(){return (Number(System.nanoTime())-origin)/1000000} } catch(e) {}
      S86.registerTask('storage.autosave',S86.config.performance.saveSeconds*20,false,function(){S86.flushDirty('periodic');return true})
    }

  S86.schedulerTick = function(server) {
      if(S86.status!=='ready') return
      S86.scheduler.tick++
      var simulate=S86.config.simulateWithoutPlayers
      if(!simulate) {try {simulate=server.getPlayerList().getPlayerCount()>0} catch(e) {simulate=false}}
      if(simulate) S86.scheduler.simulationTick+=S86.config.simulationSpeed
      var start=S86.clock(), count=S86.scheduler.tasks.length, examined=0, steps=0
      while(examined<count && steps<16 && S86.clock()-start<S86.config.performance.budgetMs) {
        var task=S86.scheduler.tasks[S86.scheduler.cursor]
        S86.scheduler.cursor=(S86.scheduler.cursor+1)%count; examined++
        var now=task.simulation?S86.scheduler.simulationTick:S86.scheduler.tick
        if(task.failed || (task.simulation && (!simulate || !S86.storage || S86.storage.mode!=='ready')) || now<task.due) continue
        steps++; S86.scheduler.runs++
        try {var complete=task.step(server) !== false; if(complete) task.due=now+task.interval}
        catch(e) {task.failed=true;S86.scheduler.errors++;S86.operational('error','scheduler.task','system',task.id+': '+e)}
      }
      S86.scheduler.lastMs=Math.max(0,S86.clock()-start)
      S86.scheduler.maxMs=Math.max(S86.scheduler.maxMs,S86.scheduler.lastMs)
      if(S86.scheduler.lastMs>S86.config.performance.budgetMs) S86.scheduler.overruns++
    }

  S86.showScheduler = function(context) {
      if(!S86.config || S86.status!=='ready'){S86.reply(context,'[86 State] scheduler unavailable');return 0}
      S86.reply(context,'[86 State] tick='+S86.scheduler.tick+'; simulationTick='+S86.scheduler.simulationTick+'; budgetMs='+S86.config.performance.budgetMs+'; runs='+S86.scheduler.runs+'; errors='+S86.scheduler.errors+'; overruns='+S86.scheduler.overruns+'; lastMs='+S86.scheduler.lastMs.toFixed(3)+'; maxMs='+S86.scheduler.maxMs.toFixed(3))
      S86.reply(context,'[86 State] tasks='+S86.scheduler.tasks.map(function(t){return t.id+':'+(t.failed?'failed':'scheduled')}).join(', '))
      return 1
    }
})
