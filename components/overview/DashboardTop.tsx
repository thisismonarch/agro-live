"use client";
/**
 * Top of the Overview page: the upgrade banner (Free plan), the market alert banners and the
 * four metric cards (legacy updateDashboard 4587-4615, updateAlerts 5723-5741, v57/v61 banner).
 */
import { setPlan } from "@/lib/actions/core";
import type { Product } from "@/lib/data/types";
import { useDashboardProduct, useFmt, useHasTier } from "@/lib/hooks";
import { calculateRSI, latestRsi } from "@/lib/indicators";

export function UpgradeBanner() {
  const pro = useHasTier("pro");
  if (pro) return null;
  return (
    <div id="intelUpgradeBanner" className="sub-tab v57-banner">
      <div>
        <b>Upgrade to Overview (Pro) to see the full analysis</b>
        <p>
          Full country analysis with 5, 10 or 15 countries, the complete global market share, and Alerts. A Traders or Enterprise plan
          includes everything in Intelligence.
        </p>
      </div>
      <button className="btn-small" type="button" onClick={() => setPlan("pro")}>
        Upgrade to Overview (Pro)
      </button>
    </div>
  );
}

/** Banner messages for the selected commodity (also counted as "Active Alerts" on Market). */
export function dashboardAlerts(product: Product): { type: string; text: string }[] {
  const out: { type: string; text: string }[] = [];
  if (product.volatility[0] > 3) {
    out.push({ type: "info", text: `📊 High volatility (${product.volatility[0]}%) detected in ${product.name}` });
  }
  const rsi = calculateRSI(product.yearlyPrices);
  const rsiValue = rsi[rsi.length - 1];
  if (rsiValue > 70) out.push({ type: "warning", text: `⚠️ RSI overbought (${rsiValue.toFixed(0)}) - Potential reversal` });
  else if (rsiValue < 30) out.push({ type: "warning", text: `⚠️ RSI oversold (${rsiValue.toFixed(0)}) - Potential bounce` });
  return out;
}

export function AlertsContainer() {
  const { product } = useDashboardProduct();
  return (
    <div id="alertsContainer">
      {dashboardAlerts(product).map((a) => (
        <div key={a.text} className={`alert-banner ${a.type}`}>
          {a.text}
        </div>
      ))}
    </div>
  );
}

export function MetricsGrid() {
  const { product } = useDashboardProduct();
  const fmt = useFmt();
  const unitLabel = fmt.unit === "kg" ? "kg" : "tonne";
  const netFlow = product.inflow.reduce((a, b) => a + b, 0) - product.outflow.reduce((a, b) => a + b, 0);
  const avgVol = (product.volatility.reduce((a, b) => a + b) / product.volatility.length).toFixed(2);
  const rsiValue = latestRsi(product.yearlyPrices);
  const rsiNum = Number(rsiValue);
  const rsiClass =
    rsiNum > 70 ? "text-[color:var(--danger-red)]" : rsiNum < 30 ? "text-[color:var(--success-green)]" : "[color:inherit]";

  return (
    <div className="metrics-grid" id="metrics">
      <div className="metric-card">
        <div className="metric-label">Current Price</div>
        <div className="metric-value">
          {fmt.unitPrice(product.pricePerKg)}
          <span className="metric-unit">{`/${unitLabel}`}</span>
        </div>
      </div>
      <div className="metric-card">
        <div className="metric-label">Volatility</div>
        <div className="metric-value">
          {avgVol}
          <span className="metric-unit">%</span>
        </div>
      </div>
      <div className="metric-card">
        <div className="metric-label">RSI (14)</div>
        <div className={`metric-value ${rsiClass}`}>{rsiValue}</div>
      </div>
      <div className="metric-card">
        <div className="metric-label">Net Position</div>
        <div className={`metric-value ${netFlow >= 0 ? "text-[color:var(--success-green)]" : "text-[color:var(--danger-red)]"}`}>
          {(netFlow / 1000).toFixed(1)}
          <span className="metric-unit">K tonnes</span>
        </div>
      </div>
    </div>
  );
}
