// priority: 0
// 86 State — 06_integrations. Registers a factory; no world access at load time.
state86Register('06_integrations', function(S86) {
  S86.integrationCatalog = [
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

  S86.integrations = []

  S86.setupIntegrations = function() {
      S86.integrations = S86.integrationCatalog.map(function(row) {
        var result={id:row[0],module:row[1],policy:row[2],modId:row[3],presence:'unknown',adapter:'not-implemented'}
        if(row[2]!=='candidate') {result.adapter=row[2];return result}
        if(row[1] && !S86.config.modules[row[1]]) {result.adapter='module-disabled';return result}
        if(!row[3]) return result
        try {
          if(typeof Platform!=='undefined' && typeof Platform.isLoaded==='function') {
            result.presence=Platform.isLoaded(row[3])?'detected':'not-detected'
          }
        } catch(e) {result.presence='probe-error';S86.operational('warn','integration.probe','system',row[0]+': '+e)}
        return result
      })
    }

  S86.showIntegrations = function(context) {
      if(S86.status!=='ready'){S86.reply(context,'[86 State] integrations unavailable');return 0}
      S86.reply(context,'[86 State] integration candidates; presence does not verify API; no active adapters')
      S86.integrations.forEach(function(item) {
        S86.reply(context,item.id+': '+item.adapter+'; presence='+item.presence+(item.modId?' ('+item.modId+')':''))
      })
      return 1
    }
})
