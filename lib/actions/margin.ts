/**
 * Trade Route Margin Calculator (legacy updateMarginCalc 5268-5320, unit conversion in setP2PUnit
 * 3682-3701).
 * Like the original, the results are written when "Calculate Margin" is pressed or an input is
 * committed (its change event), and stay as written until the next calculation, a unit switch or
 * (fixed G22) a currency change.
 * Fixed G19/G20: the original's Enterprise page also prefilled and ran this calculator; it no longer does.
 */
import type { PriceUnit } from "../data/types";
import { CURRENCY_SYMBOLS, EXCHANGE_RATES, TONNE_DISCOUNT } from "../format";
import { getState, setState, type AppState, type MarginField } from "../store";
import { registerCurrencyHook } from "./runtime-hooks";

const DANGER = "var(--danger-red, #c94b45)";

export function setMarginField(field: MarginField, value: string) {
  setState((s) => (s.margin.values[field] === value ? {} : { margin: { ...s.margin, values: { ...s.margin.values, [field]: value } } }));
}

export function marginCalc() {
  const s = getState();
  const v = { ...s.margin.values };
  const commodity = v.marginCommodity;
  const qty = Number(v.marginQty || 0);
  const transport = Math.max(0, Number(v.marginTransport || 0));
  const storage = Math.max(0, Number(v.marginStorage || 0));
  const insurance = Math.max(0, Number(v.marginInsurance || 0));
  const taxes = Math.max(0, Number(v.marginTaxes || 0));
  const lossPercent = Math.min(100, Math.max(0, Number(v.marginLoss || 0)));
  const product = (s.products as Record<string, AppState["products"][keyof AppState["products"]]>)[commodity];
  const unit = s.currentUnit === "kg" ? "kg" : "tonne";
  const scale = unit === "kg" ? 1 : 1000 * TONNE_DISCOUNT;
  const sym = CURRENCY_SYMBOLS[s.currency] || "$";
  const rate = EXCHANGE_RATES[s.currency] || 1;
  const money = (value: number) => `${sym}${(value * rate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (!product || !qty || qty <= 0) return;

  // Populate empty price fields from the selected commodity's indicative market price.
  const indicative = Number(product.pricePerKg || 0) * scale;
  if (v.marginBuyPrice === "") v.marginBuyPrice = indicative.toFixed(2);
  if (v.marginSellPrice === "") v.marginSellPrice = (indicative * 1.15).toFixed(2);
  const filled = v.marginBuyPrice !== s.margin.values.marginBuyPrice || v.marginSellPrice !== s.margin.values.marginSellPrice;
  const buy = Number(v.marginBuyPrice);
  const sell = Number(v.marginSellPrice);
  if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell < 0) {
    if (filled) setState({ margin: { ...s.margin, values: v } });
    return;
  }

  // Every rate is expressed in the currently selected unit (USD/kg or USD/tonne).
  const insuranceCost = (buy * insurance) / 100;
  const costPerUnit = buy + transport + storage + taxes + insuranceCost;
  const saleableQty = qty * (1 - lossPercent / 100);
  const totalCost = costPerUnit * qty;
  const totalRevenue = sell * saleableQty;
  const totalProfit = totalRevenue - totalCost;
  const grossMarginPerUnit = sell * (1 - lossPercent / 100) - costPerUnit;
  const marginPercent = costPerUnit > 0 ? (grossMarginPerUnit / costPerUnit) * 100 : 0;
  const breakEvenSell = saleableQty > 0 ? totalCost / saleableQty : 0;
  const cushion = breakEvenSell > 0 ? ((sell - breakEvenSell) / breakEvenSell) * 100 : 0;
  setState({
    margin: {
      values: v,
      result: {
        unit,
        costPT: `${money(costPerUnit)} / ${unit}`,
        revenue: money(totalRevenue),
        // Fixed G21: the original showed "$-0.05" in green for a negative margin.
        grossPT: `${grossMarginPerUnit < 0 ? "−" : ""}${money(Math.abs(grossMarginPerUnit))} / ${unit}`,
        grossColor: grossMarginPerUnit < 0 ? DANGER : undefined,
        percent: `${marginPercent.toFixed(1)}%`,
        profit: `${totalProfit < 0 ? "−" : "+"}${money(Math.abs(totalProfit))}`,
        profitColor: totalProfit >= 0 ? "var(--success-green)" : DANGER,
        breakEven: `${money(breakEvenSell)} / ${unit}`,
        sell: `${money(sell)} / ${unit}`,
        saleable: `${saleableQty.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${unit}${saleableQty === 1 ? "" : "s"}`,
        cushion: `${cushion.toFixed(1)}% ${cushion >= 0 ? "above" : "below"} break-even`,
        cushionColor: cushion >= 0 ? "var(--success-green)" : DANGER,
      },
    },
  });
}

/** Unit switch (setP2PUnit): typed quantities and per-unit costs are converted, then results recalculated. */
export function marginUnitChange(previous: PriceUnit, next: PriceUnit) {
  const s = getState();
  if (previous !== next) {
    const quantityFactor = next === "kg" ? 1000 : 1 / 1000;
    const priceFactor = next === "kg" ? 1 / 1000 : 1000;
    const v = { ...s.margin.values };
    if (v.marginQty !== "") v.marginQty = (Number(v.marginQty) * quantityFactor).toString();
    for (const id of ["marginBuyPrice", "marginSellPrice", "marginTransport", "marginStorage", "marginTaxes"] as const) {
      if (v[id] !== "") v[id] = (Number(v[id]) * priceFactor).toString();
    }
    setState({ margin: { ...s.margin, values: v } });
  }
}

registerCurrencyHook(() => {
  if (getState().margin.result) marginCalc();
});
