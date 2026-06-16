"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { createNodeFileSystem, applyNavigationPatch } = require("../dist/core/patcher");
const { getPatchRule } = require("../dist/core/patchRules");
const { sha256 } = require("../dist/core/hash");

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

async function findSingleTarget(assetsPath, descriptor) {
    const names = (await fs.readdir(assetsPath)).filter((name) => descriptor.pattern.test(name));
    if (names.length !== 1) {
        throw new Error(`Expected exactly one ${descriptor.label} asset, found ${names.length}.`);
    }
    return path.join(assetsPath, names[0]);
}

async function main() {
    const [extensionPath, backupRootPath] = process.argv.slice(2);
    if (extensionPath == null || backupRootPath == null) {
        throw new Error("Usage: node patch-installed-codex.js <codex-extension-path> <backup-root-path>");
    }

    const packageJson = JSON.parse(await fs.readFile(path.join(extensionPath, "package.json"), "utf8"));
    const assetsPath = path.join(extensionPath, "webview", "assets");
    const nodeFs = createNodeFileSystem();
    const results = [];

    for (const descriptor of TARGETS) {
        const targetFilePath = await findSingleTarget(assetsPath, descriptor);
        const targetRelativePath = path.relative(extensionPath, targetFilePath).replaceAll(path.sep, "/");
        const rule = getPatchRule(descriptor.patchRuleId);
        const sourceBefore = await fs.readFile(targetFilePath, "utf8");
        const inspectionBefore = rule.inspect(sourceBefore);

        if (inspectionBefore.state === "patchable") {
            await applyNavigationPatch({
                appliedAtIso: new Date().toISOString(),
                backupRootPath,
                codexExtensionId: "openai.chatgpt",
                codexVersion: packageJson.version,
                fs: nodeFs,
                patchRuleId: descriptor.patchRuleId,
                targetFilePath,
                targetRelativePath,
            });
        } else if (inspectionBefore.state !== "enabled") {
            throw new Error(`${descriptor.label} is in unsafe state "${inspectionBefore.state}".`);
        }

        const sourceAfter = await fs.readFile(targetFilePath, "utf8");
        const inspectionAfter = rule.inspect(sourceAfter);
        if (inspectionAfter.state !== "enabled") {
            throw new Error(`${descriptor.label} failed post-patch verification.`);
        }
        results.push({
            label: descriptor.label,
            patchRuleId: descriptor.patchRuleId,
            stateBefore: inspectionBefore.state,
            stateAfter: inspectionAfter.state,
            targetFilePath,
            sha256: sha256(sourceAfter),
        });
    }

    process.stdout.write(`${JSON.stringify({
        codexVersion: packageJson.version,
        extensionPath,
        results,
        status: "enabled",
    }, null, 2)}\n`);
}

main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
});
