"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");

async function main() {
    const [sourcePath, extensionsRoot] = process.argv.slice(2);
    if (sourcePath == null || extensionsRoot == null) {
        throw new Error("Usage: node register-remote-extension.js <source-path> <extensions-root>");
    }

    const packageJson = JSON.parse(await fs.readFile(path.join(sourcePath, "package.json"), "utf8"));
    const extensionId = `${packageJson.publisher}.${packageJson.name}`;
    const relativeLocation = `${extensionId}-${packageJson.version}`;
    const targetPath = path.join(extensionsRoot, relativeLocation);
    const registryPath = path.join(extensionsRoot, "extensions.json");
    const helperPrefix = `${extensionId}-`;

    await fs.mkdir(extensionsRoot, { recursive: true });
    for (const name of await fs.readdir(extensionsRoot)) {
        if (!name.startsWith(helperPrefix)) {
            continue;
        }
        await fs.rm(path.join(extensionsRoot, name), { recursive: true, force: true });
    }
    await fs.cp(sourcePath, targetPath, {
        recursive: true,
        filter(source) {
            return !source.endsWith(".vsix");
        },
    });

    let registry = [];
    try {
        registry = JSON.parse(await fs.readFile(registryPath, "utf8"));
    } catch (error) {
        if (error?.code !== "ENOENT") {
            throw error;
        }
    }
    const entry = {
        identifier: { id: extensionId },
        version: packageJson.version,
        location: {
            $mid: 1,
            path: targetPath,
            scheme: "file",
        },
        relativeLocation,
        metadata: {
            installedTimestamp: Date.now(),
            isApplicationScoped: false,
            isBuiltin: false,
            isMachineScoped: false,
            private: true,
            source: "vsix",
            targetPlatform: "undefined",
        },
    };
    const updated = [...registry.filter((candidate) => candidate?.identifier?.id !== extensionId), entry];
    await fs.writeFile(registryPath, JSON.stringify(updated), "utf8");

    const verified = JSON.parse(await fs.readFile(registryPath, "utf8"));
    if (!verified.some((candidate) => candidate?.identifier?.id === extensionId && candidate?.location?.path === targetPath)) {
        throw new Error("Remote extension registry verification failed.");
    }
    process.stdout.write(`${JSON.stringify({ extensionId, registryPath, targetPath, status: "registered" }, null, 2)}\n`);
}

main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
});
