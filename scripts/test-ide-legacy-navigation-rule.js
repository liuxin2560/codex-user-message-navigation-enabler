"use strict";

const assert = require("node:assert/strict");
let rule = null;
try {
    rule = require("../dist/core/ideNativeRailPatchRule");
}
catch {
    // Red run: rule is expected to be missing before implementation.
}

assert.ok(rule, "ide legacy navigation patch rule must exist");

const source2616 = [
    "ThreadUserMessageNavigationRail;",
    "function V(e){let t=(0,O.c)(3),{items:n,onRevealItem:r}=e;if(n.length<R)return null;let i;return t[0]!==n||t[1]!==r?(i=(0,A.jsx)(H,{items:n,onRevealItem:r}),t[0]=n,t[1]=r,t[2]=i):i=t[2],i}",
    "function H(e){let t=(0,O.c)(71),{items:n,onRevealItem:r}=e,{getScrollElement:c}=pe(),l=(0,k.useContext)(de);return null}",
].join("");

const source2609 = [
    "ThreadUserMessageNavigationRail;",
    "function fe(e){let t=(0,w.c)(3),{items:n,onRevealItem:r}=e;if(n.length<D)return null;let i;return t[0]!==n||t[1]!==r?(i=(0,E.jsx)(pe,{items:n,onRevealItem:r}),t[0]=n,t[1]=r,t[2]=i):i=t[2],i}",
    "function pe(e){let t=(0,w.c)(83),{items:n,onRevealItem:r}=e,{getScrollElement:o}=re(),s=(0,T.useContext)(ne);return null}",
].join("");

for (const [versionShape, source] of [
    ["26.5616", source2616],
    ["26.5609", source2609],
]) {
    assert.equal(rule.inspectIdeNativeRailAssetText(source).state, "patchable", `${versionShape} source should be patchable`);
    const patched = rule.applyPatchToIdeNativeRailAssetText(source);
    assert.equal(rule.inspectIdeNativeRailAssetText(patched).state, "enabled", `${versionShape} source should be enabled after patch`);
    assert.ok(patched.includes("function codexIdeLegacyNavigationRail("), `${versionShape} source should inject helper`);
    assert.ok(patched.includes("data-codex-ide-nav-rail"), `${versionShape} source should render collapsed rail`);
    assert.ok(patched.includes("data-codex-ide-nav-panel"), `${versionShape} source should render hover panel`);
    assert.ok(patched.includes("item.getLabel()"), `${versionShape} source should derive preview labels`);
    assert.ok(patched.includes("onRevealItem(item)"), `${versionShape} source should reveal items before retrying`);
    assert.ok(patched.includes('scrollIntoView({behavior:"smooth",block:"center"})'), `${versionShape} source should center matching message`);
}

process.stdout.write(`${JSON.stringify({ status: "passed", behavior: "ide-legacy-hover-list" }, null, 2)}\n`);
