"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inspectIdeNativeRailAssetText = inspectIdeNativeRailAssetText;
exports.applyPatchToIdeNativeRailAssetText = applyPatchToIdeNativeRailAssetText;

const COMPONENT_MARKER = "ThreadUserMessageNavigationRail";
const HELPER_MARKER = "function codexIdeLegacyNavigationRail(";

function buildInjectedHelper(reactAlias, scrollHookName) {
    return `function codexIdeLegacyNavigationRail(e){let{items,onRevealItem}=e,{getScrollElement}=` +
        `${scrollHookName}();return(0,${reactAlias}.useEffect)(()=>{let scrollRoot=getScrollElement?.(),host=scrollRoot?.parentElement;if(scrollRoot==null||host==null)return;host.querySelector('[data-codex-ide-nav-rail="true"]')?.remove();let root=document.createElement("nav");root.setAttribute("data-codex-ide-nav-rail","true"),root.setAttribute("aria-label","User messages"),root.style.cssText="position:absolute;top:50%;right:12px;transform:translateY(-50%);z-index:30;display:flex;align-items:center;gap:12px;pointer-events:auto;";let panel=document.createElement("div");panel.setAttribute("data-codex-ide-nav-panel","true"),panel.style.cssText="position:absolute;right:30px;top:50%;width:min(420px,calc(100vw - 96px));max-height:min(70vh,640px);overflow:auto;padding:8px;border-radius:18px;border:1px solid var(--color-token-border,rgba(255,255,255,.12));background:color-mix(in srgb,var(--color-token-main-surface-primary,var(--color-token-dropdown-background,rgba(32,32,32,.96))) 94%,transparent);box-shadow:0 16px 48px rgba(0,0,0,.22);backdrop-filter:blur(12px);opacity:0;visibility:hidden;transform:translate(8px,-50%);transition:opacity 140ms ease,transform 140ms ease,visibility 140ms ease;";let list=document.createElement("div");list.style.cssText="display:flex;flex-direction:column;gap:4px;",panel.appendChild(list);let rail=document.createElement("div");rail.style.cssText="width:30px;display:flex;flex-direction:column;gap:6px;align-items:flex-end;padding:6px 0;";let entries=[],frame=null,activeIndex=-1,labelFor=item=>{try{let label=item.getLabel();return typeof label==="string"?label.replace(/\\s+/g," ").trim():""}catch{return""}},escapeId=id=>typeof CSS<"u"&&CSS.escape!=null?CSS.escape(id):String(id).replace(/"/g,'\\\\"'),findTarget=item=>scrollRoot.querySelector(\`[data-content-search-unit-key="\${escapeId(item.id)}"]\`),navigate=async item=>{let target=findTarget(item);if(target==null&&onRevealItem!=null){await onRevealItem(item),target=findTarget(item)}target?.scrollIntoView({behavior:"smooth",block:"center"})},setVisible=visible=>{panel.style.opacity=visible?"1":"0",panel.style.visibility=visible?"visible":"hidden",panel.style.transform=visible?"translate(0,-50%)":"translate(8px,-50%)"},setActive=index=>{if(index===activeIndex)return;activeIndex=index;for(let i=0;i<entries.length;i++){let active=i===index;entries[i].line.style.background=active?"var(--color-token-foreground,#ddd)":"var(--color-token-description-foreground,rgba(128,128,128,.45))",entries[i].line.style.opacity=active?"1":".65",entries[i].row.style.background=active?"var(--color-token-list-hover-background,rgba(127,127,127,.18))":"transparent"}},updateActive=()=>{frame=null;let rootRect=scrollRoot.getBoundingClientRect(),center=rootRect.top+scrollRoot.clientHeight/2,best=-1,distance=1/0;for(let i=0;i<items.length;i++){let target=findTarget(items[i]);if(target==null)continue;let rect=target.getBoundingClientRect(),next=Math.abs(rect.top+rect.height/2-center);next<distance&&(distance=next,best=i)}best>=0&&setActive(best)},scheduleActive=()=>{frame==null&&(frame=window.requestAnimationFrame(updateActive))};for(let i=0;i<items.length;i++){let item=items[i],label=labelFor(item)||"(No content)",line=document.createElement("button");line.type="button",line.title=label,line.setAttribute("data-codex-ide-nav-index",String(i));let duration=Number(item.durationMs),width=Number.isFinite(duration)&&duration<6e4?12:Number.isFinite(duration)&&duration>6e5?20:16;line.style.cssText=\`width:\${width}px;height:3px;border:0;border-radius:999px;padding:0;cursor:pointer;background:var(--color-token-description-foreground,rgba(128,128,128,.45));opacity:.65;transition:background 120ms ease,opacity 120ms ease,width 120ms ease;\`,line.addEventListener("click",()=>{void navigate(item)}),rail.appendChild(line);let row=document.createElement("button");row.type="button",row.textContent=label,row.title=label,row.setAttribute("data-codex-ide-nav-preview-index",String(i)),row.style.cssText="display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;border-radius:12px;padding:9px 12px;text-align:left;cursor:pointer;font:inherit;font-size:13px;line-height:1.35;background:transparent;color:var(--color-token-foreground,inherit);",row.addEventListener("click",()=>{void navigate(item)}),row.addEventListener("mouseenter",()=>setActive(i)),list.appendChild(row),entries.push({line,row})}let show=()=>setVisible(!0),hide=event=>{let related=event.relatedTarget;related instanceof Node&&root.contains(related)||setVisible(!1)},focusOut=event=>{let related=event.relatedTarget;related instanceof Node&&root.contains(related)||setVisible(!1)},previousPosition=host.style.position,changedPosition=getComputedStyle(host).position==="static";changedPosition&&(host.style.position="relative"),root.addEventListener("mouseenter",show),root.addEventListener("mouseleave",hide),root.addEventListener("focusin",show),root.addEventListener("focusout",focusOut),root.append(panel,rail),host.appendChild(root),scrollRoot.addEventListener("scroll",scheduleActive,{passive:!0}),window.addEventListener("resize",scheduleActive),scheduleActive();return()=>{frame!=null&&window.cancelAnimationFrame(frame),scrollRoot.removeEventListener("scroll",scheduleActive),window.removeEventListener("resize",scheduleActive),root.remove(),changedPosition&&(host.style.position=previousPosition)}},[items,onRevealItem,getScrollElement]),null}`;
}

const VARIANTS = [
    {
        name: "26.5616",
        helperAnchor: "function H(e)",
        hookAnchor: "(0,A.jsx)(H,{items:n,onRevealItem:r})",
        hookReplacement: "(0,A.jsx)(codexIdeLegacyNavigationRail,{items:n,onRevealItem:r})",
        injectedHelper: buildInjectedHelper("k", "pe"),
    },
    {
        name: "26.5609",
        helperAnchor: "function pe(e)",
        hookAnchor: "(0,E.jsx)(pe,{items:n,onRevealItem:r})",
        hookReplacement: "(0,E.jsx)(codexIdeLegacyNavigationRail,{items:n,onRevealItem:r})",
        injectedHelper: buildInjectedHelper("T", "re"),
    },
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

function inspectIdeNativeRailAssetText(source) {
    const componentCount = countOccurrences(source, COMPONENT_MARKER);
    const helperMarkerCount = countOccurrences(source, HELPER_MARKER);
    const patchableVariants = [];
    const enabledVariants = [];
    const totalHookAnchorCount = VARIANTS
        .map((variant) => countOccurrences(source, variant.hookAnchor))
        .reduce((sum, count) => sum + count, 0);
    const reasons = [];
    if (componentCount === 0) {
        return {
            state: "not-available",
            reasons: ["IDE native navigation rail component was not found."],
        };
    }
    for (const variant of VARIANTS) {
        const helperAnchorCount = countOccurrences(source, variant.helperAnchor);
        const hookAnchorCount = countOccurrences(source, variant.hookAnchor);
        const hookReplacementCount = countOccurrences(source, variant.hookReplacement);
        if (helperMarkerCount === 1 && hookReplacementCount === 1 && hookAnchorCount === 0) {
            enabledVariants.push(variant.name);
        }
        if (helperMarkerCount === 0 && helperAnchorCount === 1 && hookAnchorCount === 1) {
            patchableVariants.push(variant.name);
        }
    }
    if (helperMarkerCount === 1 && enabledVariants.length === 1 && totalHookAnchorCount === 0) {
        return {
            state: "enabled",
            reasons,
        };
    }
    if (helperMarkerCount === 0 && patchableVariants.length === 1) {
        return {
            state: "patchable",
            reasons,
        };
    }
    reasons.push("Expected exactly one compatible IDE native rail legacy-UI injection shape.");
    return {
        state: "unknown",
        reasons,
    };
}

function applyPatchToIdeNativeRailAssetText(source) {
    const inspection = inspectIdeNativeRailAssetText(source);
    if (inspection.state !== "patchable") {
        throw new Error(`Refusing to patch asset in state "${inspection.state}".`);
    }
    for (const variant of VARIANTS) {
        if (source.includes(variant.helperAnchor) && source.includes(variant.hookAnchor)) {
            return source
                .replace(variant.helperAnchor, `${variant.injectedHelper}${variant.helperAnchor}`)
                .replace(variant.hookAnchor, variant.hookReplacement);
        }
    }
    throw new Error("No compatible IDE native rail legacy-UI shape was found.");
}
