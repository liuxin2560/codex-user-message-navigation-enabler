"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createNodeFileSystem = createNodeFileSystem;
exports.applyNavigationPatch = applyNavigationPatch;
exports.restoreNavigationPatch = restoreNavigationPatch;
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const hash_1 = require("./hash");
const patchRules_1 = require("./patchRules");
function createNodeFileSystem() {
    return {
        async mkdir(path) {
            await (0, promises_1.mkdir)(path, { recursive: true });
        },
        async readFile(path) {
            return (0, promises_1.readFile)(path, "utf8");
        },
        async readDir(path) {
            return (0, promises_1.readdir)(path);
        },
        async writeFile(path, content) {
            await (0, promises_1.writeFile)(path, content, "utf8");
        },
    };
}
function buildStorageFileNames(options, originalSha256) {
    const baseName = (0, node_path_1.basename)(options.targetFilePath);
    const stableId = `${options.codexVersion}-${originalSha256.slice(0, 12)}`;
    return {
        backupFilePath: (0, node_path_1.join)(options.backupRootPath, `${baseName}.${stableId}.backup.js`),
        manifestPath: (0, node_path_1.join)(options.backupRootPath, `${baseName}.${stableId}.manifest.json`),
    };
}
async function applyNavigationPatch(options) {
    const rule = (0, patchRules_1.getPatchRule)(options.patchRuleId);
    const originalSource = await options.fs.readFile(options.targetFilePath);
    const inspection = rule.inspect(originalSource);
    if (inspection.state !== "patchable") {
        throw new Error(`Refusing to patch asset in state "${inspection.state}".`);
    }
    const originalSha256 = (0, hash_1.sha256)(originalSource);
    const patchedSource = rule.apply(originalSource);
    const patchedSha256 = (0, hash_1.sha256)(patchedSource);
    const { backupFilePath, manifestPath } = buildStorageFileNames(options, originalSha256);
    const manifest = {
        schemaVersion: 1,
        patchRuleId: options.patchRuleId,
        codexExtensionId: options.codexExtensionId,
        codexVersion: options.codexVersion,
        targetRelativePath: options.targetRelativePath,
        backupFilePath,
        originalSha256,
        patchedSha256,
        appliedAtIso: options.appliedAtIso,
    };
    await options.fs.mkdir(options.backupRootPath);
    await options.fs.writeFile(backupFilePath, originalSource);
    try {
        await options.fs.writeFile(options.targetFilePath, patchedSource);
        const writtenSource = await options.fs.readFile(options.targetFilePath);
        const writtenInspection = rule.inspect(writtenSource);
        if (writtenInspection.state !== "enabled" || (0, hash_1.sha256)(writtenSource) !== patchedSha256) {
            throw new Error("Post-write verification failed.");
        }
        await options.fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    }
    catch (error) {
        await options.fs.writeFile(options.targetFilePath, originalSource);
        throw error;
    }
    return {
        status: "patched",
        manifest,
        manifestPath,
    };
}
async function restoreNavigationPatch(options) {
    const manifest = JSON.parse(await options.fs.readFile(options.manifestPath));
    const currentSource = await options.fs.readFile(options.targetFilePath);
    if ((0, hash_1.sha256)(currentSource) !== manifest.patchedSha256) {
        throw new Error("Refusing to restore because the target file no longer matches the recorded patched hash.");
    }
    const backupSource = await options.fs.readFile(manifest.backupFilePath);
    if ((0, hash_1.sha256)(backupSource) !== manifest.originalSha256) {
        throw new Error("Refusing to restore because the backup content hash does not match the manifest.");
    }
    await options.fs.writeFile(options.targetFilePath, backupSource);
    const restoredSource = await options.fs.readFile(options.targetFilePath);
    if ((0, hash_1.sha256)(restoredSource) !== manifest.originalSha256) {
        throw new Error("Post-restore verification failed.");
    }
    return {
        status: "restored",
        manifest,
    };
}
