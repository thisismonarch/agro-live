"use client";
/**
 * "Quick Synthetic Order" on Overview (legacy markup 2802-2829, logic 4395-4426).
 * The quote is worked out when an input changes or an order is placed, not on every price tick.
 */
import { useEffect, type ReactNode } from "react";
import { setForm } from "@/lib/actions/core";
import { quickSynOrder } from "@/lib/actions/synthetic";
import { PRODUCT_KEYS, type PriceUnit, type ProductKey } from "@/lib/data/types";
import { formatUsd } from "@/lib/format";
import { useFormValue } from "@/lib/hooks";
import { SYNTH_LIMITS, syntheticOraclePrice } from "@/lib/ledger";
import { getState, useApp } from "@/lib/store";

/** updateQuickSynQuote: snapshot the demo oracle price for the chosen market. */
function refreshQuote(market: string) {
  setForm("qsPrice", String(syntheticOraclePrice(getState().products, market as ProductKey)));
}

export default function QuickSyntheticOrder() {
  const products = useApp((s) => s.products);
  const [market, setMarket] = useFormValue("qsMarket", "maize");
  const [qty, setQty] = useFormValue("qsQty", "1000");
  const [unit, setUnit] = useFormValue("qsUnit", "kg");
  const price = useApp((s) => s.forms.qsPrice);

  useEffect(() => {
    if (!getState().forms.qsPrice) refreshQuote(market);
    // first visit only, like populateQuickSynth on page load
  }, []);

  let quote: ReactNode = "Enter a quantity to see the quote.";
  const n = parseFloat(qty);
  if (!isNaN(n) && price) {
    const kg = n * (unit === "tonne" ? 1000 : 1);
    const notional = kg * Number(price);
    const margin = notional / SYNTH_LIMITS.maxLeverage;
    quote = (
      <>
        Reference price: <strong>{`${formatUsd(Number(price))}/kg`}</strong> (demo oracle) · Notional: <strong>{formatUsd(notional)}</strong> ·
        Initial margin: <strong>{formatUsd(margin)}</strong>
      </>
    );
  }

  const order = (direction: "long" | "short") => {
    quickSynOrder(direction, { key: market as ProductKey, qty, unit: unit as PriceUnit });
    refreshQuote(market);
  };

  return (
    <div className="section">
      <div className="section-title">⚡ Quick Synthetic Order</div>
      <div className="trade-panel">
        <div className="trade-form-group">
          <label>Market</label>
          <select
            id="qsMarket"
            value={market}
            onChange={(e) => {
              setMarket(e.target.value);
              refreshQuote(e.target.value);
            }}
          >
            {PRODUCT_KEYS.map((k) => (
              <option key={k} value={k}>
                {products[k].name}
              </option>
            ))}
          </select>
        </div>
        <div className="trade-form-group">
          <label>Quantity</label>
          <div className="flex gap-[0.4rem]">
            <input
              type="number"
              id="qsQty"
              min="0"
              step="1"
              value={qty}
              onChange={(e) => {
                setQty(e.target.value);
                refreshQuote(market);
              }}
              className="[flex:1] min-w-0"
            />
            <select
              id="qsUnit"
              value={unit}
              onChange={(e) => {
                setUnit(e.target.value);
                refreshQuote(market);
              }}
              className="w-[92px]"
            >
              <option value="kg">kg</option>
              <option value="tonne">tonne</option>
            </select>
          </div>
        </div>
        <div className="trade-form-group">
          <label>Settlement</label>
          <select disabled>
            <option>USDC (coming soon)</option>
          </select>
        </div>
        <div className="[grid-column:1/-1]">
          <div id="qsQuote" className="syn-quote">
            {quote}
          </div>
        </div>
        <div className="[grid-column:1/-1] flex gap-[0.75rem]">
          <button type="button" className="trade-btn [flex:1]" onClick={() => order("long")}>
            🟢 Go Long
          </button>
          <button type="button" className="trade-btn trade-btn-short [flex:1]" onClick={() => order("short")}>
            🔴 Go Short
          </button>
        </div>
      </div>
    </div>
  );
}
