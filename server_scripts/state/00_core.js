// 86 State Core — blocks 1–3. No Front Director writes.
;(function () {
  var version = '0.1.2'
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
  function checksum(text) {
    var h = 0
    for (var i = 0; i < text.length; i++) h = ((h << 5) - h + text.charCodeAt(i)) | 0
    return String(h)
  }
  function validateData(data) {
    object(data, 'storage.data')
    sections.forEach(function (name) { object(data[name], 'storage.data.' + name) })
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
    try {
      if(action==='status') {
        reply(context,'[86 State] storage='+s.mode+'; revision='+s.revision+'; A='+s.slots[0].kind+'; B='+s.slots[1].kind);return 1
      }
      if(action==='init') {
        if(s.mode!=='uninitialized') throw new Error('init permitted only for two missing slots')
        // Recheck disk before creating; prevents replacing files added since loading.
        if(s.paths.map(readSlot).some(function(x){return x.kind!=='missing'})) throw new Error('files changed; reload first')
        var data={}; sections.forEach(function(name){data[name]={}})
        writeSnapshot(s,data)
      } else if(action==='save') {
        if(s.mode!=='ready') throw new Error('storage not ready')
        writeSnapshot(s,s.data)
      } else if(action==='recover') {
        if(s.mode!=='recovery-required') throw new Error('no recoverable damaged slot')
        writeSnapshot(s,s.data)
      }
      reply(context,'[86 State] storage '+action+' OK; revision='+s.revision);return 1
    } catch(e) {console.error('[86 State] storage '+action+': '+e);reply(context,'[86 State] '+e);return 0}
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
        status = 'ready'
      }
      console.info('[86 State ' + version + '] ' + status)
    } catch (error) {
      config = null
      failure = String(error)
      status = 'failed'
      console.error('[86 State ' + version + '] initialization failed: ' + failure)
    }
  }
  function reply(context, message) {
    context.source.sendSystemMessage(Text.of(message))
  }
  ServerEvents.loaded(event => initialize(event.server))
  ServerEvents.tick(event => { if (status === 'pending') initialize(event.server) })
  ServerEvents.commandRegistry(event => {
    var Commands = event.commands
    event.register(Commands.literal('state')
      .requires(source => source.hasPermission(2))
      .then(Commands.literal('status').executes(context => {
        reply(context, '[86 State ' + version + '] ' + status + (failure ? ': ' + failure : ''))
        return status === 'failed' ? 0 : 1
      }))
      .then(Commands.literal('storage')
        .then(Commands.literal('status').executes(c => storageAction(c,'status')))
        .then(Commands.literal('init').executes(c => storageAction(c,'init')))
        .then(Commands.literal('save').executes(c => storageAction(c,'save')))
        .then(Commands.literal('recover').executes(c => storageAction(c,'recover'))))
      .then(Commands.literal('config').executes(context => {
        if (!config) { reply(context, '[86 State] ' + status + (failure ? ': ' + failure : '')); return 0 }
        reply(context, '[86 State] profile=' + config.profile + '; simulateWithoutPlayers=' + config.simulateWithoutPlayers + '; simulationSpeed=' + config.simulationSpeed + '; performance=' + JSON.stringify(config.performance))
        return 1
      }))
      .then(Commands.literal('modules').executes(context => {
        if (!config) { reply(context, '[86 State] ' + status + (failure ? ': ' + failure : '')); return 0 }
        reply(context, '[86 State] configured flags only: ' + moduleNames.map(function (name) { return name + '=' + config.modules[name] }).join(', '))
        return 1
      })))
  })
})()
