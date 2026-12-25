86 State v0.8.0 — cumulative integration alpha (v0.1–0.8)
==============================================================
Installation target: D:\PrismLauncher\instances\86 21\minecraft\kubejs
Close Minecraft/server and back up the test world first. Extract this archive
into a separate folder. Run Install-State.ps1 from PowerShell in that folder
(optional: -WhatIf for preview, -KubejsPath for another instance). It backs up
existing State scripts/config outside kubejs, replaces the 38 known server State JS
files and two State HQ client/startup scripts, copies missing configs only. Unexpected State JS files stop install.
The installer was inspected but has not been run on Windows in this environment.
Alternatively manually copy server_scripts/state/ into kubejs/server_scripts/
with replacement (00_core.js must replace the old monolith), copy missing
config/state/*.json only; also copy client_scripts/state_hq.js and
startup_scripts/state_hq_key.js to matching directories. Full restart required.
Do not copy tests into server_scripts. Do not retain
an old copy of 00_core.js with a .js extension inside server_scripts.
No edits to Front Director, civilians.js, or world snapshot files by installer.

Module layout: 00–08 technical core; 10–13 administration; 20–25 population
and occupation; 30–36 economy; 40–46 politics; 50–51 factions/diplomacy; 60 events; 70 HQ; 99_init event/command registration. The namespace is shared
within the server script scope; each module registers a factory. Core priority
1000, factories priority 0, initialization priority -1000. All required modules
are checked before factories run and before events are registered. Failure,
missing or duplicate module prevents State initialization; inspect server.log.
No outer snapshot schema version change, no migration write on startup. Existing configs are preserved; new configs are added.
103 previous mock tests + 6 modular tests = 109. Includes v0.3.0 legacy snapshot
fixture, reverse module registration order, missing/duplicate/failing module.
Run outside Minecraft (PowerShell):
  Get-ChildItem server_scripts/state/*.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { throw 'Syntax failed' } }
  Get-ChildItem tests/*.test.js | ForEach-Object { node $_.FullName; if ($LASTEXITCODE -ne 0) { throw 'Test failed' } }
In-game: /state status (0.3.1 ready), /state diagnostics, /state storage status,
/state validate (if already initialized), /state bridge status. Save before
/reload. Check that the existing world data, FD and commands work as before.
Node VM is not Rhino/KubeJS; actual runtime, reload and TPS remain unverified.
All prior gameplay limitations remain. No new gameplay or adapters added.
The following is historical documentation for v0.1–0.3, including commands.
Older single-file installation instructions are superseded by this section.

86 State v0.1.8 — blocks 1–9 (Bootstrap through Diagnostics) — runtime test candidate
Install server_scripts/state/00_core.js into kubejs/server_scripts/state/.
For fresh installation copy config/state/*.json into kubejs/config/state/.
Existing v0.1.1 config files need no changes; preserve your settings.
Do not replace other scripts. Back up the world before testing.

OP 2 commands:
/state status — core status (not storage readiness)
/state config — settings
/state modules — configured module flags
/state storage status — storage mode, revision, slot status
/state storage init — explicitly creates the first empty snapshot in a new world
/state storage save — manual snapshot, rotates A/B
/state storage recover — explicitly copies the surviving valid revision to damaged slot

Test: start a disposable world, run storage status (uninitialized), init, save,
reload, check revision=2. Exit game before editing any snapshot. On a copied
world corrupt the newest snapshot, reopen, check recovery-required, then recover
only after inspecting and backing up both files. Never edit snapshots live.

Storage lives in <world>/state/snapshot-a.json and snapshot-b.json. Each contains
schemaVersion, revision, serialized payload and a non-cryptographic checksum.
Not atomic or fsync-backed. One surviving slot may permit rollback; do not treat
this as protection against all disk failures. Missing files versus IO errors
must be verified on the actual KubeJS build. No automatic init or repair.
No gameplay mutations yet; transactions and per-module sharding are not implemented.
See Scheduler below for periodic save and provisional shutdown hook. No changes to Front Director.

Run Node.js tests separately: node tests/storage.test.js
These mocks do not prove Minecraft/Rhino interoperability. In particular check
LevelResource.ROOT, getWorldPath, Path.resolve, JsonIO.readJson/write and commands.

Logger (block 4): /state log recent (last 10 operational entries, max 64 in RAM),
/state log audit (last 10 committed storage actions, max 256 in snapshot metadata).
Both OP2. Successful init/save/recover audit entries travel in the same snapshot;
failed operations go to runtime diagnostics and server console only. Names are
labels, not verified UUIDs. Recovery can roll back audit history. This is not a
transaction journal or tamper-proof log. No additional periodic writes.
Existing snapshots without metadata.audit are compatible. Back up before upgrade.
Run node tests/logger.test.js in addition to storage tests.

Permissions (block 5): /state permissions (OP2+). All current command handlers
recheck server-side permission independently of Brigadier root visibility.
Unknown capabilities are denied. UUID is recorded if obtained from the server
player; otherwise actor is a label, not a verified identity. Existing audit
records remain readable. Vanilla OP2 command sources retain access, including
console and any automation with OP2. No government role grants, delegated GM,
network handlers or role persistence yet. FD permissions are not imported.
Run node tests/permissions.test.js. Test actual getPlayer/getUUID/hasPermission
interop in Minecraft; test non-OP in a disposable multiplayer world.

Scheduler (block 6): /state scheduler (OP2). One server tick handler, up to 16
cooperative steps per tick, 64 registered tasks, round-robin fairness. Time
budget is soft: synchronous IO and an individual step cannot be preempted.
Optional nanoTime clock with Date.now fallback. Failed tasks are quarantined
until script reload; inspect logs and storage state first. Simulation time uses
server ticks and configured speed, pauses when no players if configured; the
player-count API must be verified. Maintenance stays independent of speed.
Only registered production task is dirty-only autosave, no world scans. No
state gameplay mutations yet, so ordinary idle ticks do not produce saves.
Shutdown flush is attempted only if unloaded hook is exposed; actual hook
semantics and /reload with dirty data require in-game verification before
adding gameplay mutations. Manual save remains available. Do not rely on
shutdown hook alone. Run node tests/scheduler.test.js for 12 additional mocks.

Integrations (block 7): /state integrations (OP2). Cached, read-only catalogue;
Platform.isLoaded is called once at initialization for candidate IDs with enabled
modules. All nonempty IDs are provisional until checked against installed JARs;
not-detected means the candidate ID was not found, not proof the mod is absent.
Blank IDs remain unknown. No active external adapters or API capability claims.
Armed Mobs and Lost Cities standalone; Lost Cities registration will be manual
in a later block. Sovereign Villages excluded from integration, not uninstalled.
EntityJS reserved. No new dependencies, no changes to FD or world. Run
node tests/integrations.test.js (9 tests), plus previous 44 tests.

FD Bridge (block 8): /state bridge status and /state bridge here (OP2;
here requires a player). On-demand read-only calls to fdZoneSize, fdAllowedSector
and fdControl from FD branch 1.21, commit c5c3a71582f6b9235bafa35b948d90d4cbf8c86f.
Does not invoke fdInitialize or fdBuildMapSnapshot, write FD data or scan chunks.
Overworld only; coordinates use Math.floor, including negative positions.
Eligibility follows FD's zone-center war area/safe zone rule. Zero robot control
is not proof of state ownership. If FD is absent, uninitialized, disabled or its
script scope inaccessible, returns unavailable, never substitutes zero.
No automatic occupation calculations or control-change callbacks yet. Runtime
cross-file scope and player position/dimension API require Minecraft testing.
Run node tests/bridge.test.js (10 mocks), plus previous 53 tests.

Diagnostics (block 9): /state diagnostics reports cached runtime status, schema,
scheduler failures/overruns, integration candidates and FD bridge readiness.
/state validate explicitly rereads both disk snapshots without modifying them.
Missing second slot is normal after initial creation; no valid snapshot, corrupt
or unsupported slot, conflicting revisions or runtime mismatch returns failure.
Both commands require OP2+. No periodic diagnostic work or automatic repairs.
Run all seven tests with PowerShell: Get-ChildItem tests/*.test.js | ForEach-Object { node $_.FullName; if ($LASTEXITCODE -ne 0) { throw "Test failed" } }
Expected: 73 mock tests across seven files. Minecraft tests remain mandatory.

Game smoke test on a backup/disposable world:
/state status, /state config, /state modules, /state diagnostics
/state storage status, /state storage init (new world only), /state storage save
/state validate, /state log recent, /state log audit, /state permissions
/state scheduler, /state integrations, /state bridge status, /state bridge here
/reload, /state diagnostics, /state validate; exit and reopen, repeat checks.
Verify FD HQ, map and warfare work unchanged. Check kubejs/logs/server.log and
logs/latest.log. A disabled optional mod is not a kernel failure. Do not use
production saves until world isolation, reload, commands and IO are verified.

v0.2.0 — administrative prototype (cumulative, Node mocks only)
Install only server_scripts/ and config/ into kubejs/. Keep a backup of the world and original configs. First /state storage init (only if uninitialized), then relog to register the citizen. Existing worlds retain v0.1 snapshots. All IDs are lowercase [a-z0-9_-], 1..48 chars; dimension is a namespaced ID. Coordinates are inclusive. Names may contain spaces. OP2+ can run:
/state government
/state admin name Republic of Test
/state admin flag blue-yellow
/state admin regime democracy|dictatorship|junta
/state admin capital minecraft:overworld 0 64 0
/state admin leader <citizen UUID>
/state admin region north Northern Region
/state admin governor north virtual Alex
/state admin governor north player <citizen UUID>
/state admin governor north none
/state admin settlement village minecraft:overworld -64 0 -1 63 state Example Village
/state admin rename village New Village
/state admin bounds village -64 0 -1 63
/state admin affiliation village state|independent|unclaimed
/state admin attach village north|none
/state admin ruins village true|false
/state admin role planner region.edit settlement.edit
/state admin grant <citizen UUID> planner
/state admin revoke <citizen UUID> planner
/state admin list regions|settlements|players [offset]
/state admin show regions|settlements|players <id or UUID>
Citizens (non-OP): /state citizen info ; /state citizen rp <name> ; /state citizen home <settlement id|none>. A login after storage initialization registers the UUID; the citizen command can also register the invoking player. OP-only infrastructure commands remain protected. Custom role permissions: government.edit, region.edit, settlement.edit, population.edit (reserved in 0.2), roles.assign. Delegation by government is limited to already-held permissions, never roles.assign itself. Role definition OP-only. Governor and leader records are not automatic grants. Region membership is optional; no automatic geographic region division yet. State and military display names are separate. No write to Front Director. No automatic CTOV/Epic registration yet; Lost Cities manual only. No NPC simulation or politics yet. Bounds limited to 4096x4096, overlaps in the same dimension disallowed. Command writes are synchronous and immediate; no game test. Run node tests/administration.test.js, and all previous tests.

v0.3.0 — population and occupation prototype (cumulative, Node mocks only)
Use this archive instead of v0.2; do not install both. Only copy server_scripts/ and config/ into kubejs/. Keep a backup of your world, scripts and custom configs. Copy population.json too; preserve your earlier settings if customized. Test in a separate world, not a production save. Do not downgrade a v0.3 save to older State builds. No changes to Front Director, civilians.js, or any existing mod. Run /state status, /state storage status, /state storage init (only for a new uninitialized world), /state diagnostics, /state bridge status. If the FD API is unavailable, the occupation status is unknown, not free.

Example test (OP2+):
/state admin settlement village minecraft:overworld 0 0 63 63 state Test Village
/state population init village 40 40 10 10 120
/state population stock village food 1000
/state population stock village medicine 100
/state population show village
/state occupation show village
Wait for the occupation survey (syncSeconds, standard 30 seconds; multiple ticks for large settlements), then verify the reported occupation against the actual FD map. Use existing Front Director GM tools to change control; never edit State occupation directly. In a free state settlement:
/state population mobilize village male 10
/state population demobilize village male 2
/state population loss village male 1 casualty-test-001
/state population loss village male 1 casualty-test-001
The last command must be refused as duplicate. /state occupation preview 0 0 reports a hypothetical multiplier, not an actual change in war speed.

Other diagnostic commands:
/state population capacity village 150
/state population indicator village infrastructure 80
/state population link village <existing physical resident UUID> maleWorkers
/state population unlink village <UUID>
/state population migrate village <target-id> femaleDependents 5
Cohort IDs: maleWorkers, femaleWorkers, maleDependents, femaleDependents. The link command trusts an operator's explicit UUID and cohort; it does not spawn or verify an entity. Only link actual residents, never arbitrary entities. Physical residents are part of the existing population; linked deaths decrement the cohort and unlink the UUID once. Normal entity unload does nothing. Disabled population freezes records; reconcile any deaths that occurred while it was disabled before re-enabling. Automatic birth detection, 50/50 spawn logic and physical caps are not implemented. Existing Reborn behavior is untouched. Citizen home assignment includes citizens separately in total and consumption; their sex/age is not inferred. Virtual recruitment excludes citizens and physical NPCs. Player home selection is refused while full occupation or unavailable occupation status; OP can override local administrative restrictions, but mobilization still requires a free state settlement. Administrative role scopes are global; governor/leader roles are records, not automatic grants. Loss IDs persist; each unique loss ID can be recorded once, with a provisional 100000-operation cap. No physical army, no refugees or uprising logic.

Population settings are provisional and configurable in config/state/population.json. Daily cycle is 24000 simulated ticks at speed 1; simulationSpeed and simulateWithoutPlayers apply. No offline catch-up; partial progress is periodically persisted and can lose the unsaved fraction on reload/crash. Medicine and food are integer virtual units, not real items; stock commands are OP diagnostics, not economic deliveries. Natural growth and background deaths are absent. Overcrowding uses infrastructure-adjusted capacity; shortage and occupation affect indicators, but no automatic famine casualties. Local consumption continues during occupation. No virtual food production or physical deliveries until economy implementation. Classification thresholds are provisional. Full occupation threshold defaults to 75%; weighted average by inclusive settlement/zone intersection, safe/outside war area treated as zero robot control, other dimensions unknown. Occupation survey does not load chunks and is read-only. Uses one bounded job per scheduler step (default <=16 zones; configurable). Results are periodic, not an atomic map snapshot; stale/unknown results fail closed for recruitment. Occupation survey may update military status/one-time liberation bonus even while daily population simulation is paused; bonus cooldown is in simulated days. No permanent capture history. Administrative affiliation remains separate; no automatic annexation. Preview multiplier is area-weighted with neutral uncovered territory and provisional weights/range; NOT applied to FD. Automatic CTOV/Epic registration and automatic region division are still pending. Lost Cities manual only. No political elections/tax effects until those modules exist. No physical NPC AI rewrite. Full snapshots and validation are synchronous, so large-world performance remains unmeasured; scheduler budget is soft. Deaths and simulated updates are dirty RAM changes, flushed by periodic save; /state storage save before /reload or shutdown. An abrupt crash can lose changes after last committed snapshot. Do not treat this as transactional resource accounting.

Run all automated tests outside Minecraft in PowerShell:
  node --check server_scripts/state/00_core.js
  Get-ChildItem tests/*.test.js | ForEach-Object { node $_.FullName; if ($LASTEXITCODE -ne 0) { throw 'Test failed' } }
103 test assertions/scenarios across nine suites, plus separately verified mock migration using actual v0.1 and v0.2 script revisions. No Minecraft runtime, TPS, or live mod integrations verified.

v0.4.0 — Economy & Logistics prototype (cumulative, Node mocks only)
Install outside the KubeJS folder with Install-State.ps1, with Minecraft closed.
Default destination: D:\PrismLauncher\instances\86 21\minecraft\kubejs.
27 State scripts, 5 configs. Existing configuration files are preserved; the new
config/state/economy.json is required when economy is enabled. Back up the entire
world before updating; do not downgrade a v0.4 save. No FD or existing mod edits.

The budget is a TEMPORARY non-redeemable virtual accounting ledger, not the
Numismatics bank or physical money. Supplier credits are only virtual records.
No coin issuance, cash withdrawal or real bank transfer. This is a prototype
fallback pending approval and bank API verification; do not run a real economy
on these accounting balances. All monetary values are integer accounting units.
OP2 may credit/spend and adjust OU. economy.manage role permits registration,
orders and read access, not monetary minting or physical extraction/confirmation.
Population daily simulation adds virtual local food before consumption; worker
and fixed active enterprise taxes accrue only in free state settlements (or when
occupation is explicitly disabled), no taxation on partial/full/unknown. Partial
local output is reduced, full local food continues. No virtual industry output.
OU regenerates on its own simulation clock, capped and independent of settlement
count. Rates and units are provisional in economy.json. Population disabled means
no daily food/tax updates; OU runs while economy and simulation are enabled.

OP2 example on a disposable world (wait for occupation survey to mark free):
/state economy status
/state admin settlement town minecraft:overworld 0 0 63 63 state Test Town
/state population init town 10 10 0 0 30
/state economy credit 1000
/state economy enterprise farm town private alice 5 1 64 1 Farm
/state economy warehouse intake town municipal 2 64 2
/state economy order bread town food 20 10 alice
/state economy show order bread
/state economy cancel bread
Warehouse types: municipal, state, military, industrial, transit. Coordinates
refer to the actual dedicated intake block for municipal/state; other types
are records only. Enterprise coordinates are registered output points, not
proof of production. Owner ID is a logical identifier, not verified account.
Use /state economy list enterprise|warehouse|order|receipt|credit [offset]
and /state economy show enterprise|warehouse|order|receipt|credit <id>.
Other ops: spend <amount>, ougrant <amount>, ouspend <amount>,
enterpriseactive <id> true|false, warehouseactive <id> true|false.

Experimental physical intake (OFF by default; only in a disposable test world):
Place a dedicated vanilla barrel at the registered intake coordinate, loaded in
overworld. Use /state economy probe intake (read-only checks the capability).
If that works, set physicalIntake=true in config/state/economy.json and restart.
Only mapped item IDs are eligible; 1 item = 1 virtual food/medicine unit. Default
food whitelist: bread, carrot, potato; medicine whitelist intentionally empty.
Put bread in one slot; /state economy extract intake 0 8 delivery1 bread
uses the unique receipt ID delivery1 and order ID bread (or none). The order
must be OPEN, so create a new order if the earlier example was cancelled.
The script first writes a prepared receipt, then extracts exactly one stack
portion, then persists extracted status. NO stock or payment is credited yet.
Save the Minecraft world (dedicated server: save-all flush; singleplayer: exit
and reopen), manually verify actual removal, then:
/state economy confirm delivery1 verified
Only an extracted receipt can be confirmed; confirmation is not automatic and
supplier credits cannot be redeemed. Pending receipts block reuse of that
warehouse and order. /state economy void <receipt-id> verified resolves a
pending receipt without credit or refund of physical items. A prepared receipt
with uncertain removal must be reconciled manually; never retry blindly. If
extraction failed after removing items, manual reconciliation may be necessary.
Minecraft chunk saves and State snapshots are not one atomic transaction. A
crash, rollback, older backup or manual confirmation error can cause mismatch;
no claim of crash-safe anti-duplication. Do not enable on a production world.

No Create vault controller/marker/dedup adapter yet, no automated warehouse
scan or physical factory shutdown, no Numismatics/CC transfers, no auto receipt.
Dedicated vanilla barrel capability path is only verified at API documentation
level; the tests substitute the inventory handler, not a real NeoForge server.
A physical military delivery and FD military crate system remain unchanged.
27 scripts checked with node --check; all 124 Node mock scenarios across 11
suites passed. Minecraft, PowerShell on Windows, performance and real mod API
behavior remain untested. Synchronous snapshots can exceed the tick budget.

v0.5.0 — Политика и парламент
==============================
Установка: закрой игру, сделай копию мира, распакуй архив вне kubejs,
запусти .\Install-State.ps1. Путь указан в параметрах установщика.
34 JS-файла, 6 JSON-конфигураций. Старые настройки сохраняются; новый
politics.json будет скопирован, если отсутствует. Не откатывай скрипты до
v0.4 поверх сохранения с политическими данными: обратная совместимость не
гарантирована. При откате восстанови соответствующую копию мира.

Новые модули:
 40_politics.js — конфигурация, жизненный цикл, часы, полномочия, валидация
 41_parties.js — партии, поддержка, электорат, стабильность, распределение мест
 42_elections.js — выборы, министры, преемник, военный совет
 43_laws.js — шаблоны, голосование, подписание, вето, эффекты законов
 44_crises.js — виртуальные кризисы, ограничения, восстановление, переворот
 45_propaganda.js — общегосударственные кампании с порционной обработкой
 46_politics_commands.js — серверные команды

Быстрый тест в отдельном мире (OP2; не в рабочем сохранении):
/state status
/state storage status
/state storage init       (только если uninitialized)
/state admin settlement test minecraft:overworld 0 0 63 63 state Test
/state population init test 50 50 0 0 120
/state economy credit 1000
/state economy ougrant 50
/state politics init
/state politics status
/state politics list parties
/state politics stability
/state politics elect parliament
/state politics template ration supply 10 2 loyaltyGovernment 1
/state politics propose ration
/state politics list laws
/state politics campaign state 0
/state diagnostics
/state storage save
/reload
/state politics status
/state validate

Для теста выборов нужна известная свободная территория. Если FD ещё не
подключён, отключи occupation в config/state/modules.json только на копии
тестового мира, перезапусти игру. В обычной игре неизвестный, частично или
полностью оккупированный населённый пункт не участвует в выборах. Для
испытания законов в демократии нужно избрать парламент; предложение закона
может быть отклонено или потребовать подписи в зависимости от состава.
В диктатуре для проверки прямого принятия: /state admin regime dictatorship.

Команды (после /state politics):
 status; list parties|cabinet|council|candidates|templates|laws|crises|history [offset]
 stability; supportshow <settlement>
 init (OP2)
 party <id> <program> <name> (OP2, democracy)
   programs: reconstruction, welfare, security, decentralization, industry, neutral
 support <settlement> <party> <weight 0..100> (OP2; weights normalized at election)
 seats <count 1..500> (OP2; applies at next election)
 ruling <party> (OP2, dictatorship)
 elect parliament|head (head or OP2; early elections)
 candidate <id> <party|none> player <uuid> (self if non-OP, party nomination OP)
 candidate <id> <party|none> virtual <name> (OP2)
 minister <id> player <law,campaign,crisis|none> <uuid> (head or OP2)
 minister <id> virtual <law,campaign,crisis|none> <name>
 minister <id> none (remove)
 successor player <uuid> | successor virtual <name> | successor none (dictatorship)
 resign (head; acting virtual replacement, dictator uses designated successor)
 council <id> player <stance -1|0|1> <uuid> (junta, head/OP2)
 council <id> virtual <stance -1|0|1> <name>
 council <id> none (remove; replace chair first)
 chairvote <member> <candidate|none> (own member or OP2)
 chair <candidate> (head/OP2; majority of council required)
 template <id> <category> <cash> <OU> <effect> <delta> [party] (OP2)
   categories: supply economy mobilization internal recovery regional diplomacy
   effects: loyaltyState loyaltyGovernment fearState fatigue infrastructure food tax ban
   food and tax are percent modifiers, indicators are points per simulated day;
   delta -20..20; ban requires delta=1 and party target, democracy only.
 propose <id> (head/authorized minister/OP2)
 vote <member> <-1|0|1> (junta player member or OP2; virtual stance configured)
 tally (junta, head/OP2), sign, veto, override, withdraw
 crisis <id> protest|strike|political|coup state|region|settlement <target> (OP2)
   state target ID = state; virtual coup resolution requires state scope.
 resolve <id> (head/authorized minister/OP2; non-OP costs 10 cash + 2 OU)
 coup <id> democracy|dictatorship|junta <virtual-head-name> (OP2)
 campaign state|government|calm <days 0..30>
 campaign party <days 0..30> <party>

Rules and known limits:
- Politics must be explicitly initialized. Existing v0.4 saves have an empty
  politics section and are read without a migration write. On init, three
  fictional parties are seeded; up to six by default. Names and balance are
  provisional. No physical MPs, soldiers, riots, new AI, or changes to FD.
- Election weights use aggregate residents + registered player homes, never
  count physical residents twice. Parties with a ban retain existing seats
  (abstention) until election. Largest-remainder seat allocation; ordinary law
  >50%, veto override >=2/3 by default. Election terms count simulated days,
  not real time. Presidential election is single-round, registered candidates
  only; independent candidate receives a provisional score of 10% of electorate.
  No ballot UI or virtual substitution for an offline player leader yet.
  Dictator/junta term expiration is recorded but not enforced automatically.
  Dictator parliament is optional and advisory/representation only.
- One pending bill; laws charge both virtual non-redeemable accounting units
  and OU only on enactment; recheck unreserved funds. No automatic law repeal
  or template modification yet. Laws persist across regime changes. Daily
  effects apply to eligible state settlements; tax/food modifiers are capped
  at +/-50% combined. Minister powers are explicit and political only; other
  administration/permissions retain v0.2 behavior. OP2 is still GM fallback.
- Council player ballots are UUID-authenticated. Virtual chair votes default
  to highest configured stance (tie by ID), OP can specify their preference;
  virtual law votes use fixed stances. Chair resolves law voting and may veto.
- Automatic crises are settlement-scoped and use existing stability indicators
  and deterministic pseudo-random probability; state/region crises and coups
  are manually initiated. Protest lowers government loyalty, political crisis
  increases fatigue, strike reduces virtual food production by 25%. No physical
  Create factory shutdown. Crisis recovery automatic for local crises only;
  GM/authorized decisions for larger scopes. History capped at 128 entries.
- Propaganda costs OU only, applies to all registered state settlements with
  population, including occupied ones. 0 days = one pass; one settlement per
  scheduler step; a campaign's saved cursor prevents replay of committed work.
  Duration >0 = repeated daily rounds, not necessarily wall-clock simultaneous.
  Laws, crises and propaganda can be frozen by disabling politics; propaganda
  and crises have individual toggles. No separate campaign history; audit only.
- Electoral aggregation is bounded at 2048 settlements but still synchronous;
  autosave and manual snapshot commits can exceed soft scheduler budget. Real
  MSPT, Rhino scope/priority, command API, power-loss and Windows installer
  behavior have NOT been tested in Minecraft. No new external mod integration.
  Bank, vault, physical birth, automatic village discovery remain incomplete.
- Run all automated mock tests from the unpacked folder in PowerShell:
  Get-ChildItem .\tests\*.test.js | ForEach-Object { node $_.FullName; if ($LASTEXITCODE -ne 0) { throw $_.Name } }
  The tests use mocked API, not actual NeoForge or Minecraft.


=== v0.6–v0.8 cumulative alpha: factions, events, HQ ===
All commands below use the literal prefix /state; IDs are ASCII lower-case.
Initialize storage first (/state storage status, then /state storage init ONLY
if uninitialized). Use a test world. A corrupted snapshot must not be reinitialized.

FACTIONS (OP2 only)
 /state faction add <id> loyal|independent|anti-government|neutral|settlement <name>
 /state faction list [offset]
 /state faction show <id>
 /state faction relation <id> state|robot <-100..100>
 /state faction leader <id> player <uuid> | virtual <name> | none
 /state faction flag <id> <label>
 /state faction link <id> <independent-settlement-id>
 /state faction unlink <id> <settlement-id>
 /state faction status <id> active|inactive
No external NPC control, new AI, or independent population/economy model. A linked
town must remain independent until explicitly integrated or unlinked. OP2 only
is a conservative initial permission policy, not the final political roles.
Without Honor 1.21.1 API is not verified; no speculative Java calls. Armed Mobs
Warfare remains standalone; Sovereign Villages is not used (not uninstalled).
Lost Cities stays manual registration or unregistered.

DIPLOMACY (OP2 only; economy + factions required)
 /state diplomacy agree <unique-id> <faction-id> alliance|neutrality|war|trade|aid verified
 /state diplomacy agree <unique-id> <faction-id> integration verified <independent-town-id>
 /state diplomacy end <agreement-id>
 /state diplomacy list [offset]
Agreement creation and termination cost 100 virtual budget units + 5 OU by
default; configurable in factions.json. Debit and registry commit in one
snapshot transaction; not an external bank transaction. No real goods transfer
or physical AI effects: trade and aid are records only. OP verifies consent or
scenario result outside the script; no NPC negotiation is simulated. Integration
requires a free (or occupation-disabled), non-ruined linked independent town,
changes only administrative affiliation and unlinks it; no FD/OPAC capture.
Ending an agreement does not automatically restore prior relationship.

EVENTS
 /state events news [offset]
 /state events active [offset]
 /state events create <type> state|region|settlement <target> <duration-days 0..365> public|hidden <title>|<description>
 /state events end <event-id>
State scope target is literally state. OP2 required for creation/end. No extra
stat changes are applied by the news subsystem; existing domain modules own
effects. Timed entries expire in simulated time. Config controls max retained
news (128 default), max simultaneous timed events (16), and public visibility.
Same adjacent instant event in a short time is grouped. Hidden entries are
filtered server-side. News is bounded, not a separate permanent capture archive.
Automatic notifications: occupation transitions after first valid observation,
liberation, entry into food/medicine shortage, humanitarian crisis on day 3,
end of shortage, linked resident deaths, crisis opens, elections, faction
relations, integration, confirmed completed orders, manually restored virtual
infrastructure at 100. Offensive and warehouse destruction are manual types
only; no automatic FD offensive hook or block-break detection. No live chat
broadcast; no scripted custom effects. See eventTypes in 60_events.js for IDs.

STATE HQ
End (remappable in Minecraft controls) or /state hq. Existing Home/Front HQ is
unchanged. KubeUI is optional; without it continue with commands. Only read
operations are exposed via network; page and offset are validated server-side,
requests limited to one every 500 ms per UUID. Detailed pages OP2 only; public
players see overview and public news. No network mutation endpoint, no client
command execution. Six rows/page, local 5x5 numeric FD-control map centered on
player, no chunk queries. RU/UK/EN navigation labels; row content currently
English/user data. Language choice is session-local. The actual graphical
interface, input API, pause workaround and permissions need Minecraft testing.
No shared graphical map, editable forms, or state/FD HQ navigation buttons yet.

RELEASE GATE
This is an alpha, not v1.0. All previous limitations remain unless specifically
changed here. No actual Without Honor, Numismatics bank, Item Vault, warehouse
marker, CTOV/Epic automatic discovery, physical birth or FD occupation speed
hook. No game runtime, dedicated server, Windows installer or real TPS test
was run here. See GAME-TESTS.md for acceptance checks and TEST-RESULTS.txt for
the actual Node.js test run. Keep both world snapshots and a world backup before
upgrading or rolling back; an old version should not open a new save untested.
