"use strict";

const assert = require("node:assert/strict");
const gateRule = require("../dist/core/patchRule");
const sidebarRule = require("../dist/core/sidebarPatchRule");

const threadSource = "ThreadUserMessageNavigationRail;const c=Pt(`2551582477`)&&a;";
const sidebarSource = [
    "ThreadUserMessageNavigationRail;",
    "le((i.left-r.left)/(a>0?a:1)>=_e+ve),fe();",
    "side:`right`;",
    "className:`absolute top-1/2 left-3 z-20 -translate-y-1/2`;",
].join("");

assert.equal(gateRule.inspectCodexAssetText(threadSource).state, "patchable");
const patchedThread = gateRule.applyPatchToCodexAssetText(threadSource);
assert.equal(gateRule.inspectCodexAssetText(patchedThread).state, "enabled");
assert.ok(!patchedThread.includes("2551582477"));

assert.equal(sidebarRule.inspectSidebarNavigationAssetText(sidebarSource).state, "patchable");
const patchedSidebar = sidebarRule.applyPatchToSidebarNavigationAssetText(sidebarSource);
assert.equal(sidebarRule.inspectSidebarNavigationAssetText(patchedSidebar).state, "enabled");
assert.ok(patchedSidebar.includes("le(!0),fe()"));
assert.ok(patchedSidebar.includes("side:`left`"));
assert.ok(patchedSidebar.includes("absolute top-1/2 right-3 z-20 -translate-y-1/2"));

process.stdout.write(`${JSON.stringify({ status: "passed", versionShape: "26.616" }, null, 2)}\n`);
