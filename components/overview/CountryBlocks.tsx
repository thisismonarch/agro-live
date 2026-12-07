"use client";
/**
 * Overview country analysis:
 *  - CountryBlock (Free plan): 5 countries, the locked "Show" toggle and Load More
 *    (updateCountries 5105-5127, v58 loadMoreCountries 7812-7815, v59Toggle 7870-7886)
 *  - ShareBlock: market-share donut and legend (updateMarketShare 5134-5161)
 *  - ProCountryBlock (Overview Pro and up): full table, summary and global share
 *    (renderProCountry 4267-4313, v57ShareDetail 7666-7683, v59ProToggle 7888-7913)
 */
import type { ChartConfiguration } from "chart.js/auto";
import ChartCanvas from "@/components/charts/ChartCanvas";
import { setUi, showToast } from "@/lib/actions/core";
import { exportTableToCSV } from "@/lib/actions/csv";
import { addToWatchlist } from "@/lib/actions/watchlist";
import type { CountryData } from "@/lib/data/types";
import { getChartColors } from "@/lib/charts";
import { hasTier, useDashboardProduct, useFmt, useFormValue, useHasTier } from "@/lib/hooks";
import { getState, useApp } from "@/lib/store";

const COUNTRY_COUNT = 5;

export const statusBadge = (status: string) =>
  status === "Surplus" ? "badge-surplus" : status === "Deficit" ? "badge-deficit" : "badge-moderate";

const changeClass = (n: number) => (n >= 0 ? "text-[color:var(--success-green)]" : "text-[color:var(--danger-red)]");
const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}%`;

export function openCountryModal(country: string, data: CountryData) {
  setUi({ countryModal: { country, data } });
}

/** v58: Free plans are sent to the upgrade banner; Pro plans to the full table. */
function loadMoreCountries() {
  if (!hasTier(getState().plan, "pro")) {
    showToast("Subscribe to Pro to see the full country analysis.", "info");
    document.getElementById("intelUpgradeBanner")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  document.getElementById("proCountryBlock")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function CountryBlock() {
  const pro = useHasTier("pro");
  const { key, product } = useDashboardProduct();
  const fmt = useFmt();
  if (pro) return null;
  const rows = Object.entries(product.countries).slice(0, COUNTRY_COUNT);

  const onToggle = (n: string) => {
    // Only 5 is available on the free plan (the Pro table replaces this block).
    if (n !== "5") showToast("Upgrade to Overview (Pro), Traders or Enterprise to see more countries.", "info");
  };

  return (
    <div id="countryBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">🌍 Country Market Analysis</div>
        <div className="content-box">
          <button className="btn-small mb-[1rem]" onClick={() => exportTableToCSV("country")}>
            📥 Export CSV
          </button>
          <div className="table-wrapper">
            <div className="v56-limit v59-toggle">
              <span>Show</span>
              {["5", "10", "15", "All"].map((n) => (
                <button key={n} type="button" data-n={n} className={n === "5" ? "on" : undefined} onClick={() => onToggle(n)}>
                  {`${n}${n === "5" ? "" : " 🔒"}`}
                </button>
              ))}
              <span className="v56-count">Showing 5 countries</span>
            </div>
            <div className="tbl-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Country</th>
                    <th>Current Price</th>
                    <th>Volume</th>
                    <th>Status</th>
                    <th>Change</th>
                    <th>YoY</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="countryTable">
                  {rows.map(([country, d]) => (
                    <tr key={country} onClick={() => openCountryModal(country, d)}>
                      <td className="font-[500] cursor-pointer">{country}</td>
                      <td>{fmt.unitPrice(d.price)}</td>
                      <td>{`${d.volume}K tonnes`}</td>
                      <td>
                        <span className={`badge ${statusBadge(d.status)}`}>{d.status}</span>
                      </td>
                      <td className={changeClass(d.change)}>{signed(d.change)}</td>
                      <td className={changeClass(d.yoy)}>{signed(d.yoy)}</td>
                      <td>
                        <button
                          className="btn-small"
                          onClick={(e) => {
                            addToWatchlist(country, key);
                            e.stopPropagation();
                          }}
                        >
                          ⭐
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <button className="load-more-btn" id="loadMoreBtn" onClick={loadMoreCountries}>
            Load More
          </button>
        </div>
      </div>
    </div>
  );
}

export function ShareBlock() {
  const { product, rebuild } = useDashboardProduct();
  // Fixed G9: the original redrew the donut and legend only at the next dashboard rebuild after a theme switch.
  const dark = useApp((s) => s.darkMode);
  const c = getChartColors(dark);
  const colors = [c.gold, c.teal, c.green, c.red, c.purple];
  const entries = Object.entries(product.marketShare);

  const config = (): ChartConfiguration => ({
    type: "doughnut",
    data: {
      labels: entries.map((e) => e[0]),
      datasets: [{ data: entries.map((e) => e[1]), backgroundColor: colors, borderColor: dark ? "#0b110d" : "#FFFFFF", borderWidth: 2 }],
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } },
  });

  return (
    <div id="shareBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">🌍 Global Market Share</div>
        <div className="content-box">
          <div className="market-share-grid grid grid-cols-[1fr_1fr] gap-[2rem] items-center">
            <div className="chart-container h-[280px]">
              <ChartCanvas id="marketShareChart" config={config} rebuildKey={`${rebuild}|${dark}`} />
            </div>
            <div id="marketLegend" className="text-[14px]">
              {entries.map(([country, share], i) => (
                <div key={country} className="my-[0.6rem] mx-0 flex items-center">
                  <span
                    className="inline-block w-[12px] h-[12px] rounded-[2px] mr-[0.6rem]"
                    style={{ background: colors[i % colors.length] }}
                  ></span>
                  <strong className="min-w-[90px] inline-block text-[color:var(--text-primary)]">{country}</strong>{" "}
                  <span className="text-[color:var(--text-primary)]">{`${share}%`}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function pcSignal(d: CountryData) {
  if (d.status === "Deficit" && d.change > 0) return { t: "Tight: price rising", cls: "text-[#E74C3C] font-[600]" };
  if (d.status === "Surplus" && d.change < 0) return { t: "Soft: buying opportunity", cls: "text-[#1F8A4C] font-[600]" };
  if (d.status === "Surplus") return { t: "Stable supply", cls: "text-[#5F6B63] font-[600]" };
  return { t: "Watch: deficit easing", cls: "text-[#A5733E] font-[600]" };
}

export function ProCountryBlock() {
  const pro = useHasTier("pro");
  const { product: p } = useDashboardProduct();
  const fmt = useFmt();
  const [limitRaw, setLimit] = useFormValue("pcLimit", "5");
  if (!pro) return null;
  const limit = limitRaw === "All" ? 9999 : Number(limitRaw);

  const rows = Object.entries(p.countries || {}).sort((a, b) => a[1].price - b[1].price);
  if (!rows.length) {
    return (
      <div id="proCountryBlock" className="sub-tab">
        <p className="muted">No country data for this commodity.</p>
      </div>
    );
  }
  const total = rows.reduce((s, [, d]) => s + d.volume, 0);
  const low = rows[0];
  const high = rows[rows.length - 1];
  const deficits = rows.filter(([, d]) => d.status === "Deficit").length;
  const spread = (((high[1].price - low[1].price) / low[1].price) * 100).toFixed(1);
  const byVolume = Object.entries(p.countries || {}).sort((a, b) => b[1].volume - a[1].volume);

  return (
    <div id="proCountryBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">{`🌍 Country Market Analysis · ${p.name}`}</div>
        <div className="content-box">
          <div className="pc-summary">
            <div>
              <span>Lowest price</span>
              <b>{`${low[0]} · ${fmt.unitPrice(low[1].price)}`}</b>
            </div>
            <div>
              <span>Highest price</span>
              <b>{`${high[0]} · ${fmt.unitPrice(high[1].price)}`}</b>
            </div>
            <div>
              <span>Spread</span>
              <b>{`${spread}%`}</b>
            </div>
            <div>
              <span>Supply tracked</span>
              <b>{`${total}k t`}</b>
            </div>
            <div>
              <span>Deficit origins</span>
              <b>{`${deficits} of ${rows.length}`}</b>
            </div>
          </div>
          <div className="table-wrapper">
            <div className="v56-limit v59-pc">
              <span>Show</span>
              {["5", "10", "15", "All"].map((n) => (
                <button key={n} type="button" data-n={n} className={(n === "All" ? 9999 : Number(n)) === limit ? "on" : undefined} onClick={() => setLimit(n)}>
                  {n}
                </button>
              ))}
              <span className="v56-count">{`Showing ${Math.min(limit, rows.length)} of ${rows.length} countries`}</span>
            </div>
            <div className="tbl-scroll">
              <table className="data-table pc-table">
                <thead>
                  <tr>
                    <th>Country</th>
                    <th>Price</th>
                    <th>vs lowest</th>
                    <th>Volume</th>
                    <th>Share of supply</th>
                    <th>Status</th>
                    <th>Change</th>
                    <th>YoY</th>
                    <th>Signal</th>
                    <th>Best listed route</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, limit).map(([c, d]) => {
                    const vs = ((d.price - low[1].price) / low[1].price) * 100;
                    const sig = pcSignal(d);
                    const route = (p.routes || []).find((r) => r.from === c);
                    const isLow = c === low[0];
                    return (
                      <tr key={c} className={isLow ? "pc-low" : undefined}>
                        <td>
                          <b>{c}</b>
                          {isLow && (
                            <>
                              {" "}
                              <span className="pc-tag">lowest</span>
                            </>
                          )}
                        </td>
                        <td>{fmt.unitPrice(d.price)}</td>
                        <td>{vs === 0 ? "—" : "+" + vs.toFixed(1) + "%"}</td>
                        <td>{`${d.volume}k t`}</td>
                        <td>{`${((d.volume / total) * 100).toFixed(1)}%`}</td>
                        <td>
                          <span className={`badge ${statusBadge(d.status)}`}>{d.status}</span>
                        </td>
                        <td className={d.change >= 0 ? "text-[#1F8A4C]" : "text-[#E74C3C]"}>{signed(d.change)}</td>
                        <td>{signed(d.yoy)}</td>
                        <td className={sig.cls}>{sig.t}</td>
                        <td>{route ? `${route.to} · $${route.freight}/t · ${route.transit}` : <span className="muted">No listed route</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <p className="pc-note">
            Signals are rule-based on the demo country data: Tight when a deficit is rising, Soft when a surplus is falling, otherwise
            Stable or Watch. They are not trading advice. Prices follow the unit toggle above.
          </p>
        </div>
        <div className="v57-share">
          <div className="section-title mt-[16px]">{`Global market share · ${p.name}`}</div>
          <p className="v57-sub">Share of tracked supply by origin, largest first. Shares are calculated from the volumes in the demo data.</p>
          <div className="table-wrapper">
            <div className="tbl-scroll">
              <table className="data-table pc-table">
                <thead>
                  <tr>
                    <th>Origin</th>
                    <th>Volume</th>
                    <th>Share of supply</th>
                    <th>Status</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {byVolume.map(([c, d]) => (
                    <tr key={c}>
                      <td>
                        <b>{c}</b>
                      </td>
                      <td>{`${d.volume}k t`}</td>
                      <td>{`${((d.volume / total) * 100).toFixed(1)}%`}</td>
                      <td>{d.status}</td>
                      <td>{fmt.unitPrice(d.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
