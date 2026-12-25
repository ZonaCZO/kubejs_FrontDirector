// priority: 0
// 86 State — 04_permissions. Registers a factory; no world access at load time.
state86Register('04_permissions', function(S86) {
  S86.adminCapabilities = ['core.status','config.read','modules.read','storage.status','storage.init','storage.save','storage.recover','log.recent','log.audit','permissions.read','scheduler.read','integrations.read','bridge.read','diagnostics.read']

  S86.isOperator = function(source) {
      try { return !!source && source.hasPermission(2) === true } catch(e) { return false }
    }

  S86.can = function(source, capability) {
      return S86.adminCapabilities.indexOf(capability) !== -1 && S86.isOperator(source)
    }

  S86.actorOf = function(context) {
      var source=context.source
      var name='unknown'
      try { name=S86.clean(source.getTextName(),80) || name } catch(e) {}
      try {
        var player=source.getPlayer()
        if(player) {
          var uuid=String(player.getUUID()).toLowerCase()
          if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uuid)) return 'player:'+uuid+' '+name
        }
      } catch(e) {}
      return name // legacy label only, not an authenticated player UUID
    }

  S86.guarded = function(capability, fn) {
      return function(context) {
        if(!S86.can(context.source,capability)) {
          S86.reply(context,'[86 State] permission denied')
          return 0
        }
        return fn(context)
      }
    }

  S86.showPermissions = function(context) {
      S86.reply(context,'[86 State] actor='+S86.actorOf(context)+'; authority=OP2+; GM and government grants not enabled')
      S86.reply(context,'[86 State] capabilities='+S86.adminCapabilities.join(', '))
      return 1
    }

  S86.stateCaps = ['government.edit','region.edit','settlement.edit','population.edit','roles.assign','economy.manage']

  S86.roleCaps = function(source){var u=S86.sourceUUID(source);if(!u||!S86.adminReady())return [];var d=S86.storage.data,g=d.government.state,p=d.players[u];if(!g||!p||!Array.isArray(p.roles))return [];var c=[];p.roles.forEach(function(r){if(S86.own(g.roles,r)&&Array.isArray(g.roles[r]))g.roles[r].forEach(function(k){if(S86.stateCaps.indexOf(k)>=0&&c.indexOf(k)<0)c.push(k)})});return c}

  S86.may = function(source,cap){return S86.isOperator(source)||S86.roleCaps(source).indexOf(cap)>=0}

  S86.editRole = function(c,d,g,op,a) {
    var u,k;
    if(op==='role'){if(!S86.isOperator(c.source))throw Error('OP2 required to define roles');k=S86.idOf(a.shift());if(k==='civilian')throw Error('civilian role reserved');if(a.some(function(v){return S86.stateCaps.indexOf(v)<0}))throw Error('unknown capability');if(!S86.own(g.roles,k)&&Object.keys(g.roles).length>=128)throw Error('role limit');g.roles[k]=a.filter(function(v,i){return a.indexOf(v)===i})}
    else if(op==='grant'||op==='revoke'){u=S86.uuidOf(a[0]);k=S86.idOf(a[1]);if(!S86.own(d.players,u)||!S86.own(g.roles,k)||k==='civilian')throw Error('unknown citizen or role');if(!S86.isOperator(c.source)&&g.roles[k].some(function(v){return S86.roleCaps(c.source).indexOf(v)<0||v==='roles.assign'}))throw Error('cannot delegate these permissions');var roles=d.players[u].roles;if(op==='grant'&&roles.indexOf(k)<0){if(roles.length>=32)throw Error('citizen role limit');roles.push(k)}if(op==='revoke')d.players[u].roles=roles.filter(function(v){return v!==k})}
  }
})
