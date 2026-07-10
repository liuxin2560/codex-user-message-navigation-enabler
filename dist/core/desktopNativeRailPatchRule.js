"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DESKTOP_NATIVE_LEGACY_UI_SOURCE = exports.DESKTOP_NATIVE_LEGACY_UI_HOOK = exports.DESKTOP_NATIVE_LEGACY_UI_HOOK_ANCHOR = exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_MARKER = exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_ANCHOR = void 0;
exports.inspectDesktopNativeRailAssetText = inspectDesktopNativeRailAssetText;
exports.applyPatchToDesktopNativeRailAssetText = applyPatchToDesktopNativeRailAssetText;

const COMPONENT_MARKER = "ThreadUserMessageNavigationRail";
exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_ANCHOR = "function H(e)";
exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_MARKER = "function codexDesktopLegacyNavigationRail(";
exports.DESKTOP_NATIVE_LEGACY_UI_HOOK_ANCHOR = "(0,A.jsx)(U,{items:n,onRevealItem:r})";
exports.DESKTOP_NATIVE_LEGACY_UI_HOOK = "(0,A.jsx)(codexDesktopLegacyNavigationRail,{items:n,onRevealItem:r})";
const DESKTOP_NATIVE_LEGACY_UI_HELPER_ANCHORS = [exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_ANCHOR, "function Ve(e)"];
const DESKTOP_NATIVE_LEGACY_UI_HOOK_ANCHORS = [exports.DESKTOP_NATIVE_LEGACY_UI_HOOK_ANCHOR, "(0,$.jsx)(He,{items:n,onRevealItem:r})"];
const DESKTOP_NATIVE_LEGACY_UI_HOOKS = [exports.DESKTOP_NATIVE_LEGACY_UI_HOOK, "(0,$.jsx)(codexDesktopLegacyNavigationRail,{items:n,onRevealItem:r})"];
const TOGGLE_MARKER = "data-codex-desktop-nav-toggle";
const STABLE_STATE_MARKER = "__codexDesktopLegacyNavigationRailState";

const COLLAPSED_HITBOX_HELPER = `function codexDesktopLegacyNavigationRail(e){let{items,onRevealItem}=e,controller=typeof Te<"u"?Te():pe(),{getScrollElement}=controller,useEffectHost=typeof Q<"u"?Q:k;return(0,useEffectHost.useEffect)(()=>{let scrollRoot=getScrollElement(),host=scrollRoot?.parentElement;if(scrollRoot==null||host==null)return;let state=window.__codexDesktopLegacyNavigationRailState;state||(state=window.__codexDesktopLegacyNavigationRailState={open:!1,panelScrollTop:0,activeIndex:-1}),host.querySelector('[data-codex-desktop-nav-rail="true"]')?.remove();let root=document.createElement("nav");root.setAttribute("data-codex-desktop-nav-rail","true"),root.setAttribute("aria-label","User messages"),root.style.cssText="position:absolute;top:50%;right:12px;transform:translateY(-50%);z-index:30;width:54px;pointer-events:auto;";let panel=document.createElement("div");panel.setAttribute("data-codex-desktop-nav-panel","true"),panel.style.cssText="position:absolute;right:54px;top:50%;width:min(420px,calc(100vw - 96px));max-height:min(70vh,640px);overflow:auto;padding:8px;border-radius:18px;border:1px solid var(--color-token-border,rgba(255,255,255,.12));background:color-mix(in srgb,var(--color-token-main-surface-primary,var(--color-token-dropdown-background,rgba(32,32,32,.96))) 94%,transparent);box-shadow:0 16px 48px rgba(0,0,0,.22);backdrop-filter:blur(12px);opacity:0;visibility:hidden;transform:translate(8px,-50%);transition:opacity 140ms ease,transform 140ms ease,visibility 140ms ease;";let list=document.createElement("div");list.style.cssText="display:flex;flex-direction:column;gap:4px;",panel.appendChild(list);let toggle=document.createElement("button");toggle.type="button",toggle.textContent="<",toggle.title="Open user message navigation",toggle.setAttribute("aria-label","Open user message navigation"),toggle.setAttribute("aria-expanded","false"),toggle.setAttribute("data-codex-desktop-nav-toggle","true"),toggle.style.cssText="position:absolute;right:34px;top:50%;width:18px;height:30px;transform:translateY(-50%);border:1px solid var(--color-token-border,rgba(255,255,255,.14));border-radius:9px;background:var(--color-token-main-surface-primary,rgba(32,32,32,.92));color:var(--color-token-description-foreground,#999);font:inherit;font-size:13px;line-height:1;padding:0;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.18);";let rail=document.createElement("div");rail.style.cssText="width:30px;display:flex;flex-direction:column;gap:6px;align-items:flex-end;padding:6px 0;margin-left:auto;";let entries=[],frame=null,activeIndex=-1,isOpen=!1,labelFor=item=>{try{let label=item.getLabel();return typeof label==="string"?label.replace(/\\s+/g," ").trim():""}catch{return""}},escapeId=id=>typeof CSS<"u"&&CSS.escape!=null?CSS.escape(id):String(id).replace(/"/g,'\\\\"'),findTarget=item=>scrollRoot.querySelector('[data-content-search-unit-key="'+escapeId(item.id)+'"]'),navigate=async item=>{let target=findTarget(item);if(target==null&&onRevealItem!=null){await onRevealItem(item),target=findTarget(item)}target?.scrollIntoView({behavior:"smooth",block:"center"})},scrollActiveRowIntoView=()=>{let row=entries[activeIndex]?.row;row?.scrollIntoView({block:"center"})},setActive=index=>{if(index===activeIndex)return;activeIndex=index,state.activeIndex=index;for(let i=0;i<entries.length;i++){let active=i===index;entries[i].line.style.background=active?"var(--color-token-foreground,#ddd)":"var(--color-token-description-foreground,rgba(128,128,128,.45))",entries[i].line.style.opacity=active?"1":".65",entries[i].row.style.background=active?"var(--color-token-list-hover-background,rgba(127,127,127,.18))":"transparent",entries[i].row.style.boxShadow=active?"inset 3px 0 0 var(--color-token-foreground,#ddd)":"none",entries[i].row.setAttribute("aria-current",active?"true":"false")}},updateActive=()=>{frame=null;let rootRect=scrollRoot.getBoundingClientRect(),center=rootRect.top+scrollRoot.clientHeight/2,best=-1,distance=1/0;for(let i=0;i<items.length;i++){let target=findTarget(items[i]);if(target==null)continue;let rect=target.getBoundingClientRect(),next=Math.abs(rect.top+rect.height/2-center);next<distance&&(distance=next,best=i)}best>=0&&setActive(best)},scheduleActive=()=>{frame==null&&(frame=window.requestAnimationFrame(updateActive))},rememberPanelScroll=()=>{state.panelScrollTop=panel.scrollTop},isInsideRect=(event,element)=>{let x=event.clientX,y=event.clientY;if(!Number.isFinite(x)||!Number.isFinite(y))return!1;let rect=element.getBoundingClientRect(),pad=8;return x>=rect.left-pad&&x<=rect.right+pad&&y>=rect.top-pad&&y<=rect.bottom+pad},isInsideNavEvent=event=>{let path=typeof event.composedPath=="function"?event.composedPath():[];return path.includes(root)||path.includes(panel)||path.includes(toggle)||path.includes(rail)||isInsideRect(event,root)||isInsideRect(event,panel)||isInsideRect(event,toggle)||isInsideRect(event,rail)},setVisible=(visible,options={})=>{isOpen=visible,state.open=visible,panel.style.opacity=visible?"1":"0",panel.style.visibility=visible?"visible":"hidden",panel.style.transform=visible?"translate(0,-50%)":"translate(8px,-50%)",toggle.setAttribute("aria-expanded",visible?"true":"false"),toggle.textContent=visible?">":"<";if(visible){updateActive(),window.requestAnimationFrame(()=>{options.restore&&Number.isFinite(state.panelScrollTop)?panel.scrollTop=state.panelScrollTop:scrollActiveRowIntoView()})}};for(let i=0;i<items.length;i++){let item=items[i],label=labelFor(item)||"(No content)",line=document.createElement("button");line.type="button",line.title=label,line.setAttribute("data-codex-desktop-nav-index",String(i));let duration=Number(item.durationMs),width=Number.isFinite(duration)&&duration<6e4?12:Number.isFinite(duration)&&duration>6e5?20:16;line.style.cssText="width:"+width+"px;height:3px;border:0;border-radius:999px;padding:0;cursor:pointer;background:var(--color-token-description-foreground,rgba(128,128,128,.45));opacity:.65;transition:background 120ms ease,opacity 120ms ease,width 120ms ease;",line.addEventListener("click",event=>{event.preventDefault(),event.stopPropagation(),setActive(i),void navigate(item)}),rail.appendChild(line);let row=document.createElement("button");row.type="button",row.textContent=label,row.title=label,row.setAttribute("data-codex-desktop-nav-preview-index",String(i)),row.setAttribute("aria-current","false"),row.style.cssText="display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;border-radius:12px;padding:9px 12px;text-align:left;cursor:pointer;font:inherit;font-size:13px;line-height:1.35;background:transparent;color:var(--color-token-foreground,inherit);",row.addEventListener("click",event=>{event.preventDefault(),event.stopPropagation(),setActive(i),void navigate(item)}),row.addEventListener("mouseenter",()=>setActive(i)),list.appendChild(row),entries.push({line,row})}let close=()=>setVisible(!1),togglePanel=()=>setVisible(!isOpen),onDocumentClick=event=>{isOpen&&!isInsideNavEvent(event)&&close()},onKeyDown=event=>{event.key==="Escape"&&close()},previousPosition=host.style.position,changedPosition=getComputedStyle(host).position==="static";changedPosition&&(host.style.position="relative"),toggle.addEventListener("click",event=>{event.preventDefault(),event.stopPropagation(),togglePanel()}),root.addEventListener("click",event=>event.stopPropagation()),root.addEventListener("keydown",onKeyDown),panel.addEventListener("scroll",rememberPanelScroll,{passive:!0}),root.append(panel,toggle,rail),host.appendChild(root),document.addEventListener("click",onDocumentClick),scrollRoot.addEventListener("scroll",scheduleActive,{passive:!0}),window.addEventListener("resize",scheduleActive),Number.isInteger(state.activeIndex)&&state.activeIndex>=0&&state.activeIndex<entries.length&&setActive(state.activeIndex),setVisible(state.open===!0,{restore:!0}),scheduleActive();return()=>{frame!=null&&window.cancelAnimationFrame(frame),document.removeEventListener("click",onDocumentClick),scrollRoot.removeEventListener("scroll",scheduleActive),window.removeEventListener("resize",scheduleActive),panel.removeEventListener("scroll",rememberPanelScroll),root.remove(),changedPosition&&(host.style.position=previousPosition)}},[items,onRevealItem,getScrollElement]),null}`;
exports.DESKTOP_NATIVE_LEGACY_UI_SOURCE = COLLAPSED_HITBOX_HELPER;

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

function countAnyOccurrences(source, needles) {
    return needles
        .map((needle) => countOccurrences(source, needle))
        .reduce((sum, count) => sum + count, 0);
}

function findFirstPresent(source, needles, startIndex = 0) {
    const matches = needles
        .map((needle) => ({ needle, index: source.indexOf(needle, startIndex) }))
        .filter((match) => match.index !== -1)
        .sort((a, b) => a.index - b.index);
    return matches[0] ?? null;
}

function inspectDesktopNativeRailAssetText(source) {
    const componentCount = countOccurrences(source, COMPONENT_MARKER);
    const helperAnchorCount = countAnyOccurrences(source, DESKTOP_NATIVE_LEGACY_UI_HELPER_ANCHORS);
    const helperMarkerCount = countOccurrences(source, exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_MARKER);
    const toggleMarkerCount = countOccurrences(source, TOGGLE_MARKER);
    const stableStateMarkerCount = countOccurrences(source, STABLE_STATE_MARKER);
    const hookAnchorCount = countAnyOccurrences(source, DESKTOP_NATIVE_LEGACY_UI_HOOK_ANCHORS);
    const hookCount = countAnyOccurrences(source, DESKTOP_NATIVE_LEGACY_UI_HOOKS);
    const reasons = [];
    if (componentCount === 0) {
        return { state: "not-available", reasons: ["Desktop native navigation rail component was not found."] };
    }
    if (helperMarkerCount === 1 && hookCount === 1 && hookAnchorCount === 0 && toggleMarkerCount === 1 && stableStateMarkerCount >= 1) {
        return { state: "enabled", reasons };
    }
    if (helperMarkerCount === 1 && hookCount === 1 && hookAnchorCount === 0 && helperAnchorCount === 1) {
        return { state: "patchable", reasons };
    }
    if (helperMarkerCount === 0 && hookCount === 0 && helperAnchorCount === 1 && hookAnchorCount === 1) {
        return { state: "patchable", reasons };
    }
    reasons.push("Expected exactly one compatible desktop native rail legacy-UI injection shape.");
    return { state: "unknown", reasons };
}

function applyPatchToDesktopNativeRailAssetText(source) {
    const inspection = inspectDesktopNativeRailAssetText(source);
    if (inspection.state !== "patchable") {
        throw new Error(`Refusing to patch asset in state "${inspection.state}".`);
    }
    const existingHelperIndex = source.indexOf(exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_MARKER);
    if (existingHelperIndex !== -1) {
        const helperAnchor = findFirstPresent(source, DESKTOP_NATIVE_LEGACY_UI_HELPER_ANCHORS, existingHelperIndex + exports.DESKTOP_NATIVE_LEGACY_UI_HELPER_MARKER.length);
        if (helperAnchor == null) {
            throw new Error("Existing desktop helper end anchor was not found.");
        }
        return `${source.slice(0, existingHelperIndex)}${COLLAPSED_HITBOX_HELPER}${source.slice(helperAnchor.index)}`;
    }
    const helperAnchor = findFirstPresent(source, DESKTOP_NATIVE_LEGACY_UI_HELPER_ANCHORS);
    const hookAnchor = findFirstPresent(source, DESKTOP_NATIVE_LEGACY_UI_HOOK_ANCHORS);
    if (helperAnchor == null || hookAnchor == null) {
        throw new Error("Compatible desktop helper or hook anchor was not found.");
    }
    const hookReplacement = DESKTOP_NATIVE_LEGACY_UI_HOOKS[DESKTOP_NATIVE_LEGACY_UI_HOOK_ANCHORS.indexOf(hookAnchor.needle)];
    return source
        .replace(helperAnchor.needle, `${COLLAPSED_HITBOX_HELPER}${helperAnchor.needle}`)
        .replace(hookAnchor.needle, hookReplacement);
}
