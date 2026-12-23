// Front Director — KubeJS 2101 / NeoForge 1.21.1 / Warium CE
// Dynamic sector front. CaptureZone is not used.

var FD_BlockPos = Java.loadClass('net.minecraft.core.BlockPos')
var FD_Heightmap = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')
var FD_LostCities = Java.tryLoadClass('mcjty.lostcities.LostCities')
var FD_Registries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries')
var FD_StringReader = Java.loadClass('com.mojang.brigadier.StringReader')
var FD_SelectorParser = Java.loadClass('net.minecraft.commands.arguments.selector.EntitySelectorParser')
var FD_SummonCommand = Java.loadClass('net.minecraft.server.commands.SummonCommand')
var FD_ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
var FD_CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
var FD_Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3')

var FD_CONFIG = 'kubejs/config/front_director_v3.json'

function fcHost(player) {
  try {
    var server=player.server, profile=server.getSingleplayerProfile()
    return server.isSingleplayer() && profile!=null && String(profile.getId())===String(player.uuid)
  } catch(ignored) {return false}
}
function fcOwner(player) {return fcHost(player) || player.hasPermissions(2)}
function fcGranted(player) {
  return fcOwner(player) || player.server.persistentData.getBoolean('front_coop_gm_'+String(player.uuid))
}
function fcCanEdit(player) {
  return fcGranted(player) && player.persistentData.getBoolean('front_coop_gm_mode')
}
function fcWorldConfig(server,config) {
  if(!config)return config
  var text=String(server.persistentData.getString('front_coop_settings'))
  if(text) {
    var areas=JSON.parse(text)
    config.warAreas=areas.warAreas; config.safeZones=areas.safeZones; config.origins=areas.origins
  }
  return config
}
function fcDraft(player) {
  var text=String(player.persistentData.getString('front_coop_draft'))
  return text?JSON.parse(text):{}
}
function fcRect(a,b) {
  return {x1:Math.min(a.x,b.x),z1:Math.min(a.z,b.z),x2:Math.max(a.x,b.x),z2:Math.max(a.z,b.z)}
}
function fcValidate(draft,maxSide) {
  if(!draft.war || !draft.safe || !draft.origin)throw new Error('Mark war area, safe area and enemy origin first.')
  var rects=[draft.war,draft.safe]
  for(var i=0;i<rects.length;i++){
    var r=rects[i],keys=['x1','z1','x2','z2']
    for(var k=0;k<keys.length;k++)if(!isFinite(Number(r[keys[k]])) || Math.abs(Number(r[keys[k]]))>29000000)throw new Error('Invalid coordinates.')
    if(r.x2-r.x1<64 || r.z2-r.z1<64 || r.x2-r.x1>maxSide || r.z2-r.z1>maxSide)throw new Error('Area side must be 64..'+maxSide+' blocks.')
  }
  var o=draft.origin
  if(!isFinite(o.x)||!isFinite(o.z)||!fdInRect(o.x,o.z,draft.war)||fdInRect(o.x,o.z,draft.safe))
    throw new Error('Enemy origin must be inside war area and outside safe area.')
}
function fcSend(player,message,fromUi) {
  var server=player.server,draft=fcDraft(player)
  if(!fromUi && message) player.tell('[Фронт] '+message)
  if(!fromUi && (draft.war || draft.safe || draft.origin)) player.tell('[Фронт] Черновик: '+JSON.stringify(draft))
  player.sendData('front:coop_data',{language:String(player.persistentData.getString('front_language')||'ru'),
    granted:fcGranted(player),owner:fcOwner(player),active:fcCanEdit(player),
    draft:JSON.stringify(draft),message:message||'',armed:Number(player.persistentData.getLong('front_coop_confirm'))>fdGameTime(server),paused:server.persistentData.getBoolean('front_gm_paused')})
}
function fdUiText(data,key) {
  return String((typeof data.getString==='function' ? data.getString(key) : data[key]) || '')
}
function fdCoopRequest(event) {
  var player=event.player,server=player.server,action=fdUiText(event.data,'action')||'view',message=''
  var fromUi=typeof event.data.getBoolean==='function' && event.data.getBoolean('hq')
  try {
    if(action==='view'){fcSend(player,'',fromUi);return}
    if(!fcGranted(player))throw new Error('Only the host, an operator or appointed GM can configure war.')
    var now=fdGameTime(server)
    if(typeof fcuiAllow==='function' && !fcuiAllow(player,'legacy_'+action))return
    if(action==='mode') {
      player.persistentData.putBoolean('front_coop_gm_mode',!player.persistentData.getBoolean('front_coop_gm_mode'))
      player.persistentData.putLong('front_coop_confirm',0)
      fcSend(player,'',fromUi);return
    }
    if(action==='grant' || action==='revoke') {
      if(!fcOwner(player))throw new Error('Only the host or an operator may appoint a GM.')
      var name=fdUiText(event.data,'name')
      if(!/^[A-Za-z0-9_]{1,16}$/.test(name))throw new Error('Enter a player name.')
      var target=server.getPlayer(name)
      if(!target)throw new Error('The player must be online.')
      server.persistentData.putBoolean('front_coop_gm_'+String(target.uuid),action==='grant')
      if(action==='revoke')target.persistentData.putBoolean('front_coop_gm_mode',false)
      fcSend(player,'',fromUi);return
    }
    if(!fcCanEdit(player))throw new Error('Enable GM mode first.')
    if(!fdInitialized && !fdInitialize(server))throw new Error('Front director could not initialize.')
    var draft=fcDraft(player),cfg=JsonIO.read('kubejs/config/front_coop.json')||{}
    if(action!=='apply' && action!=='arm') {
      if(String(player.level.dimension)!=='minecraft:overworld')throw new Error('Mark positions in the Overworld.')
      var here={x:Math.floor(player.x),z:Math.floor(player.z)}
      if(action==='war_a')draft.warA=here
      else if(action==='war_b'){if(!draft.warA)throw new Error('Mark first corner.');draft.war=fcRect(draft.warA,here)}
      else if(action==='safe_a')draft.safeA=here
      else if(action==='safe_b'){if(!draft.safeA)throw new Error('Mark first corner.');draft.safe=fcRect(draft.safeA,here)}
      else if(action==='origin')draft.origin=here
      else if(action==='auto') {
        var side=Number(event.data.getInt('side')),direction=fdUiText(event.data,'direction')
        if([1024,2048,4096].indexOf(side)<0 || side>Number(cfg.maxWarSide||4096))throw new Error('Invalid area size.')
        var radius=Number(cfg.defaultSafeRadius||128),half=side/2,inset=fdZoneSize()
        draft.war=fcRect({x:here.x-half,z:here.z-half},{x:here.x+half,z:here.z+half})
        draft.safe=fcRect({x:here.x-radius,z:here.z-radius},{x:here.x+radius,z:here.z+radius})
        draft.origin={x:here.x,z:here.z}
        if(direction==='north')draft.origin.z-=half-inset
        else if(direction==='south')draft.origin.z+=half-inset
        else if(direction==='west')draft.origin.x-=half-inset
        else if(direction==='east')draft.origin.x+=half-inset
        else throw new Error('Invalid direction.')
      } else if(action==='clear')draft={}
      else throw new Error('Unknown action.')
      player.persistentData.putString('front_coop_draft',JSON.stringify(draft))
      player.persistentData.putLong('front_coop_confirm',0)
    } else {
      fcValidate(draft,Number(cfg.maxWarSide||4096))
      if(action==='arm'){
        player.persistentData.putLong('front_coop_confirm',now+200)
        player.persistentData.putLong('front_coop_revision',server.persistentData.getLong('front_coop_revision'))
      }
      else {
        if(Number(player.persistentData.getLong('front_coop_confirm'))<=now)throw new Error('Preview and confirm within 10 seconds.')
        if(Number(player.persistentData.getLong('front_coop_revision'))!==Number(server.persistentData.getLong('front_coop_revision')))
          throw new Error('Another GM changed boundaries. Review and confirm again.')
        // Validate the whole tactical sector, not just the origin block.
        var center=fdSectorCenter(fdSX(draft.origin.x),fdSZ(draft.origin.z))
        if(!fdInRect(center.x,center.z,draft.war)||fdInRect(center.x,center.z,draft.safe))
          throw new Error('The origin sector overlaps the safe area or lies outside war.')
        var areas={warAreas:[draft.war],safeZones:[draft.safe],origins:[draft.origin]}
        server.persistentData.putString('front_coop_settings',JSON.stringify(areas))
        server.persistentData.putLong('front_coop_revision',Number(server.persistentData.getLong('front_coop_revision'))+1)
        fdConfig=fcWorldConfig(server,fdConfig)
        var existing=fdWorld(server).getAllEntities().iterator()
        while(existing.hasNext()){
          var entity=existing.next()
          if(fdIsRobot(entity) && fdInSafeZone(entity.x,entity.z))entity.discard()
        }
        fdTerrainCache={};fdCityCache={};fdSupplyCache={}
        fdSetControl(fdSX(draft.origin.x),fdSZ(draft.origin.z),100)
        fdRebuildSupply();fdSave(server)
        server.persistentData.putBoolean('front_gm_paused',true)
        player.persistentData.putLong('front_coop_confirm',0)
        message='Границы применены. Возобновить войну: /front gm resume'
      }
    }
    fcSend(player,message,fromUi)
  } catch(error) {fcSend(player,String(error).slice(0,180),fromUi)}
}
NetworkEvents.dataReceived('front:coop_request',fdCoopRequest)
PlayerEvents.loggedOut(event=>{
  event.player.persistentData.putBoolean('front_coop_gm_mode',false)
  event.player.persistentData.putLong('front_coop_confirm',0)
})
var FD_CHECK_TICKS = 400 // 20 seconds; low-CPU profile
var FD_OCCUPATION_ENTRY_TICKS = 20

var fdConfig = null
var fdState = {}
var fdTick = 0
var fdOccupationChecks = {}
var fdExpansionClock = 0
var fdDirty = false
var fdInitialized = false
var fdCityCache = {}
var fdCombatTick = 0
var fdSharedIntel = null
var fdTrackedRobots = []
var fdTrackedSem = []
var fdTrackedVehicles = []
var fdVehicleDamageState = {}
var fdEntityScanTick = -999999
var fdCombatCursor = 0
var fdTerrainCache = {}
var fdSupplyCache = {}
var fdSettlementCivilians = {}
var fdOps = fdNewOperations()
var fdOpsDirty = false
var fdMapConfigWarning = ''
var fdNextRearAirRaid = 0
function fdZoneSize() { return Number(fdConfig.frontZoneSize || 64) }
function fdMajorX(x) { return Math.floor(x / Number(fdConfig.sectorSize)) }
function fdMajorZ(z) { return Math.floor(z / Number(fdConfig.sectorSize)) }
function fdMajorKey(sx,sz) {
  return fdKey(fdMajorX((sx+0.5)*fdZoneSize()),fdMajorZ((sz+0.5)*fdZoneSize()))
}
function fdZoneLabel(sx,sz) {
  var n=Number(fdConfig.sectorSize)/fdZoneSize()
  return String.fromCharCode(65+sx-Math.floor(sx/n)*n)+(1+sz-Math.floor(sz/n)*n)
}
function fdMajorCenter(sx,sz) {
  var size=Number(fdConfig.sectorSize)
  return {x:(sx+0.5)*size,z:(sz+0.5)*size}
}
function fdStateStorage() { return 'front_director_v8_zones_'+fdZoneSize() }
function fdOpsStorage() { return 'front_director_v8_ops_'+fdZoneSize() }
function fdExpandLegacy(source) {
  var expanded={},n=Number(fdConfig.sectorSize)/fdZoneSize()
  Object.keys(source || {}).forEach(key => {
    var pair=key.split(','),sx=Number(pair[0]),sz=Number(pair[1])
    if(!isFinite(sx) || !isFinite(sz)) return
    for(var x=0;x<n;x++) for(var z=0;z<n;z++) expanded[fdKey(sx*n+x,sz*n+z)]=source[key]
  })
  return expanded
}

// Called by the map bridge every 20 seconds, not on every game tick.
function fdRefreshMapConfig(server) {
  if (!fdInitialized) return
  try {
    var next = fcWorldConfig(server, JsonIO.read(FD_CONFIG))
    if (!next) throw new Error('Config missing or invalid JSON')
    if (Number(next.sectorSize)!==Number(fdConfig.sectorSize))
      throw new Error('sectorSize changed: live reload refused to preserve sector ownership; use a planned war reset')
    if(Number(next.frontZoneSize || 64)!==fdZoneSize()) throw new Error('frontZoneSize change requires planned migration; live reload refused')
    var lists=['warAreas','safeZones','origins']
    for(var l=0;l<lists.length;l++) {
      var list=next[lists[l]]
      if(list==null || typeof list.length==='undefined') throw new Error('Invalid '+lists[l])
      for(var i=0;i<list.length;i++) {
        var fields=lists[l]==='origins'?['x','z']:['x1','z1','x2','z2']
        for(var f=0;f<fields.length;f++) {
          if(list[i][fields[f]]==null || !isFinite(Number(list[i][fields[f]]))) throw new Error('Invalid coordinate in '+lists[l])
        }
      }
    }
    var changed=JSON.stringify([next.warAreas,next.safeZones,next.origins])!==
      JSON.stringify([fdConfig.warAreas,fdConfig.safeZones,fdConfig.origins])
    if(changed) {
      fdConfig.warAreas=next.warAreas
      fdConfig.safeZones=next.safeZones
      fdConfig.origins=next.origins
      fdTerrainCache={}; fdCityCache={}; fdSupplyCache={}
      for(var o=0;o<fdConfig.origins.length;o++) {
        var origin=fdConfig.origins[o],sx=fdSX(origin.x),sz=fdSZ(origin.z)
        if(fdAllowedSector(sx,sz) && fdState[fdKey(sx,sz)]==null) fdSetControl(sx,sz,100)
      }
      fdRebuildSupply()
      console.info('[Front Map] War areas, safe zones and origins reloaded; existing sector state preserved')
    }
    fdMapConfigWarning=''
  } catch(error) {
    var warning=String(error)
    if(warning!==fdMapConfigWarning) console.error('[Front Map] Keeping previous config: '+warning)
    fdMapConfigWarning=warning
  }
}

var FD_AI_INTERVAL = 80 // 4 seconds; low-CPU combat network
var FD_ENTITY_SCAN_INTERVAL = 400 // full world scan only every 20 seconds
var FD_AI_BATCH = 8 // spread robot AI work across multiple checks
var FD_INTEL_TTL = 20 * 30 // 30 seconds
var FD_SEM_DETECTION_RANGE_SQ = 16 * 16
var FD_INTEL_GRID = 32 // reported coordinates are deliberately approximate

function fdCmd(server, command) {
  server.runCommandSilent(command)
}

function fdTell(server, text, color) {
  var safe = String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  fdCmd(server, `tellraw @a {"text":"[Фронт] ${safe}","color":"${color || 'gold'}"}`)
}

function fdLoadConfig(server) {
  fdConfig = fcWorldConfig(server, JsonIO.read(FD_CONFIG))
  if (!fdConfig) throw new Error(`Не найден ${FD_CONFIG}`)
  var major=Number(fdConfig.sectorSize),small=fdZoneSize()
  if(!isFinite(major) || !isFinite(small) || small<32 || major%small!==0 || major/small>8)
    throw new Error('frontZoneSize must divide sectorSize, minimum 32 and maximum 8 zones per side')
  var requiredLists=['warAreas','safeZones','origins','robotEntities','alliedEntities']
  for(var l=0;l<requiredLists.length;l++) {
    var list=fdConfig[requiredLists[l]]
    if(list==null || typeof list.length==='undefined')throw new Error('Invalid '+requiredLists[l]+' list')
  }
  if(fdConfig.warAreas.length===0)throw new Error('At least one war area is required')
  if(fdConfig.origins.length===0)throw new Error('At least one invasion origin is required')
  if(fdConfig.robotEntities.length===0)throw new Error('robotEntities cannot be empty')
  var numericRules={
    expansionIntervalMinutes:[0.05,1440],sectorsAdvancedPerCycle:[1,128],
    expansionControlGain:[0,100],expansionSourceControl:[1,100],activeRadiusSectors:[0,8],
    absoluteRobotCapPerSector:[1,256],minimumSurfaceY:[-64,320],maximumSurfaceY:[-63,384]
  }
  Object.keys(numericRules).forEach(name=>{
    var value=Number(fdConfig[name]),range=numericRules[name]
    if(!isFinite(value)||value<range[0]||value>range[1])throw new Error('Invalid '+name+': '+fdConfig[name])
  })
  var optionalNumericRules={siegeMortarMinimum:[0,4],settlementCivilianMinimum:[1,64],
    backgroundSectorsPerCycle:[0,16],rememberedDefenceMinimum:[1,64],assaultHandoffControl:[1,95],spearheadSlotsPerCycle:[0,32],
    rapidAdvancePaceThreshold:[100,400],rapidAdvanceSectorMultiplier:[1,8],rapidAdvanceSpearheadSlots:[1,32],
    rapidUnopposedControlGain:[1,100],
    sweepSquadMinimumSize:[0,12],sweepControlGainPerCheck:[0,10],
    breakthroughPreparationMinutes:[0.25,30],breakthroughAssaultMinutes:[1,60],
    breakthroughCooldownMinutes:[1,240],breakthroughMaxDepth:[1,8],breakthroughLossLimit:[1,128],
    breakthroughControlMultiplier:[1,5],breakthroughCapMultiplier:[1,3],
    breakthroughExtraBatch:[0,12],breakthroughAbsoluteCapBonus:[0,32],breakthroughRiverChanceMultiplier:[1,5],
    heavyArmorChancePerUnit:[0,1],heavyArmorMinimumControl:[0,100],heavyArmorMaxPerMajorSector:[0,8],
    riverExpansionFactor:[0,1],riverControlFactor:[0.05,1],
    aiCommandRadiusBlocks:[64,768],aiCommandIntervalTicks:[20,200],aiBatchSize:[1,64],
    aiAdvanceSpeed:[0.5,2],aiRallyEdgeFraction:[0.1,0.45],
    ciwsChancePerUnit:[0,1],ciwsMinimumControl:[0,100],ciwsMaxPerMajorSector:[0,8],
    ciwsAircraftDamageMultiplier:[1,5],heavyArmorVehicleDamageMultiplier:[1,5],mortarVehicleDamageMultiplier:[1,5],
    frontlineMinimumRobots:[0,32],frontlineReservePerAlert:[0,8],resistanceAlertMaximum:[0,8],resistanceAlertDecayMinutes:[1,120],
    reactionMobilizeAlert:[1,8],reactionCounterattackAlert:[1,8],reactionMaximumUnits:[0,24],reactionRearReserve:[0,12],reactionDurationMinutes:[1,60],
    rearAirRaidIntervalMinutes:[1,120],rearAirRaidChance:[0,1],rearAirRaidMaximumAircraft:[0,4],
    rearAirRaidMinimumFrontDistance:[1,16],rearAirRaidMaximumFrontDistance:[1,32],scoutDesignationRange:[16,512],
    scoutIntelSeconds:[5,180],mortarDroneCorrectionRange:[32,512],vehicleDetectionRange:[16,512],
    vehicleResponseDelayMinimumSeconds:[5,600],vehicleResponseDelayMaximumSeconds:[5,900],vehicleThreatMemoryMinutes:[1,60],
    vehicleResponseHeavyPerZone:[0,4],vehicleResponseHeavyPerMajorSector:[0,8],vehicleResponseCiwsPerZone:[0,4],vehicleResponseCiwsPerMajorSector:[0,8]}
  Object.keys(optionalNumericRules).forEach(name=>{
    if(fdConfig[name]==null)return
    var value=Number(fdConfig[name]),range=optionalNumericRules[name]
    if(!isFinite(value)||value<range[0]||value>range[1])throw new Error('Invalid '+name+': '+fdConfig[name])
  })
  if(Number(fdConfig.minimumSurfaceY)>=Number(fdConfig.maximumSurfaceY))throw new Error('minimumSurfaceY must be lower than maximumSurfaceY')
  var rectLists=['warAreas','safeZones']
  for(var r=0;r<rectLists.length;r++)for(var i=0;i<fdConfig[rectLists[r]].length;i++) {
    var rect=fdConfig[rectLists[r]][i]
    for(var f=0;f<4;f++)if(!isFinite(Number(rect[['x1','z1','x2','z2'][f]])))throw new Error('Invalid coordinate in '+rectLists[r])
  }
  for(var o=0;o<fdConfig.origins.length;o++)if(!isFinite(Number(fdConfig.origins[o].x))||!isFinite(Number(fdConfig.origins[o].z)))throw new Error('Invalid invasion origin')
}

function fdWorld(server) {
  return server.overworld()
}

function fdKey(sx, sz) { return sx + ',' + sz }
function fdSX(x) { return Math.floor(x / fdZoneSize()) }
function fdSZ(z) { return Math.floor(z / fdZoneSize()) }
function fdOptionNumber(name, fallback) {
  return fdConfig[name] == null ? fallback : Number(fdConfig[name])
}

var fdLastGameTime = 0
var fdGameTimeWarningShown = false
function fdGameTime(server) {
  try {
    var value=Number(fdWorld(server).getGameTime())
    if(isFinite(value)){fdLastGameTime=value;return value}
  } catch (firstError) {
    try {
      var fallback=Number(fdWorld(server).getDayTime())
      if(isFinite(fallback)){fdLastGameTime=fallback;return fallback}
    } catch (secondError) {}
    if(!fdGameTimeWarningShown){console.warn('[Front Director] Cannot read world game time: '+firstError);fdGameTimeWarningShown=true}
  }
  return fdLastGameTime
}

function fdNewOperations() {
  return {
    liberated: {}, protection: {}, garrisons: {}, alerts: {}, alertUpdated: {},
    breaches: {}, vehicleThreats: {}, breakthrough: null, breakthroughCooldownUntil: 0
  }
}

function fdOpsLoad(server) {
  var migrated = false
  try {
    var currentStorage=fdOpsStorage()
    migrated=server.persistentData.contains(currentStorage) || Number(server.persistentData.getInt(currentStorage+'_parts'))>0
    var encodedOps=fdReadPersistentChunks(server.persistentData,migrated?currentStorage:'front_director_v6_ops')
    fdOps = encodedOps ? JSON.parse(encodedOps) : fdNewOperations()
  } catch (error) {
    console.error('[Front Director v6] operations state reset: ' + error)
    fdOps = fdNewOperations()
  }
  if (!fdOps.liberated) fdOps.liberated = {}
  if (!fdOps.protection) fdOps.protection = {}
  if (!fdOps.garrisons) fdOps.garrisons = {}
  if (!fdOps.alerts) fdOps.alerts = {}
  if (!fdOps.alertUpdated) fdOps.alertUpdated = {}
  if (!fdOps.breaches) fdOps.breaches = {}
  if (!fdOps.vehicleThreats) fdOps.vehicleThreats = {}
  if (!fdOps.breakthrough) fdOps.breakthrough = null
  if (!fdOps.breakthroughCooldownUntil) fdOps.breakthroughCooldownUntil = 0
  if(!migrated) {
    fdOps.liberated=fdExpandLegacy(fdOps.liberated)
    fdOps.protection=fdExpandLegacy(fdOps.protection)
    fdOps.alerts=fdExpandLegacy(fdOps.alerts)
    fdOpsDirty=true
    fdOpsSave(server)
  }
}

function fdOpsSave(server) {
  if (!fdOpsDirty) return
  fdWritePersistentChunks(server.persistentData,fdOpsStorage(),JSON.stringify(fdOps))
  fdOpsDirty = false
}

function fdRandomFrom(list, fallback) {
  if (list == null || list.length === 0) return fallback
  return String(list[Math.floor(Math.random() * list.length)])
}

function fdInfantryType() {
  return fdRandomFrom(fdConfig.infantryEntities, fdRandomFrom([
    'wariumce:striker',
    'wariumce:striker',
    'wariumce:rifler',
    'wariumce:rifler',
    'wariumce:worker',
    'wariumce:breacher',
    'wariumce:scout',
    'wariumce:assassin'
  ], 'wariumce:striker'))
}

function fdSupportType() {
  return fdRandomFrom(fdConfig.supportEntities, fdRandomFrom([
    'wariumce:breacher',
    'wariumce:scout',
    'wariumce:assassin',
    'wariumce:commander'
  ], 'wariumce:breacher'))
}

function fdIsAircraftType(type) {
  var aircraft = fdConfig.aircraftEntities || ['wariumce:hunter']
  for (var i = 0; i < aircraft.length; i++) {
    if (String(aircraft[i]) === String(type)) return true
  }
  return false
}

function fdSectorCenter(sx, sz) {
  var size = fdZoneSize()
  return { x: sx * size + Math.floor(size / 2), z: sz * size + Math.floor(size / 2) }
}

function fdInRect(x, z, rect) {
  return x >= Math.min(rect.x1, rect.x2) && x <= Math.max(rect.x1, rect.x2) &&
    z >= Math.min(rect.z1, rect.z2) && z <= Math.max(rect.z1, rect.z2)
}

function fdInWarArea(x, z) {
  for (var i = 0; i < fdConfig.warAreas.length; i++) {
    if (fdInRect(x, z, fdConfig.warAreas[i])) return true
  }
  return false
}

function fdInSafeZone(x, z) {
  for (var i = 0; i < fdConfig.safeZones.length; i++) {
    if (fdInRect(x, z, fdConfig.safeZones[i])) return true
  }
  return false
}

function fdAllowedSector(sx, sz) {
  var c = fdSectorCenter(sx, sz)
  return fdInWarArea(c.x, c.z) && !fdInSafeZone(c.x, c.z)
}

function fdIsOceanBiome(holder, id) {
  if (id.indexOf('ocean') >= 0) return true
  // KubeJS routes Holder.is(...) through its ID converter. Read native tag IDs here.
  var tags = holder.tags().iterator()
  while (tags.hasNext()) {
    if (String(tags.next().location()) === 'minecraft:is_ocean') return true
  }
  return false
}

function fdBiomeInfoAtLoaded(level, x, z) {
  if (!level.getChunkSource().hasChunk(x >> 4, z >> 4)) return null
  try {
    var y = level.getHeight(FD_Heightmap.MOTION_BLOCKING_NO_LEAVES, x, z)
    var holder = level.getBiome(new FD_BlockPos(x, y, z))
    var key = holder.unwrapKey()
    var id=key.isPresent()?String(key.get().location()):''
    return {id:id,ocean:fdIsOceanBiome(holder,id)}
  } catch (ignored) {}
  return null
}

function fdRoleInfantryType(role) {
  if (role === 'sweep') return fdRandomFrom(fdConfig.sweepEntities, fdRandomFrom([
    'wariumce:striker','wariumce:rifler','wariumce:breacher',
    'wariumce:scout','wariumce:assassin'
  ],'wariumce:striker'))
  if (role === 'gendarmerie') return fdRandomFrom(fdConfig.gendarmerieEntities, fdRandomFrom([
    'wariumce:striker','wariumce:rifler','wariumce:worker','wariumce:scout'
  ],'wariumce:striker'))
  return fdRandomFrom(fdConfig.assaultEntities, fdRandomFrom([
    'wariumce:striker','wariumce:striker','wariumce:rifler',
    'wariumce:rifler','wariumce:worker','wariumce:breacher'
  ],'wariumce:striker'))
}

function fdHeavyArmorEntities() {
  return fdConfig.heavyArmorEntities || ['wariumce:decimator','wariumce:prototype_eradicator','wariumce:eradicator']
}

function fdIsHeavyArmorType(type) {
  var armor=fdHeavyArmorEntities()
  for(var i=0;i<armor.length;i++)if(String(armor[i])===String(type))return true
  return false
}

function fdCountEntityTypes(server,types,box) {
  var total=0
  for(var i=0;i<types.length;i++)total+=fdCount(server,`@e[type=${String(types[i])},tag=fd_robot,${box}]`)
  return total
}

function fdBiomeIdAtLoaded(level, x, z) {
  var info=fdBiomeInfoAtLoaded(level,x,z)
  return info?info.id:''
}

function fdSectorTerrain(level, sx, sz) {
  var key = fdKey(sx, sz)
  if (fdTerrainCache[key] != null) return fdTerrainCache[key]
  var size = fdZoneSize()
  var startX = sx * size
  var startZ = sz * size
  var points = [[0.5,0.5],[0.25,0.25],[0.75,0.25],[0.25,0.75],[0.75,0.75]]
  var peaks = 0
  var rivers = 0
  var oceans = 0
  var known = 0
  for (var i = 0; i < points.length; i++) {
    var info = fdBiomeInfoAtLoaded(level,
      Math.floor(startX + size * points[i][0]),
      Math.floor(startZ + size * points[i][1]))
    if (!info) continue
    var id=info.id
    known++
    if (id.indexOf('peak') >= 0 || id.indexOf('mountain') >= 0) peaks++
    if (id.indexOf('river') >= 0) rivers++
    if (info.ocean) oceans++
  }
  // Unknown/unloaded terrain never forces chunk generation on the server thread.
  var result = { name: 'обычная местность', factor: 1.0 }
  if (oceans > 0 && oceans / known >= 0.5) result = { name: 'океан', factor: 0, ocean: true }
  else if (rivers > 0) result = { name: 'река', factor: fdOptionNumber('riverControlFactor',0.5),
    crossingChance:fdOptionNumber('riverExpansionFactor',0.2) }
  else if (peaks > 0) result = { name: 'горы', factor: fdOptionNumber('peakExpansionFactor', 0.35) }
  if (known === points.length) fdTerrainCache[key] = result
  return result
}

function fdControl(sx, sz) {
  var v = fdState[fdKey(sx, sz)]
  return v == null ? 0 : Number(v)
}

function fdSetControl(sx, sz, value) {
  var key = fdKey(sx, sz)
  var old = fdControl(sx, sz)
  var next = Math.max(0, Math.min(100, Math.round(value)))
  if (old === next) return
  if (next === 0) delete fdState[key]
  else fdState[key] = next
  fdDirty = true
}

function fdSave(server) {
  if (!fdDirty) return
  fdWritePersistentChunks(server.persistentData,fdStateStorage(),JSON.stringify(fdState))
  fdDirty = false
}

function fdLoadState(server) {
  var migrated = false
  try {
    var currentStorage=fdStateStorage()
    migrated=server.persistentData.contains(currentStorage) || Number(server.persistentData.getInt(currentStorage+'_parts'))>0
    var encodedState=fdReadPersistentChunks(server.persistentData,migrated?currentStorage:'front_director_v3_state')
    fdState=encodedState?JSON.parse(encodedState):{}
  } catch (error) {
    console.error('[Front Director v3] state reset: ' + error)
    fdState = {}
  }
  if(!migrated) { fdState=fdExpandLegacy(fdState); fdDirty=true }
  for (var i = 0; i < fdConfig.origins.length; i++) {
    fdSetControl(
      fdSX(fdConfig.origins[i].x),
      fdSZ(fdConfig.origins[i].z),
      100
    )
  }
  fdSave(server)
}

function fdNearestOriginDistance(sx, sz) {
  var c = fdSectorCenter(sx, sz)
  var best = 999999999
  for (var i = 0; i < fdConfig.origins.length; i++) {
    var dx = c.x - Number(fdConfig.origins[i].x)
    var dz = c.z - Number(fdConfig.origins[i].z)
    best = Math.min(best, Math.sqrt(dx * dx + dz * dz))
  }
  return best
}

function fdStrength(sx, sz) {
  var distance = fdNearestOriginDistance(sx, sz)
  var falloff = Math.max(0.20, 1.0 - distance / Number(fdConfig.fullSafetyDistance))
  return falloff
}

function fdNeighborHasControl(sx, sz, minimum) {
  return fdControl(sx + 1, sz) >= minimum || fdControl(sx - 1, sz) >= minimum ||
    fdControl(sx, sz + 1) >= minimum || fdControl(sx, sz - 1) >= minimum
}

function fdIsFrontier(sx, sz) {
  var control = fdControl(sx, sz)
  if (control > 0 && control < 100) return true
  if (control === 0) return fdNeighborHasControl(sx, sz, Number(fdConfig.expansionSourceControl))
  return fdControl(sx + 1, sz) < 50 || fdControl(sx - 1, sz) < 50 ||
    fdControl(sx, sz + 1) < 50 || fdControl(sx, sz - 1) < 50
}

function fdRebuildSupply() {
  var supplied = {}
  var queue = []
  var minimum = fdOptionNumber('supplyControlMinimum', 50)
  for (var i = 0; i < fdConfig.origins.length; i++) {
    var sx = fdSX(fdConfig.origins[i].x)
    var sz = fdSZ(fdConfig.origins[i].z)
    var key = fdKey(sx, sz)
    supplied[key] = true
    queue.push({sx: sx, sz: sz})
  }
  var dirs = [[1,0],[-1,0],[0,1],[0,-1]]
  for(var q=0;q<queue.length;q++) {
    var current = queue[q]
    for (var d = 0; d < dirs.length; d++) {
      var nx = current.sx + dirs[d][0]
      var nz = current.sz + dirs[d][1]
      var nk = fdKey(nx, nz)
      if (supplied[nk] || fdControl(nx, nz) < minimum) continue
      supplied[nk] = true
      queue.push({sx: nx, sz: nz})
    }
  }
  fdSupplyCache = supplied
}

function fdIsSupplied(sx, sz) {
  return fdSupplyCache[fdKey(sx, sz)] === true
}

function fdAssaultHandoffControl() {
  return Math.max(1,Math.min(95,fdOptionNumber('assaultHandoffControl',25)))
}

function fdRapidAdvance(server) {
  return fdWarPace(server)>=fdOptionNumber('rapidAdvancePaceThreshold',400)
}

function fdRememberedResistance(server,sx,sz) {
  fwLoad(server)
  var defence=fwData.defence[fdKey(sx,sz)] || {}
  var garrison=fdOps.garrisons[fdMajorKey(sx,sz)]
  var strength=Math.max(0,Number(defence.strength || 0))
  return {strength:strength,garrison:garrison && Number(garrison.strength)>0,
    sufficient:Boolean(defence.sufficient) || strength>=fdOptionNumber('rememberedDefenceMinimum',5)}
}

function fdBackgroundTerrain(server,level,sx,sz,survey) {
  var key=fdKey(sx,sz)
  if(fdTerrainCache[key]!=null)return fdTerrainCache[key]
  var record=survey[key]
  if(!record || Number(record.known || 0)<1) {
    return fdConfig.backgroundRequiresKnownTerrain===false ? {name:'обычная местность',factor:1.0} : null
  }
  if(record.ocean || record.terrain==='ocean')return {name:'океан',factor:0,ocean:true}
  if(record.river || record.terrain==='river')return {name:'река',factor:fdOptionNumber('riverControlFactor',0.5),
    crossingChance:fdOptionNumber('riverExpansionFactor',0.2)}
  if(record.mountain || record.terrain==='mountain')return {name:'горы',factor:fdOptionNumber('peakExpansionFactor',0.35)}
  return {name:'обычная местность',factor:1.0}
}

function fdReadPersistentChunks(data,key) {
  var count=Math.max(0,Number(data.getInt(key+'_parts') || 0))
  if(count>0 && count<256) {
    var result=''
    for(var i=0;i<count;i++)result+=String(data.getString(key+'_'+i))
    return result
  }
  return String(data.getString(key) || '')
}

function fdWritePersistentChunks(data,key,value) {
  var chunkChars=12000,text=String(value || '')
  var oldCount=Math.max(0,Number(data.getInt(key+'_parts') || 0))
  var count=Math.ceil(text.length/chunkChars)
  data.putString(key,'')
  for(var i=0;i<count;i++)data.putString(key+'_'+i,text.slice(i*chunkChars,(i+1)*chunkChars))
  for(var stale=count;stale<oldCount;stale++)data.putString(key+'_'+stale,'')
  data.putInt(key+'_parts',count)
}

function fdReadTerrainSurvey(server) {
  var survey={}
  var encoded=fdReadPersistentChunks(server.persistentData,'front_cc_survey') ||
    fdReadPersistentChunks(server.persistentData,'front_cc_terrain')
  try {survey=JSON.parse(encoded || '{}')}catch(ignored){survey={}}
  if(Object.keys(survey).length>0)return survey
  try {
    var snapshot=JSON.parse(fdReadPersistentChunks(server.persistentData,'front_cc_snapshot') || '{}')
    if(snapshot && snapshot.terrain)survey=snapshot.terrain
  } catch(ignoredSnapshot) {survey={}}
  return survey
}

function fdApplyOrphanDecay() {
  var connected={},queue=[]
  for(var i=0;i<fdConfig.origins.length;i++) {
    var sx=fdSX(fdConfig.origins[i].x),sz=fdSZ(fdConfig.origins[i].z),key=fdKey(sx,sz)
    connected[key]=true
    queue.push({sx:sx,sz:sz})
  }
  var dirs=[[1,0],[-1,0],[0,1],[0,-1]]
  for(var q=0;q<queue.length;q++)for(var d=0;d<dirs.length;d++) {
    var nx=queue[q].sx+dirs[d][0],nz=queue[q].sz+dirs[d][1],nk=fdKey(nx,nz)
    if(connected[nk] || fdControl(nx,nz)<=0)continue
    connected[nk]=true
    queue.push({sx:nx,sz:nz})
  }
  var decay=fdOptionNumber('isolatedControlLossPerCycle',8)
  Object.keys(fdState).forEach(key=>{
    if(connected[key])return
    var pair=key.split(','),sx=Number(pair[0]),sz=Number(pair[1])
    fdSetControl(sx,sz,fdControl(sx,sz)-decay)
  })
  return connected
}

function fdApplyIsolation(server) {
  fdRebuildSupply()
  var decay = fdOptionNumber('isolatedControlLossPerCycle', 8)
  Object.keys(fdState).forEach(key => {
    if (fdSupplyCache[key]) return
    var pair = key.split(',')
    fdSetControl(Number(pair[0]), Number(pair[1]), Number(fdState[key]) - decay)
  })
}

function fdStrategicExpansion(server) {
  var level = fdWorld(server)
  var nearby = fdActiveSectors(server, level)
  var backgroundEnabled=fdConfig.backgroundExpansionEnabled!==false
  var survey=fdReadTerrainSurvey(server)
  var originConnected=fdApplyOrphanDecay()
  var candidates = []
  var seen = {}
  var dirs = [[1,0],[-1,0],[0,1],[0,-1]]

  Object.keys(fdState).forEach(key => {
    if(!originConnected[key])return
    var pair = key.split(',')
    var sx = Number(pair[0])
    var sz = Number(pair[1])
    if (fdControl(sx, sz) < fdAssaultHandoffControl()) return

    for (var d = 0; d < dirs.length; d++) {
      var nx = sx + dirs[d][0]
      var nz = sz + dirs[d][1]
      var nk = fdKey(nx, nz)
      var background=!nearby[nk]
      if (background && !backgroundEnabled) continue
      if (seen[nk] || !fdAllowedSector(nx, nz) || fdControl(nx, nz) >= 100) continue
      if (Number(fdOps.protection[nk] || 0) > fdGameTime(server)) continue
      var resistance=fdRememberedResistance(server,nx,nz)
      // Remembered forces hold an unloaded sector until a player returns to command the battle.
      if(background && (resistance.garrison || resistance.sufficient))continue
      var backgroundTerrain=background?fdBackgroundTerrain(server,level,nx,nz,survey):null
      // Never load/generate a chunk merely to move the strategic simulation.
      if(background && backgroundTerrain==null)continue
      seen[nk] = true
      candidates.push({ sx: nx, sz: nz, background:background, terrain:backgroundTerrain, resistance:resistance })
    }
  })

  if (candidates.length === 0) {fdSave(server);return}
  var breakthrough=fdBreakthroughOperation()
  var candidateSorter=(a, b) => {
    var aBreak=breakthrough && breakthrough.phase==='assault' && a.sx===Number(breakthrough.sx) && a.sz===Number(breakthrough.sz)?0:1
    var bBreak=breakthrough && breakthrough.phase==='assault' && b.sx===Number(breakthrough.sx) && b.sz===Number(breakthrough.sz)?0:1
    return aBreak-bBreak || Number(a.background)-Number(b.background) || fdNearestOriginDistance(a.sx, a.sz) - fdNearestOriginDistance(b.sx, b.sz)
  }
  candidates.sort(candidateSorter)
  // One or more strategic slots establish fresh bridgeheads while the rest
  // finish clearing partially occupied sectors. This creates a real relay:
  // assault moves on, sweep units consolidate, gendarmerie takes over at 100%.
  var spearheads=[],consolidation=[]
  for(var c=0;c<candidates.length;c++) {
    if(fdControl(candidates[c].sx,candidates[c].sz)<fdAssaultHandoffControl())spearheads.push(candidates[c])
    else consolidation.push(candidates[c])
  }
  var rapidAdvance=fdRapidAdvance(server)
  var spearheadSlots=Math.max(0,Math.floor(fdOptionNumber(rapidAdvance?'rapidAdvanceSpearheadSlots':'spearheadSlotsPerCycle',rapidAdvance?4:1)))
  candidates=spearheads.slice(0,spearheadSlots).concat(consolidation).concat(spearheads.slice(spearheadSlots))
  var advanceLimit=Math.max(0,Math.floor(Number(fdConfig.sectorsAdvancedPerCycle)))
  var backgroundLimit=Math.max(0,Math.floor(fdOptionNumber('backgroundSectorsPerCycle',fdConfig.sectorsAdvancedPerCycle)))
  if(rapidAdvance) {
    var rapidMultiplier=Math.max(1,fdOptionNumber('rapidAdvanceSectorMultiplier',4))
    advanceLimit=Math.max(advanceLimit,Math.floor(advanceLimit*rapidMultiplier))
    backgroundLimit=Math.max(backgroundLimit,Math.floor(backgroundLimit*rapidMultiplier))
  }
  var backgroundUsed=0
  var advanced=0
  // Keep looking until the configured number of sectors actually advanced.
  // Previously an ocean, a failed river crossing or a defended sector still
  // occupied one of the few selections for this cycle. The same nearest
  // blocked candidates could therefore make the whole front appear frozen.
  for (var i = 0; i < candidates.length && advanced < advanceLimit; i++) {
    var candidate=candidates[i]
    if(candidate.background && backgroundUsed>=backgroundLimit)continue
    var terrain = candidate.background ? candidate.terrain : fdSectorTerrain(level, candidate.sx, candidate.sz)
    if (terrain.ocean) continue
    // A river delays creation of a bridgehead. Once control is above zero, the
    // bridgehead grows at a reduced but useful rate instead of rolling forever.
    var breakthroughTarget=breakthrough && breakthrough.phase==='assault' && candidate.sx===Number(breakthrough.sx) && candidate.sz===Number(breakthrough.sz)
    var crossingChance=terrain.crossingChance==null?fdOptionNumber('riverExpansionFactor',0.2):Number(terrain.crossingChance)
    if(breakthroughTarget)crossingChance=Math.min(1,crossingChance*fdOptionNumber('breakthroughRiverChanceMultiplier',2))
    if (terrain.name === 'река' && fdControl(candidate.sx,candidate.sz)<=0 && Math.random()>=crossingChance) continue
    var candidateKey = fdKey(candidate.sx, candidate.sz)
    var garrison = fdOps.garrisons[fdMajorKey(candidate.sx,candidate.sz)]
    var missionBlocked=fwMissionEffect(server,candidateKey,'headquarters') || fwMissionEffect(server,candidateKey,'depot')
    if(missionBlocked)continue
    var strategicGain = Math.max(1, Math.round(Number(fdConfig.expansionControlGain) *
      fdStrength(candidate.sx, candidate.sz) * terrain.factor))
    var unopposed=(!garrison || Number(garrison.strength)<=0) && !candidate.resistance.garrison && Number(candidate.resistance.strength)<=0
    if(rapidAdvance && unopposed)
      strategicGain=Math.max(strategicGain,Math.round(fdOptionNumber('rapidUnopposedControlGain',100)*terrain.factor))
    if(breakthroughTarget)strategicGain=Math.max(1,Math.round(strategicGain*fdBreakthroughSettings(breakthrough.strength).gainMultiplier))
    if (garrison && Number(garrison.strength) > 0) {
      strategicGain -= Number(garrison.strength) * fdOptionNumber('garrisonDefensePerSoldier', 3)
      fdOps.alerts[candidateKey] = Math.min(fdOptionNumber('resistanceAlertMaximum',4), Number(fdOps.alerts[candidateKey] || 0) + 1)
      fdOps.alertUpdated[candidateKey] = fdGameTime(server)
      fdOpsDirty = true
      if (strategicGain <= 0) continue
    }
    if(candidate.resistance.strength>0)strategicGain-=candidate.resistance.strength*fdOptionNumber('garrisonDefensePerSoldier',3)
    if(strategicGain<=0)continue
    var oldControl=fdControl(candidate.sx,candidate.sz)
    fdSetControl(candidate.sx, candidate.sz,fdControl(candidate.sx, candidate.sz) + strategicGain)
    advanced++
    if(candidate.background)backgroundUsed++
    if(oldControl===0 && fdControl(candidate.sx,candidate.sz)>0) fwMail(server,candidateKey,'advance')
  }
  fdSave(server)
  fdOpsSave(server)
}

function fdCount(server, selector) {
  return fdSelect(server, selector).size()
}

function fdSelect(server, selector) {
  var source = server.createCommandSourceStack().withLevel(fdWorld(server)).withPermission(4)
  return new FD_SelectorParser(new FD_StringReader(selector), true).parse().findEntities(source)
}

function fdSectorBox(sx, sz) {
  var size = fdZoneSize()
  return `x=${sx * size},y=-64,z=${sz * size},dx=${size - 1},dy=384,dz=${size - 1}`
}

function fdRobotSelector(sx, sz) {
  return `@e[tag=fd_robot,${fdSectorBox(sx, sz)}]`
}

function fdLiberateSector(server, sx, sz, liberator) {
  // Only Front Director robots are removed. Players, SEM/PMC soldiers,
  // villagers and map-maker entities are deliberately untouched.
  fdCmd(server, `kill ${fdRobotSelector(sx, sz)}`)
  fdTrackedRobots = fdTrackedRobots.filter(robot => {
    if (!robot || !robot.isAlive()) return false
    return fdSX(robot.x) !== sx || fdSZ(robot.z) !== sz
  })
  var who = liberator == null ? 'игроком' : String(liberator.username)
  var key = fdKey(sx, sz)
  fdOps.liberated[key] = true
  fdOps.protection[key] = fdGameTime(server) + fdOptionNumber('liberationProtectionMinutes', 15) * 60 * 20
  fdOps.alerts[key] = 0
  fdOpsDirty = true
  if (liberator != null) fdScoreAdd(server, liberator, 'front_sectors', 1)
  fwMail(server,key,'liberated')
}

function fdDefenderCount(server, sx, sz) {
  var box = fdSectorBox(sx, sz)
  var total = fdCount(server, `@a[${box}]`)
  for (var i = 0; i < fdConfig.alliedEntities.length; i++) {
    total += fdCount(server, `@e[type=${fdConfig.alliedEntities[i]},${box}]`)
  }
  return total
}

function fdResistanceAlert(sx,sz) {
  return Math.max(0,Math.min(fdOptionNumber('resistanceAlertMaximum',4),Number(fdOps.alerts[fdKey(sx,sz)] || 0)))
}

function fdRaiseResistance(server,sx,sz,amount) {
  var key=fdKey(sx,sz),maximum=fdOptionNumber('resistanceAlertMaximum',4)
  fdOps.alerts[key]=Math.min(maximum,fdResistanceAlert(sx,sz)+Math.max(1,Number(amount || 1)))
  fdOps.alertUpdated[key]=fdGameTime(server)
  fdOpsDirty=true
}

function fdDecayResistance(server,sx,sz) {
  var key=fdKey(sx,sz),alert=fdResistanceAlert(sx,sz)
  if(alert<=0)return
  var now=fdGameTime(server),delay=fdOptionNumber('resistanceAlertDecayMinutes',8)*1200
  if(now-Number(fdOps.alertUpdated[key] || 0)<delay)return
  fdOps.alerts[key]=Math.max(0,alert-1)
  fdOps.alertUpdated[key]=now
  fdOpsDirty=true
}

function fdBreach(server,sx,sz) {
  var key=fdKey(sx,sz),breach=fdOps.breaches[key]
  if(!breach)return null
  if(Number(breach.expires || 0)<=fdGameTime(server)){delete fdOps.breaches[key];fdOpsDirty=true;return null}
  return breach
}

function fdSetRobotRole(robot,from,to) {
  try {if(from)robot.removeTag('fd_role_'+from);robot.addTag('fd_role_'+to)}catch(ignored){}
}

function fdMobilizeReaction(server,sx,sz) {
  var alert=fdResistanceAlert(sx,sz)
  if(alert<fdOptionNumber('reactionMobilizeAlert',3))return
  var now=fdGameTime(server),key=fdKey(sx,sz),expires=now+fdOptionNumber('reactionDurationMinutes',10)*1200
  fdOps.breaches[key]={alert:alert,expires:expires}
  fdOpsDirty=true
  var maximum=Math.floor(fdOptionNumber('reactionMaximumUnits',8)),reserve=Math.floor(fdOptionNumber('reactionRearReserve',2))
  var available={},selected=0
  for(var c=0;c<fdTrackedRobots.length;c++) {
    var counted=fdTrackedRobots[c]
    if(!counted || !counted.isAlive() || fdRobotRole(counted)!=='gendarmerie')continue
    var csx=fdSX(counted.x),csz=fdSZ(counted.z),distance=Math.abs(csx-sx)+Math.abs(csz-sz)
    if(distance<1 || distance>2 || fdControl(csx,csz)<100)continue
    var source=fdKey(csx,csz);available[source]=Number(available[source] || 0)+1
  }
  for(var i=0;i<fdTrackedRobots.length && selected<maximum;i++) {
    var robot=fdTrackedRobots[i]
    if(!robot || !robot.isAlive() || fdRobotRole(robot)!=='gendarmerie')continue
    var rsx=fdSX(robot.x),rsz=fdSZ(robot.z),range=Math.abs(rsx-sx)+Math.abs(rsz-sz),sourceKey=fdKey(rsx,rsz)
    if(range<1 || range>2 || Number(available[sourceKey] || 0)<=reserve)continue
    available[sourceKey]--
    fdSetRobotRole(robot,'gendarmerie','reaction')
    try {
      robot.persistentData.putInt('fd_reaction_sx',sx)
      robot.persistentData.putInt('fd_reaction_sz',sz)
      robot.persistentData.putLong('fd_reaction_expires',expires)
    } catch(ignored) {}
    selected++
  }
}

function fdReactionDestination(server,level,robot) {
  var sx=0,sz=0,expires=0
  try {
    sx=Number(robot.persistentData.getInt('fd_reaction_sx'))
    sz=Number(robot.persistentData.getInt('fd_reaction_sz'))
    expires=Number(robot.persistentData.getLong('fd_reaction_expires'))
  } catch(ignored) {return null}
  if(expires<=fdGameTime(server) || fdBreach(server,sx,sz)==null) {
    fdSetRobotRole(robot,'reaction','gendarmerie')
    return fdPatrolDestination(level,robot,'gendarmerie')
  }
  var center=fdSectorCenter(sx,sz),spread=fdFormationOffset(robot,Math.max(3,Math.floor(fdZoneSize()/8)))
  var x=Math.floor(center.x+spread),z=Math.floor(center.z-spread)
  if(!level.getChunkSource().hasChunk(x>>4,z>>4))return null
  var y=fdLoadedSurface(level,x,z)
  return y==null?null:{x:x,y:y,z:z}
}

function fdIsRobot(entity) {
  return entity.getTags().contains('fd_robot')
}

function fdEntityId(entity) {
  try { return String(FD_Registries.ENTITY_TYPE.getKey(entity.getEntityType())) } catch (ignored) {}
  try { return String(entity.getType()) } catch (ignored) {}
  return ''
}

function fdIsDefenderEntity(entity) {
  try { if (entity.isPlayer()) return true } catch (ignored) {}
  var id = fdEntityId(entity)
  for (var i = 0; i < fdConfig.alliedEntities.length; i++) {
    if (id === String(fdConfig.alliedEntities[i])) return true
  }
  // All three Simple Enemy Mod armies are valid Warium targets.
  return id.indexOf('simpleenemymod:') === 0
}

function fdIsCivilianEntity(entity) {
  var id=fdEntityId(entity)
  var types=fdConfig.settlementCivilianEntities || ['minecraft:villager','slimpatch:male_villager','slimpatch:female_villager']
  for(var i=0;i<types.length;i++)if(id===String(types[i]))return true
  try { if(String(entity.getClass().getName()).indexOf('com.javic.slimpatch.entity.')===0)return true } catch(ignored) {}
  return false
}

function fdDistanceSq(a, b) {
  var dx = a.x - b.x
  var dy = a.y - b.y
  var dz = a.z - b.z
  return dx * dx + dy * dy + dz * dz
}

function fdHasLineOfSight(observer, target) {
  try { return observer.getSensing().hasLineOfSight(target) } catch (ignored) {}
  try { return observer.hasLineOfSight(target) } catch (ignored) {}
  return false
}

function fdIsScoutDrone(entity) {
  return fdArrayHas(fdConfig.scoutDroneEntities || ['wariumce:scout'],fdEntityId(entity))
}

function fdRememberTarget(target,observer) {
  var drone=observer!=null && fdIsScoutDrone(observer)
  // A normal sighting must not immediately erase a still-current drone mark;
  // otherwise mortars lose correction when any infantryman reports the target.
  if(!drone && fdSharedIntel!=null && fdSharedIntel.drone && fdSharedIntel.expires>=fdCombatTick)return
  fdSharedIntel = {
    x: Math.round(target.x / FD_INTEL_GRID) * FD_INTEL_GRID,
    y: Math.round(target.y),
    z: Math.round(target.z / FD_INTEL_GRID) * FD_INTEL_GRID,
    expires: fdCombatTick + (drone?Math.max(FD_INTEL_TTL,fdOptionNumber('scoutIntelSeconds',45)*20):FD_INTEL_TTL),
    target: target,
    drone: drone
  }
}

function fdCorrectMortarsFromDrone(robots) {
  if(fdSharedIntel==null || !fdSharedIntel.drone || fdSharedIntel.target==null || !fdSharedIntel.target.isAlive())return
  var range=fdOptionNumber('mortarDroneCorrectionRange',256),limit=range*range
  for(var i=0;i<robots.length;i++) {
    var mortar=robots[i]
    if(!mortar || !mortar.isAlive() || fdEntityId(mortar)!=='wariumce:mortarer')continue
    if(fdDistanceSq(mortar,fdSharedIntel.target)>limit)continue
    try {mortar.setTarget(fdSharedIntel.target)}catch(ignored){}
  }
}

function fdAiActive(level,robot) {
  var radius=fdOptionNumber('aiCommandRadiusBlocks',384),limit=radius*radius
  var players=level.players
  for(var i=0;i<players.size();i++) {
    var dx=Number(players.get(i).x)-Number(robot.x),dz=Number(players.get(i).z)-Number(robot.z)
    if(dx*dx+dz*dz<=limit)return true
  }
  return false
}

// Aircraft are short local combat sorties, not persistent world travellers.
// Removing them before they leave the players' loaded area avoids frozen planes
// without creating moving chunk tickets or generating terrain off-screen.
function fdManageAirSorties(server,level) {
  var now=fdGameTime(server)
  var lifetime=Math.max(20,fdOptionNumber('airSortieLifetimeSeconds',180)*20)
  var range=Math.max(96,fdOptionNumber('airSortieDespawnDistanceBlocks',224))
  var rangeSq=range*range
  var players=level.players
  for(var i=0;i<fdTrackedRobots.length;i++) {
    var aircraft=fdTrackedRobots[i]
    if(!aircraft || !aircraft.isAlive() || !fdIsAircraftType(fdEntityId(aircraft)))continue
    var started=0
    try {
      started=Number(aircraft.persistentData.getLong('fd_air_sortie_started'))
      if(started<=0) {
        started=now
        aircraft.persistentData.putLong('fd_air_sortie_started',now)
      }
    } catch(ignoredAirData) {
      // tickCount still provides a local lifetime on versions where ForgeData
      // is not exposed through KubeJS persistentData.
      started=now-Math.max(0,Number(aircraft.tickCount || 0))
    }

    var nearPlayer=false
    for(var p=0;p<players.size();p++) {
      var dx=Number(players.get(p).x)-Number(aircraft.x)
      var dz=Number(players.get(p).z)-Number(aircraft.z)
      if(dx*dx+dz*dz<=rangeSq) {nearPlayer=true;break}
    }
    if(now-started<lifetime && nearPlayer && fdInWarArea(aircraft.x,aircraft.z))continue

    // discard() is deliberate: no death animation, drops, kill score or front
    // control change when a completed sortie leaves the operational area.
    try {aircraft.discard()} catch(ignoredAirDiscard) {
      try {aircraft.remove('discarded')} catch(ignoredAirRemove) {}
    }
  }
}

function fdMobileFrontUnit(robot) {
  var id=fdEntityId(robot)
  // Warium aircraft have their own flight controller. Giving them a ground
  // navigation target every few seconds makes some versions orbit forever.
  return !fdIsAircraftType(id) && id!==String(fdConfig.ciwsEntity || 'wariumce:ciws') && id!=='wariumce:mortarer'
}

function fdRobotRole(robot) {
  try {
    var tags=robot.getTags()
    if(tags.contains('fd_role_assault'))return 'assault'
    if(tags.contains('fd_role_sweep'))return 'sweep'
    if(tags.contains('fd_role_gendarmerie'))return 'gendarmerie'
    if(tags.contains('fd_role_reaction'))return 'reaction'
    if(tags.contains('fd_role_air'))return 'air'
    if(tags.contains('fd_role_support'))return 'support'
  } catch(ignored) {}
  var id=fdEntityId(robot)
  if(fdIsAircraftType(id))return 'air'
  if(id===String(fdConfig.ciwsEntity || 'wariumce:ciws') || id==='wariumce:mortarer')return 'support'
  return fdIsFrontier(fdSX(robot.x),fdSZ(robot.z))?'assault':'gendarmerie'
}

function fdEnsureRobotRole(robot) {
  var role=fdRobotRole(robot)
  try {robot.addTag('fd_role_'+role)} catch(ignored) {}
  return role
}

function fdNewSquadTag(server,role) {
  var serial=Number(server.persistentData.getInt('front_robot_squad_serial'))+1
  if(serial>999999)serial=1
  server.persistentData.putInt('front_robot_squad_serial',serial)
  return 'fd_squad_'+role+'_'+serial
}

function fdWaveRole(frontSector,control,missingMortar) {
  if(missingMortar>0)return 'assault'
  // The first wave is still assault at the exact handoff value. On the next
  // local control tick it moves forward and the sweep detachment replaces it.
  if(control<=fdAssaultHandoffControl())return 'assault'
  if(control<100)return 'sweep'
  return 'gendarmerie'
}

function fdRefreshOccupationRole(robot) {
  var role=fdRobotRole(robot),control=fdControl(fdSX(robot.x),fdSZ(robot.z))
  // Spearhead units keep their assault role and continue into the next sector.
  // The sweep detachment stays behind and becomes the local gendarmerie at 100%.
  if(role==='sweep' && control>=100) {
    try {robot.removeTag('fd_role_sweep');robot.addTag('fd_role_gendarmerie')}catch(ignored){}
    return 'gendarmerie'
  }
  if(role==='gendarmerie' && control<100 && control>fdAssaultHandoffControl()) {
    try {robot.removeTag('fd_role_gendarmerie');robot.addTag('fd_role_sweep')}catch(ignoredToo){}
    return 'sweep'
  }
  return role
}

function fdBreakthroughAutoEnabled(server) {
  if(!server.persistentData.getBoolean('front_breakthrough_auto_initialized')) {
    server.persistentData.putBoolean('front_breakthrough_auto_initialized',true)
    server.persistentData.putBoolean('front_breakthrough_auto',fdConfig.breakthroughAutomatic!==false)
  }
  return server.persistentData.getBoolean('front_breakthrough_auto')
}

function fdSetBreakthroughAuto(server,enabled) {
  server.persistentData.putBoolean('front_breakthrough_auto_initialized',true)
  server.persistentData.putBoolean('front_breakthrough_auto',Boolean(enabled))
}

function fdBreakthroughSettings(strength) {
  var kind=['limited','normal','major'].indexOf(String(strength))>=0?String(strength):'normal'
  var baseDepth=Math.max(1,Math.floor(fdOptionNumber('breakthroughMaxDepth',3)))
  var baseLoss=Math.max(1,Math.floor(fdOptionNumber('breakthroughLossLimit',14)))
  var baseGain=Math.max(1,fdOptionNumber('breakthroughControlMultiplier',2))
  var baseCap=Math.max(1,fdOptionNumber('breakthroughCapMultiplier',1.5))
  var baseBatch=Math.max(0,Math.floor(fdOptionNumber('breakthroughExtraBatch',2)))
  var baseAbsolute=Math.max(0,Math.floor(fdOptionNumber('breakthroughAbsoluteCapBonus',4)))
  if(kind==='limited')return {kind:kind,maxDepth:Math.min(2,baseDepth),lossLimit:Math.max(6,baseLoss-4),
    gainMultiplier:Math.max(1,baseGain*0.75),capMultiplier:Math.max(1.1,baseCap-0.25),extraBatch:Math.max(1,baseBatch-1),
    absoluteBonus:Math.max(1,baseAbsolute-2),guaranteedHeavy:false}
  if(kind==='major')return {kind:kind,maxDepth:baseDepth,lossLimit:baseLoss+4,
    gainMultiplier:Math.min(5,baseGain*1.25),capMultiplier:Math.min(3,baseCap+0.25),extraBatch:baseBatch+1,
    absoluteBonus:baseAbsolute+2,guaranteedHeavy:true}
  return {kind:'normal',maxDepth:baseDepth,lossLimit:baseLoss,gainMultiplier:baseGain,
    capMultiplier:baseCap,extraBatch:baseBatch,absoluteBonus:baseAbsolute,guaranteedHeavy:true}
}

function fdBreakthroughOperation() {
  var operation=fdOps ? fdOps.breakthrough : null
  return operation && (operation.phase==='preparing' || operation.phase==='assault') ? operation : null
}

function fdBreakthroughForSector(sx,sz) {
  var operation=fdBreakthroughOperation()
  return operation && Number(operation.sx)===Number(sx) && Number(operation.sz)===Number(sz)?operation:null
}

function fdBreakthroughResolveTarget(level,sx,sz) {
  if(!fdAllowedSector(sx,sz))return null
  var dirs=[[1,0],[-1,0],[0,1],[0,-1]],control=fdControl(sx,sz),best=null
  if(control<100) {
    for(var i=0;i<dirs.length;i++) {
      var sourceControl=fdControl(sx-dirs[i][0],sz-dirs[i][1])
      if(sourceControl<Number(fdConfig.expansionSourceControl))continue
      if(best==null || sourceControl>best.sourceControl)best={sx:sx,sz:sz,dx:dirs[i][0],dz:dirs[i][1],sourceControl:sourceControl}
    }
  } else if(control>=Number(fdConfig.expansionSourceControl)) {
    for(var d=0;d<dirs.length;d++) {
      var nx=sx+dirs[d][0],nz=sz+dirs[d][1],nextControl=fdControl(nx,nz)
      if(!fdAllowedSector(nx,nz) || nextControl>=100)continue
      if(best==null || nextControl<best.targetControl)best={sx:nx,sz:nz,dx:dirs[d][0],dz:dirs[d][1],sourceControl:control,targetControl:nextControl}
    }
  }
  if(best==null)return null
  var terrain=fdSectorTerrain(level,best.sx,best.sz)
  return terrain.ocean?null:best
}

function fdStartBreakthrough(server,sx,sz,strength,manual) {
  if(fdConfig.breakthroughEnabled===false)return {ok:false,message:'Механика прорыва отключена в конфиге.'}
  if(fdBreakthroughOperation())return {ok:false,message:'Уже выполняется другая операция прорыва.'}
  var now=fdGameTime(server)
  if(!manual && Number(fdOps.breakthroughCooldownUntil || 0)>now)return {ok:false,message:'Войска ещё восстанавливаются после прошлого прорыва.'}
  var target=fdBreakthroughResolveTarget(fdWorld(server),sx,sz)
  if(target==null)return {ok:false,message:'Здесь нет доступного сухопутного направления для прорыва.'}
  var settings=fdBreakthroughSettings(strength)
  fdOps.breakthrough={phase:'preparing',sx:target.sx,sz:target.sz,dx:target.dx,dz:target.dz,
    strength:settings.kind,depth:0,maxDepth:settings.maxDepth,losses:0,lossLimit:settings.lossLimit,
    started:now,phaseEnds:now+Math.max(300,Math.floor(fdOptionNumber('breakthroughPreparationMinutes',3)*1200)),manual:Boolean(manual)}
  fdOpsDirty=true
  fdOpsSave(server)
  var zone=fdKey(target.sx,target.sz)
  fwMail(server,zone,'breakthrough_prepare')
  fdTell(server,'Разведка сообщает о концентрации сил противника в зоне '+zone+'. Готовится прорыв.','red')
  return {ok:true,message:'Подготовка прорыва началась в зоне '+zone+'.'}
}

function fdFinishBreakthrough(server,result,reason) {
  var operation=fdBreakthroughOperation()
  if(!operation)return
  var zone=fdKey(operation.sx,operation.sz),now=fdGameTime(server)
  fdOps.breakthrough=null
  fdOps.breakthroughCooldownUntil=now+Math.max(1200,Math.floor(fdOptionNumber('breakthroughCooldownMinutes',30)*1200))
  fdOpsDirty=true
  fdOpsSave(server)
  fwMail(server,zone,result==='success'?'breakthrough_success':'breakthrough_failed')
  fdTell(server,(result==='success'?'Операция прорыва завершена':'Операция прорыва сорвана')+
    ' в районе '+zone+(reason?' — '+reason:'')+'.','gold')
}

function fdCancelBreakthrough(server) {
  if(!fdBreakthroughOperation())return false
  fdFinishBreakthrough(server,'failed','отменена командованием')
  return true
}

function fdBreakthroughTerrain(server,sx,sz) {
  var level=fdWorld(server),center=fdSectorCenter(sx,sz)
  if(level.getChunkSource().hasChunk(Math.floor(center.x)>>4,Math.floor(center.z)>>4))return fdSectorTerrain(level,sx,sz)
  return fdBackgroundTerrain(server,level,sx,sz,fdReadTerrainSurvey(server))
}

function fdBreakthroughTick(server) {
  var operation=fdBreakthroughOperation()
  if(!operation)return
  var now=fdGameTime(server)
  if(operation.phase==='preparing' && now>=Number(operation.phaseEnds)) {
    operation.phase='assault'
    operation.phaseEnds=now+Math.max(1200,Math.floor(fdOptionNumber('breakthroughAssaultMinutes',12)*1200))
    fdOpsDirty=true;fdOpsSave(server)
    fwMail(server,fdKey(operation.sx,operation.sz),'breakthrough_assault')
    fdTell(server,'Противник начал прорыв в зоне '+fdKey(operation.sx,operation.sz)+'.','dark_red')
    return
  }
  if(operation.phase!=='assault')return
  if(Number(operation.losses)>=Number(operation.lossLimit)) {
    fdFinishBreakthrough(server,'failed','ударная группа понесла критические потери')
    return
  }
  if(fdControl(operation.sx,operation.sz)>=100) {
    operation.depth=Number(operation.depth)+1
    if(Number(operation.depth)>=Number(operation.maxDepth)) {
      fdFinishBreakthrough(server,'success','достигнута предельная глубина')
      return
    }
    var nx=Number(operation.sx),nz=Number(operation.sz),terrain=null,advanceSteps=0
    do {
      nx+=Number(operation.dx);nz+=Number(operation.dz);advanceSteps++
      terrain=fdAllowedSector(nx,nz)?fdBreakthroughTerrain(server,nx,nz):null
      if(terrain==null || terrain.ocean || fdInSafeZone((nx+0.5)*fdZoneSize(),(nz+0.5)*fdZoneSize())) {
        fdFinishBreakthrough(server,'success','дальнейшее продвижение остановлено местностью')
        return
      }
    } while(fdControl(nx,nz)>=100 && advanceSteps<32)
    if(advanceSteps>=32 && fdControl(nx,nz)>=100) {
      fdFinishBreakthrough(server,'success','ударная группа соединилась с контролируемой территорией')
      return
    }
    operation.sx=nx;operation.sz=nz
    fdOpsDirty=true;fdOpsSave(server)
    fwMail(server,fdKey(nx,nz),'breakthrough_assault')
    fdTell(server,'Ударная группа развивает успех в направлении зоны '+fdKey(nx,nz)+'.','red')
  }
  if(fdBreakthroughOperation() && now>=Number(operation.phaseEnds))
    fdFinishBreakthrough(server,Number(operation.depth)>0?'success':'failed','наступательный потенциал исчерпан')
}

function fdBreakthroughMaybeAuto(server) {
  if(fdConfig.breakthroughEnabled===false || !fdBreakthroughAutoEnabled(server) || fdBreakthroughOperation())return
  var now=fdGameTime(server)
  if(!server.persistentData.getBoolean('front_breakthrough_clock_initialized')) {
    server.persistentData.putBoolean('front_breakthrough_clock_initialized',true)
    fdOps.breakthroughCooldownUntil=now+Math.max(1200,Math.floor(fdOptionNumber('breakthroughCooldownMinutes',30)*1200))
    fdOpsDirty=true;fdOpsSave(server);return
  }
  if(Number(fdOps.breakthroughCooldownUntil || 0)>now)return
  var level=fdWorld(server),active=fdActiveSectors(server,level),options=[]
  Object.keys(active).forEach(key=>{
    var sector=active[key],target=fdBreakthroughResolveTarget(level,sector.sx,sector.sz)
    if(target!=null)options.push(sector)
  })
  if(options.length===0)return
  var selected=options[Math.floor(Math.random()*options.length)]
  fdStartBreakthrough(server,selected.sx,selected.sz,'normal',false)
}

function fdBreakthroughRecordLoss(server,entity) {
  var operation=fdBreakthroughForSector(fdSX(entity.x),fdSZ(entity.z))
  if(!operation || operation.phase!=='assault')return
  var id=fdEntityId(entity),loss=1
  if(fdIsHeavyArmorType(id))loss=5
  else if(id==='wariumce:commander')loss=3
  operation.losses=Number(operation.losses || 0)+loss
  fdOpsDirty=true
}

function fdTextHash(value) {
  var hash=0
  for(var i=0;i<value.length;i++)hash=((hash*31)+value.charCodeAt(i))|0
  return Math.abs(hash)
}

function fdSquadKey(robot) {
  try {
    var iterator=robot.getTags().iterator()
    while(iterator.hasNext()) {
      var tag=String(iterator.next())
      if(tag.indexOf('fd_squad_')===0)return tag
    }
  } catch(ignored) {}
  try{return String(robot.uuid)}catch(ignoredToo){return fdEntityId(robot)}
}

function fdFormationOffset(robot,span) {
  var value=''
  try {value=String(robot.uuid)}catch(ignored){value=fdEntityId(robot)}
  var hash=fdTextHash(value)
  return (Math.abs(hash)%(span*2+1))-span
}

function fdPatrolDestination(level,robot,role) {
  var sx=fdSX(robot.x),sz=fdSZ(robot.z),center=fdSectorCenter(sx,sz)
  var radius=role==='sweep'?fdOptionNumber('sweepPatrolRadius',24):fdOptionNumber('gendarmeriePatrolRadius',16)
  radius=Math.max(4,Math.min(fdZoneSize()/2-4,radius))
  var retask=Math.max(60,Math.floor(fdOptionNumber('patrolRetaskTicks',180)))
  var phase=Math.floor(fdCombatTick/retask),hash=fdTextHash(fdSquadKey(robot))
  var points=[[1,1],[-1,1],[-1,-1],[1,-1]],point=points[Math.abs(phase+hash)%points.length]
  var spread=fdFormationOffset(robot,Math.max(2,Math.floor(fdZoneSize()/12)))
  var x=Math.floor(center.x+point[0]*radius+spread),z=Math.floor(center.z+point[1]*radius-spread)
  if(!level.getChunkSource().hasChunk(x>>4,z>>4))return null
  if(fdInSafeZone(x,z))return null
  var y=fdLoadedSurface(level,x,z)
  if(y==null)return null
  return {x:x,y:y,z:z}
}

function fdPatrolReady(robot) {
  var next=0
  try{next=Number(robot.persistentData.getLong('fd_patrol_retask'))}catch(ignored){}
  if(next>fdCombatTick)return false
  try{robot.persistentData.putLong('fd_patrol_retask',fdCombatTick+Math.max(60,Math.floor(fdOptionNumber('patrolRetaskTicks',180))))}catch(ignored){}
  return true
}

function fdRallyDestination(level,robot,sx,sz,currentControl) {
  var dirs=[[1,0],[-1,0],[0,1],[0,-1]],rear=null,rearControl=currentControl
  for(var i=0;i<dirs.length;i++) {
    var neighborControl=fdControl(sx+dirs[i][0],sz+dirs[i][1])
    if(neighborControl>rearControl) {rearControl=neighborControl;rear=dirs[i]}
  }
  if(rear==null)return null
  var forward={x:-rear[0],z:-rear[1]},size=fdZoneSize(),edge=fdOptionNumber('aiRallyEdgeFraction',0.38)*size
  var lateral=fdFormationOffset(robot,Math.max(3,Math.floor(size/6)))
  var x=Math.floor(sx*size+size/2+forward.x*edge-forward.z*lateral)
  var z=Math.floor(sz*size+size/2+forward.z*edge+forward.x*lateral)
  if(!level.getChunkSource().hasChunk(x>>4,z>>4))return null
  return {x:x,y:level.getHeight(FD_Heightmap.MOTION_BLOCKING_NO_LEAVES,x,z),z:z}
}

function fdAdvanceDestination(level, robot) {
  var sx = fdSX(robot.x)
  var sz = fdSZ(robot.z)
  var currentControl = fdControl(sx, sz)
  if(currentControl<fdAssaultHandoffControl())return fdRallyDestination(level,robot,sx,sz,currentControl)
  var breakthrough=fdBreakthroughForSector(sx,sz)

  var dirs = [[1,0],[-1,0],[0,1],[0,-1]]
  var best = null
  var bestScore = -999999
  for (var i = 0; i < dirs.length; i++) {
    var nx = sx + dirs[i][0]
    var nz = sz + dirs[i][1]
    if (!fdAllowedSector(nx, nz)) continue
    var neighborControl = fdControl(nx, nz)
    if (neighborControl >= currentControl && neighborControl >= 70) continue
    var terrain = fdSectorTerrain(level, nx, nz)
    if(terrain.ocean)continue
    var score = (currentControl - neighborControl) * 10 + fdNearestOriginDistance(nx, nz) / 256
    if(breakthrough && breakthrough.phase==='assault' && dirs[i][0]===Number(breakthrough.dx) && dirs[i][1]===Number(breakthrough.dz))score+=100000
    score -= (1.0 - terrain.factor) * fdOptionNumber('terrainPathPenalty', 500)
    if (score > bestScore) {
      bestScore = score
      best = fdSectorCenter(nx, nz)
      var directionX=nx-sx,directionZ=nz-sz,lateral=fdFormationOffset(robot,Math.max(3,Math.floor(fdZoneSize()/6)))
      best.x-=directionZ*lateral
      best.z+=directionX*lateral
    }
  }
  if (best == null) return null
  if (!level.getChunkSource().hasChunk(best.x >> 4, best.z >> 4)) return null
  best.y = level.getHeight(FD_Heightmap.MOTION_BLOCKING_NO_LEAVES, best.x, best.z)
  return best
}

function fdArrayHas(values,id) {
  for(var i=0;i<values.length;i++)if(String(values[i])===String(id))return true
  return false
}

function fdSbwAircraftEntities() {
  return fdConfig.sbwAircraftEntities || ['superbwarfare:a_10a','superbwarfare:ah_6','superbwarfare:ju_87','superbwarfare:mi_28','superbwarfare:drone','superbwarfare:ac_130h']
}

function fdSbwArmoredEntities() {
  return fdConfig.sbwArmoredVehicleEntities || ['superbwarfare:bmp_2','superbwarfare:bradley','superbwarfare:lav_150',
    'superbwarfare:lav_25','superbwarfare:lav_ad','superbwarfare:m_1a_2','superbwarfare:plz_05','superbwarfare:prism_tank',
    'superbwarfare:t_90a','superbwarfare:type_63','superbwarfare:ztz_99a','superbwarfare:yx_100']
}

function fdIsTrackedSbwVehicle(entity) {
  var id=fdEntityId(entity)
  return fdArrayHas(fdSbwAircraftEntities(),id) || fdArrayHas(fdSbwArmoredEntities(),id)
}

function fdFriendlySbwVehicle(level,vehicle) {
  try {if(vehicle.getTags().contains('front_friendly_vehicle'))return true}catch(ignored){}
  var players=level.players
  for(var i=0;i<players.size();i++)if(fdDistanceSq(players.get(i),vehicle)<=12*12)return true
  return false
}

function fdRememberVehicleThreat(server,vehicle) {
  var id=fdEntityId(vehicle),armor=fdArrayHas(fdSbwArmoredEntities(),id),air=fdArrayHas(fdSbwAircraftEntities(),id)
  if(!armor && !air)return
  var key=fdKey(fdSX(vehicle.x),fdSZ(vehicle.z)),now=fdGameTime(server),existing=fdOps.vehicleThreats[key]
  var minimum=fdOptionNumber('vehicleResponseDelayMinimumSeconds',60)*20
  var maximum=Math.max(minimum,fdOptionNumber('vehicleResponseDelayMaximumSeconds',180)*20)
  if(!existing || Number(existing.expires || 0)<=now)
    existing={armor:0,air:0,detectedAt:now,respondAt:now+minimum+Math.floor(Math.random()*(maximum-minimum+1))}
  if(armor)existing.armor=Math.max(1,Number(existing.armor || 0))
  if(air)existing.air=Math.max(1,Number(existing.air || 0))
  existing.expires=now+fdOptionNumber('vehicleThreatMemoryMinutes',10)*1200
  fdOps.vehicleThreats[key]=existing
  fdOpsDirty=true
}

function fdDetectVehicleThreats(server,level,robots,vehicles) {
  var normalRange=Math.min(64,fdOptionNumber('vehicleDetectionRange',128)),scoutRange=fdOptionNumber('vehicleDetectionRange',128)
  for(var v=0;v<vehicles.length;v++) {
    var vehicle=vehicles[v]
    if(!vehicle || !vehicle.isAlive() || !fdFriendlySbwVehicle(level,vehicle))continue
    for(var r=0;r<robots.length;r++) {
      var observer=robots[r]
      if(!observer || !observer.isAlive())continue
      var range=fdIsScoutDrone(observer)?scoutRange:normalRange
      if(fdDistanceSq(observer,vehicle)>range*range || !fdHasLineOfSight(observer,vehicle))continue
      fdRememberVehicleThreat(server,vehicle)
      break
    }
  }
}

function fdVehicleThreat(server,sx,sz) {
  var key=fdKey(sx,sz),threat=fdOps.vehicleThreats[key]
  if(!threat)return null
  var now=fdGameTime(server)
  if(Number(threat.expires || 0)<=now) {delete fdOps.vehicleThreats[key];fdOpsDirty=true;return null}
  return Number(threat.respondAt || 0)<=now?threat:null
}

function fdCleanupTacticalMemory(server) {
  var now=fdGameTime(server)
  Object.keys(fdOps.breaches || {}).forEach(key=>{
    if(Number(fdOps.breaches[key].expires || 0)<=now){delete fdOps.breaches[key];fdOpsDirty=true}
  })
  Object.keys(fdOps.vehicleThreats || {}).forEach(key=>{
    if(Number(fdOps.vehicleThreats[key].expires || 0)<=now){delete fdOps.vehicleThreats[key];fdOpsDirty=true}
  })
}

function fdVehicleAttacker(vehicle) {
  var attacker=null
  try {attacker=vehicle.getLastAttacker()}catch(ignored){}
  if(attacker==null)return null
  var id=fdEntityId(attacker)
  if(id.indexOf('wariumce:')===0)return attacker
  try {
    var owner=attacker.getOwner()
    if(owner!=null && fdEntityId(owner).indexOf('wariumce:')===0)return owner
  } catch(ignoredOwner) {}
  try {
    var ownerField=attacker.owner
    if(ownerField!=null && fdEntityId(ownerField).indexOf('wariumce:')===0)return ownerField
  } catch(ignoredField) {}
  return null
}

function fdVehicleDamageMultiplier(vehicle,attacker) {
  var vehicleId=fdEntityId(vehicle),attackerId=fdEntityId(attacker)
  if(fdArrayHas(fdSbwAircraftEntities(),vehicleId) && attackerId===String(fdConfig.ciwsEntity || 'wariumce:ciws'))
    return fdOptionNumber('ciwsAircraftDamageMultiplier',2.5)
  if(!fdArrayHas(fdSbwArmoredEntities(),vehicleId))return 1
  var antiArmor=fdConfig.antiArmorRobotEntities || ['wariumce:decimator','wariumce:prototype_eradicator',
    'wariumce:eradicator','wariumce:eradicator_turret']
  if(fdArrayHas(antiArmor,attackerId))return fdOptionNumber('heavyArmorVehicleDamageMultiplier',1.75)
  if(attackerId==='wariumce:mortarer')return fdOptionNumber('mortarVehicleDamageMultiplier',1.35)
  return 1
}

function fdProcessVehicleDamage() {
  var alive={},next=[]
  for(var i=0;i<fdTrackedVehicles.length;i++) {
    var vehicle=fdTrackedVehicles[i]
    if(vehicle==null || !vehicle.isAlive())continue
    var key=''
    try {key=String(vehicle.uuid || vehicle.getUUID())}catch(ignoredUuid){}
    if(!key || key==='undefined' || key==='null')key=fdEntityId(vehicle)+'@'+Math.floor(vehicle.x)+','+Math.floor(vehicle.z)
    alive[key]=true;next.push(vehicle)
    var health=Number(vehicle.getHealth()),stamp=0
    try {stamp=Number(vehicle.getLastDamageStamp())}catch(ignoredStamp){}
    var previous=fdVehicleDamageState[key]
    if(previous && health<Number(previous.health) && stamp!==Number(previous.stamp)) {
      var attacker=fdVehicleAttacker(vehicle),multiplier=attacker==null?1:fdVehicleDamageMultiplier(vehicle,attacker)
      if(multiplier>1) {
        var extra=(Number(previous.health)-health)*(multiplier-1)
        if(extra>0) {
          try {vehicle.setHealth(Math.max(0,health-extra));health=Number(vehicle.getHealth())}catch(ignoredDamage){}
        }
      }
    }
    fdVehicleDamageState[key]={health:health,stamp:stamp}
  }
  fdTrackedVehicles=next
  Object.keys(fdVehicleDamageState).forEach(key=>{if(!alive[key])delete fdVehicleDamageState[key]})
}

function fdCombatNetwork(server) {
  var level = fdWorld(server)
  if (fdCombatTick - fdEntityScanTick >= FD_ENTITY_SCAN_INTERVAL) {
    fdTrackedRobots = []
    fdTrackedSem = []
    fdTrackedVehicles = []
    fdSettlementCivilians = {}
    var iterator = level.getAllEntities().iterator()
    fwScanBegin()
    while (iterator.hasNext()) {
      var scannedEntity = iterator.next()
      if (!scannedEntity.isAlive()) continue
      fwScanEntity(scannedEntity)
      if(fdIsTrackedSbwVehicle(scannedEntity))fdTrackedVehicles.push(scannedEntity)
      if (fdIsCivilianEntity(scannedEntity)) {
        var civilianKey=fdMajorKey(fdSX(scannedEntity.x),fdSZ(scannedEntity.z))
        fdSettlementCivilians[civilianKey]=Number(fdSettlementCivilians[civilianKey] || 0)+1
      }
      if (fdIsRobot(scannedEntity) && scannedEntity.getTags().contains('fd_robot')) {
        fdEnsureRobotRole(scannedEntity)
        fdRefreshOccupationRole(scannedEntity)
        fdTrackedRobots.push(scannedEntity)
      }
      else if (fdEntityId(scannedEntity).indexOf('simpleenemymod:') === 0) fdTrackedSem.push(scannedEntity)
    }
    fwScanEnd(server)
    fdEntityScanTick = fdCombatTick
    if (fdCombatCursor >= fdTrackedRobots.length) fdCombatCursor = 0
  }

  fdProcessVehicleDamage()
  fdDetectVehicleThreats(server,level,fdTrackedRobots,fdTrackedVehicles)
  fdManageAirSorties(server,level)

  var robots = fdTrackedRobots
  var semSoldiers = fdTrackedSem
  if (robots.length === 0) return
  var batch = Math.min(Math.floor(fdOptionNumber('aiBatchSize',16)), robots.length)

  // Player detection belongs entirely to Stealth. We only relay a target that
  // Warium's own AI has already acquired. This preserves light, crouching,
  // movement, grass, FOV, vibration and TaCZ-Stealth bridge behavior.
  for (var r = 0; r < batch; r++) {
    var robot = robots[(fdCombatCursor + r) % robots.length]
    if (!robot || !robot.isAlive()) continue
    if(!fdAiActive(level,robot))continue
    fwRiverSlow(robot,level)
    var acquiredTarget = null
    try { acquiredTarget = robot.getTarget() } catch (ignored) {}
    if (acquiredTarget != null && acquiredTarget.isAlive() && fdIsDefenderEntity(acquiredTarget)) {
      fdRememberTarget(acquiredTarget,robot)
      continue
    }

    // SEM units are not players, so Stealth does not expose a player-visibility
    // value for them. Require close range and a real line of sight.
    var nearestSem = null
    var detectionRange=fdIsScoutDrone(robot)?fdOptionNumber('scoutDesignationRange',192):Math.sqrt(FD_SEM_DETECTION_RANGE_SQ)
    var nearestSemDistance = detectionRange*detectionRange
    for (var d = 0; d < semSoldiers.length; d++) {
      var semDistance = fdDistanceSq(robot, semSoldiers[d])
      if (semDistance < nearestSemDistance && fdHasLineOfSight(robot, semSoldiers[d])) {
        nearestSemDistance = semDistance
        nearestSem = semSoldiers[d]
      }
    }
    if (nearestSem != null) {
      try { robot.setTarget(nearestSem) } catch (ignored) {}
      fdRememberTarget(nearestSem,robot)
    }
  }

  if (fdSharedIntel != null && fdSharedIntel.expires < fdCombatTick) fdSharedIntel = null
  fdCorrectMortarsFromDrone(robots)

  // Unengaged robots respond to shared intel, otherwise they advance one sector.
  for (var a = 0; a < batch; a++) {
    var movingRobot = robots[(fdCombatCursor + a) % robots.length]
    if (!movingRobot || !movingRobot.isAlive()) continue
    if(!fdAiActive(level,movingRobot) || !fdMobileFrontUnit(movingRobot))continue
    var currentTarget = null
    try { currentTarget = movingRobot.getTarget() } catch (ignored) {}
    if (currentTarget != null && currentTarget.isAlive()) continue

    var movementRole=fdRobotRole(movingRobot)
    if (fdSharedIntel != null && (movementRole==='assault' || movementRole==='reaction' ||
        (movementRole==='sweep' && fdSX(fdSharedIntel.x)===fdSX(movingRobot.x) && fdSZ(fdSharedIntel.z)===fdSZ(movingRobot.z)))) {
      try {
        // Radio only supplies an approximate search area. Each robot must then
        // acquire the player through its own AI, where Stealth remains active.
        movingRobot.getNavigation().moveTo(fdSharedIntel.x, fdSharedIntel.y, fdSharedIntel.z,fdOptionNumber('aiAdvanceSpeed',1.15))
      } catch (ignored) {}
      continue
    }

    var destination=null
    if(movementRole==='reaction')destination=fdReactionDestination(server,level,movingRobot)
    else if(movementRole==='gendarmerie' || movementRole==='sweep') {
      if(!fdPatrolReady(movingRobot))continue
      destination=fdPatrolDestination(level,movingRobot,movementRole)
    } else destination=fdAdvanceDestination(level, movingRobot)
    if (destination != null) {
      try { movingRobot.getNavigation().moveTo(destination.x, destination.y, destination.z,fdOptionNumber('aiAdvanceSpeed',1.15)) } catch (ignored) {}
    }
  }
  fdCombatCursor = (fdCombatCursor + batch) % robots.length
}

function fdLoadedSurface(level, x, z) {
  if (!level.getChunkSource().hasChunk(x >> 4, z >> 4)) return null

  var y = level.getHeight(FD_Heightmap.MOTION_BLOCKING_NO_LEAVES, x, z)
  if (y <= Number(fdConfig.minimumSurfaceY) || y >= Number(fdConfig.maximumSurfaceY)) return null

  var floorPos = new FD_BlockPos(x, y - 1, z)
  var feetPos = new FD_BlockPos(x, y, z)
  var headPos = new FD_BlockPos(x, y + 1, z)

  // No invasion spawns inside caves, dungeons, bunkers or covered rooms.
  if (!level.canSeeSky(feetPos)) return null

  var floor = level.getBlockState(floorPos)
  var feet = level.getBlockState(feetPos)
  var head = level.getBlockState(headPos)

  if (!floor.getFluidState().isEmpty()) return null
  if (!feet.isAir() || !head.isAir()) return null
  var floorId = String(FD_Registries.BLOCK.getKey(floor.getBlock()))
  if (floorId.indexOf('leaves') >= 0 || floorId.indexOf('ice') >= 0) return null
  return y
}

function fdLoadedHeavySurface(level,x,z) {
  var center=fdLoadedSurface(level,x,z)
  if(center==null)return null
  var offsets=[-2,0,2]
  for(var ix=0;ix<offsets.length;ix++)for(var iz=0;iz<offsets.length;iz++) {
    var px=x+offsets[ix],pz=z+offsets[iz]
    var surface=fdLoadedSurface(level,px,pz)
    if(surface==null || Math.abs(surface-center)>1)return null
    for(var h=0;h<5;h++)if(!level.getBlockState(new FD_BlockPos(px,center+h,pz)).isAir())return null
  }
  return center
}

function fdIsCitySector(level, sx, sz) {
  if (!FD_LostCities || !fdConfig.useLostCities) return false
  var key = fdKey(sx, sz)
  if (fdCityCache[key] != null) return fdCityCache[key]

  try {
    var citySectorSize = fdZoneSize()
    var startX = sx * citySectorSize
    var startZ = sz * citySectorSize
    var samples = [
      [startX + citySectorSize / 2, startZ + citySectorSize / 2],
      [startX + citySectorSize / 4, startZ + citySectorSize / 4],
      [startX + citySectorSize * 3 / 4, startZ + citySectorSize / 4],
      [startX + citySectorSize / 4, startZ + citySectorSize * 3 / 4],
      [startX + citySectorSize * 3 / 4, startZ + citySectorSize * 3 / 4]
    ]
    var info = FD_LostCities.lostCitiesImp.getLostInfo(level)
    var cityHits = 0
    for (var i = 0; i < samples.length; i++) {
      var cx = Math.floor(samples[i][0]) >> 4
      var cz = Math.floor(samples[i][1]) >> 4
      if (!level.getChunkSource().hasChunk(cx, cz)) continue
      if (info.getChunkInfo(cx, cz).isCity()) cityHits++
    }
    fdCityCache[key] = cityHits >= fdOptionNumber('citySamplesRequired', 2)
  } catch (error) {
    console.warn('[Front Director v3.3] Lost Cities check failed for ' + key + ': ' + error)
    fdCityCache[key] = false
  }
  return fdCityCache[key]
}

function fdIsSettlementSector(level,sx,sz) {
  if(fdIsCitySector(level,sx,sz))return true
  return Number(fdSettlementCivilians[fdMajorKey(sx,sz)] || 0)>=fdOptionNumber('settlementCivilianMinimum',3)
}

function fdSpawnRobot(server, level, sx, sz, anchor, forcedType, role, squadTag, diagnostic) {
  if(forcedType==='wariumce:mortarer' && fwMissionEffect(server,fdKey(sx,sz),'mortar')) forcedType=fdInfantryType()
  if (fdSectorTerrain(level, sx, sz).ocean) return null
    var size = fdZoneSize()
    var margin = Math.min(20,Math.max(1,Math.floor(size/4)))
    var types = fdConfig.robotEntities
    var type = forcedType || String(types[Math.floor(Math.random() * types.length)])
  for (var attempt = 0; attempt < Number(fdConfig.surfaceAttempts); attempt++) {
    var x
    var z
    if (anchor) {
      var radius = fdOptionNumber('squadRadius', 10)
      x = anchor.x + Math.floor(Math.random() * (radius * 2 + 1)) - radius
      z = anchor.z + Math.floor(Math.random() * (radius * 2 + 1)) - radius
      x = Math.max(sx * size + margin, Math.min((sx + 1) * size - margin - 1, x))
      z = Math.max(sz * size + margin, Math.min((sz + 1) * size - margin - 1, z))
    } else {
      x = sx * size + margin + Math.floor(Math.random() * (size - margin * 2))
      z = sz * size + margin + Math.floor(Math.random() * (size - margin * 2))
    }
    if (fdInSafeZone(x, z)) continue
    var y = fdIsHeavyArmorType(type)?fdLoadedHeavySurface(level,x,z):fdLoadedSurface(level,x,z)
    if (y == null) continue

    var spawnY = fdIsAircraftType(type) ? y + fdOptionNumber('aircraftSpawnHeight', 28) : y
    var finalRole=fdIsAircraftType(type)?'air':((type===String(fdConfig.ciwsEntity || 'wariumce:ciws') || type==='wariumce:mortarer')?'support':role)
    var roleTag='fd_role_'+(finalRole || 'assault')
    var groupTag=squadTag || 'fd_squad_legacy'
    if (diagnostic) diagnostic.foundSurface = true
    if (!fdSummonRobot(server,type,x,spawnY,z,roleTag,groupTag)) return null
    return { x: x, z: z }
  }
  return null
}

var fdSummonWarnings = {}

function fdSummonMob(server, level, type, x, y, z) {
  try {
    var id = FD_ResourceLocation.parse(String(type))
    var holder = FD_Registries.ENTITY_TYPE['getHolder(net.minecraft.resources.ResourceLocation)'](id)
    if (!holder.isPresent()) throw new Error('Entity type is not registered')
    var source = server.createCommandSourceStack().withLevel(level)
    // This is the vanilla summon implementation, with normal mob initialization.
    return FD_SummonCommand.createEntity(source, holder.get(), new FD_Vec3(x, y, z), new FD_CompoundTag(), true)
  } catch (error) {
    if (!fdSummonWarnings[type]) {
      fdSummonWarnings[type] = true
      console.warn('[Front Director] Cannot summon ' + type + ': ' + error)
    }
    return null
  }
}

function fdSummonRobot(server,type,x,y,z,roleTag,groupTag) {
  var robot = fdSummonMob(server, fdWorld(server), type, x + 0.5, y, z + 0.5)
  if (robot == null) return false
  robot.addTag('fd_robot')
  robot.addTag('fd_front_unit')
  robot.addTag(roleTag)
  robot.addTag(groupTag)
  try { robot.setPersistenceRequired() } catch (ignored) {}
  fdTrackedRobots.push(robot)
  return true
}

function fdActiveSectors(server, level) {
  var active = {}
  var radius = Number(fdConfig.activeRadiusSectors)
  var players = level.players

  for (var p = 0; p < players.size(); p++) {
    var player = players.get(p)
    var psx = fdSX(player.x)
    var psz = fdSZ(player.z)
    for (var dx = -radius; dx <= radius; dx++) {
      for (var dz = -radius; dz <= radius; dz++) {
        var sx = psx + dx
        var sz = psz + dz
        if (fdAllowedSector(sx, sz)) active[fdKey(sx, sz)] = { sx: sx, sz: sz }
      }
    }
  }
  return active
}

function fdDistanceToFront(sx,sz) {
  var best=999999
  Object.keys(fdState).forEach(key=>{
    var pair=key.split(','),fx=Number(pair[0]),fz=Number(pair[1])
    if(!fdIsFrontier(fx,fz) || fdControl(fx,fz)<=0)return
    best=Math.min(best,Math.abs(fx-sx)+Math.abs(fz-sz))
  })
  return best
}

function fdRearAirRaidTick(server) {
  if(fdConfig.rearAirRaidsEnabled===false)return
  var now=fdGameTime(server)
  if(fdNextRearAirRaid<=0)fdNextRearAirRaid=now+fdOptionNumber('rearAirRaidIntervalMinutes',12)*1200
  if(now<fdNextRearAirRaid)return
  fdNextRearAirRaid=now+fdOptionNumber('rearAirRaidIntervalMinutes',12)*1200
  if(Math.random()>=fdOptionNumber('rearAirRaidChance',0.35))return
  var level=fdWorld(server),active=fdActiveSectors(server,level),candidates=[]
  var minimum=fdOptionNumber('rearAirRaidMinimumFrontDistance',2),maximum=fdOptionNumber('rearAirRaidMaximumFrontDistance',6)
  Object.keys(active).forEach(key=>{
    var sector=active[key],center=fdSectorCenter(sector.sx,sector.sz),distance=fdDistanceToFront(sector.sx,sector.sz)
    if(fdControl(sector.sx,sector.sz)>=fdOptionNumber('spawnControlMinimum',20))return
    if(fdInSafeZone(center.x,center.z) || distance<minimum || distance>maximum)return
    if(fdSectorTerrain(level,sector.sx,sector.sz).ocean)return
    candidates.push(sector)
  })
  if(candidates.length===0)return
  var target=candidates[Math.floor(Math.random()*candidates.length)]
  var existing=fdCount(server,`@e[tag=fd_robot,tag=fd_role_air,${fdSectorBox(target.sx,target.sz)}]`)
  var maximumAircraft=Math.floor(fdOptionNumber('rearAirRaidMaximumAircraft',1))
  if(existing>=maximumAircraft)return
  var squad=fdNewSquadTag(server,'air')
  for(var i=existing;i<maximumAircraft;i++)
    fdSpawnRobot(server,level,target.sx,target.sz,null,fdRandomFrom(fdConfig.rearAirRaidEntities,fdRandomFrom(fdConfig.aircraftEntities,'wariumce:hunter')),'air',squad)
  fdTell(server,'Авиация противника замечена в тыловом районе '+fdKey(target.sx,target.sz)+'.','red')
}

function fdShowPlayerStatus(server, player) {
  var sx = fdSX(player.x)
  var sz = fdSZ(player.z)
  var control = fdControl(sx, sz)
  var terrain = fdSectorTerrain(fdWorld(server), sx, sz)
  var supplied = control > 0 ? fdIsSupplied(sx, sz) : false
  var garrison = fdOps.garrisons[fdMajorKey(sx,sz)]
  var label = 'мирная территория'
  var color = 'green'

  if (fdInSafeZone(player.x, player.z)) {
    label = 'безопасная зона'
    color = 'aqua'
  } else if (!fdInWarArea(player.x, player.z)) {
    label = 'вне театра войны'
    color = 'gray'
  } else if (fdIsFrontier(sx, sz)) {
    label = 'ЛИНИЯ ФРОНТА'
    color = 'gold'
  } else if (control >= 100) {
    label = 'тыл ' + fdEnemyName(server)
    color = 'red'
  } else if (control > 0) {
    label = 'спорная территория'
    color = 'yellow'
  }

  var name = String(player.username)
  var message = JSON.stringify({
    text: '[Фронт] ' + label + ' | сектор ТрО ' + fdMajorKey(sx,sz) + ' | зона ' + fdZoneLabel(sx,sz) + ' | контроль ' + control +
      '% | ' + terrain.name + (control > 0 ? (supplied ? ' | снабжение есть' : ' | ОКРУЖЁН') : '') +
      (garrison ? ' | ТрО ' + garrison.strength + '/' + garrison.maxStrength : ''),
    color: color
  })
  fdCmd(server, 'tellraw ' + name + ' ' + message)
}

function fdStatusCommand(context) {
  var source = context.source
  var player = source.player
  if (player == null) return 0
  if (!fdInitialized && !fdInitialize(source.server)) return 0
  fdShowPlayerStatus(source.server, player)
  return 1
}

function fdTellPlayer(server, player, text, color) {
  var message = JSON.stringify({text: '[Фронт] ' + text, color: color || 'gold'})
  fdCmd(server, 'tellraw ' + String(player.username) + ' ' + message)
}

function fdEnemyName(server) {
  var name = String(server.persistentData.getString('front_enemy_name'))
  return name.length >= 3 ? name : 'Legion'
}

// Read-only snapshot for the tactical map bridge in server_scripts.
function fdBuildMapSnapshot(server) {
  if (!fdInitialized && !fdInitialize(server)) return null
  fdRefreshMapConfig(server)
  function rectangles(source) {
    var result = []
    for (var i=0;i<source.length;i++) result.push({name:String(source[i].name || ''),
      x1:Number(source[i].x1),z1:Number(source[i].z1),x2:Number(source[i].x2),z2:Number(source[i].z2)})
    return result
  }
  var origins=[]
  for(var i=0;i<fdConfig.origins.length;i++) origins.push({name:String(fdConfig.origins[i].name || ''),
    x:Number(fdConfig.origins[i].x),z:Number(fdConfig.origins[i].z)})
  return JSON.stringify({version: 1, sector_size: fdZoneSize(),major_sector_size:Number(fdConfig.sectorSize),
    enemy: fdEnemyName(server), areas: rectangles(fdConfig.warAreas), safe_zones: rectangles(fdConfig.safeZones),
    origins: origins, controls: fdState, garrisons: fdOps.garrisons, breakthrough:fdOps.breakthrough || null})
}

function fdHqMapBounds(area) {
  var size = fdZoneSize()
  return {x1: Math.floor(Math.min(area.x1, area.x2) / size), z1: Math.floor(Math.min(area.z1, area.z2) / size),
    x2: Math.floor(Math.max(area.x1, area.x2) / size), z2: Math.floor(Math.max(area.z1, area.z2) / size)}
}

function fdHqMap(area, maxCols, maxRows) {
  var bounds = fdHqMapBounds(area)
  var minX = bounds.x1, minZ = bounds.z1, maxX = bounds.x2, maxZ = bounds.z2
  var wide = maxX - minX + 1, high = maxZ - minZ + 1
  var scale = 1
  while (Math.ceil(wide / scale) > maxCols || Math.ceil(high / scale) > maxRows) scale *= 2
  var cols = Math.ceil(wide / scale), rows = Math.ceil(high / scale)
  var counts = {}, seen = {}
  function count(sx, sz) {
    if (sx < minX || sx > maxX || sz < minZ || sz > maxZ) return
    var key = fdKey(sx, sz)
    if (seen[key]) return
    seen[key] = true
    var front = fdIsFrontier(sx, sz)
    if (!front && fdControl(sx, sz) < 100) return
    var tile = Math.floor((sz - minZ) / scale) * cols + Math.floor((sx - minX) / scale)
    var cell = counts[tile] || (counts[tile] = {red: 0, yellow: 0})
    if (front) cell.yellow++
    else cell.red++
  }
  // Only stored control and its edges can contribute red or yellow.
  Object.keys(fdState).forEach(key => {
    var pair = key.split(','), sx = Number(pair[0]), sz = Number(pair[1])
    if (sx < minX - 1 || sx > maxX + 1 || sz < minZ - 1 || sz > maxZ + 1) return
    count(sx, sz)
    count(sx - 1, sz); count(sx + 1, sz); count(sx, sz - 1); count(sx, sz + 1)
  })
  var lines = []
  for (var z = 0; z < rows; z++) {
    var line = ''
    for (var x = 0; x < cols; x++) {
      var cell = counts[z * cols + x]
      if (!cell) { line += 'g'; continue }
      var total = Math.min(scale, wide - x * scale) * Math.min(scale, high - z * scale)
      var green = total - cell.red - cell.yellow
      line += cell.red > 0 ? (green > 0 ? 'y' : 'r') : (green > 0 ? 'g' : 'y')
    }
    lines.push(line)
  }
  return {scale: scale, size: fdZoneSize(), bounds: bounds, lines: lines}
}

function fdHqClaimMap(server, area, bounds, side) {
  var target = side === 'enemy' ? 100 : 0
  function eligible(sx, sz) {
    var center = fdSectorCenter(sx, sz)
    return fdInRect(center.x, center.z, area) && !fdInSafeZone(center.x, center.z)
  }
  var changed = 0
  for (var z = bounds.z1; z <= bounds.z2; z++) {
    for (var x = bounds.x1; x <= bounds.x2; x++) {
      if (fdControl(x, z) === target || !eligible(x, z)) continue
      fdSetControl(x, z, target)
      changed++
    }
  }
  var removed = side === 'player' ? fdDiscardClaimedRobots(server,
    (sx, sz) => fdInRect(sx, sz, bounds) && eligible(sx, sz)) : 0
  fdRebuildSupply()
  fdSave(server)
  return {changed: changed, removed: removed}
}

NetworkEvents.dataReceived('front:map_request', event => {
  var player = event.player, server = player.server
  if ((!fdInitialized && !fdInitialize(server)) || typeof KubeUIActions === 'undefined') return
  var areas = fdConfig.warAreas
  var index = event.data.getInt('area')
  if (index < 0 || index >= areas.length) return
  var cols = Math.max(4, Math.min(36, event.data.getInt('columns')))
  var rows = Math.max(4, Math.min(18, event.data.getInt('rows')))
  var result = null
  var side = fdUiText(event.data, 'capture')
  if (side) {
    var bounds = fdHqMapBounds(areas[index]), range = bounds
    if (!fcCanEdit(player) || String(player.level.dimension) !== 'minecraft:overworld') result = {error: 'claimAccess'}
    else if (side !== 'enemy' && side !== 'player') result = {error: 'claimInvalid'}
    else {
      if (!event.data.getBoolean('whole')) {
        range = {x1: event.data.getInt('x1'), z1: event.data.getInt('z1'), x2: event.data.getInt('x2'), z2: event.data.getInt('z2')}
        if (!Object.keys(range).every(key => event.data.contains(key, 99))) result = {error: 'claimInvalid'}
      }
      var valid = range.x1 <= range.x2 && range.z1 <= range.z2 &&
        fdInRect(range.x1, range.z1, bounds) && fdInRect(range.x2, range.z2, bounds)
      if (result || !valid) result = {error: 'claimInvalid'}
      else if ((range.x2 - range.x1 + 1) * (range.z2 - range.z1 + 1) > 160000) result = {error: 'claimTooLarge'}
      else result = fdHqClaimMap(server, areas[index], range, side)
    }
  }
  var map = fdHqMap(areas[index], cols, rows)
  map.area = index
  map.claim = result
  KubeUIActions.openRemote(player, 'front:hq_map', {payload: JSON.stringify(map)})
})

function fdStateName(player) {
  try {
    var saved = String(player.server.persistentData.getString('front_state_name'))
    if (saved.length >= 3) return saved
  } catch (ignored) {}
  // Migrate the first valid legacy per-player name to the shared world state.
  try {
    var legacy = String(player.persistentData.getString('front_state_name'))
    if (legacy.length >= 3) {
      player.server.persistentData.putString('front_state_name', legacy)
      return legacy
    }
  } catch (ignoredLegacy) {}
  return String(fdConfig.defaultStateName || 'Новое государство')
}

function fdSetStateName(player, rawName) {
  var name = String(rawName || '').replace(/[\x00-\x1F\x7F§]/g, '').trim()
  if (name.length < 3 || name.length > 32) return false
  player.server.persistentData.putString('front_state_name', name)
  return true
}

function fdScoreAdd(server, player, objective, amount) {
  fdCmd(server, 'scoreboard players add ' + String(player.username) + ' ' + objective + ' ' + Math.max(0, Math.floor(Number(amount))))
}

function fdCostItemCount(cost, wantedItem) {
  var result = 0
  try {
    var iterator = cost.entrySet().iterator()
    while (iterator.hasNext()) {
      var entry = iterator.next()
      if (String(entry.getKey()) === wantedItem) result += Number(entry.getValue())
    }
  } catch (ignored) {
    try { result = Number(cost[wantedItem] || 0) } catch (ignoredAgain) {}
  }
  return result
}

function fdMapGet(map, key) {
  if (map == null) return null
  try { return map.get(String(key)) } catch (ignored) {}
  try { return map[String(key)] } catch (ignored) {}
  return null
}

function fdCostFor(kind, level) {
  var table = fdConfig.economy ? fdMapGet(fdConfig.economy, kind) : null
  var configured = fdMapGet(table, String(level))
  if (configured != null) return configured
  if (kind === 'garrison') {
    if (level === 1) return {'minecraft:emerald': 8, 'minecraft:iron_ingot': 16}
    if (level === 2) return {'minecraft:emerald': 12, 'minecraft:iron_ingot': 24}
    return {'minecraft:emerald': 16, 'minecraft:iron_ingot': 32}
  }
  return {'minecraft:emerald': 16, 'minecraft:iron_ingot': 24}
}

function fdPay(player, cost, apply) {
  var entries = []
  try {
    var iterator = cost.entrySet().iterator()
    while (iterator.hasNext()) {
      var entry = iterator.next()
      entries.push({item: String(entry.getKey()), count: Number(entry.getValue())})
    }
  } catch (ignored) {
    var keys = Object.keys(cost)
    for (var k = 0; k < keys.length; k++) entries.push({item: keys[k], count: Number(cost[keys[k]])})
  }
  var inventory = player.getInventory()
  var craftSlots = player.inventoryMenu.getCraftSlots()
  entries.forEach(entry => {
    var requiredItem = Item.of(entry.item).getItem()
    entry.matches = stack => stack.getItem().equals(requiredItem)
  })
  for (var i = 0; i < entries.length; i++) {
    if (inventory.clearOrCountMatchingItems(entries[i].matches, 0, craftSlots) < entries[i].count) return false
  }
  if (!apply) return true
  entries.forEach(entry => {
    inventory.clearOrCountMatchingItems(entry.matches, entry.count, craftSlots)
  })
  player.containerMenu.broadcastChanges()
  player.inventoryMenu.slotsChanged(inventory)
  return true
}

function fdSpawnFriendlySquad(server, player, type, count, tag) {
  var offsets = [[2,0],[-2,0],[0,2],[0,-2],[3,3],[-3,-3]]
  var squad = []
  for (var i = 0; i < count; i++) {
    var off = offsets[i % offsets.length]
    var soldier = fdSummonMob(server, player.level, type, player.x + off[0], player.y, player.z + off[1])
    if (soldier == null) break
    soldier.addTag(tag)
    try { soldier.setPersistenceRequired() } catch (ignored) {}
    squad.push(soldier)
  }
  return squad
}

function fdGarrisonCommand(context, mode) {
  var source = context.source
  var player = source.player
  if (player == null) return 0
  var server = source.server
  if (!fdInitialized && !fdInitialize(server)) return 0
  var sx = fdMajorX(player.x)
  var sz = fdMajorZ(player.z)
  var key = fdKey(sx, sz)
  var existing = fdOps.garrisons[key]

  if (mode === 'status') {
    if (!existing) fdTellPlayer(server, player, 'В секторе нет ТрО.', 'gray')
    else fdTellPlayer(server, player, 'ТрО сектора ' + key + ': уровень ' + existing.level + ', бойцов ' + existing.strength + '/' + existing.maxStrength + '.', 'blue')
    return 1
  }
  if (String(player.level.dimension) !== 'minecraft:overworld' || !fdInWarArea(player.x, player.z) || fdInSafeZone(player.x, player.z) || fdControl(fdSX(player.x),fdSZ(player.z)) > 0) {
    fdTellPlayer(server, player, 'ТрО можно разместить только в свободном секторе театра войны.', 'red')
    return 0
  }
  var newLevel = existing ? Number(existing.level) + 1 : 1
  if (mode === 'deploy' && existing) {
    fdTellPlayer(server, player, 'ТрО уже размещена. Используй /front garrison upgrade.', 'yellow')
    return 0
  }
  if (mode === 'upgrade' && !existing) {
    fdTellPlayer(server, player, 'Сначала используй /front garrison.', 'yellow')
    return 0
  }
  if (newLevel > 3) {
    fdTellPlayer(server, player, 'ТрО уже максимального уровня.', 'yellow')
    return 0
  }
  var cost = fdCostFor('garrison', newLevel)
  if (!fdPay(player, cost, false)) {
    fdTellPlayer(server, player, 'Недостаточно ресурсов для уровня ' + newLevel + '.', 'red')
    return 0
  }
  var targetSize = newLevel === 1 ? 3 : (newLevel === 2 ? 4 : 5)
  var oldSize = existing ? Number(existing.strength) : 0
  var add = Math.max(0, targetSize - oldSize)
  var sectorTag = 'fd_garrison_' + sx + '_' + sz
  var squad = fdSpawnFriendlySquad(server, player, fdConfig.garrisonEntity || 'simpleenemymod:usunit', add, sectorTag)
  if (squad.length !== add || !fdPay(player, cost, true)) {
    squad.forEach(soldier => soldier.discard())
    fdTellPlayer(server, player, 'Не удалось развернуть ТрО. Припасы сохранены.', 'red')
    return 0
  }
  fdOps.garrisons[key] = {level: newLevel, strength: targetSize, maxStrength: targetSize, stateName: fdStateName(player)}
  fdOpsDirty = true
  fdOpsSave(server)
  fdScoreAdd(server, player, 'front_garrison', 1)
  fdScoreAdd(server, player, 'front_supplies', fdCostItemCount(cost, 'kubejs:military_supply_crate'))
  fdTellPlayer(server, player, 'ТрО государства «' + fdStateName(player) + '» развёрнута: уровень ' + newLevel + ', бойцов ' + targetSize + '.', 'blue')
  return 1
}

function fdHqPayload(server, player) {
  var sx = fdSX(player.x)
  var sz = fdSZ(player.z)
  var control = fdControl(sx, sz)
  var key = fdMajorKey(sx, sz)
  var terrain = fdSectorTerrain(fdWorld(server), sx, sz)
  var garrison = fdOps.garrisons[key]
  var breakthrough=fdBreakthroughOperation(),now=fdGameTime(server)
  var breakthroughPhase=breakthrough?String(breakthrough.phase):(Number(fdOps.breakthroughCooldownUntil || 0)>now?'cooldown':'idle')
  var breakthroughEnds=breakthrough?Number(breakthrough.phaseEnds):Number(fdOps.breakthroughCooldownUntil || 0)
  var zone = !fdInWarArea(player.x, player.z) ? 'Вне театра войны' :
    (fdInSafeZone(player.x, player.z) ? 'Безопасная зона' :
      (fdIsFrontier(sx, sz) ? 'Линия фронта' : (control > 0 ? 'Территория Warium' : 'Свободный сектор')))
  return {
    role: String(player.persistentData.getString('front_rp_role') || ''),
    warPaused:server.persistentData.getBoolean('front_gm_paused'),
    warPace:fdWarPace(server),
    breakthroughAuto:fdBreakthroughAutoEnabled(server),breakthroughPhase:breakthroughPhase,
    breakthroughZone:breakthrough?fdKey(breakthrough.sx,breakthrough.sz):'',breakthroughStrength:breakthrough?String(breakthrough.strength):'',
    breakthroughDepth:breakthrough?Number(breakthrough.depth):0,breakthroughMaxDepth:breakthrough?Number(breakthrough.maxDepth):0,
    breakthroughLosses:breakthrough?Number(breakthrough.losses):0,breakthroughLossLimit:breakthrough?Number(breakthrough.lossLimit):0,
    breakthroughMinutes:Math.max(0,Math.ceil((breakthroughEnds-now)/1200)),
    callsign: String(player.persistentData.getString('front_rp_callsign') || ''),
    flag: String(player.persistentData.getString('front_rp_flag') || ''),
    enemyName: fdEnemyName(server), language: String(player.persistentData.getString('front_language') || 'ru'),
    canBeGm: fcGranted(player), canEdit: fcCanEdit(player),
    mapAreas: fdConfig.warAreas.map((area, index) => String(area.name || 'Area ' + (index + 1))),
    resetArmed: Number(player.persistentData.getLong('front_reset_until')) > now,
    zoneCode: !fdInWarArea(player.x, player.z) ? 'outside' : (fdInSafeZone(player.x, player.z) ? 'safe' : (fdIsFrontier(sx, sz) ? 'front' : (control > 0 ? 'enemy' : 'free'))),
    stateName: fdStateName(player), sector: key+' / '+fdZoneLabel(sx,sz),control: Math.round(control), zone: zone,
    tacticalZone:fdKey(sx,sz),majorSector:key,
    terrain: terrain.name, supplied: control > 0 ? fdIsSupplied(sx, sz) : true,
    garrisonLevel: garrison ? Number(garrison.level) : 0,
    garrisonStrength: garrison ? Number(garrison.strength) : 0,
    garrisonMax: garrison ? Number(garrison.maxStrength) : 0
  }
}

// Persistent GM pacing changes strategic expansion only. Combat AI, spawning,
// casualties and player counterattacks continue at their normal rate.
function fdWarPace(server) {
  if(!server.persistentData.getBoolean('front_pace_initialized')) {
    server.persistentData.putBoolean('front_pace_initialized',true)
    server.persistentData.putInt('front_war_pace',100)
  }
  var pace=Number(server.persistentData.getInt('front_war_pace'))
  return [0,35,100,200,400].indexOf(pace)>=0?pace:100
}
function fdSetWarPace(server,pace) {
  server.persistentData.putBoolean('front_pace_initialized',true)
  server.persistentData.putInt('front_war_pace',Number(pace))
}

function fdSendHq(server, player, open) {
  if (!fdInitialized && !fdInitialize(server)) return 0
  try {
    if (typeof KubeUIActions !== 'undefined') {
      KubeUIActions.openRemote(player, 'front:hq', {open: open, payload: JSON.stringify(fdHqPayload(server,player))})
      if(open) console.info('[Front HQ] Sent KubeUI screen to '+player.username)
      return 1
    }
  } catch (error) {
    console.error('[Front HQ] Could not send HQ data: '+error+(error.stack?'\n'+error.stack:''))
  }
  try {
    fdShowPlayerStatus(server,player)
  } catch (error) {
    console.error('[Front HQ] Could not build front status: '+error+(error.stack?'\n'+error.stack:''))
  }
  fdChatMenu(server,player)
  return 1
}

function fdOpenHq(server, player) { return fdSendHq(server,player,true) }

NetworkEvents.dataReceived('front:hq_open', event => {
  console.info('[Front HQ] Received Home request')
  try {
    var player = event.player
    fdOpenHq(player.server, player)
  } catch(error) {
    console.error('[Front HQ] Home failed: '+error+(error.stack?'\n'+error.stack:''))
  }
})

function fdHqCommand(context) {
  console.info('[Front HQ] Received /front hq')
  var source=null
  try {
    source=context.source
    var player=source.player
    if(player==null) return 0
    return fdOpenHq(source.server,player)
  } catch(error) {
    console.error('[Front HQ] /front hq: '+error+(error.stack?'\n'+error.stack:''))
    if(source!=null) source.sendFailure(Text.of('[Штаб] '+String(error)))
    return 0
  }
}

function fdChatMenu(server,player) {
  var actions=[
    ['Карта','/front map'],
    ['ТрО','/front garrison status'],
    ['Разместить ТрО','/front garrison'],
    ['Улучшить ТрО','/front garrison upgrade'],
    ['Почта','/front mail'],
    ['Спецоперации','/front mission']
  ]
  if(fcGranted(player))actions.push(['Режим ГМа','/frontgm'],['Настройка','/front setup view'])
  if(fcCanEdit(player))actions.push(['Пауза','/front gm pause'],['Продолжить','/front gm resume'])
  fdChatActions(server,player,actions)
}

function fdChatActions(server,player,actions) {
  var line=actions.map(action=>({
    text:'['+action[0]+'] ',color:'aqua',
    clickEvent:{action:'run_command',value:action[1]}
  }))
  fdCmd(server,'tellraw '+String(player.username)+' '+JSON.stringify(line))
}

function fdCampaignCommands(C,event) {
  var setup=C.literal('setup').requires(s=>s.player!=null && fcGranted(s.player))
  for(var action of ['view','war_a','war_b','safe_a','safe_b','origin','clear','arm','apply']) {
    // Each callback retains its own action.
    (function(name){
      setup.then(C.literal(name).executes(c=>{
        fdCoopRequest({player:c.source.player,data:{action:name}})
        if(name==='view')fdChatActions(c.source.server,c.source.player,[
          ['БД 1','/front setup war_a'],['БД 2','/front setup war_b'],
          ['Тыл 1','/front setup safe_a'],['Тыл 2','/front setup safe_b'],
          ['Очаг','/front setup origin'],['Проверить','/front setup arm'],['Применить','/front setup apply']
        ])
        return 1
      }))
    })(action)
  }
  var playerArg=event.arguments.PLAYER
  for(var access of ['grant','revoke']) {
    (function(action){
      setup.then(C.literal(action).requires(s=>fcOwner(s.player))
        .then(C.argument('player',playerArg.create(event)).executes(c=>{
          var target=playerArg.getResult(c,'player')
          fdCoopRequest({player:c.source.player,data:{action:action,name:String(target.username)}})
          return 1
        })))
    })(access)
  }
  var gm=C.literal('gm').requires(s=>s.player!=null && fcCanEdit(s.player))
  gm.then(C.literal('pause').executes(c=>fdSetCampaignPaused(c,true)))
  gm.then(C.literal('resume').executes(c=>fdSetCampaignPaused(c,false)))
  gm.then(C.literal('advance').executes(c=>{
    var server=c.source.server
    if(!fdInitialized && !fdInitialize(server))return 0
    if(server.persistentData.getBoolean('front_gm_paused')) {
      c.source.player.tell('[Фронт] Возобнови войну перед стратегическим ходом.')
      return 0
    }
    fdStrategicExpansion(server)
    fdExpansionClock=Number(fdConfig.expansionIntervalMinutes)*1200
    c.source.player.tell('[Фронт] Выполнен один стратегический ход.')
    return 1
  }))
  var breakthrough=C.literal('breakthrough')
  for(var strength of ['limited','normal','major']) {
    (function(value){
      breakthrough.then(C.literal(value).executes(c=>{
        var server=c.source.server,player=c.source.player
        if(!fdInitialized && !fdInitialize(server))return 0
        if(String(player.level.dimension)!=='minecraft:overworld')return 0
        var result=fdStartBreakthrough(server,fdSX(player.x),fdSZ(player.z),value,true)
        player.tell('[Фронт] '+result.message)
        return result.ok?1:0
      }))
    })(strength)
  }
  breakthrough.then(C.literal('cancel').executes(c=>{
    var server=c.source.server
    if(!fdInitialized && !fdInitialize(server))return 0
    return fdCancelBreakthrough(server)?1:0
  }))
  gm.then(breakthrough)
  var nameArg=event.arguments.GREEDY_STRING
  gm.then(C.literal('enemy').then(C.argument('name',nameArg.create(event)).executes(c=>{
    var name=String(nameArg.getResult(c,'name')).replace(/[\x00-\x1F\x7F§:]/g,'').trim()
    if(name.length<3 || name.length>32) {
      c.source.player.tell('[Фронт] Название должно содержать от 3 до 32 символов.')
      return 0
    }
    c.source.server.persistentData.putString('front_enemy_name',name)
    c.source.player.tell('[Фронт] Противник: '+name)
    return 1
  })))
  var pace=C.literal('pace')
  for(var setting of [0,35,100,200,400]) {
    (function(value){
      pace.then(C.literal(String(value)).executes(c=>{
        fdSetWarPace(c.source.server,value)
        c.source.player.tell('[Фронт] Темп наступления: '+value+'%')
        return 1
      }))
    })(setting)
  }
  gm.then(pace)
  var mission=C.literal('mission').requires(s=>s.player!=null)
  mission.executes(c=>{
    var status=fdMissionStatus(c.source.server,c.source.player)
    fdChatActions(c.source.server,c.source.player,[
      ['Миномётчик','/front mission mortar'],['Снабженец','/front mission depot'],
      ['Командир','/front mission headquarters'],['Отмена','/front mission cancel']
    ])
    return status
  })
  for(var kind of ['mortar','depot','headquarters','cancel']) {
    (function(value){
      mission.then(C.literal(value).executes(c=>{
        var server=c.source.server,player=c.source.player
        if(!fdInitialized && !fdInitialize(server))return 0
        fwLoad(server)
        if(value==='cancel') {
          delete fwData.missions[fwPlayerKey(player)]
          fwSave(server)
        } else fwMission(server,player,value)
        return fdMissionStatus(server,player)
      }))
    })(kind)
  }
  // The root command accepts these nodes as siblings.
  return {setup:setup,gm:gm,mission:mission}
}

function fdSetCampaignPaused(context,paused) {
  var server=context.source.server
  if(!fdInitialized && !fdInitialize(server))return 0
  server.persistentData.putBoolean('front_gm_paused',paused)
  context.source.player.tell(paused?'[Фронт] Война на паузе.':'[Фронт] Война возобновлена.')
  return 1
}

function fdMissionStatus(server,player) {
  if(!fdInitialized && !fdInitialize(server))return 0
  fwLoad(server)
  var task=fwData.missions[fwPlayerKey(player)]
  var names={mortar:'миномётчик',depot:'снабженец',headquarters:'командир'}
  if(task && task.expires>fdGameTime(server))
    player.tell('[Фронт] Цель: '+(names[task.kind]||task.kind)+' | X '+task.x+' Z '+task.z)
  else player.tell('[Фронт] Активной спецоперации нет.')
  return 1
}

function fdMailCommand(context) {
  var server=context.source.server,player=context.source.player
  if(!fdInitialized && !fdInitialize(server))return 0
  fwLoad(server)
  var kinds={advance:'продвижение противника',liberated:'зона освобождена',
    mission_mortar:'миномётная поддержка ослаблена',mission_depot:'пополнение задержано',
    mission_headquarters:'наступление задержано',breakthrough_prepare:'подготовка прорыва',
    breakthrough_assault:'начался прорыв',breakthrough_success:'прорыв завершён',
    breakthrough_failed:'прорыв сорван'}
  if(!fwData.mail.length)player.tell('[Фронт] Почта пуста.')
  for(var entry of fwData.mail.slice(-8))
    player.tell('[Фронт] '+entry.zone+' | '+(kinds[entry.kind]||entry.kind)+' ×'+entry.count)
  player.persistentData.putLong('front_mail_read',fdGameTime(server))
  return 1
}

function fdXaeroWaypoint(server, player, name, symbol, x, y, z, color) {
  // Xaero's client recognises this shared-waypoint payload and adds its own
  // clickable [Add] control. TMP marks operational points that may become stale.
  var safeName = String(name).replace(/[:\r\n]/g, '_').replace(/ /g, '_')
  var payload = 'xaero-waypoint:' + safeName + ':' + symbol + ':' +
    Math.floor(x) + ':' + Math.floor(y) + ':' + Math.floor(z) + ':' +
    Math.floor(color) + ':false:0:Internal-overworld-waypoints'
  fdCmd(server, 'tellraw ' + String(player.username) + ' ' + JSON.stringify({text: payload}))
}

function fdFrontMapCommand(context) {
  var player = context.source.player
  if (player == null) return 0
  var server = context.source.server
  if (!fdInitialized && !fdInitialize(server)) return 0

  var candidates = []
  Object.keys(fdState).forEach(key => {
    var pair = key.split(',')
    var sx = Number(pair[0])
    var sz = Number(pair[1])
    if (!fdIsFrontier(sx, sz)) return
    var center = fdSectorCenter(sx, sz)
    var dx = center.x - player.x
    var dz = center.z - player.z
    candidates.push({
      sx: sx, sz: sz, x: center.x, z: center.z,
      distanceSq: dx * dx + dz * dz,
      supplied: fdIsSupplied(sx, sz)
    })
  })
  candidates.sort((a, b) => a.distanceSq - b.distanceSq)

  if (candidates.length === 0) {
    fdTellPlayer(server, player, 'Активная линия фронта пока не обнаружена.', 'gray')
    return 0
  }

  var amount = Math.min(5, candidates.length)
  fdTellPlayer(server, player, 'Ближайшие участки фронта: ' + amount + '. Нажми [Add] в сообщениях Xaero. Метки TMP временные.', 'gold')
  for (var i = 0; i < amount; i++) {
    var point = candidates[i]
    var distance = Math.round(Math.sqrt(point.distanceSq))
    var color = point.supplied ? 6 : 5 // gold / dark purple
    var label = point.supplied ? 'TMP_FRONT' : 'TMP_ENCIRCLED'
    fdXaeroWaypoint(server, player,
      label + '_' + point.sx + '_' + point.sz + '_' + distance + 'm',
      point.supplied ? 'F' : 'O', point.x, 90, point.z, color)
  }

  // Strategic reference points use stable colours: red enemy origin,
  // green nearest garrison, aqua nearest configured safe base.
  if (fdConfig.origins && fdConfig.origins.length > 0) {
    var origin = fdConfig.origins[0]
    fdXaeroWaypoint(server, player, 'TMP_' + fdEnemyName(server) + '_ORIGIN', 'W', origin.x, 90, origin.z, 4)
  }

  var nearestGarrison = null
  Object.keys(fdOps.garrisons).forEach(key => {
    var pair = key.split(',')
    var center = fdMajorCenter(Number(pair[0]), Number(pair[1]))
    var dx = center.x - player.x
    var dz = center.z - player.z
    var distanceSq = dx * dx + dz * dz
    if (nearestGarrison == null || distanceSq < nearestGarrison.distanceSq) {
      nearestGarrison = {x: center.x, z: center.z, distanceSq: distanceSq}
    }
  })
  if (nearestGarrison != null) {
    fdXaeroWaypoint(server, player, 'TMP_NEAREST_GARRISON', 'G', nearestGarrison.x, 90, nearestGarrison.z, 10)
  }

  var nearestBase = null
  for (var b = 0; b < fdConfig.safeZones.length; b++) {
    var rect = fdConfig.safeZones[b]
    var bx = Math.floor((Number(rect.x1) + Number(rect.x2)) / 2)
    var bz = Math.floor((Number(rect.z1) + Number(rect.z2)) / 2)
    var bdx = bx - player.x
    var bdz = bz - player.z
    var baseDistanceSq = bdx * bdx + bdz * bdz
    if (nearestBase == null || baseDistanceSq < nearestBase.distanceSq) {
      nearestBase = {x: bx, z: bz, distanceSq: baseDistanceSq}
    }
  }
  if (nearestBase != null) fdXaeroWaypoint(server, player, 'TMP_SAFE_BASE', 'B', nearestBase.x, 90, nearestBase.z, 11)
  return amount
}

NetworkEvents.dataReceived('front:hq_request', event => {
  var player = event.player
  var server = player.server
  if (!fdInitialized && !fdInitialize(server)) return
  var action = fdUiText(event.data,'action') || 'refresh'
  if (action === 'enemy_name' && fcCanEdit(player)) {
    var enemyName = fdUiText(event.data,'name').replace(/[\x00-\x1F\x7F§:]/g, '').trim()
    if (enemyName.length >= 3 && enemyName.length <= 32) server.persistentData.putString('front_enemy_name', enemyName)
  }
  if (action === 'language') {
    var selectedLanguage = fdUiText(event.data,'language')
    if (selectedLanguage === 'ru' || selectedLanguage === 'uk' || selectedLanguage === 'en') player.persistentData.putString('front_language', selectedLanguage)
  }
  if (action === 'map') fdFrontMapCommand({source: {player: player, server: server}})
  if (action === 'garrison') fdGarrisonCommand({source: {player: player, server: server}}, 'deploy')
  else if (action === 'upgrade') fdGarrisonCommand({source: {player: player, server: server}}, 'upgrade')
  else if (action === 'state_name') {
    if (fdSetStateName(player, fdUiText(event.data,'name'))) fdTellPlayer(server, player, 'Название государства изменено на «' + fdStateName(player) + '».', 'green')
    else fdTellPlayer(server, player, 'Название должно содержать от 3 до 32 символов.', 'red')
  }
  fdSendHq(server, player, action === 'open')
})

function fdPurgeCommand(context) {
  var source = context.source
  var removed = fdDiscardClaimedRobots(source.server, () => true)
  fdTrackedRobots = []
  if (source.player != null) fdTellPlayer(source.server, source.player, 'Удалено фронтовых роботов: ' + removed + '. Контроль территорий сохранён.', 'green')
  return 1
}

function fdHasWarServiceTag(entity) {
  try {
    var iterator = entity.getTags().iterator()
    while (iterator.hasNext()) {
      var tag = String(iterator.next())
      if (tag === 'fd_robot' || tag.indexOf('fd_garrison_') === 0) return true
    }
  } catch (ignored) {}
  return false
}

function fdResetWar(context) {
  var source = context.source
  var server = source.server
  if (!fdInitialized && !fdInitialize(server)) return 0
  var level = fdWorld(server)
  var units = []
  var iterator = level.getAllEntities().iterator()
  while (iterator.hasNext()) {
    var entity = iterator.next()
    if (fdHasWarServiceTag(entity)) units.push(entity)
  }
  units.forEach(entity => entity.discard())

  fdState = {}
  fdDirty = true
  for (var i = 0; i < fdConfig.origins.length; i++) {
    fdSetControl(fdSX(fdConfig.origins[i].x), fdSZ(fdConfig.origins[i].z), 100)
  }
  fdOps = fdNewOperations()
  server.persistentData.putBoolean('front_breakthrough_clock_initialized',false)
  fwLoad(server)
  fwData={mail:[],defence:{},missions:{},effects:{},cooldowns:{}}
  fwSave(server)
  fdOpsDirty = true
  fdTrackedRobots = []
  fdTrackedSem = []
  fdTrackedVehicles = []
  fdVehicleDamageState = {}
  fdSettlementCivilians = {}
  fdCombatCursor = 0
  fdEntityScanTick = fdCombatTick
  fdSharedIntel = null
  fdTerrainCache = {}
  fdCityCache = {}
  fdExpansionClock = Number(fdConfig.expansionIntervalMinutes) * 60 * 20
  fdOccupationChecks = {}
  fdRebuildSupply()
  fdSave(server)
  fdOpsSave(server)

  fdTell(server, 'Война полностью сброшена. Убрано сущностей: ' + units.length + '. Экспансия снова начинается от исходного очага.', 'yellow')
  return 1
}

function fdResetWarning(context) {
  if (context.source.player != null) {
    fdTellPlayer(context.source.server, context.source.player,
      'Полный сброс удалит роботов и ТрО, а также очистит контроль секторов. Для подтверждения: /front reset confirm', 'red')
  }
  return 1
}

function fdDebugSpawnCommand(context,kind) {
  var player=context.source.player
  if(player==null)return 0
  var server=context.source.server
  if(!fdInitialized && !fdInitialize(server)) {
    fdTellPlayer(server,player,'[DEBUG] Front Director не инициализирован. Проверь kubejs/server.log.','red')
    return 0
  }
  var debugTypes={
    infantry:fdInfantryType(),
    decimator:'wariumce:decimator',
    prototype:'wariumce:prototype_eradicator',
    eradicator:'wariumce:eradicator'
  }
  var selected=String(kind || 'infantry')
  var type=debugTypes[selected] || debugTypes.infantry
  var sx=fdSX(player.x),sz=fdSZ(player.z)

  if(String(player.level.dimension)!=='minecraft:overworld')return 0
  // Heavy probes deliberately bypass terrain and safe-zone placement checks.
  if(fdIsHeavyArmorType(type)) {
    var x=Math.floor(player.x)+5,y=Math.floor(player.y),z=Math.floor(player.z)
    var groupTag=fdNewSquadTag(server,'debug')
    if(!fdSummonRobot(server,type,x,y,z,'fd_role_assault',groupTag)) {
      fdTellPlayer(server,player,'[DEBUG] Не удалось создать '+type+'. Проверь журнал сервера.','red')
      return 0
    }
    fdTellPlayer(server,player,'[DEBUG] '+type+' создан рядом. Проверь модель и работу его вооружения в игре.','green')
    return 1
  }
  if(!fdInWarArea(player.x,player.z)) {
    fdTellPlayer(server,player,'[DEBUG] Встань внутри зоны боевых действий.','red')
    return 0
  }
  if(fdInSafeZone(player.x,player.z)) {
    fdTellPlayer(server,player,'[DEBUG] В безопасной зоне спавн запрещён. Выйди за её границу.','red')
    return 0
  }
  var diagnostic = {}
  var spawned=fdSpawnRobot(server,fdWorld(server),sx,sz,{x:Math.floor(player.x),z:Math.floor(player.z)},type,'assault',fdNewSquadTag(server,'debug'),diagnostic)
  if(spawned==null) {
    fdTellPlayer(server, player, diagnostic.foundSurface
      ? '[DEBUG] Подходящее место найдено, но не создан ' + type + '. Причина записана в kubejs/server.log.'
      : '[DEBUG] Нет подходящей открытой поверхности в загруженной зоне или сектор считается океаном.', 'red')
    return 0
  }
  fdTellPlayer(server,player,'[DEBUG] Front Director создал '+type+' в зоне '+fdKey(sx,sz)+' около '+spawned.x+' '+spawned.z+'.','green')
  return 1
}

function fdDiscardClaimedRobots(server, contains) {
  var removed = 0
  var iterator = fdSelect(server, '@e[tag=fd_robot]').iterator()
  while (iterator.hasNext()) {
    var entity = iterator.next()
    if (String(entity.level.dimension) !== 'minecraft:overworld' || !contains(fdSX(entity.x), fdSZ(entity.z))) continue
    try { entity.discard(); removed++ } catch (ignored) {}
  }
  return removed
}

function fdClaimRadiusCommand(context,side,radius) {
  var player=context.source.player
  if(player==null)return 0
  var server=context.source.server
  if(!fdInitialized && !fdInitialize(server))return 0
  if(!fcCanEdit(player)) {
    fdTellPlayer(server,player,'Сначала включи режим ГМа в штабе.','red')
    return 0
  }
  if(String(player.level.dimension)!=='minecraft:overworld') {
    fdTellPlayer(server,player,'Массовый захват работает только в обычном мире.','red')
    return 0
  }
  if(radius<1 || radius>32) {
    fdTellPlayer(server,player,'Радиус должен быть от 1 до 32 зон.','red')
    return 0
  }
  var centerX=fdSX(player.x),centerZ=fdSZ(player.z),target=side==='enemy'?100:0
  var changed=0,affected={}
  for(var dx=-radius;dx<=radius;dx++)for(var dz=-radius;dz<=radius;dz++) {
    if(dx*dx+dz*dz>radius*radius)continue
    var sx=centerX+dx,sz=centerZ+dz
    if(!fdAllowedSector(sx,sz))continue
    var key=fdKey(sx,sz),before=fdControl(sx,sz)
    fdSetControl(sx,sz,target)
    affected[key]=true
    if(before!==target)changed++
  }
  // Liberating an area removes only loaded Front Director robots inside it.
  // discard() avoids drops, death animations and a burst of kill events.
  var removed = side === 'player' ? fdDiscardClaimedRobots(server, (sx, sz) => affected[fdKey(sx, sz)]) : 0
  fdRebuildSupply()
  fdSave(server)
  fdTellPlayer(server,player,(side==='enemy'?'Противнику передано ':'Игрокам освобождено ')+changed+
    ' зон в радиусе '+radius+(removed>0?' | удалено роботов: '+removed:'')+'.','green')
  return changed>0?1:0
}

ServerEvents.commandRegistry(event => {
  var Commands = event.commands
  var integer=event.arguments.INTEGER
  var nameArg=event.arguments.GREEDY_STRING
  var campaign=fdCampaignCommands(Commands,event)
  event.register(
    Commands.literal('front')
      .executes(context => fdStatusCommand(context))
      .then(Commands.literal('status').executes(context => fdStatusCommand(context)))
      .then(Commands.literal('hq').executes(fdHqCommand))
      .then(Commands.literal('map').executes(context => fdFrontMapCommand(context)))
      .then(Commands.literal('state').requires(s=>s.player!=null)
        .then(Commands.argument('name',nameArg.create(event)).executes(c=>{
          if(!fdSetStateName(c.source.player,nameArg.getResult(c,'name'))) {
            c.source.player.tell('[Фронт] Название должно содержать от 3 до 32 символов.')
            return 0
          }
          c.source.player.tell('[Фронт] Название государства сохранено.')
          return 1
        })))
      .then(Commands.literal('claim')
        .then(Commands.literal('enemy')
          .then(Commands.argument('radius',integer.create(event))
            .executes(context => fdClaimRadiusCommand(context,'enemy',integer.getResult(context,'radius')))))
        .then(Commands.literal('player')
          .then(Commands.argument('radius',integer.create(event))
            .executes(context => fdClaimRadiusCommand(context,'player',integer.getResult(context,'radius'))))))
      .then(campaign.setup)
      .then(campaign.gm)
      .then(campaign.mission)
      .then(Commands.literal('mail').requires(s=>s.player!=null).executes(fdMailCommand))
      .then(Commands.literal('debug')
        .requires(source => source.hasPermission(2))
        .then(Commands.literal('spawn')
          .executes(context => fdDebugSpawnCommand(context,'infantry'))
          .then(Commands.literal('decimator').executes(context => fdDebugSpawnCommand(context,'decimator')))
          .then(Commands.literal('prototype').executes(context => fdDebugSpawnCommand(context,'prototype')))
          .then(Commands.literal('eradicator').executes(context => fdDebugSpawnCommand(context,'eradicator')))))
      .then(Commands.literal('garrison')
        .executes(context => fdGarrisonCommand(context, 'deploy'))
        .then(Commands.literal('upgrade').executes(context => fdGarrisonCommand(context, 'upgrade')))
        .then(Commands.literal('status').executes(context => fdGarrisonCommand(context, 'status'))))
      .then(Commands.literal('purge')
        .requires(source => source.hasPermission(2))
        .executes(context => fdPurgeCommand(context)))
      .then(Commands.literal('reset')
        .requires(source => source.hasPermission(2))
        .executes(context => fdResetWarning(context))
        .then(Commands.literal('confirm').executes(context => fdResetWar(context))))
  )
})

function fdUpdateLocalFront(server, occupationOnly) {
  var level = fdWorld(server)
  var active = fdActiveSectors(server, level)
  if (!occupationOnly) {
    Object.keys(fdOccupationChecks).forEach(key => {
      if (fdTick - fdOccupationChecks[key] >= FD_CHECK_TICKS) delete fdOccupationChecks[key]
    })
  }
  var parentCounts={}
  var parentHeavyCounts={}
  var parentCiwsCounts={}

  Object.keys(active).forEach(key => {
    var activeSector = active[key]
    var control = fdControl(activeSector.sx, activeSector.sz)
    if (control >= 100) {
      // Check newly approached occupied zones without waiting for the global cycle.
      // Continuous presence and quick re-entry share the same per-zone cooldown.
      var lastCheck = fdOccupationChecks[key]
      if (lastCheck != null && fdTick - lastCheck < FD_CHECK_TICKS) return
      fdOccupationChecks[key] = fdTick
    } else if (occupationOnly) return
    var parentKey=fdMajorKey(activeSector.sx,activeSector.sz)
    var parentPair=parentKey.split(','),majorSize=Number(fdConfig.sectorSize)
    if(parentCounts[parentKey]==null) {
      var parentBox=`x=${Number(parentPair[0])*majorSize},y=-64,z=${Number(parentPair[1])*majorSize},dx=${majorSize-1},dy=384,dz=${majorSize-1}`
      parentCounts[parentKey]=fdCount(server,`@e[tag=fd_robot,${parentBox}]`)
      parentHeavyCounts[parentKey]=fdCountEntityTypes(server,fdHeavyArmorEntities(),parentBox)
      parentCiwsCounts[parentKey]=fdCount(server,`@e[type=${String(fdConfig.ciwsEntity || 'wariumce:ciws')},tag=fd_robot,${parentBox}]`)
    }
    var frontSector = fdIsFrontier(activeSector.sx, activeSector.sz)
    if (!frontSector && control < Number(fdConfig.spawnControlMinimum)) return

    var robots = fdCount(server, fdRobotSelector(activeSector.sx, activeSector.sz))
    var defenders = fdDefenderCount(server, activeSector.sx, activeSector.sz)
    var sweepUnits=fdCount(server,`@e[tag=fd_robot,tag=fd_role_sweep,${fdSectorBox(activeSector.sx,activeSector.sz)}]`)

    if (defenders > 0 && robots === 0 && control > 0) {
      var recovery = Number(fdConfig.defenderRecoveryPerCheck) * Math.min(defenders, Number(fdConfig.resistanceCap))
      fdSetControl(activeSector.sx, activeSector.sz, control - recovery)
    } else if (defenders === 0 && control > 0 && fdNeighborHasControl(activeSector.sx, activeSector.sz, fdAssaultHandoffControl())) {
      var occupationGain=Number(fdConfig.unopposedGainPerCheck)
      if(control>fdAssaultHandoffControl() && control<100 && sweepUnits>0)
        occupationGain+=Math.min(sweepUnits,fdOptionNumber('sweepSquadMinimumSize',3))*fdOptionNumber('sweepControlGainPerCheck',0.5)
      fdSetControl(activeSector.sx, activeSector.sz, control + occupationGain)
    }

    var updated = fdControl(activeSector.sx, activeSector.sz)
    if (updated >= 100) fdOccupationChecks[key] = fdTick
    if (updated < Number(fdConfig.spawnControlMinimum)) return

    if(defenders>0)fdRaiseResistance(server,activeSector.sx,activeSector.sz,1)
    else fdDecayResistance(server,activeSector.sx,activeSector.sz)

    var strength = fdStrength(activeSector.sx, activeSector.sz)
    var citySector = fdIsCitySector(level, activeSector.sx, activeSector.sz)
    var settlementSector = citySector || fdIsSettlementSector(level, activeSector.sx, activeSector.sz)
    var breakthrough=fdBreakthroughForSector(activeSector.sx,activeSector.sz)
    var breakthroughSettings=breakthrough?fdBreakthroughSettings(breakthrough.strength):null
    var waveRole=breakthrough?'assault':fdWaveRole(frontSector,updated,0)
    var mortarSuppressed = fwMissionEffect(server, fdKey(activeSector.sx,activeSector.sz), 'mortar')
    var requiredMortars = frontSector && updated<100 && settlementSector && !mortarSuppressed ? Math.floor(fdOptionNumber('siegeMortarMinimum',1)) : 0
    var mortarCount = requiredMortars > 0 ? fdCount(server,`@e[type=wariumce:mortarer,tag=fd_robot,x=${Number(parentPair[0])*majorSize},y=-64,z=${Number(parentPair[1])*majorSize},dx=${majorSize-1},dy=384,dz=${majorSize-1}]`) : 0
    var missingSiegeMortars = Math.max(0,requiredMortars-mortarCount)
    if(missingSiegeMortars>0)waveRole='assault'
    var roleCount=0,roleMinimum=0
    if(waveRole==='sweep') {
      roleCount=sweepUnits;roleMinimum=Math.floor(fdOptionNumber('sweepSquadMinimumSize',3))
    } else if(waveRole==='gendarmerie') {
      roleCount=fdCount(server,`@e[tag=fd_robot,tag=fd_role_gendarmerie,${fdSectorBox(activeSector.sx,activeSector.sz)}]`)+sweepUnits
      roleMinimum=Math.floor(fdOptionNumber('gendarmerieSquadMinimumSize',2))
    }
    var missingOccupation=Math.max(0,roleMinimum-roleCount)
    var cityMultiplier = citySector ? fdOptionNumber('cityRobotMultiplier', 1.8) : 1.0
    var resistanceBonus = Math.min(Number(fdConfig.resistanceCap), defenders) * Number(fdConfig.extraRobotsPerDefender)
    var resistanceAlert=fdResistanceAlert(activeSector.sx,activeSector.sz)
    var alertReserve=frontSector?resistanceAlert*fdOptionNumber('frontlineReservePerAlert',2):0
    var vehicleThreat=fdVehicleThreat(server,activeSector.sx,activeSector.sz)
    var zoneBox=fdSectorBox(activeSector.sx,activeSector.sz)
    var zoneHeavy=vehicleThreat?fdCountEntityTypes(server,fdHeavyArmorEntities(),zoneBox):0
    var zoneCiws=vehicleThreat?fdCount(server,`@e[type=${String(fdConfig.ciwsEntity || 'wariumce:ciws')},tag=fd_robot,${zoneBox}]`):0
    var missingVehicleHeavy=vehicleThreat && Number(vehicleThreat.armor)>0 && !vehicleThreat.heavyResponded &&
      zoneHeavy<fdOptionNumber('vehicleResponseHeavyPerZone',1) && parentHeavyCounts[parentKey]<fdOptionNumber('vehicleResponseHeavyPerMajorSector',3)
    var missingVehicleCiws=vehicleThreat && Number(vehicleThreat.air)>0 && !vehicleThreat.ciwsResponded &&
      zoneCiws<fdOptionNumber('vehicleResponseCiwsPerZone',1) && parentCiwsCounts[parentKey]<fdOptionNumber('vehicleResponseCiwsPerMajorSector',2)
    var missingReactionHeavy=fdConfig.reactionHeavyAtMaximumAlert!==false && frontSector &&
      resistanceAlert>=fdOptionNumber('reactionCounterattackAlert',4) && zoneHeavy<1 &&
      parentHeavyCounts[parentKey]<fdOptionNumber('vehicleResponseHeavyPerMajorSector',3)
    var missingAdaptiveSupport=(missingVehicleHeavy?1:0)+(missingVehicleCiws?1:0)+(missingReactionHeavy && !missingVehicleHeavy?1:0)
    var frontBaseCap = fdOptionNumber('frontRobotCapPerSector', fdConfig.baseRobotCapPerSector)
    var rearBaseCap = fdOptionNumber('rearGarrisonCapPerSector', 8)
    var selectedBaseCap = waveRole==='gendarmerie' ? rearBaseCap : frontBaseCap
    var absoluteCap=Number(fdConfig.absoluteRobotCapPerSector)
    if(breakthroughSettings) {
      var phaseCapMultiplier=breakthrough.phase==='assault'?breakthroughSettings.capMultiplier:1+(breakthroughSettings.capMultiplier-1)*0.5
      selectedBaseCap*=phaseCapMultiplier
      absoluteCap+=breakthroughSettings.absoluteBonus
    }
    var frontlineDeficit=frontSector?Math.max(0,
      fdOptionNumber('frontlineMinimumRobots',5)+alertReserve-robots):0
    var cap = Math.min(absoluteCap+missingSiegeMortars+missingOccupation+frontlineDeficit+missingAdaptiveSupport,
      Math.round(selectedBaseCap * strength * cityMultiplier + (frontSector ? resistanceBonus : 0)))
    if(frontSector)cap=Math.max(cap,Math.min(absoluteCap,
      fdOptionNumber('frontlineMinimumRobots',5)+alertReserve))
    if(missingSiegeMortars>0)cap=Math.max(cap,Math.min(robots+missingSiegeMortars,absoluteCap+missingSiegeMortars))
    if(missingOccupation>0)cap=Math.max(cap,Math.min(robots+missingOccupation,absoluteCap+missingOccupation))
    if(missingAdaptiveSupport>0)cap=Math.max(cap,robots+missingAdaptiveSupport)

    if (robots >= cap) return
    var selectedBatch = waveRole!=='gendarmerie' ? fdOptionNumber('frontSpawnBatch', fdConfig.spawnBatch) :
      Math.max(fdOptionNumber('gendarmerieSquadMinimumSize',2),fdOptionNumber('rearSpawnBatch',2))
    if(breakthroughSettings)selectedBatch+=breakthrough.phase==='assault'?breakthroughSettings.extraBatch:Math.max(1,Math.floor(breakthroughSettings.extraBatch/2))
    var wave = Math.min(selectedBatch, cap - robots,
      Math.max(0,absoluteCap+missingSiegeMortars+missingOccupation+frontlineDeficit+missingAdaptiveSupport-parentCounts[parentKey]))
    if(wave<=0) return
    var squadTag=fdNewSquadTag(server,waveRole)
    var squadAnchor = null
    var rarePresent = fdCount(server, `@e[tag=fd_rare_support,${fdSectorBox(activeSector.sx, activeSector.sz)}]`) > 0
    var breakthroughHeavyMissing=breakthrough && breakthrough.phase==='assault' && breakthroughSettings.guaranteedHeavy && parentHeavyCounts[parentKey]<1
    for (var i = 0; i < wave; i++) {
      var forcedType = fdRoleInfantryType(waveRole)
      var rareSupport = false
      var heavyArmor = false
      var ciwsSupport = false
      var adaptiveHeavy = false
      var adaptiveCiws = false
      var guaranteedMortar=missingSiegeMortars>0
      if (guaranteedMortar) {
        forcedType = 'wariumce:mortarer'
      } else if(missingVehicleHeavy || missingReactionHeavy) {
        forcedType=fdRandomFrom(fdHeavyArmorEntities(),'wariumce:decimator')
        heavyArmor=true
        adaptiveHeavy=true
      } else if(missingVehicleCiws) {
        forcedType=String(fdConfig.ciwsEntity || 'wariumce:ciws')
        ciwsSupport=true
        adaptiveCiws=true
      } else if(breakthroughHeavyMissing && i===0) {
        forcedType=fdRandomFrom(fdHeavyArmorEntities(),'wariumce:decimator')
        heavyArmor=true
      } else if (waveRole==='assault' && i === 0 && wave >= fdOptionNumber('squadLeaderMinimumSize', 3) &&
          Math.random() < fdOptionNumber('squadLeaderChance', 0.35)) {
        var leaders = fdConfig.squadLeaderEntities || ['wariumce:commander', 'wariumce:scout']
        forcedType = String(leaders[Math.floor(Math.random() * leaders.length)])
      } else if (waveRole==='assault' && !rarePresent && Math.random() < fdOptionNumber('rareSupportChancePerUnit', 0.02)) {
        forcedType = fdRandomFrom(fdConfig.rareSupportEntities, 'wariumce:hunter')
        rareSupport = true
        rarePresent = true
      } else if (waveRole==='assault' && frontSector && updated>=fdOptionNumber('heavyArmorMinimumControl',55) &&
          parentHeavyCounts[parentKey]<fdOptionNumber('heavyArmorMaxPerMajorSector',1) &&
          Math.random()<fdOptionNumber('heavyArmorChancePerUnit',0.03)) {
        forcedType=fdRandomFrom(fdHeavyArmorEntities(),'wariumce:decimator')
        heavyArmor=true
      } else if (waveRole!=='sweep' && updated>=fdOptionNumber('ciwsMinimumControl',60) &&
          parentCiwsCounts[parentKey]<fdOptionNumber('ciwsMaxPerMajorSector',1) &&
          Math.random()<fdOptionNumber('ciwsChancePerUnit',0.02)) {
        forcedType=String(fdConfig.ciwsEntity || 'wariumce:ciws')
        ciwsSupport=true
      } else if (waveRole==='assault' && Math.random() < fdOptionNumber('mortarChancePerUnit', 0.025)) {
        forcedType = 'wariumce:mortarer'
      } else if (waveRole==='assault' && Math.random() < fdOptionNumber('supportChancePerUnit', 0.18)) {
        forcedType = fdSupportType()
      }
      var spawnedAt = fdSpawnRobot(server, level, activeSector.sx, activeSector.sz,heavyArmor?null:squadAnchor,forcedType,waveRole,squadTag)
      if(spawnedAt) {
        parentCounts[parentKey]++
        if(guaranteedMortar)missingSiegeMortars--
        if(heavyArmor){parentHeavyCounts[parentKey]++;breakthroughHeavyMissing=false}
        if(ciwsSupport)parentCiwsCounts[parentKey]++
        if(adaptiveHeavy){missingVehicleHeavy=false;missingReactionHeavy=false}
        if(adaptiveCiws)missingVehicleCiws=false
        if(vehicleThreat && adaptiveHeavy){vehicleThreat.heavyResponded=true;fdOpsDirty=true}
        if(vehicleThreat && adaptiveCiws){vehicleThreat.ciwsResponded=true;fdOpsDirty=true}
      }
      if (rareSupport && spawnedAt) {
        fdCmd(server, `tag @e[type=${forcedType},tag=fd_robot,sort=nearest,limit=1,x=${spawnedAt.x},z=${spawnedAt.z},distance=..24] add fd_rare_support`)
      }
      if (!squadAnchor && spawnedAt) squadAnchor = spawnedAt
    }
  })
  fdSave(server)
  fdOpsSave(server)
}

function fdInitialize(server) {
  if (fdInitialized) return true
  try {
    fdLoadConfig(server)
    if (!fdConfig.enabled) return false
    fdCmd(server, 'scoreboard objectives add front_sectors dummy')
    fdCmd(server, 'scoreboard objectives add front_garrison dummy')
    fdCmd(server, 'scoreboard objectives add front_supplies dummy')
    fdLoadState(server)
    fdOpsLoad(server)
    if(!server.persistentData.getBoolean('front_ce_initialized')) {
      server.persistentData.putBoolean('front_gm_paused',fdConfig.startPaused!==false)
      server.persistentData.putBoolean('front_ce_initialized',true)
    }
    fdRebuildSupply()
    fdExpansionClock = Number(fdConfig.expansionIntervalMinutes) * 60 * 20
    fdInitialized = true
    fdTell(server, `Фронт загружен: сектор ТрО ${fdConfig.sectorSize}, зона боя ${fdZoneSize()} блоков.`, 'yellow')
    console.info('[Front Director v3.2] initialized successfully')
    return true
  } catch (error) {
    console.error('[Front Director v3.2] initialization failed: ' + error)
    fdConfig = null
    fdInitialized = false
    return false
  }
}

ServerEvents.loaded(event => {
  fdInitialize(event.server)
})

ServerEvents.tick(event => {
  // Also initializes after /reload, because ServerEvents.loaded is not fired by /reload.
  if (!fdInitialized && !fdInitialize(event.server)) return
  if (!fdConfig || !fdConfig.enabled) return
  fdTick++
  if(event.server.persistentData.getBoolean('front_gm_paused'))return
  fdCombatTick++
  if (fdCombatTick % Math.max(20,Math.floor(fdOptionNumber('aiCommandIntervalTicks',60))) === 0) fdCombatNetwork(event.server)
  if (fdTick % FD_CHECK_TICKS !== 0) {
    if (fdTick % FD_OCCUPATION_ENTRY_TICKS === 0) fdUpdateLocalFront(event.server, true)
    return
  }

  var server = event.server
  fdCleanupTacticalMemory(server)
  fdBreakthroughTick(server)
  fdRearAirRaidTick(server)
  // 0% freezes strategic borders without freezing battles. Other presets
  // consume the expansion clock proportionally and persist with the world.
  fdExpansionClock -= FD_CHECK_TICKS * fdWarPace(event.server) / 100
  if (fdExpansionClock <= 0) {
    fdBreakthroughMaybeAuto(server)
    fdStrategicExpansion(server)
    fdExpansionClock = Number(fdConfig.expansionIntervalMinutes) * 60 * 20
  }
  fdUpdateLocalFront(server)
})

EntityEvents.death(event => {
  if(fdInitialized) fwEntityDeath(event)
  if (!fdConfig || !fdConfig.enabled || !event.entity.getTags().contains('fd_robot')) return
  if(String(event.entity.level.dimension)!=='minecraft:overworld')return
  // Civilian resistance is local atmosphere only. Even when a desperate
  // villager finishes a robot, it must not move the strategic front.
  var damageActor=null
  try{damageActor=event.source.getEntity()}catch(ignored){try{damageActor=event.source.actual}catch(ignoredToo){}}
  if(damageActor && fdIsCivilianEntity(damageActor))return
  var entity = event.entity
  var sx = fdSX(entity.x)
  var sz = fdSZ(entity.z)
  if (!fdAllowedSector(sx, sz)) return
  fdBreakthroughRecordLoss(event.server,entity)
  if(damageActor && fdIsDefenderEntity(damageActor)) {
    fdRaiseResistance(event.server,sx,sz,1)
    fdMobilizeReaction(event.server,sx,sz)
  }

  var player = damageActor && damageActor.isPlayer() ? damageActor : null
  var loss = Number(fdConfig.controlLossPerRobotKill)
  if (player != null) loss *= Number(fdConfig.playerKillMultiplier)
  var oldControl = fdControl(sx, sz)
  fdSetControl(sx, sz, oldControl - loss)

  // Player liberation is intentionally asymmetric: Warium capturing a sector
  // never deletes players, allied soldiers or civilians.
  if (player != null && oldControl > 0 && fdControl(sx, sz) === 0) {
    fdLiberateSector(event.server, sx, sz, player)
    fdSave(event.server)
    fdOpsSave(event.server)
  }
})

EntityEvents.spawned(event => {
  if (!fdConfig || !fdConfig.enabled) return
  var entity = event.entity
  if(String(entity.level.dimension)!=='minecraft:overworld')return
  var id = fdEntityId(entity)
  if(fdIsTrackedSbwVehicle(entity))fdTrackedVehicles.push(entity)
  if (id.indexOf('simpleenemymod:') === 0) {
    fdTrackedSem.push(entity)
    return
  }
  if(entity.getTags().contains('fd_robot'))fdTrackedRobots.push(entity)
})
// Front v9 services. No chunk loading, no allied entity respawning.
var fwData=null, fwScan={}, fwStoreKey=''
var FW_Effect=Java.loadClass('net.minecraft.world.effect.MobEffectInstance')
var FW_Effects=Java.loadClass('net.minecraft.world.effect.MobEffects')
function fwRiverSlow(robot,level) {
  if(fdIsAircraftType(fdEntityId(robot)))return
  try {
    if(robot.isInWater() && fdBiomeIdAtLoaded(level,Math.floor(robot.x),Math.floor(robot.z)).indexOf('river')>=0)
      robot.addEffect(new FW_Effect(FW_Effects.MOVEMENT_SLOWDOWN,FD_AI_INTERVAL+40,2,false,false))
  } catch(ignored){}
}
function fwLoad(server) {
  var storage='front_services_v9_'+fdZoneSize()
  if(fwData && fwStoreKey===storage) return
  fwStoreKey=storage
  try { fwData=JSON.parse(fdReadPersistentChunks(server.persistentData,storage) || '{}') } catch(ignored) { fwData={} }
  if(!fwData.mail)fwData.mail=[]
  if(!fwData.defence)fwData.defence={}
  if(!fwData.missions)fwData.missions={}
  if(!fwData.effects)fwData.effects={}
  if(!fwData.cooldowns)fwData.cooldowns={}
}
function fwSave(server) { fdWritePersistentChunks(server.persistentData,fwStoreKey,JSON.stringify(fwData)) }
function fwMail(server,zone,kind) {
  fwLoad(server)
  var now=fdGameTime(server)
  for(var i=fwData.mail.length-1;i>=0;i--) {
    var m=fwData.mail[i]
    if(m.zone===zone && m.kind===kind && now-m.tick<1200) {m.count++;fwSave(server);return}
  }
  fwData.mail.push({id:String(now)+'_'+fwData.mail.length,zone:zone,kind:kind,tick:now,count:1})
  while(fwData.mail.length>100)fwData.mail.shift()
  fwSave(server)
}
function fwScanBegin() { fwScan={} }
function fwScanEntity(entity) {
  var id=fdEntityId(entity), soldier=false, vehicle=false
  for(var i=0;i<fdConfig.alliedEntities.length;i++)if(id===String(fdConfig.alliedEntities[i]))soldier=true
  // SBW vehicles are NOT assumed friendly. Owner/crew must be identified manually by a tag.
  try {vehicle=id.indexOf('superbwarfare:')===0 && entity.getTags().contains('front_friendly_vehicle')}catch(ignored){}
  if(!soldier && !vehicle)return
  var zone=fdKey(fdSX(entity.x),fdSZ(entity.z))
  if(!fwScan[zone])fwScan[zone]={soldiers:0,vehicles:0}
  if(soldier)fwScan[zone].soldiers++
  if(vehicle)fwScan[zone].vehicles++
}
function fwScanEnd(server) {
  fwLoad(server)
  var active=fdActiveSectors(server,fdWorld(server)), now=fdGameTime(server)
  Object.keys(active).forEach(key=>{
    var p=active[key],size=fdZoneSize(), level=fdWorld(server)
    // Do not replace a remembered garrison with a partial loaded-entity census.
    var complete=true
    for(var cx=Math.floor(p.sx*size/16);cx<=Math.floor(((p.sx+1)*size-1)/16);cx++)
      for(var cz=Math.floor(p.sz*size/16);cz<=Math.floor(((p.sz+1)*size-1)/16);cz++)
        if(!level.getChunkSource().hasChunk(cx,cz))complete=false
    if(!complete)return
    var result=fwScan[key] || {soldiers:0,vehicles:0}
    result.tick=now
    result.strength=result.soldiers+result.vehicles*4
    result.sufficient=result.strength>=fdOptionNumber('rememberedDefenceMinimum',5)
    fwData.defence[key]=result
  })
  // Keep persistent census bounded. It is information, never an extra army.
  var keys=Object.keys(fwData.defence)
  if(keys.length>4096) {
    keys.sort((a,b)=>fwData.defence[a].tick-fwData.defence[b].tick)
    for(var i=0;i<keys.length-4096;i++)delete fwData.defence[keys[i]]
  }
  fwSave(server)
}
function fwMissionEffect(server,zone,kind) {
  fwLoad(server)
  return Number(fwData.effects[zone+':'+kind] || 0)>fdGameTime(server)
}
function fwCleanText(value,max) {return String(value || '').replace(/[\x00-\x1F\x7F§]/g,'').trim().slice(0,max)}
function fwPlayerKey(player) {return String(player.uuid)}
function fwMission(server,player,kind) {
  fwLoad(server)
  var owner=fwPlayerKey(player),now=fdGameTime(server)
  var current=fwData.missions[owner]
  if(current && current.expires>now)return
  if(Number(fwData.cooldowns[owner] || 0)>now)return
  var targetType={mortar:'wariumce:mortarer',depot:'wariumce:worker',headquarters:'wariumce:commander'}[kind]
  if(!targetType)return
  var best=null,distance=512*512
  for(var i=0;i<fdTrackedRobots.length;i++) {
    var e=fdTrackedRobots[i]
    if(!e || !e.isAlive() || fdEntityId(e)!==targetType || !fdInWarArea(e.x,e.z) || fdInSafeZone(e.x,e.z))continue
    var d=fdDistanceSq(e,player)
    if(d<distance){best=e;distance=d}
  }
  if(!best) {fdTellPlayer(server,player,'Нет подходящей цели в загруженной зоне БД рядом с тобой. Новые юниты для задания не создаются.','yellow');return}
  var zone=fdKey(fdSX(best.x),fdSZ(best.z))
  fwData.missions[owner]={kind:kind,target:String(best.uuid),zone:zone,x:Math.floor(best.x),z:Math.floor(best.z),expires:now+36000}
  fwSave(server)
}
function fwEntityDeath(event) {
  fwLoad(event.server)
  var uuid=String(event.entity.uuid),now=fdGameTime(event.server)
  var changed=false
  Object.keys(fwData.missions).forEach(owner=>{
    var task=fwData.missions[owner]
    if(task.target!==uuid)return
    changed=true
    var killer=event.source && event.source.getEntity()
    if(task.expires>now && killer && killer.isPlayer() && fwPlayerKey(killer)===owner &&
       fdInWarArea(event.entity.x,event.entity.z) && !fdInSafeZone(event.entity.x,event.entity.z)) {
      fwData.effects[task.zone+':'+task.kind]=now+12000
      fwMail(event.server,task.zone,'mission_'+task.kind)
      fwData.cooldowns[owner]=now+12000
    }
    delete fwData.missions[owner]
  })
  if(changed)fwSave(event.server)
}
function fwSend(server,player,tab) {
  fwLoad(server)
  var owner=fwPlayerKey(player), now=fdGameTime(server),task=fwData.missions[owner]
  if(task && task.expires<=now){delete fwData.missions[owner];fwSave(server);task=null}
  var zone=fdKey(fdSX(player.x),fdSZ(player.z)), defence=fwData.defence[zone]
  var read=Number(player.persistentData.getLong('front_mail_read'))
  var data={tab:tab || 'mail',language:String(player.persistentData.getString('front_language') || 'ru'),
    role:String(player.persistentData.getString('front_rp_role')),callsign:String(player.persistentData.getString('front_rp_callsign')),
    flag:String(player.persistentData.getString('front_rp_flag')),state:fdStateName(player),
    mail:fwData.mail.slice(-8).reverse(),read:read,now:now,mission:task || {},
    defence:defence || {},zone:zone}
  player.sendData('front:services_data',data)
  if(Platform.isLoaded('kubeui')) player.sendData('front:services_data_v2',{payload:JSON.stringify(data)})
}
NetworkEvents.dataReceived('front:services_request',event=>{
  var player=event.player, server=player.server
  if(!fdInitialized && !fdInitialize(server))return
  var action=fdUiText(event.data,'action')||'mail',tab=fdUiText(event.data,'tab')||action
  if(action==='profile_save') {
    player.persistentData.putString('front_rp_role',fwCleanText(fdUiText(event.data,'role'),32))
    player.persistentData.putString('front_rp_callsign',fwCleanText(fdUiText(event.data,'callsign'),32))
    player.persistentData.putString('front_rp_flag',fwCleanText(fdUiText(event.data,'flag'),12))
    tab='profile'
  }
  if(action==='read') {player.persistentData.putLong('front_mail_read',fdGameTime(server));tab='mail'}
  if(action==='mission') {fwMission(server,player,fdUiText(event.data,'kind'));tab='missions'}
  if(action==='cancel') {fwLoad(server);delete fwData.missions[fwPlayerKey(player)];fwSave(server);tab='missions'}
  fwSend(server,player,tab)
})
// Operator-only tools. Cosmetic ranks never grant access.
NetworkEvents.dataReceived('front:admin_request',event=>{
  var player=event.player,server=player.server
  if(!fcCanEdit(player))return
  if(!fdInitialized && !fdInitialize(server))return
  var now=fdGameTime(server)
  var action=fdUiText(event.data,'action')
  if(typeof fuiAllow==='function' && !fuiAllow(player,'legacy_'+action))return
  if(action==='pause_toggle')server.persistentData.putBoolean('front_gm_paused',!server.persistentData.getBoolean('front_gm_paused'))
  else if(action==='control_plus' || action==='control_minus'){
    var sx=fdSX(player.x),sz=fdSZ(player.z)
    if(String(player.level.dimension)==='minecraft:overworld' && fdAllowedSector(sx,sz)){
      fdSetControl(sx,sz,fdControl(sx,sz)+(action==='control_plus'?25:-25));fdRebuildSupply();fdSave(server)
    }
  }
  else if(action==='supplies')fdCmd(server,'give '+String(player.username)+' kubejs:military_supply_crate 4')
  else if(action==='heal')player.setHealth(player.getMaxHealth())
  else if(action==='purge')fdPurgeCommand({source:{server:server,player:player}})
  else if(action==='reset_arm')player.persistentData.putLong('front_reset_until',now+200)
  else if(action==='reset' && Number(player.persistentData.getLong('front_reset_until'))>now){
    player.persistentData.putLong('front_reset_until',0)
    fdResetWar({source:{server:server,player:player}})
  }
  fdSendHq(server,player,false)
})
