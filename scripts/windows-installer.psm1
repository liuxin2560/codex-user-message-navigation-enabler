$ErrorActionPreference = 'Stop'

Set-StrictMode -Version Latest

function Get-CodexNavigationExtensionIdentity {
    param(
        [Parameter(Mandatory = $true)]
        [string]$ExtensionSourcePath
    )

    $packageJsonPath = Join-Path $ExtensionSourcePath 'package.json'
    if (-not (Test-Path $packageJsonPath)) {
        throw "package.json was not found at $packageJsonPath"
    }

    $packageJson = Get-Content -LiteralPath $packageJsonPath -Raw | ConvertFrom-Json
    return [pscustomobject]@{
        Name        = [string]$packageJson.name
        Publisher   = [string]$packageJson.publisher
        Version     = [string]$packageJson.version
        ExtensionId = ([string]$packageJson.publisher + '.' + [string]$packageJson.name)
        DirectoryName = ([string]$packageJson.publisher + '.' + [string]$packageJson.name + '-' + [string]$packageJson.version)
    }
}

function Get-CodexNavigationKnownHosts {
    param(
        [string]$UserHome = $env:USERPROFILE
    )

    return @(
        [pscustomobject]@{
            Key = 'antigravity-ide'
            DisplayName = 'Antigravity IDE'
            ExtensionsRoot = (Join-Path $UserHome '.antigravity-ide\extensions')
        }
        [pscustomobject]@{
            Key = 'antigravity2'
            DisplayName = 'Antigravity 2'
            ExtensionsRoot = (Join-Path $UserHome '.antigravity\extensions')
        }
        [pscustomobject]@{
            Key = 'cursor'
            DisplayName = 'Cursor'
            ExtensionsRoot = (Join-Path $UserHome '.cursor\extensions')
        }
        [pscustomobject]@{
            Key = 'vscode'
            DisplayName = 'Visual Studio Code'
            ExtensionsRoot = (Join-Path $UserHome '.vscode\extensions')
        }
    ) | Sort-Object Key
}

function Get-CodexNavigationDetectedHosts {
    param(
        [string]$UserHome = $env:USERPROFILE
    )

    return Get-CodexNavigationKnownHosts -UserHome $UserHome | Where-Object {
        Test-Path $_.ExtensionsRoot
    } | Sort-Object Key
}

function Get-CodexNavigationHostCodexExtensions {
    param(
        [Parameter(Mandatory = $true)]
        [string]$ExtensionsRoot
    )

    if (-not (Test-Path $ExtensionsRoot)) {
        return @()
    }

    return Get-ChildItem -LiteralPath $ExtensionsRoot -Directory |
        Where-Object { $_.Name -like 'openai.chatgpt-*' } |
        Sort-Object Name
}

function Get-CodexNavigationInstalledHelperVersions {
    param(
        [Parameter(Mandatory = $true)]
        [string]$ExtensionsRoot,
        [string]$ExtensionPrefix = 'local-private.codex-user-message-navigation-enabler-'
    )

    if (-not (Test-Path $ExtensionsRoot)) {
        return @()
    }

    return Get-ChildItem -LiteralPath $ExtensionsRoot -Directory |
        Where-Object { $_.Name -like ($ExtensionPrefix + '*') } |
        Sort-Object Name |
        ForEach-Object { $_.Name.Substring($ExtensionPrefix.Length) }
}

function Resolve-CodexNavigationTargetSelection {
    param(
        [string[]]$RequestedTargets = @('all'),
        [object[]]$DetectedHosts = @(),
        [bool]$DesktopAvailable = $false
    )

    $normalized = @($RequestedTargets | ForEach-Object { $_.Trim().ToLowerInvariant() } | Where-Object { $_.Length -gt 0 })
    if ($normalized.Count -eq 0) {
        $normalized = @('all')
    }

    $availableHostKeys = @($DetectedHosts | ForEach-Object { [string]$_.Key } | Sort-Object -Unique)
    $includeDesktop = $false
    $selectedHosts = New-Object System.Collections.Generic.List[string]

    if ($normalized -contains 'all') {
        foreach ($hostKey in $availableHostKeys) {
            $selectedHosts.Add($hostKey)
        }
        if ($DesktopAvailable) {
            $includeDesktop = $true
        }
    } else {
        foreach ($target in ($normalized | Sort-Object -Unique)) {
            if ($target -eq 'desktop') {
                if (-not $DesktopAvailable) {
                    throw 'Desktop target was requested, but Codex desktop was not detected.'
                }
                $includeDesktop = $true
                continue
            }
            if ($availableHostKeys -notcontains $target) {
                throw "Requested target '$target' is not available on this machine."
            }
            $selectedHosts.Add($target)
        }
    }

    return [pscustomobject]@{
        HostKeys = @($selectedHosts.ToArray() | Sort-Object -Unique)
        IncludeDesktop = $includeDesktop
    }
}

function Expand-CodexNavigationVsix {
    param(
        [Parameter(Mandatory = $true)]
        [string]$VsixPath
    )

    if (-not (Test-Path $VsixPath)) {
        throw "VSIX was not found at $VsixPath"
    }

    $root = Join-Path ([System.IO.Path]::GetTempPath()) ('codex-nav-vsix-' + [guid]::NewGuid().ToString('N'))
    $extractPath = Join-Path $root 'extract'
    New-Item -ItemType Directory -Path $extractPath -Force | Out-Null

    try {
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        [System.IO.Compression.ZipFile]::ExtractToDirectory($VsixPath, $extractPath)
        $extensionPath = Join-Path $extractPath 'extension'
        if (-not (Test-Path $extensionPath)) {
            throw "VSIX at $VsixPath does not contain an extension/ folder."
        }
        return [pscustomobject]@{
            CleanupRoot = $root
            ExtensionPath = $extensionPath
        }
    } catch {
        Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
        throw
    }
}

function Install-CodexNavigationUnpackedExtensionToRoot {
    param(
        [Parameter(Mandatory = $true)]
        [string]$ExtensionSourcePath,
        [Parameter(Mandatory = $true)]
        [string]$ExtensionsRoot
    )

    $identity = Get-CodexNavigationExtensionIdentity -ExtensionSourcePath $ExtensionSourcePath
    $targetPath = Join-Path $ExtensionsRoot $identity.DirectoryName
    $prefix = $identity.Publisher + '.' + $identity.Name + '-'

    New-Item -ItemType Directory -Path $ExtensionsRoot -Force | Out-Null

    Get-ChildItem -LiteralPath $ExtensionsRoot -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -like ($prefix + '*') } |
        ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force }

    Copy-Item -LiteralPath $ExtensionSourcePath -Destination $targetPath -Recurse -Force

    if (-not (Test-Path $targetPath)) {
        throw "Failed to install extension into $targetPath"
    }

    return [pscustomobject]@{
        DirectoryName = $identity.DirectoryName
        ExtensionId = $identity.ExtensionId
        TargetPath = $targetPath
        Version = $identity.Version
    }
}

function Find-CodexNavigationNodeCommand {
    $node = Get-Command node -ErrorAction SilentlyContinue
    if ($null -ne $node) {
        return $node.Source
    }
    return $null
}

function Get-CodexNavigationDataRoot {
    param(
        [string]$LocalAppData = $env:LOCALAPPDATA
    )

    if ([string]::IsNullOrWhiteSpace($LocalAppData)) {
        throw 'LOCALAPPDATA is unavailable.'
    }

    $path = Join-Path $LocalAppData 'codex-user-message-navigation-enabler'
    New-Item -ItemType Directory -Path $path -Force | Out-Null
    return $path
}

function Get-CodexNavigationDesktopInfo {
    param(
        [string]$LocalAppData = $env:LOCALAPPDATA
    )

    if ([string]::IsNullOrWhiteSpace($LocalAppData)) {
        return $null
    }

    $package = Get-AppxPackage OpenAI.Codex | Sort-Object Version -Descending | Select-Object -First 1
    if ($null -eq $package) {
        return $null
    }

    $packageFullName = [string]$package.PackageFullName
    $sourceAppRoot = Join-Path ([string]$package.InstallLocation) 'app'
    $mirrorAppRoot = Join-Path $LocalAppData ('codex-plusplus\store-apps\' + $packageFullName + '\app')
    $appAsarPath = Join-Path $mirrorAppRoot 'resources\app.asar'
    $launcherPath = Join-Path $LocalAppData 'Microsoft\WindowsApps\codex-plusplus-codex.cmd'

    return [pscustomobject]@{
        AppAsarPath = $appAsarPath
        LauncherPath = $launcherPath
        MirrorAppRoot = $mirrorAppRoot
        PackageFullName = $packageFullName
        SourceAppRoot = $sourceAppRoot
        Version = ([string]$package.Version)
    }
}

function Sync-CodexNavigationDesktopMirror {
    param(
        [Parameter(Mandatory = $true)]
        [object]$DesktopInfo
    )

    $mirrorAsarPath = Join-Path $DesktopInfo.MirrorAppRoot 'resources\app.asar'
    if (Test-Path $mirrorAsarPath) {
        return $mirrorAsarPath
    }

    New-Item -ItemType Directory -Path $DesktopInfo.MirrorAppRoot -Force | Out-Null
    & robocopy $DesktopInfo.SourceAppRoot $DesktopInfo.MirrorAppRoot /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "robocopy failed while creating the desktop mirror. Exit code: $LASTEXITCODE"
    }
    if (-not (Test-Path $mirrorAsarPath)) {
        throw "Desktop mirror did not produce $mirrorAsarPath"
    }
    return $mirrorAsarPath
}

function Update-CodexNavigationDesktopLauncher {
    param(
        [Parameter(Mandatory = $true)]
        [object]$DesktopInfo
    )

    $exePath = Join-Path $DesktopInfo.MirrorAppRoot 'Codex.exe'
    if (-not (Test-Path $exePath)) {
        throw "Mirrored Codex.exe was not found at $exePath"
    }

    $desired = "@echo off`r`nstart `"`" `"$exePath`" %*`r`n"
    Set-Content -LiteralPath $DesktopInfo.LauncherPath -Value $desired -Encoding Ascii
    return $DesktopInfo.LauncherPath
}

function Invoke-CodexNavigationImmediateHostPatch {
    param(
        [Parameter(Mandatory = $true)]
        [string]$NodeCommand,
        [Parameter(Mandatory = $true)]
        [string]$RepoRoot,
        [Parameter(Mandatory = $true)]
        [string]$ExtensionsRoot,
        [Parameter(Mandatory = $true)]
        [string]$BackupRootPath
    )

    $scriptPath = Join-Path $RepoRoot 'scripts\patch-installed-codex.js'
    foreach ($codexExtension in (Get-CodexNavigationHostCodexExtensions -ExtensionsRoot $ExtensionsRoot)) {
        $output = & $NodeCommand $scriptPath $codexExtension.FullName $BackupRootPath 2>&1
        if ($LASTEXITCODE -ne 0) {
            $details = (($output | ForEach-Object { $_.ToString().TrimEnd() }) -join ' ').Trim()
            if ([string]::IsNullOrWhiteSpace($details)) {
                throw "Immediate IDE patch failed for $($codexExtension.FullName)"
            }
            throw "Immediate IDE patch failed for $($codexExtension.FullName). $details"
        }
    }
}

function Invoke-CodexNavigationImmediateDesktopPatch {
    param(
        [Parameter(Mandatory = $true)]
        [string]$NodeCommand,
        [Parameter(Mandatory = $true)]
        [string]$RepoRoot,
        [Parameter(Mandatory = $true)]
        [object]$DesktopInfo,
        [Parameter(Mandatory = $true)]
        [string]$BackupRootPath
    )

    $scriptPath = Join-Path $RepoRoot 'scripts\patch-codex-desktop.js'
    Sync-CodexNavigationDesktopMirror -DesktopInfo $DesktopInfo | Out-Null
    Update-CodexNavigationDesktopLauncher -DesktopInfo $DesktopInfo | Out-Null
    $output = & $NodeCommand $scriptPath $DesktopInfo.AppAsarPath $BackupRootPath $DesktopInfo.Version 2>&1
    if ($LASTEXITCODE -ne 0) {
        $details = (($output | ForEach-Object { $_.ToString().TrimEnd() }) -join ' ').Trim()
        if ([string]::IsNullOrWhiteSpace($details)) {
            throw "Immediate desktop patch failed for $($DesktopInfo.AppAsarPath)"
        }
        throw "Immediate desktop patch failed for $($DesktopInfo.AppAsarPath). $details"
    }
}

Export-ModuleMember -Function `
    Expand-CodexNavigationVsix, `
    Find-CodexNavigationNodeCommand, `
    Get-CodexNavigationDataRoot, `
    Get-CodexNavigationDesktopInfo, `
    Get-CodexNavigationDetectedHosts, `
    Get-CodexNavigationExtensionIdentity, `
    Get-CodexNavigationHostCodexExtensions, `
    Get-CodexNavigationInstalledHelperVersions, `
    Get-CodexNavigationKnownHosts, `
    Install-CodexNavigationUnpackedExtensionToRoot, `
    Invoke-CodexNavigationImmediateDesktopPatch, `
    Invoke-CodexNavigationImmediateHostPatch, `
    Resolve-CodexNavigationTargetSelection, `
    Sync-CodexNavigationDesktopMirror, `
    Update-CodexNavigationDesktopLauncher
