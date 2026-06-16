"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { getPatchRule } = require("../dist/core/patchRules");
const gateRule = require("../dist/core/patchRule");
const sidebarRule = require("../dist/core/sidebarPatchRule");

const TARGETS = [
    [
        "native-user-message-navigation-gate-v1",
        /^local-conversation-thread-.*\.js$/,
        (source) => source.replace(gateRule.ENABLED_EXPRESSION, `c=${gateRule.TARGET_GATE_EXPRESSION}`),
    ],
    [
        "sidebar-user-message-navigation-visibility-v1",
        /^thread-user-message-navigation-rail-.*\.js$/,
        (source) => source
            .replace(sidebarRule.ENABLED_EXPRESSION, sidebarRule.TARGET_EXPRESSION)
            .replace(sidebarRule.DESIRED_TOOLTIP_SIDE, sidebarRule.LEGACY_TOOLTIP_SIDE)
            .replace(sidebarRule.DESIRED_NAV_CLASS, sidebarRule.LEGACY_NAV_CLASS)
            .replace(sidebarRule.DESIRED_TOOLTIP_ORIGIN, sidebarRule.LEGACY_TOOLTIP_ORIGIN),
    ],
];

async function findTarget(assetsPath, pattern) {
    const matches = (await fs.readdir(assetsPath)).filter((name) => pattern.test(name));
    assert.equal(matches.length, 1);
    return path.join(assetsPath, matches[0]);
}

async function main() {
    const sourcePath = process.argv[2];
    assert.ok(sourcePath, "Usage: node test-update-recovery.js <patched-codex-extension-path>");
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "codex-navigation-update-test-"));
    const extensionPath = path.join(root, "openai.chatgpt-test");
    const backupPath = path.join(root, "backups");
    const assetsPath = path.join(extensionPath, "webview", "assets");
    const sourceAssetsPath = path.join(sourcePath, "webview", "assets");
    await fs.mkdir(assetsPath, { recursive: true });
    await fs.copyFile(path.join(sourcePath, "package.json"), path.join(extensionPath, "package.json"));
    for (const [, pattern] of TARGETS) {
        const sourceTarget = await findTarget(sourceAssetsPath, pattern);
        await fs.copyFile(sourceTarget, path.join(assetsPath, path.basename(sourceTarget)));
    }

    for (const [ruleId, pattern, simulateUpdate] of TARGETS) {
        const target = await findTarget(assetsPath, pattern);
        const rule = getPatchRule(ruleId);
        const enabled = await fs.readFile(target, "utf8");
        assert.equal(rule.inspect(enabled).state, "enabled");
        const patchable = simulateUpdate(enabled);
        assert.equal(rule.inspect(patchable).state, "patchable");
        await fs.writeFile(target, patchable);
    }

    const result = spawnSync(process.execPath, [
        path.join(__dirname, "patch-installed-codex.js"),
        extensionPath,
        backupPath,
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.status, "enabled");
    assert.ok(report.results.every((item) => item.stateBefore === "patchable" && item.stateAfter === "enabled"));

    for (const [ruleId, pattern] of TARGETS) {
        const target = await findTarget(assetsPath, pattern);
        assert.equal(getPatchRule(ruleId).inspect(await fs.readFile(target, "utf8")).state, "enabled");
    }
    await fs.rm(root, { recursive: true, force: true });
    process.stdout.write(`${JSON.stringify({ status: "passed", recoveredTargets: report.results.length, cleanedUp: true }, null, 2)}\n`);
}

main().catch((error) => {
    process.stderr.write(`${error.stack ?? error}\n`);
    process.exitCode = 1;
});
