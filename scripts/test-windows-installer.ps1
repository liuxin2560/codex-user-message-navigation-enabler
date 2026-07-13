$ErrorActionPreference = 'Stop'

$modulePath = Join-Path $PSScriptRoot 'windows-installer.psm1'
Import-Module $modulePath -Force

function Assert-True {
    param(
        [bool]$Condition,
        [string]$Message
    )

    if (-not $Condition) {
        throw $Message
    }
}

function Assert-Equal {
    param(
        $Actual,
        $Expected,
        [string]$Message
    )

    if ($Actual -ne $Expected) {
        throw "$Message`nExpected: $Expected`nActual: $Actual"
    }
}

function Test-ResolveTargetSelection {
    $selection = Resolve-CodexNavigationTargetSelection `
        -RequestedTargets @('all') `
        -DetectedHosts @(
            [pscustomobject]@{ Key = 'vscode' },
            [pscustomobject]@{ Key = 'antigravity2' }
        ) `
        -DesktopAvailable $true

    Assert-Equal ($selection.HostKeys -join ',') 'antigravity2,vscode' 'all should select every detected host'
    Assert-True $selection.IncludeDesktop 'all should include desktop when available'

    $selection = Resolve-CodexNavigationTargetSelection `
        -RequestedTargets @('desktop', 'vscode') `
        -DetectedHosts @(
            [pscustomobject]@{ Key = 'vscode' }
        ) `
        -DesktopAvailable $true

    Assert-Equal ($selection.HostKeys -join ',') 'vscode' 'specific host selection should keep requested host'
    Assert-True $selection.IncludeDesktop 'explicit desktop target should be preserved'
}

function Test-ResolveRemoteSelection {
    $selection = Resolve-CodexNavigationRemoteSelection -RequestedRemoteHosts @('auto') -ConfiguredAliases @('cluster', 'h20-czy-container')
    Assert-Equal ($selection -join ',') 'cluster,h20-czy-container' 'auto should select configured aliases'

    $selection = Resolve-CodexNavigationRemoteSelection -RequestedRemoteHosts @('none') -ConfiguredAliases @('cluster')
    Assert-Equal $selection.Count 0 'none should disable remote selection'

    $selection = Resolve-CodexNavigationRemoteSelection -RequestedRemoteHosts @('cluster', 'custom-host') -ConfiguredAliases @('cluster')
    Assert-Equal ($selection -join ',') 'cluster,custom-host' 'explicit remote aliases should be preserved'
}

function Test-SshAliasParsing {
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ('codex-nav-ssh-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path (Join-Path $root '.ssh') -Force | Out-Null
    try {
        Set-Content -LiteralPath (Join-Path $root '.ssh\config') -Value @"
Host cluster h20-czy-container
    HostName example.com

Host *.example
    User root

Host !ignored github.com
    HostName github.com
"@
        $aliases = @(Get-CodexNavigationSshConfigAliases -UserHome $root)
        Assert-Equal ($aliases -join ',') 'cluster,h20-czy-container,github.com' 'ssh parser should keep concrete aliases and skip wildcards'
    }
    finally {
        Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Test-InvokeProcessFiltersKnownHostWarning {
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ('codex-nav-proc-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $root | Out-Null
    try {
        $scriptPath = Join-Path $root 'emit-warning.ps1'
        Set-Content -LiteralPath $scriptPath -Value @"
[Console]::Error.WriteLine(""Warning: Permanently added 'h20-czy-container.local' (ED25519) to the list of known hosts."")
Write-Output 'ok'
"@
        $result = Invoke-CodexNavigationProcess -Command (Get-Command powershell).Source -Arguments @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $scriptPath)
        Assert-Equal $result.ExitCode 0 'process wrapper should preserve successful exit code'
        Assert-Equal ($result.Lines -join ',') 'ok' 'process wrapper should filter the known-host warning and keep normal output'
    }
    finally {
        Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Test-DetectedHosts {
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ('codex-nav-hosts-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $root | Out-Null
    try {
        New-Item -ItemType Directory -Path (Join-Path $root '.vscode\extensions') -Force | Out-Null
        New-Item -ItemType Directory -Path (Join-Path $root '.antigravity\extensions') -Force | Out-Null

        $hosts = Get-CodexNavigationDetectedHosts -UserHome $root
        Assert-Equal ($hosts.Key -join ',') 'antigravity2,vscode' 'detected hosts should include known extension roots'
    }
    finally {
        Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Test-InstallUnpackedExtensionToRoot {
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ('codex-nav-copy-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $root | Out-Null
    try {
        $source = Join-Path $root 'source'
        $extensionsRoot = Join-Path $root 'extensions'
        New-Item -ItemType Directory -Path $source, $extensionsRoot | Out-Null

        Set-Content -LiteralPath (Join-Path $source 'package.json') -Value @"
{
  "name": "codex-user-message-navigation-enabler",
  "publisher": "local-private",
  "version": "9.9.9"
}
"@
        Set-Content -LiteralPath (Join-Path $source 'readme.md') -Value 'hello'
        New-Item -ItemType Directory -Path (Join-Path $extensionsRoot 'local-private.codex-user-message-navigation-enabler-0.1.0') | Out-Null

        $result = Install-CodexNavigationUnpackedExtensionToRoot -ExtensionSourcePath $source -ExtensionsRoot $extensionsRoot

        Assert-True (Test-Path $result.TargetPath) 'installed extension folder should exist'
        Assert-Equal (Split-Path $result.TargetPath -Leaf) 'local-private.codex-user-message-navigation-enabler-9.9.9' 'installed folder name should match package identity'
        Assert-True (-not (Test-Path (Join-Path $extensionsRoot 'local-private.codex-user-message-navigation-enabler-0.1.0'))) 'older helper versions should be removed'
        Assert-True (Test-Path (Join-Path $result.TargetPath 'readme.md')) 'extension payload should be copied'
    }
    finally {
        Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Test-UpdateDesktopShortcuts {
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ('codex-nav-shortcuts-' + [guid]::NewGuid().ToString('N'))
    $roamingAppData = Join-Path $root 'Roaming'
    $startMenu = Join-Path $roamingAppData 'Microsoft\Windows\Start Menu\Programs'
    $taskbar = Join-Path $roamingAppData 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar'
    $oldAppRoot = Join-Path $root 'codex-plusplus\store-apps\old\app'
    $newAppRoot = Join-Path $root 'codex-plusplus\store-apps\new\app'
    New-Item -ItemType Directory -Path $startMenu, $taskbar, $oldAppRoot, $newAppRoot -Force | Out-Null
    Set-Content -LiteralPath (Join-Path $oldAppRoot 'ChatGPT.exe') -Value 'old'
    Set-Content -LiteralPath (Join-Path $newAppRoot 'ChatGPT.exe') -Value 'new'

    try {
        $shell = New-Object -ComObject WScript.Shell
        foreach ($relativePath in @(
            'Microsoft\Windows\Start Menu\Programs\Codex++.lnk',
            'Microsoft\Windows\Start Menu\Programs\Codex.lnk',
            'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Codex.lnk'
        )) {
            $shortcutPath = Join-Path $roamingAppData $relativePath
            $shortcut = $shell.CreateShortcut($shortcutPath)
            $shortcut.TargetPath = Join-Path $oldAppRoot 'ChatGPT.exe'
            $shortcut.WorkingDirectory = $oldAppRoot
            $shortcut.IconLocation = (Join-Path $oldAppRoot 'ChatGPT.exe') + ',0'
            $shortcut.Save()
        }

        $info = [pscustomobject]@{ MirrorAppRoot = $newAppRoot }
        $result = Update-CodexNavigationDesktopShortcuts -DesktopInfo $info -RoamingAppData $roamingAppData

        Assert-Equal $result.UpdatedCount 3 'all existing Codex++ shortcuts should be updated'
        foreach ($relativePath in @(
            'Microsoft\Windows\Start Menu\Programs\Codex++.lnk',
            'Microsoft\Windows\Start Menu\Programs\Codex.lnk',
            'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Codex.lnk'
        )) {
            $shortcut = $shell.CreateShortcut((Join-Path $roamingAppData $relativePath))
            Assert-Equal $shortcut.TargetPath (Join-Path $newAppRoot 'ChatGPT.exe') "shortcut target should be updated for $relativePath"
            Assert-Equal $shortcut.WorkingDirectory $newAppRoot "shortcut working directory should be updated for $relativePath"
            Assert-Equal $shortcut.IconLocation ((Join-Path $newAppRoot 'ChatGPT.exe') + ',0') "shortcut icon should be updated for $relativePath"
        }
    }
    finally {
        Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Test-ResolveExtensionSourcePrefersRepo {
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ('codex-nav-source-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $root | Out-Null
    try {
        $repoRoot = Join-Path $root 'repo'
        New-Item -ItemType Directory -Path (Join-Path $repoRoot 'dist') -Force | Out-Null
        Set-Content -LiteralPath (Join-Path $repoRoot 'package.json') -Value @"
{
  "name": "codex-user-message-navigation-enabler",
  "publisher": "local-private",
  "version": "9.9.9"
}
"@
        Set-Content -LiteralPath (Join-Path $repoRoot 'dist\extension.js') -Value 'module.exports = {}'

        $resolved = Resolve-CodexNavigationExtensionSource -RepoRoot $repoRoot -RequestedVsixPath ''
        Assert-Equal $resolved.Mode 'repo' 'repo source should be preferred when dist payload is present'
        Assert-Equal $resolved.ExtensionPath $repoRoot 'repo mode should point at the current repo root'
    }
    finally {
        Remove-Item -LiteralPath $root -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Test-RegisterRemoteExtensionCleanup {
    $scriptPath = Join-Path $PSScriptRoot 'test-register-remote-extension.js'
    $output = & (Get-Command node).Source $scriptPath 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "remote registration cleanup test failed. $((@($output) | ForEach-Object { $_.ToString().TrimEnd() }) -join ' ')"
    }
}

Test-ResolveTargetSelection
Test-ResolveRemoteSelection
Test-SshAliasParsing
Test-DetectedHosts
Test-InstallUnpackedExtensionToRoot
Test-UpdateDesktopShortcuts
Test-ResolveExtensionSourcePrefersRepo
Test-RegisterRemoteExtensionCleanup

Write-Output '{"status":"passed"}'
