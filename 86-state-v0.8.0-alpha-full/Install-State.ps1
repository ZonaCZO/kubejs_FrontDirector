[CmdletBinding(SupportsShouldProcess=$true)]
param([string]$KubejsPath = 'D:\PrismLauncher\instances\86 21\minecraft\kubejs')
$ErrorActionPreference = 'Stop'
if (!(Test-Path -LiteralPath $KubejsPath -PathType Container)) { throw "KubeJS directory not found: $KubejsPath" }
$KubejsPath = (Resolve-Path -LiteralPath $KubejsPath).Path
$srcScripts = Join-Path $PSScriptRoot 'server_scripts\state'
$srcConfig = Join-Path $PSScriptRoot 'config\state'
$dstScripts = Join-Path $KubejsPath 'server_scripts\state'
$dstConfig = Join-Path $KubejsPath 'config\state'
$scripts = @(Get-ChildItem -LiteralPath $srcScripts -File -Filter '*.js')
$configs = @(Get-ChildItem -LiteralPath $srcConfig -File -Filter '*.json')
if ($scripts.Count -ne 38 -or $configs.Count -ne 8) { throw 'Incomplete archive: expected 38 State scripts and 8 config files.' }
if (Test-Path -LiteralPath $dstScripts) {
    $extras = @(Get-ChildItem -LiteralPath $dstScripts -Recurse -File -Filter '*.js' | Where-Object { $_.DirectoryName -ne $dstScripts -or $_.Name -notin $scripts.Name })
    if ($extras.Count -gt 0) { throw ('Unexpected existing State scripts; review manually: ' + ($extras.FullName -join ', ')) }
}
$hqFiles = @('client_scripts\state_hq.js','startup_scripts\state_hq_key.js')
foreach ($rel in $hqFiles) { if (!(Test-Path -LiteralPath (Join-Path $PSScriptRoot $rel) -PathType Leaf)) { throw "Missing HQ script: $rel" } }
$backup = Join-Path (Split-Path -Parent $KubejsPath) ('86-state-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff'))
if (!$PSCmdlet.ShouldProcess($KubejsPath, "Install State v0.8.0; backup to $backup; preserve existing config files")) { return }
# Close Minecraft/server and back up the world before running this script.
New-Item -ItemType Directory -Path $backup | Out-Null
if (Test-Path -LiteralPath $dstScripts) { Copy-Item -LiteralPath $dstScripts -Destination (Join-Path $backup 'server_scripts-state') -Recurse }
if (Test-Path -LiteralPath $dstConfig) { Copy-Item -LiteralPath $dstConfig -Destination (Join-Path $backup 'config-state') -Recurse }
New-Item -ItemType Directory -Path $dstScripts,$dstConfig -Force | Out-Null
foreach ($file in $scripts) { Copy-Item -LiteralPath $file.FullName -Destination (Join-Path $dstScripts $file.Name) -Force }
foreach ($file in $configs) {
    $target = Join-Path $dstConfig $file.Name
    if (!(Test-Path -LiteralPath $target)) { Copy-Item -LiteralPath $file.FullName -Destination $target }
    else { Write-Host "Kept existing config: $target" }
}
foreach ($rel in $hqFiles) {
    $source = Join-Path $PSScriptRoot $rel
    $target = Join-Path $KubejsPath $rel
    $saved = Join-Path $backup $rel
    if (Test-Path -LiteralPath $target) {
        New-Item -ItemType Directory -Path (Split-Path -Parent $saved) -Force | Out-Null
        Copy-Item -LiteralPath $target -Destination $saved
    }
    New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $target -Force
}
Write-Host "Installed State v0.8.0. Script/config backup: $backup"
Write-Host 'World saves and Front Director scripts were not touched. Start the game and run /state status and /state diagnostics.'
