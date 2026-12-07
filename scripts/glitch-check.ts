/**
 * Quick checks that the glitch fixes (CONVERSION_NOTES.md, G1–G27) work in the app.
 * Usage: bun scripts/glitch-check.ts [group] [--url http://localhost:3123]
 * Groups: pages, market, intel, traders, terminal, admin (default: all). Prints PASS/FAIL per check.
 * Works on the dev server and on a production build (bun run build && bun run start).
 */
import { chromium, type Page } from "playwright-core";

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const APP = arg("url", "http://localhost:3123").replace(/\/$/, "");
const GROUP = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "all";

let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
}
const go = async (p: Page, path: string) => {
  await p.click(`button.page-nav-btn[data-tab="${path}"]`);
  await p.waitForTimeout(400);
};
const TAB_OF_PATH: Record<string, string> = { "/intelligence": "pro" };
/** Dev builds expose window.__agrofix; a production build uses the locked page's "Upgrade to … (demo)" button. */
async function setPlan(p: Page, plan: string) {
  if (await p.evaluate(() => !!(window as any).__agrofix)) return p.evaluate((x) => (window as any).__agrofix.setPlan(x), plan);
  const path = new URL(p.url()).pathname;
  const back = TAB_OF_PATH[path] || path.slice(1);
  // Overview (Pro) is switched on from Overview; Traders and Enterprise from their locked pages.
  const locked = ({ pro: "overview", trader: "traders", enterprise: "enterprise" } as Record<string, string>)[plan];
  await go(p, locked);
  const upgrade = p.locator("button", { hasText: /^Upgrade to .*(\(demo\)|\(Pro\))$/ });
  if (await upgrade.count()) await upgrade.first().click();
  if (back !== locked) await go(p, back);
}
const text = (p: Page, sel: string) => p.locator(sel).first().innerText();

const GROUPS: Record<string, (p: Page) => Promise<void>> = {
  /** Sign in with any email and password, then open every page (production smoke test). */
  async pages(p) {
    await p.evaluate(() => localStorage.clear());
    await p.goto(`${APP}/`, { waitUntil: "load" });
    await p.waitForURL(/\/login/);
    await p.fill("#email", "someone@example.com");
    await p.fill("#password", "anything");
    await p.click(".login-btn");
    await p.waitForSelector("#mainApp");
    check("sign-in with any email and password", true, p.url());
    // The welcome walkthrough video opens shortly after each sign-in.
    await p.waitForSelector("#v81Pop.open");
    check("welcome video opens after sign-in", true);
    await p.click("#v81Pop .v81-close");
    check("welcome video closes", (await p.locator("#v81Pop.open").count()) === 0);
    for (const [tab, path] of Object.entries({ overview: "/overview", market: "/market", pro: "/intelligence", traders: "/traders", enterprise: "/enterprise", terminal: "/terminal" })) {
      await go(p, tab);
      const ok = new URL(p.url()).pathname === path && (await p.locator("#mainApp").innerText()).length > 200;
      check(`page ${path} opens`, ok);
    }
    for (const path of ["/overview", "/market", "/intelligence", "/traders", "/enterprise", "/terminal", "/login"]) {
      const r = await p.request.get(`${APP}${path}`);
      check(`GET ${path} → ${r.status()}`, r.status() === 200);
    }
    await p.goto(`${APP}/overview`, { waitUntil: "load" });
    await p.waitForSelector("#mainApp");
    await p.addStyleTag({ content: "#toastContainer, .toast-container, #v81Pop, nextjs-portal { display: none !important; }" });
  },

  async market(p) {
    await setPlan(p, "pro");
    // G8: the selected chart stays selected after a dashboard rebuild (currency change).
    await p.click('.chart-tab:has-text("Volatility")');
    await p.click('.currency-btn:has-text("NGN")');
    await p.waitForTimeout(600);
    check("G8 chart tab survives a refresh", await p.locator("#volatilityChart.active").count() === 1);
    await p.click('.currency-btn:has-text("USD")');
    // G9: legend colours follow the theme at once.
    const sw = () => p.locator("#marketLegend span >> nth=0").evaluate((e) => getComputedStyle(e).backgroundColor);
    const before = await sw();
    await p.click(".theme-toggle-corner");
    await p.waitForTimeout(300);
    const after = await sw();
    await p.click(".theme-toggle-corner");
    check("G9 donut legend follows the theme", before !== after, `${before} → ${after}`);

    await go(p, "market");
    // G6/G7: a 2-tonne order.
    await p.selectOption("#tradeQtyUnit", "tonne");
    await p.fill("#tradeQty", "2");
    await p.fill("#tradePrice", "300");
    await p.click('#advancedOrders .trade-btn:not(.sell)');
    await p.waitForSelector("#txModal").catch(async (e) => {
      console.log("toasts:", await p.locator(".toast").allInnerTexts(), "btns:", await p.locator(".trade-btn").count(), "url:", p.url());
      throw e;
    });
    const tx = await text(p, "#txContent");
    const qty = /Quantity:\s*(.+)/.exec(tx)?.[1].trim();
    const price = Number(/Price:\s*\$([\d.,]+)/.exec(tx)?.[1].replace(/,/g, ""));
    const total = Number(/Total Value:\s*\$([\d.,]+)/.exec(tx)?.[1].replace(/,/g, ""));
    check("G7 quantity keeps its unit", qty === "2 tonnes", qty);
    check("G7 total value = tonnes × 1000 × price per kg", Math.abs(total / (2000 * price) - 1) < 0.02, `price ${price}/kg, total ${total}`);
    await p.click("#txModal .modal-close");
    const pnl = await text(p, "#activePositions .position-header span");
    const pct = Math.abs(Number(/\(([-\d.]+)%\)/.exec(pnl)?.[1]));
    check("G6 P&L % is a sensible size", pct < 50, pnl);

    // G10/G11: synthetic planner.
    await p.click(".v66-toggle");
    await p.click('button:has-text("Use suggested size")');
    await p.waitForTimeout(200);
    const sug = (await text(p, 'b:has-text("Suggested size")')).replace(/\D/g, "");
    const box = await p.locator('#v66Plan label:has-text("Size (kg)") input').inputValue();
    check("G11 Size box shows the suggested size", box === sug, `box ${box}, suggested ${sug}`);
  },

  async intel(p) {
    await setPlan(p, "pro");
    await go(p, "pro");
    const backdrops = () => p.locator('[class*="z-[10000]"]').count();
    // G13: wait for a few live ticks, then open the price list.
    await p.waitForTimeout(6000);
    await p.click('#commodityIntelligence button:has-text("Price Charts")');
    const prices = await text(p, 'h2:has-text("Prices") >> xpath=../..');
    check("G13 price list has no 'undefined' months", !prices.includes("undefined"));
    // G14/G15: the ✕ closes the whole popup.
    await p.click('h2:has-text("Prices") + button');
    check("G14 ✕ closes the price popup and backdrop", (await backdrops()) === 0);
    await p.click('#commodityIntelligence button:has-text("Weather")');
    await p.click('h2:has-text("Regional Weather") + button');
    check("G15 ✕ closes the weather popup", (await backdrops()) === 0);
    // G18: changing a filter or the sort keeps the same controls (no redraw).
    const country = p.locator("#tradeMerchants .tr-ctrl select >> nth=0");
    const before = await country.elementHandle();
    await country.selectOption("Ghana");
    check("G18 merchant filter is not redrawn", await before!.evaluate((e) => e.isConnected));
    await country.selectOption("all");
    const sort = await p.locator("#routeOptimization select").elementHandle();
    await p.selectOption("#routeOptimization select", "landed");
    check("G18 route table is not redrawn", await sort!.evaluate((e) => e.isConnected));
    // G17: "Show all" expands the merchant list.
    const label = await text(p, '#tradeMerchants button:has-text("Show all")');
    await p.click('#tradeMerchants button:has-text("Show all")');
    check("G17 Show all expands the list", (await p.locator('#tradeMerchants button:has-text("Show all")').count()) === 0, label);
    // G16: the suggestion form can be closed.
    await p.click('#tradeMerchants button:has-text("Suggest Merchant")');
    await p.click('#merPanel button:has-text("Close")');
    check("G16 suggestion form closes", (await p.locator("#merOverlay").count()) === 0);
    // G12: the invoice builder keeps its Suggest buttons.
    await p.click("#routeOptimization .v49-mbtn >> nth=0");
    await p.click("#routeOptimization .v48-pop-item button >> nth=0");
    await p.waitForTimeout(1000);
    check("G12 Suggest exporter is visible in the invoice", await p.locator('#invPanel button:has-text("Suggest exporter")').isVisible());
    await p.click('#invPanel button:has-text("Suggest exporter")');
    await p.click('#merPanel button:has-text("Close")');
    await p.click('#invPanel button:has-text("Cancel")');
  },

  async traders(p) {
    await setPlan(p, "enterprise");
    // G19/G20: opening Enterprise leaves the Traders margin calculator alone.
    await go(p, "enterprise");
    await go(p, "traders");
    check("G19/G20 Enterprise doesn't prefill the margin calculator", (await p.inputValue("#marginBuyPrice")) === "" && (await text(p, "#marginGrossPT")) === "—");
    // G1/G2
    await p.click("#p2pModeOrders");
    const border = await p.locator("#p2pOrderCentre").evaluate((e) => getComputedStyle(e).borderTopWidth);
    check("G1 Orders & disputes box is styled", border === "1px", border);
    await p.click("#p2pModeSell");
    check("G2 seller note shown once", (await p.locator('.v57-note:has-text("Agrofix reviews identity")').count()) === 1);
    // G21: a negative margin per unit.
    await p.fill("#marginBuyPrice", "500");
    await p.fill("#marginSellPrice", "1");
    await p.click('button:has-text("Calculate Margin")');
    await p.waitForTimeout(200);
    const gross = await text(p, "#marginGrossPT");
    const color = await p.locator("#marginGrossPT").evaluate((e) => getComputedStyle(e).color);
    check("G21 negative margin reads −$… in red", gross.startsWith("−$") && !color.includes("success"), `${gross} ${color}`);
    // G22: currency change updates the shown result.
    await p.click('.currency-btn:has-text("NGN")');
    await p.waitForTimeout(200);
    check("G22 margin result follows the currency", (await text(p, "#marginTotalProfit")).includes("₦"), await text(p, "#marginTotalProfit"));
    await p.click('.currency-btn:has-text("USD")');
    // G24/G22 on Enterprise.
    await go(p, "enterprise");
    await p.click('#collateralTab button.trade-btn');
    await p.waitForTimeout(200);
    const net = await text(p, "#collateralNetValue");
    check("G24 valuation has thousands separators", /\d,\d{3}/.test(net), net);
    await p.click('.currency-btn:has-text("NGN")');
    await p.waitForTimeout(200);
    check("G22 valuation follows the currency", (await text(p, "#collateralNetValue")).includes("₦"), await text(p, "#collateralNetValue"));
    await p.click('.currency-btn:has-text("USD")');
    // G23: an empty request can't be sent.
    await p.click('#enterpriseSlot button:has-text("Request") >> nth=0');
    await p.click('button:has-text("Send request")');
    await p.waitForTimeout(200);
    check("G23 empty request is not sent", (await p.locator('text="Request received"').count()) === 0);
    await p.click('#entRequestOverlay button:has-text("Close")');
  },

  async terminal(p) {
    await setPlan(p, "pro");
    await go(p, "terminal");
    const ask = async (q: string) => {
      const n = await p.locator(".ag-terminal-answer").count();
      await p.fill("#terminalInput", q);
      await p.press("#terminalInput", "Enter");
      await p.waitForFunction((k) => document.querySelectorAll(".ag-terminal-answer").length > k, n);
      return p.locator(".ag-terminal-answer").last().innerText();
    };
    await ask("Compare maize prices across the available markets");
    const a = await ask("Should I invest in rice?");
    check("G26 invest question uses the named commodity", /outlook for Rice/i.test(a), a.split("\n")[1]);
    await p.click(".ag-terminal-clear");
    const display = await p.locator(".ag-terminal-archive button >> nth=0").evaluate((e) => getComputedStyle(e).display);
    check("G25 previous chats are styled", display === "flex", display);
  },

  async admin(p) {
    await setPlan(p, "pro");
    await go(p, "pro");
    await p.click('#tradeMerchants button:has-text("Suggest Merchant")');
    for (const [n, v] of [["name", "Check Agro Ltd"], ["reg", "RC-9"], ["tin", "TIN-9"], ["address", "9 Port Road"], ["contact", "Ada, ada@example.com"]])
      await p.fill(`#merPanel [name="${n}"]`, v);
    await p.click('#merPanel button:has-text("Submit for review")');
    await p.click('#merPanel button:has-text("Close")');
    await p.click("#userAvatar");
    await p.click('button:has-text("Admin dashboard")');
    await p.click('#adminDashboard button:has-text("Merchant verification")');
    const count = () => p.locator('#adminDashboard .v56-row:has-text("Check Agro Ltd") button:has-text("Approve")').count();
    const before = await count();
    await p.click('#adminDashboard .v56-row:has-text("Check Agro Ltd") button:has-text("Approve")');
    check("G27 approved suggestion leaves the review list", before === 1 && (await count()) === 0);
    check("G27 approved suggestion is listed as reviewed", (await p.locator('#adminDashboard .v56-row:has-text("Check Agro Ltd") .badge').innerText()) === "Approved");
    await p.click('#adminDashboard button:has-text("Close")');
  },
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => {
  if (sessionStorage.getItem("__seeded")) return;
  sessionStorage.setItem("__seeded", "1");
  localStorage.clear();
  localStorage.setItem("userEmail", "demo@agrofix.com");
});
const page = await ctx.newPage();
page.setDefaultTimeout(5000);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console: " + m.text());
});
page.on("dialog", (d) => d.accept().catch(() => {}));
await page.goto(`${APP}/overview`, { waitUntil: "load" });
await page.waitForSelector("#mainApp");
await page.addStyleTag({ content: "#toastContainer, .toast-container, #v81Pop, nextjs-portal { display: none !important; }" });
for (const [name, run] of Object.entries(GROUPS)) {
  if (GROUP !== "all" && GROUP !== name) continue;
  try {
    await run(page);
  } catch (e) {
    check(`${name}: ran to the end`, false, String(e).split("\n")[0]);
  }
}
check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
process.exit(failed ? 1 : 0);
