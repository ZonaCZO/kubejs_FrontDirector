// priority: 0
// 86 State — 12_administration. Registers a factory; no world access at load time.
state86Register('12_administration', function(S86) {








  S86.adminReady = function(){return S86.status==='ready'&&S86.config.modules.administration&&S86.storage&&S86.storage.mode==='ready'}



  S86.stateEdit = function(context,action,fn){if(!S86.adminReady())throw Error('administration disabled or storage not ready; /state storage init');var d=JSON.parse(JSON.stringify(S86.storage.data));S86.ensureAdmin(d);fn(d);S86.writeSnapshot(S86.storage,S86.auditedData(d,action,S86.actorOf(context),S86.storage.revision+1));S86.rebuildHomes();S86.rebuildEnterpriseIndex();S86.operational('info',action,S86.actorOf(context),'revision='+S86.storage.revision)}

  S86.adminCommand = function(c,line){try{
      var a=String(line).trim().split(/\s+/),op=a.shift();var cap={name:'government.edit',flag:'government.edit',regime:'government.edit',capital:'government.edit',leader:'government.edit',region:'region.edit',governor:'region.edit',settlement:'settlement.edit',rename:'settlement.edit',bounds:'settlement.edit',affiliation:'settlement.edit',attach:'settlement.edit',ruins:'settlement.edit',role:'roles.assign',grant:'roles.assign',revoke:'roles.assign'}[op];
      if(!S86.adminReady())throw Error('administration unavailable');
      if(op==='list'){if(!S86.isOperator(c.source)&&!S86.roleCaps(c.source).length)throw Error('permission denied');var map=S86.storage.data[a[0]];if(['regions','settlements','players'].indexOf(a[0])<0)throw Error('list regions|settlements|players');var ids=Object.keys(map),offset=S86.intArg(a[1]||'0',0,10000000);S86.reply(c,'[86 State] '+a[0]+' '+ids.length+' total: '+ids.slice(offset,offset+20).join(', '));return 1}
      if(op==='show'){if(!S86.isOperator(c.source)&&!S86.roleCaps(c.source).length)throw Error('permission denied');if(['regions','settlements','players'].indexOf(a[0])<0)throw Error('show regions|settlements|players id');var k=a[0]==='players'?S86.uuidOf(a[1]):S86.idOf(a[1]);if(!S86.own(S86.storage.data[a[0]],k))throw Error('unknown id');S86.reply(c,JSON.stringify(S86.storage.data[a[0]][k]));return 1}
      if(typeof cap!=='string'||!S86.may(c.source,cap))throw Error('permission denied or unknown operation');
      S86.stateEdit(c,'admin.'+op,function(d){var g=S86.ensureAdmin(d),s,r,u,k,b;
        if(['name','flag','regime','capital','leader'].indexOf(op)>=0) {S86.editGovernment(d,g,op,a);S86.polAdminChanged(d,op,c)}
        else if(op==='region'){k=S86.idOf(a.shift());if(S86.own(d.regions,k))throw Error('duplicate region');d.regions[k]={id:k,name:S86.labelOf(a.join(' ')),governor:null}}
        else if(op==='governor'){r=S86.registered(d.regions,a.shift());var kind=a.shift();if(kind==='virtual')r.governor={kind:kind,name:S86.labelOf(a.join(' '))};else if(kind==='player'){u=S86.uuidOf(a[0]);if(!S86.own(d.players,u))throw Error('unknown citizen');r.governor={kind:kind,uuid:u}}else if(kind==='none')r.governor=null;else throw Error('governor player|virtual|none')}
        else if(['settlement','rename','bounds','affiliation','attach','ruins'].indexOf(op)>=0) S86.editSettlement(c,d,op,a)
        else if(['role','grant','revoke'].indexOf(op)>=0) S86.editRole(c,d,g,op,a)
      });S86.reply(c,'[86 State] '+op+' OK; revision='+S86.storage.revision);return 1
    }catch(e){S86.reply(c,'[86 State] '+e);return 0}}

  S86.addStateCommands = function(root,event){var C=event.commands;var hq=C.literal('hq').executes(S86.openHqCommand).then(C.literal('debug').executes(S86.debugHqCommand));// Attach the fully built HQ subtree only after adding its arguments.
    if(!event.arguments||!event.arguments.GREEDY_STRING){root.then(hq);return;}var arg=event.arguments.GREEDY_STRING;hq.then(C.literal('page').then(C.argument('input',arg.create(event)).executes(function(c){return S86.hqPageCommand(c,String(arg.getResult(c,'input')))})));hq.then(C.literal('create').then(C.argument('input',arg.create(event)).executes(function(c){return S86.hqCreateCommand(c,String(arg.getResult(c,'input')))})));root.then(hq);function command(name,fn){return C.literal(name).then(C.argument('input',arg.create(event)).executes(function(c){return fn(c,String(arg.getResult(c,'input')))}))}root.then(C.literal('government').executes(S86.showState));root.then(command('admin',S86.adminCommand));root.then(command('citizen',S86.citizenCommand));root.then(command('population',S86.populationCommand));root.then(command('occupation',S86.occupationCommand));root.then(command('economy',S86.economyCommand));root.then(command('politics',S86.politicsCommand));root.then(command('faction',S86.factionCommand));root.then(command('diplomacy',S86.dipCommand));root.then(command('events',S86.eventCommand));}
})
