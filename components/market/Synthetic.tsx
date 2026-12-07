"use client";
/**
 * Synthetic markets on the Market page (legacy #syntheticTab 2677-2760, renderSyntheticPanel 4129-4139,
 * renderSyntheticSummary 4141-4162). v67 moved the demo note and the account cards to the top of the page.
 * As in the original: the quote refreshes every 5 s; the equity card follows the 10 s refresh and
 * order events; the counters and positions table change with orders.
 */
import { useMemo } from "react";
import { closeSyntheticPosition, placeSyntheticOrder, syntheticQtyKg } from "@/lib/actions/synthetic";
import { PRODUCT_KEYS, type PriceUnit, type ProductKey } from "@/lib/data/types";
import { formatUsd } from "@/lib/format";
import { useFormValue, useNow } from "@/lib/hooks";
import { sharedDemoAccountEquity, SYNTH_LIMITS, syntheticOraclePrice, syntheticUsedMargin } from "@/lib/ledger";
import { getState, useApp } from "@/lib/store";

export function DemoNote() {
  return (
    <div className="demo-note">
      <strong>Demo mode.</strong> Prices come from the demo oracle. Positions are recorded in your browser. On-chain USDC settlement on
      Solana is coming soon.
    </div>
  );
}

export function SyntheticMetrics() {
  const heavy = useApp((s) => s.heavyTick);
  const synthetic = useApp((s) => s.syntheticPositions);
  const positions = useApp((s) => s.positions);
  const usdc = useApp((s) => s.wallet.balances.usdc);
  const equity = useMemo(() => sharedDemoAccountEquity(getState()), [heavy, synthetic, positions, usdc]);
  const used = useMemo(() => ((syntheticUsedMargin(getState()) / sharedDemoAccountEquity(getState())) * 100).toFixed(1) + "%", [synthetic]);

  return (
    <div className="metrics-grid">
      <div className="metric-card">
        <div className="metric-label">Demo Equity (USDC)</div>
        <div className="metric-value" id="synEquity">
          {formatUsd(equity)}
        </div>
      </div>
      <div className="metric-card">
        <div className="metric-label">Open Positions</div>
        <div className="metric-value" id="synOpenCount">
          {synthetic.length}
        </div>
      </div>
      <div className="metric-card">
        <div className="metric-label">Used Margin</div>
        <div className="metric-value" id="synUsedMargin">
          {used}
        </div>
      </div>
      <div className="metric-card">
        <div className="metric-label">Settlement</div>
        <div className="metric-value settlement-metric">
          <span className="settlement-method">USDC on Solana</span>
          <span className="soon-tag">Coming soon</span>
        </div>
      </div>
    </div>
  );
}

const LIMITS: [string, string, string, string][] = [
  ["Minimum order", "100 kg", "limit-ok", "Enforced in demo"],
  ["Max net position per market", "50,000 kg (long minus short)", "limit-ok", "Enforced in demo"],
  ["Max leverage", "3x (initial margin 33.3%)", "limit-ok", "Enforced in demo"],
  ["Price check", "Reference within ±10% of base price", "limit-ok", "Enforced in demo"],
  ["On-chain enforcement", "Settlement program", "limit-soon", "Coming soon"],
];

function SyntheticQuote({ market, qty, unit }: { market: ProductKey; qty: string; unit: PriceUnit }) {
  const now = useNow(5000);
  const qtyKg = syntheticQtyKg(qty, unit);
  if (isNaN(qtyKg)) return <div id="synQuote" className="syn-quote">Enter a quantity to see the quote.</div>;
  const price = syntheticOraclePrice(getState().products, market, now);
  const notional = qtyKg * price;
  const margin = notional / SYNTH_LIMITS.maxLeverage;
  return (
    <div id="synQuote" className="syn-quote">
      Reference price: <strong>{`${formatUsd(price)}/kg`}</strong> (demo oracle) · Notional: <strong>{formatUsd(notional)}</strong> · Initial
      margin: <strong>{formatUsd(margin)}</strong>
      {` (${SYNTH_LIMITS.maxLeverage}x max leverage)`}
    </div>
  );
}

export function SyntheticMarkets() {
  const products = useApp((s) => s.products);
  const synthetic = useApp((s) => s.syntheticPositions);
  const message = useApp((s) => s.synMessage);
  const [market, setMarket] = useFormValue("synMarket", "maize");
  const [qty, setQty] = useFormValue("synQty", "1000");
  const [unit, setUnit] = useFormValue("synUnit", "kg");
  const order = (direction: "long" | "short") => placeSyntheticOrder(direction, { key: market as ProductKey, qty, unit: unit as PriceUnit });

  return (
    <div id="syntheticTab" className="sub-tab">
      <div className="section">
        <div className="section-title">⚖️ Synthetic Markets</div>
        <div>
          <div className="trade-panel mb-[1rem]">
            <div className="trade-form-group">
              <label>Market</label>
              <select id="synMarket" value={market} onChange={(e) => setMarket(e.target.value)}>
                {PRODUCT_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {products[k].name}
                  </option>
                ))}
              </select>
            </div>
            <div className="trade-form-group">
              <label>Quantity</label>
              <input type="number" id="synQty" min="0" step="1" value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
            <div className="trade-form-group">
              <label>Unit</label>
              <select id="synUnit" value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="kg">kg</option>
                <option value="tonne">tonne</option>
              </select>
            </div>
            <div className="trade-form-group">
              <label>Settlement</label>
              <select disabled>
                <option>USDC (coming soon)</option>
              </select>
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
          <SyntheticQuote market={market as ProductKey} qty={qty} unit={unit as PriceUnit} />
          <div
            id="synMessage"
            className={`syn-message${message ? (message.ok ? " text-[color:var(--success-green)]" : " text-[color:var(--danger-red)]") : ""}`}
          >
            {message?.text}
          </div>
        </div>
      </div>

      <div className="section">
        <div className="section-title">🛡️ Position Limits</div>
        <div className="content-box">
          <div className="table-wrapper">
            <div className="tbl-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Limit</th>
                    <th>Value</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {LIMITS.map(([a, b, cls, c]) => (
                    <tr key={a}>
                      <td>{a}</td>
                      <td>{b}</td>
                      <td className={cls}>{c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div className="section">
        <div className="section-title">📍 Synthetic Positions</div>
        <div className="content-box">
          <div className="table-wrapper">
            <div className="tbl-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Market</th>
                    <th>Side</th>
                    <th>Qty (kg)</th>
                    <th>Entry ($/kg)</th>
                    <th>Notional</th>
                    <th>Margin</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="synPositionsBody">
                  {synthetic.length === 0 ? (
                    <tr>
                      <td colSpan={7}>No synthetic positions yet</td>
                    </tr>
                  ) : (
                    synthetic.map((p) => (
                      <tr key={p.id}>
                        <td>{products[p.key].name}</td>
                        <td
                          className={`${p.direction === "long" ? "text-[color:var(--success-green)]" : "text-[color:var(--danger-red)]"} font-[700]`}
                        >
                          {p.direction.toUpperCase()}
                        </td>
                        <td>{p.qtyKg.toLocaleString("en-US")}</td>
                        <td>{p.entry.toFixed(4)}</td>
                        <td>{formatUsd(p.qtyKg * p.entry)}</td>
                        <td>{formatUsd(p.margin)}</td>
                        <td>
                          <button type="button" className="btn-small" onClick={() => closeSyntheticPosition(p.id)}>
                            Close
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
