"use strict";

const { createNodeFileSystem } = require("../dist/core/patcher");
const { createDesktopNavigationPatchService } = require("../dist/desktop/service");

async function main() {
    const [appAsarPath, backupRootPath, version = "manual"] = process.argv.slice(2);
    if (appAsarPath == null || backupRootPath == null) {
        throw new Error("Usage: node patch-codex-desktop.js <app-asar-path> <backup-root-path> [codex-version]");
    }

    const service = createDesktopNavigationPatchService({
        backupRootPath,
        fs: createNodeFileSystem(),
    });
    const inspection = await service.inspect({
        appAsarPath,
        extensionId: "openai.codex-desktop",
        extensionPath: appAsarPath,
        productId: "openai.codex-desktop",
        version,
    });
    if (inspection.kind === "patched-by-us" || inspection.kind === "enabled") {
        process.stdout.write(`${JSON.stringify({ status: inspection.kind, version, summary: inspection.summary }, null, 2)}\n`);
        return;
    }
    if (inspection.kind !== "patchable") {
        throw new Error(`Desktop Codex is in unsafe state "${inspection.kind}": ${inspection.summary}`);
    }
    const result = await service.apply({
        appAsarPath,
        extensionId: "openai.codex-desktop",
        extensionPath: appAsarPath,
        productId: "openai.codex-desktop",
        version,
    });
    process.stdout.write(`${JSON.stringify({ status: "patched", version: result.version, manifestPaths: result.manifestPaths }, null, 2)}\n`);
}

main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
});
