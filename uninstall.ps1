param(
    [string[]]$Targets = @('all'),
    [string[]]$RemoteHosts = @('auto'),
    [string]$VsixPath = ''
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$modulePath = Join-Path $repoRoot 'scripts\windows-installer.psm1'
Import-Module $modulePath -Force

if ([string]::IsNullOrWhiteSpace($VsixPath)) {
    $VsixPath = Join-Path $repoRoot 'codex-user-message-navigation-enabler.vsix'
}

$detectedHosts = @(Get-CodexNavigationDetectedHosts)
$desktopInfo = Get-CodexNavigationDesktopInfo
$selection = Resolve-CodexNavigationTargetSelection -RequestedTargets $Targets -DetectedHosts $detectedHosts -DesktopAvailable ($null -ne $desktopInfo)
$configuredRemoteAliases = @(Get-CodexNavigationSshConfigAliases)
$selectedRemoteAliases = @(Resolve-CodexNavigationRemoteSelection -RequestedRemoteHosts $RemoteHosts -ConfiguredAliases $configuredRemoteAliases)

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

$remoteRemoved = @()
$warnings = @()
if ($selectedRemoteAliases.Count -gt 0) {
    $sshCommand = Find-CodexNavigationSshCommand
    $scpCommand = Find-CodexNavigationScpCommand
    if ($null -eq $sshCommand -or $null -eq $scpCommand) {
        $warnings += 'Remote uninstall skipped because ssh or scp is not available on this machine.'
    } else {
        $expandedVsix = Expand-CodexNavigationVsix -VsixPath $VsixPath
        try {
            foreach ($alias in $selectedRemoteAliases) {
                $remoteResult = Uninstall-CodexNavigationRemoteHost -SshCommand $sshCommand -ScpCommand $scpCommand -Alias $alias -ExtensionSourcePath $expandedVsix.ExtensionPath
                $remoteRemoved += $remoteResult
                $warnings += @($remoteResult.warnings)
            }
        }
        finally {
            if ($null -ne $expandedVsix -and (Test-Path $expandedVsix.CleanupRoot)) {
                Remove-Item -LiteralPath $expandedVsix.CleanupRoot -Recurse -Force -ErrorAction SilentlyContinue
            }
        }
    }
}

$report = [pscustomobject]@{
    status = 'uninstalled'
    removed = $removed
    remoteHosts = $remoteRemoved
    desktop = if ($selection.IncludeDesktop) { 'helper removed from IDE hosts; desktop patch remains until Codex desktop updates or you restore it manually.' } else { $null }
    warnings = $warnings
}

Write-Host ''
Write-Host 'Codex Navigation helper removal finished.' -ForegroundColor Green
foreach ($entry in $removed) {
    Write-Host ('- Removed from ' + $entry.displayName + ': ' + $entry.path)
}
foreach ($remoteEntry in $remoteRemoved) {
    Write-Host ('- Remote ' + $remoteEntry.alias + ': ' + $remoteEntry.status)
    foreach ($entry in @($remoteEntry.removed)) {
        Write-Host ('  removed: ' + $entry.path)
    }
}
if ($selection.IncludeDesktop) {
    Write-Host '- Desktop patch is not auto-restored by uninstall.ps1.' -ForegroundColor Yellow
}
foreach ($warning in $warnings) {
    Write-Host ('- Warning: ' + $warning) -ForegroundColor Yellow
}
Write-Host ''
$report | ConvertTo-Json -Depth 6
