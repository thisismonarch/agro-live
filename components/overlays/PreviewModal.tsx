"use client";
/**
 * Quick preview popups from the Commodity Intelligence card (legacy showPricePreview,
 * showVolatilityPreview, showRoutesPreview, showWeatherPreview 4636-4745). Content is a snapshot
 * taken when the popup opens.
 */
import { useMemo, type ReactNode } from "react";
import { closePreview } from "@/lib/actions/intel";
import { formatUnitPrice } from "@/lib/format";
import { getState, useApp, type PreviewState } from "@/lib/store";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const row = "flex justify-between [padding:0.3rem_0]";
const summary = "p-[1rem] [background:#f3f5ef] rounded-[8px] text-[0.85rem] text-[color:var(--text-secondary)]";
const item = "p-[0.8rem] [border-bottom:1px_solid_#dcdfd6]";

function content(kind: PreviewState["kind"]): { title: string; body: ReactNode; footer?: ReactNode; listClass: string } {
  const s = getState();
  const product = s.products[s.currentProduct];
  if (kind === "price")
    return {
      title: `📊 ${product.name} Prices`,
      listClass: "max-h-[400px] overflow-y-auto mb-[1.5rem]",
      // Fixed G13: the original also listed every live tick appended to the series, labelled "undefined".
      body: product.yearlyPrices.slice(0, MONTHS.length).map((p, i) => (
        <div key={i} className={row}>
          <span>{String(MONTHS[i])}</span>
          <strong>{`$${p.toFixed(3)}`}</strong>
        </div>
      )),
      footer: (
        <div className={`current-price-summary-box ${summary}`}>
          <strong>Current:</strong>
          {` ${formatUnitPrice(product.pricePerKg, s.currency, s.currentUnit)} per ${s.currentUnit}`}
        </div>
      ),
    };
  if (kind === "volatility") {
    const avg = (product.volatility.reduce((a, b) => a + b) / product.volatility.length).toFixed(2);
    return {
      title: `📉 ${product.name} Volatility`,
      listClass: "max-h-[400px] overflow-y-auto mb-[1.5rem]",
      body: product.volatility.map((v, i) => (
        <div key={i} className={row}>
          <span>{String(MONTHS[i])}</span>
          <strong>{`${v.toFixed(2)}%`}</strong>
        </div>
      )),
      footer: (
        <div className={`volatility-summary-box ${summary}`}>
          <strong>Average Volatility:</strong>
          {` ${avg}%`}
        </div>
      ),
    };
  }
  if (kind === "routes")
    return {
      title: "🚚 Top Routes",
      listClass: "max-h-[400px] overflow-y-auto",
      body: (product.routes || []).slice(0, 5).map((r, i) => (
        <div key={i} className={item}>
          <div className="font-[600] mb-[0.3rem]">{`${r.from} → ${r.to}`}</div>
          <div className="text-[0.85rem] text-[color:var(--text-secondary)]">{`📦 ${r.freight}$/unit | 🚚 ${r.transit} | 💰 Save ${r.savings}%`}</div>
        </div>
      )),
    };
  return {
    title: "🌤️ Regional Weather",
    listClass: "max-h-[400px] overflow-y-auto",
    body: Object.entries(product.weather || {}).map(([region, data]) => (
      <div key={region} className={item}>
        <div className="font-[600] mb-[0.3rem]">{`🌍 ${region}`}</div>
        <div className="text-[0.85rem] text-[color:var(--text-secondary)]">{`${data.condition} | Yield: ${data.yield}% | Risk: ${data.risk}`}</div>
      </div>
    )),
  };
}

function Preview({ p }: { p: PreviewState }) {
  const c = useMemo(() => content(p.kind), [p.kind, p.seq]);
  const weather = p.kind === "weather";
  return (
    <div
      className="fixed top-0 left-0 right-0 bottom-0 [background:rgba(0,0,0,0.5)] flex items-center justify-center z-[10000]"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePreview();
      }}
    >
      <div
        className="[background:var(--bg-primary)] rounded-[12px] p-[2rem] max-w-[500px] [box-shadow:0_4px_20px_rgba(0,0,0,0.15)] cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-[1.5rem]">
          <h2 className="m-0 text-[1.3rem]">{c.title}</h2>
          <button
            className={
              weather
                ? "[background:none] [border:none] text-[1.5rem] cursor-pointer"
                : "[background:none] [border:none] text-[1.5rem] cursor-pointer p-0 text-[#999]"
            }
            onClick={closePreview}
          >
            ✕
          </button>
        </div>
        <div className={c.listClass}>{c.body}</div>
        {c.footer}
      </div>
    </div>
  );
}

export function PreviewModal() {
  const p = useApp((s) => s.ui.previewModal);
  return p ? <Preview p={p} /> : null;
}
