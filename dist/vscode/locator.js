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
exports.createCodexLocator = createCodexLocator;
const node_path_1 = require("node:path");
const vscode = __importStar(require("vscode"));
const CODEX_EXTENSION_ID = "openai.chatgpt";
const TARGETS = [
    {
        label: "thread conversation gate",
        patchRuleId: "native-user-message-navigation-gate-v1",
        pattern: /^local-conversation-thread-.*\.js$/,
    },
    {
        label: "sidebar navigation rail visibility",
        patchRuleId: "sidebar-user-message-navigation-visibility-v1",
        pattern: /^thread-user-message-navigation-rail-.*\.js$/,
    },
];
function createCodexLocator(options) {
    return {
        async findCodexInstallation() {
            const extension = vscode.extensions.getExtension(CODEX_EXTENSION_ID);
            if (extension == null) {
                options.output.appendLine("Codex Navigation: openai.chatgpt is not installed in this extension host.");
                return null;
            }
            const assetsPath = (0, node_path_1.join)(extension.extensionPath, "webview", "assets");
            let names;
            try {
                names = await options.fs.readDir(assetsPath);
            }
            catch (error) {
                options.output.appendLine(`Codex Navigation: failed to read Codex asset directory at ${assetsPath}: ${String(error)}`);
                return null;
            }
            const targets = [];
            const missingTargetLabels = [];
            for (const descriptor of TARGETS) {
                const matches = names.filter((name) => descriptor.pattern.test(name)).sort();
                if (matches.length > 1) {
                    options.output.appendLine(`Codex Navigation: expected exactly one ${descriptor.label} asset, found ${matches.length}.`);
                    return null;
                }
                const fileName = matches[0];
                if (fileName == null) {
                    missingTargetLabels.push(descriptor.label);
                    continue;
                }
                targets.push({
                    label: descriptor.label,
                    patchRuleId: descriptor.patchRuleId,
                    targetFilePath: (0, node_path_1.join)(assetsPath, fileName),
                    targetRelativePath: `webview/assets/${fileName}`,
                });
            }
            return {
                extensionId: extension.id,
                version: extension.packageJSON.version,
                extensionPath: extension.extensionPath,
                missingTargetLabels,
                targets,
            };
        },
    };
}
