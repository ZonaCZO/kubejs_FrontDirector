86 State v0.3.1 — Modular Refactoring
====================================
Installation target: D:\PrismLauncher\instances\86 21\minecraft\kubejs
Close Minecraft/server and back up the test world first. Extract this archive
into a separate folder. Run Install-State.ps1 from PowerShell in that folder
(optional: -WhatIf for preview, -KubejsPath for another instance). It backs up
existing State scripts/config outside kubejs, replaces the 20 known State JS
files and copies missing configs only. Unexpected State JS files stop install.
The installer was inspected but has not been run on Windows in this environment.
Alternatively manually copy server_scripts/state/ into kubejs/server_scripts/
with replacement (00_core.js must replace the old monolith), copy missing
config/state/*.json only. Do not copy tests into server_scripts. Do not retain
an old copy of 00_core.js with a .js extension inside server_scripts.
No edits to Front Director, civilians.js, or world snapshot files by installer.

Module layout: 00–08 technical core; 10–13 administration; 20–25 population
and occupation; 99_init event/command registration. The namespace is shared
within the server script scope; each module registers a factory. Core priority
1000, factories priority 0, initialization priority -1000. All required modules
are checked before factories run and before events are registered. Failure,
missing or duplicate module prevents State initialization; inspect server.log.
No schema version change, no migration write on startup. Configs unchanged.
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
