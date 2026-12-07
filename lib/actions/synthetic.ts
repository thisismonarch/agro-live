"use client";
/**
 * Synthetic market orders (legacy/index.html 4164-4205) and the Overview quick order (4403-4426).
 * Positions live in memory; the margin is taken from (and returned to) the saved USDC balance.
 */
import type { PriceUnit, ProductKey } from "../data/types";
import { formatUsd, walletNumber } from "../format";
import { SYNTH_LIMITS, syntheticNetKg, syntheticOraclePrice } from "../ledger";
import { getState, setState } from "../store";
import { adjustUsdc, setForms, showToast, walletAddActivity } from "./core";

export interface SyntheticOrderInput {
  key: ProductKey;
  qty: string;
  unit: PriceUnit;
}

/** Quantity in kg, or NaN (syntheticQtyKg). */
export function syntheticQtyKg(qty: string, unit: PriceUnit): number {
  const n = parseFloat(qty);
  if (isNaN(n) || n <= 0) return NaN;
  return unit === "tonne" ? n * 1000 : n;
}

/** Places a synthetic order from the Market form values and writes the result line under it. */
export function placeSyntheticOrder(direction: "long" | "short", input: SyntheticOrderInput) {
  const s = getState();
  const { key } = input;
  const qtyKg = syntheticQtyKg(input.qty, input.unit);
  const fail = (text: string) => setState({ synMessage: { text: "✕ " + text, ok: false } });

  if (isNaN(qtyKg)) return fail("Enter a valid quantity.");
  if (qtyKg < SYNTH_LIMITS.minQtyKg) return fail(`Minimum order is ${SYNTH_LIMITS.minQtyKg} kg.`);

  const price = syntheticOraclePrice(s.products, key);
  const base = s.products[key].pricePerKg;
  if (Math.abs(price - base) / base > SYNTH_LIMITS.maxPriceDeviation) {
    return fail("Price check failed: reference price is outside the ±10% band.");
  }

  const signed = direction === "long" ? qtyKg : -qtyKg;
  if (Math.abs(syntheticNetKg(s, key) + signed) > SYNTH_LIMITS.maxNetPositionKg) {
    return fail(
      `Position limit: net position in ${s.products[key].name} cannot exceed ${SYNTH_LIMITS.maxNetPositionKg.toLocaleString("en-US")} kg.`,
    );
  }

  const margin = (qtyKg * price) / SYNTH_LIMITS.maxLeverage;
  if (margin > s.wallet.balances.usdc) {
    return fail("Insufficient available USDC for the required initial margin.");
  }

  adjustUsdc(-margin);
  setState((st) => ({
    syntheticSeq: st.syntheticSeq + 1,
    syntheticPositions: [...st.syntheticPositions, { id: st.syntheticSeq + 1, key, direction, qtyKg, entry: price, margin }],
  }));
  walletAddActivity(`${direction.toUpperCase()} ${s.products[key].name} · Market`, `−${walletNumber(margin)} USDC margin`);
  setState({
    synMessage: {
      text: `✓ ${direction.toUpperCase()} ${qtyKg.toLocaleString("en-US")} kg ${s.products[key].name} recorded (demo, not settled on-chain).`,
      ok: true,
    },
  });
}

export function closeSyntheticPosition(id: number) {
  const s = getState();
  const p = s.syntheticPositions.find((x) => x.id === id);
  if (!p) return;
  const exit = syntheticOraclePrice(s.products, p.key);
  const pnl = (exit - p.entry) * p.qtyKg * (p.direction === "long" ? 1 : -1);
  adjustUsdc(Math.max(0, p.margin + pnl));
  setState((st) => ({ syntheticPositions: st.syntheticPositions.filter((x) => x.id !== id) }));
  const name = s.products[p.key].name;
  walletAddActivity(
    `Closed ${name} · Market`,
    `${pnl >= 0 ? "+" : "−"}${walletNumber(Math.abs(pnl))} USDC P&L; margin released`,
  );
  showToast(`Closed ${name}: P&L ${formatUsd(pnl)} (demo)`, pnl >= 0 ? "success" : "info");
}

/**
 * Overview quick order: copies its values into the Market form, places the order there and
 * shows the result as a toast (quickSynOrder).
 */
export function quickSynOrder(direction: "long" | "short", input: SyntheticOrderInput) {
  setForms({ synMarket: input.key, synQty: input.qty, synUnit: input.unit });
  placeSyntheticOrder(direction, input);
  const text = getState().synMessage?.text ?? "";
  if (text) showToast(text.replace(/^[✕✓]\s*/, ""), text.startsWith("✕") ? "info" : "success");
}
