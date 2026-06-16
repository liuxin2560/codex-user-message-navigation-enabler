"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createNavigationStateStore = createNavigationStateStore;
const node_path_1 = require("node:path");
const DESKTOP_IGNORED_VERSIONS_KEY = "desktopIgnoredVersions";
const DESKTOP_MANIFEST_PATHS_KEY = "desktopManifestPaths";
const IGNORED_VERSIONS_KEY = "ignoredVersions";
const LEGACY_MANIFEST_PATH_KEY = "manifestPath";
const MANIFEST_PATHS_KEY = "manifestPaths";
function createNavigationStateStore(context) {
    return {
        getBackupRootPath() {
            return (0, node_path_1.join)(context.globalStorageUri.fsPath, "patches");
        },
        getDesktopBackupRootPath() {
            return (0, node_path_1.join)(context.globalStorageUri.fsPath, "desktop-patches");
        },
        async getDesktopManifestPaths() {
            const manifestPaths = context.globalState.get(DESKTOP_MANIFEST_PATHS_KEY, []);
            return Array.isArray(manifestPaths) ? manifestPaths : [];
        },
        async getManifestPaths() {
            const manifestPaths = context.globalState.get(MANIFEST_PATHS_KEY, null);
            if (Array.isArray(manifestPaths)) {
                return manifestPaths;
            }
            const legacyPath = context.globalState.get(LEGACY_MANIFEST_PATH_KEY, null);
            return legacyPath == null ? [] : [legacyPath];
        },
        async ignoreDesktopVersion(version) {
            const current = context.globalState.get(DESKTOP_IGNORED_VERSIONS_KEY, []);
            if (!current.includes(version)) {
                await context.globalState.update(DESKTOP_IGNORED_VERSIONS_KEY, [...current, version]);
            }
        },
        async ignoreVersion(version) {
            const current = context.globalState.get(IGNORED_VERSIONS_KEY, []);
            if (!current.includes(version)) {
                await context.globalState.update(IGNORED_VERSIONS_KEY, [...current, version]);
            }
        },
        async isDesktopVersionIgnored(version) {
            return context.globalState.get(DESKTOP_IGNORED_VERSIONS_KEY, []).includes(version);
        },
        async isVersionIgnored(version) {
            return context.globalState.get(IGNORED_VERSIONS_KEY, []).includes(version);
        },
        async setDesktopManifestPaths(paths) {
            await context.globalState.update(DESKTOP_MANIFEST_PATHS_KEY, paths);
        },
        async setManifestPaths(paths) {
            await context.globalState.update(MANIFEST_PATHS_KEY, paths);
            await context.globalState.update(LEGACY_MANIFEST_PATH_KEY, paths[0] ?? null);
        },
    };
}
