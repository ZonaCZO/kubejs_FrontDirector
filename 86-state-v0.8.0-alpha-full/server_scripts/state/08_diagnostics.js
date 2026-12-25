// priority: 0
// 86 State — 08_diagnostics. Registers a factory; no world access at load time.
state86Register('08_diagnostics', function(S86) {
  S86.diagnosticReport = function() {
      var checks=[]
      function add(id, result, detail) { checks.push({id:id,result:result,detail:S86.clean(detail,256)}) }
      add('core',S86.status==='ready'?'ok':S86.status==='failed'?'error':'info',S86.status+(S86.failure?': '+S86.failure:''))
      if(S86.status==='ready') {
        add('config',S86.config?'ok':'error',S86.config?'validated profile='+S86.config.profile:'missing runtime config')
        if(!S86.storage) add('storage','error','missing runtime storage')
        else {
          var mode=S86.storage.mode
          add('storage',mode==='ready'?'ok':mode==='blocked'?'error':'warn',mode+' revision='+S86.storage.revision+' A='+S86.storage.slots[0].kind+' B='+S86.storage.slots[1].kind+' dirty='+S86.storage.dirty+' (cached slot status)')
          if(mode==='ready' || mode==='recovery-required') {
            try {S86.validateData(S86.storage.data);add('schema','ok','in-memory sections valid')} catch(e) {add('schema','error',e)}
          } else add('schema','info','no usable snapshot')
        }
        var failed=S86.scheduler.tasks.filter(function(t){return t.failed}).length
        add('scheduler',failed?'error':S86.scheduler.overruns?'warn':'ok','tasks='+S86.scheduler.tasks.length+' failed='+failed+' overruns='+S86.scheduler.overruns+' maxMs='+S86.scheduler.maxMs.toFixed(3))
        var unknown=S86.integrations.filter(function(i){return i.policy==='candidate' && i.adapter!=='module-disabled' && i.presence!=='detected'}).length
        add('integrations','info','candidates not detected/unknown='+unknown+'; external adapters not implemented')
        if(S86.ecoReady()){var e=S86.eco({economy:Object.keys(S86.storage.data.economy).length?S86.storage.data.economy:{}}),pending=Object.keys(e.receipts).filter(function(k){return ['prepared','extracted'].indexOf(e.receipts[k].status)>=0}).length;add('economy',pending?'warn':'info','virtual ledger; unresolved receipts='+pending+'; physical intake='+S86.ecoRules.physicalIntake+'; Numismatics transfer not implemented')}
        if(S86.polReady()){var p=S86.polExisting(S86.storage.data);add('politics','info',p?'regime='+p.regime+'; laws='+Object.keys(p.laws).length+'; crises='+Object.keys(p.crises).length:'uninitialized; /state politics init')}
        if(S86.factionReady())add('factions','info','virtual registry='+Object.keys(S86.storage.data.factions).length+'; external NPC adapter not implemented');
        if(S86.eventReady())add('events','info','news='+((S86.storage.data.events.news||[]).length)+'; active='+Object.keys(S86.storage.data.events.active||{}).length);
        var front=S86.frontStatus()
        add('front',front.mode==='ready'?'ok':front.mode==='module-disabled'?'info':'warn',front.mode+'; read-only')
      }
      add('runtime','info','Minecraft interoperability requires in-game tests; administration and population prototype; runtime verification pending')
      var errors=checks.filter(function(c){return c.result==='error'}).length
      var warnings=checks.filter(function(c){return c.result==='warn'}).length
      return {version:S86.version,status:S86.status,errors:errors,warnings:warnings,checks:checks}
    }

  S86.showDiagnostics = function(context) {
      var report=S86.diagnosticReport()
      S86.reply(context,'[86 State '+report.version+'] diagnostics errors='+report.errors+' warnings='+report.warnings)
      report.checks.forEach(function(c){S86.reply(context,c.result.toUpperCase()+' '+c.id+': '+c.detail)})
      return report.errors===0?1:0
    }

  S86.validateSnapshots = function(context) {
      if(S86.status!=='ready' || !S86.storage){S86.reply(context,'[86 State] storage unavailable');return 0}
      // Explicit disk read only; never replace the in-memory state.
      var slots=S86.storage.paths.map(S86.readSlot)
      var valid=slots.filter(function(s){return s.kind==='valid'}).length
      var conflict=valid===2 && slots[0].revision===slots[1].revision && slots[0].payload!==slots[1].payload
      var bad=slots.some(function(s){return s.kind==='invalid'||s.kind==='unsupported'})
      var activeMatches=S86.storage.active<0 || (slots[S86.storage.active].kind==='valid' && slots[S86.storage.active].revision===S86.storage.revision && slots[S86.storage.active].payload===S86.storage.slots[S86.storage.active].payload)
      var newest=0
      slots.forEach(function(s){if(s.kind==='valid') newest=Math.max(newest,s.revision)})
      var mismatch=!activeMatches || newest!==S86.storage.revision
      S86.reply(context,'[86 State] disk validation A='+slots[0].kind+' B='+slots[1].kind+' valid='+valid+' conflict='+conflict+' runtimeMismatch='+mismatch+'; no changes made')
      return valid>0 && !conflict && !bad && !mismatch?1:0
    }
})
