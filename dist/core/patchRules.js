"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPatchRule = getPatchRule;
const desktopRailPatchRule_1 = require("./desktopRailPatchRule");
const patchRule_1 = require("./patchRule");
const sidebarPatchRule_1 = require("./sidebarPatchRule");
const RULES = {
    "desktop-user-message-navigation-rail-v1": {
        id: "desktop-user-message-navigation-rail-v1",
        inspect: desktopRailPatchRule_1.inspectDesktopRailAssetText,
        apply: desktopRailPatchRule_1.applyPatchToDesktopRailAssetText,
    },
    "native-user-message-navigation-gate-v1": {
        id: "native-user-message-navigation-gate-v1",
        inspect: patchRule_1.inspectCodexAssetText,
        apply: patchRule_1.applyPatchToCodexAssetText,
    },
    "sidebar-user-message-navigation-visibility-v1": {
        id: "sidebar-user-message-navigation-visibility-v1",
        inspect: sidebarPatchRule_1.inspectSidebarNavigationAssetText,
        apply: sidebarPatchRule_1.applyPatchToSidebarNavigationAssetText,
    },
};
function getPatchRule(ruleId) {
    const rule = RULES[ruleId];
    if (rule == null) {
        throw new Error(`Unknown patch rule "${ruleId}".`);
    }
    return rule;
}
