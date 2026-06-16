"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createActivationController = createActivationController;
const ENABLE_ACTION = "Enable And Reload";
const RELOAD_ACTION = "Reload Window";
const IGNORE_ACTION = "Ignore This Version";
const DETAILS_ACTION = "View Details";
function formatUnknownMessage(status) {
    return `${status.summary} ${status.reasons.join(" ")}`.trim();
}
function createActivationController(deps) {
    let checkPromise = null;
    let lastUnknownSignature = null;
    async function locateInstalledCodex() {
        const installation = await deps.locator.findCodexInstallation();
        if (installation == null) {
            deps.ui.appendLine("Codex Navigation: Codex extension is not installed in this extension host.");
            return null;
        }
        return installation;
    }
    async function inspectCurrentStatus() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return null;
        }
        return deps.service.inspect(installation);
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
                await deps.state.setManifestPaths(result.manifestPaths);
                deps.ui.appendLine(`Codex Navigation: automatically re-enabled navigation for Codex ${status.version}.`);
                void deps.ui.showInformationMessage(`Codex Navigation: automatically re-enabled the navigation rail after Codex ${status.version} was installed. Reload this window to use it.`, RELOAD_ACTION, DETAILS_ACTION).then(async (action) => {
                    if (action === RELOAD_ACTION) {
                        await deps.ui.reloadWindow();
                    }
                    else if (action === DETAILS_ACTION) {
                        deps.ui.appendLine(`Codex Navigation: ${status.summary}`);
                    }
                });
                return;
            }
            if (!deps.config.notifyAfterCodexUpdate) {
                return;
            }
            if (await deps.state.isVersionIgnored(status.version)) {
                return;
            }
            const action = await deps.ui.showInformationMessage(`Codex ${status.version} includes the native user-message navigation rail, but it is not enabled yet.`, ENABLE_ACTION, IGNORE_ACTION, DETAILS_ACTION);
            if (action === ENABLE_ACTION) {
                await enableAndReload();
            }
            else if (action === IGNORE_ACTION) {
                await deps.state.ignoreVersion(status.version);
            }
            else if (action === DETAILS_ACTION) {
                deps.ui.appendLine(`Codex Navigation: ${status.summary}`);
            }
            return;
        }
        if (status.kind === "unknown") {
            const signature = `${status.version}:${status.reasons.join("|")}`;
            if (signature === lastUnknownSignature) {
                deps.ui.appendLine(`Codex Navigation: unchanged unsafe Codex structure for ${status.version}; patch remains disabled.`);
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
    async function enableAndReload() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        const result = await deps.service.apply(installation);
        await deps.state.setManifestPaths(result.manifestPaths);
        await deps.ui.reloadWindow();
    }
    async function restoreAndReload() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        let manifestPaths = await deps.state.getManifestPaths();
        if (manifestPaths.length === 0) {
            const status = await deps.service.inspect(installation);
            if (status.kind === "patched-by-us") {
                manifestPaths = status.manifestPaths;
            }
        }
        if (manifestPaths.length === 0) {
            await deps.ui.showErrorMessage("Codex Navigation: No stored patch manifest was found to restore.");
            return;
        }
        await deps.service.restore(installation, manifestPaths);
        await deps.state.setManifestPaths([]);
        await deps.ui.reloadWindow();
    }
    async function showStatus() {
        const status = await inspectCurrentStatus();
        if (status == null) {
            return;
        }
        if (status.kind === "unknown") {
            await deps.ui.showWarningMessage(formatUnknownMessage(status));
            return;
        }
        await deps.ui.showInformationMessage(`Codex Navigation: ${status.summary}`);
    }
    async function showDiagnostics() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        const status = await deps.service.dryRun(installation);
        deps.ui.appendLine(`Codex Navigation diagnostics for ${installation.version}: ${JSON.stringify(status, null, 2)}`);
        await showStatus();
    }
    async function dryRun() {
        const installation = await locateInstalledCodex();
        if (installation == null) {
            return;
        }
        const status = await deps.service.dryRun(installation);
        deps.ui.appendLine(`Codex Navigation dry run: ${JSON.stringify(status, null, 2)}`);
    }
    return {
        dryRun,
        enableAndReload,
        onStartup,
        restoreAndReload,
        showDiagnostics,
        showStatus,
    };
}
