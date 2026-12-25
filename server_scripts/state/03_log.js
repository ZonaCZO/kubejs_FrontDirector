// priority: 0
// 86 State — 03_log. Registers a factory; no world access at load time.
state86Register('03_log', function(S86) {
  S86.auditLimit = 256

  S86.runtimeLimit = 64

  S86.runtimeLog = []

  S86.clean = function(value, max) {
      return String(value == null ? '' : value).replace(/[\x00-\x1f\x7f]/g, ' ').slice(0, max)
    }

  S86.entry = function(level, action, actor, detail) {
      return {time:Date.now(), level:level, action:S86.clean(action,64), actor:S86.clean(actor,128), detail:S86.clean(detail,256)}
    }

  S86.operational = function(level, action, actor, detail) {
      var item=S86.entry(level,action,actor,detail)
      S86.runtimeLog.push(item)
      if(S86.runtimeLog.length>S86.runtimeLimit) S86.runtimeLog.shift()
      var line='[86 State] '+item.level+' '+item.action+' actor='+item.actor+' '+item.detail
      if(level==='error') console.error(line); else console.info(line)
    }

  S86.auditedData = function(data, action, actor, revision) {
      var copy=JSON.parse(JSON.stringify(data))
      var history=copy.metadata.audit || []
      if(!Array.isArray(history)) throw new Error('invalid audit history')
      history.push(S86.entry('info',action,actor,'committed revision='+revision))
      copy.metadata.audit=history.slice(-S86.auditLimit)
      return copy
    }

  S86.showLog = function(context, persistent) {
      var list=S86.runtimeLog
      if(persistent) {
        if(!S86.storage || !S86.storage.data) {S86.reply(context,'[86 State] audit unavailable');return 0}
        list=S86.storage.data.metadata.audit || []
      }
      S86.reply(context,'[86 State] '+(persistent?'audit':'runtime')+' entries='+list.length+' (last 10)')
      list.slice(-10).forEach(function(item) {
        S86.reply(context,S86.clean(item.time,24)+' '+S86.clean(item.level,12)+' '+S86.clean(item.action,64)+' actor='+S86.clean(item.actor,128)+' '+S86.clean(item.detail,256))
      })
      return 1
    }
})
