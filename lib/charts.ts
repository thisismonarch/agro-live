/**
 * Chart colours and shared options, as in the original (getChartColors 4469-4498, updateCharts 4916-4960).
 * The technical charts use their own light palette; the market-share donut uses getChartColors().
 */

export interface ChartColors {
  line1: string;
  line2: string;
  bar1: string;
  bar2: string;
  barAlt: string;
  gold: string;
  teal: string;
  green: string;
  red: string;
  purple: string;
}

const DARK: ChartColors = {
  line1: "#FFFFFF",
  line2: "#FFFFFF",
  bar1: "#00FF00",
  bar2: "#FF4444",
  barAlt: "#78a96b",
  gold: "#d4a474",
  teal: "#78a96b",
  green: "#00FF00",
  red: "#FF4444",
  purple: "#BB86FC",
};

const LIGHT: ChartColors = {
  line1: "#a5733e",
  line2: "#236b42",
  bar1: "#1f8a4c",
  bar2: "#E74C3C",
  barAlt: "#236b42",
  gold: "#a5733e",
  teal: "#236b42",
  green: "#1f8a4c",
  red: "#E74C3C",
  purple: "#9b59b6",
};

/** Light palette used by the technical charts and the equity curve. */
const TECH_LIGHT: ChartColors = {
  line1: "#F39C12",
  line2: "#1A5F7A",
  bar1: "#27ae60",
  bar2: "#E74C3C",
  barAlt: "#1A5F7A",
  gold: "#F39C12",
  teal: "#1A5F7A",
  green: "#27ae60",
  red: "#E74C3C",
  purple: "#9b59b6",
};


export const getChartColors = (dark: boolean) => (dark ? DARK : LIGHT);
export const techChartColors = (dark: boolean) => (dark ? DARK : TECH_LIGHT);

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Shared options (the light-mode 'var(--…)' colour strings are kept exactly as the original passed them). */
export function baseChartOptions(dark: boolean) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    color: dark ? "#FFFFFF" : undefined,
    plugins: {
      legend: { labels: { color: dark ? "#FFFFFF" : "var(--text-primary)" } },
      tooltip: {
        titleColor: dark ? "#FFFFFF" : undefined,
        bodyColor: dark ? "#FFFFFF" : undefined,
      },
    },
    scales: {
      y: { ticks: { color: dark ? "#FFFFFF" : "var(--text-secondary)" }, grid: { color: dark ? "rgba(255,255,255,0.22)" : "var(--border-color)" } },
      x: { ticks: { color: dark ? "#FFFFFF" : "var(--text-secondary)" }, grid: { color: dark ? "rgba(255,255,255,0.22)" : "var(--border-color)" } },
    },
  };
}
