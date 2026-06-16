"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DESKTOP_RAIL_HOOK_MARKER = exports.DESKTOP_RAIL_HELPER_MARKER = exports.DESKTOP_RAIL_MK_ANCHOR = exports.DESKTOP_RAIL_HELPER_ANCHOR = void 0;
exports.inspectDesktopRailAssetText = inspectDesktopRailAssetText;
exports.applyPatchToDesktopRailAssetText = applyPatchToDesktopRailAssetText;
exports.DESKTOP_RAIL_HELPER_ANCHOR = "}),t}var Am=";
exports.DESKTOP_RAIL_MK_ANCHOR = "),[ne,e,xe,z]),Ce=";
exports.DESKTOP_RAIL_HELPER_MARKER = "function codexDesktopUseNavigationRail(";
exports.DESKTOP_RAIL_HOOK_MARKER = "codexDesktopUseNavigationRail({containerRef:oe,conversationId:e,turns:g,scrollToTurn:t=>Se.scrollToTurn(t)})";
const COMPONENT_MARKER = "data-content-search-turn-key";
const INJECTED_HELPERS = `
function codexDesktopNormalizeRailText(e){return typeof e!=="string"?"":e.replace(/\\s+/g," ").trim()}function codexDesktopBuildRailItems(e){let t=[];if(!Array.isArray(e))return t;for(let n=0;n<e.length;n++){let r=e[n];if(r==null||!Array.isArray(r.items))continue;for(let i of r.items)if(i!=null&&i.type===\`user-message\`&&typeof i.message==="string"){let a=codexDesktopNormalizeRailText(i.message);a.length!==0&&t.push({turnKey:Om(r.turnId,n),preview:a});break}}return t}function codexDesktopFindRailHost(e){return e==null?null:e.closest("[data-vscode-context]")??e.parentElement}function codexDesktopFindScrollParent(e){let t=e?.parentElement??null;for(;t!=null;){let e=window.getComputedStyle(t);if(/(auto|scroll)/.test(e.overflowY))return t;t=t.parentElement}return null}function codexDesktopFindTurnElement(e,t){if(e==null)return null;let n=t.replaceAll('"',\`\\\\\\"\`);return e.querySelector(\`[data-content-search-turn-key="\${n}"]\`)}function codexDesktopCreateRailShell(){let e=document.createElement("div");e.setAttribute("data-codex-desktop-nav-rail","true"),e.style.cssText="position:absolute;top:50%;right:12px;transform:translateY(-50%);z-index:30;display:flex;align-items:center;gap:12px;pointer-events:auto;";let t=document.createElement("div");t.style.cssText="width:min(420px,calc(100vw - 96px));max-height:min(70vh,640px);overflow:auto;padding:8px;border-radius:18px;border:1px solid var(--color-token-border, rgba(255,255,255,0.12));background:color-mix(in srgb, var(--color-token-main-surface-primary, rgba(32,32,32,0.96)) 94%, transparent);box-shadow:0 16px 48px rgba(0,0,0,0.22);backdrop-filter:blur(12px);opacity:0;visibility:hidden;transform:translateX(8px);transition:opacity 140ms ease,transform 140ms ease,visibility 140ms ease;";let n=document.createElement("div");n.style.cssText="display:flex;flex-direction:column;gap:6px;";let r=document.createElement("div");r.style.cssText="display:flex;flex-direction:column;gap:6px;padding:8px 6px;";return e.append(t,r),{root:e,panel:t,list:n,rail:r}}function codexDesktopSetRailPanelVisible(e,t){e.panel.style.opacity=t?"1":"0",e.panel.style.visibility=t?"visible":"hidden",e.panel.style.transform=t?"translateX(0)":"translateX(8px)"}function codexDesktopUseNavigationRail(e){let t=(0,Z.useMemo)(()=>codexDesktopBuildRailItems(e.turns),[e.turns]),n=(0,Z.useRef)(e.scrollToTurn);n.current=e.scrollToTurn,(0,Z.useEffect)(()=>{let r=e.containerRef.current;if(r==null)return;let i=codexDesktopFindRailHost(r);if(i==null)return;let a=i.querySelector('[data-codex-desktop-nav-rail="true"]');a!=null&&a.remove();if(t.length<2)return;let o=window.getComputedStyle(i).position,s=o==="static";s&&(i.style.position="relative");let c=codexDesktopCreateRailShell(),l=-1,u=null,d=codexDesktopFindScrollParent(r),f=null,p=!1,m=()=>{f!=null||(f=window.requestAnimationFrame(()=>{f=null,h()}))},h=()=>{let e=d?.getBoundingClientRect(),n=e==null?window.innerHeight/2:e.top+d.clientHeight/2,i=l,a=1/0;for(let e=0;e<t.length;e++){let o=codexDesktopFindTurnElement(r,t[e].turnKey);if(o==null)continue;let s=o.getBoundingClientRect(),c=Math.abs(s.top+s.height/2-n);c<a&&(a=c,i=e)}i!==l&&(l=i,g())},g=()=>{c.rail.replaceChildren(),c.list.replaceChildren();for(let i=0;i<t.length;i++){let a=t[i],o=i===l,s=document.createElement("button");s.type="button",s.title=\`定位到第 \${i+1} 条消息\`,s.style.cssText=\`width:18px;height:3px;border:0;border-radius:999px;cursor:pointer;transition:background 120ms ease,opacity 120ms ease;background:\${o?"var(--color-token-text-primary, #111)":"var(--color-token-border, rgba(128,128,128,0.45))"};opacity:\${o?"1":"0.8"};\`,s.addEventListener("click",()=>{Promise.resolve(n.current(a.turnKey)).catch(()=>{codexDesktopFindTurnElement(r,a.turnKey)?.scrollIntoView({block:"center",behavior:"smooth"})}),l=i,g()}),c.rail.appendChild(s);let d=document.createElement("button");d.type="button",d.textContent=a.preview,d.title=a.preview,d.style.cssText=\`display:block;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:0;border-radius:14px;padding:10px 14px;text-align:left;cursor:pointer;font-size:13px;line-height:1.35;background:\${o?"var(--color-token-list-hover-background, rgba(127,127,127,0.18))":"transparent"};color:var(--color-token-text-primary, inherit);\`,d.addEventListener("click",()=>{Promise.resolve(n.current(a.turnKey)).catch(()=>{codexDesktopFindTurnElement(r,a.turnKey)?.scrollIntoView({block:"center",behavior:"smooth"})}),l=i,g()}),c.list.appendChild(d)}c.panel.replaceChildren(c.list)},_=()=>{p=!0,codexDesktopSetRailPanelVisible(c,!0)},v=e=>{let t=e.relatedTarget;t instanceof Node&&c.root.contains(t)||(p=!1,codexDesktopSetRailPanelVisible(c,!1))},y=new MutationObserver(m);return c.root.addEventListener("mouseenter",_),c.root.addEventListener("mouseleave",v),c.rail.style.cssText="display:flex;flex-direction:column;gap:6px;align-items:flex-end;padding:6px 0;",c.panel.appendChild(c.list),i.appendChild(c.root),d?.addEventListener("scroll",m,{passive:!0}),window.addEventListener("resize",m),y.observe(r,{childList:!0,subtree:!0}),g(),m(),()=>{f!=null&&window.cancelAnimationFrame(f),y.disconnect(),d?.removeEventListener("scroll",m),window.removeEventListener("resize",m),c.root.remove(),s&&(i.style.position=o)}} ,[e.containerRef,e.conversationId,t])}
`;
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
function inspectDesktopRailAssetText(source) {
    const componentCount = countOccurrences(source, COMPONENT_MARKER);
    const helperAnchorCount = countOccurrences(source, exports.DESKTOP_RAIL_HELPER_ANCHOR);
    const mkAnchorCount = countOccurrences(source, exports.DESKTOP_RAIL_MK_ANCHOR);
    const helperMarkerCount = countOccurrences(source, exports.DESKTOP_RAIL_HELPER_MARKER);
    const hookMarkerCount = countOccurrences(source, exports.DESKTOP_RAIL_HOOK_MARKER);
    const reasons = [];
    if (componentCount === 0) {
        reasons.push("Desktop conversation thread component was not found.");
        return {
            state: "not-available",
            reasons,
        };
    }
    if (helperMarkerCount === 1 && hookMarkerCount === 1) {
        return {
            state: "enabled",
            reasons,
        };
    }
    if (helperMarkerCount === 0 && hookMarkerCount === 0 && helperAnchorCount === 1 && mkAnchorCount === 1) {
        return {
            state: "patchable",
            reasons,
        };
    }
    reasons.push("Expected exactly one compatible desktop rail injection shape.");
    return {
        state: "unknown",
        reasons,
    };
}
function applyPatchToDesktopRailAssetText(source) {
    const inspection = inspectDesktopRailAssetText(source);
    if (inspection.state !== "patchable") {
        throw new Error(`Refusing to patch asset in state "${inspection.state}".`);
    }
    return source
        .replace(exports.DESKTOP_RAIL_HELPER_ANCHOR, `}),t}${INJECTED_HELPERS}var Am=`)
        .replace(exports.DESKTOP_RAIL_MK_ANCHOR, `),[ne,e,xe,z]);${exports.DESKTOP_RAIL_HOOK_MARKER};let Ce=`);
}
