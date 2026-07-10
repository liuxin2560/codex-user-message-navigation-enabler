"use strict";

const assert = require("node:assert/strict");
const gateRule = require("../dist/core/patchRule");
const railRule = require("../dist/core/desktopNativeRailPatchRule");

const threadSource = [
    "ThreadUserMessageNavigationRail;",
    "children:[(0,$.jsx)(rm,{enabled:w,getItems:Ae,onRevealItem:je}),null]",
].join("");

const railSource = [
    "ThreadUserMessageNavigationRail;",
    "function Ve(e){let t=(0,Ze.c)(3),{items:n,onRevealItem:r}=e;",
    "if(n.length<tt)return null;let i;",
    "return t[0]!==n||t[1]!==r?(i=(0,$.jsx)(He,{items:n,onRevealItem:r}),t[0]=n,t[1]=r,t[2]=i):i=t[2],i}",
    "function He(e){return null}",
].join("");

assert.equal(gateRule.inspectCodexAssetText(threadSource).state, "patchable");
const patchedThread = gateRule.applyPatchToCodexAssetText(threadSource);
assert.equal(gateRule.inspectCodexAssetText(patchedThread).state, "enabled");
assert.ok(patchedThread.includes("enabled:!0,getItems:Ae,onRevealItem:je"));

assert.equal(railRule.inspectDesktopNativeRailAssetText(railSource).state, "patchable");
const patchedRail = railRule.applyPatchToDesktopNativeRailAssetText(railSource);
assert.equal(railRule.inspectDesktopNativeRailAssetText(patchedRail).state, "enabled");
assert.ok(patchedRail.includes("typeof Te"));
assert.ok(patchedRail.includes("typeof Q"));
assert.ok(patchedRail.includes("(0,$.jsx)(codexDesktopLegacyNavigationRail,{items:n,onRevealItem:r})"));
assert.ok(!patchedRail.includes("(0,$.jsx)(He,{items:n,onRevealItem:r})"));

process.stdout.write(`${JSON.stringify({ status: "passed", versionShape: "26.707" }, null, 2)}\n`);
