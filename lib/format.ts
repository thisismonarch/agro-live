/**
 * Currency and unit formatting (legacy/index.html 3445-3447, 3984-4025, 4109, 6339-6340).
 * Pure functions; components use the bound versions from `useFmt()` (lib/hooks.ts).
 */
import type { Currency, PriceUnit } from "./data/types";

export const EXCHANGE_RATES: Record<Currency, number> = { USD: 1, NGN: 1550, GHS: 15.5, KES: 135 };
export const CURRENCY_SYMBOLS: Record<Currency, string> = { USD: "$", NGN: "₦", GHS: "₵", KES: "KES " };

/** 3% bulk discount when pricing per tonne. */
export const TONNE_DISCOUNT = 0.97;

export function unitFactor(unit: PriceUnit): number {
  return unit === "tonne" ? 1000 * TONNE_DISCOUNT : 1;
}

/** Money amounts (P&L, equity): currency conversion only. */
export function formatPrice(priceUSD: number, currency: Currency): string {
  const converted = (priceUSD * EXCHANGE_RATES[currency]).toFixed(2);
  return `${CURRENCY_SYMBOLS[currency]}${converted}`;
}

/** Commodity prices: scale with the kg/tonne toggle (with bulk discount) and currency. */
export function formatUnitPrice(perKgUSD: number, currency: Currency, unit: PriceUnit): string {
  const converted = perKgUSD * EXCHANGE_RATES[currency] * unitFactor(unit);
  return `${CURRENCY_SYMBOLS[currency]}${converted.toFixed(2)}`;
}

export function fromDisplayPrice(displayVal: number, currency: Currency, unit: PriceUnit): number {
  return displayVal / (EXCHANGE_RATES[currency] * unitFactor(unit));
}

/** Freight is quoted per tonne; shown per kg or per tonne with currency. */
export function formatFreight(perTonneUSD: number, currency: Currency, unit: PriceUnit): string {
  const sym = CURRENCY_SYMBOLS[currency];
  const rate = EXCHANGE_RATES[currency];
  if (unit === "kg") return `${sym}${((perTonneUSD * rate) / 1000).toFixed(3)}/kg`;
  return `${sym}${(perTonneUSD * rate).toFixed(2)}/t`;
}

export function formatUsd(n: number): string {
  return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function walletNumber(n: number, digits = 2): string {
  return Number(n).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** HTML-escape (legacy p2pEsc). Only needed where text is placed into HTML strings. */
export function escapeHtml(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
