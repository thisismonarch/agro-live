"use client";
/**
 * Marketplace actions (legacy/index.html 3512-3525 mode switch, 3725 make offer, 3727-3776 buy flow,
 * 3784-3786 offer responses; selling view: 3494-3510 verification, 3537-3545 seller offers and own
 * listings, 3724 publish listing, 7559-7566 listing lock). Offers live in memory; orders, own
 * listings and the verification record are saved (as in the original).
 */
import {
  deliveryEta,
  listingLimits,
  OWN,
  P2P_DEMO_SELLER,
  saveOrders,
  saveSellerListings,
  saveVerification,
  type Listing,
  type Order,
  type P2PUnit,
  type Verification,
} from "../p2p/data";
import { disputeActive, pickOrderView } from "../p2p/orders";
import { getState, setState, type AppState } from "../store";
import { setUi, showToast } from "./core";

type P2P = AppState["p2p"];
type Buy = NonNullable<AppState["ui"]["p2pBuy"]>;

export const p2pUnit = (s = getState()): P2PUnit => (s.currentUnit === "tonne" ? "tonne" : "kg");
const setP2P = (partial: Partial<P2P>) => setState((s) => ({ p2p: { ...s.p2p, ...partial } }));

export function setOrders(orders: Order[]) {
  saveOrders(orders);
  setP2P({ orders, ordersRev: getState().p2p.ordersRev + 1 });
}

/**
 * Orders are changed in place and then redrawn, as in the original (p2pOrderEvent saves without
 * redrawing; renderP2POrders redraws).
 */
export function renderOrders() {
  const p = getState().p2p;
  setP2P({ orders: [...p.orders], ordersRev: p.ordersRev + 1 });
}
export function orderEvent(o: Order, label: string) {
  o.history = o.history || [];
  o.history.unshift({ label, at: new Date().toISOString() });
  o.updatedAt = new Date().toISOString();
  saveOrders(getState().p2p.orders);
}
export function orderStatus(o: Order, status: string, event?: string) {
  o.status = status;
  orderEvent(o, event || status);
  renderOrders();
}

export function setOrderView(view: P2P["orderView"]) {
  setP2P({ orderView: view, ordersRev: getState().p2p.ordersRev + 1 });
}


export function setP2PMode(mode: P2P["mode"], view?: P2P["orderView"]) {
  // Any mode switch hides the "Create a commodity listing" panel.
  const partial: Partial<P2P> = { mode, listingFormOpen: false };
  const p = getState().p2p;
  if (mode === "orders") {
    partial.orderView = view || pickOrderView(p.orders, p.listings);
    partial.ordersRev = p.ordersRev + 1;
  }
  setP2P(partial);
}

// ---------------------------------------------------------------- make an offer (browser prompts)

export function makeOffer(id: number) {
  const s = getState();
  const x = s.p2p.listings.find((v) => v.id === id);
  if (!x) return;
  const u = p2pUnit(s);
  const scale = u === "kg" ? 1000 : 1;
  const qty = prompt(
    `Quantity to request (available ${Number(x.quantity * scale).toLocaleString()} ${u}; minimum ${Number(x.minimum * scale).toLocaleString()}):`,
    String(x.minimum * scale),
  );
  if (qty === null) return;
  const { f: factor, min, avail, price: canonicalPrice } = listingLimits(x, u);
  const n = Number(qty);
  if (!Number.isFinite(n) || n < min || n > avail) {
    showToast("Enter a quantity within the listing limits", "error");
    return;
  }
  const shownPrice = u === "kg" ? canonicalPrice / 1000 : canonicalPrice;
  const price = prompt(`Your offer per ${u} in USD:`, String(shownPrice));
  if (price === null) return;
  const p = Number(price);
  if (!Number.isFinite(p) || p <= 0) {
    showToast("Enter a valid offer price", "error");
    return;
  }
  const offer = { id: Date.now(), listingId: id, buyer: "You · Demo buyer", country: "Nigeria", quantity: n / factor, unit: "tonnes", price: p * factor, status: "Offer sent" };
  setP2P({ offers: [offer, ...getState().p2p.offers] });
  showToast("Offer submitted. No wallet funds have been reserved.", "success");
}

// ---------------------------------------------------------------- offer responses

export function acceptOffer(id: number) {
  const s = getState();
  const o = s.p2p.offers.find((x) => x.id === id);
  if (!o) return;
  const l = s.p2p.listings.find((x) => x.id === o.listingId);
  if (!l) return;
  const qtyTonnes = o.unit === "kg" ? o.quantity / 1000 : o.quantity;
  const pricePerTonne = o.unit === "kg" ? o.price * 1000 : o.price;
  const now = new Date().toISOString();
  const order: Order = {
    id: Date.now(),
    listingId: l.id,
    commodity: l.commodity,
    seller: l.seller,
    sellerOwner: l.owner || null,
    buyer: o.buyer || "You · Demo buyer",
    quantity: qtyTonnes,
    unit: "tonnes",
    price: pricePerTonne,
    total: qtyTonnes * pricePerTonne,
    status: "Awaiting delivery details",
    paymentStatus: "Not paid · demo",
    deliveryMethod: "Direct delivery",
    destinationCountry: "",
    destinationCity: "",
    deliveryAddress: "",
    deliveryEstimate: "Confirm destination with buyer",
    trackingReference: "",
    history: [{ label: "Offer accepted by seller", at: now }],
    createdAt: now,
    updatedAt: now,
  };
  setP2P({ offers: s.p2p.offers.map((x) => (x.id === id ? { ...x, status: "Accepted" } : x)) });
  setOrders([order, ...getState().p2p.orders]);
  showToast("Offer accepted. Buyer must provide a delivery address. Settlement is not active.", "success");
}

export function declineOffer(id: number) {
  const s = getState();
  if (!s.p2p.offers.find((x) => x.id === id)) return;
  setP2P({ offers: s.p2p.offers.map((x) => (x.id === id ? { ...x, status: "Declined" } : x)) });
  saveOrders(getState().p2p.orders);
  showToast("Offer declined · demo only", "info");
}

export function counterOffer(id: number) {
  const s = getState();
  const o = s.p2p.offers.find((x) => x.id === id);
  if (!o) return;
  const u = p2pUnit(s);
  const scale = u === "kg" ? 1000 : 1;
  const canonical = o.unit === "kg" ? o.price * 1000 : o.price;
  const val = prompt(`Enter your counteroffer (USD/${u}):`, String(canonical / scale));
  if (val === null) return;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) {
    showToast("Enter a valid counteroffer", "error");
    return;
  }
  setP2P({ offers: getState().p2p.offers.map((x) => (x.id === id ? { ...x, price: n * scale, unit: "tonnes", status: "Counteroffer sent" } : x)) });
  showToast("Counteroffer sent · demo only", "success");
}

// ---------------------------------------------------------------- place order (guided form)

const setBuy = (b: Buy | null) => setUi({ p2pBuy: b });
/** Full redraw of the panel (the original rebuilt it, recreating the fields). */
const redraw = (b: Buy, partial: Partial<Buy>) => setBuy({ ...b, ...partial, rev: b.rev + 1 });

export function buyNow(id: number) {
  const s = getState();
  const x = s.p2p.listings.find((v) => v.id === id);
  if (!x) return;
  const { min } = listingLimits(x, p2pUnit(s));
  setBuy({ id, step: 1, qty: String(min), country: "Nigeria", city: "", address: "", errors: {}, rev: 0 });
}

export function buyField(field: "qty" | "country" | "city" | "address", value: string) {
  const b = getState().ui.p2pBuy;
  if (b) setBuy({ ...b, [field]: value });
}

function validate(b: Buy) {
  const s = getState();
  const x = s.p2p.listings.find((v) => v.id === b.id)!;
  const u = p2pUnit(s);
  const e: Record<string, string> = {};
  const { min, avail } = listingLimits(x, u);
  const n = Number(b.qty);
  if (!Number.isFinite(n) || b.qty.trim() === "" || n < min || n > avail)
    e.qty = `Enter a quantity between ${min.toLocaleString()} and ${avail.toLocaleString()} ${u === "kg" ? "kg" : "tonnes"}.`;
  if (!["Nigeria", "Ghana", "Kenya"].includes(b.country)) e.country = "Choose Nigeria, Ghana or Kenya.";
  if (b.city.trim().length < 2) e.city = "Delivery city is required.";
  const a = b.address.trim();
  if (a.length < 10 || !/\S+\s+\S+/.test(a) || /^[\d\s,.\-]+$/.test(a))
    e.address = "A full delivery address is required: street or plot, area and a landmark where possible (at least 10 characters).";
  return e;
}

export function buyContinue() {
  const b = getState().ui.p2pBuy;
  if (!b) return;
  if (!getState().p2p.listings.find((v) => v.id === b.id)) return setBuy(null);
  const errors = validate(b);
  if (Object.keys(errors).length) {
    redraw(b, { errors });
    showToast("Complete the highlighted fields to continue.", "error");
    return;
  }
  redraw(b, { errors, step: 2 });
}

export function buyEdit() {
  const b = getState().ui.p2pBuy;
  if (b) redraw(b, { step: 1, errors: {} });
}

export function buyCancel() {
  const b = getState().ui.p2pBuy;
  if (b && (b.address.trim() || b.city.trim()) && !confirm("Cancel this order? The details you entered will be discarded.")) return;
  setBuy(null);
}

export function buyConfirm() {
  const s = getState();
  const b = s.ui.p2pBuy;
  if (!b) return;
  const x = s.p2p.listings.find((v) => v.id === b.id);
  if (!x) return setBuy(null);
  const e = validate(b);
  if (Object.keys(e).length) {
    redraw(b, { step: 1, errors: e });
    return;
  }
  const { f, price } = listingLimits(x, p2pUnit(s));
  const qty = Number(b.qty) / f;
  const now = new Date().toISOString();
  const order: Order = {
    id: Date.now(),
    listingId: x.id,
    commodity: x.commodity,
    seller: x.seller,
    sellerOwner: x.owner || null,
    buyer: "You · Demo buyer",
    quantity: qty,
    unit: "tonnes",
    price,
    total: qty * price,
    status: "Awaiting seller acceptance",
    paymentStatus: "Not paid · demo",
    deliveryMethod: "Direct delivery",
    destinationCountry: b.country,
    destinationCity: b.city.trim(),
    deliveryAddress: b.address.trim(),
    deliveryEstimate: deliveryEta(x, b.country),
    trackingReference: "",
    history: [{ label: "Order placed by buyer", at: now }],
    createdAt: now,
    updatedAt: now,
  };
  setOrders([order, ...s.p2p.orders]);
  setBuy(null);
  setP2PMode("orders", "buyer");
  showToast("Order request sent to the seller. No payment has been taken.", "success");
}

// ---------------------------------------------------------------- selling: verification

function setVerification(v: Verification) {
  saveVerification(v);
  setP2P({ verification: v });
}

/** p2pVerificationEvent: records a history line and saves. */
function verificationEvent(label: string, partial: Partial<Verification> = {}) {
  const v = getState().p2p.verification;
  setVerification({ ...v, ...partial, history: [{ label, at: new Date().toISOString() }, ...(v.history || [])] });
}

const PROFILE_KEYS = ["businessName", "sellerType", "country", "region", "stockLocation", "locationType", "identityRef", "stockEvidence", "evidenceNote"];

export function submitVerification(form: HTMLFormElement) {
  const f = new FormData(form);
  const files = [...(f.getAll("evidenceFiles") || [])].filter((x): x is File => x instanceof File && !!x.name).map((x) => x.name);
  const profile: Record<string, string> = {};
  PROFILE_KEYS.forEach((k) => (profile[k] = String(f.get(k) || "")));
  verificationEvent("Seller verification details and evidence submitted for demo review", {
    profile,
    evidenceFiles: files,
    submittedAt: new Date().toISOString(),
  });
  showToast("Verification submission saved in this browser demo. Files are not uploaded to a server.", "success");
}

/** Agrofix review steps (p2pDemoReviewIdentity / …Location / …PhysicalInspection), used by the admin dashboard. */
export function reviewIdentity() {
  if (!getState().p2p.verification.submittedAt) return showToast("Submit seller details before recording a review.", "error");
  verificationEvent("Identity / business review recorded (demo)", { identity: "Verified · demo" });
}
export function reviewLocation() {
  if (!getState().p2p.verification.profile?.stockLocation) return showToast("Add the farm or warehouse location first.", "error");
  verificationEvent("Operating location review recorded (demo)", { location: "Verified · demo" });
}
export function physicalInspection() {
  if (!getState().p2p.verification.profile?.stockLocation) return showToast("Add the farm or warehouse location first.", "error");
  const note = prompt("Demo inspection note: commodity, grade, estimated quantity and storage condition", "Maize · Grade A · quantity sighted at location · dry storage");
  if (note === null) return;
  verificationEvent("Physical stock inspection recorded (demo): " + note, { stock: "Verified · demo", inspectionNote: note, inspectionAt: new Date().toISOString() });
}

/** v56SellerVerified: listings unlock once identity and stock are verified. */
export const sellerVerified = (v = getState().p2p.verification) => /^Verified/i.test(v.identity || "") && /^Verified/i.test(v.stock || "");

// ---------------------------------------------------------------- selling: own listings

function setListings(listings: Listing[]) {
  saveSellerListings(listings);
  setP2P({ listings });
}

export function openCreateListing() {
  setP2P({ listingFormOpen: true });
  setTimeout(() => document.getElementById("p2pListingFormPanel")?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
}

export function submitListing(form: HTMLFormElement) {
  const s = getState();
  if (!sellerVerified(s.p2p.verification)) {
    showToast("Listings are locked until your seller account is verified (identity and stock).", "error");
    return;
  }
  const f = new FormData(form);
  const country = String(f.get("country"));
  const flags: Record<string, string> = { Nigeria: "🇳🇬", Ghana: "🇬🇭", Kenya: "🇰🇪" };
  const kg = p2pUnit(s) === "kg";
  const listing: Listing = {
    id: Date.now(),
    owner: OWN,
    stockLocation: s.p2p.verification.profile?.stockLocation || String(f.get("city")),
    stockVerified: s.p2p.verification.stock === "Verified · demo",
    stockLastConfirmedAt: new Date().toISOString(),
    commodity: String(f.get("commodity")),
    country,
    flag: flags[country],
    city: String(f.get("city")),
    seller: String(f.get("seller") || "") || P2P_DEMO_SELLER,
    verified: false,
    rating: "New",
    responseMins: null,
    successRate: null,
    completedOrders: 0,
    delivery: { domestic: String(f.get("etaDomestic")), nigeria: String(f.get("etaNigeria")), regional: String(f.get("etaRegional")) },
    quantity: Number(f.get("quantity")) / (kg ? 1000 : 1),
    unit: "tonnes",
    price: Number(f.get("price")) * (kg ? 1000 : 1),
    pricing: String(f.get("pricing")),
    minimum: Number(f.get("minimum")) / (kg ? 1000 : 1),
    grade: String(f.get("grade")),
    status: "Active",
  };
  setListings([listing, ...s.p2p.listings]);
  form.reset();
  setP2PMode("sell");
  showToast("Your commodity listing is live in the demo marketplace.", "success");
}

export function toggleOwnListing(id: number) {
  const listings = getState().p2p.listings;
  if (!listings.some((v) => v.id === id && v.owner === OWN)) return;
  setListings(listings.map((x) => (x.id === id ? { ...x, status: x.status === "Paused" ? "Active" : "Paused" } : x)));
}

export function removeOwnListing(id: number) {
  const listings = getState().p2p.listings;
  if (!listings.some((v) => v.id === id && v.owner === OWN)) return;
  if (!confirm("Remove this listing from the marketplace?")) return;
  setListings(listings.filter((v) => v.id !== id));
  showToast("Listing removed", "success");
}

// ---------------------------------------------------------------- selling: offers on own listings

export function acceptSellerOffer(offerId: number) {
  const s = getState();
  const offer = s.p2p.offers.find((o) => o.id === offerId);
  if (!offer) return;
  const listing = s.p2p.listings.find((x) => x.id === offer.listingId && x.owner === OWN);
  if (!listing) return;
  const now = new Date().toISOString();
  const order: Order = {
    id: Date.now(),
    listingId: listing.id,
    seller: listing.seller,
    buyer: offer.buyer || "Buyer · Demo",
    sellerOwner: OWN,
    quantity: Number(offer.quantity),
    unit: "tonnes",
    price: Number(offer.price),
    total: Number(offer.quantity) * Number(offer.price),
    commodity: listing.commodity,
    status: "Awaiting seller acceptance",
    stockConfirmed: false,
    paymentStatus: "Not paid · demo",
    deliveryMethod: "Direct delivery",
    destinationCountry: offer.country || "Nigeria",
    destinationCity: "To be provided by buyer",
    deliveryEstimate: "Confirm destination before dispatch",
    history: [{ label: "Buyer offer accepted by seller", at: now }],
    createdAt: now,
    updatedAt: now,
  };
  setP2P({ offers: s.p2p.offers.map((o) => (o.id === offerId ? { ...o, status: "Accepted · order created" } : o)) });
  setOrders([order, ...s.p2p.orders]);
  showToast("Offer accepted. The order is now in Sales & Orders.", "success");
}

export function declineSellerOffer(offerId: number) {
  const offers = getState().p2p.offers;
  if (!offers.some((o) => o.id === offerId)) return;
  setP2P({ offers: offers.map((o) => (o.id === offerId ? { ...o, status: "Declined by seller" } : o)) });
  showToast("Offer declined", "success");
}

// ---------------------------------------------------------------- orders (p2pOrderAction 3788-3802)

export type OrderAction =
  | "stock"
  | "accept"
  | "reject"
  | "payment"
  | "dispatch"
  | "delivered"
  | "confirm"
  | "dispute"
  | "dispute-response"
  | "dispute-evidence"
  | "address";

export function orderAction(id: number, action: OrderAction) {
  const s = getState();
  const o = s.p2p.orders.find((x) => x.id === id);
  if (!o) return;
  if (disputeActive(o) && !["dispute-response", "dispute-evidence"].includes(action)) {
    showToast("This order is paused while a dispute is open. It resumes from its current stage once the dispute is resolved.", "info");
    return;
  }
  const listing = s.p2p.listings.find((x) => x.id === o.listingId);
  if (action === "stock") {
    const available = Number(listing?.quantity || 0);
    if (!listing || available < Number(o.quantity)) {
      showToast("The listing does not show enough available stock. Update the listing before accepting.", "error");
      return;
    }
    const actual = prompt(`How many tonnes are physically available now? This order requires ${Number(o.quantity).toLocaleString()} tonnes.`, String(available));
    if (actual === null) return;
    const actualQty = Number(actual);
    if (!Number.isFinite(actualQty) || actualQty < Number(o.quantity)) {
      showToast("The quantity you confirm must cover this order.", "error");
      return;
    }
    if (
      !confirm(
        `Confirm that ${actualQty.toLocaleString()} tonnes are physically available and that ${Number(o.quantity).toLocaleString()} tonnes can be allocated to this order? This is a seller declaration in the demo.`,
      )
    )
      return;
    o.stockConfirmed = true;
    o.stockConfirmedQuantity = actualQty;
    o.stockConfirmedAt = new Date().toISOString();
    orderEvent(o, "Seller reconfirmed stock availability for this order (demo)");
    renderOrders();
    showToast("Stock availability confirmed for this demo order.", "success");
    return;
  }
  if (action === "accept") {
    if (!o.stockConfirmed) return showToast("Confirm available stock before accepting this order.", "error");
    if (o.stockAllocated) return showToast("Stock has already been allocated to this order.", "info");
    if (!listing || Number(listing.quantity) < Number(o.quantity))
      return showToast("Available listing quantity has changed. Reconcile stock before accepting.", "error");
    o.stockAllocated = true;
    setListings(s.p2p.listings.map((x) => (x === listing ? { ...x, quantity: Math.max(0, Number(x.quantity) - Number(o.quantity)) } : x)));
    orderStatus(o, o.deliveryAddress ? "Awaiting payment confirmation" : "Awaiting delivery details", "Seller accepted the order after stock confirmation and allocated inventory");
    showToast(o.deliveryAddress ? "Order accepted. Buyer can proceed to the demo payment step." : "Order accepted. Buyer must add a delivery address before payment.", "success");
    return;
  }
  if (action === "reject") {
    if (!confirm("Reject this order?")) return;
    orderStatus(o, "Rejected by seller", "Seller rejected the order");
    return;
  }
  if (action === "payment") {
    if (!confirm("Simulate payment confirmation? No real money will move or be held.")) return;
    o.paymentStatus = "Payment marked secured · demo only";
    orderStatus(o, "Ready for dispatch", "Buyer marked payment as secured (demo only)");
    return;
  }
  if (action === "dispatch") {
    const ref = prompt("Enter dispatch / waybill reference (demo):", "AGX-TRACK-" + String(o.id).slice(-6));
    if (ref === null) return;
    o.trackingReference = ref.trim();
    if (!o.trackingReference) return showToast("Enter a dispatch reference", "error");
    const proof = prompt("Add dispatch evidence note (e.g. waybill, carrier, vehicle or photo reference):", "Waybill recorded · demo");
    if (proof === null) return;
    o.dispatchEvidence = proof.trim();
    orderStatus(o, "In transit", "Seller dispatched goods · " + o.trackingReference);
    return;
  }
  if (action === "delivered") {
    const proof = prompt("Add delivery evidence note (e.g. signed delivery note, recipient or photo reference):", "Delivery evidence recorded · demo");
    if (proof === null) return;
    if (!confirm("Mark this order as delivered to the buyer? The buyer will still need to confirm receipt.")) return;
    o.deliveryEvidence = proof.trim();
    orderStatus(o, "Awaiting buyer confirmation", "Seller/carrier marked delivery as completed");
    return;
  }
  if (action === "confirm") {
    if (!confirm("Confirm that the goods were received in the agreed condition? This closes the demo order; no payment is released.")) return;
    o.paymentStatus = "Release eligible · demo only";
    orderStatus(o, "Completed · simulated", "Buyer confirmed receipt; transaction completed in demo");
    return;
  }
  if (action === "dispute") {
    if (o.status === "Rejected by seller" || String(o.status).startsWith("Completed") || String(o.status).startsWith("Cancelled")) return;
    const reason = prompt("Describe the issue (shortage, quality, damage, non-delivery, etc.):", "");
    if (!reason || !reason.trim()) return;
    raiseDispute(o, reason.trim());
    showToast("Dispute raised. The order is paused at its current stage while Agrofix reviews it.", "info");
    return;
  }
  if (action === "dispute-response") return disputeEvidence(o, "Seller");
  if (action === "dispute-evidence") return disputeEvidence(o, "Buyer");
  if (action === "address") {
    const country = prompt("Delivery country (Nigeria, Ghana or Kenya):", o.destinationCountry || "Nigeria");
    if (!country) return;
    const city = prompt("Delivery city:", "Lagos");
    if (!city) return;
    const address = prompt("Full delivery address:", "");
    if (!address) return;
    o.destinationCountry = country;
    o.destinationCity = city;
    o.deliveryAddress = address;
    o.deliveryEstimate = listing ? deliveryEta(listing, country) : "Seller to confirm";
    orderStatus(o, o.status === "Awaiting seller acceptance" ? "Awaiting seller acceptance" : "Awaiting payment confirmation", "Buyer supplied direct-delivery address");
  }
}

// ---------------------------------------------------------------- disputes (3586-3604)

export function disputeLog(d: NonNullable<Order["dispute"]>, label: string) {
  d.log.unshift({ label, at: new Date().toISOString() });
}

function raiseDispute(o: Order, reason: string) {
  const now = new Date().toISOString();
  if (o.dispute) (o.disputeHistory = o.disputeHistory || []).push(o.dispute);
  const n = (o.disputeHistory || []).length + 1;
  o.dispute = {
    id: "DSP-" + String(o.id).slice(-6) + "-" + n,
    status: "Open",
    reason,
    raisedBy: "Buyer",
    raisedAt: now,
    stageAtRaise: o.status,
    evidence: [{ party: "Buyer", text: reason, at: now }],
    requests: [],
    decisions: [],
    log: [{ label: 'Dispute raised by buyer · order paused at "' + o.status + '"', at: now }],
    outcome: null,
    outcomeReason: "",
    closedAt: null,
  };
  orderEvent(o, "Dispute " + o.dispute.id + ' raised · transaction paused at "' + o.status + '"');
  renderOrders();
  dcRender();
}

/** Redraws the Dispute Management Centre body when it is open (p2pDCRender). */
export function dcRender() {
  const dc = getState().ui.disputeCentre;
  if (dc.open) setUi({ disputeCentre: { ...dc, rev: dc.rev + 1 } });
}

function disputeEvidence(o: Order, party: "Buyer" | "Seller") {
  const d = o.dispute;
  if (!d || !disputeActive(o)) return;
  const pending = d.requests.filter((r) => !r.response && r.to === party);
  const text = prompt(pending.length ? `Agrofix asked: "${pending[0].text}"\n\nYour response / evidence:` : `${party} statement / evidence note:`, "");
  if (!text || !text.trim()) return;
  const now = new Date().toISOString();
  d.evidence.push({ party, text: text.trim(), at: now });
  pending.forEach((r) => {
    r.response = text.trim();
    r.respondedAt = now;
  });
  disputeLog(d, party + " submitted evidence" + (pending.length ? " in response to an information request" : ""));
  if (["Awaiting Seller Response", "Awaiting Buyer Response"].includes(d.status) && !d.requests.some((r) => !r.response)) {
    d.status = "Under Review";
    disputeLog(d, "Status changed to Under Review (information received)");
  }
  orderEvent(o, party + " added evidence to dispute " + d.id);
  renderOrders();
  dcRender();
  showToast("Evidence recorded on the dispute.", "success");
}
