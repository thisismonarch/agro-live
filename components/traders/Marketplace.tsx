"use client";
/**
 * Commodity Marketplace on the Traders page (legacy #p2pMarketplaceBlock 2846-2946; listing cards
 * renderP2PListings 3709-3721; mode switch p2pSetMode 3512-3525; v56MoveDelivery 7502-7505 puts the
 * delivery note right under "Available commodities").
 */
import { buyNow, makeOffer, setP2PMode } from "@/lib/actions/p2p";
import { useFormValue } from "@/lib/hooks";
import { OWN, p2pDisplayPrice, p2pDisplayQty, p2pMoney, verificationLabel, type Listing, type P2PUnit } from "@/lib/p2p/data";
import { useApp } from "@/lib/store";
import { OffersPanel, RegionalSection } from "./OffersAndRegional";
import { OrderCentre, OrdersAlert, OrdersBadge } from "./OrderCentre";
import { SellerWorkspace } from "./SellerWorkspace";

const COMMODITIES = ["Maize", "Rice", "Cocoa", "Cassava", "Soybeans", "Palm Oil"];
const COUNTRIES = ["Nigeria", "Ghana", "Kenya"];

function ListingCard({ x, unit }: { x: Listing; unit: P2PUnit }) {
  const canonicalQty = x.unit === "kg" ? x.quantity / 1000 : x.quantity;
  const canonicalMin = x.unit === "kg" ? x.minimum / 1000 : x.minimum;
  const canonicalPrice = x.unit === "kg" ? x.price * 1000 : x.price;
  const unitLabel = unit === "kg" ? "kg" : "tonne";
  const response =
    x.responseMins == null ? "Building history" : x.responseMins < 60 ? `~${x.responseMins} min` : `~${(x.responseMins / 60).toFixed(1)} hrs`;
  const fulfilment = x.completedOrders >= 10 ? `${x.successRate}%` : "Not enough data";
  const eta = x.delivery || {};
  const domesticLabel = x.country === "Nigeria" ? "Within Nigeria" : `Within ${x.country}`;
  const own = x.owner === OWN;
  const verification = useApp((s) => s.p2p.verification);
  const v = own ? verification : {};
  return (
    <article className="p2p-listing">
      <div className="p2p-listing-top">
        <span className="p2p-chip">{`${x.flag} ${x.country} · ${x.city}`}</span>
        <span className="p2p-chip">{x.pricing}</span>
      </div>
      <h3>{x.commodity}</h3>
      <div className="p2p-muted text-[.82rem]">{x.grade}</div>
      <div className="p2p-price">
        {`${p2pMoney(p2pDisplayPrice(canonicalPrice, unit))} `}
        <small className="text-[.72rem] font-[500] text-[color:var(--text-secondary)]">{`/ ${unitLabel}`}</small>
      </div>
      <div className="p2p-listing-facts text-[.83rem] leading-[1.8]">
        <div>
          <b>Available:</b>
          {` ${Number(p2pDisplayQty(canonicalQty, unit)).toLocaleString()} ${unitLabel}`}
        </div>
        <div>
          <b>Minimum order:</b>
          {` ${Number(p2pDisplayQty(canonicalMin, unit)).toLocaleString()} ${unitLabel}`}
        </div>
        <div>
          <b>Seller:</b>
          {` ${x.seller} ${own ? "· Seller verification details below" : x.verified ? "✓ Identity verified" : "Identity not verified"} · ★ ${x.rating}`}
        </div>
      </div>
      {own && (
        <details className="p2p-order-history">
          <summary>Seller verification details</summary>
          <div>
            {`Identity / business: ${verificationLabel(v, "identity")}`}
            <br />
            {`Operating location: ${verificationLabel(v, "location")}`}
            <br />
            {`Physical stock inspection: ${verificationLabel(v, "stock")}`}
            <br />
            {`Stock location: ${x.stockLocation || v.profile?.stockLocation || "Not supplied"}`}
            <br />
            {`Inspection date: ${v.inspectionAt ? new Date(v.inspectionAt).toLocaleDateString() : "Not inspected"}`}
          </div>
        </details>
      )}
      <div className="p2p-seller-metrics">
        <div>
          <small>Avg. response</small>
          <strong>{response}</strong>
        </div>
        <div>
          <small>Fulfilment success</small>
          <strong>{fulfilment}</strong>
        </div>
        <div>
          <small>Orders completed</small>
          <strong>{x.completedOrders || "—"}</strong>
        </div>
      </div>
      {x.completedOrders >= 20 && (x.successRate ?? 0) >= 95 ? (
        <span className="p2p-reliability">✓ Strong fulfilment record</span>
      ) : x.completedOrders > 0 ? (
        <span className="p2p-muted text-[.7rem]">Developing track record</span>
      ) : (
        <span className="p2p-muted text-[.7rem]">New seller · no history yet</span>
      )}
      <div className="p2p-delivery-estimate">
        <b>🚚 Estimated direct delivery</b>
        <br />
        {`${domesticLabel}: `}
        <b>{eta.domestic || "Confirm with seller"}</b>
        <br />
        {"To Nigeria: "}
        <b>{eta.nigeria || "Confirm with seller"}</b>
        <br />
        {"Other regional markets: "}
        <b>{eta.regional || "Confirm with seller"}</b>
        <div className="p2p-muted text-[.68rem] mt-[.25rem]">Indicative estimates · final timing confirmed for the delivery address</div>
      </div>
      <div className="p2p-listing-foot mt-[.9rem]">
        <button className="p2p-action" onClick={() => buyNow(x.id)}>
          Buy at asking price
        </button>
        <button className="p2p-secondary" onClick={() => makeOffer(x.id)}>
          Make an offer
        </button>
      </div>
    </article>
  );
}

function ListingGrid({ unit }: { unit: P2PUnit }) {
  const listings = useApp((s) => s.p2p.listings);
  const [q] = useFormValue("p2pSearch", "");
  const [c] = useFormValue("p2pCommodityFilter", "all");
  const [country] = useFormValue("p2pCountryFilter", "all");
  const query = q.toLowerCase();
  const rows = listings.filter(
    (x) =>
      x.status !== "Paused" &&
      (c === "all" || x.commodity === c) &&
      (country === "all" || x.country === country) &&
      [x.commodity, x.seller, x.city, x.country, x.grade].join(" ").toLowerCase().includes(query),
  );
  return (
    <div id="p2pListingGrid" className="p2p-listing-grid">
      {rows.length ? rows.map((x) => <ListingCard key={x.id} x={x} unit={unit} />) : <p className="p2p-muted">No listings match these filters.</p>}
    </div>
  );
}

function Toolbar() {
  const [q, setQ] = useFormValue("p2pSearch", "");
  const [c, setC] = useFormValue("p2pCommodityFilter", "all");
  const [country, setCountry] = useFormValue("p2pCountryFilter", "all");
  return (
    <div className="p2p-toolbar" id="p2pToolbar">
      <input
        id="p2pSearch"
        type="search"
        placeholder="Search commodity, seller or location"
        aria-label="Search marketplace listings"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <select id="p2pCommodityFilter" value={c} onChange={(e) => setC(e.target.value)}>
        <option value="all">All commodities</option>
        {COMMODITIES.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <select id="p2pCountryFilter" value={country} onChange={(e) => setCountry(e.target.value)}>
        <option value="all">All countries</option>
        {COUNTRIES.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </div>
  );
}


export default function Marketplace() {
  const mode = useApp((s) => s.p2p.mode);
  const unit: P2PUnit = useApp((s) => (s.currentUnit === "tonne" ? "tonne" : "kg"));
  const listings = useApp((s) => s.p2p.listings);
  const offers = useApp((s) => s.p2p.offers);
  const market = useApp((s) => s.products[s.currentProduct].name);
  const buy = mode === "buy";

  return (
    <section id="p2pMarketplaceBlock">
      <div className="p2p-global-unit-control" aria-label="Marketplace measurement unit">
        <span>Measurement unit</span>
        <strong id="p2pGlobalUnitLabel">{unit === "kg" ? "Kilograms (kg)" : "Tonnes (t)"}</strong>
        <small>Controlled by the main price unit toggle above</small>
      </div>
      <div className="header [margin:0_0_.5rem]">
        <h1 className="text-[1.65rem]">Commodity Marketplace</h1>
        <p>Buy and sell agricultural commodities directly with market participants across Africa.</p>
      </div>
      <div className="p2p-mode-switch" role="tablist" aria-label="Marketplace mode">
        <button type="button" id="p2pModeBuy" className={buy ? "active" : ""} onClick={() => setP2PMode("buy")}>
          🛒 Buying
        </button>
        <button type="button" id="p2pModeSell" className={mode === "sell" ? "active" : ""} onClick={() => setP2PMode("sell")}>
          🏪 Selling
        </button>
        <button type="button" id="p2pModeOrders" className={mode === "orders" ? "active" : ""} onClick={() => setP2PMode("orders")}>
          📦 Orders
          <OrdersBadge />
        </button>
      </div>
      <OrdersAlert />
      {mode !== "orders" && (
        <div className="p2p-stat-grid" id="p2pStatGrid">
          <div className="p2p-stat">
            <small>Active sell listings</small>
            <strong id="p2pActiveListings">{listings.length}</strong>
          </div>
          <div className="p2p-stat">
            <small>Countries represented</small>
            <strong id="p2pCountries">{new Set(listings.map((x) => x.country)).size}</strong>
          </div>
          <div className="p2p-stat">
            <small>Buyer enquiries</small>
            <strong id="p2pBuyerEnquiries">{offers.length}</strong>
          </div>
          <div className="p2p-stat">
            <small>Indicative market</small>
            <strong id="p2pMarketCommodity">{market}</strong>
          </div>
        </div>
      )}
      <SellerWorkspace show={mode === "sell"} />
      {buy && <Toolbar />}
      {buy && (
        <div className="section-title" id="p2pAvailableHeading">
          {"Available commodities "}
          <span className="p2p-muted text-[.75rem] font-[400]">Seller listings · indicative prices</span>
        </div>
      )}
      {mode !== "orders" && (
        <div className="p2p-delivery-policy" id="p2pDeliveryPolicy">
          <div>
            <strong>🚚 Direct delivery</strong>
            <span>Available now · Sellers deliver directly to the buyer’s address.</span>
          </div>
          <div className="p2p-coming-soon">
            <strong>Collection options · Coming soon</strong>
            <span>Seller farm, warehouse and designated pickup locations.</span>
          </div>
        </div>
      )}
      {buy && <ListingGrid unit={unit} />}
      {mode === "orders" && <OrderCentre />}
      {buy && <OffersPanel unit={unit} />}
      {buy && <RegionalSection unit={unit} />}
      {mode !== "orders" && (
        <div className="p2p-performance-note" id="p2pPerfNote">
          Seller response time, fulfilment rates and delivery estimates are illustrative demo data. In production, these will be calculated
          from verified orders and logistics performance; sellers with insufficient history will show “Building history”.
        </div>
      )}
    </section>
  );
}
