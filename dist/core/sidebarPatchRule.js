"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ENABLED_EXPRESSIONS = exports.TARGET_EXPRESSIONS = void 0;
exports.DESIRED_TOOLTIP_ORIGIN = exports.LEGACY_TOOLTIP_ORIGIN = exports.DESIRED_NAV_CLASS = exports.LEGACY_NAV_CLASS = exports.DESIRED_TOOLTIP_SIDE = exports.LEGACY_TOOLTIP_SIDE = exports.ENABLED_EXPRESSION = exports.TARGET_EXPRESSION = void 0;
exports.inspectSidebarNavigationAssetText = inspectSidebarNavigationAssetText;
exports.applyPatchToSidebarNavigationAssetText = applyPatchToSidebarNavigationAssetText;
const COMPONENT_MARKER = "ThreadUserMessageNavigationRail";
exports.TARGET_EXPRESSION = "le((t.getBoundingClientRect().left-r.left)/c>=ae+ce+oe+se),Se()";
exports.TARGET_EXPRESSIONS = [
    exports.TARGET_EXPRESSION,
    "le((t.getBoundingClientRect().left-r.left)/f>=ae+ce+oe+se),Se()",
    "le((i.left-r.left)/(a>0?a:1)>=_e+ve),fe()",
    "ae((i.left-r.left)/(a>0?a:1)>=ve+ye),fe()",
];
exports.ENABLED_EXPRESSION = "le(!0),Se()";
exports.ENABLED_EXPRESSIONS = [exports.ENABLED_EXPRESSION, "le(!0),fe()", "ae(!0),fe()"];
exports.LEGACY_TOOLTIP_SIDE = "side:`right`";
exports.DESIRED_TOOLTIP_SIDE = "side:`left`";
exports.LEGACY_NAV_CLASS = "className:`absolute top-1/2 left-3 z-20 -translate-y-1/2`";
exports.DESIRED_NAV_CLASS = "className:`absolute top-1/2 right-3 z-20 -translate-y-1/2`";
exports.LEGACY_TOOLTIP_ORIGIN = "origin-left flex-col overflow-hidden rounded-xl bg-token-dropdown-background/90 text-sm break-words whitespace-normal text-token-foreground shadow-xl-spread ring-[0.5px] ring-token-border backdrop-blur-sm";
exports.DESIRED_TOOLTIP_ORIGIN = "origin-right flex-col overflow-hidden rounded-xl bg-token-dropdown-background/90 text-sm break-words whitespace-normal text-token-foreground shadow-xl-spread ring-[0.5px] ring-token-border backdrop-blur-sm";
function countOccurrences(source, needle) {
    if (needle.length === 0) {
        return 0;
    }
    let count = 0;
    let offset = 0;
    while (offset < source.length) {
        const index = source.indexOf(needle, offset);
        if (index === -1) {
            break;
        }
        count += 1;
        offset = index + needle.length;
    }
    return count;
}
function inspectSidebarNavigationAssetText(source) {
    const componentCount = countOccurrences(source, COMPONENT_MARKER);
    const targetCount = exports.TARGET_EXPRESSIONS
        .map((expression) => countOccurrences(source, expression))
        .reduce((sum, count) => sum + count, 0);
    const enabledCount = exports.ENABLED_EXPRESSIONS
        .map((expression) => countOccurrences(source, expression))
        .reduce((sum, count) => sum + count, 0);
    const legacySideCount = countOccurrences(source, exports.LEGACY_TOOLTIP_SIDE);
    const desiredSideCount = countOccurrences(source, exports.DESIRED_TOOLTIP_SIDE);
    const legacyNavClassCount = countOccurrences(source, exports.LEGACY_NAV_CLASS);
    const desiredNavClassCount = countOccurrences(source, exports.DESIRED_NAV_CLASS);
    const legacyOriginCount = countOccurrences(source, exports.LEGACY_TOOLTIP_ORIGIN);
    const desiredOriginCount = countOccurrences(source, exports.DESIRED_TOOLTIP_ORIGIN);
    const reasons = [];
    if (componentCount === 0) {
        reasons.push("Sidebar navigation rail component was not found.");
        return {
            state: "not-available",
            reasons,
        };
    }
    if (targetCount === 1) {
        return {
            state: "patchable",
            reasons,
        };
    }
    const noOriginClass = legacyOriginCount === 0 && desiredOriginCount === 0;
    if (targetCount === 0 &&
        enabledCount > 0 &&
        desiredSideCount === 1 &&
        desiredNavClassCount === 1 &&
        (desiredOriginCount === 1 || noOriginClass) &&
        legacySideCount === 0 &&
        legacyNavClassCount === 0 &&
        legacyOriginCount === 0) {
        return {
            state: "enabled",
            reasons,
        };
    }
    if (targetCount === 0 &&
        enabledCount > 0 &&
        legacySideCount === 1 &&
        legacyNavClassCount === 1 &&
        (legacyOriginCount === 1 || noOriginClass) &&
        desiredSideCount === 0 &&
        desiredNavClassCount === 0 &&
        desiredOriginCount === 0) {
        return {
            state: "patchable",
            reasons,
        };
    }
    reasons.push("Expected exactly one compatible sidebar visibility and placement shape.");
    return {
        state: "unknown",
        reasons,
    };
}
function applyPatchToSidebarNavigationAssetText(source) {
    const inspection = inspectSidebarNavigationAssetText(source);
    if (inspection.state !== "patchable") {
        throw new Error(`Refusing to patch asset in state "${inspection.state}".`);
    }
    let patched = source;
    for (const [index, expression] of exports.TARGET_EXPRESSIONS.entries()) {
        if (patched.includes(expression)) {
            const enabledExpression = index === 2
                ? exports.ENABLED_EXPRESSIONS[1]
                : index === 3
                    ? exports.ENABLED_EXPRESSIONS[2]
                    : exports.ENABLED_EXPRESSION;
            patched = patched.replace(expression, enabledExpression);
            break;
        }
    }
    return patched
        .replace(exports.LEGACY_TOOLTIP_SIDE, exports.DESIRED_TOOLTIP_SIDE)
        .replace(exports.LEGACY_NAV_CLASS, exports.DESIRED_NAV_CLASS)
        .replace(exports.LEGACY_TOOLTIP_ORIGIN, exports.DESIRED_TOOLTIP_ORIGIN);
}
