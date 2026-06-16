"use strict";

const assert = require("node:assert/strict");
const { createActivationController } = require("../dist/vscode/controller");

async function main() {
    let applyCount = 0;
    let reloadCount = 0;
    let storedManifests = [];
    const messages = [];
    const controller = createActivationController({
        config: {
            autoEnableAfterCodexUpdate: true,
            checkOnStartup: true,
            notifyAfterCodexUpdate: true,
        },
        locator: {
            async findCodexInstallation() {
                return { extensionId: "openai.chatgpt", version: "test-update", targets: [] };
            },
        },
        service: {
            async apply() {
                applyCount += 1;
                return { manifestPaths: ["manifest-a", "manifest-b"], version: "test-update" };
            },
            async inspect() {
                return { kind: "patchable", version: "test-update", summary: "update replaced patch" };
            },
        },
        state: {
            async setManifestPaths(paths) {
                storedManifests = paths;
            },
        },
        ui: {
            appendLine(message) {
                messages.push(message);
            },
            async reloadWindow() {
                reloadCount += 1;
            },
            async showInformationMessage() {
                return undefined;
            },
            async showWarningMessage() {
                return undefined;
            },
        },
    });

    await controller.onStartup();
    assert.equal(applyCount, 1);
    assert.deepEqual(storedManifests, ["manifest-a", "manifest-b"]);
    assert.equal(reloadCount, 0, "automatic repair must not force a disruptive reload");
    assert.ok(messages.some((message) => message.includes("automatically re-enabled")));
    process.stdout.write('{"status":"passed","autoApply":true,"forcedReload":false}\n');
}

main().catch((error) => {
    process.stderr.write(`${error.stack ?? error}\n`);
    process.exitCode = 1;
});
