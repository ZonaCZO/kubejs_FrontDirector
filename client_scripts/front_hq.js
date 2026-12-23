// Front Director HQ for KubeUI 0.4.1 on NeoForge 1.21.1.
;(function () {
  if (!Platform.isLoaded('kubeui')) return
  var fhq = {page: 'front', data: null, coop: null, services: null, map: null, mapArea: 0, active: false, redraw: false, revision: 0, pending: null}
  var fhqLabels = {
    title: ['Штаб', 'Штаб', 'HQ'], front: ['Фронт', 'Фронт', 'Front'], state: ['Государство', 'Держава', 'State'],
    services: ['Операции', 'Операції', 'Operations'], gm: ['ГМ', 'ГМ', 'GM'], cheats: ['Читы', 'Чити', 'Cheats'],
    refresh: ['Обновить', 'Оновити', 'Refresh'], map: ['Метки Xaero', 'Мітки Xaero', 'Xaero markers'],
    frontMap: ['Карта фронта', 'Карта фронту', 'Front map'],
    chooseArea: ['Выбрать зону БД', 'Вибрати зону бойових дій', 'Choose war area'],
    mapPlayer: ['Сторона игрока', 'Сторона гравця', 'Player side'], mapEnemy: ['Тыл врага', 'Тил ворога', 'Enemy rear'],
    mapLoading: ['Загрузка карты…', 'Завантаження карти…', 'Loading map…'], mapScale: ['Зон на клетку', 'Зон на клітинку', 'Zones per cell'],
    mapPick: ['Нажми на клетку карты', 'Натисни на клітинку карти', 'Click a map cell'],
    mapCorner: ['Второй угол', 'Другий кут', 'Second corner'], mapCornerPick: ['Выбери второй угол', 'Вибери другий кут', 'Pick the second corner'],
    mapClaim: ['Захват', 'Захоплення', 'Capture'], claimPart: ['Выбранные сектора', 'Вибрані сектори', 'Selected sectors'],
    claimWhole: ['Вся зона БД', 'Уся зона бойових дій', 'Entire war area'],
    claimPlayer: ['Игрокам', 'Гравцям', 'To players'], claimEnemy: ['Противнику', 'Противнику', 'To enemy'],
    claimConfirm: ['Подтвердить захват', 'Підтвердити захоплення', 'Confirm capture'],
    claimChanged: ['Секторов изменено', 'Секторів змінено', 'Sectors changed'],
    claimAccess: ['Нужен режим ГМа в обычном мире', 'Потрібен режим ГМа у звичайному світі', 'GM mode in the Overworld is required'],
    claimInvalid: ['Границы изменились. Обнови карту', 'Межі змінилися. Онови карту', 'Boundaries changed. Refresh the map'],
    claimTooLarge: ['Слишком много секторов за раз', 'Забагато секторів за раз', 'Too many sectors in one capture'],
    sector: ['Сектор', 'Сектор', 'Sector'], control: ['Контроль противника', 'Контроль противника', 'Enemy control'],
    frontLine: ['Линия фронта', 'Лінія фронту', 'Front line'],
    outside: ['Вне зоны БД', 'Поза зоною бойових дій', 'Outside the war zone'], safe: ['Безопасная зона', 'Безпечна зона', 'Safe zone'],
    enemy: ['Оккупированный сектор', 'Окупований сектор', 'Occupied sector'], free: ['Свободный сектор', 'Вільний сектор', 'Free sector'],
    garrison: ['ТрО', 'ТрО', 'Garrison'], deploy: ['Разместить ТрО', 'Розмістити ТрО', 'Deploy garrison'],
    upgrade: ['Улучшить ТрО', 'Покращити ТрО', 'Upgrade garrison'], save: ['Сохранить', 'Зберегти', 'Save'],
    enemyName: ['Название противника', 'Назва противника', 'Enemy name'], stateName: ['Название государства', 'Назва держави', 'State name'],
    role: ['Должность', 'Посада', 'Role'], callsign: ['Позывной', 'Позивний', 'Callsign'], flag: ['Эмблема', 'Емблема', 'Emblem'],
    mail: ['Почта фронта', 'Пошта фронту', 'Front mail'], mission: ['Спецоперация', 'Спецоперація', 'Special operation'],
    mortar: ['Миномётчик', 'Мінометник', 'Mortar crew'], depot: ['Снабженец', 'Постачальник', 'Supply unit'],
    headquarters: ['Командир', 'Командир', 'Commander'], cancel: ['Отменить операцию', 'Скасувати операцію', 'Cancel operation'],
    noMission: ['Нет активной операции', 'Немає активної операції', 'No active operation'], showingMail: ['Последние события', 'Останні події', 'Recent events'],
    noMail: ['Почта пуста', 'Пошта порожня', 'No messages'],
    advance: ['Продвижение противника', 'Просування противника', 'Enemy advance'], liberated: ['Зона освобождена', 'Зону звільнено', 'Zone liberated'],
    mission_mortar: ['Миномётная поддержка ослаблена', 'Мінометну підтримку послаблено', 'Mortar support weakened'],
    mission_depot: ['Пополнение задержано', 'Поповнення затримано', 'Reinforcements delayed'],
    mission_headquarters: ['Наступление задержано', 'Наступ затримано', 'Offensive delayed'],
    breakthrough_prepare: ['Подготовка прорыва', 'Підготовка прориву', 'Breakthrough preparing'],
    breakthrough_assault: ['Начался прорыв', 'Почався прорив', 'Breakthrough underway'],
    breakthrough_success: ['Прорыв завершён', 'Прорив завершено', 'Breakthrough completed'],
    breakthrough_failed: ['Прорыв сорван', 'Прорив зірвано', 'Breakthrough stopped'],
    gmOn: ['Режим ГМа включён', 'Режим ГМа увімкнено', 'GM mode enabled'], gmOff: ['Режим ГМа выключен', 'Режим ГМа вимкнено', 'GM mode disabled'],
    pace: ['Темп наступления', 'Темп наступу', 'Offensive pace'], pause: ['Пауза войны', 'Пауза війни', 'Pause war'], resume: ['Возобновить войну', 'Відновити війну', 'Resume war'],
    step: ['Один ход', 'Один хід', 'Advance one step'], territory: ['Границы войны', 'Межі війни', 'War boundaries'],
    war: ['Зона БД', 'Зона бойових дій', 'War zone'], base: ['Мирная зона', 'Мирна зона', 'Safe zone'], origin: ['Очаг здесь', 'Осередок тут', 'Set origin here'],
    cornerA: ['Угол 1', 'Кут 1', 'Corner 1'], cornerB: ['Угол 2', 'Кут 2', 'Corner 2'], clear: ['Очистить черновик', 'Очистити чернетку', 'Clear draft'],
    preview: ['Проверить', 'Перевірити', 'Review'], apply: ['Применить', 'Застосувати', 'Apply'], back: ['Назад', 'Назад', 'Back'],
    access: ['Доступ ГМа', 'Доступ ГМа', 'GM access'], player: ['Ник игрока', 'Нік гравця', 'Player name'],
    grant: ['Назначить', 'Призначити', 'Appoint'], revoke: ['Снять', 'Усунути', 'Revoke'],
    breakthrough: ['Прорыв', 'Прорив', 'Breakthrough'], limited: ['Малый', 'Малий', 'Limited'], normal: ['Средний', 'Середній', 'Normal'],
    major: ['Большой', 'Великий', 'Major'], stop: ['Отменить прорыв', 'Скасувати прорив', 'Cancel breakthrough'],
    supply: ['Выдать 4 ящика', 'Видати 4 ящики', 'Give 4 crates'], heal: ['Восстановить здоровье', 'Відновити здоров’я', 'Restore health'],
    purge: ['Убрать роботов', 'Прибрати роботів', 'Remove robots'], reset: ['Сбросить войну', 'Скинути війну', 'Reset the war'],
    confirmReset: ['Подтвердить сброс (10 с)', 'Підтвердити скидання (10 с)', 'Confirm reset (10 s)'],
    resetInfo: ['Будут сброшены контроль и гарнизоны.', 'Контроль і гарнізони буде скинуто.', 'Control and garrisons will be reset.'],
    noReply: ['Штаб не получил ответ. Обновите сводку.', 'Штаб не отримав відповіді. Оновіть зведення.', 'No reply. Refresh HQ.']
  }

  function fhqText(key) {
    var labels = fhqLabels[key]
    if (!labels) return key
    return labels[fhq.data.language === 'uk' ? 1 : fhq.data.language === 'en' ? 2 : 0]
  }

  function fhqSend(channel, data, command) {
    if (!Client.player || fhq.pending) return
    // A KubeUI screen can pause the integrated server. Let it process the action.
    if (fhq.active && Client.isPaused()) {
      fhq.pending = {channel: channel === 'admin' ? 'hq' : channel, ticks: 100}
      KubeUI.close()
    }
    if (command) Client.player.runCommandSilent(command)
    Client.player.sendData('front:' + channel + '_request', data)
  }

  function fhqAccept(channel) {
    if (!fhq.pending || fhq.pending.channel !== channel) return
    fhq.pending = null
    fhq.active = Client.screen == null
  }

  function fhqRequest(action, data) {
    fhqSend('hq', Object.assign({action: action}, data || {}))
  }

  function fhqCoop(action, name) {
    fhqSend('coop', {action: action, name: name || '', hq: true})
  }

  function fhqService(action, data) {
    fhqSend('services', Object.assign({action: action}, data || {}))
  }

  function fhqGm(command) {
    fhqSend('hq', {action: 'refresh'}, 'front gm ' + command)
  }

  function fhqTo(page) {
    fhq.page = page
    fhq.redraw = true
    if (page === 'territory' || page === 'access') fhqCoop('view')
    if (page === 'services') fhqService('missions')
    if (page === 'mail') fhqService('read')
    if (page === 'frontMap') fhqLoadMap()
  }

  function fhqRow(builder, width, buttons) {
    builder.row(row => {
      var buttonWidth = Math.floor((width - 8 * (buttons.length - 1)) / buttons.length)
      buttons.forEach(button => row.button(fhqText(button[0]), button[1]).width(buttonWidth))
    })
  }

  function fhqInput(builder, width, key, initial, save) {
    builder.label(key + '_label', fhqText(key))
    builder.row(row => {
      row.textField(key, String(initial || ''), fhqText(key), () => {}).width(width - 86)
      row.button(fhqText('save'), ctx => save(String(ctx.getTextFieldValue(key)))).width(78)
    })
  }

  function fhqFront(builder, width, data) {
    var status = fhqText(data.zoneCode === 'front' ? 'frontLine' : data.zoneCode)
    builder.label('sector', status + '  |  ' + fhqText('sector') + ' ' + data.sector)
    builder.label('enemy', data.enemyName + '  |  ' + fhqText('control') + ' ' + data.control + '%')
    builder.progressBar('control', data.control, 100).width(width)
    builder.label('garrison', fhqText('garrison') + '  ' + data.garrisonStrength + ' / ' + data.garrisonMax)
    fhqRow(builder, width, [['deploy', () => fhqRequest('garrison')], ['upgrade', () => fhqRequest('upgrade')]])
    fhqRow(builder, width, [['refresh', () => fhqRequest('refresh')], ['map', ctx => {
      ctx.close()
      Client.player.runCommandSilent('front map')
    }]])
    if (data.mapAreas && data.mapAreas.length) fhqRow(builder, width, [['frontMap', () => fhqTo('mapAreas')]])
  }

  function fhqMapRequest(extra) {
    var window = Client.getWindow()
    fhqSend('map', Object.assign({area: fhq.mapArea, columns: Math.floor((Math.min(344, window.getGuiScaledWidth() - 34) - 16) / 8),
      rows: Math.floor((window.getGuiScaledHeight() - 157) / 13)}, extra))
  }

  function fhqLoadMap() { fhqMapRequest({}) }

  function fhqAreaButtons(builder, width, areas) {
    builder.label('choose_area', fhqText('chooseArea'))
    var columns = width >= 240 ? 2 : 1
    var buttons = areas.map((name, index) => [name, () => {
      fhq.mapArea = index
      fhq.map = null
      fhq.mapSelection = null
      fhq.mapSecond = false
      fhqTo('frontMap')
    }])
    var height = Math.min(Math.ceil(buttons.length / columns) * 24 + 8, Math.max(48, Client.getWindow().getGuiScaledHeight() - 112))
    builder.scrollPanel(height, pane => {
      for (var i = 0; i < buttons.length; i += columns) fhqRow(pane, width - 18, buttons.slice(i, i + columns))
    }).width(width)
    fhqRow(builder, width, [['back', () => fhqTo('front')]])
  }

  function fhqMapTexture(map) {
    if (map.texture) return map.texture
    var NativeImage = Java.loadClass('com.mojang.blaze3d.platform.NativeImage')
    var DynamicTexture = Java.loadClass('net.minecraft.client.renderer.texture.DynamicTexture')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    // NativeImage pixels are ABGR. Adjacent cells share an edge in one texture.
    var colors = {g: 0xff5d9c31 | 0, y: 0xff37c9e6 | 0, r: 0xff494bdc | 0}
    var image = new NativeImage(map.lines[0].length, map.lines.length, false)
    for (var z = 0; z < map.lines.length; z++) {
      var line = map.lines[z]
      for (var x = 0; x < line.length; x++) image.setPixelRGBA(x, z, colors[line.charAt(x)])
    }
    var id = ResourceLocation.fromNamespaceAndPath('kubejs', 'front_hq_map')
    var texture = new DynamicTexture(image)
    texture.setFilter(false, false)
    var manager = Client.getTextureManager()
    manager['register(net.minecraft.resources.ResourceLocation,net.minecraft.client.renderer.texture.AbstractTexture)'](id, texture)
    map.texture = id
    return id
  }

  function fhqMapRange(range) {
    return 'X ' + range.x1 + (range.x2 === range.x1 ? '' : '–' + range.x2) +
      '  /  Z ' + range.z1 + (range.z2 === range.z1 ? '' : '–' + range.z2)
  }

  function fhqSelectMapCell(col, row) {
    var map = fhq.map, scale = map.scale, bounds = map.bounds
    var x = bounds.x1 + col * scale, z = bounds.z1 + row * scale
    var range = {x1: x, z1: z, x2: Math.min(bounds.x2, x + scale - 1), z2: Math.min(bounds.z2, z + scale - 1)}
    var previous = fhq.mapSelection
    if (fhq.mapSecond && previous) range = {x1: Math.min(previous.x1, range.x1), z1: Math.min(previous.z1, range.z1),
      x2: Math.max(previous.x2, range.x2), z2: Math.max(previous.z2, range.z2)}
    fhq.mapSelection = range
    fhq.mapSecond = false
    fhq.redraw = true
  }

  function fhqCaptureWindow(builder, width) {
    var scope = fhq.claimWhole ? 'claimWhole' : 'claimPart'
    var side = fhq.claimSide === 'enemy' ? 'claimEnemy' : 'claimPlayer'
    var range = fhq.claimWhole ? fhq.map.bounds : fhq.mapSelection
    builder.label('claim_scope', fhqText(scope) + '  |  ' + fhqMapRange(range))
    builder.label('claim_side', fhqText(side))
    if (fhq.mapSelection) fhqRow(builder, width, [
      ['claimPart', () => { fhq.claimWhole = false; fhq.redraw = true }],
      ['claimWhole', () => { fhq.claimWhole = true; fhq.redraw = true }]])
    fhqRow(builder, width, [['claimPlayer', () => { fhq.claimSide = 'player'; fhq.redraw = true }],
      ['claimEnemy', () => { fhq.claimSide = 'enemy'; fhq.redraw = true }]])
    fhqRow(builder, width, [['back', () => { fhq.page = 'frontMap'; fhq.redraw = true }], ['claimConfirm', () => {
      if (fhq.page !== 'capture') return
      fhq.page = 'frontMap'
      fhq.redraw = true
      fhqMapRequest({capture: fhq.claimSide, whole: fhq.claimWhole,
        x1: range.x1, z1: range.z1, x2: range.x2, z2: range.z2})
    }]])
  }

  function fhqFrontMap(builder, width, areas) {
    builder.label('selected_area', areas[fhq.mapArea])
    var map = fhq.map
    if (map && map.area === fhq.mapArea && map.lines.length) {
      builder.richText('map_legend', Text.green(Text.of(fhqText('mapPlayer')))
        .append(Text.of('  ·  ')).append(Text.yellow(Text.of(fhqText('frontLine'))))
        .append(Text.of('  ·  ')).append(Text.red(Text.of(fhqText('mapEnemy'))))).width(width)
      var cols = map.lines[0].length, rows = map.lines.length
      var availableHeight = Math.max(32, Client.getWindow().getGuiScaledHeight() - 157)
      var cell = Math.max(1, Math.floor(Math.min(width / cols, availableHeight / rows)))
      builder.image(fhqMapTexture(map), cols * cell, rows * cell)
      var info = fhq.mapSecond ? fhqText('mapCornerPick') : fhq.mapSelection ? fhqMapRange(fhq.mapSelection) : fhqText('mapPick')
      builder.label('map_selection', info + '  ·  ' + map.scale + '×' + map.scale)
      if (map.claim) builder.label('map_claim_result', map.claim.error ? fhqText(map.claim.error) : fhqText('claimChanged') + '  ' + map.claim.changed)
      var actions = []
      if (fhq.mapSelection) actions.push(['mapCorner', () => { fhq.mapSecond = true; fhq.redraw = true }])
      if (fhq.data.canEdit) actions.push(['mapClaim', () => {
        fhq.claimWhole = !fhq.mapSelection
        fhq.claimSide = 'player'
        fhqTo('capture')
      }])
      if (actions.length) fhqRow(builder, width, actions)
    } else builder.label('map_loading', fhqText('mapLoading'))
    fhqRow(builder, width, [['chooseArea', () => fhqTo('mapAreas')], ['refresh', fhqLoadMap]])
  }

  function fhqState(builder, width, data) {
    fhqInput(builder, width, 'stateName', data.stateName, name => fhqRequest('state_name', {name: name}))
    if (data.canEdit) fhqInput(builder, width, 'enemyName', data.enemyName, name => fhqRequest('enemy_name', {name: name}))
    builder.row(row => {
      row.textField('role', data.role, fhqText('role'), () => {}).width(Math.floor(width * 0.35))
      row.textField('callsign', data.callsign, fhqText('callsign'), () => {}).width(Math.floor(width * 0.35))
      row.textField('flag', data.flag, fhqText('flag'), () => {}).width(Math.floor(width * 0.22))
    })
    fhqRow(builder, width, [['save', ctx => fhqService('profile_save', {
      role: String(ctx.getTextFieldValue('role')), callsign: String(ctx.getTextFieldValue('callsign')), flag: String(ctx.getTextFieldValue('flag'))
    })]])
    fhqRow(builder, width, ['ru', 'uk', 'en'].map(language => [language.toUpperCase(), () => fhqRequest('language', {language: language})]))
  }

  function fhqServices(builder, width) {
    var data = fhq.services || {}, mission = data.mission || {}
    if (fhq.page === 'mail') {
      builder.label('mail', fhqText('showingMail'))
      if (!data.mail || !data.mail.length) builder.label('empty', fhqText('noMail'))
      else builder.scrollPanel(96, list => data.mail.forEach((entry, index) => {
        list.label('mail_' + index, entry.zone + '  |  ' + fhqText(entry.kind) + ' ×' + entry.count)
      })).width(width)
      fhqRow(builder, width, [['back', () => fhqTo('services')], ['refresh', () => fhqService('read')]])
      return
    }
    builder.label('mission', mission.kind ? fhqText('mission') + '  |  ' + fhqText(mission.kind) + '  X ' + mission.x + '  Z ' + mission.z : fhqText('noMission'))
    fhqRow(builder, width, ['mortar', 'depot', 'headquarters'].map(kind => [kind, () => fhqService('mission', {kind: kind})]))
    if (mission.kind) fhqRow(builder, width, [['cancel', () => fhqService('cancel')]])
    fhqRow(builder, width, [['mail', () => fhqTo('mail')], ['refresh', () => fhqService('missions')]])
  }

  function fhqTerritory(builder, width, coop) {
    var draft = coop.draft || {}
    if (coop.message) builder.label('feedback', coop.message.slice(0, 50)).tooltip(coop.message)
    if (fhq.page === 'access') {
      builder.textField('gm_player', '', fhqText('player'), () => {}).width(width)
      fhqRow(builder, width, [['grant', ctx => fhqCoop('grant', String(ctx.getTextFieldValue('gm_player')))],
        ['revoke', ctx => fhqCoop('revoke', String(ctx.getTextFieldValue('gm_player')))]])
    } else {
      var areas = [['war', 'war'], ['base', 'safe']]
      areas.forEach(pair => {
        var rect = draft[pair[1]], first = draft[pair[1] + 'A']
        var coords = rect ? rect.x1 + ', ' + rect.z1 + ' → ' + rect.x2 + ', ' + rect.z2 : first ? first.x + ', ' + first.z : '—'
        builder.label(pair[1] + '_draft', fhqText(pair[0]) + '  |  ' + coords)
        fhqRow(builder, width, [['cornerA', () => fhqCoop(pair[1] + '_a')], ['cornerB', () => fhqCoop(pair[1] + '_b')]])
      })
      builder.label('origin_draft', fhqText('origin') + '  |  ' + (draft.origin ? draft.origin.x + ', ' + draft.origin.z : '—'))
      fhqRow(builder, width, [['origin', () => fhqCoop('origin')], ['clear', () => fhqCoop('clear')]])
      fhqRow(builder, width, [[coop.armed ? 'apply' : 'preview', () => fhqCoop(coop.armed ? 'apply' : 'arm')]])
    }
    fhqRow(builder, width, [['back', () => fhqTo('gm')]])
  }

  function fhqAdmin(builder, width, data) {
    var admin = action => fhqSend('admin', {action: action})
    if (fhq.page === 'cheats') {
      fhqRow(builder, width, [['+25%', () => admin('control_plus')], ['−25%', () => admin('control_minus')]])
      fhqRow(builder, width, [['supply', () => admin('supplies')], ['heal', () => admin('heal')]])
      fhqRow(builder, width, [['purge', () => admin('purge')], [data.resetArmed ? 'confirmReset' : 'reset', () => admin(data.resetArmed ? 'reset' : 'reset_arm')]])
      if (data.resetArmed) builder.label('reset_info', fhqText('resetInfo'))
      return
    }
    if (fhq.page === 'territory' || fhq.page === 'access') {
      fhqTerritory(builder, width, fhq.coop || {})
      return
    }
    fhqRow(builder, width, [[data.canEdit ? 'gmOn' : 'gmOff', () => fhqCoop('mode')]])
    var gmOptions = []
    if (data.canEdit) gmOptions.push(['territory', () => fhqTo('territory')])
    if (fhq.coop && fhq.coop.owner) gmOptions.push(['access', () => fhqTo('access')])
    if (gmOptions.length) fhqRow(builder, width, gmOptions)
    if (!data.canEdit) return
    builder.label('pace', fhqText('pace') + '  ' + data.warPace + '%')
    fhqRow(builder, width, [0, 35, 100, 200, 400].map(pace => [pace + '%', () => fhqGm('pace ' + pace)]))
    fhqRow(builder, width, [[data.warPaused ? 'resume' : 'pause', () => admin('pause_toggle')], ['step', () => fhqGm('advance')]])
    builder.label('breakthrough', fhqText('breakthrough') + (data.breakthroughZone ? '  |  ' + data.breakthroughZone : ''))
    fhqRow(builder, width, ['limited', 'normal', 'major'].map(kind => [kind, () => fhqGm('breakthrough ' + kind)]))
    if (data.breakthroughZone) fhqRow(builder, width, [['stop', () => fhqGm('breakthrough cancel')]])
  }

  function fhqDraw() {
    var data = fhq.data
    var width = Math.min(344, Client.getWindow().getGuiScaledWidth() - 34)
    if ((!data.canBeGm && fhq.page === 'gm') || (!data.canEdit && ['territory', 'cheats'].indexOf(fhq.page) !== -1)) fhq.page = 'front'
    var revision = ++fhq.revision
    var mapWindow = ['mapAreas', 'frontMap', 'capture'].indexOf(fhq.page) !== -1
    var title = mapWindow ? fhqText('frontMap') : fhqText('title') + '  |  ' + data.stateName
    var builder = KubeUI.builder(title).screenId(mapWindow ? 'front:map' : 'front:hq').elementSize(width, 18)
    builder.onClose(() => { if (revision === fhq.revision) fhq.active = false })
    if (mapWindow) {
      if (fhq.page === 'mapAreas') fhqAreaButtons(builder, width, data.mapAreas)
      else if (fhq.page === 'capture') fhqCaptureWindow(builder, width)
      else fhqFrontMap(builder, width, data.mapAreas)
      builder.open()
      fhq.mapScreen = Client.currentScreen
      return
    }
    var pages = ['front', 'state', 'services']
    if (data.canBeGm) pages.push('gm')
    if (data.canEdit) pages.push('cheats')
    fhqRow(builder, width, pages.map(page => [page, () => {
      if (page === 'gm') fhqCoop('view')
      fhqTo(page)
    }]))
    builder.divider()
    if (fhq.page === 'front') fhqFront(builder, width, data)
    else if (fhq.page === 'state') fhqState(builder, width, data)
    else if (fhq.page === 'services' || fhq.page === 'mail') fhqServices(builder, width)
    else fhqAdmin(builder, width, data)
    builder.open()
  }

  KeyBindEvents.pressed('front_open_headquarters', () => {
    if (Client.currentScreen == null && Client.player) {
      console.info('[Front HQ] Sending Home request')
      Client.player.sendData('front:hq_open', {})
    }
  })
  NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$MouseButtonPressed$Pre'), event => {
    if (!fhq.active || fhq.page !== 'frontMap' || !fhq.map) return
    try {
      var screen = event.getScreen()
      if (event.getButton() !== 0 || screen != fhq.mapScreen) return
      var widgets = screen.children().iterator()
      var mouseX = event.getMouseX(), mouseY = event.getMouseY()
      while (widgets.hasNext()) {
        var widget = widgets.next()
        // The image uses Object.toString(); KubeJS hides Object.getClass().
        if (String(widget).indexOf('dev.kubeui.gui.KubeUIImageWidget@') !== 0) continue
        var x = mouseX - widget.getX(), y = mouseY - widget.getY()
        var width = widget.getWidth(), height = widget.getHeight()
        if (x < 0 || y < 0 || x >= width || y >= height) continue
        fhqSelectMapCell(Math.floor(x * fhq.map.lines[0].length / width), Math.floor(y * fhq.map.lines.length / height))
        return
      }
    } catch (error) {
      console.error('[Front HQ] Map click failed: ' + error)
    }
  })
  KubeUIRemoteScreens.register('front:hq', data => {
    var payload = data.getStringOr('payload', '')
    if (!payload) return
    fhqAccept('hq')
    if (data.getBooleanOr('open', false)) {
      console.info('[Front HQ] Received KubeUI screen')
      fhq.active = true
      fhq.page = 'front'
      fhq.coop = null
      fhq.services = null
      fhq.map = null
      fhq.mapArea = 0
      fhq.mapSelection = null
      fhq.mapSecond = false
    }
    if (!fhq.active) return
    fhq.data = JSON.parse(String(payload))
    fhq.redraw = true
  })
  KubeUIRemoteScreens.register('front:hq_map', data => {
    fhqAccept('map')
    if (!fhq.active || fhq.page !== 'frontMap') return
    var payload = data.getStringOr('payload', '')
    if (!payload) return
    var map = JSON.parse(String(payload))
    if (map.area !== fhq.mapArea) return
    fhq.map = map
    fhq.redraw = true
  })
  NetworkEvents.dataReceived('front:coop_data', event => {
    fhqAccept('coop')
    if (!fhq.active) return
    var tag = event.data
    fhq.coop = {draft: JSON.parse(String(tag.getString('draft'))), owner: tag.getBoolean('owner'),
      armed: tag.getBoolean('armed'), message: String(tag.getString('message'))}
    fhq.data.canEdit = tag.getBoolean('active')
    fhq.data.canBeGm = tag.getBoolean('granted')
    fhq.data.warPaused = tag.getBoolean('paused')
    fhq.redraw = true
  })
  NetworkEvents.dataReceived('front:services_data_v2', event => {
    fhqAccept('services')
    if (!fhq.active) return
    fhq.services = JSON.parse(String(event.data.getString('payload')))
    fhq.data.role = fhq.services.role
    fhq.data.callsign = fhq.services.callsign
    fhq.data.flag = fhq.services.flag
    fhq.redraw = true
  })
  ClientEvents.tick(() => {
    if (!Client.player) { fhq.pending = null; fhq.active = false; fhq.redraw = false; return }
    if (fhq.pending && --fhq.pending.ticks === 0) {
      fhq.pending = null
      Client.player.tell(fhqText('noReply'))
    }
    if (fhq.active && fhq.redraw && !fhq.pending) {
      fhq.redraw = false
      try {
        fhqDraw()
      } catch (error) {
        fhq.active = false
        console.error('[Front HQ] Could not open KubeUI screen: ' + error)
      }
    }
  })
})()
