"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createNavigationPatchService = createNavigationPatchService;
const node_path_1 = require("node:path");
const hash_1 = require("../core/hash");
const patcher_1 = require("../core/patcher");
const patchRules_1 = require("../core/patchRules");
async function findMatchingManifest(options, installation, target, patchedSha256) {
    let names;
    try {
        names = await options.fs.readDir(options.backupRootPath);
    }
    catch {
        return null;
    }
    for (const name of names) {
        if (!name.endsWith(".manifest.json")) {
            continue;
        }
        try {
            const manifestPath = (0, node_path_1.join)(options.backupRootPath, name);
            const manifest = JSON.parse(await options.fs.readFile(manifestPath));
            if (manifest.codexExtensionId === installation.extensionId &&
                manifest.codexVersion === installation.version &&
                manifest.targetRelativePath === target.targetRelativePath &&
                manifest.patchedSha256 === patchedSha256) {
                return { manifest, manifestPath };
            }
        }
        catch {
            // Ignore malformed manifest files in storage and keep scanning.
        }
    }
    return null;
}
function mapInspectionToTargetStatus(target, inspection) {
    switch (inspection.state) {
        case "patchable":
            return {
                kind: "patchable-target",
                label: target.label,
            };
        case "enabled":
            return {
                kind: "enabled-target",
                label: target.label,
            };
        case "not-available":
            return {
                kind: "not-available-target",
                label: target.label,
            };
        case "unknown":
            return {
                kind: "unknown-target",
                label: target.label,
                reasons: inspection.reasons,
            };
    }
}
function createNavigationPatchService(options) {
    async function inspectTarget(installation, target) {
        const rule = (0, patchRules_1.getPatchRule)(target.patchRuleId);
        const source = await options.fs.readFile(target.targetFilePath);
        const inspection = rule.inspect(source);
        if (inspection.state !== "enabled") {
            return mapInspectionToTargetStatus(target, inspection);
        }
        const match = await findMatchingManifest(options, installation, target, (0, hash_1.sha256)(source));
        if (match != null) {
            return {
                kind: "patched-by-us-target",
                label: target.label,
                manifestPath: match.manifestPath,
            };
        }
        return mapInspectionToTargetStatus(target, inspection);
    }
    async function inspect(installation) {
        if (installation.targets.length === 0 || installation.missingTargetLabels.length > 0) {
            return {
                kind: "not-available",
                version: installation.version,
                summary: `This Codex build is missing required assets: ${installation.missingTargetLabels.join(", ")}.`,
            };
        }
        const targetStatuses = [];
        for (const target of installation.targets) {
            targetStatuses.push(await inspectTarget(installation, target));
        }
        const unknownTargets = targetStatuses.filter((status) => status.kind === "unknown-target");
        if (unknownTargets.length > 0) {
            return {
                kind: "unknown",
                version: installation.version,
                summary: "The Codex asset structure did not match the expected safe patch shape.",
                reasons: unknownTargets.flatMap((status) => status.reasons.map((reason) => `${status.label}: ${reason}`)),
            };
        }
        const unavailableTargets = targetStatuses.filter((status) => status.kind === "not-available-target");
        if (unavailableTargets.length > 0) {
            return {
                kind: "not-available",
                version: installation.version,
                summary: `This Codex build is missing native navigation support for: ${unavailableTargets.map((status) => status.label).join(", ")}.`,
            };
        }
        const patchableTargets = targetStatuses.filter((status) => status.kind === "patchable-target");
        if (patchableTargets.length > 0) {
            return {
                kind: "patchable",
                version: installation.version,
                summary: "The native navigation rail is present but one or more gates are still disabled.",
            };
        }
        const manifestPaths = targetStatuses
            .filter((status) => status.kind === "patched-by-us-target")
            .map((status) => status.manifestPath);
        if (manifestPaths.length > 0) {
            return {
                kind: "patched-by-us",
                version: installation.version,
                summary: "The helper extension has already enabled the native navigation rail.",
                manifestPaths,
            };
        }
        return {
            kind: "enabled",
            version: installation.version,
            summary: "The native navigation rail is already enabled.",
        };
    }
    return {
        async apply(installation) {
            if (installation.targets.length === 0 || installation.missingTargetLabels.length > 0) {
                throw new Error(`Cannot enable navigation for Codex ${installation.version} because required assets are missing.`);
            }
            const manifestPaths = [];
            for (const target of installation.targets) {
                const status = await inspectTarget(installation, target);
                if (status.kind === "patched-by-us-target") {
                    manifestPaths.push(status.manifestPath);
                    continue;
                }
                if (status.kind === "enabled-target") {
                    continue;
                }
                if (status.kind !== "patchable-target") {
                    throw new Error(`Refusing to patch ${target.label} because it is in state "${status.kind}".`);
                }
                const result = await (0, patcher_1.applyNavigationPatch)({
                    appliedAtIso: new Date().toISOString(),
                    backupRootPath: options.backupRootPath,
                    codexExtensionId: options.codexExtensionId,
                    codexVersion: installation.version,
                    fs: options.fs,
                    patchRuleId: target.patchRuleId,
                    targetFilePath: target.targetFilePath,
                    targetRelativePath: target.targetRelativePath,
                });
                manifestPaths.push(result.manifestPath);
            }
            return {
                manifestPaths,
                version: installation.version,
            };
        },
        async dryRun(installation) {
            return inspect(installation);
        },
        inspect,
        async restore(installation, manifestPaths) {
            for (const manifestPath of manifestPaths) {
                const manifest = JSON.parse(await options.fs.readFile(manifestPath));
                const target = installation.targets.find((candidate) => candidate.targetRelativePath === manifest.targetRelativePath);
                if (target == null) {
                    throw new Error(`Cannot restore missing target ${manifest.targetRelativePath}.`);
                }
                await (0, patcher_1.restoreNavigationPatch)({
                    fs: options.fs,
                    manifestPath,
                    targetFilePath: target.targetFilePath,
                });
            }
            return {
                version: installation.version,
            };
        },
    };
}
