// Separate State HQ. Language is shared with Front HQ via server player data.
;(function(){
 if(!Platform.isLoaded('kubeui')){console.info('[86 State HQ] KubeUI not loaded');return;}
 console.info('[86 State HQ] Client script v0.8.6 loaded');
 var labels={overview:['Обзор','Огляд','Overview'],settlements:['Поселения','Поселення','Settlements'],economy:['Экономика','Економіка','Economy'],politics:['Политика','Політика','Politics'],factions:['Фракции','Фракції','Factions'],news:['Новости','Новини','News'],map:['Карта','Карта','Map'],gm:['ГМ','ГМ','GM'],title:['Государственный штаб','Державний штаб','State HQ'],back:['Назад','Назад','Back'],next:['Далее','Далі','Next'],refresh:['Обновить','Оновити','Refresh'],close:['Закрыть','Закрити','Close'],timeout:['Штаб не ответил. Попробуй /state hq; см. server.log.','Штаб не відповів. Спробуй /state hq; див. server.log.','No HQ reply. Try /state hq; see server.log.'],failed:['Не удалось открыть штаб; см. client.log.','Не вдалося відкрити штаб; див. client.log.','Could not open HQ; see client.log.'],technical:['Подробности диагностики — технические данные','Подробиці діагностики — технічні дані','Diagnostic details are technical data']};
 Object.assign(labels,{setup:['Создание государства','Створення держави','Found a state'],name:['Название государства','Назва держави','State name'],flag:['Обозначение флага (необязательно)','Позначення прапора (необов’язково)','Flag label (optional)'],regime:['Форма правления','Форма правління','Regime'],democracy:['Демократия','Демократія','Democracy'],dictatorship:['Диктатура','Диктатура','Dictatorship'],junta:['Хунта','Хунта','Junta'],create:['Создать государство','Створити державу','Found state'],invalid:['Название: 1–80 символов. Флаг: до 80. Без | и форматирования.','Назва: 1–80 символів. Прапор: до 80. Без | і форматування.','Name: 1–80 characters. Flag: up to 80. No | or formatting.']});
 var lang=0,pending=null,redraw=null,lastSend=null,draft={name:'',flag:'',regime:'democracy'};
 function tr(k){return labels[k]?labels[k][lang]:k}
 function tell(k){try{if(Client.player)Client.player.tell('[86 State HQ] '+tr(k))}catch(ignored){}}
 function request(page,offset,language){
   if(!Client.player||pending||(lastSend!==null&&Date.now()-lastSend<550))return;
   pending={ticks:300};lastSend=Date.now();
   try{if(Client.currentScreen!=null)KubeUI.close();if(['overview','settlements','economy','politics','factions','news','map','gm'].indexOf(page)<0||!isFinite(offset)||offset<0||offset>100000||Math.floor(offset)!==offset)throw Error('invalid page');var locale=['ru','uk','en'].indexOf(language)>=0?language:'keep';Client.player.runCommandSilent('state hq page '+page+' '+offset+' '+locale);console.info('[86 State HQ] Command request sent '+page+' '+offset+' '+locale)}
   catch(e){pending=null;console.error('[86 State HQ] Request failed: '+e);tell('failed')}
 }
 function readDraft(ctx){draft.name=String(ctx.getTextFieldValue('found_name'));draft.flag=String(ctx.getTextFieldValue('found_flag'));}
 function submit(ctx){
   if(!Client.player||pending)return;
   try{
     readDraft(ctx);var name=draft.name.trim(),flag=draft.flag.trim();
     if(!name||name.length>80||flag.length>80||/[\x00-\x1f\x7f§|]/.test(name+flag)){tell('invalid');return;}
     pending={ticks:300};lastSend=Date.now();
     if(Client.currentScreen!=null)KubeUI.close();
     Client.player.runCommandSilent('state hq create '+draft.regime+'|'+name+'|'+flag);
     console.info('[86 State HQ] Founding command sent');
   }catch(e){pending=null;console.error('[86 State HQ] Founding request failed: '+e);tell('failed');}
 }
 function draw(p){
   var width=Math.max(140,Math.min(344,Client.getWindow().getGuiScaledWidth()-34));
   var b=KubeUI.builder(tr(p.setup?'setup':'title')+' | '+p.version).screenId('state:hq').elementSize(width,18);
   if(p.debug){b.label('debug',String(p.rows[0]));b.open();console.info('[86 State HQ] Debug screen opened');Client.player.tell('[86 State HQ] debug client draw OK');return;}
   function buttons(a){b.row(function(row){var w=Math.floor((width-8*(a.length-1))/a.length);a.forEach(function(x){row.button(x[0],x[1]).width(w)})})}
   if(p.setup){
     if(!p.operator)throw Error('unauthorized setup packet');
     p.rows.forEach(function(s,i){b.label('setup_'+i,String(s))});
     b.label('name_label',tr('name'));b.row(function(row){row.textField('found_name',draft.name,tr('name'),function(){}).width(width)});
     b.label('flag_label',tr('flag'));b.row(function(row){row.textField('found_flag',draft.flag,tr('flag'),function(){}).width(width)});
     b.label('regime_label',tr('regime')+': '+tr(draft.regime));
     var choices=['democracy','dictatorship','junta'].map(function(k){return [(draft.regime===k?'• ':'')+tr(k),function(ctx){readDraft(ctx);draft.regime=k;redraw=p;}];});
     if(width>=270)buttons(choices);else{buttons(choices.slice(0,2));buttons(choices.slice(2));}
     buttons([[tr('create'),submit]]);
     buttons([['RU',function(ctx){readDraft(ctx);request('overview',0,'ru')}],['UK',function(ctx){readDraft(ctx);request('overview',0,'uk')}],['EN',function(ctx){readDraft(ctx);request('overview',0,'en')}]]);
     b.open();console.info('[86 State HQ] Opened founding wizard');return;
   }
   draft={name:'',flag:'',regime:'democracy'};
   var pages=p.operator?['overview','settlements','economy','politics','factions','news','map','gm']:['overview','news'];
   // Two buttons per row leave enough width for Ukrainian and Russian labels.
   for(var i=0;i<pages.length;i+=2)buttons(pages.slice(i,i+2).map(function(k){return [tr(k),function(){request(k,0)}]}));
   b.divider();b.label('section',tr(p.page));p.rows.forEach(function(s,i){b.label('row_'+i,String(s))});
   var nav=[];if(p.offset>0)nav.push([tr('back'),function(){request(p.page,Math.max(0,p.offset-6))}]);if(p.more)nav.push([tr('next'),function(){request(p.page,p.offset+6)}]);nav.push([tr('refresh'),function(){request(p.page,p.offset)}]);buttons(nav);
   buttons([['RU',function(){request(p.page,p.offset,'ru')}],['UK',function(){request(p.page,p.offset,'uk')}],['EN',function(){request(p.page,p.offset,'en')}]]);b.open();console.info('[86 State HQ] Opened '+p.page);
 }
 KubeUIRemoteScreens.register('state:hq',function(data){
   try{console.info('[86 State HQ] Remote callback received');var payload=String(data.getStringOr('payload',''));if(!payload||payload.length>12000)throw Error('invalid payload');var p=JSON.parse(payload);if(!Array.isArray(p.rows)||p.rows.length>6)throw Error('invalid rows');lang=p.language==='uk'?1:p.language==='en'?2:0;pending=null;redraw=p;console.info('[86 State HQ] Received '+p.page)}
   catch(e){pending=null;console.error('[86 State HQ] Receive failed: '+e);tell('failed')}
 });
 ClientEvents.tick(function(){if(!Client.player){pending=null;redraw=null;lastSend=null;draft={name:'',flag:'',regime:'democracy'};return}if(pending&&--pending.ticks<=0){pending=null;console.info('[86 State HQ] Request timed out; no screen opened');tell('timeout');}if(redraw){var p=redraw;redraw=null;try{draw(p)}catch(e){console.error('[86 State HQ] Draw failed: '+e);tell('failed')}}});
 if(typeof KeyBindEvents!=='undefined'){KeyBindEvents.pressed('state_open_headquarters',function(){console.info('[86 State HQ] End key pressed; screenOpen='+(Client.currentScreen!=null));if(Client.currentScreen==null)request('overview',0)});console.info('[86 State HQ] Key listener registered');}else console.error('[86 State HQ] KeyBindEvents unavailable');
})();
