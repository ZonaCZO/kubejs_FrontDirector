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

  // KubeJS exposes Java getters as properties (including Level.dimension).
  // Accept both ResourceLocation and ResourceKey; never guess overworld on failure.
  S86.frontMember = function(obj,key) {
      var v=obj[key];return typeof v==='function'?obj[key]():v;
    }
  S86.frontPlayerPosition = function(player) {
      var level=S86.frontMember(player,'level'),dim=S86.frontMember(level,'dimension');
      if(dim==null)throw Error('position unavailable');
      var raw=String(dim),idPattern=/^[a-z0-9_.-]+:[a-z0-9_./-]+$/;
      if(!idPattern.test(raw)){
        try{var location=S86.frontMember(dim,'location');if(location!=null)raw=String(location)}catch(ignored){}
      }
      if(!idPattern.test(raw)){
        var match=/^ResourceKey\[minecraft:dimension \/ ([a-z0-9_.-]+:[a-z0-9_./-]+)\]$/.exec(raw);
        if(match)raw=match[1];else throw Error('position unavailable');
      }
      var pos=S86.frontMember(player,'blockPosition'),x,z;
      if(pos!=null){x=S86.frontMember(pos,'getX');z=S86.frontMember(pos,'getZ');if(x==null)x=S86.frontMember(pos,'x');if(z==null)z=S86.frontMember(pos,'z')}
      if(x==null||z==null){x=S86.frontMember(player,'x');z=S86.frontMember(player,'z')}
      if(x==null||z==null)throw Error('position unavailable');
      x=Math.floor(Number(x));z=Math.floor(Number(z));
      if(!isFinite(x)||!isFinite(z)||Math.abs(x)>30000000||Math.abs(z)>30000000)throw Error('position unavailable');
      return {dimension:raw,x:x,z:z};
    }

  S86.showBridge = function(context) {
      var info=S86.frontStatus()
      S86.reply(context,'[86 State] FD bridge='+info.mode+(info.zoneSize?'; zoneSize='+info.zoneSize:'')+'; read-only; 0 is not ownership')
      return info.mode==='ready'?1:0
    }

  S86.showBridgeHere = function(context) {
      try {
        var player=S86.frontMember(context.source,'player')||context.source.getPlayer()
        if(!player) {S86.reply(context,'[86 State] player required');return 0}
        var pos=S86.frontPlayerPosition(player)
        var result=S86.frontControlAt(pos.dimension,pos.x,pos.z)
        S86.reply(context,'[86 State] FD '+JSON.stringify(result))
        return result.mode==='ready'?1:0
      } catch(e) {S86.reply(context,'[86 State] player position unavailable');return 0}
    }
})
