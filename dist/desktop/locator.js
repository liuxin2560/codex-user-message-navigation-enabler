"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDesktopCodexLocator = createDesktopCodexLocator;
const node_child_process_1 = require("node:child_process");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const node_util_1 = require("node:util");
const DESKTOP_PRODUCT_ID = "openai.codex-desktop";
const DESKTOP_WINDOWS_PACKAGE_NAME = "OpenAI.Codex";
const execFile = (0, node_util_1.promisify)(node_child_process_1.execFile);
function parseDesktopVersion(input) {
    const match = input.match(/OpenAI\.Codex_([^_]+)_/);
    return match?.[1] ?? input;
}
function parseLauncherTarget(source) {
    const match = source.match(/start\s+""\s+"([^"]+Codex\.exe)"/i);
    return match?.[1] ?? null;
}
function findNewestDesktopAppRoot(localAppData) {
    const storeAppsRoot = (0, node_path_1.join)(localAppData, "codex-plusplus", "store-apps");
    if (!(0, node_fs_1.existsSync)(storeAppsRoot)) {
        return null;
    }
    const candidates = (0, node_fs_1.readdirSync)(storeAppsRoot, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && entry.name.startsWith("OpenAI.Codex_"))
        .map((entry) => entry.name)
        .sort()
        .reverse();
    const selected = candidates[0];
    return selected == null ? null : (0, node_path_1.join)(storeAppsRoot, selected, "app");
}
async function getInstalledDesktopPackage() {
    const { stdout } = await execFile("powershell.exe", [
        "-NoProfile",
        "-Command",
        "$pkg = Get-AppxPackage OpenAI.Codex | Sort-Object Version -Descending | Select-Object -First 1 PackageFullName,InstallLocation; if ($null -eq $pkg) { exit 0 }; $pkg | ConvertTo-Json -Compress",
    ], {
        maxBuffer: 1024 * 1024,
        windowsHide: true,
    });
    const trimmed = stdout.trim();
    if (trimmed.length === 0) {
        return null;
    }
    const parsed = JSON.parse(trimmed);
    if (typeof parsed?.PackageFullName !== "string" || typeof parsed?.InstallLocation !== "string") {
        return null;
    }
    return {
        installLocation: parsed.InstallLocation,
        packageFullName: parsed.PackageFullName,
    };
}
async function mirrorInstalledDesktopApp(localAppData, packageInfo, output) {
    const sourceAppRoot = (0, node_path_1.join)(packageInfo.installLocation, "app");
    const sourceAsarPath = (0, node_path_1.join)(sourceAppRoot, "resources", "app.asar");
    if (!(0, node_fs_1.existsSync)(sourceAsarPath)) {
        output.appendLine(`Codex Navigation Desktop: current package app.asar was not found at ${sourceAsarPath}.`);
        return null;
    }
    const mirroredAppRoot = (0, node_path_1.join)(localAppData, "codex-plusplus", "store-apps", packageInfo.packageFullName, "app");
    const mirroredAsarPath = (0, node_path_1.join)(mirroredAppRoot, "resources", "app.asar");
    if (!(0, node_fs_1.existsSync)(mirroredAsarPath)) {
        output.appendLine(`Codex Navigation Desktop: syncing ${packageInfo.packageFullName} into the writable local mirror...`);
        await execFile("robocopy.exe", [
            sourceAppRoot,
            mirroredAppRoot,
            "/E",
            "/R:1",
            "/W:1",
            "/NFL",
            "/NDL",
            "/NJH",
            "/NJS",
            "/NP",
        ], {
            maxBuffer: 32 * 1024 * 1024,
            windowsHide: true,
        }).catch((error) => {
            const exitCode = error?.code;
            if (typeof exitCode === "number" && exitCode < 8) {
                return;
            }
            throw error;
        });
    }
    return mirroredAppRoot;
}
async function updateDesktopLauncher(localAppData, appRootPath, output, fs) {
    const launcherPath = (0, node_path_1.join)(localAppData, "Microsoft", "WindowsApps", "codex-plusplus-codex.cmd");
    const executablePath = (0, node_path_1.join)(appRootPath, "Codex.exe");
    if (!(0, node_fs_1.existsSync)(executablePath)) {
        output.appendLine(`Codex Navigation Desktop: mirrored launcher target was not found at ${executablePath}.`);
        return;
    }
    const desiredSource = `@echo off\r\nstart "" "${executablePath}" %*\r\n`;
    try {
        const currentSource = (0, node_fs_1.existsSync)(launcherPath) ? await fs.readFile(launcherPath) : null;
        if (currentSource === desiredSource) {
            return;
        }
        await fs.writeFile(launcherPath, desiredSource);
        const writtenSource = await fs.readFile(launcherPath);
        if (writtenSource !== desiredSource) {
            throw new Error("launcher content verification failed after write");
        }
    }
    catch (error) {
        output.appendLine(`Codex Navigation Desktop: failed to refresh launcher at ${launcherPath}: ${String(error)}`);
    }
}
function createDesktopCodexLocator(options) {
    return {
        async findCodexInstallation() {
            if (process.platform !== "win32") {
                options.output.appendLine("Codex Navigation Desktop: desktop patching currently supports Windows only.");
                return null;
            }
            const localAppData = process.env.LOCALAPPDATA;
            if (localAppData == null || localAppData.length === 0) {
                options.output.appendLine("Codex Navigation Desktop: LOCALAPPDATA is unavailable.");
                return null;
            }
            const launcherPath = (0, node_path_1.join)(localAppData, "Microsoft", "WindowsApps", "codex-plusplus-codex.cmd");
            let appRootPath = null;
            let versionSource = null;
            try {
                const installedPackage = await getInstalledDesktopPackage();
                if (installedPackage != null) {
                    appRootPath = await mirrorInstalledDesktopApp(localAppData, installedPackage, options.output);
                    versionSource = installedPackage.packageFullName;
                    if (appRootPath != null) {
                        await updateDesktopLauncher(localAppData, appRootPath, options.output, options.fs);
                    }
                }
            }
            catch (error) {
                options.output.appendLine(`Codex Navigation Desktop: failed to inspect current desktop package ${DESKTOP_WINDOWS_PACKAGE_NAME}: ${String(error)}`);
            }
            try {
                if (appRootPath == null && (0, node_fs_1.existsSync)(launcherPath)) {
                    const launcherSource = await options.fs.readFile(launcherPath);
                    const executablePath = parseLauncherTarget(launcherSource);
                    if (executablePath != null) {
                        appRootPath = (0, node_path_1.dirname)(executablePath);
                        versionSource = executablePath;
                    }
                }
            }
            catch (error) {
                options.output.appendLine(`Codex Navigation Desktop: failed to read launcher at ${launcherPath}: ${String(error)}`);
            }
            if (appRootPath == null) {
                appRootPath = findNewestDesktopAppRoot(localAppData);
                versionSource = appRootPath;
            }
            if (appRootPath == null) {
                options.output.appendLine("Codex Navigation Desktop: writable Codex desktop app copy was not found.");
                return null;
            }
            const appAsarPath = (0, node_path_1.join)(appRootPath, "resources", "app.asar");
            if (!(0, node_fs_1.existsSync)(appAsarPath)) {
                options.output.appendLine(`Codex Navigation Desktop: app.asar was not found at ${appAsarPath}.`);
                return null;
            }
            const containerName = (0, node_path_1.basename)((0, node_path_1.dirname)(appRootPath));
            return {
                appAsarPath,
                extensionId: DESKTOP_PRODUCT_ID,
                extensionPath: appRootPath,
                missingTargetLabels: [],
                productId: DESKTOP_PRODUCT_ID,
                targets: [],
                version: parseDesktopVersion(versionSource ?? containerName),
            };
        },
    };
}
