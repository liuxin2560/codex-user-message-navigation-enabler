param(
    [string[]]$Targets = @('all')
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$modulePath = Join-Path $repoRoot 'scripts\windows-installer.psm1'
Import-Module $modulePath -Force

$detectedHosts = @(Get-CodexNavigationDetectedHosts)
$desktopInfo = Get-CodexNavigationDesktopInfo
$selection = Resolve-CodexNavigationTargetSelection -RequestedTargets $Targets -DetectedHosts $detectedHosts -DesktopAvailable ($null -ne $desktopInfo)

$removed = @()
foreach ($targetHost in ($detectedHosts | Where-Object { $selection.HostKeys -contains $_.Key })) {
    Get-ChildItem -LiteralPath $targetHost.ExtensionsRoot -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -like 'local-private.codex-user-message-navigation-enabler-*' } |
        ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force
            $removed += [pscustomobject]@{
                key = $targetHost.Key
                displayName = $targetHost.DisplayName
                path = $_.FullName
            }
        }
}

$report = [pscustomobject]@{
    status = 'uninstalled'
    removed = $removed
    desktop = if ($selection.IncludeDesktop) { 'helper removed from IDE hosts; desktop patch remains until Codex desktop updates or you restore it manually.' } else { $null }
}

Write-Host ''
Write-Host 'Codex Navigation helper removal finished.' -ForegroundColor Green
foreach ($entry in $removed) {
    Write-Host ("- Removed from " + $entry.displayName + ': ' + $entry.path)
}
if ($selection.IncludeDesktop) {
    Write-Host '- Desktop patch is not auto-restored by uninstall.ps1.' -ForegroundColor Yellow
}
Write-Host ''
$report | ConvertTo-Json -Depth 4
