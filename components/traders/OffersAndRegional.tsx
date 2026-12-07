"use client";
/**
 * "Offers & buyer enquiries" panel (legacy #p2pOffersPanel 2925-2929, renderP2POffers 3778-3783) and
 * "Regional Price Comparison" (#p2pRegionalSection 2930-2940, renderP2PRegionalComparison 3832-3844).
 */
import { useMemo } from "react";
import { acceptOffer, counterOffer, declineOffer } from "@/lib/actions/p2p";
import { CURRENCY_SYMBOLS, EXCHANGE_RATES } from "@/lib/format";
import { p2pDisplayPrice, p2pDisplayQty, p2pMoney, type P2PUnit } from "@/lib/p2p/data";
import { getState, useApp } from "@/lib/store";

export function OffersPanel({ unit }: { unit: P2PUnit }) {
  const offers = useApp((s) => s.p2p.offers);
  const listings = useApp((s) => s.p2p.listings);
  const unitLabel = unit === "kg" ? "kg" : "tonnes";
  return (
    <div className="p2p-panel mt-[1.2rem]" id="p2pOffersPanel">
      <div className="section-title">Offers & buyer enquiries</div>
      <p className="p2p-muted text-[.82rem] mt-[-.3rem]">
        Offers and counteroffers are simulated. No wallet funds are reserved when an enquiry is submitted.
      </p>
      <div id="p2pOffersList" className="p2p-table-wrap">
        {!offers.length ? (
          <p className="p2p-muted">No offers or enquiries yet.</p>
        ) : (
          <div className="tbl-scroll">
            <table className="p2p-table">
              <thead>
                <tr>
                  <th>Buyer</th>
                  <th>Listing</th>
                  <th>{`Quantity (${unitLabel})`}</th>
                  <th>{`Offer (USD/${unit})`}</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((o) => {
                  const l = listings.find((x) => x.id === o.listingId);
                  const qtyTonnes = o.unit === "kg" ? o.quantity / 1000 : o.quantity;
                  const pricePerTonne = o.unit === "kg" ? o.price * 1000 : o.price;
                  const open = o.status === "Offer sent" || o.status === "Awaiting seller response";
                  return (
                    <tr key={o.id}>
                      <td>
                        {o.buyer}
                        <br />
                        <small>{o.country}</small>
                      </td>
                      <td>{l?.commodity || "Commodity"}</td>
                      <td>{`${Number(p2pDisplayQty(qtyTonnes, unit)).toLocaleString()} ${unitLabel}`}</td>
                      <td>{p2pMoney(p2pDisplayPrice(pricePerTonne, unit))}</td>
                      <td>{o.status}</td>
                      <td className="p2p-offer-cell">
                        <div className="p2p-offer-actions">
                          {open ? (
                            <>
                              <button className="p2p-action" onClick={() => acceptOffer(o.id)}>
                                Accept
                              </button>{" "}
                              <button className="p2p-secondary" onClick={() => counterOffer(o.id)}>
                                Counter
                              </button>{" "}
                              <button className="p2p-secondary" onClick={() => declineOffer(o.id)}>
                                Decline
                              </button>
                            </>
                          ) : o.status === "Counteroffer sent" ? (
                            <button className="p2p-action" onClick={() => acceptOffer(o.id)}>
                              Accept counter
                            </button>
                          ) : (
                            "—"
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

const th = "p-[.8rem] text-left font-[600]";

/** Redrawn on product or unit change and on the 10 s refresh (a currency change shows on the next refresh). */
function RegionalTable({ unit }: { unit: P2PUnit }) {
  const key = useApp((s) => s.currentProduct);
  const heavy = useApp((s) => s.heavyTick);
  const view = useMemo(() => {
    const s = getState();
    const product = s.products[key];
    const sorted = Object.entries(product?.countries || {}).sort((a, b) => (b[1].price || 0) - (a[1].price || 0));
    return { product, sorted, sym: CURRENCY_SYMBOLS[s.currency] || "$", rate: EXCHANGE_RATES[s.currency] || 1 };
  }, [key, heavy, unit]);
  const { product, sorted, sym, rate } = view;
  if (!sorted.length)
    return (
      <p className="text-[color:var(--text-secondary)] text-center">{`No regional price data available for ${product?.name || "this commodity"}`}</p>
    );
  const highest = sorted[0];
  const lowest = sorted[sorted.length - 1];
  const spread = lowest[1].price ? (((highest[1].price - lowest[1].price) / lowest[1].price) * 100).toFixed(1) : "0.0";
  const unitScale = unit === "kg" ? 1 : 1000;
  const benchmark = product.pricePerKg * unitScale * rate;
  return (
    <>
      <div className="w-full overflow-x-auto block">
        <div className="font-[700] [margin:.2rem_0_.8rem]">{`${product.name} · Indicative benchmark: ${sym}${benchmark.toFixed(2)} / ${unit}`}</div>
        <div className="tbl-scroll">
          <table className="w-full [border-collapse:collapse] text-[.9rem]">
            <thead>
              <tr className="[background:var(--bg-secondary)] [border-bottom:2px_solid_#dcdfd6]">
                <th className={th}>Country</th>
                <th className={th}>Price</th>
                <th className={th}>{`Volume (${unit === "kg" ? "kg" : "tonnes"})`}</th>
                <th className={th}>Status</th>
                <th className="p-[.8rem] text-right font-[600]">vs Lowest</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(([country, data], i) => {
                const price = (data.price || 0) * unitScale;
                const vol = Number(p2pDisplayQty(Number(data.volume || 0), unit)).toLocaleString();
                const diff = lowest[1].price ? ((data.price - lowest[1].price) / lowest[1].price) * 100 : 0;
                const badge = i === sorted.length - 1 ? "🟢 Best Buy" : i === 0 ? "🔴 Premium" : "Market";
                const cls = badge.includes("Best") ? "best" : badge.includes("Premium") ? "premium" : "market";
                return (
                  <tr key={country} className="[border-bottom:1px_solid_#dcdfd6]">
                    <td className="p-[.8rem] font-[600]">{country}</td>
                    <td className="p-[.8rem]">{`${sym}${(price * rate).toFixed(2)} / ${unit}`}</td>
                    <td className="p-[.8rem]">{vol}</td>
                    <td className="p-[.8rem]">
                      <span className={`ag-status ag-status-${cls}`}>{badge}</span>
                    </td>
                    <td className="p-[.8rem] text-right text-[color:var(--text-secondary)]">
                      {diff > 0 ? <span className="text-[#e74c3c]">{`+${diff.toFixed(1)}%`}</span> : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-[1rem] p-[.8rem] [background:rgba(35,107,66,.08)] rounded-[6px] text-[.85rem]">
        <strong>💡 Arbitrage Alert:</strong>
        {" Price spread is "}
        <strong>{`${spread}%`}</strong>
        {` from highest to lowest. Premium: ${highest[0]} (${sym}${(highest[1].price * unitScale * rate).toFixed(2)}/${unit}). Best buy: ${lowest[0]} (${sym}${(lowest[1].price * unitScale * rate).toFixed(2)}/${unit}).`}
      </div>
    </>
  );
}

export function RegionalSection({ unit }: { unit: P2PUnit }) {
  return (
    <div className="section mt-[1rem]" id="p2pRegionalSection">
      <div className="section-title">🌍 Regional Price Comparison</div>
      <div className="content-box">
        <div id="tradersRegionalComparison" className="block">
          <RegionalTable unit={unit} />
        </div>
        <small className="p2p-muted">Indicative benchmark · refreshed with the shared simulated commodity feed.</small>
      </div>
    </div>
  );
}
