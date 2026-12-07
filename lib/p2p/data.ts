/**
 * Commodity marketplace seed data (legacy/index.html 3481-3549). Seller listings the user publishes
 * are saved under P2P_SELLER_LISTINGS_KEY and appended to the seeds on load.
 */
export interface Listing {
  id: number;
  commodity: string;
  country: string;
  flag: string;
  city: string;
  seller: string;
  verified: boolean;
  rating: string;
  responseMins: number | null;
  successRate: number | null;
  completedOrders: number;
  delivery: { domestic?: string; nigeria?: string; regional?: string };
  /** tonnes unless unit === "kg" */
  quantity: number;
  unit: string;
  /** USD per tonne unless unit === "kg" */
  price: number;
  pricing: string;
  minimum: number;
  grade: string;
  /** Set on listings the demo user published. */
  owner?: string;
  status?: string;
  stockLocation?: string;
  stockVerified?: boolean;
  stockLastConfirmedAt?: string;
}

export interface Offer {
  id: number;
  listingId: number;
  buyer: string;
  country: string;
  /** tonnes */
  quantity: number;
  unit?: string;
  /** USD per tonne */
  price: number;
  status: string;
}

export const P2P_SELLER_LISTINGS_KEY = "agrofix_p2p_seller_listings_v32";
export const P2P_DEMO_SELLER = "Your Agrofix Store";
export const OWN = "current-demo-user";

export const P2P_LISTINGS: Listing[] = [
  { id: 1, commodity: "Maize", country: "Nigeria", flag: "🇳🇬", city: "Kaduna", seller: "Northern Grain Cooperative", verified: true, rating: "4.8", responseMins: 18, successRate: 96, completedOrders: 48, delivery: { domestic: "2–4 business days", nigeria: "2–4 business days", regional: "5–9 business days" }, quantity: 120, unit: "tonnes", price: 285, pricing: "Negotiable", minimum: 10, grade: "Grade A · dried, 12% moisture" },
  { id: 2, commodity: "Rice", country: "Nigeria", flag: "🇳🇬", city: "Ebonyi", seller: "Abakaliki Rice Hub", verified: true, rating: "4.7", responseMins: 42, successRate: 93, completedOrders: 29, delivery: { domestic: "2–5 business days", nigeria: "2–5 business days", regional: "6–10 business days" }, quantity: 45, unit: "tonnes", price: 690, pricing: "Fixed price", minimum: 5, grade: "Premium milled · 50kg bags" },
  { id: 3, commodity: "Cocoa", country: "Ghana", flag: "🇬🇭", city: "Kumasi", seller: "Ashanti Cocoa Merchants", verified: true, rating: "4.9", responseMins: 12, successRate: 98, completedOrders: 62, delivery: { domestic: "2–4 business days", nigeria: "5–8 business days", regional: "4–8 business days" }, quantity: 28, unit: "tonnes", price: 6420, pricing: "Negotiable", minimum: 2, grade: "Grade I · fermented and dried" },
  { id: 4, commodity: "Maize", country: "Kenya", flag: "🇰🇪", city: "Nakuru", seller: "Rift Valley Produce", verified: false, rating: "4.5", responseMins: null, successRate: null, completedOrders: 0, delivery: { domestic: "2–4 business days", nigeria: "7–12 business days", regional: "4–8 business days" }, quantity: 65, unit: "tonnes", price: 310, pricing: "Fixed price", minimum: 5, grade: "White maize · food grade" },
  { id: 5, commodity: "Cassava", country: "Nigeria", flag: "🇳🇬", city: "Abeokuta", seller: "Ogun Agro Aggregators", verified: true, rating: "4.6", responseMins: 55, successRate: 91, completedOrders: 22, delivery: { domestic: "3–5 business days", nigeria: "3–5 business days", regional: "6–10 business days" }, quantity: 300, unit: "tonnes", price: 115, pricing: "Negotiable", minimum: 20, grade: "Fresh roots · harvested to order" },
  { id: 6, commodity: "Soybeans", country: "Ghana", flag: "🇬🇭", city: "Tamale", seller: "Northern Savannah Foods", verified: true, rating: "4.7", responseMins: 25, successRate: 95, completedOrders: 35, delivery: { domestic: "2–4 business days", nigeria: "5–9 business days", regional: "4–8 business days" }, quantity: 32, unit: "tonnes", price: 520, pricing: "Fixed price", minimum: 3, grade: "Cleaned · export quality" },
];

export const P2P_OFFERS: Offer[] = [
  { id: 1, listingId: 1, buyer: "Lagos Food Processors", country: "Nigeria", quantity: 20, price: 275, status: "Awaiting seller response" },
  { id: 2, listingId: 3, buyer: "East Africa Cocoa Buyers", country: "Kenya", quantity: 5, price: 6250, status: "Counteroffer received" },
  { id: 3, listingId: 5, buyer: "West Africa Starch Ltd", country: "Ghana", quantity: 40, price: 110, status: "Awaiting seller response" },
];

export const p2pMoney = (n: number) => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Marketplace display unit: follows the main kg/tonne toggle. */
export type P2PUnit = "kg" | "tonne";
export const p2pScale = (u: P2PUnit) => (u === "kg" ? 1000 : 1);
export const p2pDisplayQty = (q: number, u: P2PUnit) => Number(q) * p2pScale(u);
export const p2pDisplayPrice = (price: number, u: P2PUnit) => Number(price) / p2pScale(u);

/** Saved seller listings appended to the seeds (skipping ids already present). */
export function loadListings(): Listing[] {
  const out = P2P_LISTINGS.map((l) => ({ ...l }));
  try {
    const saved = JSON.parse(localStorage.getItem(P2P_SELLER_LISTINGS_KEY) || "[]");
    if (Array.isArray(saved)) out.push(...saved.filter((x: Listing) => !out.some((y) => y.id === x.id)));
  } catch (e) {
    console.warn("Could not load seller listings", e);
  }
  return out;
}

/** Marketplace order (legacy p2pOrders, saved under P2P_ORDER_STORAGE_KEY). Extra fields come with later steps. */
export interface Order {
  id: number;
  listingId: number;
  commodity: string;
  seller: string;
  sellerOwner?: string | null;
  buyer: string;
  /** tonnes */
  quantity: number;
  unit: string;
  /** USD per tonne */
  price: number;
  total: number;
  status: string;
  paymentStatus: string;
  deliveryMethod: string;
  destinationCountry: string;
  destinationCity: string;
  deliveryAddress?: string;
  deliveryEstimate: string;
  trackingReference?: string;
  stockConfirmed?: boolean;
  stockConfirmedQuantity?: number;
  stockConfirmedAt?: string;
  stockAllocated?: boolean;
  dispatchEvidence?: string;
  deliveryEvidence?: string;
  dispute?: Dispute;
  disputeHistory?: Dispute[];
  history: { label: string; at: string }[];
  createdAt: string;
  updatedAt: string;
  [extra: string]: unknown;
}

export const P2P_ORDER_STORAGE_KEY = "agrofix_p2p_orders_v31";

/** Dispute on an order (v34): a dispute pauses the order at its stage and never changes it. */
export interface Dispute {
  id: string;
  status: string;
  reason: string;
  raisedBy: string;
  raisedAt: string;
  stageAtRaise: string;
  evidence: { party: string; text: string; at: string }[];
  requests: { to: string; text: string; at?: string; response?: string; respondedAt?: string }[];
  decisions: { outcome: string; reason: string; at: string }[];
  log: { label: string; at: string }[];
  outcome: string | null;
  outcomeReason: string;
  closedAt: string | null;
}

export function loadOrders(): Order[] {
  let orders: Order[];
  try {
    orders = JSON.parse(localStorage.getItem(P2P_ORDER_STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
  // Orders saved by earlier demo versions with a "Disputed…" status get their stage back and a dispute record (legacy 3610).
  let changed = false;
  orders.forEach((o) => {
    if (!String(o.status).startsWith("Disputed")) return;
    changed = true;
    const paid = /secured|eligible/i.test(o.paymentStatus || "");
    const st = o.deliveryEvidence
      ? "Awaiting buyer confirmation"
      : o.trackingReference
        ? "In transit"
        : paid
          ? "Ready for dispatch"
          : o.stockAllocated
            ? o.deliveryAddress
              ? "Awaiting payment confirmation"
              : "Awaiting delivery details"
            : "Awaiting seller acceptance";
    const at = o.updatedAt || o.createdAt || new Date().toISOString();
    o.status = st;
    const ev = [{ party: "Buyer", text: (o.disputeReason as string) || "(migrated dispute)", at }];
    if (o.disputeResponse) ev.push({ party: "Seller", text: o.disputeResponse as string, at });
    o.dispute = {
      id: "DSP-" + String(o.id).slice(-6) + "-1",
      status: o.disputeResponse ? "Under Review" : "Open",
      reason: (o.disputeReason as string) || "Migrated dispute",
      raisedBy: "Buyer",
      raisedAt: at,
      stageAtRaise: st,
      evidence: ev,
      requests: [],
      decisions: [],
      log: [{ label: 'Migrated from earlier demo version; stage restored to "' + st + '"', at }],
      outcome: null,
      outcomeReason: "",
      closedAt: null,
    };
  });
  if (changed) saveOrders(orders);
  return orders;
}

export function saveOrders(orders: Order[]) {
  try {
    localStorage.setItem(P2P_ORDER_STORAGE_KEY, JSON.stringify(orders));
  } catch (e) {
    console.warn("Could not persist demo orders", e);
  }
}

/** Quantity/price limits of a listing in the display unit (p2pBuyLimits). */
export function listingLimits(x: Listing, u: P2PUnit) {
  const f = u === "kg" ? 1000 : 1;
  return {
    f,
    min: (x.unit === "kg" ? x.minimum / 1000 : x.minimum) * f,
    avail: (x.unit === "kg" ? x.quantity / 1000 : x.quantity) * f,
    price: x.unit === "kg" ? x.price * 1000 : x.price,
  };
}

/** Delivery estimate for a destination country (p2pBuyEta). */
export function deliveryEta(x: Listing, country: string) {
  return x.country === country
    ? x.delivery?.domestic || "Seller to confirm"
    : country === "Nigeria"
      ? x.delivery?.nigeria || "Seller to confirm"
      : x.delivery?.regional || "Seller to confirm";
}

/** Seller verification record (legacy p2pSellerVerification, saved under P2P_VERIFICATION_KEY). */
export interface Verification {
  identity?: string;
  location?: string;
  stock?: string;
  submittedAt?: string;
  inspectionAt?: string;
  inspectionNote?: string;
  evidenceFiles?: string[];
  profile?: Record<string, string>;
  history?: { label: string; at: string }[];
}
export const P2P_VERIFICATION_KEY = "agrofix_seller_verification_v33";

export function loadVerification(): Verification {
  try {
    return JSON.parse(localStorage.getItem(P2P_VERIFICATION_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveVerification(v: Verification) {
  try {
    localStorage.setItem(P2P_VERIFICATION_KEY, JSON.stringify(v));
  } catch (e) {
    console.warn("Could not save demo verification", e);
  }
}

export const verificationLabel = (v: Verification, key: "identity" | "location" | "stock") => v[key] || "Not verified";

/** Saves the demo user's own listings (p2pPersistSellerListings). */
export function saveSellerListings(listings: Listing[]) {
  try {
    localStorage.setItem(P2P_SELLER_LISTINGS_KEY, JSON.stringify(listings.filter((x) => x.owner === OWN)));
  } catch (e) {
    console.warn("Could not save seller listings", e);
  }
}
