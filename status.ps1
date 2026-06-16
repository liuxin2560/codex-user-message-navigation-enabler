$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$modulePath = Join-Path $repoRoot 'scripts\windows-installer.psm1'
Import-Module $modulePath -Force

$detectedHosts = @(Get-CodexNavigationDetectedHosts)
$desktopInfo = Get-CodexNavigationDesktopInfo
$nodeCommand = Find-CodexNavigationNodeCommand

$hostStatus = foreach ($targetHost in $detectedHosts) {
    $codexExtensions = @(Get-CodexNavigationHostCodexExtensions -ExtensionsRoot $targetHost.ExtensionsRoot | ForEach-Object { $_.Name })
    $helperVersions = @(Get-CodexNavigationInstalledHelperVersions -ExtensionsRoot $targetHost.ExtensionsRoot)
    [pscustomobject]@{
        key = $targetHost.Key
        displayName = $targetHost.DisplayName
        extensionsRoot = $targetHost.ExtensionsRoot
        codexExtensions = $codexExtensions
        helperVersions = $helperVersions
    }
}

$report = [pscustomobject]@{
    nodeCommand = $nodeCommand
    hosts = $hostStatus
    desktop = if ($null -ne $desktopInfo) { [pscustomobject]@{
        packageFullName = $desktopInfo.PackageFullName
        version = $desktopInfo.Version
        mirrorAppRoot = $desktopInfo.MirrorAppRoot
        appAsarPath = $desktopInfo.AppAsarPath
        launcherPath = $desktopInfo.LauncherPath
        mirrorExists = (Test-Path $desktopInfo.AppAsarPath)
    } } else { $null }
}

Write-Host ''
Write-Host 'Detected Codex Navigation targets:' -ForegroundColor Cyan
foreach ($hostEntry in $hostStatus) {
    $helperLabel = if ($hostEntry.helperVersions.Count -gt 0) { $hostEntry.helperVersions -join ', ' } else { '[not installed]' }
    $codexLabel = if ($hostEntry.codexExtensions.Count -gt 0) { $hostEntry.codexExtensions -join ', ' } else { '[codex plugin not found]' }
    Write-Host ("- " + $hostEntry.displayName)
    Write-Host ("  root: " + $hostEntry.extensionsRoot)
    Write-Host ("  helper: " + $helperLabel)
    Write-Host ("  codex: " + $codexLabel)
}
if ($null -ne $desktopInfo) {
    Write-Host '- Codex Desktop'
    Write-Host ("  version: " + $desktopInfo.Version)
    Write-Host ("  mirror: " + $desktopInfo.MirrorAppRoot)
    Write-Host ("  launcher: " + $desktopInfo.LauncherPath)
}
if ($null -eq $nodeCommand) {
    Write-Host '- node: [missing]' -ForegroundColor Yellow
} else {
    Write-Host ("- node: " + $nodeCommand)
}
Write-Host ''
$report | ConvertTo-Json -Depth 6
