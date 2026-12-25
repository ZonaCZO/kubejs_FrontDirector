// priority: -1000
// 86 State — validate and assemble all modules before registering events.
;(function() {
  var required = ["00_core","01_config","02_storage","03_log","04_permissions","05_scheduler","06_integrations","07_fd_bridge","08_diagnostics","10_government","11_citizenship","12_administration","13_settlements","20_population","21_infrastructure","22_supplies","23_mobilization","24_occupation","25_civilians_bridge","30_economy","31_budget","32_enterprises","33_warehouses","34_orders","35_inventory","36_economy_commands","40_politics","41_parties","42_elections","43_laws","44_crises","45_propaganda","46_politics_commands","50_factions","51_diplomacy","60_events","70_hq"]
  var S86 = {}
  try {
    if (state86RegistryError) throw Error(state86RegistryError)
    required.forEach(function(id) {
      if (typeof state86Factories[id] !== 'function') throw Error('missing module: '+id)
    })
    required.forEach(function(id) { state86Factories[id](S86) })
  S86.initialize = function(server) {
      if (S86.status !== 'pending') return
      try {
        var general = S86.read('general', true)
        if (!S86.bool(general.enabled, 'general.enabled')) {
          S86.status = 'disabled'
        } else {
          S86.config = S86.loadConfig(general)
          S86.storage = S86.loadStorage(server)
          S86.setupScheduler()
          S86.setupIntegrations()
          S86.setupPopulation()
          S86.setupEconomy()
          S86.setupPolitics()
          S86.setupFactions()
          S86.setupEvents()
          S86.status = 'ready'
          S86.rebuildHomes()
        }
        S86.operational('info','core.initialize','system',S86.version+' '+S86.status)
      } catch (error) {
        S86.config = null
        S86.failure = String(error)
        S86.status = 'failed'
        S86.operational('error','core.initialize','system',S86.failure)
      }
    }
    state86Runtime = S86
  } catch(e) {
    console.error('[86 State] assembly failed: '+e)
    return
  }
  if(typeof PlayerEvents!=='undefined'&&typeof PlayerEvents.loggedIn==='function')PlayerEvents.loggedIn(function(event){try{S86.registerCitizen(event.player)}catch(e){S86.operational('error','citizen.join','system',e)}})

  if(typeof EntityEvents!=='undefined'&&typeof EntityEvents.death==='function')EntityEvents.death(function(event){try{S86.residentDeath(event.entity)}catch(e){S86.operational('error','population.death','system',e)}})

  ServerEvents.loaded(event => S86.initialize(event.server))

  ServerEvents.tick(event => { if (S86.status === 'pending') S86.initialize(event.server); S86.schedulerTick(event.server) })

  if (typeof ServerEvents.unloaded === 'function') ServerEvents.unloaded(event => {
      try {S86.flushDirty('shutdown')} catch(e) {S86.operational('error','storage.shutdown','system',e)}
    })

  try { S86.registerHqNetwork() } catch(e) { console.error('[86 State HQ] Listener registration failed: '+e) }
  ServerEvents.commandRegistry(event => {
      var Commands = event.commands
      var commandRoot=Commands.literal('state')
        .requires(source => S86.isOperator(source) || !!S86.sourceUUID(source))
         .then(Commands.literal('diagnostics').executes(S86.guarded('diagnostics.read',S86.showDiagnostics)))
        .then(Commands.literal('validate').executes(S86.guarded('diagnostics.read',S86.validateSnapshots)))
        .then(Commands.literal('bridge')
          .then(Commands.literal('status').executes(S86.guarded('bridge.read',S86.showBridge)))
          .then(Commands.literal('here').executes(S86.guarded('bridge.read',S86.showBridgeHere))))
        .then(Commands.literal('integrations').executes(S86.guarded('integrations.read',S86.showIntegrations)))
        .then(Commands.literal('scheduler').executes(S86.guarded('scheduler.read',S86.showScheduler)))
        .then(Commands.literal('permissions').executes(S86.guarded('permissions.read',S86.showPermissions)))
        .then(Commands.literal('status').executes(S86.guarded('core.status',context => {
          S86.reply(context, '[86 State ' + S86.version + '] ' + S86.status + (S86.failure ? ': ' + S86.failure : ''))
          return S86.status === 'failed' ? 0 : 1
        })))
        .then(Commands.literal('log')
          .then(Commands.literal('recent').executes(S86.guarded('log.recent',c => S86.showLog(c,false))))
          .then(Commands.literal('audit').executes(S86.guarded('log.audit',c => S86.showLog(c,true)))))
        .then(Commands.literal('storage')
          .then(Commands.literal('status').executes(S86.guarded('storage.status',c => S86.storageAction(c,'status'))))
          .then(Commands.literal('init').executes(S86.guarded('storage.init',c => S86.storageAction(c,'init'))))
          .then(Commands.literal('save').executes(S86.guarded('storage.save',c => S86.storageAction(c,'save'))))
          .then(Commands.literal('recover').executes(S86.guarded('storage.recover',c => S86.storageAction(c,'recover')))))
        .then(Commands.literal('config').executes(S86.guarded('config.read',context => {
          if (!S86.config) { S86.reply(context, '[86 State] ' + S86.status + (S86.failure ? ': ' + S86.failure : '')); return 0 }
          S86.reply(context, '[86 State] profile=' + S86.config.profile + '; simulateWithoutPlayers=' + S86.config.simulateWithoutPlayers + '; simulationSpeed=' + S86.config.simulationSpeed + '; performance=' + JSON.stringify(S86.config.performance))
          return 1
        })))
        .then(Commands.literal('modules').executes(S86.guarded('modules.read',context => {
          if (!S86.config) { S86.reply(context, '[86 State] ' + S86.status + (S86.failure ? ': ' + S86.failure : '')); return 0 }
          S86.reply(context, '[86 State] configured flags only: ' + S86.moduleNames.map(function (name) { return name + '=' + S86.config.modules[name] }).join(', '))
          return 1
        })))
      S86.addStateCommands(commandRoot,event)
      event.register(commandRoot)
    })
})()
