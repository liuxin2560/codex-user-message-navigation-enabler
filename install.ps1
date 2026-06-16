param(
    [string[]]$Targets = @('all'),
    [string]$VsixPath = '',
    [switch]$SkipImmediatePatch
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
$selectedHosts = @($detectedHosts | Where-Object { $selection.HostKeys -contains $_.Key } | Sort-Object Key)

if ($selectedHosts.Count -eq 0 -and -not $selection.IncludeDesktop) {
    throw 'No install targets were selected.'
}

$dataRoot = Get-CodexNavigationDataRoot
$hostBackupRoot = Join-Path $dataRoot 'host-backups'
$desktopBackupRoot = Join-Path $dataRoot 'desktop-backups'
New-Item -ItemType Directory -Path $hostBackupRoot, $desktopBackupRoot -Force | Out-Null

$expandedVsix = Expand-CodexNavigationVsix -VsixPath $VsixPath
try {
    $installedHosts = @()
    foreach ($targetHost in $selectedHosts) {
        $result = Install-CodexNavigationUnpackedExtensionToRoot -ExtensionSourcePath $expandedVsix.ExtensionPath -ExtensionsRoot $targetHost.ExtensionsRoot
        $installedHosts += [pscustomobject]@{
            Key = $targetHost.Key
            DisplayName = $targetHost.DisplayName
            ExtensionsRoot = $targetHost.ExtensionsRoot
            InstalledPath = $result.TargetPath
            Version = $result.Version
        }
    }

    $nodeCommand = Find-CodexNavigationNodeCommand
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
                $warnings += ("Immediate IDE patch skipped for " + $targetHost.DisplayName + ': ' + $_.Exception.Message)
            }
        }

        if ($selection.IncludeDesktop) {
            try {
                Invoke-CodexNavigationImmediateDesktopPatch -NodeCommand $nodeCommand -RepoRoot $repoRoot -DesktopInfo $desktopInfo -BackupRootPath $desktopBackupRoot
                $desktopPatchStatus = 'patched-now'
            }
            catch {
                $desktopPatchStatus = 'warning'
                $warnings += ("Immediate desktop patch skipped: " + $_.Exception.Message)
            }
        }
    } elseif ($selection.IncludeDesktop) {
        Sync-CodexNavigationDesktopMirror -DesktopInfo $desktopInfo | Out-Null
        Update-CodexNavigationDesktopLauncher -DesktopInfo $desktopInfo | Out-Null
        $desktopPatchStatus = 'deferred-until-helper-startup'
    }

    $report = [pscustomobject]@{
        status = 'installed'
        installedHosts = $installedHosts
        immediateHostPatch = $immediateHostPatch
        desktop = if ($selection.IncludeDesktop) { [pscustomobject]@{
            status = $desktopPatchStatus
            appAsarPath = $desktopInfo.AppAsarPath
            launcherPath = $desktopInfo.LauncherPath
            version = $desktopInfo.Version
        } } else { $null }
        nodeCommand = $nodeCommand
        warnings = $warnings
    }

    Write-Host ''
    Write-Host 'Codex Navigation installer finished.' -ForegroundColor Green
    foreach ($installedHost in $installedHosts) {
        Write-Host ("- Installed helper into " + $installedHost.DisplayName + ': ' + $installedHost.InstalledPath)
    }
    if ($selection.IncludeDesktop) {
        Write-Host ("- Desktop status: " + $desktopPatchStatus)
    }
    if ($null -eq $nodeCommand) {
        Write-Host '- Node was not detected, so immediate patching was skipped. Launching one installed IDE host will let the helper finish patching.' -ForegroundColor Yellow
    }
    foreach ($warning in $warnings) {
        Write-Host ("- Warning: " + $warning) -ForegroundColor Yellow
    }
    Write-Host ''
    $report | ConvertTo-Json -Depth 6
}
finally {
    if ($null -ne $expandedVsix -and (Test-Path $expandedVsix.CleanupRoot)) {
        Remove-Item -LiteralPath $expandedVsix.CleanupRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}
