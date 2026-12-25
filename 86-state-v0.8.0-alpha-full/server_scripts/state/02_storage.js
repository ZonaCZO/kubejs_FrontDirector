// priority: 0
// 86 State — 02_storage. Registers a factory; no world access at load time.
state86Register('02_storage', function(S86) {
  S86.storage = null

  S86.sections = ['metadata','government','players','regions','settlements','politics','economy','enterprises','warehouses','factions','diplomacy','events']

  S86.checksum = function(text) {
      var h = 0
      for (var i = 0; i < text.length; i++) h = ((h << 5) - h + text.charCodeAt(i)) | 0
      return String(h)
    }

  S86.validateData = function(data) {
      S86.object(data, 'storage.data')
      S86.sections.forEach(function (name) { S86.object(data[name], 'storage.data.' + name) })
      var audit=data.metadata.audit
      if(audit!==undefined) {
        if(!Array.isArray(audit) || audit.length>S86.auditLimit) S86.fail('storage.data.metadata.audit','invalid audit list')
        audit.forEach(function(item) {
          S86.object(item,'audit entry')
          S86.number(item.time,0,9007199254740991,true,'audit.time')
          if(['info','error','warn'].indexOf(item.level)<0) S86.fail('audit.level','invalid level')
          ;[['action',64],['actor',128],['detail',256]].forEach(function(field) {
            if(typeof item[field[0]]!=='string' || item[field[0]].length>field[1]) S86.fail('audit.'+field[0],'invalid text')
          })
        })
      }
      S86.validatePopData(data)
      S86.validateEconomy(data)
      S86.validatePolitics(data)
      S86.validateFactions(data)
      S86.validateDiplomacy(data)
      S86.validateEvents(data)
      return data
    }

  S86.readSlot = function(path) {
      try {
        var raw = JsonIO.readJson(path)
        if (raw == null) return {kind:'missing'}
        var doc = JSON.parse(String(JsonIO.toString(raw)))
        S86.object(doc, 'snapshot')
        if (doc.schemaVersion !== 1) return {kind:'unsupported'}
        S86.number(doc.revision, 1, 9007199254740991, true, 'snapshot.revision')
        if (typeof doc.payload !== 'string' || typeof doc.checksum !== 'string' || S86.checksum(doc.revision + ':' + doc.payload) !== doc.checksum) throw new Error('checksum mismatch')
        return {kind:'valid', revision:doc.revision, payload:doc.payload, data:S86.validateData(JSON.parse(doc.payload))}
      } catch (e) { return {kind:'invalid', error:String(e)} }
    }

  S86.loadStorage = function(server) {
      var LevelResource = Java.loadClass('net.minecraft.world.level.storage.LevelResource')
      var dir = server.getWorldPath(LevelResource.ROOT).resolve('state')
      var paths = [dir.resolve('snapshot-a.json'), dir.resolve('snapshot-b.json')]
      var slots = paths.map(S86.readSlot)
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

  S86.writeSnapshot = function(s, data) {
      if (s.mode!=='ready' && s.mode!=='uninitialized' && s.mode!=='recovery-required') throw new Error('storage blocked')
      S86.validateData(data)
      var target=s.active===0?1:0
      var revision=s.revision+1
      S86.number(revision,1,9007199254740991,true,'revision')
      var payload=JSON.stringify(data)
      var envelope={schemaVersion:1,revision:revision,payload:payload,checksum:S86.checksum(revision+':'+payload)}
      try {
        JsonIO.write(s.paths[target],JsonIO.parseRaw(JSON.stringify(envelope)))
        var check=S86.readSlot(s.paths[target])
        if (check.kind!=='valid' || check.revision!==revision || check.payload!==payload) throw new Error('snapshot readback failed')
        s.slots[target]=check; s.active=target; s.revision=revision; s.data=check.data; s.dirty=false; s.mode='ready'
      } catch(e) { s.mode='blocked'; throw e }
    }

  S86.storageAction = function(context, action) {
      if(S86.status!=='ready' || !S86.storage){S86.reply(context,'[86 State] storage unavailable');return 0}
      var s=S86.storage
      var actor=S86.actorOf(context)
      try {
        if(action==='status') {
          S86.reply(context,'[86 State] storage='+s.mode+'; revision='+s.revision+'; A='+s.slots[0].kind+'; B='+s.slots[1].kind);return 1
        }
        if(action==='init') {
          if(s.mode!=='uninitialized') throw new Error('init permitted only for two missing slots')
          // Recheck disk before creating; prevents replacing files added since loading.
          if(s.paths.map(S86.readSlot).some(function(x){return x.kind!=='missing'})) throw new Error('files changed; reload first')
          var data={}; S86.sections.forEach(function(name){data[name]={}})
          S86.writeSnapshot(s,S86.auditedData(data,'storage.init',actor,s.revision+1))
        } else if(action==='save') {
          if(s.mode!=='ready') throw new Error('storage not ready')
          S86.writeSnapshot(s,S86.auditedData(s.data,'storage.'+action,actor,s.revision+1))
        } else if(action==='recover') {
          if(s.mode!=='recovery-required') throw new Error('no recoverable damaged slot')
          S86.writeSnapshot(s,S86.auditedData(s.data,'storage.'+action,actor,s.revision+1))
        }
        if(action==='init'||action==='recover'){S86.rebuildEnterpriseIndex();S86.rebuildHomes();S86.ouClock=S86.scheduler.simulationTick;S86.polClock=S86.scheduler.simulationTick}
        S86.operational('info','storage.'+action,actor,'revision='+s.revision)
        S86.reply(context,'[86 State] storage '+action+' OK; revision='+s.revision);return 1
      } catch(e) {S86.operational('error','storage.'+action,actor,e);S86.reply(context,'[86 State] '+e);return 0}
    }

  S86.storageReady = function(){return S86.status==='ready'&&S86.storage&&S86.storage.mode==='ready'}
})
