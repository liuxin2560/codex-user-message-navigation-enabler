"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");

async function main() {
    const [extensionsRoot, extensionId] = process.argv.slice(2);
    if (extensionsRoot == null || extensionId == null) {
        throw new Error("Usage: node unregister-remote-extension.js <extensions-root> <extension-id>");
    }

    const registryPath = path.join(extensionsRoot, "extensions.json");
    let registry = [];
    try {
        registry = JSON.parse(await fs.readFile(registryPath, "utf8"));
    } catch (error) {
        if (error?.code !== "ENOENT") {
            throw error;
        }
    }

    const updated = registry.filter((candidate) => candidate?.identifier?.id !== extensionId);
    await fs.mkdir(extensionsRoot, { recursive: true });
    await fs.writeFile(registryPath, JSON.stringify(updated), "utf8");

    const verified = JSON.parse(await fs.readFile(registryPath, "utf8"));
    if (verified.some((candidate) => candidate?.identifier?.id === extensionId)) {
        throw new Error("Remote extension registry cleanup failed.");
    }
    process.stdout.write(`${JSON.stringify({ extensionId, registryPath, status: "unregistered" }, null, 2)}\n`);
}

main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
});
