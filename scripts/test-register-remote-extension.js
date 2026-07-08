"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const childProcess = require("node:child_process");

async function run() {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "codex-nav-remote-test-"));
    try {
        const sourcePath = path.join(root, "source");
        const extensionsRoot = path.join(root, "extensions");
        await fs.mkdir(sourcePath, { recursive: true });
        await fs.mkdir(extensionsRoot, { recursive: true });

        await fs.writeFile(path.join(sourcePath, "package.json"), JSON.stringify({
            name: "codex-user-message-navigation-enabler",
            publisher: "local-private",
            version: "9.9.9",
        }, null, 2));
        await fs.writeFile(path.join(sourcePath, "readme.md"), "hello\n");

        const oldOne = path.join(extensionsRoot, "local-private.codex-user-message-navigation-enabler-0.2.0");
        const oldTwo = path.join(extensionsRoot, "local-private.codex-user-message-navigation-enabler-0.2.1");
        await fs.mkdir(oldOne, { recursive: true });
        await fs.mkdir(oldTwo, { recursive: true });
        await fs.writeFile(path.join(extensionsRoot, "extensions.json"), JSON.stringify([
            {
                identifier: { id: "local-private.codex-user-message-navigation-enabler" },
                version: "0.2.1",
                location: { path: oldTwo, scheme: "file" },
                relativeLocation: "local-private.codex-user-message-navigation-enabler-0.2.1",
            },
        ]));

        const scriptPath = path.join(__dirname, "register-remote-extension.js");
        childProcess.execFileSync(process.execPath, [scriptPath, sourcePath, extensionsRoot], { stdio: "pipe" });

        const names = await fs.readdir(extensionsRoot);
        assert.ok(names.includes("local-private.codex-user-message-navigation-enabler-9.9.9"), "current helper should be installed");
        assert.ok(!names.includes("local-private.codex-user-message-navigation-enabler-0.2.0"), "older helper 0.2.0 should be removed");
        assert.ok(!names.includes("local-private.codex-user-message-navigation-enabler-0.2.1"), "older helper 0.2.1 should be removed");

        const registry = JSON.parse(await fs.readFile(path.join(extensionsRoot, "extensions.json"), "utf8"));
        assert.equal(registry.length, 1, "registry should contain a single helper entry");
        assert.equal(registry[0]?.version, "9.9.9", "registry should point at current helper version");
    }
    finally {
        await fs.rm(root, { recursive: true, force: true });
    }
}

run()
    .then(() => {
    process.stdout.write(`${JSON.stringify({ status: "passed" }, null, 2)}\n`);
})
    .catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
});
