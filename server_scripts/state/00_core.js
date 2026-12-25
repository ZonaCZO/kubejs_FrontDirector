// 86 State Core — blocks 1–9. No Front Director writes.
;(function () {
  var version = '0.1.8'
  var status = 'pending'
  var failure = ''
  var config = null
  var root = 'kubejs/config/state/'
  var moduleNames = ['administration', 'population', 'politics', 'economy', 'occupation', 'factions', 'diplomacy', 'events']
  var profileNames = ['economical', 'standard', 'detailed']

  function fail(path, reason) { throw new Error(path + ': ' + reason) }
  function object(value, path) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected object')
    return value
  }
  function bool(value, path) {
    if (typeof value !== 'boolean') fail(path, 'expected boolean')
    return value
  }
  function number(value, min, max, integer, path) {
    if (typeof value !== 'number' || !isFinite(value) || value < min || value > max || (integer && Math.floor(value) !== value)) {
      fail(path, 'expected ' + (integer ? 'integer' : 'number') + ' in range ' + min + '..' + max)
    }
    return value
  }
  function read(name, legacy) {
    var path = root + name + '.json'
    var value = object(JsonIO.read(path), path)
    if (value.schemaVersion !== 1 && !(legacy && value.schemaVersion === undefined)) fail(path, 'unsupported schemaVersion (expected 1)')
    return value
  }
  function loadConfig(general) {
    var m = object(read('modules', false).modules, 'modules.modules')
    var p = read('performance', false)
    var profiles = object(p.profiles, 'performance.profiles')
    if (profileNames.indexOf(p.profile) === -1) fail('performance.profile', 'unknown profile')
    var flags = {}
    moduleNames.forEach(function (name) { flags[name] = bool(m[name], 'modules.' + name) })
    var validated = {}
    profileNames.forEach(function (name) {
      var path = 'performance.profiles.' + name
      var item = object(profiles[name], path)
      validated[name] = {
        budgetMs: number(item.budgetMs, 0.1, 5, false, path + '.budgetMs'),
        warehouseSeconds: number(item.warehouseSeconds, 1, 3600, true, path + '.warehouseSeconds'),
        statisticsSeconds: number(item.statisticsSeconds, 1, 3600, true, path + '.statisticsSeconds'),
        syncSeconds: number(item.syncSeconds, 1, 3600, true, path + '.syncSeconds'),
        saveSeconds: number(item.saveSeconds, 5, 3600, true, path + '.saveSeconds')
      }
    })
    return {
      enabled: true,
      simulateWithoutPlayers: bool(general.simulateWithoutPlayers === undefined && general.schemaVersion === undefined ? true : general.simulateWithoutPlayers, 'general.simulateWithoutPlayers'),
      simulationSpeed: number(general.simulationSpeed === undefined && general.schemaVersion === undefined ? 1 : general.simulationSpeed, 0.1, 10, false, 'general.simulationSpeed'),
      modules: flags,
      profile: p.profile,
      performance: validated[p.profile]
    }
  }
  // Two independently verified slots; never write over the active slot.
  var storage = null
  var sections = ['metadata','government','players','regions','settlements','politics','economy','enterprises','warehouses','factions','diplomacy','events']
  // Bounded audit history in snapshots; operational diagnostics stay in RAM.
  var auditLimit = 256
  var runtimeLimit = 64
  var runtimeLog = []
  function clean(value, max) {
    return String(value == null ? '' : value).replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, max)
  }
  function entry(level, action, actor, detail) {
    return {time:Date.now(), level:level, action:clean(action,64), actor:clean(actor,128), detail:clean(detail,256)}
  }
  // Server-side capabilities. No government role grants until v0.2.
  var adminCapabilities = ['core.status','config.read','modules.read','storage.status','storage.init','storage.save','storage.recover','log.recent','log.audit','permissions.read','scheduler.read','integrations.read','bridge.read','diagnostics.read']
  function isOperator(source) {
    try { return !!source && source.hasPermission(2) === true } catch(e) { return false }
  }
  function can(source, capability) {
    return adminCapabilities.indexOf(capability) !== -1 && isOperator(source)
  }
  function actorOf(context) {
    var source=context.source
    var name='unknown'
    try { name=clean(source.getTextName(),80) || name } catch(e) {}
    try {
      var player=source.getPlayer()
      if(player) {
        var uuid=String(player.getUUID()).toLowerCase()
        if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uuid)) return 'player:'+uuid+' '+name
      }
    } catch(e) {}
    return name // legacy label only, not an authenticated player UUID
  }
  function guarded(capability, fn) {
    return function(context) {
      if(!can(context.source,capability)) {
        reply(context,'[86 State] permission denied')
        return 0
      }
      return fn(context)
    }
  }
  function showPermissions(context) {
    reply(context,'[86 State] actor='+actorOf(context)+'; authority=OP2+; GM and government grants not enabled')
    reply(context,'[86 State] capabilities='+adminCapabilities.join(', '))
    return 1
  }
  function operational(level, action, actor, detail) {
    var item=entry(level,action,actor,detail)
    runtimeLog.push(item)
    if(runtimeLog.length>runtimeLimit) runtimeLog.shift()
    var line='[86 State] '+item.level+' '+item.action+' actor='+item.actor+' '+item.detail
    if(level==='error') console.error(line); else console.info(line)
  }
  function auditedData(data, action, actor, revision) {
    var copy=JSON.parse(JSON.stringify(data))
    var history=copy.metadata.audit || []
    if(!Array.isArray(history)) throw new Error('invalid audit history')
    history.push(entry('info',action,actor,'committed revision='+revision))
    copy.metadata.audit=history.slice(-auditLimit)
    return copy
  }
  function showLog(context, persistent) {
    var list=runtimeLog
    if(persistent) {
      if(!storage || !storage.data) {reply(context,'[86 State] audit unavailable');return 0}
      list=storage.data.metadata.audit || []
    }
    reply(context,'[86 State] '+(persistent?'audit':'runtime')+' entries='+list.length+' (last 10)')
    list.slice(-10).forEach(function(item) {
      reply(context,clean(item.time,24)+' '+clean(item.level,12)+' '+clean(item.action,64)+' actor='+clean(item.actor,128)+' '+clean(item.detail,256))
    })
    return 1
  }
  function checksum(text) {
    var h = 0
    for (var i = 0; i < text.length; i++) h = ((h << 5) - h + text.charCodeAt(i)) | 0
    return String(h)
  }
  function validateData(data) {
    object(data, 'storage.data')
    sections.forEach(function (name) { object(data[name], 'storage.data.' + name) })
    var audit=data.metadata.audit
    if(audit!==undefined) {
      if(!Array.isArray(audit) || audit.length>auditLimit) fail('storage.data.metadata.audit','invalid audit list')
      audit.forEach(function(item) {
        object(item,'audit entry')
        number(item.time,0,9007199254740991,true,'audit.time')
        if(['info','error','warn'].indexOf(item.level)<0) fail('audit.level','invalid level')
        ;[['action',64],['actor',128],['detail',256]].forEach(function(field) {
          if(typeof item[field[0]]!=='string' || item[field[0]].length>field[1]) fail('audit.'+field[0],'invalid text')
        })
      })
    }
    return data
  }
  function readSlot(path) {
    try {
      var raw = JsonIO.readJson(path)
      if (raw == null) return {kind:'missing'}
      var doc = JSON.parse(String(JsonIO.toString(raw)))
      object(doc, 'snapshot')
      if (doc.schemaVersion !== 1) return {kind:'unsupported'}
      number(doc.revision, 1, 9007199254740991, true, 'snapshot.revision')
      if (typeof doc.payload !== 'string' || typeof doc.checksum !== 'string' || checksum(doc.revision + ':' + doc.payload) !== doc.checksum) throw new Error('checksum mismatch')
      return {kind:'valid', revision:doc.revision, payload:doc.payload, data:validateData(JSON.parse(doc.payload))}
    } catch (e) { return {kind:'invalid', error:String(e)} }
  }
  function loadStorage(server) {
    var LevelResource = Java.loadClass('net.minecraft.world.level.storage.LevelResource')
    var dir = server.getWorldPath(LevelResource.ROOT).resolve('state')
    var paths = [dir.resolve('snapshot-a.json'), dir.resolve('snapshot-b.json')]
    var slots = paths.map(readSlot)
    var s = {paths:paths, slots:slots, active:-1, revision:0, data:null, mode:'uninitialized', dirty:false}
    if (slots.some(function(x){return x.kind === 'unsupported'})) { s.mode='blocked'; return s }
    for (var i=0;i<2;i++) if (slots[i].kind==='valid' && (s.active<0 || slots[i].revision > slots[s.active].revision)) s.active=i
    if (s.active<0) {
      if (slots.some(function(x){return x.kind!=='missing'})) s.mode='blocked'
      return s
    }
    if (slots[0].kind==='valid' && slots[1].kind==='valid' && slots[0].revision===slots[1].revision && slots[0].payload!==slots[1].payload) {s.mode='blocked';return s}
    s.revision=slots[s.active].revision
    s.data=slots[s.active].data
    s.mode=slots.some(function(x){return x.kind==='invalid'}) ? 'recovery-required' : 'ready'
    return s
  }
  function writeSnapshot(s, data) {
    if (s.mode!=='ready' && s.mode!=='uninitialized' && s.mode!=='recovery-required') throw new Error('storage blocked')
    validateData(data)
    var target=s.active===0?1:0
    var revision=s.revision+1
    number(revision,1,9007199254740991,true,'revision')
    var payload=JSON.stringify(data)
    var envelope={schemaVersion:1,revision:revision,payload:payload,checksum:checksum(revision+':'+payload)}
    try {
      JsonIO.write(s.paths[target],JsonIO.parseRaw(JSON.stringify(envelope)))
      var check=readSlot(s.paths[target])
      if (check.kind!=='valid' || check.revision!==revision || check.payload!==payload) throw new Error('snapshot readback failed')
      s.slots[target]=check; s.active=target; s.revision=revision; s.data=check.data; s.dirty=false; s.mode='ready'
    } catch(e) { s.mode='blocked'; throw e }
  }
  function storageAction(context, action) {
    if(status!=='ready' || !storage){reply(context,'[86 State] storage unavailable');return 0}
    var s=storage
    var actor=actorOf(context)
    try {
      if(action==='status') {
        reply(context,'[86 State] storage='+s.mode+'; revision='+s.revision+'; A='+s.slots[0].kind+'; B='+s.slots[1].kind);return 1
      }
      if(action==='init') {
        if(s.mode!=='uninitialized') throw new Error('init permitted only for two missing slots')
        // Recheck disk before creating; prevents replacing files added since loading.
        if(s.paths.map(readSlot).some(function(x){return x.kind!=='missing'})) throw new Error('files changed; reload first')
        var data={}; sections.forEach(function(name){data[name]={}})
        writeSnapshot(s,auditedData(data,'storage.init',actor,s.revision+1))
      } else if(action==='save') {
        if(s.mode!=='ready') throw new Error('storage not ready')
        writeSnapshot(s,auditedData(s.data,'storage.'+action,actor,s.revision+1))
      } else if(action==='recover') {
        if(s.mode!=='recovery-required') throw new Error('no recoverable damaged slot')
        writeSnapshot(s,auditedData(s.data,'storage.'+action,actor,s.revision+1))
      }
      operational('info','storage.'+action,actor,'revision='+s.revision)
      reply(context,'[86 State] storage '+action+' OK; revision='+s.revision);return 1
    } catch(e) {operational('error','storage.'+action,actor,e);reply(context,'[86 State] '+e);return 0}
  }
  // Cooperative, server-thread scheduler. Each task must yield after bounded work.
  var scheduler = {tick:0, simulationTick:0, tasks:[], cursor:0, runs:0, errors:0, overruns:0, lastMs:0, maxMs:0}
  var clock = function(){return Date.now()}
  function registerTask(id, interval, simulation, step) {
    if(scheduler.tasks.length>=64 || scheduler.tasks.some(function(t){return t.id===id})) throw new Error('task limit or duplicate: '+id)
    number(interval,1,72000,true,'task.interval')
    if(typeof step!=='function') throw new Error('task step required')
    scheduler.tasks.push({id:id,interval:interval,simulation:simulation,step:step,due:(simulation?scheduler.simulationTick:scheduler.tick)+interval,failed:false})
  }
  function flushDirty(reason) {
    if(status!=='ready' || !storage || storage.mode!=='ready' || !storage.dirty) return false
    writeSnapshot(storage,storage.data)
    operational('info','storage.autosave','system',reason+' revision='+storage.revision)
    return true
  }
  function setupScheduler() {
    // Optional high-resolution clock; coarse clock fallback is still bounded by step count.
    try { var System=Java.loadClass('java.lang.System'); var origin=Number(System.nanoTime()); if(isFinite(origin)) clock=function(){return (Number(System.nanoTime())-origin)/1000000} } catch(e) {}
    registerTask('storage.autosave',config.performance.saveSeconds*20,false,function(){flushDirty('periodic');return true})
  }
  function schedulerTick(server) {
    if(status!=='ready') return
    scheduler.tick++
    var simulate=config.simulateWithoutPlayers
    if(!simulate) {try {simulate=server.getPlayerList().getPlayerCount()>0} catch(e) {simulate=false}}
    if(simulate) scheduler.simulationTick+=config.simulationSpeed
    var start=clock(), count=scheduler.tasks.length, examined=0, steps=0
    while(examined<count && steps<16 && clock()-start<config.performance.budgetMs) {
      var task=scheduler.tasks[scheduler.cursor]
      scheduler.cursor=(scheduler.cursor+1)%count; examined++
      var now=task.simulation?scheduler.simulationTick:scheduler.tick
      if(task.failed || (task.simulation && (!simulate || !storage || storage.mode!=='ready')) || now<task.due) continue
      steps++; scheduler.runs++
      try {var complete=task.step(server) !== false; if(complete) task.due=now+task.interval}
      catch(e) {task.failed=true;scheduler.errors++;operational('error','scheduler.task','system',task.id+': '+e)}
    }
    scheduler.lastMs=Math.max(0,clock()-start)
    scheduler.maxMs=Math.max(scheduler.maxMs,scheduler.lastMs)
    if(scheduler.lastMs>config.performance.budgetMs) scheduler.overruns++
  }
  function showScheduler(context) {
    if(!config || status!=='ready'){reply(context,'[86 State] scheduler unavailable');return 0}
    reply(context,'[86 State] tick='+scheduler.tick+'; simulationTick='+scheduler.simulationTick+'; budgetMs='+config.performance.budgetMs+'; runs='+scheduler.runs+'; errors='+scheduler.errors+'; overruns='+scheduler.overruns+'; lastMs='+scheduler.lastMs.toFixed(3)+'; maxMs='+scheduler.maxMs.toFixed(3))
    reply(context,'[86 State] tasks='+scheduler.tasks.map(function(t){return t.id+':'+(t.failed?'failed':'scheduled')}).join(', '))
    return 1
  }
  // Detection is not API verification. No external classes or gameplay calls.
  var integrationCatalog = [
    ['create','economy','candidate','create'],
    ['numismatics','economy','candidate','numismatics'],
    ['reborn','population','candidate','slimpatch'],
    ['ctov','population','candidate','ctov'],
    ['epic_villages','population','candidate',''],
    ['without_honor','factions','candidate',''],
    ['ftb_teams','administration','candidate','ftbteams'],
    ['opac','administration','candidate','openpartiesandclaims'],
    ['kubeui','','candidate','kubeui'],
    ['expanded_logistics','economy','candidate',''],
    ['numismatics_utils','economy','candidate',''],
    ['armed_mobs','','standalone',''],
    ['lost_cities','','standalone','lostcities'],
    ['advanced_electricity','','standalone',''],
    ['entityjs','','reserve','entityjs'],
    ['sovereign_villages','','excluded','']
  ]
  var integrations = []
  function setupIntegrations() {
    integrations = integrationCatalog.map(function(row) {
      var result={id:row[0],module:row[1],policy:row[2],modId:row[3],presence:'unknown',adapter:'not-implemented'}
      if(row[2]!=='candidate') {result.adapter=row[2];return result}
      if(row[1] && !config.modules[row[1]]) {result.adapter='module-disabled';return result}
      if(!row[3]) return result
      try {
        if(typeof Platform!=='undefined' && typeof Platform.isLoaded==='function') {
          result.presence=Platform.isLoaded(row[3])?'detected':'not-detected'
        }
      } catch(e) {result.presence='probe-error';operational('warn','integration.probe','system',row[0]+': '+e)}
      return result
    })
  }
  function showIntegrations(context) {
    if(status!=='ready'){reply(context,'[86 State] integrations unavailable');return 0}
    reply(context,'[86 State] integration candidates; presence does not verify API; no active adapters')
    integrations.forEach(function(item) {
      reply(context,item.id+': '+item.adapter+'; presence='+item.presence+(item.modId?' ('+item.modId+')':''))
    })
    return 1
  }
  // Read only: never initialize FD, refresh its config, or mutate its state.
  function frontStatus() {
    if(status!=='ready') return {mode:'core-unavailable'}
    if(!config.modules.occupation) return {mode:'module-disabled'}
    try {
      if(typeof fdControl!=='function' || typeof fdZoneSize!=='function' || typeof fdAllowedSector!=='function' || typeof fdInitialized==='undefined' || typeof fdConfig==='undefined') return {mode:'api-unavailable'}
      if(!fdInitialized || !fdConfig || !fdConfig.enabled) return {mode:'front-not-ready'}
      var size=number(fdZoneSize(),1,30000000,true,'front.zoneSize')
      return {mode:'ready',zoneSize:size}
    } catch(e) {return {mode:'probe-error'}}
  }
  function frontControlAt(dimension,x,z) {
    var info=frontStatus()
    if(info.mode!=='ready') return info
    if(dimension!=='minecraft:overworld') return {mode:'unsupported-dimension'}
    try {
      number(x,-30000000,30000000,true,'front.x')
      number(z,-30000000,30000000,true,'front.z')
      var sx=Math.floor(x/info.zoneSize), sz=Math.floor(z/info.zoneSize)
      if(!fdAllowedSector(sx,sz)) return {mode:'outside-war-area',sx:sx,sz:sz,zoneSize:info.zoneSize}
      var control=number(fdControl(sx,sz),0,100,true,'front.control')
      return {mode:'ready',sx:sx,sz:sz,zoneSize:info.zoneSize,robotControl:control}
    } catch(e) {return {mode:'query-error'}}
  }
  function showBridge(context) {
    var info=frontStatus()
    reply(context,'[86 State] FD bridge='+info.mode+(info.zoneSize?'; zoneSize='+info.zoneSize:'')+'; read-only; 0 is not ownership')
    return info.mode==='ready'?1:0
  }
  function showBridgeHere(context) {
    try {
      var player=context.source.getPlayer()
      if(!player) {reply(context,'[86 State] player required');return 0}
      var pos=player.blockPosition()
      var dimension=String(player.level().dimension().location())
      var result=frontControlAt(dimension,Number(pos.getX()),Number(pos.getZ()))
      reply(context,'[86 State] FD '+JSON.stringify(result))
      return result.mode==='ready'?1:0
    } catch(e) {reply(context,'[86 State] player position unavailable');return 0}
  }
  // Read-only, on-demand diagnostics. Never repair, write, or scan the world.
  function diagnosticReport() {
    var checks=[]
    function add(id, result, detail) { checks.push({id:id,result:result,detail:clean(detail,256)}) }
    add('core',status==='ready'?'ok':status==='failed'?'error':'info',status+(failure?': '+failure:''))
    if(status==='ready') {
      add('config',config?'ok':'error',config?'validated profile='+config.profile:'missing runtime config')
      if(!storage) add('storage','error','missing runtime storage')
      else {
        var mode=storage.mode
        add('storage',mode==='ready'?'ok':mode==='blocked'?'error':'warn',mode+' revision='+storage.revision+' A='+storage.slots[0].kind+' B='+storage.slots[1].kind+' dirty='+storage.dirty+' (cached slot status)')
        if(mode==='ready' || mode==='recovery-required') {
          try {validateData(storage.data);add('schema','ok','in-memory sections valid')} catch(e) {add('schema','error',e)}
        } else add('schema','info','no usable snapshot')
      }
      var failed=scheduler.tasks.filter(function(t){return t.failed}).length
      add('scheduler',failed?'error':scheduler.overruns?'warn':'ok','tasks='+scheduler.tasks.length+' failed='+failed+' overruns='+scheduler.overruns+' maxMs='+scheduler.maxMs.toFixed(3))
      var unknown=integrations.filter(function(i){return i.policy==='candidate' && i.adapter!=='module-disabled' && i.presence!=='detected'}).length
      add('integrations','info','candidates not detected/unknown='+unknown+'; external adapters not implemented')
      var front=frontStatus()
      add('front',front.mode==='ready'?'ok':front.mode==='module-disabled'?'info':'warn',front.mode+'; read-only')
    }
    add('runtime','info','Minecraft interoperability requires in-game tests; no gameplay modules implemented')
    var errors=checks.filter(function(c){return c.result==='error'}).length
    var warnings=checks.filter(function(c){return c.result==='warn'}).length
    return {version:version,status:status,errors:errors,warnings:warnings,checks:checks}
  }
  function showDiagnostics(context) {
    var report=diagnosticReport()
    reply(context,'[86 State '+report.version+'] diagnostics errors='+report.errors+' warnings='+report.warnings)
    report.checks.forEach(function(c){reply(context,c.result.toUpperCase()+' '+c.id+': '+c.detail)})
    return report.errors===0?1:0
  }
  function validateSnapshots(context) {
    if(status!=='ready' || !storage){reply(context,'[86 State] storage unavailable');return 0}
    // Explicit disk read only; never replace the in-memory state.
    var slots=storage.paths.map(readSlot)
    var valid=slots.filter(function(s){return s.kind==='valid'}).length
    var conflict=valid===2 && slots[0].revision===slots[1].revision && slots[0].payload!==slots[1].payload
    var bad=slots.some(function(s){return s.kind==='invalid'||s.kind==='unsupported'})
    var activeMatches=storage.active<0 || (slots[storage.active].kind==='valid' && slots[storage.active].revision===storage.revision && slots[storage.active].payload===storage.slots[storage.active].payload)
    var newest=0
    slots.forEach(function(s){if(s.kind==='valid') newest=Math.max(newest,s.revision)})
    var mismatch=!activeMatches || newest!==storage.revision
    reply(context,'[86 State] disk validation A='+slots[0].kind+' B='+slots[1].kind+' valid='+valid+' conflict='+conflict+' runtimeMismatch='+mismatch+'; no changes made')
    return valid>0 && !conflict && !bad && !mismatch?1:0
  }
  function initialize(server) {
    if (status !== 'pending') return
    try {
      var general = read('general', true)
      if (!bool(general.enabled, 'general.enabled')) {
        status = 'disabled'
      } else {
        config = loadConfig(general)
        storage = loadStorage(server)
        setupScheduler()
        setupIntegrations()
        status = 'ready'
      }
      operational('info','core.initialize','system',version+' '+status)
    } catch (error) {
      config = null
      failure = String(error)
      status = 'failed'
      operational('error','core.initialize','system',failure)
    }
  }
  function reply(context, message) {
    context.source.sendSystemMessage(Text.of(message))
  }
  ServerEvents.loaded(event => initialize(event.server))
  ServerEvents.tick(event => { if (status === 'pending') initialize(event.server); schedulerTick(event.server) })
  // Hook availability depends on the actual KubeJS build.
  if (typeof ServerEvents.unloaded === 'function') ServerEvents.unloaded(event => {
    try {flushDirty('shutdown')} catch(e) {operational('error','storage.shutdown','system',e)}
  })
  ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    event.register(Commands.literal('state')
      .requires(source => isOperator(source))
       .then(Commands.literal('diagnostics').executes(guarded('diagnostics.read',showDiagnostics)))
      .then(Commands.literal('validate').executes(guarded('diagnostics.read',validateSnapshots)))
      .then(Commands.literal('bridge')
        .then(Commands.literal('status').executes(guarded('bridge.read',showBridge)))
        .then(Commands.literal('here').executes(guarded('bridge.read',showBridgeHere))))
      .then(Commands.literal('integrations').executes(guarded('integrations.read',showIntegrations)))
      .then(Commands.literal('scheduler').executes(guarded('scheduler.read',showScheduler)))
      .then(Commands.literal('permissions').executes(guarded('permissions.read',showPermissions)))
      .then(Commands.literal('status').executes(guarded('core.status',context => {
        reply(context, '[86 State ' + version + '] ' + status + (failure ? ': ' + failure : ''))
        return status === 'failed' ? 0 : 1
      })))
      .then(Commands.literal('log')
        .then(Commands.literal('recent').executes(guarded('log.recent',c => showLog(c,false))))
        .then(Commands.literal('audit').executes(guarded('log.audit',c => showLog(c,true)))))
      .then(Commands.literal('storage')
        .then(Commands.literal('status').executes(guarded('storage.status',c => storageAction(c,'status'))))
        .then(Commands.literal('init').executes(guarded('storage.init',c => storageAction(c,'init'))))
        .then(Commands.literal('save').executes(guarded('storage.save',c => storageAction(c,'save'))))
        .then(Commands.literal('recover').executes(guarded('storage.recover',c => storageAction(c,'recover')))))
      .then(Commands.literal('config').executes(guarded('config.read',context => {
        if (!config) { reply(context, '[86 State] ' + status + (failure ? ': ' + failure : '')); return 0 }
        reply(context, '[86 State] profile=' + config.profile + '; simulateWithoutPlayers=' + config.simulateWithoutPlayers + '; simulationSpeed=' + config.simulationSpeed + '; performance=' + JSON.stringify(config.performance))
        return 1
      })))
      .then(Commands.literal('modules').executes(guarded('modules.read',context => {
        if (!config) { reply(context, '[86 State] ' + status + (failure ? ': ' + failure : '')); return 0 }
        reply(context, '[86 State] configured flags only: ' + moduleNames.map(function (name) { return name + '=' + config.modules[name] }).join(', '))
        return 1
      }))))
  })
})()
