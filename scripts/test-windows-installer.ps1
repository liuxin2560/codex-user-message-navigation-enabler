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

function Test-DetectedHosts {
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ("codex-nav-hosts-" + [guid]::NewGuid().ToString('N'))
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
    $root = Join-Path ([System.IO.Path]::GetTempPath()) ("codex-nav-copy-" + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $root | Out-Null
    try {
        $source = Join-Path $root 'source'
        $extensionsRoot = Join-Path $root 'extensions'
        New-Item -ItemType Directory -Path $source, $extensionsRoot | Out-Null

        Set-Content -LiteralPath (Join-Path $source 'package.json') -Value @'
{
  "name": "codex-user-message-navigation-enabler",
  "publisher": "local-private",
  "version": "9.9.9"
}
'@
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

Test-ResolveTargetSelection
Test-DetectedHosts
Test-InstallUnpackedExtensionToRoot

Write-Output '{"status":"passed"}'
