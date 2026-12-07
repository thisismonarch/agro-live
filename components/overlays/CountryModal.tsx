"use client";
/** Country details modal (legacy markup 3029-3035, openCountryModal 5867-5914). */
import { setUi } from "@/lib/actions/core";
import { generateInvoice } from "@/lib/actions/invoices";
import { addToWatchlist } from "@/lib/actions/watchlist";
import { useFmt, useProduct } from "@/lib/hooks";
import { useApp } from "@/lib/store";

const LABEL = "text-[12px] text-[color:var(--text-secondary)] uppercase mb-[0.5rem]";
const close = () => setUi({ countryModal: null });

export default function CountryModal() {
  const modal = useApp((s) => s.ui.countryModal);
  const { key, product } = useProduct();
  const fmt = useFmt();
  if (!modal) return null;
  const { country, data } = modal;

  let insights = "Market showing stable conditions with predictable supply patterns.";
  if (data.change > 2) insights = "Market is experiencing rapid growth with increasing demand.";
  if (data.yoy < -2) insights = "Year-over-year decline indicates market contraction.";
  if (data.status === "Surplus") insights = "High supply indicates potential price pressure.";
  if (data.status === "Deficit") insights = "Supply shortage may support prices upward.";
  const badge = data.status === "Surplus" ? "surplus" : data.status === "Deficit" ? "deficit" : "moderate";
  const color = (n: number) => (n >= 0 ? "text-[color:var(--success-green)]" : "text-[color:var(--danger-red)]");

  return (
    <div id="countryModal" className="modal active">
      <div className="modal-content country-modal">
        <span className="modal-close" onClick={close}>
          ×
        </span>
        <h2 id="countryModalTitle">{`📍 ${country} - ${product.name} Market`}</h2>
        <div id="countryModalContent">
          <div className="country-info">
            <div className="info-card">
              <div className={LABEL}>Current Price</div>
              <div className="text-[24px] font-[700]">{fmt.unitPrice(data.price)}</div>
            </div>
            <div className="info-card">
              <div className={LABEL}>Market Status</div>
              <div className="text-[18px] font-[600]">
                <span className={`badge badge-${badge}`}>{data.status}</span>
              </div>
            </div>
            <div className="info-card">
              <div className={LABEL}>Trade Volume</div>
              <div className="text-[20px] font-[700]">{`${data.volume}K tonnes`}</div>
            </div>
            <div className="info-card">
              <div className={LABEL}>Recent Change</div>
              <div className={`text-[18px] font-[600] ${color(data.change)}`}>{`${data.change >= 0 ? "+" : ""}${data.change}%`}</div>
            </div>
            <div className="info-card">
              <div className={LABEL}>Year-over-Year</div>
              <div className={`text-[18px] font-[600] ${color(data.yoy)}`}>{`${data.yoy >= 0 ? "+" : ""}${data.yoy}%`}</div>
            </div>
          </div>

          <h3 className="mt-[1.5rem] mx-0 mb-[1rem]">Market Insights</h3>
          <p className="text-[13px] leading-[1.6] text-[color:var(--text-secondary)]">{insights}</p>

          <div className="flex gap-[1rem] mt-[1.5rem]">
            <button
              className="btn-small [flex:1]"
              onClick={() => {
                addToWatchlist(country, key);
                close();
              }}
            >
              ⭐ Add to Watchlist
            </button>
            <button
              className="btn-small [flex:1] [background:var(--info-blue)]"
              onClick={() => {
                generateInvoice(country, "Import");
                close();
              }}
            >
              📄 Generate Invoice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
