"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDesktopNavigationPatchService = createDesktopNavigationPatchService;
const node_child_process_1 = require("node:child_process");
const node_fs_1 = require("node:fs/promises");
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const node_util_1 = require("node:util");
const hash_1 = require("../core/hash");
const patchRules_1 = require("../core/patchRules");
const execFile = (0, node_util_1.promisify)(node_child_process_1.execFile);
const DESKTOP_PRODUCT_ID = "openai.codex-desktop";
const DESKTOP_LEGACY_TARGET_LABEL = "desktop conversation navigation rail";
const DESKTOP_LEGACY_TARGET_PATTERN = /^local-conversation-thread-.*\.js$/;
const DESKTOP_LEGACY_PATCH_RULE_ID = "desktop-user-message-navigation-rail-v1";
const DESKTOP_THREAD_TARGET_LABEL = "desktop thread navigation gate";
const DESKTOP_THREAD_TARGET_PATTERN = /^local-conversation-thread-.*\.js$/;
const DESKTOP_THREAD_PATCH_RULE_ID = "native-user-message-navigation-gate-v1";
const DESKTOP_RAIL_TARGET_LABEL = "desktop thread navigation rail";
const DESKTOP_RAIL_TARGET_PATTERN = /^thread-user-message-navigation-rail-.*\.js$/;
const DESKTOP_RAIL_PATCH_RULE_ID = "desktop-native-user-message-navigation-legacy-ui-v1";
async function runAsar(args) {
    if (process.platform === "win32") {
        await execFile("cmd.exe", ["/d", "/s", "/c", "npx", "--yes", "asar", ...args], {
            maxBuffer: 32 * 1024 * 1024,
            windowsHide: true,
        });
        return;
    }
    await execFile("npx", ["--yes", "asar", ...args], {
        maxBuffer: 32 * 1024 * 1024,
        windowsHide: true,
    });
}
async function withExtractedAsar(appAsarPath, worker) {
    const root = await (0, node_fs_1.mkdtemp)((0, node_path_1.join)((0, node_os_1.tmpdir)(), "codex-desktop-patch-"));
    const extractPath = (0, node_path_1.join)(root, "extract");
    try {
        await runAsar(["extract", appAsarPath, extractPath]);
        return await worker({ extractPath, root });
    }
    finally {
        await (0, node_fs_1.rm)(root, { recursive: true, force: true });
    }
}
async function findSingleTarget(assetsPath, descriptor) {
    const matches = (await (0, node_fs_1.readdir)(assetsPath)).filter((name) => descriptor.pattern.test(name)).sort();
    if (matches.length !== 1) {
        throw new Error(`Expected exactly one ${descriptor.label} asset, found ${matches.length}.`);
    }
    const fileName = matches[0];
    return {
        label: descriptor.label,
        patchRuleId: descriptor.patchRuleId,
        targetFilePath: (0, node_path_1.join)(assetsPath, fileName),
        targetRelativePath: `webview/assets/${fileName}`,
    };
}
async function findDesktopTargets(extractPath) {
    const assetsPath = (0, node_path_1.join)(extractPath, "webview", "assets");
    const threadTarget = await findSingleTarget(assetsPath, {
        label: DESKTOP_THREAD_TARGET_LABEL,
        patchRuleId: DESKTOP_THREAD_PATCH_RULE_ID,
        pattern: DESKTOP_THREAD_TARGET_PATTERN,
    });
    const railMatches = (await (0, node_fs_1.readdir)(assetsPath)).filter((name) => DESKTOP_RAIL_TARGET_PATTERN.test(name)).sort();
    if (railMatches.length === 0) {
        return [
            {
                label: DESKTOP_LEGACY_TARGET_LABEL,
                patchRuleId: DESKTOP_LEGACY_PATCH_RULE_ID,
                targetFilePath: threadTarget.targetFilePath,
                targetRelativePath: threadTarget.targetRelativePath,
            },
        ];
    }
    if (railMatches.length !== 1) {
        throw new Error(`Expected exactly one ${DESKTOP_RAIL_TARGET_LABEL} asset, found ${railMatches.length}.`);
    }
    const railFileName = railMatches[0];
    return [
        threadTarget,
        {
            label: DESKTOP_RAIL_TARGET_LABEL,
            patchRuleId: DESKTOP_RAIL_PATCH_RULE_ID,
            targetFilePath: (0, node_path_1.join)(assetsPath, railFileName),
            targetRelativePath: `webview/assets/${railFileName}`,
        },
    ];
}
function normalizeTargetRelativePaths(manifest) {
    if (Array.isArray(manifest?.targetRelativePaths)) {
        return [...manifest.targetRelativePaths].sort();
    }
    if (typeof manifest?.targetRelativePath === "string") {
        return [manifest.targetRelativePath];
    }
    return [];
}
async function findMatchingManifest(options, installation, targets, currentAsarSha256) {
    let names;
    try {
        names = await options.fs.readDir(options.backupRootPath);
    }
    catch {
        return null;
    }
    const expectedTargets = targets.map((target) => target.targetRelativePath).sort();
    for (const name of names) {
        if (!name.endsWith(".manifest.json")) {
            continue;
        }
        try {
            const manifestPath = (0, node_path_1.join)(options.backupRootPath, name);
            const manifest = JSON.parse(await options.fs.readFile(manifestPath));
            const manifestTargets = normalizeTargetRelativePaths(manifest);
            if (manifest.productId === DESKTOP_PRODUCT_ID &&
                manifest.codexVersion === installation.version &&
                manifest.patchedSha256 === currentAsarSha256 &&
                manifestTargets.length === expectedTargets.length &&
                manifestTargets.every((target, index) => target === expectedTargets[index])) {
                return { manifest, manifestPath };
            }
        }
        catch {
            // Ignore malformed manifest files.
        }
    }
    return null;
}
function buildStorageFileNames(options, version, originalSha256) {
    const baseName = (0, node_path_1.basename)(options.appAsarPath);
    const stableId = `${version}-${originalSha256.slice(0, 12)}`;
    return {
        backupFilePath: (0, node_path_1.join)(options.backupRootPath, `${baseName}.${stableId}.backup.asar`),
        manifestPath: (0, node_path_1.join)(options.backupRootPath, `${baseName}.${stableId}.manifest.json`),
    };
}
async function inspectExtractedTargets(options, installation, extractPath, currentAsarSha256) {
    const targets = await findDesktopTargets(extractPath);
    const unknownReasons = [];
    const unavailableLabels = [];
    let patchableCount = 0;
    for (const target of targets) {
        const rule = (0, patchRules_1.getPatchRule)(target.patchRuleId);
        const source = await options.fs.readFile(target.targetFilePath);
        const inspection = rule.inspect(source);
        switch (inspection.state) {
            case "unknown":
                unknownReasons.push(...inspection.reasons.map((reason) => `${target.label}: ${reason}`));
                break;
            case "not-available":
                unavailableLabels.push(target.label);
                break;
            case "patchable":
                patchableCount += 1;
                break;
            case "enabled":
                break;
        }
    }
    if (unknownReasons.length > 0) {
        return {
            kind: "unknown",
            version: installation.version,
            summary: "The desktop Codex asset structure did not match the expected safe patch shape.",
            reasons: unknownReasons,
        };
    }
    if (unavailableLabels.length > 0) {
        return {
            kind: "not-available",
            version: installation.version,
            summary: `This desktop Codex build is missing native navigation support for: ${unavailableLabels.join(", ")}.`,
        };
    }
    if (patchableCount > 0) {
        return {
            kind: "patchable",
            version: installation.version,
            summary: "The desktop Codex thread view is compatible, but the navigation rail is not enabled yet.",
        };
    }
    const match = await findMatchingManifest(options, installation, targets, currentAsarSha256);
    if (match != null) {
        return {
            kind: "patched-by-us",
            version: installation.version,
            summary: "The helper extension has already enabled the desktop navigation rail.",
            manifestPaths: [match.manifestPath],
        };
    }
    return {
        kind: "enabled",
        version: installation.version,
        summary: "The desktop navigation rail is already enabled.",
    };
}
function createDesktopNavigationPatchService(options) {
    async function inspect(installation) {
        const currentAsar = await (0, node_fs_1.readFile)(installation.appAsarPath);
        const currentAsarSha256 = (0, hash_1.sha256)(currentAsar);
        return withExtractedAsar(installation.appAsarPath, async ({ extractPath }) => inspectExtractedTargets(options, installation, extractPath, currentAsarSha256));
    }
    return {
        apply: async (installation) => {
            const originalAsar = await (0, node_fs_1.readFile)(installation.appAsarPath);
            const originalSha256 = (0, hash_1.sha256)(originalAsar);
            return withExtractedAsar(installation.appAsarPath, async ({ extractPath, root }) => {
                const targets = await findDesktopTargets(extractPath);
                const statusBefore = await inspectExtractedTargets(options, installation, extractPath, originalSha256);
                if (statusBefore.kind === "patched-by-us") {
                    return {
                        manifestPaths: statusBefore.manifestPaths,
                        version: installation.version,
                    };
                }
                if (statusBefore.kind === "enabled") {
                    return {
                        manifestPaths: [],
                        version: installation.version,
                    };
                }
                if (statusBefore.kind !== "patchable") {
                    throw new Error(`Refusing to patch desktop Codex because it is in state "${statusBefore.kind}".`);
                }
                for (const target of targets) {
                    const rule = (0, patchRules_1.getPatchRule)(target.patchRuleId);
                    const sourceBefore = await options.fs.readFile(target.targetFilePath);
                    const inspectionBefore = rule.inspect(sourceBefore);
                    if (inspectionBefore.state === "enabled") {
                        continue;
                    }
                    if (inspectionBefore.state !== "patchable") {
                        throw new Error(`Refusing to patch ${target.label} because it is in state "${inspectionBefore.state}".`);
                    }
                    const patchedSource = rule.apply(sourceBefore);
                    await options.fs.writeFile(target.targetFilePath, patchedSource);
                    const writtenSource = await options.fs.readFile(target.targetFilePath);
                    if (rule.inspect(writtenSource).state !== "enabled") {
                        throw new Error(`Desktop target ${target.label} failed post-patch verification.`);
                    }
                }
                const packedAsarPath = (0, node_path_1.join)(root, "patched.asar");
                await runAsar(["pack", extractPath, packedAsarPath]);
                const patchedAsar = await (0, node_fs_1.readFile)(packedAsarPath);
                const patchedSha256 = (0, hash_1.sha256)(patchedAsar);
                const { backupFilePath, manifestPath } = buildStorageFileNames({
                    appAsarPath: installation.appAsarPath,
                    backupRootPath: options.backupRootPath,
                }, installation.version, originalSha256);
                const manifest = {
                    appliedAtIso: new Date().toISOString(),
                    backupFilePath,
                    codexVersion: installation.version,
                    originalSha256,
                    patchedSha256,
                    patchRuleId: targets.length === 1 ? targets[0].patchRuleId : "desktop-user-message-navigation-bundle-v2",
                    productId: DESKTOP_PRODUCT_ID,
                    schemaVersion: 2,
                    targetRelativePaths: targets.map((target) => target.targetRelativePath).sort(),
                };
                await options.fs.mkdir(options.backupRootPath);
                await (0, node_fs_1.writeFile)(backupFilePath, originalAsar);
                try {
                    await (0, node_fs_1.writeFile)(installation.appAsarPath, patchedAsar);
                    const finalAsar = await (0, node_fs_1.readFile)(installation.appAsarPath);
                    const finalSha256 = (0, hash_1.sha256)(finalAsar);
                    if (finalSha256 !== patchedSha256) {
                        throw new Error("Desktop app.asar hash verification failed after write.");
                    }
                    const statusAfter = await withExtractedAsar(installation.appAsarPath, async ({ extractPath: verifyPath }) => inspectExtractedTargets(options, installation, verifyPath, finalSha256));
                    if (statusAfter.kind !== "enabled") {
                        throw new Error("Desktop app.asar content verification failed after write.");
                    }
                    await options.fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
                    return {
                        manifestPaths: [manifestPath],
                        version: installation.version,
                    };
                }
                catch (error) {
                    await (0, node_fs_1.writeFile)(installation.appAsarPath, originalAsar);
                    throw error;
                }
            });
        },
        dryRun: inspect,
        inspect,
        restore: async (installation, manifestPaths) => {
            for (const manifestPath of manifestPaths) {
                const manifest = JSON.parse(await options.fs.readFile(manifestPath));
                const currentAsar = await (0, node_fs_1.readFile)(installation.appAsarPath);
                if ((0, hash_1.sha256)(currentAsar) !== manifest.patchedSha256) {
                    throw new Error("Refusing to restore because the desktop app no longer matches the recorded patched hash.");
                }
                const backupAsar = await (0, node_fs_1.readFile)(manifest.backupFilePath);
                if ((0, hash_1.sha256)(backupAsar) !== manifest.originalSha256) {
                    throw new Error("Refusing to restore because the desktop backup hash does not match the manifest.");
                }
                await (0, node_fs_1.writeFile)(installation.appAsarPath, backupAsar);
                const restoredAsar = await (0, node_fs_1.readFile)(installation.appAsarPath);
                if ((0, hash_1.sha256)(restoredAsar) !== manifest.originalSha256) {
                    throw new Error("Desktop app.asar failed post-restore verification.");
                }
            }
            return {
                version: installation.version,
            };
        },
    };
}
