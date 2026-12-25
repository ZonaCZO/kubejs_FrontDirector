// priority: 0
// 86 State — 01_config. Registers a factory; no world access at load time.
state86Register('01_config', function(S86) {
  S86.fail = function(path, reason) { throw new Error(path + ': ' + reason) }

  S86.object = function(value, path) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) S86.fail(path, 'expected object')
      return value
    }

  S86.bool = function(value, path) {
      if (typeof value !== 'boolean') S86.fail(path, 'expected boolean')
      return value
    }

  S86.number = function(value, min, max, integer, path) {
      if (typeof value !== 'number' || !isFinite(value) || value < min || value > max || (integer && Math.floor(value) !== value)) {
        S86.fail(path, 'expected ' + (integer ? 'integer' : 'number') + ' in range ' + min + '..' + max)
      }
      return value
    }

  S86.read = function(name, legacy) {
      var path = S86.root + name + '.json'
      var value = S86.object(JsonIO.read(path), path)
      if (value.schemaVersion !== 1 && !(legacy && value.schemaVersion === undefined)) S86.fail(path, 'unsupported schemaVersion (expected 1)')
      return value
    }

  S86.loadConfig = function(general) {
      var m = S86.object(S86.read('modules', false).modules, 'modules.modules')
      var p = S86.read('performance', false)
      var profiles = S86.object(p.profiles, 'performance.profiles')
      if (S86.profileNames.indexOf(p.profile) === -1) S86.fail('performance.profile', 'unknown profile')
      var flags = {}
      S86.moduleNames.forEach(function (name) { flags[name] = S86.bool(m[name], 'modules.' + name) })
      var validated = {}
      S86.profileNames.forEach(function (name) {
        var path = 'performance.profiles.' + name
        var item = S86.object(profiles[name], path)
        validated[name] = {
          budgetMs: S86.number(item.budgetMs, 0.1, 5, false, path + '.budgetMs'),
          warehouseSeconds: S86.number(item.warehouseSeconds, 1, 3600, true, path + '.warehouseSeconds'),
          statisticsSeconds: S86.number(item.statisticsSeconds, 1, 3600, true, path + '.statisticsSeconds'),
          syncSeconds: S86.number(item.syncSeconds, 1, 3600, true, path + '.syncSeconds'),
          saveSeconds: S86.number(item.saveSeconds, 5, 3600, true, path + '.saveSeconds')
        }
      })
      return {
        enabled: true,
        simulateWithoutPlayers: S86.bool(general.simulateWithoutPlayers === undefined && general.schemaVersion === undefined ? true : general.simulateWithoutPlayers, 'general.simulateWithoutPlayers'),
        simulationSpeed: S86.number(general.simulationSpeed === undefined && general.schemaVersion === undefined ? 1 : general.simulationSpeed, 0.1, 10, false, 'general.simulationSpeed'),
        modules: flags,
        profile: p.profile,
        performance: validated[p.profile]
      }
    }
})
