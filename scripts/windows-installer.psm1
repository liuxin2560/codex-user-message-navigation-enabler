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


function Get-CodexNavigationKnownRemoteRoots {
    return @(
        [pscustomobject]@{
            Key = 'antigravity-ide-server'
            DisplayName = 'Antigravity IDE Server'
            ExtensionsRoot = '$HOME/.antigravity-ide-server/extensions'
        }
        [pscustomobject]@{
            Key = 'antigravity-server'
            DisplayName = 'Antigravity Server'
            ExtensionsRoot = '$HOME/.antigravity-server/extensions'
        }
        [pscustomobject]@{
            Key = 'cursor-server'
            DisplayName = 'Cursor Server'
            ExtensionsRoot = '$HOME/.cursor-server/extensions'
        }
        [pscustomobject]@{
            Key = 'vscode-server'
            DisplayName = 'VS Code Server'
            ExtensionsRoot = '$HOME/.vscode-server/extensions'
        }
    ) | Sort-Object Key
}

function Get-CodexNavigationSshConfigAliases {
    param(
        [string]$UserHome = $env:USERPROFILE
    )

    $configPath = Join-Path $UserHome '.ssh\config'
    if (-not (Test-Path $configPath)) {
        return @()
    }

    $aliases = New-Object System.Collections.Generic.List[string]
    foreach ($line in (Get-Content -LiteralPath $configPath)) {
        $trimmed = $line.Trim()
        if ($trimmed.Length -eq 0 -or $trimmed.StartsWith('#')) {
            continue
        }
        if ($trimmed -notmatch '^(?i:Host)\s+(.+)$') {
            continue
        }
        foreach ($token in ($Matches[1] -split '\s+')) {
            if ([string]::IsNullOrWhiteSpace($token)) {
                continue
            }
            if ($token.StartsWith('!') -or $token.Contains('*') -or $token.Contains('?')) {
                continue
            }
            if (-not $aliases.Contains($token)) {
                $aliases.Add($token)
            }
        }
    }

    return @($aliases.ToArray())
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


function Resolve-CodexNavigationRemoteSelection {
    param(
        [string[]]$RequestedRemoteHosts = @('auto'),
        [string[]]$ConfiguredAliases = @()
    )

    $normalized = @($RequestedRemoteHosts | ForEach-Object { $_.Trim() } | Where-Object { $_.Length -gt 0 })
    if ($normalized.Count -eq 0) {
        $normalized = @('auto')
    }

    if (@($normalized | Where-Object { $_.ToLowerInvariant() -eq 'none' }).Count -gt 0) {
        return @()
    }

    $selected = New-Object System.Collections.Generic.List[string]
    if (@($normalized | Where-Object { $_.ToLowerInvariant() -eq 'auto' }).Count -gt 0) {
        foreach ($alias in $ConfiguredAliases) {
            if (-not $selected.Contains($alias)) {
                $selected.Add($alias)
            }
        }
        return @($selected.ToArray())
    }

    foreach ($alias in $normalized) {
        if (-not $selected.Contains($alias)) {
            $selected.Add($alias)
        }
    }

    return @($selected.ToArray())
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

function Get-CodexNavigationRemoteTransferItems {
    return @(
        'dist',
        'package.json',
        'readme.md',
        'LICENSE.txt',
        'MAINTENANCE_ZH.md',
        'scripts\patch-codex-desktop.js',
        'scripts\patch-installed-codex.js',
        'scripts\register-remote-extension.js',
        'scripts\unregister-remote-extension.js'
    )
}

function Resolve-CodexNavigationExtensionSource {
    param(
        [Parameter(Mandatory = $true)]
        [string]$RepoRoot,
        [string]$RequestedVsixPath = ''
    )

    if (-not [string]::IsNullOrWhiteSpace($RequestedVsixPath)) {
        $expanded = Expand-CodexNavigationVsix -VsixPath $RequestedVsixPath
        return [pscustomobject]@{
            Mode = 'vsix'
            CleanupRoot = $expanded.CleanupRoot
            ExtensionPath = $expanded.ExtensionPath
        }
    }

    $repoPackageJson = Join-Path $RepoRoot 'package.json'
    $repoExtensionEntry = Join-Path $RepoRoot 'dist\extension.js'
    if ((Test-Path $repoPackageJson) -and (Test-Path $repoExtensionEntry)) {
        return [pscustomobject]@{
            Mode = 'repo'
            CleanupRoot = $null
            ExtensionPath = $RepoRoot
        }
    }

    $defaultVsixPath = Join-Path $RepoRoot 'codex-user-message-navigation-enabler.vsix'
    if (Test-Path $defaultVsixPath) {
        $expanded = Expand-CodexNavigationVsix -VsixPath $defaultVsixPath
        return [pscustomobject]@{
            Mode = 'vsix'
            CleanupRoot = $expanded.CleanupRoot
            ExtensionPath = $expanded.ExtensionPath
        }
    }

    throw "Could not resolve an extension source from repo root $RepoRoot"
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

function Find-CodexNavigationSshCommand {
    $ssh = Get-Command ssh -ErrorAction SilentlyContinue
    if ($null -ne $ssh) {
        return $ssh.Source
    }
    return $null
}

function Find-CodexNavigationScpCommand {
    $scp = Get-Command scp -ErrorAction SilentlyContinue
    if ($null -ne $scp) {
        return $scp.Source
    }
    return $null
}

function Invoke-CodexNavigationProcess {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Command,
        [string[]]$Arguments = @(),
        [switch]$AllowFailure
    )

    $stdoutPath = [System.IO.Path]::GetTempFileName()
    $stderrPath = [System.IO.Path]::GetTempFileName()
    try {
        $process = Start-Process -FilePath $Command -ArgumentList $Arguments -NoNewWindow -Wait -PassThru -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
        $lines = @()
        foreach ($pathToRead in @($stdoutPath, $stderrPath)) {
            foreach ($line in @(Get-Content -LiteralPath $pathToRead -ErrorAction SilentlyContinue)) {
                $trimmed = $line.ToString().TrimEnd()
                if ([string]::IsNullOrWhiteSpace($trimmed)) {
                    continue
                }
                if ($trimmed -match '^Warning: Permanently added .* to the list of known hosts\.$') {
                    continue
                }
                $lines += $trimmed
            }
        }

        if (-not $AllowFailure -and $process.ExitCode -ne 0) {
            $details = ($lines -join ' ').Trim()
            if ([string]::IsNullOrWhiteSpace($details)) {
                throw "Command failed: $Command $($Arguments -join ' ')"
            }
            throw "Command failed: $Command $($Arguments -join ' '). $details"
        }

        return [pscustomobject]@{
            ExitCode = $process.ExitCode
            Lines = $lines
        }
    }
    finally {
        Remove-Item -LiteralPath $stdoutPath, $stderrPath -Force -ErrorAction SilentlyContinue
    }
}

function Invoke-CodexNavigationRemoteCommand {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias,
        [Parameter(Mandatory = $true)]
        [string]$RemoteCommand,
        [switch]$AllowFailure,
        [int]$ConnectTimeoutSeconds = 5
    )

    $arguments = @(
        '-o', 'BatchMode=yes',
        '-o', 'StrictHostKeyChecking=accept-new',
        '-o', ('ConnectTimeout=' + $ConnectTimeoutSeconds),
        $Alias,
        $RemoteCommand
    )
    return Invoke-CodexNavigationProcess -Command $SshCommand -Arguments $arguments -AllowFailure:$AllowFailure
}

function Get-CodexNavigationRemoteExtensionRoots {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias
    )

    $knownRoots = @(Get-CodexNavigationKnownRemoteRoots)
    $quotedRoots = @($knownRoots | ForEach-Object { '"' + $_.ExtensionsRoot + '"' })
    $remoteCommand = 'for root in ' + ($quotedRoots -join ' ') + '; do if [ -d "$root" ]; then echo "$root"; fi; done'
    $result = Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand $remoteCommand
    $detectedPaths = @($result.Lines | Where-Object { $_.Length -gt 0 })

    return @($knownRoots | Where-Object {
        $rootSuffix = $_.ExtensionsRoot.Replace('$HOME', '')
        @($detectedPaths | Where-Object { $_.EndsWith($rootSuffix) }).Count -gt 0
    })
}

function Get-CodexNavigationRemoteDirectoryNames {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias,
        [Parameter(Mandatory = $true)]
        [string]$ExtensionsRoot,
        [Parameter(Mandatory = $true)]
        [string]$NamePattern
    )

    $remoteCommand = 'for path in ' + '"' + ($ExtensionsRoot + '/' + $NamePattern) + '"' + '; do if [ -d "$path" ]; then basename "$path"; fi; done'
    $result = Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand $remoteCommand
    $prefix = if ($NamePattern.EndsWith('*')) { $NamePattern.Substring(0, $NamePattern.Length - 1) } else { $NamePattern }
    return @($result.Lines |
        Where-Object {
            if ($NamePattern.EndsWith('*')) {
                return $_.StartsWith($prefix)
            }
            return $_ -eq $prefix
        } |
        Sort-Object)
}

function Get-CodexNavigationRemoteNodeCommand {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias
    )

    $result = Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand 'command -v node || true'
    $nodeLine = @($result.Lines | Where-Object { $_ -eq 'node' -or $_.EndsWith('/node') } | Select-Object -First 1)
    if ($nodeLine.Count -eq 0) {
        return $null
    }
    return $nodeLine[0]
}

function Copy-CodexNavigationExtensionSourceToRemote {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$ScpCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias,
        [Parameter(Mandatory = $true)]
        [string]$ExtensionSourcePath,
        [Parameter(Mandatory = $true)]
        [string]$RemoteBasePath
    )

    $remoteSourcePath = $RemoteBasePath + '/extension-src'
    Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand ('rm -rf ' + '"' + $RemoteBasePath + '"' + ' && mkdir -p ' + '"' + $remoteSourcePath + '"') | Out-Null

    foreach ($relativePath in (Get-CodexNavigationRemoteTransferItems)) {
        $localPath = Join-Path $ExtensionSourcePath $relativePath
        if (-not (Test-Path $localPath)) {
            throw "Required remote transfer item was not found: $localPath"
        }

        $relativeRemotePath = $relativePath.Replace('\', '/')
        $remoteParent = Split-Path -Path $relativeRemotePath -Parent
        $remoteDestination = if ([string]::IsNullOrWhiteSpace($remoteParent)) {
            $remoteSourcePath
        } else {
            $remoteSourcePath + '/' + $remoteParent.Replace('\', '/')
        }

        Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand ('mkdir -p ' + '"' + $remoteDestination + '"') | Out-Null
        Invoke-CodexNavigationProcess -Command $ScpCommand -Arguments @(
            '-r',
            $localPath,
            ($Alias + ':' + $remoteDestination + '/')
        ) | Out-Null
    }

    return $remoteSourcePath
}

function Install-CodexNavigationRemoteHost {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$ScpCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias,
        [Parameter(Mandatory = $true)]
        [string]$ExtensionSourcePath,
        [switch]$SkipImmediatePatch
    )

    $warnings = New-Object System.Collections.Generic.List[string]
    $identity = Get-CodexNavigationExtensionIdentity -ExtensionSourcePath $ExtensionSourcePath
    $remoteBasePath = '~/.codex-nav-tmp/' + [guid]::NewGuid().ToString('N')
    $remoteSourcePath = $null

    try {
        $roots = @(Get-CodexNavigationRemoteExtensionRoots -SshCommand $SshCommand -Alias $Alias)
    } catch {
        return [pscustomobject]@{
            alias = $Alias
            status = 'unreachable'
            remoteNode = $null
            installedRoots = @()
            warnings = @($_.Exception.Message)
        }
    }

    if ($roots.Count -eq 0) {
        return [pscustomobject]@{
            alias = $Alias
            status = 'no-supported-roots'
            remoteNode = $null
            installedRoots = @()
            warnings = @()
        }
    }

    try {
        $remoteNode = Get-CodexNavigationRemoteNodeCommand -SshCommand $SshCommand -Alias $Alias
        if ([string]::IsNullOrWhiteSpace($remoteNode)) {
            return [pscustomobject]@{
                alias = $Alias
                status = 'node-missing'
                remoteNode = $null
                installedRoots = @()
                warnings = @('Remote node command was not found.')
            }
        }

        $remoteSourcePath = Copy-CodexNavigationExtensionSourceToRemote -SshCommand $SshCommand -ScpCommand $ScpCommand -Alias $Alias -ExtensionSourcePath $ExtensionSourcePath -RemoteBasePath $remoteBasePath
        $remoteBackupRoot = '$HOME/.codex-user-message-navigation-enabler/host-backups'
        Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand ('mkdir -p ' + '"' + $remoteBackupRoot + '"') | Out-Null

        $installedRoots = @()
        foreach ($root in $roots) {
            $registerCommand = $remoteNode + ' ' + '"' + $remoteSourcePath + '/scripts/register-remote-extension.js"' + ' ' + '"' + $remoteSourcePath + '"' + ' ' + '"' + $root.ExtensionsRoot + '"'
            Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand $registerCommand | Out-Null
            $staleCleanupCommand = 'find ' + '"' + $root.ExtensionsRoot + '"' + ' -maxdepth 1 -mindepth 1 -type d -name ' + '"' + ($identity.Publisher + '.' + $identity.Name + '-*') + '"' + ' ! -name ' + '"' + $identity.DirectoryName + '"' + ' -exec rm -rf {} +'
            Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand $staleCleanupCommand | Out-Null

            $codexExtensions = @(Get-CodexNavigationRemoteDirectoryNames -SshCommand $SshCommand -Alias $Alias -ExtensionsRoot $root.ExtensionsRoot -NamePattern 'openai.chatgpt-*')
            $patchedExtensions = New-Object System.Collections.Generic.List[string]
            if (-not $SkipImmediatePatch) {
                foreach ($codexExtension in $codexExtensions) {
                    $codexPath = $root.ExtensionsRoot + '/' + $codexExtension
                    $patchCommand = $remoteNode + ' ' + '"' + $remoteSourcePath + '/scripts/patch-installed-codex.js"' + ' ' + '"' + $codexPath + '"' + ' ' + '"' + $remoteBackupRoot + '"'
                    $patchResult = Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand $patchCommand -AllowFailure
                    if ($patchResult.ExitCode -eq 0) {
                        $patchedExtensions.Add($codexExtension)
                    } else {
                        $details = ($patchResult.Lines -join ' ').Trim()
                        if ([string]::IsNullOrWhiteSpace($details)) {
                            $warnings.Add('Immediate remote patch skipped for ' + $Alias + ' / ' + $root.DisplayName + ' / ' + $codexExtension + '.')
                        } else {
                            $warnings.Add('Immediate remote patch skipped for ' + $Alias + ' / ' + $root.DisplayName + ' / ' + $codexExtension + ': ' + $details)
                        }
                    }
                }
            }

            $installedRoots += [pscustomobject]@{
                key = $root.Key
                displayName = $root.DisplayName
                extensionsRoot = $root.ExtensionsRoot
                helperPath = $root.ExtensionsRoot + '/' + $identity.DirectoryName
                codexExtensions = $codexExtensions
                patchedExtensions = @($patchedExtensions.ToArray())
            }
        }

        return [pscustomobject]@{
            alias = $Alias
            status = 'installed'
            remoteNode = $remoteNode
            installedRoots = $installedRoots
            warnings = @($warnings.ToArray())
        }
    }
    finally {
        if (-not [string]::IsNullOrWhiteSpace($remoteSourcePath)) {
            Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand ('rm -rf ' + '"' + $remoteBasePath + '"') -AllowFailure | Out-Null
        }
    }
}

function Get-CodexNavigationRemoteHostStatus {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias,
        [string]$ExtensionPrefix = 'local-private.codex-user-message-navigation-enabler-'
    )

    try {
        $roots = @(Get-CodexNavigationRemoteExtensionRoots -SshCommand $SshCommand -Alias $Alias)
    } catch {
        return [pscustomobject]@{
            alias = $Alias
            status = 'unreachable'
            remoteNode = $null
            roots = @()
            warnings = @($_.Exception.Message)
        }
    }

    if ($roots.Count -eq 0) {
        return [pscustomobject]@{
            alias = $Alias
            status = 'no-supported-roots'
            remoteNode = $null
            roots = @()
            warnings = @()
        }
    }

    $remoteNode = Get-CodexNavigationRemoteNodeCommand -SshCommand $SshCommand -Alias $Alias
    $rootStatus = foreach ($root in $roots) {
        $codexExtensions = @(Get-CodexNavigationRemoteDirectoryNames -SshCommand $SshCommand -Alias $Alias -ExtensionsRoot $root.ExtensionsRoot -NamePattern 'openai.chatgpt-*')
        $helperVersions = @(Get-CodexNavigationRemoteDirectoryNames -SshCommand $SshCommand -Alias $Alias -ExtensionsRoot $root.ExtensionsRoot -NamePattern ($ExtensionPrefix + '*') |
            Where-Object { $_.StartsWith($ExtensionPrefix) } |
            ForEach-Object { $_.Substring($ExtensionPrefix.Length) })
        [pscustomobject]@{
            key = $root.Key
            displayName = $root.DisplayName
            extensionsRoot = $root.ExtensionsRoot
            codexExtensions = $codexExtensions
            helperVersions = $helperVersions
        }
    }

    return [pscustomobject]@{
        alias = $Alias
        status = 'reachable'
        remoteNode = $remoteNode
        roots = $rootStatus
        warnings = @()
    }
}

function Uninstall-CodexNavigationRemoteHost {
    param(
        [Parameter(Mandatory = $true)]
        [string]$SshCommand,
        [Parameter(Mandatory = $true)]
        [string]$ScpCommand,
        [Parameter(Mandatory = $true)]
        [string]$Alias,
        [Parameter(Mandatory = $true)]
        [string]$ExtensionSourcePath
    )

    $warnings = New-Object System.Collections.Generic.List[string]
    $identity = Get-CodexNavigationExtensionIdentity -ExtensionSourcePath $ExtensionSourcePath
    $remoteBasePath = '~/.codex-nav-tmp/' + [guid]::NewGuid().ToString('N')
    $remoteSourcePath = $null

    try {
        $roots = @(Get-CodexNavigationRemoteExtensionRoots -SshCommand $SshCommand -Alias $Alias)
    } catch {
        return [pscustomobject]@{
            alias = $Alias
            status = 'unreachable'
            removed = @()
            warnings = @($_.Exception.Message)
        }
    }

    if ($roots.Count -eq 0) {
        return [pscustomobject]@{
            alias = $Alias
            status = 'no-supported-roots'
            removed = @()
            warnings = @()
        }
    }

    try {
        $remoteNode = Get-CodexNavigationRemoteNodeCommand -SshCommand $SshCommand -Alias $Alias
        if ([string]::IsNullOrWhiteSpace($remoteNode)) {
            return [pscustomobject]@{
                alias = $Alias
                status = 'node-missing'
                removed = @()
                warnings = @('Remote node command was not found.')
            }
        }

        $remoteSourcePath = Copy-CodexNavigationExtensionSourceToRemote -SshCommand $SshCommand -ScpCommand $ScpCommand -Alias $Alias -ExtensionSourcePath $ExtensionSourcePath -RemoteBasePath $remoteBasePath
        $removed = @()
        foreach ($root in $roots) {
            $helperDirectories = @(Get-CodexNavigationRemoteDirectoryNames -SshCommand $SshCommand -Alias $Alias -ExtensionsRoot $root.ExtensionsRoot -NamePattern ($identity.Publisher + '.' + $identity.Name + '-*'))
            foreach ($helperDirectory in $helperDirectories) {
                Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand ('rm -rf ' + '"' + ($root.ExtensionsRoot + '/' + $helperDirectory) + '"') | Out-Null
                $removed += [pscustomobject]@{
                    alias = $Alias
                    displayName = $root.DisplayName
                    path = $root.ExtensionsRoot + '/' + $helperDirectory
                }
            }

            $unregisterCommand = $remoteNode + ' ' + '"' + $remoteSourcePath + '/scripts/unregister-remote-extension.js"' + ' ' + '"' + $root.ExtensionsRoot + '"' + ' ' + '"' + $identity.ExtensionId + '"'
            $unregisterResult = Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand $unregisterCommand -AllowFailure
            if ($unregisterResult.ExitCode -ne 0) {
                $details = ($unregisterResult.Lines -join ' ').Trim()
                if ([string]::IsNullOrWhiteSpace($details)) {
                    $warnings.Add('Remote registry cleanup failed for ' + $Alias + ' / ' + $root.DisplayName + '.')
                } else {
                    $warnings.Add('Remote registry cleanup failed for ' + $Alias + ' / ' + $root.DisplayName + ': ' + $details)
                }
            }
        }

        return [pscustomobject]@{
            alias = $Alias
            status = 'uninstalled'
            removed = $removed
            warnings = @($warnings.ToArray())
        }
    }
    finally {
        if (-not [string]::IsNullOrWhiteSpace($remoteSourcePath)) {
            Invoke-CodexNavigationRemoteCommand -SshCommand $SshCommand -Alias $Alias -RemoteCommand ('rm -rf ' + '"' + $remoteBasePath + '"') -AllowFailure | Out-Null
        }
    }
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
    $legacyLauncherPath = Join-Path $LocalAppData 'codex-plusplus\codex-plusplus-codex.cmd'

    return [pscustomobject]@{
        AppAsarPath = $appAsarPath
        LegacyLauncherPath = $legacyLauncherPath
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

    $exePath = Get-CodexNavigationDesktopLaunchPath -DesktopInfo $DesktopInfo

    $desired = "@echo off`r`nstart `"`" `"$exePath`" %*`r`n"
    $launcherPaths = @($DesktopInfo.LauncherPath)
    if ($DesktopInfo.PSObject.Properties.Name -contains 'LegacyLauncherPath') {
        $launcherPaths += [string]$DesktopInfo.LegacyLauncherPath
    }

    foreach ($launcherPath in ($launcherPaths | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Sort-Object -Unique)) {
        $launcherDirectory = Split-Path -Parent $launcherPath
        New-Item -ItemType Directory -Path $launcherDirectory -Force | Out-Null
        Set-Content -LiteralPath $launcherPath -Value $desired -Encoding Ascii
    }
    return $DesktopInfo.LauncherPath
}

function Get-CodexNavigationDesktopLaunchPath {
    param(
        [Parameter(Mandatory = $true)]
        [object]$DesktopInfo
    )

    foreach ($candidateName in @('ChatGPT.exe', 'Codex.exe')) {
        $candidatePath = Join-Path $DesktopInfo.MirrorAppRoot $candidateName
        if (Test-Path -LiteralPath $candidatePath) {
            return $candidatePath
        }
    }

    throw "Mirrored Codex GUI executable was not found under $($DesktopInfo.MirrorAppRoot)"
}

function Update-CodexNavigationDesktopShortcuts {
    param(
        [Parameter(Mandatory = $true)]
        [object]$DesktopInfo,
        [string]$RoamingAppData = $env:APPDATA
    )

    if ([string]::IsNullOrWhiteSpace($RoamingAppData)) {
        return [pscustomobject]@{
            UpdatedCount = 0
            UpdatedPaths = @()
            SkippedCount = 0
        }
    }

    $exePath = Get-CodexNavigationDesktopLaunchPath -DesktopInfo $DesktopInfo

    $shortcutPaths = @(
        (Join-Path $RoamingAppData 'Microsoft\Windows\Start Menu\Programs\Codex++.lnk'),
        (Join-Path $RoamingAppData 'Microsoft\Windows\Start Menu\Programs\Codex.lnk'),
        (Join-Path $RoamingAppData 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Codex.lnk')
    )
    $updated = New-Object System.Collections.Generic.List[string]
    $skipped = New-Object System.Collections.Generic.List[string]
    $shell = New-Object -ComObject WScript.Shell

    foreach ($shortcutPath in $shortcutPaths) {
        if (-not (Test-Path -LiteralPath $shortcutPath)) {
            continue
        }

        $shortcut = $shell.CreateShortcut($shortcutPath)
        $targetPath = [string]$shortcut.TargetPath
        $normalizedTarget = $targetPath.Replace('/', '\').ToLowerInvariant()
        $shortcutName = [System.IO.Path]::GetFileName($shortcutPath)
        $isCodexPlusPlusMirror = $normalizedTarget.Contains('\codex-plusplus\store-apps\') -and ($normalizedTarget.EndsWith('\app\codex.exe') -or $normalizedTarget.EndsWith('\app\chatgpt.exe'))
        $isCodexPlusPlusLauncher = $normalizedTarget.EndsWith('\codex-plusplus\codex-plusplus-codex.cmd') -or $normalizedTarget.EndsWith('\microsoft\windowsapps\codex-plusplus-codex.cmd')
        $isOwnedShortcut = $shortcutName -ieq 'Codex++.lnk' -or $isCodexPlusPlusMirror -or $isCodexPlusPlusLauncher
        if (-not $isOwnedShortcut) {
            $skipped.Add($shortcutPath)
            continue
        }

        $shortcut.TargetPath = $exePath
        $shortcut.WorkingDirectory = $DesktopInfo.MirrorAppRoot
        $shortcut.IconLocation = $exePath + ',0'
        $shortcut.Save()
        $updated.Add($shortcutPath)
    }

    return [pscustomobject]@{
        UpdatedCount = $updated.Count
        UpdatedPaths = @($updated.ToArray())
        SkippedCount = $skipped.Count
        SkippedPaths = @($skipped.ToArray())
    }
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
    Update-CodexNavigationDesktopShortcuts -DesktopInfo $DesktopInfo | Out-Null
}

Export-ModuleMember -Function Expand-CodexNavigationVsix, Find-CodexNavigationNodeCommand, Find-CodexNavigationScpCommand, Find-CodexNavigationSshCommand, Get-CodexNavigationDataRoot, Get-CodexNavigationDesktopInfo, Get-CodexNavigationDetectedHosts, Get-CodexNavigationExtensionIdentity, Get-CodexNavigationHostCodexExtensions, Get-CodexNavigationInstalledHelperVersions, Get-CodexNavigationKnownHosts, Get-CodexNavigationKnownRemoteRoots, Get-CodexNavigationRemoteHostStatus, Get-CodexNavigationSshConfigAliases, Install-CodexNavigationRemoteHost, Install-CodexNavigationUnpackedExtensionToRoot, Invoke-CodexNavigationImmediateDesktopPatch, Invoke-CodexNavigationImmediateHostPatch, Invoke-CodexNavigationProcess, Invoke-CodexNavigationRemoteCommand, Resolve-CodexNavigationExtensionSource, Resolve-CodexNavigationRemoteSelection, Resolve-CodexNavigationTargetSelection, Sync-CodexNavigationDesktopMirror, Uninstall-CodexNavigationRemoteHost, Update-CodexNavigationDesktopLauncher, Update-CodexNavigationDesktopShortcuts
