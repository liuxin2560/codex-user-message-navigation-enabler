# Codex User Message Navigation Enabler

Windows helper for enabling a right-side user-message navigation rail in Codex.

The most important current use case is **Codex Desktop on Windows**. IDE plugin support is still in this repository, but if you only want the Codex Desktop feature on another machine, use the desktop-only command below.

## Desktop-Only Quick Start

Open PowerShell in this repository and run:

```powershell
.\install.ps1 -Targets desktop -RemoteHosts none
```

Then fully quit and reopen Codex Desktop.

This command:

- detects the installed Windows Codex Desktop package
- creates a writable mirror under `%LOCALAPPDATA%\codex-plusplus\store-apps`
- patches the mirrored `app.asar`
- creates or updates the canonical launcher at `%LOCALAPPDATA%\Microsoft\WindowsApps\codex-plusplus-codex.cmd`
- also keeps the compatibility launcher at `%LOCALAPPDATA%\codex-plusplus\codex-plusplus-codex.cmd`
- updates existing Codex++ taskbar and Start Menu shortcuts to the current mirrored `ChatGPT.exe`
- skips VS Code, Cursor, Antigravity, Remote SSH, and all IDE extension hosts

After installation, launch Codex Desktop through the generated launcher:

```powershell
& "$env:LOCALAPPDATA\Microsoft\WindowsApps\codex-plusplus-codex.cmd"
```

The installer always detects the newest installed official Codex Desktop package. You do not need to edit a version number in a shortcut. If a previously pinned Codex++ icon still opens an older build, run the install command again; the installer rewrites the pinned shortcut target and refreshes the Start Menu entry.

For a Chinese step-by-step desktop-only guide, see [DESKTOP_ONLY_ZH.md](https://github.com/liuxin2560/codex-user-message-navigation-enabler/blob/main/DESKTOP_ONLY_ZH.md).

## What The Desktop Patch Adds

In long Codex Desktop conversations, the patch adds a narrow right-side rail:

- click the small arrow to open the user-message list
- the opened list centers around the user message nearest to the current scroll position
- the nearest user message is highlighted
- clicking a list row scrolls the conversation to that message
- the list closes only when you click outside the navigation UI or press Escape
- the open state survives Codex UI re-renders, so normal mouse movement or scrolling inside the list should not collapse it

The patch is intentionally conservative. It checks the minified Codex asset shape before writing anything and refuses unknown structures instead of blindly modifying files.

## Requirements

- Windows
- PowerShell
- Node.js available as `node`
- Codex Desktop installed
- Git, only if you clone the repository directly

Check Node:

```powershell
node --version
```

## Install From GitHub On Another Windows Machine

```powershell
git clone git@github.com:liuxin2560/codex-user-message-navigation-enabler.git
cd codex-user-message-navigation-enabler
.\install.ps1 -Targets desktop -RemoteHosts none
```

If SSH access to GitHub is not configured on that machine, use the HTTPS clone URL from GitHub instead.

## Check Desktop Status

```powershell
.\status.ps1 -RemoteHosts none
```

Look for the `Codex Desktop` section. It prints:

- detected Codex Desktop version
- mirrored app path
- patched `app.asar` path
- canonical launcher path
- updated Codex++ shortcut targets

The status script also prints IDE sections because the repository still supports IDE targets, but they are not needed for desktop-only installation.

## Restore / Remove

`uninstall.ps1` removes helper extensions from IDE hosts. It does **not** automatically restore a patched Desktop `app.asar`.

For Desktop, the practical rollback path is:

1. Close Codex Desktop.
2. Delete the mirrored package directory under `%LOCALAPPDATA%\codex-plusplus\store-apps`.
3. Delete `%LOCALAPPDATA%\Microsoft\WindowsApps\codex-plusplus-codex.cmd` and `%LOCALAPPDATA%\codex-plusplus\codex-plusplus-codex.cmd`.
4. Start the official Codex Desktop app normally.

Backups and manifests created by the patcher live under:

```text
%LOCALAPPDATA%\codex-user-message-navigation-enabler\desktop-backups
```

## Full Installer Modes

The repository can also install the helper into supported IDE extension hosts. That is not required for desktop-only use.

Install all detected local IDEs, Codex Desktop, and reachable SSH remotes:

```powershell
.\install.ps1
```

Install only selected targets:

```powershell
.\install.ps1 -Targets vscode,desktop -RemoteHosts cluster
```

Skip all remote hosts:

```powershell
.\install.ps1 -Targets desktop -RemoteHosts none
```

Supported local target names:

- `desktop`
- `vscode`
- `cursor`
- `antigravity-ide`
- `antigravity2`
- `all`

Remote host selection:

- `-RemoteHosts auto` scans concrete aliases from `~/.ssh/config`
- `-RemoteHosts none` disables remote installation
- `-RemoteHosts cluster,h20-czy-container` selects explicit SSH aliases

## Build Artifacts

Rebuild the VSIX:

```powershell
npm run package:vsix
```

Create a Windows release zip:

```powershell
npm run package:release
```

The release zip is written to:

```text
release\codex-navigation-win-v<version>.zip
```

## Repository Layout

- `install.ps1` - main Windows installer
- `status.ps1` - reports detected local, remote, and desktop targets
- `uninstall.ps1` - removes helper extensions from IDE targets
- `DESKTOP_ONLY_ZH.md` - Chinese desktop-only installation guide
- `scripts/windows-installer.psm1` - shared PowerShell installer logic
- `scripts/patch-codex-desktop.js` - immediate Codex Desktop patcher
- `dist/core/desktopNativeRailPatchRule.js` - Codex Desktop rail patch rule
- `dist/desktop/service.js` - Desktop `app.asar` patch/backup/restore service
- `scripts/verify-desktop-legacy-navigation-browser.js` - browser-level regression check for the desktop navigation UI

## Safety Notes

- The patch writes to a mirrored Codex Desktop app under `%LOCALAPPDATA%`, not directly to `C:\Program Files\WindowsApps`.
- Unknown Codex Desktop asset structures are refused.
- Codex Desktop updates can require re-running the installer.
- The current desktop patch has been verified against the compatible `26.616` and `26.707` desktop asset shapes. Newer desktop builds may need a new safe patch rule if their internal bundle shape changes.
