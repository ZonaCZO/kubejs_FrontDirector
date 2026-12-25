// priority: 0
// 86 State — 25_civilians_bridge. Registers a factory; no world access at load time.
state86Register('25_civilians_bridge', function(S86) {
  S86.residentDeath = function(entity){if(!S86.popReady()||!S86.storage.data.metadata.residentLinks)return false;var u=S86.playerUUID(entity);if(!u)return false;var l=S86.storage.data.metadata.residentLinks[u];if(!l)return false;var s=S86.storage.data.settlements[l.settlement],p=s&&s.population;if(!p||p.physical[l.cohort]<=0||p[l.cohort]<=0)return false;delete S86.storage.data.metadata.residentLinks[u];p.physical[l.cohort]--;p[l.cohort]--;if(S86.physicalCount(p)===0)p.indicators.fearRobots=S86.cap100(p.indicators.fearRobots+10);S86.eventAdd(S86.storage.data,'resident_deaths','settlement',s.id,'Resident death',s.name,0,false);S86.storage.dirty=true;return true}

  S86.editResidentLink = function(d,p,id,op,a) {
    var u,k,l;
    if(op==='link'){u=S86.uuidOf(a[0]);k=a[1];if(S86.cohorts.indexOf(k)<0||S86.freeCohort(p,k)<1)throw Error('no available virtual resident in cohort');if(S86.own(d.players,u))throw Error('player UUID cannot be an NPC');var links=d.metadata.residentLinks||(d.metadata.residentLinks={});if(S86.own(links,u))throw Error('resident already linked');links[u]={settlement:id,cohort:k};p.physical[k]++}
    else if(op==='unlink'){u=S86.uuidOf(a[0]);l=d.metadata.residentLinks&&d.metadata.residentLinks[u];if(!l||l.settlement!==id)throw Error('unknown resident link');p.physical[l.cohort]--;delete d.metadata.residentLinks[u]}
  }
})
