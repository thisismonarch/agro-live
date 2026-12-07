# Agrofix: HTML → Next.js conversion notes

Converting the single-file demo (`legacy/index.html`, the live site's version) into a
Next.js + TypeScript + Tailwind app **without changing what users see or how it behaves**.
Fixes and cleanups come later, after approval (see the glitch list).

## Ground rules
- Tooling: **Bun only** (no Node, no npm). `bun install`, `bun run dev|build|typecheck`.
  `bunfig.toml`: exact versions, 7-day minimum release age, no trusted install scripts.
- Source of truth: `legacy/index.html` = https://agro-terminal.vercel.app/ (with walkthrough videos).
  `legacy/index.from-zip.html` = the older copy from the zip (no videos).
- Final behaviour wins: the original is ~70 layered patches (v32…v81); later definitions
  override earlier ones. Port what the browser ends up doing, not superseded versions.
- Git is **paused** (push will be from the personal account, not the company one).

## Styling approach
- `styles/legacy/*.css`: the original stylesheet, verbatim, split in original order, loaded
  into CSS layer `legacy` (see `app/globals.css`). Same class names and IDs are kept in JSX.
- Tailwind v4 is loaded **without Preflight** (its reset would change the look).
- Original inline `style=""` attributes → Tailwind utility classes (exact or arbitrary values).
  Utilities sit in a higher layer than `legacy`, matching inline-style precedence.
- Two CSS rules matched inline style text (`[style*=…]`); they now target classes
  `.margin-grid-2` (margin calculator grids) and `.p2p-listing-facts` (listing card details).
  One matched onclick text (`button[onclick*="terminal"]`, dark mode); it now targets `.onclick-terminal`.
- Text that the original wrote as one string is rendered as one string in JSX
  (`{\`${a} · ${b}\`}`), not `{a} · {b}`: split text nodes shape slightly differently
  and showed up as 1-pixel differences in the screenshot comparison.
- Fonts: `next/font/google` (Plus Jakarta Sans 400–800, Instrument Serif 400), self-hosted. The
  stylesheet names the fonts directly ("Plus Jakarta Sans", "Instrument Serif"), as the original did,
  instead of the `--font-*` variables: those also list an Arial-based fallback face, which drew
  characters the fonts lack (e.g. "→") in Arial instead of the system font. Turbopack ignores
  `adjustFontFallback: false`, so this is the fix. (Relies on Turbopack keeping the real family names.)
- Where the original rebuilt a block's HTML on every change (losing scroll position and focus),
  the React version remounts that block on the same changes (keys / `rev` counters), so it behaves
  the same: route table, compliance table, merchant directory, invoice list, invoice builder.
- Later (approved cleanup phase): migrate the legacy stylesheet itself into Tailwind.

## Reference material (not committed: `/screenshots` is git-ignored)
- `bun scripts/flow.ts <flow>` → runs the same clicks on the live site and the app, saving a screenshot
  per step and the toasts shown (`screenshots/<legacy|app>/flow/<flow>/`); compare with
  `bun scripts/compare.ts flow/<flow>/<step>`. Browser prompt/confirm dialogs are accepted with their
  default value and logged with the toasts. Flows so far: `intel` (34 steps), `traders` (55 steps),
  `margin` (18 steps), `margin-ent` (3 steps), `enterprise` (17 steps),
  `terminal` (12 steps), `terminal-qa` (96 answers compared as text: 22 question types on every plan,
  plus the memory phrases), `overlays` (24 steps: wallet and its actions, Support, Admin dashboard). `bun scripts/compare.ts --bands …` also lists the
  vertical ranges that differ (handy for tall pages).
- `bun scripts/capture-legacy.ts` → `screenshots/legacy/<desktop|phone>/<light|dark>/<plan>/<page>.png`
- `bun scripts/dump-legacy-dom.ts` → `screenshots/legacy/dom/<plan>/<page>.txt` (final DOM tree per
  plan/page, hidden elements marked `{HIDDEN}`), `_overlays.txt`, `style-selector-matches.txt`

## Legacy source map (line numbers in legacy/index.html)
| Lines | Section |
|---|---|
| 218–2091 | CSS (now styles/legacy) |
| 2105–3037 | static HTML (login, top bar, sub-tab stash, page tabs, wallet overlay, modals) |
| 3040–3425 | products data (now lib/data/products.ts) |
| 3427–3479 | state, Pyth oracle placeholder |
| 3480–3846 | P2P marketplace (listings, seller verification, orders, disputes, buy flow, offers) |
| 3847–3899 | shared price tick (5 s random walk, ±6%) |
| 3900–3944 | login / logout / built-in wallet id |
| 3945–4055 | theme, toast, currency & units |
| 4056–4096 | shared trading ledger (equity, margin) |
| 4097–4240 | synthetic markets |
| 4225–4330 | page composition (PAGE_SUBS, mountTab), pro country block |
| 4320–4467 | profile menu, page switching, quick synthetic order |
| 4468–4635 | chart colours, SMA/RSI, position size, dashboard |
| 4636–4745 | quick preview modals |
| 4746–4914 | commodity intelligence, regional comparison |
| 4915–5103 | charts (price, volatility, flow, indicators, equity) |
| 5104–5260 | tables (countries, market share, compliance, weather), quick trade |
| 5261–5359 | margin calculator, collateral calculator |
| 5360–5658 | advanced trading (order setup, positions, history, portfolio, holdings) |
| 5659–5853 | watchlist, price alerts, volatility popups |
| 5854–6242 | route insights, country modal, routes/merchants/invoices |
| 6246–6285 | init |
| 6316–6405 | demo wallet |
| 6406–6646 | terminal (v29) |
| 6647–6760 | plan gate, terminal archive, table wrap, phone header |
| 6761–7487 | v48–v51: Pro lanes/compliance/weather/invoices, presentation, alert delivery & digest |
| 7488–8673 | v56–v70: admin, support, enterprise requests, gates, terminal engine (v60–v63), market outlook (v64–v66) |
| 8674–8730 | v80–v81: walkthrough videos + welcome popup |

## Progress
- [x] Project scaffold (create-next-app 16.4.6, Bun), safety config, legacy files, videos
- [x] Baseline screenshots + DOM blueprint of the live site
- [x] Legacy CSS extracted, Tailwind configured, fonts
- [x] Products data + types
- [x] Core libs: formatting, store, toasts, timers (price tick)
- [x] Login, auth guard, routes, app shell (top bar, nav, controls bar), plan gates
- [x] Overview (incl. country modal, alert message preview, daily digest modal).
      Pieces that came with later pages are now all in: "Generate Invoice" in the country modal and
      the digest's "Best trade route" line (Intelligence), the digest's "Orders" line (Traders).
- [x] Market (incl. trade confirmation modal)
- [x] Intelligence (incl. invoice builder/viewer, merchant suggestion form, quick previews; the
      Overview country modal's "Generate Invoice" and the digest's "Best trade route" line now work).
      Checked: page screenshots 0.01% (light), click-through `intel` flow 34/34 steps identical.
- [x] Traders, in 5 phases:
  - [x] 1. Page shell, marketplace header, mode switch, stats, filters, delivery note, listing cards
        (screenshot identical down to the sections not built yet).
  - [x] 2. Buy flow, "Make an offer", offers panel, regional price comparison
        (page screenshot identical down to the margin calculator; `traders` flow: all toasts and
        dialogs identical, buy-flow steps 0.00%; the steps after "Place order" differ only because
        the Orders view is not built yet — recheck after phase 4).
  - [x] 3. Selling view: seller workspace, verification, create/pause/remove listings, offers on
        own listings, listing lock until identity and stock are verified (the admin dashboard that
        marks a seller verified comes with the remaining overlays; `__agrofix.verifySeller()` stands
        in for it in the `traders` flow). Seller workspace with the listing form open: 0.00% at the
        same page position; flow toasts/dialogs identical. Long forms keep typed values (and chosen
        files) across page switches with `useKeptForm` (lib/hooks.ts).
  - [x] 4. Orders & disputes, in two parts:
    - [x] 4a. Order centre (My Orders / Sales & Orders / All Activity, summary, order cards, every
          order action incl. raising a dispute and adding evidence), Orders badge and alert, the
          digest's "Orders" line. `traders` flow 42/42 steps: toasts and dialogs identical, screenshots
          0.00% except order/dispute numbers and history times (both come from the clock) and step 6
          (the page below is shorter until the margin calculator is built).
    - [x] 4b. Dispute Management Centre (#dcOverlay): status filters, case view, start review,
          information requests (answered from the order card), internal notes, decisions (resume /
          refund or cancel / escalate), activity log. It opens from the admin dashboard, which comes
          with the remaining overlays; until then `__agrofix.openDisputeCentre()` opens it in the
          `traders` flow. Flow steps 43-55: toasts identical (apart from the random 45 s market-news
          toasts), screenshots differ only in dispute numbers and times.
  - [x] 5. Trade Route Margin Calculator (#marginTab): recalculates when a value is committed (change
        event) or on "Calculate Margin", results stay as written until the next calculation, inputs
        convert on a kg/tonne switch, and opening Enterprise prefills and calculates it, all as in the
        original. `margin` and `margin-ent` flows: toasts identical, screenshots 0.00% except values
        taken from the live (drifting) commodity price. Full Traders check, every plan × light/dark ×
        desktop/phone: same page heights, 0.02–0.18% differing pixels, all from live prices in the
        top bar/calculator and the walkthrough videos' download-progress bar.
  - Still to come with the remaining overlays: the admin dashboard that marks sellers verified and
    opens the Dispute Management Centre (dev hooks stand in for it in the flows).
- [x] Enterprise: walkthrough video, plan gate, "Enterprise features" with a request form per feature
      (#entRequestOverlay, v62; saved to `agrofixEnterpriseRequests` for the admin dashboard's
      "Enterprise requests" tab), Collateral Valuation Calculator. `enterprise` flow 17/17: toasts and
      saved requests identical, screenshots 0.00% except collateral figures from the live price.
      Every plan × light/dark × desktop/phone: same heights, 0.01–0.20% (top-bar price ticker, video
      download-progress bar). Opening Enterprise also prefills the Traders margin calculator (G19).
- [x] Terminal, in 2 phases:
  - [x] 1. Page, chat window and answer engine (lib/terminal/engine.ts: v61 memory → v63 outlook
        wrapper → v60/v61 intents, each with the plan it needs). Chat: suggestions and follow-ups,
        Enter / Shift+Enter, "analysing" indicator (180 ms), New chat with up to 20 previous chats,
        restore, "Plan updated" note once the Terminal has been opened, plan badge, scroll position
        kept across page switches. `terminal` flow 12/12: 0.00% except the previous-chat timestamps.
  - [x] 2. Question coverage: 96 answers identical word for word except 3 that differ by a cent of
        the live price. Every plan × light/dark × desktop/phone: same heights, ≤0.16% (price ticker,
        video download-progress bar). Dark mode: the original styled every button whose onclick
        mentioned "terminal" (incl. the Terminal nav button on every page); they carry `.onclick-terminal`.
- [x] Overlays: wallet window and its Add funds / Convert / Send / Withdraw dialog (Escape closes both,
      backdrop closes the wallet), Support (tickets), Admin dashboard (dispute centre link, support
      tickets Open → In progress → Resolved, merchant suggestions, seller "Mark verified" running the
      three Agrofix reviews, enterprise requests New → In review → Completed). `overlays` flow 24/24:
      toasts and dialogs identical (apart from the random market-news toast); screenshots 0.00% except
      timestamps, the random wallet ID and the price ticker.
- [x] Final check (2026-12-07): all 8 click-through flows re-run against the live site (toasts,
      dialogs and Terminal answers identical apart from the random market-news toasts, clock seconds
      and live prices); 98 page screenshots (every page × plan × light/dark × desktop/phone, plus
      sign-in): same heights everywhere, at most 0.25% differing pixels (live prices, charts, video
      download-progress bar). Production build (`bun run build`): all 9 routes static, TypeScript
      clean; `bun run start` serves every route with no page errors.

## Glitch list (copied as-is at first; the user approved fixing all of them on 2026-12-07)
Status column: **Fixed** = changed in the app; **Not ported** = left out of the app, nothing to fix.
`bun scripts/glitch-check.ts [group]` checks the fixes in a browser (all pass, 2026-12-07).
The click-through flows in `scripts/flow.ts` compare against the original site, so steps that
exercise a fixed glitch (e.g. `margin-ent`, G19/G20) now differ from it on purpose.

| # | Where | What happened in the original | Status |
|---|---|---|---|
| G1 | CSS, marketplace (legacy line ~1779) | A stray comment terminator makes the browser drop the `.p2p-order-centre` rule, so the Orders & disputes box has no border/padding/background. Kept disabled for parity. | Fixed |
| G2 | Traders → seller verification | The note "Agrofix reviews identity, location and stock…" is shown three times in a row. | Fixed |
| G3 | `<head>` | ~200 lines of JavaScript sit inside two `<script src=…>` tags, so browsers never run them (dead code; not ported). | Not ported |
| G4 | `<head>` | Pyth Network SDK is loaded from `@latest` but never used (not ported). | Not ported |
| G5 | Overview "Regional Price Comparison" block (`#regionalBlock`) | Built and refreshed but never placed on any page, so it is never visible (not ported). | Not ported |
| G6 | Market → Open Positions | The P&L % divides a P&L in dollars by a notional that is missing the ×1000 tonne→kg factor, so the percentage was 1000× too large. | Fixed |
| G7 | Market → Trade Confirmation | The quantity always says "tonnes", even for an order entered in kg, and "Total Value" is quantity × price per kg, so it is 1000× too small for orders entered in tonnes. | Fixed |
| G8 | Overview → Technical Analysis Charts | Every dashboard refresh (page switch, commodity/currency/unit change, every 10 s while prices tick) shows the Historical chart again, while the previously selected tab button stays highlighted. | Fixed |
| G9 | Overview → Global Market Share | After switching light/dark, the donut and its legend keep the old theme colours until the next dashboard refresh (up to 10 s). | Fixed |
| G10 | Market → "Plan a synthetic position" | The current net exposure counts every synthetic position as long (it looks for a field short positions don't have), so shorts increase the figure instead of reducing it. | Fixed |
| G11 | Market → "Plan a synthetic position" | "Use suggested size" changes the plan (Your order, checks) but the Size box keeps showing the old number. | Fixed |
| G12 | Intelligence → invoice builder | "＋ Suggest exporter / importer" appear for up to 0.8 s and then disappear (a later patch hides every "Suggest" button while an invoice is open), so they can't be used. The app hides them from the start. | Fixed |
| G13 | Intelligence → Commodity Intelligence → 📊 Price Charts | The list shows every price tick added since the page opened (one per 5 s) with the month "undefined". | Fixed |
| G14 | Intelligence → Price / Volatility / Routes previews | The ✕ removes the white panel but leaves the dark backdrop; a second click on the backdrop is needed. | Fixed |
| G15 | Intelligence → Weather preview | The ✕ removes only the title row; the list stays until the backdrop is clicked. | Fixed |
| G16 | Intelligence → "Suggest a merchant" | The form has no Cancel/Close, and after "Submit for review" the confirmation has none either: the overlay stays until the page is reloaded. | Fixed |
| G17 | Intelligence → Import & Export Merchants | "Show all N" does nothing; the list stays at 12. | Fixed |
| G18 | Intelligence → Route breakdown, compliance and invoice tables | Opening a "Merchants" dropdown, changing the sort or other updates redraw the table, which jumps back to its left edge (and controls lose focus). | Fixed |
| G19 | Traders → Margin calculator, after opening Enterprise | Opening Enterprise (on any plan) quietly fills empty buy/sell prices and calculates. The sell price is only 5% above the buy price ("Calculate Margin" uses 15%), so Traders then shows a loss of about −$5,400 nobody asked for. With prices in tonnes it fills per-kg prices (e.g. 0.280) under "USD/tonne". | Fixed |
| G20 | Traders → Margin calculator, after opening Enterprise | Every Enterprise visit switches the calculator's commodity to the one in the top bar but keeps the prices typed for the previous commodity, then recalculates with that mix. | Fixed |
| G21 | Traders → Margin Breakdown | "Gross margin per kg/tonne" is always green, even when negative, and negative values read "$-0.05" (the total uses "−$5,402.00"). | Fixed |
| G22 | Traders → Margin Breakdown; Enterprise → Valuation Breakdown | Changing the currency does not update the results already shown; they stay in the old currency until the calculator is run again (button, a changed value, or for margins the kg/tonne switch). | Fixed |
| G23 | Enterprise → feature "Request" forms | No field is required: an empty form can be sent, shows "Request received" and is saved for the Agrofix team. | Fixed |
| G24 | Enterprise → Valuation Breakdown | Loanable values have no thousands separators (e.g. "₦2350920862"), unlike the rest of the app. | Fixed |
| G25 | Terminal → New chat → "Previous chats" | The list has no styling: plain grey buttons with the chat title and date run together. | Fixed |
| G26 | Terminal → outlook / "should I invest" questions | The commodity named in the question is ignored: "Should I invest in rice?" answers about the commodity of the previous question, or the top-bar commodity after New chat. | Fixed |
| G27 | Admin → Merchant verification | Approved and rejected suggestions stay under "Suggestions awaiting review" with Approve/Reject buttons; approving one twice adds it twice. | Fixed |

Not copied (safety): the original inserted the typed business name into the "Suggestion received"
message as HTML; the app shows it as text. It only looks different if someone types HTML tags.
