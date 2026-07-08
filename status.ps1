param(
    [string[]]$RemoteHosts = @('auto')
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$modulePath = Join-Path $repoRoot 'scripts\windows-installer.psm1'
Import-Module $modulePath -Force

$detectedHosts = @(Get-CodexNavigationDetectedHosts)
$desktopInfo = Get-CodexNavigationDesktopInfo
$nodeCommand = Find-CodexNavigationNodeCommand
$sshCommand = Find-CodexNavigationSshCommand
$scpCommand = Find-CodexNavigationScpCommand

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

$configuredRemoteAliases = @(Get-CodexNavigationSshConfigAliases)
$selectedRemoteAliases = @(Resolve-CodexNavigationRemoteSelection -RequestedRemoteHosts $RemoteHosts -ConfiguredAliases $configuredRemoteAliases)
$remoteStatus = @()
if ($selectedRemoteAliases.Count -gt 0) {
    if ($null -eq $sshCommand) {
        $remoteStatus = @([pscustomobject]@{
            alias = '[remote-status]'
            status = 'ssh-missing'
            remoteNode = $null
            roots = @()
            warnings = @('ssh is not available on this machine.')
        })
    } else {
        foreach ($alias in $selectedRemoteAliases) {
            $remoteStatus += Get-CodexNavigationRemoteHostStatus -SshCommand $sshCommand -Alias $alias
        }
    }
}

$report = [pscustomobject]@{
    nodeCommand = $nodeCommand
    sshCommand = $sshCommand
    scpCommand = $scpCommand
    hosts = $hostStatus
    remoteHosts = $remoteStatus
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
    Write-Host ('- ' + $hostEntry.displayName)
    Write-Host ('  root: ' + $hostEntry.extensionsRoot)
    Write-Host ('  helper: ' + $helperLabel)
    Write-Host ('  codex: ' + $codexLabel)
}
foreach ($remoteEntry in $remoteStatus) {
    Write-Host ('- Remote ' + $remoteEntry.alias + ': ' + $remoteEntry.status)
    foreach ($rootEntry in @($remoteEntry.roots)) {
        $helperLabel = if ($rootEntry.helperVersions.Count -gt 0) { $rootEntry.helperVersions -join ', ' } else { '[not installed]' }
        $codexLabel = if ($rootEntry.codexExtensions.Count -gt 0) { $rootEntry.codexExtensions -join ', ' } else { '[codex plugin not found]' }
        Write-Host ('  root: ' + $rootEntry.displayName + ' -> ' + $rootEntry.extensionsRoot)
        Write-Host ('  helper: ' + $helperLabel)
        Write-Host ('  codex: ' + $codexLabel)
    }
    foreach ($warning in @($remoteEntry.warnings)) {
        Write-Host ('  warning: ' + $warning) -ForegroundColor Yellow
    }
}
if ($null -ne $desktopInfo) {
    Write-Host '- Codex Desktop'
    Write-Host ('  version: ' + $desktopInfo.Version)
    Write-Host ('  mirror: ' + $desktopInfo.MirrorAppRoot)
    Write-Host ('  launcher: ' + $desktopInfo.LauncherPath)
}
if ($null -eq $nodeCommand) {
    Write-Host '- node: [missing]' -ForegroundColor Yellow
} else {
    Write-Host ('- node: ' + $nodeCommand)
}
if ($null -eq $sshCommand) {
    Write-Host '- ssh: [missing]' -ForegroundColor Yellow
} else {
    Write-Host ('- ssh: ' + $sshCommand)
}
Write-Host ''
$report | ConvertTo-Json -Depth 8
