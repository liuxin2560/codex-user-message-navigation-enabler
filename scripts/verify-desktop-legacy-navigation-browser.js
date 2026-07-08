"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const rule = require("../dist/core/desktopNativeRailPatchRule");

function loadPlaywright() {
    const candidates = [
        "playwright-core",
        "C:/Users/25604/Documents/Codex/2026-06-12/files-mentioned-by-the-user-codex/work/codex-nav-enabler/node_modules/playwright-core",
    ];
    for (const candidate of candidates) {
        try {
            return require(candidate);
        }
        catch {
            // Try the next local runtime.
        }
    }
    throw new Error("playwright-core is unavailable");
}

function findBrowserExecutable() {
    return [
        path.join(process.env["PROGRAMFILES(X86)"] ?? "", "Microsoft/Edge/Application/msedge.exe"),
        path.join(process.env.PROGRAMFILES ?? "", "Microsoft/Edge/Application/msedge.exe"),
        path.join(process.env["PROGRAMFILES(X86)"] ?? "", "Google/Chrome/Application/chrome.exe"),
        path.join(process.env.PROGRAMFILES ?? "", "Google/Chrome/Application/chrome.exe"),
    ].find((candidate) => fs.existsSync(candidate));
}

async function main() {
    const { chromium } = loadPlaywright();
    const executablePath = findBrowserExecutable();
    assert.ok(executablePath, "Edge or Chrome must be installed");
    const browser = await chromium.launch({ executablePath, headless: true });
    const outputPath = path.join(__dirname, "..", "verification", "desktop-legacy-navigation-browser.png");
    try {
        const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, colorScheme: "dark" });
        const messages = Array.from({ length: 8 }, (_, index) => (
            `<div class="message" data-content-search-unit-key="item-${index}"><div class="bubble">User message ${index + 1}</div></div>`
        )).join("");
        await page.setContent(`<!doctype html><style>
          :root{color-scheme:dark;--color-token-foreground:#eee;--color-token-description-foreground:#777;--color-token-main-surface-primary:#181818;--color-token-dropdown-background:#181818;--color-token-border:#383838;--color-token-list-hover-background:#333}
          body{margin:0;background:#111;color:#eee;font-family:Arial,sans-serif}.host{position:relative;width:900px;height:680px;margin:30px auto;border:1px solid #333;background:#181818}.scroll{height:100%;overflow-y:auto;padding-right:70px;box-sizing:border-box}.message{height:300px;padding:24px;box-sizing:border-box;border-bottom:1px solid #333}.bubble{padding:16px;border-radius:16px;background:#252525}.outside{position:fixed;left:16px;top:16px}
        </style><button class="outside">outside</button><div class="host"><div class="scroll">${messages}</div></div>`);
        await page.evaluate((source) => {
            window.__cleanups = [];
            window.k = { useEffect(effect) { window.__cleanups.push(effect()); } };
            window.pe = () => ({ getScrollElement: () => document.querySelector(".scroll") });
            window.eval(`${source};window.__legacyRail=codexDesktopLegacyNavigationRail;`);
            window.__makeLegacyRailItems = () => Array.from({ length: 8 }, (_, index) => ({
                id: `item-${index}`,
                durationMs: index * 240000,
                getLabel: () => `User message ${index + 1} preview`,
            }));
            window.__legacyRail({ items: window.__makeLegacyRailItems(), onRevealItem: async () => {} });
        }, rule.DESKTOP_NATIVE_LEGACY_UI_SOURCE);

        const rail = page.locator('[data-codex-desktop-nav-rail="true"]');
        const panel = page.locator('[data-codex-desktop-nav-panel="true"]');
        const toggle = page.locator('[data-codex-desktop-nav-toggle="true"]');
        await rail.waitFor();
        const collapsed = await rail.boundingBox();
        assert.ok(collapsed && collapsed.width <= 60, `collapsed rail is too wide: ${collapsed?.width}`);
        assert.equal(await panel.evaluate((element) => getComputedStyle(element).visibility), "hidden");

        await page.evaluate(() => {
            document.querySelector(".scroll").scrollTop = 900;
        });
        await toggle.click();
        await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-codex-desktop-nav-panel="true"]')).visibility === "visible");
        assert.equal(await page.locator("[data-codex-desktop-nav-preview-index]").count(), 8);
        assert.equal(await page.locator('[data-codex-desktop-nav-preview-index][aria-current="true"]').count(), 1);
        const activeRowTopDelta = await page.evaluate(() => {
            const panel = document.querySelector('[data-codex-desktop-nav-panel="true"]').getBoundingClientRect();
            const active = document.querySelector('[data-codex-desktop-nav-preview-index][aria-current="true"]').getBoundingClientRect();
            return Math.abs((panel.top + panel.height / 2) - (active.top + active.height / 2));
        });
        assert.ok(activeRowTopDelta < 80, `active row was not centered in the panel: ${activeRowTopDelta}`);

        await panel.evaluate((element) => {
            element.scrollTop = element.scrollHeight;
            element.dispatchEvent(new Event("scroll", { bubbles: true }));
        });
        await page.waitForTimeout(150);
        assert.equal(await panel.evaluate((element) => getComputedStyle(element).visibility), "visible");

        await page.evaluate(() => {
            while (window.__cleanups.length > 0) {
                const cleanup = window.__cleanups.pop();
                if (typeof cleanup === "function") {
                    cleanup();
                }
            }
            window.__legacyRail({ items: window.__makeLegacyRailItems(), onRevealItem: async () => {} });
        });
        await page.waitForTimeout(150);
        assert.equal(await panel.evaluate((element) => getComputedStyle(element).visibility), "visible");

        await page.locator('[data-codex-desktop-nav-preview-index="1"]').click();
        await page.waitForTimeout(700);
        const centeredDelta = await page.evaluate(() => {
            const root = document.querySelector(".scroll").getBoundingClientRect();
            const target = document.querySelector('[data-content-search-unit-key="item-1"]').getBoundingClientRect();
            return Math.abs((root.top + root.height / 2) - (target.top + target.height / 2));
        });
        assert.ok(centeredDelta < 12, `preview click did not center the target: ${centeredDelta}`);
        assert.equal(await panel.evaluate((element) => getComputedStyle(element).visibility), "visible");

        await page.locator(".outside").click();
        await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-codex-desktop-nav-panel="true"]')).visibility === "hidden");

        await page.screenshot({ path: outputPath, fullPage: true });
        process.stdout.write(`${JSON.stringify({ status: "passed", collapsedWidth: collapsed.width, previewCount: 8, activeRowTopDelta, centeredDelta, outputPath }, null, 2)}\n`);
    }
    finally {
        await browser.close();
    }
}

main().catch((error) => {
    console.error(error.stack ?? error);
    process.exitCode = 1;
});
