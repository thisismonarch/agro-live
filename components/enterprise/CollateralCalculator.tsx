"use client";
/**
 * Collateral Valuation Calculator on the Enterprise page (legacy #collateralTab 2518-2584,
 * updateCollateralCalc 5322-5358). Inputs recalculate on their change event (a committed value).
 */
import { useEffect, useRef } from "react";
import { collateralCalc, setCollateralField } from "@/lib/actions/enterprise";
import { PRODUCT_KEYS } from "@/lib/data/types";
import { useApp, type CollateralField } from "@/lib/store";
import { COMMODITY_NAMES as NAMES } from "@/components/traders/MarginCalculator";


function Field({ id, min, max, step }: { id: CollateralField; min: string; max?: string; step?: string }) {
  const value = useApp((s) => s.collateral.values[id]);
  return <input type="number" id={id} min={min} max={max} step={step} value={value} onChange={(e) => setCollateralField(id, e.target.value)} />;
}

const CARD = "[background:var(--bg-primary)] p-[1rem] rounded-[8px]";
const LABEL = "text-[0.9rem] text-[color:var(--text-secondary)] mb-[0.5rem]";
const VALUE = "text-[1.6rem] font-[700]";
const HINT = "text-[0.85rem] text-[color:var(--text-secondary)] [margin:0.3rem_0_0]";

function Results() {
  const r = useApp((s) => s.collateral.result);
  return (
    <div className="section" style={{ display: r ? "block" : "none" }} id="collateralResultsSection">
      <div className="section-title">📊 Valuation Breakdown</div>
      <div className="content-box">
        <div className="grid grid-cols-[1fr_1fr] gap-[1rem]">
          <div className={`${CARD} [border-left:4px_solid_var(--gold-accent)]`}>
            <div className={LABEL}>Market Price per Tonne</div>
            <div className={VALUE} id="collateralMarketPrice">
              {r ? r.market : "—"}
            </div>
          </div>
          <div className={`${CARD} [border-left:4px_solid_var(--text-secondary)]`}>
            <div className={LABEL}>After Grade Discount</div>
            <div className={VALUE} id="collateralGradePrice">
              {r ? r.grade : "—"}
            </div>
          </div>
          <div className={`${CARD} [border-left:4px_solid_var(--success-green)]`}>
            <div className={LABEL}>✓ Loanable Value (Gross)</div>
            <div className={`${VALUE} text-[color:var(--success-green)]`} id="collateralGrossValue">
              {r ? r.gross : "—"}
            </div>
          </div>
          <div className={`${CARD} [border-left:4px_solid_var(--primary-brown)]`}>
            <div className={LABEL}>After Volatility Haircut (Conservative)</div>
            <div className={VALUE} id="collateralNetValue">
              {r ? r.net : "—"}
            </div>
          </div>
        </div>
        <div className="mt-[1.5rem] p-[1rem] [background:rgba(35,107,66,0.08)] rounded-[8px] [border-left:4px_solid_var(--gold-accent)]">
          <div className="text-[0.9rem] font-[600] mb-[0.8rem]">📋 How This Works</div>
          <ul className="m-[0] pl-[1.2rem] text-[0.85rem] text-[color:var(--text-secondary)]">
            <li>
              <strong>Market Price:</strong> Current commodity price × quantity held
            </li>
            <li>
              <strong>Grade Discount:</strong> Quality reduces value (5–15% typical for ag commodities)
            </li>
            <li>
              <strong>Volatility Haircut:</strong> Conservative protection against price swings (15–25% standard for lending)
            </li>
            <li>
              <strong>Loanable Value:</strong> Conservative estimate banks will accept as collateral
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function CollateralCalculator() {
  const commodity = useApp((s) => s.collateral.values.collateralCommodity);
  const root = useRef<HTMLDivElement>(null);

  // The original's onchange="updateCollateralCalc()".
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement | HTMLSelectElement;
      if (!t.id.startsWith("collateral")) return;
      setCollateralField(t.id as CollateralField, t.value);
      collateralCalc();
    };
    el.addEventListener("change", onChange);
    return () => el.removeEventListener("change", onChange);
  }, []);

  return (
    <div id="collateralTab" className="sub-tab" ref={root}>
      <div className="section">
        <div className="section-title">🏦 Collateral Valuation Calculator</div>
        <div className="content-box max-w-[600px]">
          <div className="trade-form-group">
            <label>Commodity</label>
            <select id="collateralCommodity" value={commodity} onChange={(e) => setCollateralField("collateralCommodity", e.target.value)}>
              {PRODUCT_KEYS.map((k) => (
                <option key={k} value={k}>
                  {NAMES[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="trade-form-group">
            <label>Warehouse Quantity (tonnes)</label>
            <Field id="collateralQty" min="1" />
          </div>
          <div className="trade-form-group">
            <label>Quality/Grade Discount (%)</label>
            <Field id="collateralDiscount" min="0" max="100" step="1" />
            <p className={HINT}>Higher discount = lower valuation. E.g., 5% for standard grade.</p>
          </div>
          <div className="trade-form-group">
            <label>Price Volatility Haircut (%)</label>
            <Field id="collateralHaircut" min="0" max="100" step="5" />
            <p className={HINT}>Typical: 15–25% for commodity price swings.</p>
          </div>
          <button className="trade-btn w-full mt-[1rem]" onClick={collateralCalc}>
            Calculate Collateral Value
          </button>
        </div>
      </div>

      <Results />
    </div>
  );
}
