// priority: 0
// State HQ: read-only pages, localized labels, explicit error responses.
state86Register('70_hq', function(S86) {
  S86.hqPages=['overview','settlements','economy','politics','factions','news','map','gm'];
  S86.hqRate={};
  var words={
  "State": [
    "Государство",
    "Держава"
  ],
  "Regime": [
    "Форма правления",
    "Форма правління"
  ],
  "Citizens": [
    "Граждане",
    "Громадяни"
  ],
  "Settlements": [
    "Поселения",
    "Поселення"
  ],
  "Regions": [
    "Регионы",
    "Регіони"
  ],
  "Version": [
    "Версия",
    "Версія"
  ],
  "Virtual budget": [
    "Виртуальный бюджет",
    "Віртуальний бюджет"
  ],
  "Reserved": [
    "Зарезервировано",
    "Зарезервовано"
  ],
  "OU": [
    "ОУ",
    "ОУ"
  ],
  "Enterprises": [
    "Предприятия",
    "Підприємства"
  ],
  "Warehouses": [
    "Склады",
    "Склади"
  ],
  "Orders": [
    "Заказы",
    "Замовлення"
  ],
  "Politics": [
    "Политика",
    "Політика"
  ],
  "not initialized": [
    "Не инициализирована",
    "Не ініціалізована"
  ],
  "Head": [
    "Глава государства",
    "Голова держави"
  ],
  "Parties": [
    "Партии",
    "Партії"
  ],
  "Laws": [
    "Законы",
    "Закони"
  ],
  "Crises": [
    "Кризисы",
    "Кризи"
  ],
  "Day": [
    "Игровой день",
    "Ігровий день"
  ],
  "Zone": [
    "Боевая зона",
    "Бойова зона"
  ],
  "blocks": [
    "блоков",
    "блоків"
  ],
  "pop": [
    "население",
    "населення"
  ],
  "state": [
    "государство",
    "держава"
  ],
  "robots": [
    "роботы",
    "роботи"
  ],
  "democracy": [
    "Демократия",
    "Демократія"
  ],
  "dictatorship": [
    "Диктатура",
    "Диктатура"
  ],
  "junta": [
    "Военная хунта",
    "Військова хунта"
  ],
  "independent": [
    "Независимые",
    "Незалежні"
  ],
  "unclaimed": [
    "Ничейная",
    "Нічийна"
  ],
  "free": [
    "Свободная",
    "Вільна"
  ],
  "partial": [
    "Частичная оккупация",
    "Часткова окупація"
  ],
  "full": [
    "Полная оккупация",
    "Повна окупація"
  ],
  "disabled": [
    "Отключено",
    "Вимкнено"
  ],
  "unknown": [
    "Неизвестно",
    "Невідомо"
  ],
  "loyal": [
    "Лояльные",
    "Лояльні"
  ],
  "anti-government": [
    "Антиправительственные",
    "Антиурядові"
  ],
  "neutral": [
    "Нейтральные",
    "Нейтральні"
  ],
  "settlement": [
    "Поселение",
    "Поселення"
  ],
  "ready": [
    "Готово",
    "Готово"
  ],
  "uninitialized": [
    "Не инициализировано",
    "Не ініціалізовано"
  ],
  "blocked": [
    "Заблокировано",
    "Заблоковано"
  ],
  "recovery-required": [
    "Требуется восстановление",
    "Потрібне відновлення"
  ],
  "core": [
    "Ядро",
    "Ядро"
  ],
  "config": [
    "Конфигурация",
    "Конфігурація"
  ],
  "storage": [
    "Хранилище",
    "Сховище"
  ],
  "schema": [
    "Структура данных",
    "Структура даних"
  ],
  "scheduler": [
    "Планировщик",
    "Планувальник"
  ],
  "integrations": [
    "Интеграции",
    "Інтеграції"
  ],
  "economy": [
    "Экономика",
    "Економіка"
  ],
  "politics": [
    "Политика",
    "Політика"
  ],
  "factions": [
    "Фракции",
    "Фракції"
  ],
  "events": [
    "События",
    "Події"
  ],
  "front": [
    "Фронт",
    "Фронт"
  ],
  "runtime": [
    "Среда выполнения",
    "Середовище виконання"
  ],
  "ok": [
    "Норма",
    "Норма"
  ],
  "warn": [
    "Предупреждение",
    "Попередження"
  ],
  "error": [
    "Ошибка",
    "Помилка"
  ],
  "info": [
    "Информация",
    "Інформація"
  ],
  "Error": [
    "Ошибка",
    "Помилка"
  ],
  "No records": [
    "Нет записей",
    "Немає записів"
  ],
  "Initialize politics: /state politics init": [
    "Инициализация: /state politics init",
    "Ініціалізація: /state politics init"
  ],
  "Initialize storage: /state storage init": [
    "Создай хранилище: /state storage init",
    "Створи сховище: /state storage init"
  ],
  "Ask an administrator to initialize storage.": [
    "Обратись к администратору для создания хранилища.",
    "Звернись до адміністратора для створення сховища."
  ],
  "Storage unavailable; check /state storage status": [
    "Хранилище недоступно; проверь /state storage status",
    "Сховище недоступне; перевір /state storage status"
  ],
  "State core unavailable": [
    "Государственное ядро недоступно",
    "Державне ядро недоступне"
  ],
  "OP2 required for detailed HQ pages": [
    "Для подробных страниц нужны права OP 2+",
    "Для докладних сторінок потрібні права OP 2+"
  ],
  "news unavailable": [
    "Новости недоступны",
    "Новини недоступні"
  ],
  "administration disabled": [
    "Администрация отключена",
    "Адміністрацію вимкнено"
  ],
  "economy unavailable": [
    "Экономика недоступна",
    "Економіка недоступна"
  ],
  "politics unavailable": [
    "Политика недоступна",
    "Політика недоступна"
  ],
  "factions unavailable": [
    "Фракции недоступны",
    "Фракції недоступні"
  ],
  "overworld only": [
    "Карта доступна только в обычном мире",
    "Карта доступна лише у звичайному світі"
  ],
  "position unavailable": [
    "Координаты недоступны",
    "Координати недоступні"
  ],
  "unknown page": [
    "Неизвестная страница",
    "Невідома сторінка"
  ],
  "KubeUI unavailable": [
    "KubeUI недоступен",
    "KubeUI недоступний"
  ],
  "Request failed; see server.log": [
    "Ошибка запроса; см. server.log",
    "Помилка запиту; див. server.log"
  ],
  "Front unavailable": [
    "Фронт недоступен",
    "Фронт недоступний"
  ],
  "Diagnostics details (technical)": [
    "Технические подробности диагностики",
    "Технічні подробиці діагностики"
  ],
  "Not initialized": [
    "Не инициализировано",
    "Не ініціалізовано"
  ],
  "Infrastructure restored": [
    "Инфраструктура восстановлена",
    "Інфраструктуру відновлено"
  ],
  "Occupation: free": [
    "Освобождение",
    "Звільнення"
  ],
  "Occupation: partial": [
    "Частичная оккупация",
    "Часткова окупація"
  ],
  "Occupation: full": [
    "Полная оккупация",
    "Повна окупація"
  ],
  "Resident death": [
    "Гибель жителя",
    "Загибель мешканця"
  ],
  "Food shortage": [
    "Нехватка продовольствия",
    "Нестача продовольства"
  ],
  "Medicine shortage": [
    "Нехватка медикаментов",
    "Нестача медикаментів"
  ],
  "Humanitarian crisis": [
    "Гуманитарный кризис",
    "Гуманітарна криза"
  ],
  "Supply restored": [
    "Снабжение восстановлено",
    "Постачання відновлено"
  ],
  "Order completed": [
    "Заказ выполнен",
    "Замовлення виконано"
  ],
  "Parliament elected": [
    "Парламент избран",
    "Парламент обрано"
  ],
  "Head elected": [
    "Глава государства избран",
    "Голову держави обрано"
  ],
  "Seats allocated": [
    "Места распределены",
    "Місця розподілено"
  ],
  "Integration": [
    "Присоединение поселения",
    "Приєднання поселення"
  ],
  "Crisis: protest": [
    "Протест",
    "Протест"
  ],
  "Crisis: strike": [
    "Забастовка",
    "Страйк"
  ],
  "Crisis: political": [
    "Политический кризис",
    "Політична криза"
  ],
  "Crisis: coup": [
    "Переворот",
    "Переворот"
  ],
  "Faction": [
    "Фракция",
    "Фракція"
  ],
  "Agreement": [
    "Соглашение",
    "Угода"
  ],
  "alliance": [
    "Союз",
    "Союз"
  ],
  "neutrality": [
    "Нейтралитет",
    "Нейтралітет"
  ],
  "war": [
    "Война",
    "Війна"
  ],
  "integration": [
    "Присоединение",
    "Приєднання"
  ],
  "aid": [
    "Помощь",
    "Допомога"
  ],
  "Relation changed": [
    "Отношения изменились",
    "Відносини змінилися"
  ]
};
  S86.hqLanguage=function(player){try{var l=String(player.persistentData.getString('front_language'));if(['ru','uk','en'].indexOf(l)>=0)return l}catch(ignored){}return 'ru'};
  S86.hqTr=function(lang,k){return lang!=='en'&&S86.own(words,k)?words[k][lang==='uk'?1:0]:String(k)};
  S86.hqOperator=function(player){try{return player.hasPermissions(2)===true}catch(e){return false}};
  S86.hqNotice=function(player,message){try{player.tell('[86 State HQ] '+message)}catch(e){console.error('[86 State HQ] Chat reply failed: '+e)}};
  S86.hqPlayerId=function(player){try{return S86.uuidOf(player.uuid)}catch(ignored){}return S86.playerUUID(player)};
  S86.hqSourcePlayer=function(source){try{var p=source.player;if(p&&S86.hqPlayerId(p))return p}catch(ignored){}return source.getPlayer()};
  S86.hqText=function(v){return S86.clean(v,110)};
  S86.hqPage=function(player,page,offset,op){
    if(!S86.storageReady())throw Error('state storage unavailable');
    if(S86.hqPages.indexOf(page)<0)throw Error('unknown page');
    offset=S86.intArg(offset,0,100000);
    var lang=S86.hqLanguage(player),d=S86.storage.data,g=d.government.state||{},rows=[],more=false;
    function tr(k){return S86.hqTr(lang,k)}
    function row(a,b){rows.push(S86.hqText(a)+': '+S86.hqText(b))}
    function field(a,b){row(tr(a),b)}
    function list(map,fn){var keys=Object.keys(map),part=keys.slice(offset,offset+6);part.forEach(function(k){fn(map[k],k)});more=keys.length>offset+6}
    if(page==='overview'){
      field('State',g.name||tr('State'));field('Regime',tr(g.regime||'democracy'));field('Citizens',Object.keys(d.players).length);
      field('Settlements',Object.keys(d.settlements).filter(function(k){return op||d.settlements[k].affiliation==='state'}).length);
      field('Regions',Object.keys(d.regions).length);field('Version',S86.version);
    }else if(page==='news'){
      if(!S86.eventReady()||(!S86.eventRules.publicNews&&!op))throw Error('news unavailable');
      var news=(d.events.news||[]).filter(function(e){return !e.hidden||op}).slice().reverse();
      news.slice(offset,offset+6).forEach(function(e){var title=e.title,detail=e.detail;if(e.type!=='custom'){title=tr(title);if(e.type==='faction_relation'&&e.title.indexOf('Faction ')===0){title=tr('Faction')+' '+e.title.slice(8);var m=/^Relation (state|robot) changed$/.exec(detail);if(m)detail=tr('Relation changed')+' | '+tr(m[1]==='robot'?'robots':'state')}else if(e.type==='faction_relation'&&e.title.indexOf('Agreement ')===0)title=tr('Agreement')+' | '+tr(e.title.slice(10));else if(e.type==='elections'&&detail==='Seats allocated')detail=tr(detail)}row(title,detail+(e.count>1?' x'+e.count:''))});more=news.length>offset+6;
    }else{
      if(!op)throw Error('OP2 required for detailed HQ pages');
      if(page==='settlements'){
        if(!S86.config.modules.administration)throw Error('administration disabled');
        list(d.settlements,function(s){row(s.name,tr(s.affiliation)+' | '+tr(S86.occupationCurrent(s))+(s.population?' | '+tr('pop')+' '+S86.totalPop(s.population):''))});
      }else if(page==='economy'){
        if(!S86.ecoReady())throw Error('economy unavailable');var e=S86.eco({economy:Object.keys(d.economy).length?d.economy:{}});
        field('Virtual budget',e.balance);field('Reserved',e.reserved);field('OU',e.ou);field('Enterprises',Object.keys(d.enterprises).length);field('Warehouses',Object.keys(d.warehouses).length);field('Orders',Object.keys(e.orders).length);
      }else if(page==='politics'){
        if(!S86.polReady())throw Error('politics unavailable');var p=S86.polExisting(d);
        if(!p){field('Politics',tr('not initialized'));rows.push(tr('Initialize politics: /state politics init'))}
        else{field('Regime',tr(p.regime));field('Head',p.head.name||p.head.uuid);field('Parties',Object.keys(p.parties).length);field('Laws',Object.keys(p.laws).length);field('Crises',Object.keys(p.crises).length);field('Day',S86.polDay(p))}
      }else if(page==='factions'){
        if(!S86.factionReady())throw Error('factions unavailable');list(d.factions,function(f){row(f.name,tr(f.type)+' | '+tr('state')+' '+f.stateRelation+' | '+tr('robots')+' '+f.robotRelation)});
      }else if(page==='gm'){
        var entries=S86.diagnosticReport().checks;entries.slice(offset,offset+6).forEach(function(c){row(tr(c.id),tr(c.result)+' | '+c.detail)});more=entries.length>offset+6;
      }else if(page==='map'){
        var front=S86.frontStatus();if(front.mode!=='ready')throw Error('Front unavailable');
        var level=typeof player.level==='function'?player.level():player.level;
        if(String(level.dimension().location())!=='minecraft:overworld')throw Error('overworld only');
        var pos=player.blockPosition(),sx=Math.floor(Number(pos.getX())/front.zoneSize),sz=Math.floor(Number(pos.getZ())/front.zoneSize);
        if(!isFinite(sx)||!isFinite(sz))throw Error('position unavailable');field('Zone',sx+','+sz+' | '+front.zoneSize+' '+tr('blocks'));
        for(var z=sz-2;z<=sz+2;z++){var cells=[];for(var x=sx-2;x<=sx+2;x++){var c=fdAllowedSector(x,z)?S86.number(fdControl(x,z),0,100,true,'control'):null;cells.push(c===null?' --':('  '+c).slice(-3))}row(z,cells.join(' | '))}
      }
    }
    if(!rows.length)rows.push(tr('No records'));
    return {version:S86.version,language:lang,page:page,offset:offset,more:more,operator:op,rows:rows};
  };
  S86.hqError=function(player,page,offset,op,error){
    var lang=S86.hqLanguage(player),key=String(error).replace(/^Error: /,''),tr=function(k){return S86.hqTr(lang,k)};
    if(key==='state storage unavailable'){
      if(S86.status!=='ready')key='State core unavailable';
      else if(S86.storage&&S86.storage.mode==='uninitialized')key=op?'Initialize storage: /state storage init':'Ask an administrator to initialize storage.';
      else key='Storage unavailable; check /state storage status';
    }
    if(!S86.own(words,key)){console.error('[86 State HQ] Page failed: '+S86.clean(error,180));key='Request failed; see server.log'}
    return {version:S86.version,language:lang,page:page,offset:offset,more:false,operator:op,rows:[tr('Error')+': '+tr(key)],error:true};
  };
  S86.hqSendPacket=function(player,packet){
    try{
      if(typeof KubeUIActions==='undefined')throw Error('KubeUI unavailable');
      // Match the existing Front Director transport, including the open flag.
      KubeUIActions.openRemote(player,'state:hq',{open:true,payload:JSON.stringify(packet)});
      console.info('[86 State HQ] Sent '+packet.page+'; error='+!!packet.error);return true;
    }catch(e){console.error('[86 State HQ] Send failed: '+e);S86.hqNotice(player,S86.hqTr(S86.hqLanguage(player),'Request failed; see server.log'));return false}
  };
  S86.hqSend=function(player,page,offset,op){
    var packet;
    try{try{packet=S86.hqPage(player,page,offset,op)}catch(e){packet=S86.hqError(player,page,offset,op,e)}}catch(error){console.error('[86 State HQ] Payload failed: '+error);S86.hqNotice(player,'Payload failed; see server.log');return false}
    if(S86.hqSendPacket(player,packet))return true;
    // Read-only chat fallback, never reveal more than the authorized packet.
    packet.rows.forEach(function(line){S86.hqNotice(player,line)});return false;
  };
  S86.hqAllow=function(player){var id=S86.hqPlayerId(player);if(!id){console.error('[86 State HQ] Player UUID unavailable');S86.hqNotice(player,'UUID unavailable; see server.log');return false}var now=Date.now(),prev=S86.hqRate[id];if(prev!==undefined&&now-prev<500)return false;if(Object.keys(S86.hqRate).length>=256){Object.keys(S86.hqRate).forEach(function(k){if(now-S86.hqRate[k]>60000)delete S86.hqRate[k]});if(!S86.own(S86.hqRate,id)&&Object.keys(S86.hqRate).length>=256){S86.hqNotice(player,'HQ busy');return false}}S86.hqRate[id]=now;return true};
  S86.openHqCommand=function(c){try{console.info('[86 State HQ] Command request');var p=S86.hqSourcePlayer(c.source);if(!p)throw Error('player required');if(!S86.hqAllow(p)){S86.reply(c,'[86 State HQ] Request not accepted; retry or see server.log');return 0}return S86.hqSend(p,'overview',0,S86.isOperator(c.source))?1:0}catch(e){console.error('[86 State HQ] Command failed: '+e);S86.reply(c,String(e));return 0}};
  S86.debugHqCommand=function(c){
    try{var p=S86.hqSourcePlayer(c.source);if(!p)throw Error('player required');
      if(!S86.hqAllow(p)){S86.reply(c,'[86 State HQ] Debug request not accepted; retry or see server.log');return 0}
      var lang=S86.hqLanguage(p),line=lang==='uk'?'Перевірка інтерфейсу':lang==='en'?'Interface test':'Проверка интерфейса';
      S86.reply(c,'[86 State HQ] 0.8.2 debug: server command OK; core='+S86.status+'; storage='+(S86.storage?S86.storage.mode:'none')+'; KubeUIActions='+typeof KubeUIActions);
      console.info('[86 State HQ] Debug command received');
      var ok=S86.hqSendPacket(p,{version:S86.version,language:lang,page:'overview',offset:0,more:false,operator:false,rows:[line],debug:true});
      S86.reply(c,'[86 State HQ] debug remote send '+(ok?'OK (client rendering not confirmed)':'FAILED; see server.log'));
      return ok?1:0;
    }catch(e){console.error('[86 State HQ] Debug failed: '+e);S86.reply(c,String(e));return 0}
  };
  S86.registerHqNetwork=function(){
    if(typeof NetworkEvents==='undefined'){console.error('[86 State HQ] NetworkEvents unavailable');return;}
    // Event objects can be callable Java wrappers; don't rely on typeof === function.
    NetworkEvents.dataReceived('state:hq_request',function(e){
      try{
        console.info('[86 State HQ] Network request received');
        if(!e.player){console.error('[86 State HQ] Request has no player');return;}
        if(!S86.hqAllow(e.player))return;
        var page=String(e.data.getString('page')),offsetText=String(e.data.getString('offsetText')||''),offset=offsetText?Number(offsetText):Number(e.data.getInt('offset'));
        if(page.length>24||S86.hqPages.indexOf(page)<0||!isFinite(offset)||offset<0||offset>100000||Math.floor(offset)!==offset){console.info('[86 State HQ] Invalid request');return;}
        var language=String(e.data.getString('language')||'');
        if(['ru','uk','en'].indexOf(language)>=0)e.player.persistentData.putString('front_language',language);
        console.info('[86 State HQ] Network request '+page);
        S86.hqSend(e.player,page,offset,S86.hqOperator(e.player));
      }catch(error){console.error('[86 State HQ] Network failed: '+error);if(e.player)S86.hqNotice(e.player,S86.hqTr(S86.hqLanguage(e.player),'Request failed; see server.log'))}
    });
    console.info('[86 State HQ] Server listener registered v0.8.2');
  };
})
