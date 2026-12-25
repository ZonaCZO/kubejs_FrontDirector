// priority: 0
// 86 State — 07_fd_bridge. Registers a factory; no world access at load time.
state86Register('07_fd_bridge', function(S86) {
  S86.frontStatus = function() {
      if(S86.status!=='ready') return {mode:'core-unavailable'}
      if(!S86.config.modules.occupation) return {mode:'module-disabled'}
      try {
        if(typeof fdControl!=='function' || typeof fdZoneSize!=='function' || typeof fdAllowedSector!=='function' || typeof fdInitialized==='undefined' || typeof fdConfig==='undefined') return {mode:'api-unavailable'}
        if(!fdInitialized || !fdConfig || !fdConfig.enabled) return {mode:'front-not-ready'}
        var size=S86.number(fdZoneSize(),1,30000000,true,'front.zoneSize')
        return {mode:'ready',zoneSize:size}
      } catch(e) {return {mode:'probe-error'}}
    }

  S86.frontControlAt = function(dimension,x,z) {
      var info=S86.frontStatus()
      if(info.mode!=='ready') return info
      if(dimension!=='minecraft:overworld') return {mode:'unsupported-dimension'}
      try {
        S86.number(x,-30000000,30000000,true,'front.x')
        S86.number(z,-30000000,30000000,true,'front.z')
        var sx=Math.floor(x/info.zoneSize), sz=Math.floor(z/info.zoneSize)
        if(!fdAllowedSector(sx,sz)) return {mode:'outside-war-area',sx:sx,sz:sz,zoneSize:info.zoneSize}
        var control=S86.number(fdControl(sx,sz),0,100,true,'front.control')
        return {mode:'ready',sx:sx,sz:sz,zoneSize:info.zoneSize,robotControl:control}
      } catch(e) {return {mode:'query-error'}}
    }

  S86.showBridge = function(context) {
      var info=S86.frontStatus()
      S86.reply(context,'[86 State] FD bridge='+info.mode+(info.zoneSize?'; zoneSize='+info.zoneSize:'')+'; read-only; 0 is not ownership')
      return info.mode==='ready'?1:0
    }

  S86.showBridgeHere = function(context) {
      try {
        var player=context.source.getPlayer()
        if(!player) {S86.reply(context,'[86 State] player required');return 0}
        var pos=player.blockPosition()
        var dimension=String(player.level().dimension().location())
        var result=S86.frontControlAt(dimension,Number(pos.getX()),Number(pos.getZ()))
        S86.reply(context,'[86 State] FD '+JSON.stringify(result))
        return result.mode==='ready'?1:0
      } catch(e) {S86.reply(context,'[86 State] player position unavailable');return 0}
    }
})
