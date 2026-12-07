"use client";
/**
 * "Technical Analysis Charts" (legacy updateCharts 4916-5040, switchChart 4501-4510).
 * Every dashboard rebuild or theme switch recreates the charts. Fixed G8: the original then showed
 * the Historical panel again while the selected tab button stayed highlighted; the selected chart stays.
 */
import type { ChartConfiguration } from "chart.js/auto";
import ChartCanvas from "@/components/charts/ChartCanvas";
import { baseChartOptions, MONTHS, techChartColors } from "@/lib/charts";
import { useDashboardProduct } from "@/lib/hooks";
import { calculateSMA } from "@/lib/indicators";
import { setState, useApp, type ChartKind } from "@/lib/store";

const TABS: { kind: ChartKind; label: string; panel: string; canvas: string }[] = [
  { kind: "historical", label: "Historical Prices", panel: "historicalChart", canvas: "priceChart" },
  { kind: "volatility", label: "Volatility", panel: "volatilityChart", canvas: "volChart" },
  { kind: "flow", label: "Inflow/Outflow", panel: "flowChart", canvas: "flowChartCanvas" },
  { kind: "indicators", label: "RSI & SMA", panel: "indicatorsChart", canvas: "indicatorsChartCanvas" },
];

export default function TechnicalCharts() {
  const { product, rebuild } = useDashboardProduct();
  const dark = useApp((s) => s.darkMode);
  const current = useApp((s) => s.currentChart);

  const colors = techChartColors(dark);
  const options = () => baseChartOptions(dark);
  const prices = () => [...product.yearlyPrices];
  const key = `${rebuild}|${dark}`;

  const configs: Record<ChartKind, () => ChartConfiguration> = {
    historical: () =>
      ({
        type: "line",
        data: {
          labels: MONTHS,
          datasets: [
            {
              label: `${product.name} (USD/kg)`,
              data: prices(),
              borderColor: colors.line1,
              backgroundColor: dark ? "rgba(255,215,0,0.15)" : "rgba(243,156,18,0.1)",
              tension: 0.4,
              fill: true,
              borderWidth: 2.5,
            },
          ],
        },
        options: options(),
      }) as ChartConfiguration,
    volatility: () =>
      ({
        type: "bar",
        data: {
          labels: MONTHS,
          datasets: [{ label: "Volatility (%)", data: [...product.volatility], backgroundColor: colors.barAlt, borderColor: colors.barAlt, borderWidth: 1.5 }],
        },
        options: options(),
      }) as ChartConfiguration,
    flow: () =>
      ({
        type: "bar",
        data: {
          labels: ["M1", "M2", "M3", "M4", "M5", "M6"],
          datasets: [
            { label: "Inflow", data: [...product.inflow], backgroundColor: colors.bar1, borderColor: colors.bar1, borderWidth: 1.5 },
            { label: "Outflow", data: [...product.outflow], backgroundColor: colors.bar2, borderColor: colors.bar2, borderWidth: 1.5 },
          ],
        },
        options: options(),
      }) as ChartConfiguration,
    indicators: () => {
      const tick = dark ? "#FFFFFF" : "var(--text-secondary)";
      const grid = dark ? "rgba(255,255,255,0.22)" : "var(--border-color)";
      return {
        type: "line",
        data: {
          labels: MONTHS,
          datasets: [
            { label: "Price", data: prices(), borderColor: colors.line1, borderWidth: 2.5, yAxisID: "y" },
            { label: "SMA(20)", data: calculateSMA(product.yearlyPrices), borderColor: colors.line2, borderWidth: 1.5, borderDash: [5, 5], yAxisID: "y" },
          ],
        },
        options: {
          ...options(),
          scales: {
            y: { ticks: { color: tick }, grid: { color: grid }, title: { display: true, text: "Price (USD/kg)", color: dark ? "#FFFFFF" : undefined } },
            x: { ticks: { color: tick }, grid: { color: grid }, title: { color: dark ? "#FFFFFF" : undefined } },
          },
        },
      } as ChartConfiguration;
    },
  };

  return (
    <div className="section">
      <div className="section-title">📈 Technical Analysis Charts</div>
      <div className="content-box">
        <div className="chart-tabs">
          {TABS.map((t) => (
            <button
              key={t.kind}
              className={`chart-tab${current === t.kind ? " active" : ""}`}
              onClick={() => setState({ currentChart: t.kind })}
            >
              {t.label}
            </button>
          ))}
        </div>
        {TABS.map((t) => (
          <div key={t.kind} id={t.panel} className={`tab-content${current === t.kind ? " active" : ""}`}>
            <div className="chart-container">
              <ChartCanvas id={t.canvas} config={configs[t.kind]} rebuildKey={key} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
