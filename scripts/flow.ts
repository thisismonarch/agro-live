/**
 * Click-through check: runs the same steps on the original site and on the new app, saving a
 * screenshot after each step and every toast message shown, so behaviour can be compared.
 *
 *   bun scripts/flow.ts <flow> [--only legacy|app] [--legacy-url …] [--url http://localhost:3123]
 *   bun scripts/compare.ts flow/<flow>/<step> …     (or --all)
 *
 * Output: screenshots/<legacy|app>/flow/<flow>/<nn-step>.png and …/toasts.json.
 * Browser prompt()/confirm() dialogs are accepted with their default value (an empty prompt gets
 * "Demo note from the flow") and logged with the toasts.
 * Flows: intel, traders, margin, margin-ent, enterprise, terminal, terminal-qa, overlays
 */
import { chromium, type Page } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const arg = (name: string, def: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const FLOW = process.argv[2];
const LEGACY_URL = arg("legacy-url", "https://agro-terminal.vercel.app/");
const APP_URL = arg("url", "http://localhost:3123").replace(/\/$/, "");
const ONLY = arg("only", "");

const SEED_RANDOM = `(() => {
  let a = 1234567;
  Math.random = function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();`;
// Records every toast (they are hidden in screenshots).
const RECORD_TOASTS = `(() => {
  window.__toasts = [];
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType === 1 && n.classList.contains('toast')) window.__toasts.push(n.textContent.trim());
  }))).observe(document, { childList: true, subtree: true });
})();`;
const HIDE_POPUPS = `#toastContainer, .toast-container, #v81Pop, nextjs-portal { display: none !important; }`;

type Side = "legacy" | "app";
interface Step {
  name: string;
  run?: (page: Page, side: Side) => Promise<unknown>;
  /** Element to capture; default is the visible viewport. */
  shot?: string;
  wait?: number;
}

const goPage = (tab: string) => async (page: Page) => {
  await page.click(`button.page-nav-btn[data-tab="${tab}"]`);
  await page.evaluate(() => window.scrollTo(0, 0));
};
const setPlan = (plan: string) => async (page: Page, side: Side) => {
  if (side === "legacy") await page.evaluate((p) => (window as any).setWebPlan(p), plan);
  else await page.evaluate((p) => (window as any).__agrofix.setPlan(p), plan);
};
const backdrop = (page: Page) => page.mouse.click(8, 8);

// Orders created by the traders flow, picked by seller name (ids differ between runs).
const O1 = '#p2pOrdersList article:has-text("Seller: Northern Grain")';
const O2 = '#p2pOrdersList article:has-text("Seller: Abakaliki")';
const O3 = '#p2pOrdersList article:has-text("Seller: Kano Rice Mills")';

const DC = "#dcOverlay > .dc-panel";
const ER = "#entRequestOverlay > .dc-panel";
const WA = "#walletActionModal .wallet-action-dialog";
const AD = "#adminDashboard .v56-admin-card";
const openDC = async (p: Page, side: Side) => {
  if (side === "legacy") await p.evaluate("openDisputeCentre()");
  else await p.evaluate(() => (window as any).__agrofix.openDisputeCentre());
};

const FLOWS: Record<string, Step[]> = {
  intel: [
    { name: "start", run: async (p, s) => (await setPlan("pro")(p, s), goPage("pro")(p)), shot: "#proSlot" },
    { name: "merchant-popup", run: (p) => p.click("#routeOptimization .v49-mbtn >> nth=0"), shot: "#routeOptimization" },
    { name: "sort-landed", run: (p) => p.selectOption("#routeOptimization select", "landed"), shot: "#routeOptimization" },
    { name: "sort-all", run: (p) => p.selectOption("#routeOptimization select", "all"), shot: "#routeOptimization" },
    { name: "options-more", run: (p) => p.click("#routes .v49-more >> nth=0"), shot: "#routes" },
    { name: "option-popup", run: (p) => p.click("#routes .v49-mbtn >> nth=0"), shot: "#routes" },
    { name: "compliance-more", run: (p) => p.click("#complianceAlerts .v49-more"), shot: "#complianceAlerts" },
    { name: "weather-more", run: (p) => p.click("#weatherContent .v49-more"), shot: "#weatherContent" },
    { name: "weather-less", run: (p) => p.click("#weatherContent .v49-more"), shot: "#weatherContent" },
    {
      name: "merchant-filter",
      run: async (p) => {
        await p.selectOption("#tradeMerchants .tr-ctrl select >> nth=0", "Ghana");
        await p.selectOption("#tradeMerchants .tr-ctrl select >> nth=1", "import");
      },
      shot: "#tradeMerchants",
    },
    {
      name: "merchant-search",
      run: async (p) => {
        await p.selectOption("#tradeMerchants .tr-ctrl select >> nth=0", "all");
        await p.selectOption("#tradeMerchants .tr-ctrl select >> nth=1", "all");
        await p.fill('#tradeMerchants input[type="search"]', "trading");
        await p.press('#tradeMerchants input[type="search"]', "Enter");
      },
      shot: "#tradeMerchants",
    },
    { name: "merchant-show-all", run: (p) => p.click('#tradeMerchants button:has-text("Show all")'), shot: "#tradeMerchants" },
    { name: "merchants-collapse", run: (p) => p.click("#tradeMerchantsSection summary"), shot: "#tradeBlock" },
    { name: "merchants-expand", run: (p) => p.click("#tradeMerchantsSection summary") },
    { name: "invoice-open", run: (p) => p.click("#routeOptimization .v48-pop-item button >> nth=0"), wait: 900 },
    { name: "invoice-fob", run: (p) => p.selectOption("#invPanel .dc-cols select >> nth=0", "FOB"), wait: 900 },
    { name: "invoice-qty", run: (p) => p.fill('#invPanel input[type="number"] >> nth=0', "250"), wait: 900 },
    { name: "invoice-lane", run: (p) => p.selectOption("#invPanel select >> nth=0", "3"), wait: 900 },
    { name: "invoice-issue", run: (p) => p.click("#invPanel .dc-btn.primary"), wait: 1200 },
    { name: "invoice-list", run: (p) => p.click('#invViewPanel button:has-text("Close")'), shot: "#tradeInvoices" },
    { name: "invoice-paid", run: (p) => p.click('#tradeInvoices button:has-text("Mark paid")'), shot: "#tradeInvoices" },
    { name: "option-invoice", run: (p) => p.click("#routes .v48-pop-item button >> nth=0"), wait: 900 },
    { name: "invoice-cancel", run: (p) => p.click('#invPanel button:has-text("Cancel")') },
    { name: "preview-price", run: (p) => p.click('#commodityIntelligence button:has-text("Price Charts")') },
    { name: "preview-price-x", run: (p) => p.click('h2:has-text("Prices") + button') },
    { name: "preview-closed", run: (p) => backdrop(p) },
    { name: "preview-volatility", run: (p) => p.click('#commodityIntelligence button:has-text("Volatility")') },
    { name: "preview-routes", run: async (p) => (await backdrop(p), p.click('#commodityIntelligence button:has-text("Routes")')) },
    { name: "preview-weather", run: async (p) => (await backdrop(p), p.click('#commodityIntelligence button:has-text("Weather")')) },
    { name: "preview-weather-x", run: (p) => p.click('h2:has-text("Regional Weather") + button') },
    { name: "provenance", run: async (p) => (await backdrop(p), p.click("#commodityIntelligence .intelligence-info-button")) },
    { name: "product-wheat", run: (p) => p.selectOption("#productSelect", "wheat"), shot: "#proSlot", wait: 1500 },
    { name: "suggest-form", run: (p) => p.click('#tradeMerchants button:has-text("Suggest Merchant")'), wait: 900 },
    {
      name: "suggest-sent",
      run: async (p) => {
        for (const [n, v] of [["name", "Test Agro Ltd"], ["reg", "RC-1"], ["tin", "TIN-1"], ["address", "1 Port Road"], ["contact", "Ada, ada@example.com"]])
          await p.fill(`#merPanel [name="${n}"]`, v);
        await p.click('#merPanel button[type="submit"]');
      },
      wait: 900,
    },
  ],
  traders: [
    { name: "start", run: async (p, s) => (await setPlan("trader")(p, s), goPage("traders")(p)), shot: "#p2pListingGrid" },
    { name: "buy-open", run: (p) => p.click("#p2pListingGrid .p2p-action >> nth=0"), shot: "#p2pBuyPanel" },
    { name: "buy-errors", run: (p) => p.click('#p2pBuyPanel button:has-text("Review order")'), shot: "#p2pBuyPanel" },
    {
      name: "buy-review",
      run: async (p) => {
        await p.selectOption("#pbCountry", "Ghana");
        await p.fill("#pbCity", "Accra");
        await p.fill("#pbAddress", "12 Ring Road, Osu, near the Castle");
        await p.click('#p2pBuyPanel button:has-text("Review order")');
      },
      shot: "#p2pBuyPanel",
    },
    { name: "buy-edit", run: (p) => p.click('#p2pBuyPanel button:has-text("Edit details")'), shot: "#p2pBuyPanel" },
    {
      name: "buy-place",
      run: async (p) => {
        await p.click('#p2pBuyPanel button:has-text("Review order")');
        await p.click('#p2pBuyPanel button:has-text("Place order")');
      },
    },
    { name: "back-to-buy", run: (p) => p.click("#p2pModeBuy"), shot: "#p2pOffersPanel" },
    { name: "make-offer", run: (p) => p.click("#p2pListingGrid .p2p-secondary >> nth=1"), shot: "#p2pOffersPanel" },
    { name: "offer-counter", run: (p) => p.click('#p2pOffersList button:has-text("Counter") >> nth=0'), shot: "#p2pOffersPanel" },
    { name: "offer-accept-counter", run: (p) => p.click('#p2pOffersList button:has-text("Accept counter")'), shot: "#p2pOffersPanel" },
    { name: "offer-decline", run: (p) => p.click('#p2pOffersList button:has-text("Decline") >> nth=0'), shot: "#p2pOffersPanel" },
    {
      name: "buy-cancel",
      run: async (p) => {
        await p.click("#p2pListingGrid .p2p-action >> nth=2");
        await p.fill("#pbCity", "Nairobi");
        await p.click('#p2pBuyPanel button:has-text("Cancel")');
      },
    },
    { name: "sell-mode", run: (p) => p.click("#p2pModeSell"), shot: "#p2pSellerWorkspace" },
    { name: "listing-form", run: (p) => p.click('#p2pSellerWorkspace .p2p-seller-actions button:has-text("List a commodity")'), shot: "#p2pSellerWorkspace", wait: 1200 },
    {
      name: "listing-locked",
      run: async (p) => {
        await p.selectOption('#p2pListingForm [name="commodity"]', "Rice");
        for (const [n, v] of [["city", "Kano"], ["quantity", "12000"], ["price", "0.45"], ["minimum", "1000"], ["grade", "Parboiled, Grade A"], ["etaDomestic", "2–4 business days"], ["etaNigeria", "2–4 business days"], ["etaRegional", "6–9 business days"], ["seller", "Kano Rice Mills"]])
          await p.fill(`#p2pListingForm [name="${n}"]`, v);
        await p.click('#p2pListingForm button[type="submit"]');
      },
      shot: "#p2pListingFormPanel",
    },
    {
      name: "verify-submit",
      run: async (p) => {
        for (const [n, v] of [["businessName", "Kano Rice Mills Ltd"], ["region", "Kano State"], ["stockLocation", "Dawanau, Dawakin Tofa LGA"]])
          await p.fill(`#p2pVerificationForm [name="${n}"]`, v);
        await p.click('#p2pVerificationForm button[type="submit"]');
      },
      shot: "#p2pSellerVerification",
    },
    { name: "back-to-buy-2", run: (p) => p.click("#p2pModeBuy") },
    {
      name: "verified-publish",
      run: async (p, side) => {
        if (side === "legacy") await p.evaluate("p2pSellerVerification.identity='Verified · demo'; p2pSellerVerification.stock='Verified · demo'");
        else await p.evaluate(() => (window as any).__agrofix.verifySeller());
        await p.click("#p2pModeSell");
        await p.click('#p2pSellerWorkspace .p2p-seller-actions button:has-text("List a commodity")');
        await p.waitForTimeout(900);
        await p.click('#p2pListingForm button[type="submit"]');
      },
      shot: "#p2pSellerWorkspace",
    },
    { name: "listing-pause", run: (p) => p.click('#p2pSellerListings button:has-text("Pause listing")'), shot: "#p2pSellerListings" },
    { name: "listing-reactivate", run: (p) => p.click('#p2pSellerListings button:has-text("Reactivate")'), shot: "#p2pSellerListings" },
    { name: "own-card", run: (p) => p.click("#p2pModeBuy"), shot: "#p2pListingGrid" },
    {
      name: "offer-on-own",
      run: async (p) => {
        await p.click("#p2pListingGrid .p2p-secondary >> nth=0");
        await p.click("#p2pModeSell");
      },
      shot: "#p2pSellerWorkspace",
    },
    { name: "seller-accept", run: (p) => p.click('#p2pSellerListings button:has-text("Accept offer")'), shot: "#p2pSellerWorkspace" },
    { name: "seller-decline", run: (p) => p.click('#p2pSellerListings button:has-text("Decline")'), shot: "#p2pSellerListings" },
    { name: "listing-remove", run: (p) => p.click('#p2pSellerListings button:has-text("Remove listing")'), shot: "#p2pSellerWorkspace" },
    { name: "orders-mode", run: (p) => p.click("#p2pModeOrders"), shot: "#p2pOrderCentre" },
    { name: "tab-all", run: (p) => p.click("#p2pTabAll"), shot: "#p2pOrderCentre" },
    { name: "o3-stock-error", run: (p) => p.click(`${O3} button:has-text("Confirm stock available")`), shot: O3 },
    { name: "o1-stock", run: (p) => p.click(`${O1} button:has-text("Confirm stock available")`), shot: O1 },
    { name: "o1-accept", run: (p) => p.click(`${O1} button:has-text("Accept order")`), shot: "#p2pOrderCentre" },
    { name: "o1-payment", run: (p) => p.click(`${O1} button:has-text("Simulate payment secured")`), shot: O1 },
    { name: "o1-dispatch", run: (p) => p.click(`${O1} button:has-text("Mark dispatched")`), shot: O1 },
    { name: "o1-delivered", run: (p) => p.click(`${O1} button:has-text("Mark delivered")`), shot: O1 },
    { name: "o2-address", run: (p) => p.click(`${O2} button:has-text("Add / update delivery address")`), shot: O2 },
    { name: "o2-dispute", run: (p) => p.click(`${O2} button:has-text("Raise a dispute")`), shot: "#p2pOrderCentre" },
    { name: "o2-evidence", run: (p) => p.click(`${O2} button:has-text("Add buyer evidence")`), shot: O2 },
    { name: "o1-confirm", run: (p) => p.click(`${O1} button:has-text("Confirm receipt")`), shot: "#p2pOrderCentre" },
    { name: "o1-history", run: (p) => p.click(`${O1} summary`), shot: O1 },
    { name: "tab-seller", run: (p) => p.click("#p2pTabSeller"), shot: "#p2pOrderCentre" },
    { name: "tab-buyer", run: (p) => p.click("#p2pTabBuyer"), shot: "#p2pOrderCentre" },
    { name: "buy-alert", run: (p) => p.click("#p2pModeBuy"), shot: "#p2pOrdersAlert" },
    { name: "alert-view", run: (p) => p.click('#p2pOrdersAlert button:has-text("View orders")'), shot: "#p2pOrderCentre" },
    { name: "dc-open", run: openDC, shot: DC },
    { name: "dc-filter-open", run: (p) => p.click('#dcBody .dc-chip:has-text("Open (")'), shot: DC },
    { name: "dc-case", run: (p) => p.click('#dcBody button:has-text("Open case")'), shot: DC },
    { name: "dc-review", run: (p) => p.click('#dcBody button:has-text("Start review")'), shot: DC },
    { name: "dc-note-empty", run: (p) => p.click('#dcBody button:has-text("Add note")'), shot: DC },
    {
      name: "dc-request",
      run: async (p) => {
        await p.selectOption("#dcReqParty", "Buyer");
        await p.fill("#dcReqText", "Please send photos of the delivered bags");
        await p.click('#dcBody button:has-text("Send request")');
      },
      shot: DC,
    },
    {
      name: "dc-buyer-reply",
      run: async (p, side) => {
        await p.click('#dcOverlay button:has-text("Close")');
        await p.click(`${O2} button:has-text("Add buyer evidence")`);
        await openDC(p, side);
      },
      shot: DC,
    },
    { name: "dc-decide-missing", run: (p) => p.click('#dcBody button:has-text("Record decision")'), shot: DC },
    {
      name: "dc-escalate",
      run: async (p) => {
        await p.check('#dcBody input[value="escalate"]');
        await p.fill("#dcReason", "Photos do not match the order");
        await p.click('#dcBody button:has-text("Record decision")');
      },
      shot: DC,
    },
    {
      name: "dc-resume",
      run: async (p) => {
        await p.fill("#dcNoteText", "Called both parties");
        await p.click('#dcBody button:has-text("Add note")');
        await p.check('#dcBody input[value="resume"]');
        await p.fill("#dcReason", "Seller replaced the damaged bags");
        await p.click('#dcBody button:has-text("Record decision")');
      },
      shot: DC,
    },
    { name: "dc-log", run: (p) => p.click("#dcBody summary"), shot: DC },
    { name: "dc-back", run: (p) => p.click('#dcBody button:has-text("All disputes")'), shot: DC },
    { name: "dc-backdrop", run: (p) => backdrop(p), shot: "#p2pOrderCentre" },
  ],
  margin: [
    { name: "start", run: async (p, s) => (await setPlan("trader")(p, s), goPage("traders")(p)), shot: "#marginTab" },
    // Empty buy/sell prices are filled from the commodity's current price (the price ticks, so values may differ).
    { name: "calc-empty", run: (p) => p.click('#marginTab button:has-text("Calculate Margin")'), shot: "#marginTab" },
    { name: "typed", run: (p) => setInputs(p, { marginQty: "5000", marginBuyPrice: "0.3", marginSellPrice: "0.42" }), shot: "#marginTab" },
    { name: "commodity", run: (p) => p.selectOption("#marginCommodity", "cocoa"), shot: "#marginTab" },
    { name: "loss-high", run: (p) => setInputs(p, { marginLoss: "40" }), shot: "#marginTab" },
    { name: "loss-100", run: (p) => setInputs(p, { marginLoss: "100" }), shot: "#marginTab" },
    { name: "qty-empty", run: (p) => setInputs(p, { marginLoss: "3", marginQty: "" }), shot: "#marginTab" },
    { name: "typing-no-calc", run: (p) => p.fill("#marginQty", "800"), shot: "#marginTab" },
    { name: "button", run: (p) => p.click('#marginTab button:has-text("Calculate Margin")'), shot: "#marginTab" },
    { name: "unit-tonne", run: (p) => p.click('button.btn-toggle:has-text("Price per tonne")'), shot: "#marginTab" },
    { name: "currency-ngn", run: (p) => p.click(".currency-btn >> nth=1"), shot: "#marginTab" },
    { name: "recalc-ngn", run: (p) => p.click('#marginTab button:has-text("Calculate Margin")'), shot: "#marginTab" },
    { name: "unit-kg", run: (p) => p.click('button.btn-toggle:has-text("Price per kg")'), shot: "#marginTab" },
    { name: "currency-usd", run: (p) => p.click(".currency-btn >> nth=0"), shot: "#marginTab" },
    { name: "clear-prices", run: (p) => setInputs(p, { marginBuyPrice: "", marginSellPrice: "" }), shot: "#marginTab" },
    {
      name: "via-enterprise",
      run: async (p, s) => {
        await setPlan("enterprise")(p, s);
        await goPage("enterprise")(p);
        await p.waitForTimeout(400);
        await goPage("traders")(p);
      },
      shot: "#marginTab",
    },
    { name: "tonne-after", run: (p) => p.click('button.btn-toggle:has-text("Price per tonne")'), shot: "#marginTab" },
    { name: "phone", run: (p) => p.setViewportSize({ width: 390, height: 844 }), shot: "#marginTab" },
  ],
  enterprise: [
    { name: "start", run: async (p, s) => (await setPlan("enterprise")(p, s), goPage("enterprise")(p)), shot: "#enterpriseSlot" },
    { name: "req-open", run: (p) => p.click("#enterpriseFeaturesBlock .v57-card >> nth=0 >> button"), shot: ER },
    { name: "req-backdrop", run: (p) => backdrop(p), shot: ER },
    {
      name: "req-send",
      run: async (p) => {
        await p.fill(`${ER} input[name=seats]`, "12");
        await p.selectOption(`${ER} select[name=roles]`, "Finance");
        await p.fill(`${ER} input[name=company]`, "Demo Foods Ltd");
        await p.fill(`${ER} input[name=contact]`, "ops@example.com");
        await p.click(`${ER} button:has-text("Send request")`);
      },
      shot: ER,
    },
    { name: "req-close", run: (p) => p.click(`${ER} button:has-text("Close")`) },
    { name: "req-commodities", run: (p) => p.click("#enterpriseFeaturesBlock .v57-card >> nth=1 >> button"), shot: ER },
    { name: "req-empty-send", run: (p) => p.click(`${ER} button:has-text("Send request")`), shot: ER },
    {
      name: "req-saved",
      run: async (p) => {
        await p.click(`${ER} button:has-text("Close")`);
        await p.click("#enterpriseFeaturesBlock .v57-card >> nth=7 >> button");
        await p.click(`${ER} button:has-text("Close")`);
        await p.evaluate(() => {
          const l = JSON.parse(localStorage.getItem("agrofixEnterpriseRequests") || "[]");
          (window as any).__toasts.push("[saved] " + JSON.stringify(l.map((x: any) => [x.feature, x.details, typeof x.submittedAt, x.id.slice(0, 2)])));
        });
      },
    },
    { name: "col-calc", run: (p) => p.click('#collateralTab button:has-text("Calculate Collateral Value")'), shot: "#collateralTab" },
    {
      name: "col-typed",
      run: (p) => setInputs(p, { collateralQty: "1200", collateralDiscount: "10", collateralHaircut: "25" }),
      shot: "#collateralTab",
    },
    { name: "col-commodity", run: (p) => p.selectOption("#collateralCommodity", "coffee"), shot: "#collateralTab" },
    { name: "col-bad-qty", run: (p) => setInputs(p, { collateralQty: "" }), shot: "#collateralTab" },
    { name: "col-ngn", run: (p) => p.click(".currency-btn >> nth=1"), shot: "#collateralTab" },
    {
      name: "col-recalc",
      run: async (p) => (await setInputs(p, { collateralQty: "300" }), p.click('#collateralTab button:has-text("Calculate Collateral Value")')),
      shot: "#collateralTab",
    },
    { name: "free-plan", run: (p, s) => setPlan("free")(p, s) },
    { name: "phone", run: async (p, s) => (await setPlan("enterprise")(p, s), p.setViewportSize({ width: 390, height: 844 })), shot: "#enterpriseSlot" },
    { name: "dark", run: (p) => p.click("button.theme-toggle-corner"), shot: "#enterpriseSlot" },
  ],
  terminal: [
    { name: "start", run: goPage("terminal"), shot: "#terminalTab" },
    { name: "prompt", run: (p) => p.click("#terminalMessages .ag-terminal-prompts button >> nth=0"), shot: "#terminalTab" },
    { name: "enter", run: async (p) => (await p.fill("#terminalInput", "What risks should I monitor for wheat?"), p.press("#terminalInput", "Enter")), shot: "#terminalTab" },
    { name: "shift-enter", run: async (p) => (await p.fill("#terminalInput", "line one"), p.press("#terminalInput", "Shift+Enter")), shot: "#terminalTab" },
    { name: "followup", run: async (p) => (await p.fill("#terminalInput", ""), p.click("#terminalMessages .ag-terminal-answer >> nth=-1 >> .ag-terminal-followups button >> nth=0")), shot: "#terminalTab" },
    { name: "plan-pro", run: (p, s) => setPlan("pro")(p, s), shot: "#terminalTab" },
    { name: "after-plan", run: async (p) => (await p.fill("#terminalInput", "Why is cocoa rising?"), p.click("#terminalSendBtn")), shot: "#terminalTab" },
    { name: "new-chat", run: (p) => p.click(".ag-terminal-clear"), shot: "#terminalTab" },
    {
      name: "second-chat",
      run: async (p) => {
        await p.fill("#terminalInput", "Should I invest in rice?");
        await p.press("#terminalInput", "Enter");
        await p.waitForTimeout(500);
        await p.click(".ag-terminal-clear");
      },
      shot: "#terminalTab",
    },
    { name: "restore", run: (p) => p.click(".ag-terminal-archive button >> nth=1"), shot: "#terminalTab" },
    { name: "away-back", run: async (p) => (await goPage("market")(p), await p.waitForTimeout(300), goPage("terminal")(p)), shot: "#terminalTab" },
    { name: "memory", run: async (p) => (await p.fill("#terminalInput", "answer my last question"), p.press("#terminalInput", "Enter")), shot: "#terminalTab" },
  ],
  // Every question type on each plan; the answers are compared as text (logged with the toasts).
  "terminal-qa": [
    { name: "open", run: goPage("terminal") },
    ...(["free", "pro", "trader", "enterprise"] as const).map((plan) => ({
      name: `qa-${plan}`,
      run: async (p: Page, s: Side) => (await setPlan(plan)(p, s), askAll(p, TERMINAL_QUESTIONS)),
      wait: 100,
    })),
    { name: "memory", run: (p: Page) => askAll(p, TERMINAL_MEMORY), wait: 100 },
    { name: "after-new-chat", run: async (p: Page) => (await p.click(".ag-terminal-clear"), askAll(p, ["answer my last question", "Should I invest in rice?"])), wait: 100 },
  ],
  // Wallet, wallet actions, Support, Admin dashboard (all tabs).
  overlays: [
    { name: "wallet", run: (p) => p.click("#walletInfo") },
    { name: "hide", run: (p) => p.click("#walletPrivacyToggle") },
    { name: "show", run: (p) => p.click("#walletPrivacyToggle") },
    { name: "fund-open", run: (p) => p.click('.wallet-action-bar button:has-text("Add funds")'), shot: WA },
    { name: "fund", run: async (p) => (await p.selectOption("#walletField_asset", "usd"), await p.fill("#walletField_amount", "250"), p.click("#walletActionSubmit")) },
    {
      name: "convert-errors",
      run: async (p) => {
        await p.click('.wallet-action-bar button:has-text("Convert")');
        await p.selectOption("#walletField_from", "ngn");
        await p.fill("#walletField_amount", "999999999");
        await p.click("#walletActionSubmit");
      },
      shot: WA,
    },
    { name: "convert", run: async (p) => (await p.fill("#walletField_amount", "155000"), p.click("#walletActionSubmit")) },
    {
      name: "send",
      run: async (p) => {
        await p.click('.wallet-action-bar button:has-text("Send")');
        await p.fill("#walletField_address", "short");
        await p.fill("#walletField_amount", "10");
        await p.click("#walletActionSubmit");
        await p.waitForTimeout(300);
        await p.fill("#walletField_address", "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU");
        await p.click("#walletActionSubmit");
      },
    },
    { name: "withdraw-esc", run: async (p) => (await p.click('.wallet-action-bar button:has-text("Withdraw")'), await p.waitForTimeout(200), p.keyboard.press("Escape")) },
    { name: "copy", run: (p) => p.click('.wallet-address-row button:has-text("Copy")') },
    { name: "backdrop", run: (p) => p.mouse.click(5, 450) },
    { name: "support", run: (p) => p.click("button[data-support]"), shot: "#supportOverlay .dc-panel" },
    {
      name: "ticket",
      run: async (p) => {
        await p.fill('#supportOverlay input[name="subject"]', "Order not showing");
        await p.selectOption('#supportOverlay select[name="category"]', "Trading and orders");
        await p.fill('#supportOverlay textarea[name="message"]', "My order from yesterday is missing.");
        await p.click('#supportOverlay button:has-text("Raise ticket")');
      },
      shot: "#supportOverlay .dc-panel",
    },
    { name: "support-close", run: (p) => p.click('#supportOverlay button:has-text("Close")') },
    { name: "admin", run: async (p) => (await p.click("#userAvatar"), p.click('#profileMenu button:has-text("Admin dashboard")')), shot: AD },
    { name: "tickets", run: (p) => p.click('#adminDashboard .v56-admin-tabs button:has-text("Support tickets")'), shot: AD },
    { name: "ticket-progress", run: (p) => p.click('#adminDashboard button:has-text("Start progress")'), shot: AD },
    { name: "ticket-resolve", run: (p) => p.click('#adminDashboard .v56-actions button:has-text("Resolve")'), shot: AD },
    { name: "merchants", run: (p) => p.click('#adminDashboard .v56-admin-tabs button:has-text("Merchant verification")'), shot: AD },
    { name: "sellers", run: (p) => p.click('#adminDashboard .v56-admin-tabs button:has-text("Seller verification")'), shot: AD },
    { name: "mark-verified", run: (p) => p.click('#adminDashboard button:has-text("Mark verified")'), shot: AD },
    { name: "enterprise", run: (p) => p.click('#adminDashboard .v56-admin-tabs button:has-text("Enterprise requests")'), shot: AD },
    { name: "close-reopen", run: async (p) => (await p.click('#adminDashboard button:has-text("Close")'), await p.click("#userAvatar"), p.click('#profileMenu button:has-text("Admin dashboard")')), shot: AD },
    { name: "to-disputes", run: async (p) => (await p.click('#adminDashboard .v56-admin-tabs button:has-text("Dispute management")'), p.click('#adminDashboard button:has-text("Open Dispute Management Centre")')), shot: "#dcOverlay > .dc-panel" },
  ],
  // Opening Enterprise before the calculator was used fills buy/sell with the price per kg.
  "margin-ent": [
    {
      name: "enterprise-first",
      run: async (p, s) => {
        await setPlan("enterprise")(p, s);
        await goPage("enterprise")(p);
        await p.waitForTimeout(400);
        await goPage("traders")(p);
      },
      shot: "#marginTab",
    },
    { name: "tonne", run: (p) => p.click('button.btn-toggle:has-text("Price per tonne")'), shot: "#marginTab" },
    { name: "dark", run: (p) => p.click("button.theme-toggle-corner"), shot: "#marginTab" },
  ],
};

const TERMINAL_QUESTIONS = [
  "EUDR rules for cocoa", "supplier concentration for maize", "import duty on rice", "landed cost of wheat", "my holdings",
  "synthetic leverage for coffee", "phytosanitary requirements for soybean", "who sells cassava in Nigeria", "shipping routes for palm oil",
  "weather for cocoa", "why is maize rising", "market share of rice", "all countries for wheat", "set alerts for coffee", "maize in Ghana",
  "export origins for soybean", "import destinations for cassava", "cheapest wheat", "tell me about coffee", "should I invest in rice",
  "corn prices", "hello",
];
const TERMINAL_MEMORY = [
  "answer my last question", "make it shorter", "say that again", "about the last data, what are the routes", "concerning the previous answer",
  "what did i just ask",
];
/** Asks each question in the Terminal and logs "question → answer text". */
async function askAll(p: Page, questions: string[]) {
  for (const q of questions) {
    await p.fill("#terminalInput", q);
    await p.press("#terminalInput", "Enter");
    await p.waitForTimeout(320);
    const a = await p.evaluate(() => {
      const all = document.querySelectorAll("#terminalMessages .ag-terminal-answer");
      return (all[all.length - 1] as HTMLElement | undefined)?.innerText ?? "";
    });
    await p.evaluate((m) => (window as any).__toasts.push(m), `[Q] ${q} → ${a}`);
  }
}

/** Types into inputs (by id) and commits each one (blur), which fires the change event. */
async function setInputs(p: Page, values: Record<string, string>) {
  for (const [id, v] of Object.entries(values)) {
    await p.fill(`#${id}`, v);
    await p.press(`#${id}`, "Tab");
  }
}

async function run(side: Side, steps: Step[]) {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(SEED_RANDOM);
  await ctx.addInitScript(RECORD_TOASTS);
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem("__seeded")) return;
    sessionStorage.setItem("__seeded", "1");
    localStorage.clear();
    localStorage.setItem("userEmail", "demo@agrofix.com");
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => {
    page.evaluate((m) => (window as any).__toasts.push(m), `[${d.type()}] ${d.message()}`).catch(() => {});
    d.accept(d.type() === "prompt" && !d.defaultValue() ? "Demo note from the flow" : d.defaultValue()).catch(() => {});
  });
  await page.goto(side === "legacy" ? LEGACY_URL : `${APP_URL}/overview`, { waitUntil: "load" });
  await page.waitForSelector("#mainApp");
  await page.addStyleTag({ content: HIDE_POPUPS });
  await page.waitForTimeout(1500);
  const dir = `screenshots/${side}/flow/${FLOW}`;
  await mkdir(dir, { recursive: true });
  const log: { step: string; toasts: string[]; error?: string }[] = [];
  let i = 0;
  for (const step of steps) {
    const file = `${dir}/${String(++i).padStart(2, "0")}-${step.name}.png`;
    let error: string | undefined;
    try {
      await step.run?.(page, side);
      await page.waitForTimeout(step.wait ?? 600);
      if (step.shot) await page.locator(step.shot).screenshot({ path: file, animations: "disabled" });
      else await page.screenshot({ path: file, animations: "disabled" });
    } catch (e) {
      error = (e as Error).message.split("\n")[0];
    }
    const toasts = await page.evaluate(() => (window as any).__toasts.splice(0));
    log.push({ step: step.name, toasts, ...(error ? { error } : {}) });
  }
  await writeFile(`${dir}/toasts.json`, JSON.stringify({ log, pageErrors: errors }, null, 2));
  await browser.close();
  return log;
}

async function main() {
  const steps = FLOWS[FLOW];
  if (!steps) throw new Error(`Unknown flow "${FLOW}". Flows: ${Object.keys(FLOWS).join(", ")}`);
  const sides: Side[] = ONLY ? [ONLY as Side] : ["legacy", "app"];
  const logs = await Promise.all(sides.map((s) => run(s, steps)));
  if (logs.length === 2) {
    const [a, b] = logs;
    a.forEach((x, k) => {
      const y = b[k];
      const same = JSON.stringify(x) === JSON.stringify(y);
      console.log(`${same ? "  " : "≠ "}${String(k + 1).padStart(2, "0")}-${x.step}`);
      if (!same) console.log(`     legacy: ${JSON.stringify(x.toasts)}${x.error ? " ERROR " + x.error : ""}\n     app:    ${JSON.stringify(y.toasts)}${y.error ? " ERROR " + y.error : ""}`);
    });
  }
  console.log(`Screenshots: screenshots/{${sides.join(",")}}/flow/${FLOW}/`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
