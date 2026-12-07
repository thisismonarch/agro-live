"use client";
/**
 * Selling view of the marketplace (legacy #p2pSellerWorkspace 2864-2908; renderP2PSellerWorkspace
 * 3526-3536; p2pRenderVerification 3498-3505). Shown only in Selling mode, but kept mounted like the
 * original so typed form values stay.
 */
import { Fragment, useState, type FormEvent } from "react";
import {
  acceptSellerOffer,
  declineSellerOffer,
  openCreateListing,
  p2pUnit,
  removeOwnListing,
  submitListing,
  submitVerification,
  toggleOwnListing,
} from "@/lib/actions/p2p";
import { useKeptForm } from "@/lib/hooks";
import { OWN, p2pDisplayPrice, p2pDisplayQty, p2pMoney, verificationLabel, type Verification } from "@/lib/p2p/data";
import { useApp } from "@/lib/store";

const COMMODITIES = ["Maize", "Rice", "Cocoa", "Cassava", "Soybeans", "Palm Oil"];
const COUNTRIES = ["Nigeria", "Ghana", "Kenya"];
const NOTE = "Agrofix reviews identity, location and stock. Status updates here once Agrofix has checked.";

const badge = (v: Verification, k: "identity" | "location" | "stock") => {
  const l = verificationLabel(v, k);
  return l === "Verified · demo" ? "✓ " + l : l;
};

function VerificationPanel() {
  const v = useApp((s) => s.p2p.verification);
  // The saved profile fills the form once, when it is first shown (form.dataset.loaded).
  const [profile] = useState(() => v.profile || {});
  const ref = useKeptForm("p2pVerificationForm");
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitVerification(e.currentTarget);
  };
  const overall =
    v.stock === "Verified · demo"
      ? "Physical stock inspected · demo"
      : v.location === "Verified · demo"
        ? "Location reviewed · demo"
        : v.submittedAt
          ? "Submitted for review · demo"
          : "Not submitted";
  const history = v.history || [];
  return (
    <section className="p2p-panel [margin:1rem_0]" id="p2pSellerVerification">
      <div className="p2p-seller-actions">
        <div>
          <div className="section-title m-0">Seller verification & stock assurance</div>
          <p className="p2p-muted text-[.8rem] [margin:.25rem_0_0]">
            Build buyer confidence with identity, operating-location and stock evidence. Demo records only.
          </p>
        </div>
        <span id="p2pVerificationOverall" className="p2p-order-pill">
          {overall}
        </span>
      </div>
      <div className="p2p-order-meta" id="p2pVerificationLevels">
        {(
          [
            ["identity", "Identity / business"],
            ["location", "Operating location"],
            ["stock", "Physical stock inspection"],
          ] as const
        ).map(([k, l]) => (
          <div key={k}>
            <small>{l}</small>
            <strong>{badge(v, k)}</strong>
          </div>
        ))}
      </div>
      <form id="p2pVerificationForm" className="p2p-form" onSubmit={onSubmit} ref={ref}>
        <label>
          Seller / registered business name
          <input name="businessName" placeholder="Registered or trading name" required defaultValue={profile.businessName} />
        </label>
        <label>
          Seller type
          <select name="sellerType" defaultValue={profile.sellerType}>
            <option>Individual farmer</option>
            <option>Farm business</option>
            <option>Commodity aggregator</option>
            <option>Warehouse operator</option>
            <option>Trader / distributor</option>
          </select>
        </label>
        <label>
          Operating country
          <select name="country" defaultValue={profile.country}>
            {COUNTRIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Operating state / region
          <input name="region" placeholder="e.g. Kaduna State" required defaultValue={profile.region} />
        </label>
        <label>
          Farm / warehouse / aggregation location
          <input name="stockLocation" placeholder="Town, LGA and identifiable location" required defaultValue={profile.stockLocation} />
        </label>
        <label>
          Location type
          <select name="locationType" defaultValue={profile.locationType}>
            <option>Farm</option>
            <option>Warehouse</option>
            <option>Aggregation centre</option>
            <option>Other storage facility</option>
          </select>
        </label>
        <label>
          Identity / business reference
          <input name="identityRef" placeholder="Demo reference only — do not enter sensitive ID numbers" defaultValue={profile.identityRef} />
        </label>
        <label>
          Stock evidence reference
          <input name="stockEvidence" placeholder="e.g. warehouse receipt / stock record reference" defaultValue={profile.stockEvidence} />
        </label>
        <label>
          Evidence note
          <input name="evidenceNote" placeholder="Describe photos, video or documents supplied" defaultValue={profile.evidenceNote} />
        </label>
        <label>
          Attach evidence files
          <input name="evidenceFiles" type="file" accept="image/*,application/pdf,video/*" multiple />
        </label>
        <div className="flex items-end">
          <button className="p2p-action" type="submit">
            Save & submit for demo review
          </button>
        </div>
      </form>
      {/* Fixed G2: the original showed this note three times. */}
      <div className="p2p-order-actions">
        <span className="v57-note">{NOTE}</span>
      </div>
      <div id="p2pVerificationHistory" className="p2p-muted text-[.76rem] mt-[.65rem]">
        {history.length
          ? history.map((x, i) => (
              <Fragment key={i}>
                {i > 0 && <br />}
                {`${x.label} · ${new Date(x.at).toLocaleString()}`}
              </Fragment>
            ))
          : "No verification activity recorded."}
      </div>
      <div className="p2p-order-note">
        Physical inspection means an Agrofix team member or approved independent inspector checks commodity type, grade, quantity and storage
        conditions at the stated location. A past inspection is not a guarantee that stock remains available today.
      </div>
    </section>
  );
}

function ListingForm() {
  const open = useApp((s) => s.p2p.listingFormOpen);
  const kg = useApp((s) => p2pUnit(s) === "kg");
  const ref = useKeptForm("p2pListingForm");
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitListing(e.currentTarget);
  };
  const text = (name: string, label: string, placeholder: string) => (
    <label>
      {label}
      <input name={name} placeholder={placeholder} required />
    </label>
  );
  return (
    <div id="p2pListingFormPanel" className="p2p-panel [margin:1rem_0]" style={{ display: open ? "block" : "none" }}>
      <div className="section-title">
        {"Create a commodity listing "}
        <span className="p2p-muted text-[.75rem] font-[400]">Demo listing</span>
      </div>
      <form className="p2p-form" id="p2pListingForm" onSubmit={onSubmit} ref={ref}>
        <label>
          Commodity
          <select name="commodity" required>
            {COMMODITIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Country
          <select name="country" required>
            {COUNTRIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {text("city", "City / market", "e.g. Kaduna")}
        <label>
          Quantity
          <input name="quantity" type="number" min="1" placeholder="e.g. 20" required />
        </label>
        <input type="hidden" name="unit" id="p2pFormUnit" value={kg ? "kg" : "tonnes"} />
        <label>
          {"Price per unit ("}
          <span id="p2pFormUnitLabel">{kg ? "USD/kg" : "USD/tonne"}</span>
          {")"}
          <input name="price" type="number" min="0.0001" step="0.0001" required />
        </label>
        <label>
          Pricing type
          <select name="pricing">
            <option>Fixed price</option>
            <option>Negotiable</option>
          </select>
        </label>
        <label>
          Minimum order
          <input name="minimum" type="number" min="1" placeholder="e.g. 5" required />
        </label>
        {text("grade", "Quality / grade", "e.g. Grade A, dried")}
        {text("etaDomestic", "Estimated domestic delivery", "e.g. 2–4 business days")}
        {text("etaNigeria", "Estimated delivery to Nigeria", "e.g. 3–5 business days")}
        {text("etaRegional", "Other regional delivery", "e.g. 5–9 business days")}
        {text("seller", "Seller name", "Your trading name")}
        <div className="flex items-end">
          <button className="p2p-action" type="submit">
            Publish demo listing
          </button>
        </div>
      </form>
    </div>
  );
}

function SellerListings() {
  const listings = useApp((s) => s.p2p.listings);
  const offers = useApp((s) => s.p2p.offers);
  const v = useApp((s) => s.p2p.verification);
  const unit = useApp((s) => p2pUnit(s));
  const mine = listings.filter((x) => x.owner === OWN);
  const myOffers = offers.filter((o) => mine.some((x) => x.id === o.listingId));
  return (
    <div id="p2pSellerListings">
      {mine.length ? (
        mine.map((x) => (
          <article className="p2p-order-card" key={x.id}>
            <div className="p2p-order-card-head">
              <div>
                <strong>{x.commodity}</strong>
                <div className="p2p-muted">{`${x.city}, ${x.country} · ${x.grade}`}</div>
                <div className="p2p-muted text-[.74rem]">
                  {`Stock location: ${x.stockLocation || v.profile?.stockLocation || "Not supplied"} · ${verificationLabel(v, "stock")}`}
                </div>
              </div>
              <span className="p2p-order-pill">{x.status || "Active"}</span>
            </div>
            <div className="p2p-order-meta">
              <div>
                <small>Available quantity</small>
                <strong>{`${Number(p2pDisplayQty(x.quantity, unit)).toLocaleString()} ${unit}`}</strong>
              </div>
              <div>
                <small>Asking price</small>
                <strong>{`${p2pMoney(p2pDisplayPrice(x.price, unit))} / ${unit}`}</strong>
              </div>
              <div>
                <small>Minimum order</small>
                <strong>{`${Number(p2pDisplayQty(x.minimum, unit)).toLocaleString()} ${unit}`}</strong>
              </div>
              <div>
                <small>Pricing</small>
                <strong>{x.pricing}</strong>
              </div>
            </div>
            <div className="p2p-order-actions">
              <button className="p2p-secondary" onClick={() => toggleOwnListing(x.id)}>
                {x.status === "Paused" ? "Reactivate" : "Pause listing"}
              </button>
              <button className="p2p-secondary" onClick={() => removeOwnListing(x.id)}>
                Remove listing
              </button>
            </div>
          </article>
        ))
      ) : (
        <div className="p2p-panel">
          <strong>Your store is ready for its first listing.</strong>
          <p className="p2p-muted">
            Add a commodity, set your available quantity and price, and buyers will be able to discover it in the marketplace.
          </p>
          <button className="p2p-action" onClick={openCreateListing}>
            ＋ List a commodity
          </button>
        </div>
      )}
      <div className="p2p-panel mt-[1rem]">
        <div className="section-title">Buyer offers & enquiries</div>
        {myOffers.length ? (
          myOffers.map((o) => {
            const listing = mine.find((x) => x.id === o.listingId);
            return (
              <div className="p2p-order-card" key={o.id}>
                <strong>{`${listing?.commodity || "Commodity"} · ${o.buyer || "Buyer"}`}</strong>
                <p className="p2p-muted">{`${Number(o.quantity).toLocaleString()} tonnes · ${p2pMoney(o.price)} / tonne · ${o.status}`}</p>
                <div className="p2p-order-actions">
                  <button className="p2p-action" onClick={() => acceptSellerOffer(o.id)}>
                    Accept offer
                  </button>
                  <button className="p2p-secondary" onClick={() => declineSellerOffer(o.id)}>
                    Decline
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <p className="p2p-muted">No buyer offers yet. Offers on your listings will appear here.</p>
        )}
      </div>
    </div>
  );
}

function SellerStats() {
  const listings = useApp((s) => s.p2p.listings);
  const offers = useApp((s) => s.p2p.offers);
  const orders = useApp((s) => s.p2p.orders);
  const mine = listings.filter((x) => x.owner === OWN);
  const received = orders.filter((o) => o.sellerOwner === OWN || mine.some((x) => x.id === o.listingId));
  const stats: [string, number][] = [
    ["Active listings", mine.filter((x) => x.status !== "Paused").length],
    ["Buyer enquiries", offers.filter((o) => mine.some((x) => x.id === o.listingId)).length],
    ["Orders received", received.length],
    ["Completed sales", received.filter((o) => String(o.status).startsWith("Completed")).length],
  ];
  return (
    <div className="p2p-order-summary" id="p2pSellerStats">
      {stats.map(([l, n]) => (
        <div key={l}>
          <small>{l}</small>
          <strong>{n}</strong>
        </div>
      ))}
    </div>
  );
}

export function SellerWorkspace({ show }: { show: boolean }) {
  return (
    <section id="p2pSellerWorkspace" className="p2p-seller-workspace" style={{ display: show ? "block" : "none" }}>
      <div className="p2p-seller-welcome">
        <div>
          <span className="p2p-muted text-[.75rem] uppercase tracking-[.06em]">Seller workspace</span>
          <h2 className="[margin:.25rem_0]">Your Store</h2>
          <p className="p2p-muted m-0">Manage your commodity listings, respond to buyers and fulfil incoming orders.</p>
        </div>
        <span className="tier-badge tier-trader">Trader plan</span>
      </div>
      <SellerStats />
      <VerificationPanel />
      <div className="p2p-seller-actions">
        <div>
          <strong>My commodity listings</strong>
          <p className="p2p-muted [margin:.2rem_0_0] text-[.8rem]">Your published commodities appear in the buyer marketplace.</p>
        </div>
        <button type="button" className="p2p-action" onClick={openCreateListing}>
          ＋ List a commodity
        </button>
      </div>
      <ListingForm />
      <SellerListings />
      <div className="p2p-order-note">
        <strong>Trader subscription:</strong>
        {
          " Publishing and managing commodity listings is a Traders paid feature. This standalone prototype previews the Traders subscriber experience; the live application must enforce the subscription on the server."
        }
      </div>
    </section>
  );
}
