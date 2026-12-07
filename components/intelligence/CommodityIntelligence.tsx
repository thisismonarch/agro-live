"use client";
/**
 * Commodity Intelligence card (legacy updateCommodityIntelligence 4747-4812). Rebuilt with the
 * dashboard: on product, currency or unit change and on the 10 s refresh.
 */
import { openPreview, showProvenance } from "@/lib/actions/intel";
import { formatUnitPrice } from "@/lib/format";
import { useDashboardProduct } from "@/lib/hooks";
import { getState } from "@/lib/store";

const label = "font-[600] text-[0.95rem] text-[color:var(--gold-accent)] mb-[0.5rem]";

export default function CommodityIntelligence() {
  const { product } = useDashboardProduct();
  const { currency, currentUnit: unit } = getState();
  const intel = product.intelligence || ({} as Partial<typeof product.intelligence>);
  const live = intel.dataFreshness && intel.dataFreshness.includes("Live");

  return (
    <div id="intelBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">🧠 Commodity Intelligence</div>
        <div id="commodityIntelligence" className="content-box commodity-intelligence-grid">
          <div className="intelligence-card [border-left:4px_solid_var(--gold-accent)] p-[1.2rem] [background:rgba(35,107,66,0.08)] rounded-lg">
            <div className="flex justify-between [align-items:start] mb-4">
              <div>
                <h3 className="m-[0_0_0.3rem_0] text-[1.1rem]">{product.name}</h3>
                <p className="m-0 text-[0.9rem] text-muted">Market Intelligence Snapshot</p>
              </div>
              {live ? (
                <span className="badge [background:#1f8a4c] text-[white]">🟢 Live</span>
              ) : (
                <span className="badge [background:#7f8c8d] text-[white]">⚪ Demo</span>
              )}
            </div>

            <div className="mb-[1.2rem]">
              <div className={label}>📊 NOW</div>
              <div className="[background:var(--bg-primary)] p-[0.8rem] rounded-md mb-[0.6rem]">
                <div className="intelligence-now-row">
                  <div className="intelligence-now-copy">
                    <div className="intelligence-current-price">
                      {`${formatUnitPrice(product.pricePerKg, currency, unit)} `}
                      <span>{`/${unit}`}</span>
                    </div>
                    <div className="intelligence-price-move">{intel.whatMoved || "Price information updating..."}</div>
                  </div>
                  <button
                    className="intelligence-info-button"
                    type="button"
                    onClick={() => showProvenance(product.name.toLowerCase().replace(/\s+/g, "_"))}
                    title="Data source & freshness"
                    aria-label="Data source and freshness"
                  >
                    ℹ️
                  </button>
                </div>
              </div>
            </div>

            <div className="mb-[1.2rem]">
              <div className={label}>🔍 WHY</div>
              <p className="m-0 text-[0.9rem] leading-normal [background:var(--bg-primary)] p-[0.8rem] rounded-md">
                {intel.description || "Commodity description loading..."}
              </p>
            </div>

            <div className="mb-[1.2rem]">
              <div className={label}>👁️ WATCH</div>
              <div className="[background:var(--bg-primary)] p-[0.8rem] rounded-md">
                <ul className="m-0 pl-[1.2rem] text-[0.9rem]">
                  {(intel.keyRisks || []).map((r, i) => (
                    <li key={i} className="text-[0.85rem] m-[0.3rem_0]">
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <div className={label}>📈 DATA</div>
              <div className="grid grid-cols-[1fr_1fr] gap-[0.6rem] text-[0.85rem]">
                <button className="btn-small" onClick={() => openPreview("price")}>
                  📊 Price Charts
                </button>
                <button className="btn-small" onClick={() => openPreview("volatility")}>
                  📉 Volatility
                </button>
                <button className="btn-small" onClick={() => openPreview("routes")}>
                  🚚 Routes
                </button>
                <button className="btn-small" onClick={() => openPreview("weather")}>
                  🌤️ Weather
                </button>
              </div>
              <div className="data-explanatory-box mt-[0.8rem] p-[0.6rem] [background:#f3f5ef] rounded-md text-[0.8rem] text-muted">
                {`Data: ${intel.dataFreshness || "Market data updating..."}`}
                <br />
                {"Learn more: Use Pro tier for 'Why Did It Move?' deep-dive analysis."}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
