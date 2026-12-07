/**
 * Shared demo trading ledger (legacy/index.html 4056-4095, 4098-4127, 6346-6348).
 * Available USDC + reserved margin + open P&L, used by Market, Overview and the wallet.
 */
import type { ProductKey, Products } from "./data/types";
import type { AppState } from "./store";

export const SYNTH_LIMITS = { minQtyKg: 100, maxNetPositionKg: 50000, maxLeverage: 3, maxPriceDeviation: 0.1 };

/** Demo oracle: reference price moves within ±3% of the base price on a 60-second sine wave. */
export function syntheticOraclePrice(products: Products, key: ProductKey, now = Date.now()): number {
  const base = products[key].pricePerKg;
  return base * (1 + Math.sin(now / 60000) * 0.03);
}

export function syntheticNetKg(s: Pick<AppState, "syntheticPositions">, key: ProductKey): number {
  return s.syntheticPositions.filter((p) => p.key === key).reduce((sum, p) => sum + (p.direction === "long" ? p.qtyKg : -p.qtyKg), 0);
}

export function syntheticUsedMargin(s: Pick<AppState, "syntheticPositions">): number {
  return s.syntheticPositions.reduce((sum, p) => sum + p.margin, 0);
}

export function totalReservedTradeMargin(s: Pick<AppState, "positions" | "syntheticPositions">): number {
  const traderMargin = s.positions.filter((p) => p.status === "open").reduce((sum, p) => sum + (p.marginReserved || 0), 0);
  const marketMargin = s.syntheticPositions.reduce((sum, p) => sum + (p.margin || 0), 0);
  return traderMargin + marketMargin;
}

export function tradersUnrealizedPnl(s: Pick<AppState, "positions" | "products">): number {
  return s.positions
    .filter((p) => p.status === "open")
    .reduce((sum, p) => {
      const current = s.products[p.product]?.pricePerKg || p.entryPrice;
      return sum + (current - p.entryPrice) * p.qty * 1000 * (p.side === "buy" ? 1 : -1);
    }, 0);
}

export function syntheticUnrealizedPnl(s: Pick<AppState, "syntheticPositions" | "products">, now = Date.now()): number {
  return s.syntheticPositions.reduce((sum, p) => {
    const current = syntheticOraclePrice(s.products, p.key, now);
    return sum + (current - p.entry) * p.qtyKg * (p.direction === "long" ? 1 : -1);
  }, 0);
}

export function sharedDemoAccountEquity(s: AppState, now = Date.now()): number {
  const available = s.wallet.balances.usdc ?? 0;
  return available + totalReservedTradeMargin(s) + tradersUnrealizedPnl(s) + syntheticUnrealizedPnl(s, now);
}

/** Estimated portfolio value shown in the header and the wallet (USD). */
export function walletPortfolioTotal(s: AppState, now = Date.now()): number {
  const b = s.wallet.balances;
  const cashValue = (Object.keys(b) as (keyof typeof b)[]).reduce((sum, asset) => sum + b[asset] * (s.wallet.rates[asset] || 1), 0);
  return cashValue + totalReservedTradeMargin(s) + tradersUnrealizedPnl(s) + syntheticUnrealizedPnl(s, now);
}
