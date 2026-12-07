/**
 * Baseline screenshots of the original (legacy) Agrofix terminal.
 *
 * Run with Bun (no Node needed):
 *   bun scripts/capture-legacy.ts [url]
 *
 * Default URL is the live site. Uses the installed Google Chrome.
 * Output: screenshots/legacy/<viewport>/<theme>/<plan>/<page>.png
 */
import { chromium, type BrowserContext, type Page } from "playwright-core";
import { mkdir } from "node:fs/promises";

const URL = process.argv[2] ?? "https://agro-terminal.vercel.app/";
const OUT = "screenshots/legacy";

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, isMobile: false, hasTouch: false },
  phone: { width: 390, height: 844, isMobile: true, hasTouch: true },
} as const;
const THEMES = ["light", "dark"] as const;
const PLANS = ["free", "pro", "trader", "enterprise"] as const;
const PAGES = ["overview", "market", "pro", "traders", "enterprise", "terminal"] as const;

// Deterministic Math.random so repeated runs show the same demo numbers.
const SEED_RANDOM = `(() => {
  let a = 1234567;
  Math.random = function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();`;

// Toasts and the walkthrough popup cover content; hide them for screenshots.
const HIDE_POPUPS = `#toastContainer, .toast-container, #v81Pop { display: none !important; }`;

async function newContext(browser: Awaited<ReturnType<typeof chromium.launch>>, vp: keyof typeof VIEWPORTS, theme: string, signedIn: boolean) {
  const v = VIEWPORTS[vp];
  const ctx = await browser.newContext({
    viewport: { width: v.width, height: v.height },
    isMobile: v.isMobile,
    hasTouch: v.hasTouch,
    deviceScaleFactor: 1,
  });
  await ctx.addInitScript(SEED_RANDOM);
  await ctx.addInitScript(
    ({ signedIn, dark }) => {
      try {
        localStorage.clear();
        if (signedIn) localStorage.setItem("userEmail", "demo@agrofix.com");
        if (dark) localStorage.setItem("darkMode", "true");
      } catch {}
    },
    { signedIn, dark: theme === "dark" },
  );
  return ctx;
}

async function settle(page: Page, ms = 1500) {
  await page.waitForTimeout(ms);
}

async function shot(page: Page, file: string) {
  await mkdir(file.substring(0, file.lastIndexOf("/")), { recursive: true });
  await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let count = 0;
  try {
    for (const vp of Object.keys(VIEWPORTS) as (keyof typeof VIEWPORTS)[]) {
      for (const theme of THEMES) {
        // Login screen
        {
          const ctx: BrowserContext = await newContext(browser, vp, theme, false);
          const page = await ctx.newPage();
          await page.goto(URL, { waitUntil: "load" });
          if (theme === "dark") await page.evaluate(() => document.documentElement.classList.add("dark-mode"));
          await page.addStyleTag({ content: HIDE_POPUPS });
          await settle(page, 800);
          await shot(page, `${OUT}/${vp}/${theme}/login.png`);
          count++;
          await ctx.close();
        }
        // Signed in: every plan x page
        const ctx = await newContext(browser, vp, theme, true);
        const page = await ctx.newPage();
        await page.goto(URL, { waitUntil: "load" });
        await page.addStyleTag({ content: HIDE_POPUPS });
        await settle(page, 2000);
        for (const plan of PLANS) {
          await page.evaluate((p) => (window as any).setWebPlan(p), plan);
          for (const tab of PAGES) {
            await page.evaluate((t) => (window as any).switchTab(t), tab);
            await page.evaluate(() => window.scrollTo(0, 0));
            await settle(page, 1300);
            await shot(page, `${OUT}/${vp}/${theme}/${plan}/${tab}.png`);
            count++;
            process.stdout.write(`\r${count} screenshots`);
          }
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`\nDone: ${count} screenshots in ${OUT}/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
