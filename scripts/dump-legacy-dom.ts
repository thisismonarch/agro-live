/**
 * Records the final DOM the legacy app builds (after all of its runtime patches),
 * per plan and page, as a readable tree. Used as the blueprint for the React port.
 *
 *   bun scripts/dump-legacy-dom.ts [url]
 *
 * Output: screenshots/legacy/dom/<plan>/<page>.txt and style-selector-matches.txt
 */
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const URL = process.argv[2] ?? "https://agro-terminal.vercel.app/";
const OUT = "screenshots/legacy/dom";
const PLANS = ["free", "pro", "trader", "enterprise"] as const;
const PAGES = ["overview", "market", "pro", "traders", "enterprise", "terminal"] as const;
const PAGE_IDS: Record<string, string> = { overview: "overviewTab", market: "marketTab", pro: "proTab", traders: "tradersTab", enterprise: "enterpriseTab", terminal: "terminalPage" };

// CSS rules in the legacy stylesheet that match on inline style text.
const STYLE_SELECTORS = [
  '[style*="background:var(--bg-primary); padding:1rem; border-radius:8px; border-left:3px solid"]',
  '[style*="background:var(--bg-primary); padding:1rem; border-radius:8px; margin-left:auto"]',
  'button[style*="background:var(--gold-accent)"]',
  '#regionalBlock #regionalComparisonContainer > div[style*="background"]',
  '#whatsappModal > div > div[style*="padding:1.5rem"]',
  '#whatsappModal div[style*="background:#dcdfd6"]',
  '#whatsappModal div[style*="background: #dcdfd6"]',
  '#whatsappModal div[style*="background:rgba(37,211,102"]',
  '#whatsappModal div[style*="background: rgba(37,211,102"]',
  '#enterpriseSlot #marginTab [style*="grid-template-columns:1fr 1fr"]',
  '#tradersSlot #marginTab [style*="grid-template-columns"]',
  '#enterpriseSlot #marginTab [style*="grid-template-columns"]',
  '#tradersSlot #p2pMarketplaceBlock .p2p-listing [style*="line-height:1.8"]',
  '#enterpriseSlot #p2pMarketplaceBlock .p2p-listing [style*="line-height:1.8"]',
];

// Serialises a DOM subtree as an indented tree: tag#id.classes [attrs] "text"
const TREE_FN = `(root) => {
  const out = [];
  const keepAttrs = ['style','type','name','value','placeholder','href','src','title','aria-label','role','data-tab','data-n','for','min','max','step','required','disabled','readonly','selected','colspan','open','onclick','onchange','oninput','onsubmit'];
  const walk = (n, d) => {
    const pad = '  '.repeat(d);
    if (n.nodeType === 3) { const t = n.nodeValue.replace(/\\s+/g, ' ').trim(); if (t) out.push(pad + JSON.stringify(t)); return; }
    if (n.nodeType !== 1) return;
    const el = n;
    if (el.tagName === 'SCRIPT') return;
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    if (el.classList.length) s += '.' + [...el.classList].join('.');
    const attrs = keepAttrs.filter(a => el.hasAttribute(a)).map(a => a + '=' + JSON.stringify(el.getAttribute(a)));
    if (attrs.length) s += ' [' + attrs.join(' ') + ']';
    const cs = getComputedStyle(el);
    if (cs.display === 'none') s += '  {HIDDEN}';
    if (el.tagName === 'STYLE') { out.push(pad + s + ' (css ' + el.textContent.length + ' chars)'); return; }
    if (el.tagName === 'SVG' || el.tagName === 'svg') { out.push(pad + s + ' (svg)'); return; }
    out.push(pad + s);
    el.childNodes.forEach(c => walk(c, d + 1));
  };
  walk(root, 0);
  return out.join('\\n');
}`;

async function main() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("userEmail", "demo@agrofix.com"); } catch {} });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "load" });
  await page.waitForTimeout(2000);
  const matches: string[] = [];
  for (const plan of PLANS) {
    await page.evaluate((p) => (window as any).setWebPlan(p), plan);
    await mkdir(`${OUT}/${plan}`, { recursive: true });
    // header (top bar + page header + controls) once per plan
    const header = await page.evaluate(`(${TREE_FN})(document.querySelector('#mainApp .terminal .top-bar'))`) as string;
    const controls = await page.evaluate(`(${TREE_FN})(document.querySelector('#mainApp .header')) + '\\n' + (${TREE_FN})(document.getElementById('legacyMarketControls'))`) as string;
    await writeFile(`${OUT}/${plan}/_header.txt`, header + "\n\n" + controls + "\n");
    for (const tab of PAGES) {
      await page.evaluate((t) => (window as any).switchTab(t), tab);
      await page.waitForTimeout(1300);
      const tree = await page.evaluate(`(${TREE_FN})(document.getElementById('${PAGE_IDS[tab]}'))`) as string;
      await writeFile(`${OUT}/${plan}/${tab}.txt`, tree + "\n");
      const m = await page.evaluate((sels: string[]) => sels.map(s => {
        const els = [...document.querySelectorAll(s)];
        return els.length ? `${s}\n  -> ${els.length} match(es): ` + els.slice(0, 3).map(e => (e as HTMLElement).outerHTML.slice(0, 220).replace(/\s+/g, ' ')).join('\n     ') : '';
      }).filter(Boolean), STYLE_SELECTORS);
      if (m.length) matches.push(`== ${plan}/${tab}\n` + m.join("\n"));
    }
  }
  // Body-level overlays that exist in the static HTML
  const overlays = await page.evaluate(`['walletOverlay','walletActionModal','txModal','countryModal','whatsappModal','dcOverlay','p2pBuyOverlay','invOverlay','merOverlay','invViewOverlay'].map(id => { const el = document.getElementById(id); return '=== #' + id + '\\n' + (el ? (${TREE_FN})(el) : '(missing)'); }).join('\\n\\n')`) as string;
  await writeFile(`${OUT}/_overlays.txt`, overlays + "\n");
  await writeFile(`${OUT}/style-selector-matches.txt`, matches.join("\n\n") + "\n");
  await browser.close();
  console.log("DOM dumps written to", OUT);
}

main().catch((e) => { console.error(e); process.exit(1); });
