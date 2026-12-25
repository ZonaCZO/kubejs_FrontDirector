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
