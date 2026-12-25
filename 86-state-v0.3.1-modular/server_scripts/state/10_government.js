// priority: 0
// 86 State — 10_government. Registers a factory; no world access at load time.
state86Register('10_government', function(S86) {
  S86.ensureAdmin = function(d){
      if(d.government.state===undefined)d.government.state={id:'player_state',name:'State',flag:'',regime:'democracy',capital:null,roles:{civilian:[]},leader:null}
      return d.government.state
    }

  S86.showState = function(c){if(!S86.adminReady()){S86.reply(c,'[86 State] administration unavailable');return 0}var g=S86.storage.data.government.state;S86.reply(c,'[86 State] '+JSON.stringify(g?{id:g.id,name:g.name,flag:g.flag,regime:g.regime,capital:g.capital,roles:Object.keys(g.roles).length}:{name:'State',regime:'democracy'})+'; citizens='+Object.keys(S86.storage.data.players).length+'; regions='+Object.keys(S86.storage.data.regions).length+'; settlements='+Object.keys(S86.storage.data.settlements).length);return 1}

  S86.editGovernment = function(d,g,op,a) {
    var u;
    if(op==='name')g.name=S86.labelOf(a.join(' '));
    else if(op==='flag')g.flag=S86.labelOf(a.join(' '));
    else if(op==='regime'){if(['democracy','dictatorship','junta'].indexOf(a[0])<0)throw Error('unknown regime');g.regime=a[0]}
    else if(op==='capital'){if(a.length!==4)throw Error('capital dimension x y z');g.capital={dimension:S86.dimOf(a[0]),x:S86.intArg(a[1],-30000000,30000000),y:S86.intArg(a[2],-2048,2048),z:S86.intArg(a[3],-30000000,30000000)}}
    else if(op==='leader'){u=S86.uuidOf(a[0]);if(!S86.own(d.players,u))throw Error('unknown citizen');g.leader=u}
  }
})
