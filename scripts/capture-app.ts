/**
 * Screenshots of the new Next.js app, matching scripts/capture-legacy.ts, for side-by-side checks.
 *
 *   bun scripts/capture-app.ts [--url http://localhost:3123] [--pages overview,market]
 *                              [--plans free,pro] [--viewports desktop] [--themes light] [--login]
 *
 * Needs the dev server running (bun run dev --port 3123): it uses a development-only plan hook.
 * Output: screenshots/app/<viewport>/<theme>/<plan>/<page>.png (same layout as the legacy set).
 */
import { chromium, type Page } from "playwright-core";
import { mkdir } from "node:fs/promises";

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const URL = arg("url", "http://localhost:3123").replace(/\/$/, "");
const OUT = "screenshots/app";
const VIEWPORTS = {
  desktop: { width: 1440, height: 900, isMobile: false, hasTouch: false },
  phone: { width: 390, height: 844, isMobile: true, hasTouch: true },
} as const;
const pick = <T extends string>(name: string, all: readonly T[]) => arg(name, all.join(",")).split(",") as T[];
const viewports = pick("viewports", ["desktop", "phone"] as const);
const themes = pick("themes", ["light", "dark"] as const);
const plans = pick("plans", ["free", "pro", "trader", "enterprise"] as const);
const pages = pick("pages", ["overview", "market", "pro", "traders", "enterprise", "terminal"] as const);
const withLogin = process.argv.includes("--login");

const SEED_RANDOM = `(() => {
  let a = 1234567;
  Math.random = function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();`;
const HIDE_POPUPS = `#toastContainer, .toast-container, #v81Pop, nextjs-portal { display: none !important; }`;

async function shot(page: Page, file: string) {
  await mkdir(file.substring(0, file.lastIndexOf("/")), { recursive: true });
  await page.screenshot({ path: file, fullPage: true, animations: "disabled" });
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let count = 0;
  try {
    for (const vp of viewports) {
      for (const theme of themes) {
        const v = VIEWPORTS[vp];
        const mkCtx = async (signedIn: boolean) => {
          const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, isMobile: v.isMobile, hasTouch: v.hasTouch, deviceScaleFactor: 1 });
          await ctx.addInitScript(SEED_RANDOM);
          await ctx.addInitScript(
            ({ signedIn, dark }) => {
              try {
                if (sessionStorage.getItem("__seeded")) return;
                sessionStorage.setItem("__seeded", "1");
                localStorage.clear();
                if (signedIn) localStorage.setItem("userEmail", "demo@agrofix.com");
                if (dark) localStorage.setItem("darkMode", "true");
              } catch {}
            },
            { signedIn, dark: theme === "dark" },
          );
          return ctx;
        };
        if (withLogin) {
          const ctx = await mkCtx(false);
          const page = await ctx.newPage();
          await page.goto(`${URL}/login`, { waitUntil: "load" });
          if (theme === "dark") await page.evaluate(() => document.documentElement.classList.add("dark-mode"));
          await page.addStyleTag({ content: HIDE_POPUPS });
          await page.waitForTimeout(800);
          await shot(page, `${OUT}/${vp}/${theme}/login.png`);
          count++;
          await ctx.close();
        }
        const ctx = await mkCtx(true);
        const page = await ctx.newPage();
        await page.goto(`${URL}/overview`, { waitUntil: "load" });
        await page.waitForSelector("#mainApp");
        await page.addStyleTag({ content: HIDE_POPUPS });
        await page.waitForTimeout(1500);
        for (const plan of plans) {
          await page.evaluate((p) => (window as any).__agrofix.setPlan(p), plan);
          for (const tab of pages) {
            await page.evaluate((t) => (document.querySelector(`button.page-nav-btn[data-tab="${t}"]`) as HTMLButtonElement)?.click(), tab);
            await page.waitForFunction((t) => document.querySelector(`button.page-nav-btn[data-tab="${t}"]`)?.classList.contains("active"), tab);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(1300);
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
