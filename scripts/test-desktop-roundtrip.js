"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createNodeFileSystem } = require("../dist/core/patcher");
const { createDesktopNavigationPatchService } = require("../dist/desktop/service");

async function main() {
    const sourceAsarPath = process.argv[2];
    const sourceUnpackedPath = process.argv[3] ?? `${sourceAsarPath}.unpacked`;
    assert.ok(sourceAsarPath, "Usage: node test-desktop-roundtrip.js <original-desktop-app-asar> [app-asar-unpacked-dir]");
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "codex-desktop-roundtrip-"));
    const appAsarPath = path.join(root, "app.asar");
    const backupRootPath = path.join(root, "backups");
    await fs.copyFile(sourceAsarPath, appAsarPath);
    try {
        await fs.cp(sourceUnpackedPath, `${appAsarPath}.unpacked`, { recursive: true });
    }
    catch (error) {
        throw new Error(`Roundtrip test requires a matching app.asar.unpacked directory. Tried: ${sourceUnpackedPath}\n${error instanceof Error ? error.message : String(error)}`);
    }

    const installation = {
        appAsarPath,
        extensionId: "openai.codex-desktop",
        extensionPath: root,
        productId: "openai.codex-desktop",
        version: "roundtrip-test",
    };
    const service = createDesktopNavigationPatchService({
        backupRootPath,
        fs: createNodeFileSystem(),
    });

    const before = await service.inspect(installation);
    assert.equal(before.kind, "patchable");

    const applied = await service.apply(installation);
    assert.equal(applied.manifestPaths.length, 1);

    const enabled = await service.inspect(installation);
    assert.equal(enabled.kind, "patched-by-us");

    await service.restore(installation, applied.manifestPaths);
    const restored = await service.inspect(installation);
    assert.equal(restored.kind, "patchable");

    await fs.rm(root, { recursive: true, force: true });
    process.stdout.write(`${JSON.stringify({
        status: "passed",
        appliedManifestCount: applied.manifestPaths.length,
        restoredState: restored.kind,
    }, null, 2)}\n`);
}

main().catch((error) => {
    process.stderr.write(`${error.stack ?? error}\n`);
    process.exitCode = 1;
});
