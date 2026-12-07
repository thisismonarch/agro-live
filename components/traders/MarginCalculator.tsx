"use client";
/**
 * Trade Route Margin Calculator on the Traders page (legacy #marginTab 2586-2677; labels
 * syncMarginUnitLabels 5262-5267; results updateMarginCalc 5268-5320).
 * The inputs recalculate on their change event (when a value is committed), not on every keystroke.
 */
import { useEffect, useRef } from "react";
import { marginCalc, setMarginField } from "@/lib/actions/margin";
import { PRODUCT_KEYS } from "@/lib/data/types";
import { useApp, type MarginField } from "@/lib/store";

/** Commodity names as the calculators' own selects spell them (e.g. "Soybean"). */
export const COMMODITY_NAMES: Record<string, string> = {
  maize: "Maize",
  wheat: "Wheat",
  rice: "Rice",
  cocoa: "Cocoa",
  coffee: "Coffee",
  palm: "Palm Oil",
  soybean: "Soybean",
  cassava: "Cassava",
};

function Field({ id, step, min }: { id: MarginField; step?: string; min: string }) {
  const value = useApp((s) => s.margin.values[id]);
  return <input type="number" id={id} min={min} step={step} value={value} onChange={(e) => setMarginField(id, e.target.value)} />;
}

function Results() {
  const r = useApp((s) => s.margin.result);
  return (
    <div className="section" style={{ display: r ? "block" : "none" }} id="marginResultsSection">
      <div className="section-title">💰 Margin Breakdown</div>
      <div className="content-box margin-results-box">
        <div className="margin-results-grid">
          <div className="margin-result-card">
            <span>
              {"Total cost per "}
              <b className="margin-result-unit">{r ? r.unit : "tonne"}</b>
            </span>
            <strong id="marginTotalCostPT">{r ? r.costPT : "—"}</strong>
          </div>
          <div className="margin-result-card">
            <span>Revenue after estimated loss</span>
            <strong id="marginTotalRevenue">{r ? r.revenue : "—"}</strong>
          </div>
          <div className="margin-result-card margin-result-positive">
            <span>
              {"Gross margin per "}
              <b className="margin-result-unit">{r ? r.unit : "tonne"}</b>
            </span>
            <strong id="marginGrossPT" style={r?.grossColor ? { color: r.grossColor } : undefined}>
              {r ? r.grossPT : "—"}
            </strong>
          </div>
          <div className="margin-result-card">
            <span>Gross margin percentage</span>
            <strong id="marginPercent">{r ? r.percent : "—"}</strong>
          </div>
          <div className="margin-result-card margin-result-total">
            <span>Estimated total profit / loss</span>
            <strong id="marginTotalProfit" style={r ? { color: r.profitColor } : undefined}>
              {r ? r.profit : "—"}
            </strong>
          </div>
        </div>
        <div className="margin-breakeven-card">
          <h4>💡 Break-even analysis</h4>
          <div id="marginBreakeven">
            {r ? (
              <>
                <div className="margin-break-even-main">
                  <span>Minimum selling price to break even</span>
                  <strong>{r.breakEven}</strong>
                </div>
                <div className="margin-break-even-details">
                  <span>Current selling price</span>
                  <b>{r.sell}</b>
                  <span>Estimated saleable quantity</span>
                  <b>{r.saleable}</b>
                  <span>Price cushion</span>
                  <b style={{ color: r.cushionColor }}>{r.cushion}</b>
                </div>
              </>
            ) : (
              "Enter your trade assumptions to calculate the break-even selling price."
            )}
          </div>
        </div>
        <p className="margin-result-note">
          Estimates only. Actual results depend on final purchase terms, route costs, taxes, quality and realised post-harvest loss.
        </p>
      </div>
    </div>
  );
}

export default function MarginCalculator() {
  const kg = useApp((s) => s.currentUnit === "kg");
  const commodity = useApp((s) => s.margin.values.marginCommodity);
  const per = `USD/${kg ? "kg" : "tonne"}`;
  const root = useRef<HTMLDivElement>(null);

  // The original's onchange="updateMarginCalc()": a committed value (blur, Enter, spinner, select) recalculates.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement | HTMLSelectElement;
      if (!t.id.startsWith("margin")) return;
      setMarginField(t.id as MarginField, t.value);
      marginCalc();
    };
    el.addEventListener("change", onChange);
    return () => el.removeEventListener("change", onChange);
  }, []);

  return (
    <div id="marginTab" className="sub-tab" ref={root}>
      <div className="section">
        <div className="section-title">📈 Trade Route Margin Calculator</div>
        <div className="content-box max-w-[700px]">
          <p className="text-[0.9rem] text-[color:var(--text-secondary)] mb-[1.5rem]">
            Can I make money moving this commodity from origin to destination? Calculate gross margin including all costs.
          </p>

          <div className="margin-grid-2 grid grid-cols-[1fr_1fr] gap-[1rem] mb-[1.5rem]">
            <div className="trade-form-group">
              <label>Commodity</label>
              <select id="marginCommodity" value={commodity} onChange={(e) => setMarginField("marginCommodity", e.target.value)}>
                {PRODUCT_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {COMMODITY_NAMES[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="trade-form-group">
              <label>
                Quantity (<span id="marginQtyUnitLabel">{kg ? "kg" : "tonnes"}</span>)
              </label>
              <Field id="marginQty" min="1" />
            </div>
          </div>

          <div className="[background:var(--bg-secondary)] p-[1rem] rounded-[8px] mb-[1rem]">
            <h4 className="[margin:0_0_1rem_0] text-[0.95rem]">Costs & Revenues</h4>
            <div className="margin-grid-2 grid grid-cols-[1fr_1fr] gap-[1rem]">
              <div className="trade-form-group">
                <label>
                  Buy Price (<span id="marginBuyUnitLabel">{per}</span>)
                </label>
                <Field id="marginBuyPrice" step="0.01" min="0" />
                <small className="text-[color:var(--text-secondary)]">Current market</small>
              </div>
              <div className="trade-form-group">
                <label>
                  Transport Cost (<span id="marginTransportUnitLabel">{per}</span>)
                </label>
                <Field id="marginTransport" min="0" step="1" />
                <small className="text-[color:var(--text-secondary)]">Freight + handling</small>
              </div>
              <div className="trade-form-group">
                <label>
                  Storage (<span id="marginStorageUnitLabel">{per}</span>)
                </label>
                <Field id="marginStorage" min="0" step="0.1" />
                <small className="text-[color:var(--text-secondary)]">Assume 1 month</small>
              </div>
              <div className="trade-form-group">
                <label>Insurance (%)</label>
                <Field id="marginInsurance" min="0" step="0.1" />
                <small className="text-[color:var(--text-secondary)]">% of cargo value</small>
              </div>
              <div className="trade-form-group">
                <label>
                  Taxes/Levies (<span id="marginTaxesUnitLabel">{per}</span>)
                </label>
                <Field id="marginTaxes" min="0" step="1" />
                <small className="text-[color:var(--text-secondary)]">All duties combined</small>
              </div>
              <div className="trade-form-group">
                <label>Post-Harvest Loss (%)</label>
                <Field id="marginLoss" min="0" step="0.5" />
                <small className="text-[color:var(--text-secondary)]">Spoilage, shrinkage</small>
              </div>
              <div className="trade-form-group">
                <label>
                  Sell Price (<span id="marginSellUnitLabel">{per}</span>)
                </label>
                <Field id="marginSellPrice" step="0.01" min="0" />
                <small className="text-[color:var(--text-secondary)]">Destination market</small>
              </div>
            </div>
          </div>

          <button className="trade-btn w-full" onClick={marginCalc}>
            Calculate Margin
          </button>
        </div>
      </div>

      <Results />
    </div>
  );
}
