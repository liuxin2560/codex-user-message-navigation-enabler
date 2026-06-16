"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const patcher_1 = require("./core/patcher");
const controller_1 = require("./vscode/controller");
const locator_1 = require("./vscode/locator");
const service_1 = require("./vscode/service");
const controller_2 = require("./desktop/controller");
const locator_2 = require("./desktop/locator");
const service_2 = require("./desktop/service");
const state_1 = require("./vscode/state");
function readConfig() {
    const config = vscode.workspace.getConfiguration();
    return {
        checkOnStartup: config.get("codexNavigation.checkOnStartup", true),
        autoEnableAfterCodexUpdate: config.get("codexNavigation.autoEnableAfterCodexUpdate", true),
        notifyAfterCodexUpdate: config.get("codexNavigation.notifyAfterCodexUpdate", true),
        periodicCheckMinutes: Math.max(1, config.get("codexNavigation.periodicCheckMinutes", 5)),
    };
}
async function activate(context) {
    const output = vscode.window.createOutputChannel("Codex Navigation Patch");
    context.subscriptions.push(output);
    const fileSystem = (0, patcher_1.createNodeFileSystem)();
    const state = (0, state_1.createNavigationStateStore)(context);
    const locator = (0, locator_1.createCodexLocator)({
        fs: fileSystem,
        output,
    });
    const service = (0, service_1.createNavigationPatchService)({
        backupRootPath: state.getBackupRootPath(),
        codexExtensionId: "openai.chatgpt",
        fs: fileSystem,
    });
    const controller = (0, controller_1.createActivationController)({
        config: readConfig(),
        locator,
        service,
        state,
        ui: {
            appendLine(message) {
                output.appendLine(message);
            },
            async reloadWindow() {
                await vscode.commands.executeCommand("workbench.action.reloadWindow");
            },
            async showErrorMessage(message) {
                await vscode.window.showErrorMessage(message);
            },
            async showInformationMessage(message, ...actions) {
                return vscode.window.showInformationMessage(message, ...actions);
            },
            async showWarningMessage(message, ...actions) {
                return vscode.window.showWarningMessage(message, ...actions);
            },
        },
    });
    const desktopLocator = (0, locator_2.createDesktopCodexLocator)({
        fs: fileSystem,
        output,
    });
    const desktopService = (0, service_2.createDesktopNavigationPatchService)({
        backupRootPath: state.getDesktopBackupRootPath(),
        fs: fileSystem,
    });
    const desktopController = (0, controller_2.createDesktopActivationController)({
        config: readConfig(),
        locator: desktopLocator,
        service: desktopService,
        state,
        ui: {
            appendLine(message) {
                output.appendLine(message);
            },
            async showErrorMessage(message) {
                await vscode.window.showErrorMessage(message);
            },
            async showInformationMessage(message, ...actions) {
                return vscode.window.showInformationMessage(message, ...actions);
            },
            async showWarningMessage(message, ...actions) {
                return vscode.window.showWarningMessage(message, ...actions);
            },
        },
    });
    const wrapCommand = (handler) => async () => {
        try {
            await handler();
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            output.appendLine(`Codex Navigation command failed: ${message}`);
            await vscode.window.showErrorMessage(`Codex Navigation: ${message}`);
        }
    };
    context.subscriptions.push(vscode.commands.registerCommand("codexNavigation.status", wrapCommand(() => controller.showStatus())), vscode.commands.registerCommand("codexNavigation.enableAndReload", wrapCommand(() => controller.enableAndReload())), vscode.commands.registerCommand("codexNavigation.restoreAndReload", wrapCommand(() => controller.restoreAndReload())), vscode.commands.registerCommand("codexNavigation.showDiagnostics", wrapCommand(() => controller.showDiagnostics())), vscode.commands.registerCommand("codexNavigation.dryRun", wrapCommand(() => controller.dryRun())), vscode.commands.registerCommand("codexNavigation.desktopStatus", wrapCommand(() => desktopController.showStatus())), vscode.commands.registerCommand("codexNavigation.enableDesktop", wrapCommand(() => desktopController.enable())), vscode.commands.registerCommand("codexNavigation.restoreDesktop", wrapCommand(() => desktopController.restore())), vscode.commands.registerCommand("codexNavigation.showDesktopDiagnostics", wrapCommand(() => desktopController.showDiagnostics())), vscode.extensions.onDidChange(() => {
        void controller.onStartup().catch((error) => {
            output.appendLine(`Codex Navigation startup check after extension change failed: ${String(error)}`);
        });
        void desktopController.onStartup().catch((error) => {
            output.appendLine(`Codex Navigation Desktop startup check after extension change failed: ${String(error)}`);
        });
    }));
    const periodicCheck = setInterval(() => {
        void controller.onStartup().catch((error) => {
            output.appendLine(`Codex Navigation periodic check failed: ${String(error)}`);
        });
        void desktopController.onStartup().catch((error) => {
            output.appendLine(`Codex Navigation Desktop periodic check failed: ${String(error)}`);
        });
    }, readConfig().periodicCheckMinutes * 60 * 1000);
    context.subscriptions.push({ dispose: () => clearInterval(periodicCheck) });
    await vscode.workspace.fs.createDirectory(context.globalStorageUri);
    try {
        await controller.onStartup();
    }
    catch (error) {
        output.appendLine(`Codex Navigation startup check failed: ${String(error)}`);
    }
    try {
        await desktopController.onStartup();
    }
    catch (error) {
        output.appendLine(`Codex Navigation Desktop startup check failed: ${String(error)}`);
    }
}
function deactivate() { }
