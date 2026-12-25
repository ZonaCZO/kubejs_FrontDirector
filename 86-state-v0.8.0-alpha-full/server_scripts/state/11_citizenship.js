// priority: 0
// 86 State — 11_citizenship. Registers a factory; no world access at load time.
state86Register('11_citizenship', function(S86) {
  S86.registerCitizen = function(p){if(!S86.adminReady())return false;var u=S86.playerUUID(p);if(!u||S86.own(S86.storage.data.players,u))return false;var d=JSON.parse(JSON.stringify(S86.storage.data));S86.ensureAdmin(d);d.players[u]={uuid:u,rpName:'',roles:['civilian'],home:null};S86.writeSnapshot(S86.storage,S86.auditedData(d,'citizen.join','player:'+u,S86.storage.revision+1));return true}

  S86.citizenCommand = function(c,line){try{if(!S86.adminReady())throw Error('administration unavailable');var u=S86.sourceUUID(c.source);if(!u)throw Error('player required');S86.registerCitizen(c.source.getPlayer());var a=String(line).trim().split(/\s+/),op=a.shift();if(op==='info'){S86.reply(c,JSON.stringify(S86.storage.data.players[u]));return 1}S86.stateEdit(c,'citizen.'+op,function(d){var p=d.players[u];if(op==='rp')p.rpName=S86.labelOf(a.join(' '));else if(op==='home'){if(a[0]==='none')p.home=null;else{var s=S86.registered(d.settlements,a[0]);if(s.affiliation!=='state'||s.ruins)throw Error('active state settlement required');S86.requireLocalAuthority(c.source,s);p.home=s.id}}else throw Error('citizen info|rp|home')});S86.reply(c,'[86 State] citizen '+op+' OK');return 1}catch(e){S86.reply(c,'[86 State] '+e);return 0}}

  S86.rebuildHomes = function(){S86.homeCounts={};if(!S86.storageReady())return;Object.keys(S86.storage.data.players).forEach(function(u){var p=S86.storage.data.players[u];if(p.home&&S86.own(S86.storage.data.settlements,p.home))S86.homeCounts[p.home]=(S86.homeCounts[p.home]||0)+1})}

  S86.playerUUID = function(p){try{return S86.uuidOf(p.getUUID())}catch(e){return null}}

  S86.sourceUUID = function(s){try{return S86.playerUUID(s.getPlayer())}catch(e){return null}}

  S86.homeCounts = {}
})
