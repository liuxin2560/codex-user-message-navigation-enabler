"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TARGET_GATE_EXPRESSIONS = void 0;
exports.ENABLED_EXPRESSION = exports.TARGET_GATE_EXPRESSION = void 0;
exports.inspectCodexAssetText = inspectCodexAssetText;
exports.applyPatchToCodexAssetText = applyPatchToCodexAssetText;
const COMPONENT_MARKER = "ThreadUserMessageNavigationRail";
const GATE_ID_MARKER = "2551582477";
exports.TARGET_GATE_EXPRESSION = "tr(`2551582477`)&&a";
exports.TARGET_GATE_EXPRESSIONS = [
    exports.TARGET_GATE_EXPRESSION,
    "fr(`2551582477`)&&a",
    "Pt(`2551582477`)&&a",
    "xt(`2551582477`)&&a",
    "enabled:w,getItems:Ae,onRevealItem:je",
];
exports.ENABLED_EXPRESSION = "c=a";
const ENABLED_EXPRESSIONS = [
    exports.ENABLED_EXPRESSION,
    "enabled:!0,getItems:Ae,onRevealItem:je",
];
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
function inspectCodexAssetText(source) {
    const componentCount = countOccurrences(source, COMPONENT_MARKER);
    const gateIdCount = countOccurrences(source, GATE_ID_MARKER);
    const targetGateCount = exports.TARGET_GATE_EXPRESSIONS
        .map((expression) => countOccurrences(source, expression))
        .reduce((sum, count) => sum + count, 0);
    const enabledExpressionCount = ENABLED_EXPRESSIONS
        .map((expression) => countOccurrences(source, expression))
        .reduce((sum, count) => sum + count, 0);
    const componentFound = componentCount > 0;
    const reasons = [];
    if (!componentFound) {
        reasons.push("Native navigation rail component was not found.");
        return {
            state: "not-available",
            componentFound,
            componentCount,
            gateIdCount,
            targetGateCount,
            enabledExpressionCount,
            existingEnabledExpression: enabledExpressionCount > 0 ? ENABLED_EXPRESSIONS.find((expression) => source.includes(expression)) ?? null : null,
            replacementCandidate: null,
            reasons,
        };
    }
    if (targetGateCount === 1) {
        return {
            state: "patchable",
            componentFound,
            componentCount,
            gateIdCount,
            targetGateCount,
            enabledExpressionCount,
            existingEnabledExpression: enabledExpressionCount > 0 ? ENABLED_EXPRESSIONS.find((expression) => source.includes(expression)) ?? null : null,
            replacementCandidate: exports.ENABLED_EXPRESSION,
            reasons,
        };
    }
    if (targetGateCount === 0 && enabledExpressionCount > 0) {
        return {
            state: "enabled",
            componentFound,
            componentCount,
            gateIdCount,
            targetGateCount,
            enabledExpressionCount,
            existingEnabledExpression: ENABLED_EXPRESSIONS.find((expression) => source.includes(expression)) ?? exports.ENABLED_EXPRESSION,
            replacementCandidate: exports.ENABLED_EXPRESSION,
            reasons,
        };
    }
    reasons.push("Expected exactly one target gate expression.");
    return {
        state: "unknown",
        componentFound,
        componentCount,
        gateIdCount,
        targetGateCount,
        enabledExpressionCount,
        existingEnabledExpression: enabledExpressionCount > 0 ? ENABLED_EXPRESSIONS.find((expression) => source.includes(expression)) ?? null : null,
        replacementCandidate: targetGateCount > 0 ? exports.ENABLED_EXPRESSION : null,
        reasons,
    };
}
function applyPatchToCodexAssetText(source) {
    const inspection = inspectCodexAssetText(source);
    if (inspection.state !== "patchable") {
        throw new Error(`Refusing to patch asset in state "${inspection.state}".`);
    }
    for (const expression of exports.TARGET_GATE_EXPRESSIONS) {
        if (source.includes(expression)) {
            if (expression === "enabled:w,getItems:Ae,onRevealItem:je") {
                return source.replace(expression, "enabled:!0,getItems:Ae,onRevealItem:je");
            }
            return source.replace(expression, "a");
        }
    }
    throw new Error("No compatible target gate expression was found.");
}
