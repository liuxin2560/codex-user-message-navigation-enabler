"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDesktopActivationController = createDesktopActivationController;
const ENABLE_ACTION = "Enable Desktop Patch";
const IGNORE_ACTION = "Ignore This Version";
const DETAILS_ACTION = "View Details";
function formatUnknownMessage(status) {
    return `${status.summary} ${status.reasons.join(" ")}`.trim();
}
function createDesktopActivationController(deps) {
    let checkPromise = null;
    let lastUnknownSignature = null;
    async function locateInstalledCodex() {
        const installation = await deps.locator.findCodexInstallation();
        if (installation == null) {
            deps.ui.appendLine("Codex Navigation Desktop: desktop Codex app is not available in this extension host.");
            return null;
        }
        return installation;
    }
    async function runStartupCheck() {
        if (!deps.config.checkOnStartup) {
            return;
        }
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        const status = await deps.service.inspect(installation);
        if (status.kind !== "unknown") {
            lastUnknownSignature = null;
        }
        if (status.kind === "patchable") {
            if (deps.config.autoEnableAfterCodexUpdate) {
                const result = await deps.service.apply(installation);
                await deps.state.setDesktopManifestPaths(result.manifestPaths);
                deps.ui.appendLine(`Codex Navigation Desktop: automatically re-enabled navigation for desktop Codex ${status.version}.`);
                void deps.ui.showInformationMessage(`Codex Navigation Desktop: automatically re-enabled the desktop navigation rail after Codex ${status.version} was installed. Restart the Codex desktop app to use it.`, DETAILS_ACTION).then((action) => {
                    if (action === DETAILS_ACTION) {
                        deps.ui.appendLine(`Codex Navigation Desktop: ${status.summary}`);
                    }
                });
                return;
            }
            if (!deps.config.notifyAfterCodexUpdate) {
                return;
            }
            if (await deps.state.isDesktopVersionIgnored(status.version)) {
                return;
            }
            const action = await deps.ui.showInformationMessage(`Desktop Codex ${status.version} can be safely patched to enable the right-side conversation rail.`, ENABLE_ACTION, IGNORE_ACTION, DETAILS_ACTION);
            if (action === ENABLE_ACTION) {
                await enable();
            }
            else if (action === IGNORE_ACTION) {
                await deps.state.ignoreDesktopVersion(status.version);
            }
            else if (action === DETAILS_ACTION) {
                deps.ui.appendLine(`Codex Navigation Desktop: ${status.summary}`);
            }
            return;
        }
        if (status.kind === "unknown") {
            const signature = `${status.version}:${status.reasons.join("|")}`;
            if (signature === lastUnknownSignature) {
                deps.ui.appendLine(`Codex Navigation Desktop: unchanged unsafe structure for ${status.version}; patch remains disabled.`);
                return;
            }
            lastUnknownSignature = signature;
            await deps.ui.showWarningMessage(formatUnknownMessage(status), DETAILS_ACTION);
        }
    }
    async function onStartup() {
        if (checkPromise != null) {
            return checkPromise;
        }
        checkPromise = runStartupCheck().finally(() => {
            checkPromise = null;
        });
        return checkPromise;
    }
    async function enable() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        const result = await deps.service.apply(installation);
        await deps.state.setDesktopManifestPaths(result.manifestPaths);
        await deps.ui.showInformationMessage(`Codex Navigation Desktop: patch applied for desktop Codex ${result.version}. Restart the Codex desktop app to load the new rail.`);
    }
    async function restore() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        let manifestPaths = await deps.state.getDesktopManifestPaths();
        if (manifestPaths.length === 0) {
            const status = await deps.service.inspect(installation);
            if (status.kind === "patched-by-us") {
                manifestPaths = status.manifestPaths;
            }
        }
        if (manifestPaths.length === 0) {
            await deps.ui.showErrorMessage("Codex Navigation Desktop: No stored desktop patch manifest was found to restore.");
            return;
        }
        await deps.service.restore(installation, manifestPaths);
        await deps.state.setDesktopManifestPaths([]);
        await deps.ui.showInformationMessage("Codex Navigation Desktop: the original desktop app.asar has been restored. Restart the Codex desktop app to use it.");
    }
    async function showStatus() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        const status = await deps.service.inspect(installation);
        if (status.kind === "unknown") {
            await deps.ui.showWarningMessage(formatUnknownMessage(status));
            return;
        }
        await deps.ui.showInformationMessage(`Codex Navigation Desktop: ${status.summary}`);
    }
    async function showDiagnostics() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        const status = await deps.service.dryRun(installation);
        deps.ui.appendLine(`Codex Navigation Desktop diagnostics for ${installation.version}: ${JSON.stringify(status, null, 2)}`);
        await showStatus();
    }
    return {
        enable,
        onStartup,
        restore,
        showDiagnostics,
        showStatus,
    };
}
