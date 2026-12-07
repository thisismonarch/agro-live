"use client";
/**
 * "My Watchlist" with the watched/alerts counters (legacy #watchlistTab 2451-2486, updateWatchlist 5700-5721,
 * add panel 5671-5690). Like the original, the list's prices refresh when it changes or the
 * currency/unit changes; the alert counter follows the dashboard.
 */
import { useMemo } from "react";
import { dashboardAlerts } from "@/components/overview/DashboardTop";
import { setForms, showToast } from "@/lib/actions/core";
import { addToWatchlist, removeFromWatchlist } from "@/lib/actions/watchlist";
import { PRODUCT_KEYS, type ProductKey } from "@/lib/data/types";
import { formatUnitPrice } from "@/lib/format";
import { useDashboardProduct, useFormValue } from "@/lib/hooks";
import { getState, useApp } from "@/lib/store";
import { PRODUCT_OPTIONS } from "@/components/shell/ControlsBar";

function WatchlistItems() {
  const watchlist = useApp((s) => s.watchlist);
  const currency = useApp((s) => s.currency);
  const unit = useApp((s) => s.currentUnit);
  const rows = useMemo(() => {
    const s = getState();
    return watchlist.map((item) => {
      const currentPrice = s.products[item.product].pricePerKg;
      const change = (((currentPrice - item.priceAdded) / item.priceAdded) * 100).toFixed(2);
      return { item, name: s.products[item.product].name, price: formatUnitPrice(currentPrice, currency, unit), change };
    });
  }, [watchlist, currency, unit]);

  return (
    <div className="content-box" id="watchlistItems">
      {rows.length === 0 ? (
        <p className="text-[color:var(--text-secondary)] italic">No items in watchlist</p>
      ) : (
        rows.map(({ item, name, price, change }) => {
          const color = Number(change) >= 0 ? "text-[color:var(--success-green)]" : "text-[color:var(--danger-red)]";
          return (
            <div key={`${item.country}|${item.product}`} className="watchlist-item">
              <div>
                <strong>{item.country}</strong>
                {` - ${name}`}
                <div className="text-[12px] text-[color:var(--text-secondary)] mt-[0.25rem]">{`Added: ${item.dateAdded.toLocaleDateString()}`}</div>
              </div>
              <div className="text-right">
                <div className={`${color} font-[600]`}>{price}</div>
                <div className={`text-[12px] ${color}`}>{`${Number(change) >= 0 ? "+" : ""}${change}%`}</div>
                <button className="btn-small mt-[0.5rem]" onClick={() => removeFromWatchlist(item.country, item.product)}>
                  Remove
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

export default function Watchlist() {
  const count = useApp((s) => s.watchlist.length);
  const { product } = useDashboardProduct();
  const products = useApp((s) => s.products);
  const [open, setOpen] = useFormValue("wlOpen", "");
  const [wlProduct] = useFormValue("wlProduct", "maize");
  const [wlCountry, setCountry] = useFormValue("wlCountry", "");
  const countries = Object.keys(products[wlProduct as ProductKey]?.countries || {});
  const country = countries.includes(wlCountry) ? wlCountry : (countries[0] ?? "");

  const toggle = (force?: boolean) => {
    const next = typeof force === "boolean" ? force : !open;
    if (next) setForms({ wlOpen: "1", wlProduct: getState().currentProduct, wlCountry: "" });
    else setOpen("");
  };

  return (
    <div id="watchlistTab" className="sub-tab">
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Watched Items</div>
          <div className="metric-value" id="watchlistCount">
            {count}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Active Alerts</div>
          <div className="metric-value" id="alertCount">
            {dashboardAlerts(product).length}
          </div>
        </div>
      </div>

      <div className="section">
        <div className="section-title">
          ⭐ My Watchlist
          <button className="wl-add-btn" id="wlAddBtn" title="Add to watchlist" aria-label="Add to watchlist" onClick={() => toggle()}>
            +
          </button>
        </div>
        <div className={`wl-add-panel${open ? " open" : ""}`} id="wlAddPanel">
          <select id="wlProduct" value={wlProduct} onChange={(e) => setForms({ wlProduct: e.target.value, wlCountry: "" })}>
            {PRODUCT_KEYS.map((k) => (
              <option key={k} value={k}>
                {PRODUCT_OPTIONS[k]}
              </option>
            ))}
          </select>
          <select id="wlCountry" value={country} onChange={(e) => setCountry(e.target.value)}>
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            className="btn-small"
            onClick={() => {
              if (!country) {
                showToast("Select a country first", "info");
                return;
              }
              addToWatchlist(country, wlProduct as ProductKey);
            }}
          >
            Add
          </button>
          <button
            className="btn-small [background:var(--bg-primary)] text-[color:var(--text-primary)] [border:1px_solid_var(--border-color)]"
            onClick={() => toggle(false)}
          >
            Cancel
          </button>
        </div>
        <WatchlistItems />
      </div>
    </div>
  );
}
