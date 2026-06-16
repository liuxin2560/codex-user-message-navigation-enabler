# Codex User Message Navigation Enabler

Windows distribution for the right-side Codex conversation navigation rail.

This repository packages the current working Windows solution so other people can use it directly from GitHub without hand-patching files.

## What It Does

- Installs the helper extension into detected IDE hosts.
- Supports precise target selection when you only want some hosts.
- Keeps Codex webview rails on the right side with hover previews.
- Mirrors and patches the Windows Codex desktop app.
- Re-applies compatible patches after Codex updates.
- Refuses to patch unknown asset structures.

## Supported Windows Targets

- `vscode` -> `~/.vscode/extensions`
- `cursor` -> `~/.cursor/extensions`
- `antigravity-ide` -> `~/.antigravity-ide/extensions`
- `antigravity2` -> `~/.antigravity/extensions`
- `desktop` -> Windows Codex desktop mirror under `LOCALAPPDATA\codex-plusplus\store-apps`

## Quick Start

From the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1
```

Default behavior:

- installs the helper into every detected local IDE host
- includes Codex desktop when it is installed
- immediately patches IDE Codex assets and desktop when `node` is available
- otherwise installs the helper and lets the helper finish patching on the next IDE launch

Immediate patching is best-effort. If one detected IDE still has an older or incompatible Codex asset layout, the installer keeps going, installs the helper, and reports that host as a warning instead of failing the whole run.

## Install Only Specific Targets

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\install.ps1 -Targets vscode,desktop
```

Examples:

```powershell
.\install.ps1 -Targets antigravity2
.\install.ps1 -Targets cursor,vscode
.\install.ps1 -Targets desktop
```

## Check Status

```powershell
.\status.ps1
```

This prints:

- detected IDE hosts
- installed helper versions
- detected Codex extension folders
- Codex desktop mirror and launcher status
- whether `node` is available for immediate patching

## Remove the Helper

```powershell
.\uninstall.ps1
```

Or remove only selected targets:

```powershell
.\uninstall.ps1 -Targets vscode,antigravity2
```

Note: uninstall currently removes the helper extension from IDE hosts. It does not automatically restore the already-patched desktop `app.asar`.

## Build Release Artifacts

Rebuild the VSIX:

```powershell
npm run package:vsix
```

Create the GitHub-friendly Windows release zip:

```powershell
npm run package:release
```

That produces:

- `release/codex-navigation-win-v<version>.zip`

## Repo Layout

- `install.ps1`  
  Main entry point for Windows users.
- `status.ps1`  
  Reports detected targets and current installation state.
- `uninstall.ps1`  
  Removes helper extensions from selected IDE hosts.
- `scripts/windows-installer.psm1`  
  Shared PowerShell installer logic.
- `scripts/patch-installed-codex.js`  
  Immediate IDE Codex asset patcher.
- `scripts/patch-codex-desktop.js`  
  Immediate Windows desktop patcher.
- `MAINTENANCE_ZH.md`  
  Chinese maintenance notes.

## Notes

- This repository currently targets Windows only.
- `node` is recommended for immediate patching during install.
- If `node` is missing, installing the helper is still enough for future self-repair once one supported IDE host starts.
