param(
    [string[]]$Targets = @('all'),
    [string[]]$RemoteHosts = @('auto'),
    [string]$VsixPath = '',
    [switch]$SkipImmediatePatch
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$modulePath = Join-Path $repoRoot 'scripts\windows-installer.psm1'
Import-Module $modulePath -Force

$detectedHosts = @(Get-CodexNavigationDetectedHosts)
$desktopInfo = Get-CodexNavigationDesktopInfo
$selection = Resolve-CodexNavigationTargetSelection -RequestedTargets $Targets -DetectedHosts $detectedHosts -DesktopAvailable ($null -ne $desktopInfo)
$selectedHosts = @($detectedHosts | Where-Object { $selection.HostKeys -contains $_.Key } | Sort-Object Key)
$configuredRemoteAliases = @(Get-CodexNavigationSshConfigAliases)
$selectedRemoteAliases = @(Resolve-CodexNavigationRemoteSelection -RequestedRemoteHosts $RemoteHosts -ConfiguredAliases $configuredRemoteAliases)

if ($selectedHosts.Count -eq 0 -and -not $selection.IncludeDesktop -and $selectedRemoteAliases.Count -eq 0) {
    throw 'No install targets were selected.'
}

$dataRoot = Get-CodexNavigationDataRoot
$hostBackupRoot = Join-Path $dataRoot 'host-backups'
$desktopBackupRoot = Join-Path $dataRoot 'desktop-backups'
New-Item -ItemType Directory -Path $hostBackupRoot, $desktopBackupRoot -Force | Out-Null

$extensionSource = Resolve-CodexNavigationExtensionSource -RepoRoot $repoRoot -RequestedVsixPath $VsixPath
try {
    $installedHosts = @()
    foreach ($targetHost in $selectedHosts) {
        $result = Install-CodexNavigationUnpackedExtensionToRoot -ExtensionSourcePath $extensionSource.ExtensionPath -ExtensionsRoot $targetHost.ExtensionsRoot
        $installedHosts += [pscustomobject]@{
            Key = $targetHost.Key
            DisplayName = $targetHost.DisplayName
            ExtensionsRoot = $targetHost.ExtensionsRoot
            InstalledPath = $result.TargetPath
            Version = $result.Version
        }
    }

    $nodeCommand = Find-CodexNavigationNodeCommand
    $sshCommand = Find-CodexNavigationSshCommand
    $scpCommand = Find-CodexNavigationScpCommand
    $immediateHostPatch = @()
    $desktopPatchStatus = 'not-selected'
    $warnings = @()

    if (-not $SkipImmediatePatch -and $null -ne $nodeCommand) {
        foreach ($targetHost in $selectedHosts) {
            $codexExtensions = @(Get-CodexNavigationHostCodexExtensions -ExtensionsRoot $targetHost.ExtensionsRoot)
            if ($codexExtensions.Count -eq 0) {
                continue
            }
            try {
                Invoke-CodexNavigationImmediateHostPatch -NodeCommand $nodeCommand -RepoRoot $repoRoot -ExtensionsRoot $targetHost.ExtensionsRoot -BackupRootPath $hostBackupRoot
                $immediateHostPatch += $targetHost.Key
            }
            catch {
                $warnings += ('Immediate IDE patch skipped for ' + $targetHost.DisplayName + ': ' + $_.Exception.Message)
            }
        }

        if ($selection.IncludeDesktop) {
            try {
                Invoke-CodexNavigationImmediateDesktopPatch -NodeCommand $nodeCommand -RepoRoot $repoRoot -DesktopInfo $desktopInfo -BackupRootPath $desktopBackupRoot
                $desktopPatchStatus = 'patched-now'
            }
            catch {
                $desktopPatchStatus = 'warning'
                $warnings += ('Immediate desktop patch skipped: ' + $_.Exception.Message)
            }
        }
    } elseif ($selection.IncludeDesktop) {
        Sync-CodexNavigationDesktopMirror -DesktopInfo $desktopInfo | Out-Null
        Update-CodexNavigationDesktopLauncher -DesktopInfo $desktopInfo | Out-Null
        Update-CodexNavigationDesktopShortcuts -DesktopInfo $desktopInfo | Out-Null
        $desktopPatchStatus = 'deferred-until-helper-startup'
    }

    $remoteInstallResults = @()
    if ($selectedRemoteAliases.Count -gt 0) {
        if ($null -eq $sshCommand -or $null -eq $scpCommand) {
            $warnings += 'Remote install skipped because ssh or scp is not available on this machine.'
        } else {
            foreach ($alias in $selectedRemoteAliases) {
                $remoteResult = Install-CodexNavigationRemoteHost -SshCommand $sshCommand -ScpCommand $scpCommand -Alias $alias -ExtensionSourcePath $extensionSource.ExtensionPath -SkipImmediatePatch:$SkipImmediatePatch
                $remoteInstallResults += $remoteResult
                $warnings += @($remoteResult.warnings)
            }
        }
    }

    $report = [pscustomobject]@{
        status = 'installed'
        installedHosts = $installedHosts
        immediateHostPatch = $immediateHostPatch
        remoteHosts = $remoteInstallResults
        desktop = if ($selection.IncludeDesktop) { [pscustomobject]@{
            status = $desktopPatchStatus
            appAsarPath = $desktopInfo.AppAsarPath
            launcherPath = $desktopInfo.LauncherPath
            version = $desktopInfo.Version
        } } else { $null }
        nodeCommand = $nodeCommand
        sshCommand = $sshCommand
        scpCommand = $scpCommand
        warnings = $warnings
    }

    Write-Host ''
    Write-Host 'Codex Navigation installer finished.' -ForegroundColor Green
    foreach ($installedHost in $installedHosts) {
        Write-Host ('- Installed helper into ' + $installedHost.DisplayName + ': ' + $installedHost.InstalledPath)
    }
    foreach ($remoteEntry in $remoteInstallResults) {
        Write-Host ('- Remote ' + $remoteEntry.alias + ': ' + $remoteEntry.status)
        foreach ($remoteRoot in @($remoteEntry.installedRoots)) {
            Write-Host ('  root: ' + $remoteRoot.displayName + ' -> ' + $remoteRoot.helperPath)
            if ($remoteRoot.codexExtensions.Count -gt 0) {
                Write-Host ('  codex: ' + ($remoteRoot.codexExtensions -join ', '))
            }
            if ($remoteRoot.patchedExtensions.Count -gt 0) {
                Write-Host ('  patched now: ' + ($remoteRoot.patchedExtensions -join ', '))
            }
        }
    }
    if ($selection.IncludeDesktop) {
        Write-Host ('- Desktop status: ' + $desktopPatchStatus)
    }
    if ($null -eq $nodeCommand) {
        Write-Host '- Node was not detected locally, so immediate local patching was skipped. Launching one installed IDE host will let the helper finish patching.' -ForegroundColor Yellow
    }
    foreach ($warning in $warnings) {
        Write-Host ('- Warning: ' + $warning) -ForegroundColor Yellow
    }
    Write-Host ''
    $report | ConvertTo-Json -Depth 8
}
finally {
    if ($null -ne $extensionSource -and -not [string]::IsNullOrWhiteSpace($extensionSource.CleanupRoot) -and (Test-Path $extensionSource.CleanupRoot)) {
        Remove-Item -LiteralPath $extensionSource.CleanupRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
