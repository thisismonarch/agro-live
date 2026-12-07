"use client";
/**
 * Market & Order Setup trades (legacy/index.html: relabelTradeForm/updateTradePrice/changeTradeQtyUnit
 * 5374-5405, placeTrade 5407-5470, closePosition 5472-5508, showTransaction 5510-5535).
 * Form values live in `forms` (tradeQty, tradeQtyUnit, tradePrice, stopLoss, takeProfit, riskPercent).
 */
import { CURRENCY_SYMBOLS, EXCHANGE_RATES, formatPrice, TONNE_DISCOUNT, walletNumber } from "../format";
import { getState, setState, type Trade } from "../store";
import { adjustUsdc, setForms, setUi, showToast, walletAddActivity } from "./core";

export const tradeQtyUnit = () => (getState().forms.tradeQtyUnit === "tonne" ? "tonne" : "kg");
const factorFor = (unit: string) => (unit === "tonne" ? 1000 * TONNE_DISCOUNT : 1);

/** Order form labels for the current currency and quantity unit (relabelTradeForm). */
export function tradeLabels(currency: keyof typeof CURRENCY_SYMBOLS, unit: string) {
  const sym = CURRENCY_SYMBOLS[currency].trim();
  return {
    entry: `Entry Price (${sym}/${unit})`,
    stop: `Stop Loss (${sym}/${unit})`,
    take: `Take Profit (${sym}/${unit})`,
    account: `Account Size (${sym})`,
    qty: `Quantity (${unit})`,
  };
}

/** Resets the entry price to the market price (the original did this on every dashboard refresh). */
export function updateTradePrice() {
  const s = getState();
  const p = s.products[s.currentProduct];
  setForms({ tradePrice: (p.pricePerKg * EXCHANGE_RATES[s.currency] * factorFor(tradeQtyUnit())).toFixed(2) });
}

/** Switching kg/tonne converts stop and take-profit and resets the entry price. */
export function changeTradeQtyUnit(unit: string) {
  const s = getState();
  const r = factorFor(unit) / factorFor(tradeQtyUnit());
  const forms: Record<string, string> = { tradeQtyUnit: unit };
  for (const id of ["stopLoss", "takeProfit"]) {
    const v = parseFloat(s.forms[id] ?? "");
    if (v) forms[id] = (v * r).toFixed(2);
  }
  setForms(forms);
  updateTradePrice();
}

const demoTxHash = () => "sol" + Math.random().toString(36).substring(7).slice(0, 48);

export function placeTrade(side: "buy" | "sell") {
  const s = getState();
  const product = s.currentProduct;
  const f = s.forms;
  const qtyInput = parseFloat(f.tradeQty ?? "");
  const priceField = parseFloat(f.tradePrice ?? "");
  const slField = f.stopLoss ? parseFloat(f.stopLoss) : null;
  const tpField = f.takeProfit ? parseFloat(f.takeProfit) : null;

  if (!qtyInput || qtyInput <= 0) {
    showToast("Invalid quantity", "error");
    return;
  }
  if (!priceField || priceField <= 0) {
    showToast("Invalid entry price", "error");
    return;
  }

  // Price fields are in currency per quantity unit; stored as USD per kg.
  const unit = tradeQtyUnit();
  const denom = EXCHANGE_RATES[s.currency] * factorFor(unit);
  const price = priceField / denom;
  const sl = slField ? slField / denom : null;
  const tp = tpField ? tpField / denom : null;
  const qtyTonnes = unit === "tonne" ? qtyInput : qtyInput / 1000;
  const notional = qtyTonnes * 1000 * price;
  const marginReserved = notional * 0.1;
  if (marginReserved > s.wallet.balances.usdc) {
    showToast("Insufficient available USDC for the 10% initial margin.", "error");
    return;
  }
  adjustUsdc(-marginReserved);

  const trade: Trade = {
    id: s.trades.length,
    product,
    productName: s.products[product].name,
    side,
    qty: qtyTonnes,
    qtyInput,
    qtyUnit: unit,
    entryPrice: price,
    marginReserved,
    stopLoss: sl,
    takeProfit: tp,
    entryTime: new Date(),
    txHash: demoTxHash(),
    status: "open",
  };
  setState((st) => ({ trades: [...st.trades, trade], positions: [...st.positions, { ...trade }] }));
  walletAddActivity(`${side.toUpperCase()} ${s.products[product].name} · Traders`, `−${walletNumber(marginReserved)} USDC margin`);

  setUi({
    tx: { type: side.toUpperCase(), product: s.products[product].name, qty: qtyInput, qtyUnit: unit, price, total: notional, settlement: "solana", txHash: demoTxHash() },
  });
  showToast(`${side.toUpperCase()} trade placed successfully!`, "success");
}

export function closePosition(positionId: number | null) {
  const s = getState();
  const open = s.positions.filter((p) => p.status === "open");
  if (open.length === 0) {
    showToast("No open positions to close", "error");
    return;
  }
  const pos = positionId == null ? open[0] : open.find((p) => String(p.id) === String(positionId));
  if (!pos) {
    showToast("That position is no longer open", "error");
    return;
  }
  // Settles against that position's own current market price.
  const exitPrice = s.products[pos.product]?.pricePerKg || pos.entryPrice;
  const pnl = (exitPrice - pos.entryPrice) * pos.qty * 1000 * (pos.side === "buy" ? 1 : -1);

  adjustUsdc(Math.max(0, (pos.marginReserved || 0) + pnl));
  walletAddActivity(
    `Closed ${pos.productName || pos.product} · Traders`,
    `${pnl >= 0 ? "+" : "−"}${walletNumber(Math.abs(pnl))} USDC P&L; margin released`,
  );
  setState((st) => ({
    trades: st.trades.map((t) =>
      t.id === pos.id && t.status === "open"
        ? { ...t, status: "closed", exitPrice, pnl, marginReserved: pos.marginReserved || 0, exitTime: new Date() }
        : t,
    ),
    positions: st.positions.filter((p) => p !== pos),
  }));
  showToast(`Position closed. P&L: ${formatPrice(pnl, s.currency)}`, pnl >= 0 ? "success" : "error");
}
