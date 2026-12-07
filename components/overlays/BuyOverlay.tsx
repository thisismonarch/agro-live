"use client";
/** Marketplace "Place order" guided form (legacy #p2pBuyOverlay 8763, p2pBuyRender 3746-3765). */
import { Fragment } from "react";
import { buyCancel, buyConfirm, buyContinue, buyEdit, buyField, p2pUnit } from "@/lib/actions/p2p";
import { deliveryEta, listingLimits, p2pDisplayPrice, p2pMoney } from "@/lib/p2p/data";
import { useApp } from "@/lib/store";

const COUNTRIES = ["Nigeria", "Ghana", "Kenya"];

export function BuyOverlay() {
  const b = useApp((s) => s.ui.p2pBuy);
  const x = useApp((s) => (b ? s.p2p.listings.find((v) => v.id === b.id) : undefined));
  const unit = useApp((s) => p2pUnit(s));
  if (!b || !x) return null;
  const { f, price } = listingLimits(x, unit);
  const u = unit === "kg" ? "kg" : "tonnes";
  const E = b.errors;
  const err = (k: string) => <div className="bo-err">{E[k] || ""}</div>;
  const bad = (k: string) => (E[k] ? " bo-bad" : "");
  const n = Number(b.qty);
  return (
    <div className="dc-overlay open" id="p2pBuyOverlay">
      <div className="dc-panel max-w-[560px]" id="p2pBuyPanel">
        <Fragment key={b.rev}>
          <div className="dc-head">
            <div>
              <h2 className="text-[1.1rem]">{`Place order · ${x.commodity}`}</h2>
              <div className="dc-muted">{`Seller: ${x.seller} · ${p2pMoney(p2pDisplayPrice(price, unit))} / ${unit === "kg" ? "kg" : "tonne"} · Step ${b.step} of 2`}</div>
            </div>
          </div>
          {b.step === 1 ? (
            <>
              <div className="bo-field">
                <label htmlFor="pbQty">{`Quantity (${u})`}</label>
                <input id="pbQty" type="number" step="any" className={bad("qty")} defaultValue={b.qty} onChange={(e) => buyField("qty", e.target.value)} />
                {err("qty")}
                <label htmlFor="pbCountry">Delivery country</label>
                <select id="pbCountry" defaultValue={b.country} onChange={(e) => buyField("country", e.target.value)}>
                  {COUNTRIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                {err("country")}
                <label htmlFor="pbCity">Delivery city</label>
                <input id="pbCity" className={bad("city")} placeholder="e.g. Lagos" defaultValue={b.city} onChange={(e) => buyField("city", e.target.value)} />
                {err("city")}
                <label htmlFor="pbAddress">
                  {"Delivery address "}
                  <span className="text-[#a23b2a]">*</span>
                </label>
                <textarea
                  id="pbAddress"
                  rows={3}
                  className={bad("address")}
                  placeholder="Street / plot number, area, nearest landmark"
                  defaultValue={b.address}
                  onChange={(e) => buyField("address", e.target.value)}
                />
                {err("address")}
                <div className="dc-muted">Required. The seller delivers directly to this address, so it must be complete before you can continue.</div>
              </div>
              <div className="bo-actions">
                <button className="dc-btn" type="button" onClick={buyCancel}>
                  Cancel
                </button>
                <button className="dc-btn primary" type="button" onClick={buyContinue}>
                  Review order →
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="dc-grid">
                <div>
                  <small>Quantity</small>
                  <strong>{`${n.toLocaleString()} ${u}`}</strong>
                </div>
                <div>
                  <small>Order value</small>
                  <strong>{p2pMoney((n / f) * price)}</strong>
                </div>
                <div>
                  <small>Destination</small>
                  <strong>{`${b.city.trim()}, ${b.country}`}</strong>
                </div>
                <div>
                  <small>Estimated delivery</small>
                  <strong>{deliveryEta(x, b.country)}</strong>
                </div>
              </div>
              <div className="dc-ev">
                <strong>Delivery address</strong>
                <br />
                {b.address.trim()}
              </div>
              <div className="dc-muted">Sending this places an order request with the seller. No payment is taken at this step.</div>
              <div className="bo-actions">
                <button className="dc-btn" type="button" onClick={buyEdit}>
                  ← Edit details
                </button>
                <span className="flex gap-[.5rem]">
                  <button className="dc-btn" type="button" onClick={buyCancel}>
                    Cancel
                  </button>
                  <button className="dc-btn primary" type="button" onClick={buyConfirm}>
                    Place order
                  </button>
                </span>
              </div>
            </>
          )}
        </Fragment>
      </div>
    </div>
  );
}
