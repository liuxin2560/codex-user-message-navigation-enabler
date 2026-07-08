$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $PSScriptRoot
$packageJson = Get-Content -LiteralPath (Join-Path $repoRoot 'package.json') -Raw | ConvertFrom-Json
$version = [string]$packageJson.version
$releaseRoot = Join-Path $repoRoot 'release'
$stagingRoot = Join-Path $releaseRoot ('codex-navigation-win-v' + $version)
$zipPath = Join-Path $releaseRoot ('codex-navigation-win-v' + $version + '.zip')

Remove-Item -LiteralPath $stagingRoot -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $stagingRoot -Force | Out-Null

$items = @(
    'codex-user-message-navigation-enabler.vsix',
    'install.ps1',
    'status.ps1',
    'uninstall.ps1',
    'LICENSE.txt',
    'MAINTENANCE_ZH.md',
    'DESKTOP_ONLY_ZH.md',
    'package.json',
    'readme.md',
    'dist',
    'scripts\patch-codex-desktop.js',
    'scripts\patch-installed-codex.js',
    'scripts\register-remote-extension.js',
    'scripts\unregister-remote-extension.js',
    'scripts\windows-installer.psm1'
)

foreach ($relativePath in $items) {
    $sourcePath = Join-Path $repoRoot $relativePath
    if (-not (Test-Path $sourcePath)) {
        throw "Required release item was not found: $sourcePath"
    }
    $destinationPath = Join-Path $stagingRoot $relativePath
    $parentPath = Split-Path -Parent $destinationPath
    if (-not [string]::IsNullOrWhiteSpace($parentPath)) {
        New-Item -ItemType Directory -Path $parentPath -Force | Out-Null
    }
    Copy-Item -LiteralPath $sourcePath -Destination $destinationPath -Recurse -Force
}

Compress-Archive -Path (Join-Path $stagingRoot '*') -DestinationPath $zipPath -Force

[pscustomobject]@{
    status = 'packaged'
    version = $version
    stagingRoot = $stagingRoot
    zipPath = $zipPath
} | ConvertTo-Json -Depth 4
