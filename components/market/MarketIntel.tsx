"use client";
/**
 * "Market and synthetic outlook" on Market, for Overview (Pro) and up
 * (legacy v63Signals 8318-8334, v64Model/v64Render 8364-8445, v65Send 8487-8495, v66 8521-8589).
 * The original redrew it every 800 ms (the oracle price moves), so it re-renders on that timer.
 *
 * Fixed G10 (shorts now reduce the net exposure) and G11 ("Use suggested size" now updates the Size box).
 */
import { setForms, showToast } from "@/lib/actions/core";
import type { Product, ProductKey } from "@/lib/data/types";
import { useFmt, useFormValue, useHasTier, useNow } from "@/lib/hooks";
import { SYNTH_LIMITS, syntheticOraclePrice } from "@/lib/ledger";
import { getState, useApp, type AppState } from "@/lib/store";

interface Plan {
  side: "long" | "short";
  kg: number;
  stop: number | null;
  risk: number;
}

const v64Num = (x: number, d = 2) => Number(x).toLocaleString("en-US", { maximumFractionDigits: d });
const v66Pct = (x: number) => Math.max(0, Math.min(100, x));

export function v63Signals(p: Product) {
  const rows = Object.entries(p.countries || {});
  const n = rows.length || 1;
  const deficit = rows.filter(([, d]) => d.status === "Deficit").length;
  const surplus = rows.filter(([, d]) => d.status === "Surplus").length;
  const avgChange = rows.reduce((s, [, d]) => s + (Number(d.change) || 0), 0) / n;
  const prices = rows.map(([, d]) => Number(d.price)).filter(Number.isFinite);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const spread = lo > 0 ? ((hi - lo) / lo) * 100 : 0;
  const risks = (p.intelligence?.keyRisks || []).length;
  let score = 0;
  if (avgChange > 0.5) score++;
  if (avgChange < -0.5) score--;
  if (deficit >= 4) score++;
  if (surplus >= 8) score--;
  if (spread > 25) score++;
  if (risks >= 4) score--;
  const tilt = score >= 2 ? "supportive" : score <= -1 ? "cautious" : "mixed";
  return { deficit, surplus, avgChange, spread, risks, tilt, n, lo, hi };
}

function v64Model(s: AppState, k: ProductKey, plan: Plan, now: number) {
  const p = s.products[k];
  const L = SYNTH_LIMITS;
  const ref = Number(p.pricePerKg);
  const px = Number(syntheticOraclePrice(s.products, k, now));
  const lo = ref * (1 - L.maxPriceDeviation);
  const hi = ref * (1 + L.maxPriceDeviation);
  const bandPos = ((px - lo) / (hi - lo)) * 100;
  const hist = (p.yearlyPrices || []).map(Number).filter(Number.isFinite);
  const hHi = Math.max(...hist);
  const hLo = Math.min(...hist);
  const last3 = hist.slice(-3);
  const avg3 = last3.reduce((a, b) => a + b, 0) / Math.max(1, last3.length);
  const rangePos = hHi > hLo ? ((px - hLo) / (hHi - hLo)) * 100 : 50;
  const vols = (p.volatility || []).map(Number).filter(Number.isFinite);
  const avgVol = vols.reduce((a, b) => a + b, 0) / Math.max(1, vols.length);
  const lastVol = vols[vols.length - 1] || avgVol;
  const sig = v63Signals(p);
  const net = s.syntheticPositions
    .filter((x) => x.key === k)
    .reduce((sum, x) => sum + (x.direction === "short" ? -1 : 1) * Number(x.qtyKg || 0), 0);
  const usdc = s.wallet.balances.usdc;
  const sign = plan.side === "long" ? 1 : -1;
  const stopPct = plan.stop !== null && plan.stop > 0 ? plan.stop : Math.max(0.5, Math.round(avgVol * 10) / 10);
  const stopPx = px * (1 - (sign * stopPct) / 100);
  const notional = plan.kg * px;
  const margin = notional / L.maxLeverage;
  const riskBudget = (usdc * plan.risk) / 100;
  const lossPerKg = (px * stopPct) / 100;
  const maxRisk = lossPerKg > 0 ? riskBudget / lossPerKg : 0;
  const maxMargin = usdc / (px / L.maxLeverage);
  const room = L.maxNetPositionKg - Math.max(0, sign * net);
  const suggested = Math.max(0, Math.floor(Math.min(maxRisk, maxMargin, room)));
  const proforma = net + sign * plan.kg;
  const loss = plan.kg * lossPerKg;
  const checks: [string, boolean][] = [
    ["Order at least " + L.minQtyKg + " kg", plan.kg >= L.minQtyKg],
    ["Oracle price inside the ±" + L.maxPriceDeviation * 100 + "% band", px >= lo && px <= hi],
    ["Pro-forma net position within " + L.maxNetPositionKg.toLocaleString() + " kg", Math.abs(proforma) <= L.maxNetPositionKg],
    ["Margin covered by available USDC", margin <= usdc],
    ["Loss at stop within your risk budget", loss <= riskBudget],
    ["Stop is set below entry for longs, above for shorts", stopPct > 0],
  ];
  return { p, L, ref, px, lo, hi, bandPos, hHi, hLo, avg3, rangePos, avgVol, lastVol, sig, net, usdc, sign, stopPct, stopPx, notional, margin, riskBudget, lossPerKg, maxRisk, maxMargin, room, suggested, proforma, loss, checks };
}

type Model = ReturnType<typeof v64Model>;

function Summary({ m, fmt }: { m: Model; fmt: (n: number) => string }) {
  const trend = m.avg3 ? (m.px / m.avg3 - 1) * 100 : 0;
  const lean = m.sig.tilt === "supportive" ? ["Supportive", "v66-good"] : m.sig.tilt === "cautious" ? ["Cautious", "v66-bad"] : ["Mixed", "v66-mid"];
  const bandWord = m.bandPos < 25 ? "Near lower limit" : m.bandPos > 75 ? "Near upper limit" : "Mid-band";
  const rangeWord = m.rangePos > 80 ? "Near 12-month high" : m.rangePos < 20 ? "Near 12-month low" : "Mid 12-month range";
  const volWord = m.lastVol > m.avgVol * 1.2 ? "Elevated" : "Normal";
  return (
    <div id="v65Summary">
      <div className="v66-card">
        <div className="v66-head">
          <span className="v66-label">Price in allowed band</span>
          <span className="v66-pill">{bandWord}</span>
        </div>
        <div className="v66-price">
          {fmt(m.px)}
          <span> now</span>
        </div>
        <div className="v66-track">
          <div className="v66-zone"></div>
          <div className="v66-dot" style={{ left: `${v66Pct(m.bandPos)}%` }}></div>
        </div>
        <div className="v66-ends">
          <span>{fmt(m.lo)}</span>
          <span>{`ref ${fmt(m.ref)}`}</span>
          <span>{fmt(m.hi)}</span>
        </div>
        <p className="v66-note">Orders outside the band are rejected.</p>
      </div>
      <div className="v66-card">
        <div className="v66-head">
          <span className="v66-label">12-month range</span>
          <span className="v66-pill">{rangeWord}</span>
        </div>
        <div className="v66-track v66-range">
          <div className="v66-dot" style={{ left: `${v66Pct(m.rangePos)}%` }}></div>
        </div>
        <div className="v66-ends">
          <span>{fmt(m.hLo)}</span>
          <span>{fmt(m.hHi)}</span>
        </div>
      </div>
      <div className="v66-tiles">
        <div className="v66-tile">
          <span>3-month</span>
          <b className={trend >= 0 ? "v66-up" : "v66-down"}>{`${trend >= 0 ? "+" : ""}${v64Num(trend, 1)}%`}</b>
        </div>
        <div className="v66-tile">
          <span>Volatility</span>
          <b>{`${v64Num(m.lastVol, 1)}%`}</b>
          <small>{`${volWord} · avg ${v64Num(m.avgVol, 1)}%`}</small>
        </div>
        <div className="v66-tile">
          <span>Outlook</span>
          <b className={lean[1]}>{lean[0]}</b>
          <small>demo data</small>
        </div>
      </div>
      <div className="v66-card">
        <div className="v66-head">
          <span className="v66-label">Country signals</span>
        </div>
        <div className="v66-tiles v66-tiles-3">
          <div className="v66-tile">
            <span>Deficit</span>
            <b>{m.sig.deficit}</b>
            <small>origins</small>
          </div>
          <div className="v66-tile">
            <span>Surplus</span>
            <b>{m.sig.surplus}</b>
            <small>origins</small>
          </div>
          <div className="v66-tile">
            <span>Spread</span>
            <b>{`${v64Num(m.sig.spread, 1)}%`}</b>
            <small>across origins</small>
          </div>
        </div>
        <p className="v66-note">{`Average country price change ${m.sig.avgChange >= 0 ? "+" : ""}${v64Num(m.sig.avgChange, 2)}%. A reading of the demo data, not a signal to trade.`}</p>
      </div>
    </div>
  );
}

function PlanOutput({ m, plan, fmt, onUseSuggested }: { m: Model; plan: Plan; fmt: (n: number) => string; onUseSuggested: () => void }) {
  const bandWord = m.bandPos < 25 ? "near the lower limit" : m.bandPos > 75 ? "near the upper limit" : "in the middle of the band";
  const rangeWord = m.rangePos > 80 ? "near the 12-month high" : m.rangePos < 20 ? "near the 12-month low" : "in the middle of the 12-month range";
  const volWord = m.lastVol > m.avgVol * 1.2 ? "elevated, so size down" : "normal";
  const trend = m.avg3 ? (m.px / m.avg3 - 1) * 100 : 0;
  const ok = m.checks.every((c) => c[1]);
  const lean = m.sig.tilt === "supportive" ? "leans supportive" : m.sig.tilt === "cautious" ? "leans cautious" : "is mixed";
  return (
    <div id="v64Out">
      <div className="v57-grid">
        <div className="v57-card">
          <b>Entry context</b>
          <p>{`Oracle ${fmt(m.px)} · reference ${fmt(m.ref)}`}</p>
          <p className="v57-sub">{`Price sits ${bandWord} of the allowed band (${fmt(m.lo)} to ${fmt(m.hi)}). Orders outside the band are rejected, so near either limit leaves little room for a further move in that direction.`}</p>
        </div>
        <div className="v57-card">
          <b>Market context</b>
          <p>{`12-month range ${fmt(m.hLo)} to ${fmt(m.hHi)}, price ${rangeWord}.`}</p>
          <p>{`Against the last three months: ${trend >= 0 ? "+" : ""}${v64Num(trend, 1)}%.`}</p>
          <p className="v57-sub">{`Average monthly volatility ${v64Num(m.avgVol, 1)}%, latest ${v64Num(m.lastVol, 1)}%: ${volWord}.`}</p>
        </div>
        <div className="v57-card">
          <b>Direction evidence</b>
          <p>{`On the current data, the outlook ${lean}.`}</p>
          <ul>
            <li>{`Average country price change ${m.sig.avgChange >= 0 ? "+" : ""}${v64Num(m.sig.avgChange, 2)}%`}</li>
            <li>{`${m.sig.deficit} origins in deficit, ${m.sig.surplus} in surplus`}</li>
            <li>{`Spread ${v64Num(m.sig.spread, 1)}% across origins`}</li>
          </ul>
          <p className="v57-sub">A reading of the demo data, not a signal to trade. Weigh it against the position you would hold.</p>
        </div>
      </div>
      <div className="v57-grid mt-[12px]">
        <div className="v57-card">
          <b>Order size from your risk budget</b>
          <p>{`Risk budget ${fmt(m.riskBudget)} (${plan.risk}% of ${v64Num(m.usdc, 0)} USDC). Stop at ${v64Num(m.stopPct, 1)}% (${fmt(m.stopPx)}).`}</p>
          <p>{`Largest size by risk: ${v64Num(m.maxRisk, 0)} kg · by margin: ${v64Num(m.maxMargin, 0)} kg · by position room: ${v64Num(m.room, 0)} kg.`}</p>
          <p>
            <b>{`Suggested size: ${v64Num(m.suggested, 0)} kg`}</b>
          </p>
          <button className="btn-small" type="button" onClick={onUseSuggested}>
            Use suggested size
          </button>
        </div>
        <div className="v57-card">
          <b>Your order</b>
          <p>{`${plan.side === "long" ? "Long" : "Short"} ${v64Num(plan.kg, 0)} kg at ${fmt(m.px)}`}</p>
          <ul>
            <li>{`Notional ${fmt(m.notional)}`}</li>
            <li>{`Margin posted ${fmt(m.margin)} at ${m.L.maxLeverage}×`}</li>
            <li>{`Loss if stopped ${fmt(m.loss)}`}</li>
            <li>{`An adverse move of ${v64Num(100 / m.L.maxLeverage, 0)}% would use all of this margin`}</li>
          </ul>
        </div>
        <div className="v57-card">
          <b>Exposure after this order</b>
          <p>{`Current net ${v64Num(m.net, 0)} kg · after order ${v64Num(m.proforma, 0)} kg`}</p>
          <p className="v57-sub">{`Limit ±${v64Num(m.L.maxNetPositionKg, 0)} kg per commodity.`}</p>
        </div>
      </div>
      <div className="v57-card mt-[12px]">
        <b>Before you place it</b>
        <ul className="[list-style:none] mt-[6px] mx-0 mb-0 p-0">
          {m.checks.map(([t, pass]) => (
            <li key={t} className={`my-[4px] mx-0 ${pass ? "text-[#1F8A4C]" : "text-[#E74C3C]"}`}>
              {`${pass ? "✓" : "✗"} ${t}`}
            </li>
          ))}
        </ul>
        <p className="v57-sub">
          {ok
            ? "All checks pass for this size. Confirm the stop and the reason for the trade before placing it."
            : "Fix the items marked ✗ before placing this order."}
        </p>
      </div>
    </div>
  );
}

export default function MarketIntel() {
  const pro = useHasTier("pro");
  const key = useApp((s) => s.currentProduct);
  const now = useNow(800);
  const fmtBound = useFmt();
  const [open, setOpen] = useFormValue("v66Open", "");
  const [side] = useFormValue("v64Side", "long");
  const [kg] = useFormValue("v64Kg", "1000");
  const [kgInput, setKgInput] = useFormValue("v64KgInput", "1000");
  const [stop, setStop] = useFormValue("v64Stop", "");
  const [risk] = useFormValue("v64Risk", "2");
  const [riskInput, setRiskInput] = useFormValue("v64RiskInput", "2");
  if (!pro) return <div id="marketIntelBlock" className="sub-tab"></div>;

  const plan: Plan = { side: side === "short" ? "short" : "long", kg: Number(kg), stop: stop === "" ? null : Number(stop), risk: Number(risk) };
  const s = getState();
  const m = v64Model(s, key, plan, now);
  const fmt = fmtBound.unitPrice;

  const send = () => {
    const name = s.products[key].name;
    setForms({ synMarket: key, synQty: String(plan.kg) });
    const target = document.getElementById("synQty") || document.getElementById("syntheticTab");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
    showToast(`Planned ${plan.side} of ${v64Num(plan.kg, 0)} kg ${name} sent to the order form. Review it there and place the order.`, "info");
  };

  return (
    <div id="marketIntelBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">
          {`Market and synthetic outlook · ${s.products[key].name} `}
          <span className="pro-tag">PRO</span>
        </div>
        <Summary m={m} fmt={fmt} />
        <button className="v66-toggle" type="button" onClick={() => setOpen(open ? "" : "1")}>
          {"Plan a synthetic position "}
          <span id="v66Arrow">{open ? "▴" : "▾"}</span>
        </button>
        <div id="v66Plan" className={open ? undefined : "hidden"}>
          <p className="v66-note">Test a size and stop before you place an order. Nothing is placed from here.</p>
          <div className="v64-controls">
            <label>
              {"Side "}
              <select value={plan.side} onChange={(e) => setForms({ v64Side: e.target.value })}>
                <option value="long">Long</option>
                <option value="short">Short</option>
              </select>
            </label>
            <label>
              {"Size (kg) "}
              <input
                type="number"
                min="0"
                step="100"
                value={kgInput}
                onChange={(e) => {
                  setKgInput(e.target.value);
                  setForms({ v64Kg: String(Math.max(0, Number(e.target.value) || 0)) });
                }}
              />
            </label>
            <label>
              {"Stop (% from entry) "}
              <input type="number" min="0" step="0.1" placeholder="auto" value={stop} onChange={(e) => setStop(e.target.value)} />
            </label>
            <label>
              {"Risk per trade (%) "}
              <input
                type="number"
                min="0"
                step="0.5"
                value={riskInput}
                onChange={(e) => {
                  setRiskInput(e.target.value);
                  setForms({ v64Risk: String(Math.max(0, Number(e.target.value) || 0)) });
                }}
              />
            </label>
          </div>
          <PlanOutput m={m} plan={plan} fmt={fmt} onUseSuggested={() => {
              setKgInput(String(m.suggested));
              setForms({ v64Kg: String(m.suggested) });
            }} />
          <button className="v66-send" type="button" onClick={send}>
            Send this size to the order form
          </button>
        </div>
      </div>
    </div>
  );
}

