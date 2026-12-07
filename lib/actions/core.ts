"use client";
/**
 * Core actions (legacy/index.html: login 3900-3944, theme/toast 3945-3982, currency/units 3984-4054,
 * price tick 3847-3898, oracle 3473-3478, wallet 6316-6402, plan 6647-6680).
 */
import { PRODUCTS_INITIAL } from "../data/products";
import { PRODUCT_KEYS, type Currency, type Plan, type PriceUnit, type ProductKey } from "../data/types";
import { EXCHANGE_RATES, walletNumber } from "../format";
import { loadListings, loadOrders, loadVerification } from "../p2p/data";
import { marginCalc, marginUnitChange } from "./margin";
import { runCurrencyHooks, runPlanHooks } from "./runtime-hooks";
import {
  APPROVED_MERCHANTS_KEY,
  SUGGESTIONS_KEY,
  TR_INV_KEY,
  TR_MER_KEY,
  trLoad,
  type Invoice,
  type Merchant,
  type MerchantSuggestion,
} from "../intel/merchants";
import {
  DIGEST_ITEMS,
  getState,
  setState,
  WALLET_BASE_RATES,
  WALLET_DEFAULTS,
  type AlertChannel,
  type AppState,
  type DigestState,
  type WalletActivity,
  type WalletState,
} from "../store";

// ---------------------------------------------------------------- toasts
let toastSeq = 0;
export function showToast(message: string, type: string = "info") {
  const id = ++toastSeq;
  setState((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
  setTimeout(() => setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3000);
}

// ---------------------------------------------------------------- overlays / ui flags
export function setUi(partial: Partial<AppState["ui"]>) {
  setState((s) => ({ ui: { ...s.ui, ...partial } }));
}

// ---------------------------------------------------------------- forms (survive page switches)
export function setForm(key: string, value: string) {
  setState((s) => (s.forms[key] === value ? {} : { forms: { ...s.forms, [key]: value } }));
}
export function setForms(values: Record<string, string>) {
  setState((s) => ({ forms: { ...s.forms, ...values } }));
}

// ---------------------------------------------------------------- session
const WALLET_KEY = "agrofix_wallet_demo_v1";

function loadWallet(): Pick<WalletState, "balances" | "activity"> {
  try {
    const saved = JSON.parse(localStorage.getItem(WALLET_KEY) || "null");
    return {
      balances: saved && saved.balances ? { ...WALLET_DEFAULTS, ...saved.balances } : { ...WALLET_DEFAULTS },
      activity: saved && Array.isArray(saved.activity) ? saved.activity.slice(0, 15) : [],
    };
  } catch {
    return { balances: { ...WALLET_DEFAULTS }, activity: [] };
  }
}

export function saveWallet() {
  const w = getState().wallet;
  try {
    localStorage.setItem(WALLET_KEY, JSON.stringify({ balances: w.balances, activity: w.activity.slice(0, 15) }));
  } catch {}
}

/** Demo wallet ID per email (not a real keypair). */
function walletAddressFor(email: string): string {
  const walletKey = `agrofixWallet:${email.toLowerCase()}`;
  let address = localStorage.getItem(walletKey);
  if (!address) {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    address = "AGX" + Array.from(bytes).map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
    localStorage.setItem(walletKey, address);
  }
  return address;
}

/** v51 alert channel and digest choices (v51Load, 7323-7330). */
export const ALERT_CHANNEL_KEY = "agrofix_alert_channel_v1";
export const DIGEST_KEY = "agrofix_digest_v1";
function loadAlertSettings(): { channel: Partial<AlertChannel>; digest: DigestState | null } {
  let channel: Partial<AlertChannel> = {};
  let digest: DigestState | null = null;
  try {
    const c = JSON.parse(localStorage.getItem(ALERT_CHANNEL_KEY) || "null");
    if (c) channel = c;
  } catch {}
  try {
    const d = JSON.parse(localStorage.getItem(DIGEST_KEY) || "null");
    if (d && Array.isArray(d.items))
      digest = {
        items: DIGEST_ITEMS.map((i) => {
          const saved = d.items.find((x: { k: string }) => x.k === i.k);
          return { k: i.k, on: saved ? !!saved.on : i.on };
        }),
        custom: Array.isArray(d.custom) ? d.custom : [],
      };
  } catch {}
  return { channel, digest };
}

function applyDarkClass(dark: boolean) {
  document.documentElement.classList.toggle("dark-mode", dark);
}

/** Runs once on the client: reads the saved session, wallet and theme. */
export function hydrate() {
  if (getState().hydrated) return;
  const email = localStorage.getItem("userEmail");
  const wallet = loadWallet();
  const dark = !!email && localStorage.getItem("darkMode") === "true";
  if (dark) applyDarkClass(true);
  const alerts = loadAlertSettings();
  const userMerchants = trLoad<Merchant>(TR_MER_KEY);
  const approvedMerchants = trLoad<Merchant>(APPROVED_MERCHANTS_KEY);
  const merchantSuggestions = trLoad<MerchantSuggestion>(SUGGESTIONS_KEY);
  const invoices = trLoad<Invoice>(TR_INV_KEY);
  const listings = loadListings();
  setState((s) => ({
    hydrated: true,
    email,
    darkMode: dark,
    wallet: { ...s.wallet, ...wallet, address: email ? walletAddressFor(email) : "" },
    alertChannel: { ...s.alertChannel, ...alerts.channel },
    digest: alerts.digest ?? s.digest,
    userMerchants,
    approvedMerchants,
    merchantSuggestions,
    invoices,
    p2p: { ...s.p2p, listings, orders: loadOrders(), verification: loadVerification() },
  }));
}

export function login(email: string) {
  localStorage.setItem("userEmail", email);
  const dark = localStorage.getItem("darkMode") === "true";
  if (dark) applyDarkClass(true);
  setState((s) => ({ email, darkMode: dark, wallet: { ...s.wallet, address: walletAddressFor(email) } }));
}

export function logout() {
  // Same as the original: wipe everything saved in this browser and reload.
  localStorage.clear();
  window.location.href = "/login";
}

// ---------------------------------------------------------------- theme
export function toggleDarkMode() {
  const dark = !document.documentElement.classList.contains("dark-mode");
  applyDarkClass(dark);
  localStorage.setItem("darkMode", String(dark));
  setState({ darkMode: dark });
  showToast(dark ? "Dark mode enabled" : "Light mode enabled", "info");
}

// ---------------------------------------------------------------- currency, unit, product, plan
export function setCurrency(currency: Currency) {
  const s = getState();
  const r = EXCHANGE_RATES[currency] / EXCHANGE_RATES[s.currency];
  // Convert user-entered stop/take-profit to the new currency (entry price resets itself).
  const forms: Record<string, string> = {};
  for (const id of ["stopLoss", "takeProfit"]) {
    const v = parseFloat(s.forms[id] ?? "");
    if (v) forms[id] = (v * r).toFixed(2);
  }
  setState({ currency, forms: { ...s.forms, ...forms } });
  // Fixed G22: results already shown stayed in the old currency until the calculator was run again.
  runCurrencyHooks();
  showToast(`Currency changed to ${currency}`, "info");
}

export function setUnit(unit: PriceUnit) {
  // setP2PUnit: the margin calculator's inputs follow the unit, and shown results are recalculated.
  marginUnitChange(getState().currentUnit, unit);
  setState({ currentUnit: unit });
  if (getState().margin.result) marginCalc();
}

export function setProduct(key: ProductKey) {
  setState({ currentProduct: key });
}

const PLAN_TOAST: Record<Plan, string> = { free: "Free", pro: "Pro", trader: "Trader", enterprise: "Enterprise" };
export function setPlan(plan: Plan) {
  setState({ plan });
  runPlanHooks(plan);
  showToast(`${PLAN_TOAST[plan]} plan active (demo)`, "success");
}

// ---------------------------------------------------------------- timed updates
const commodityReferencePrices = Object.fromEntries(PRODUCT_KEYS.map((k) => [k, PRODUCTS_INITIAL[k].pricePerKg])) as Record<ProductKey, number>;
let lastHeavyRefresh = 0;
const HEAVY_REFRESH_MS = 10000;

/** Mark heavy views as freshly rebuilt (the original did this on every page switch). */
export function markHeavyRefresh() {
  lastHeavyRefresh = Date.now();
}

/** Every 5 s: small random walk, bounded to ±6% of the initial reference. */
export function tickPrices() {
  if (document.hidden) return;
  setState((s) => {
    const products = { ...s.products };
    for (const key of PRODUCT_KEYS) {
      const product = s.products[key];
      const previous = Number(product.pricePerKg) || commodityReferencePrices[key];
      const reference = commodityReferencePrices[key] || previous;
      const vol = product.volatility;
      const volatility = Math.max(0.00035, Math.min(0.0018, ((Number(vol?.[vol.length - 1]) || 1.2) / 100) * 0.12));
      const shock = (Math.random() - 0.5) * 2 * volatility;
      const next = Math.max(reference * 0.94, Math.min(reference * 1.06, previous * (1 + shock)));
      const pricePerKg = Number(next.toFixed(5));
      let yearlyPrices = product.yearlyPrices;
      if (Array.isArray(yearlyPrices) && yearlyPrices.length) {
        yearlyPrices = [...yearlyPrices, pricePerKg];
        if (yearlyPrices.length > 120) yearlyPrices.shift();
      }
      products[key] = { ...product, pricePerKg, yearlyPrices };
    }
    const now = Date.now();
    const heavy = now - lastHeavyRefresh >= HEAVY_REFRESH_MS;
    if (heavy) lastHeavyRefresh = now;
    return { products, priceTick: s.priceTick + 1, heavyTick: heavy ? s.heavyTick + 1 : s.heavyTick };
  });
}

/** Every 5 s (and on dashboard refresh): header oracle price within ±5% of the selected commodity. */
export function tickOracle() {
  const s = getState();
  const product = s.products[s.currentProduct];
  setState({ oraclePrice: parseFloat((product.pricePerKg * (0.95 + Math.random() * 0.1)).toFixed(4)) });
}

/** Every 15 s: simulated FX drift (±0.09%, bounded to ±3% of baseline). */
export function tickWalletFx() {
  setState((s) => {
    const rates = { ...s.wallet.rates };
    for (const asset of ["ngn", "ghs", "kes"] as const) {
      const next = rates[asset] * (1 + (Math.random() - 0.5) * 0.0018);
      const baseline = WALLET_BASE_RATES[asset];
      rates[asset] = Math.max(baseline * 0.97, Math.min(baseline * 1.03, next));
    }
    return { wallet: { ...s.wallet, rates } };
  });
}

// ---------------------------------------------------------------- wallet
export function walletAddActivity(title: string, amount: string) {
  setState((s) => {
    const activity: WalletActivity[] = [{ title, amount, when: new Date().toLocaleString() }, ...s.wallet.activity].slice(0, 15);
    return { wallet: { ...s.wallet, activity } };
  });
  saveWallet();
}

/** Adds (or subtracts) USDC and saves. */
export function adjustUsdc(delta: number) {
  setState((s) => ({ wallet: { ...s.wallet, balances: { ...s.wallet.balances, usdc: s.wallet.balances.usdc + delta } } }));
  saveWallet();
}

export { walletNumber };
