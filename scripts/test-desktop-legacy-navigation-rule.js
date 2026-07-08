"use strict";

const assert = require("node:assert/strict");
let rule = null;
try {
    rule = require("../dist/core/desktopNativeRailPatchRule");
}
catch {
    // The first red run intentionally reaches this branch.
}

assert.ok(rule, "desktop legacy navigation patch rule must exist");
assert.equal(typeof rule.DESKTOP_NATIVE_LEGACY_UI_SOURCE, "string", "browser-verifiable injected source must be exported");

const source = [
    "ThreadUserMessageNavigationRail;",
    "var R={marker:`marker`},_e=12,z=4;",
    "function H(e){let t=(0,O.c)(3),{items:n,onRevealItem:r}=e;",
    "if(n.length<z)return null;let i;",
    "return i=(0,A.jsx)(U,{items:n,onRevealItem:r}),i}",
].join("");

assert.equal(rule.inspectDesktopNativeRailAssetText(source).state, "patchable");

const patched = rule.applyPatchToDesktopNativeRailAssetText(source);
assert.equal(rule.inspectDesktopNativeRailAssetText(patched).state, "enabled");
assert.ok(patched.includes("function codexDesktopLegacyNavigationRail("));
assert.ok(patched.includes('data-codex-desktop-nav-rail'));
assert.ok(patched.includes('data-codex-desktop-nav-panel'));
assert.ok(patched.includes('data-codex-desktop-nav-toggle'));
assert.ok(patched.includes("__codexDesktopLegacyNavigationRailState"));
assert.ok(patched.includes('document.addEventListener("click"'));
assert.ok(!patched.includes('document.addEventListener("pointerdown"'));
assert.ok(!patched.includes('addEventListener("mouseleave"'));
assert.ok(!patched.includes('addEventListener("focusout"'));
assert.ok(patched.includes('row.setAttribute("aria-current"'));
assert.ok(patched.includes("scrollActiveRowIntoView"));
assert.ok(patched.includes("item.getLabel()"));
assert.ok(patched.includes("onRevealItem(item)"));
assert.ok(patched.includes('scrollIntoView({behavior:"smooth",block:"center"})'));
assert.ok(patched.includes('scrollIntoView({block:"center"})'));
assert.ok(patched.includes("codexDesktopLegacyNavigationRail,{items:n,onRevealItem:r}"));
assert.ok(!patched.includes("(0,A.jsx)(U,{items:n,onRevealItem:r})"));

const unstablePatched = patched.split("__codexDesktopLegacyNavigationRailState").join("__oldUnstableNavigationState");
assert.equal(rule.inspectDesktopNativeRailAssetText(unstablePatched).state, "patchable");
const migratedPatched = rule.applyPatchToDesktopNativeRailAssetText(unstablePatched);
assert.equal(rule.inspectDesktopNativeRailAssetText(migratedPatched).state, "enabled");
assert.ok(migratedPatched.includes("__codexDesktopLegacyNavigationRailState"));

const duplicate = `${source}(0,A.jsx)(U,{items:n,onRevealItem:r})`;
assert.equal(rule.inspectDesktopNativeRailAssetText(duplicate).state, "unknown");

process.stdout.write(`${JSON.stringify({ status: "passed", behavior: "click-toggle-list" }, null, 2)}\n`);
