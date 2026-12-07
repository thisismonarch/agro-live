"use client";
/**
 * Global app state — replaces the legacy page's global variables
 * (currentProduct, currentUnit, currentCurrency, webPlan, walletDemoBalances, syntheticPositions…).
 */
import { PRODUCTS_INITIAL } from "../data/products";
import type { CountryData, Currency, Plan, PriceUnit, ProductKey, Products } from "../data/types";
import type { Invoice, Merchant, MerchantSuggestion } from "../intel/merchants";
import { P2P_LISTINGS, P2P_OFFERS, type Listing, type Offer, type Order, type Verification } from "../p2p/data";
import { createStore, useStoreSelector } from "./core";

export type WalletAsset = "usdc" | "ngn" | "usd" | "ghs" | "kes";
export type WalletAction = "fund" | "convert" | "send" | "withdraw";
export type ChartKind = "historical" | "volatility" | "flow" | "indicators";

/** Trade Route Margin Calculator inputs, keyed by the original element ids. */
export type MarginField =
  | "marginCommodity"
  | "marginQty"
  | "marginBuyPrice"
  | "marginTransport"
  | "marginStorage"
  | "marginInsurance"
  | "marginTaxes"
  | "marginLoss"
  | "marginSellPrice";

/** A block in the Terminal's message list (#terminalMessages). */
export type TerminalItem = { id: number } & (
  | { kind: "welcome"; archive: null } // the first welcome (initTerminal)
  | { kind: "welcome"; archive: { title: string; when: string; index: number }[] } // after "New chat"
  | { kind: "user"; text: string }
  | { kind: "answer"; text: string; followups: string[] }
  | { kind: "typing" }
);
export interface TerminalMessage {
  role: "user" | "assistant";
  text: string;
}

export type CollateralField = "collateralCommodity" | "collateralQty" | "collateralDiscount" | "collateralHaircut";

/** The "Margin Breakdown" as written by the last successful calculation (it is not live). */
export interface MarginResult {
  unit: "kg" | "tonne";
  costPT: string;
  revenue: string;
  grossPT: string;
  /** Set (red) when the margin is negative. */
  grossColor?: string;
  percent: string;
  profit: string;
  profitColor: string;
  breakEven: string;
  sell: string;
  saleable: string;
  cushion: string;
  cushionColor: string;
}

export interface WalletActivity {
  title: string;
  amount: string;
  when: string;
}

export interface WalletState {
  balances: Record<WalletAsset, number>;
  activity: WalletActivity[];
  /** USD value of one unit of each asset (simulated FX drift for NGN/GHS/KES). */
  rates: Record<WalletAsset, number>;
  hidden: boolean;
  /** Demo wallet ID, e.g. AGX1A2B3C4D5E6F7A8B (empty until sign-in). */
  address: string;
}

export interface SyntheticPosition {
  id: number;
  key: ProductKey;
  direction: "long" | "short";
  qtyKg: number;
  /** USD per kg */
  entry: number;
  /** USDC reserved */
  margin: number;
}

/** Order-setup trade (Market page). Positions are copies of open trades. */
export interface Trade {
  id: number;
  product: ProductKey;
  productName: string;
  side: "buy" | "sell";
  /** tonnes */
  qty: number;
  qtyInput: number;
  qtyUnit: PriceUnit;
  /** USD per kg */
  entryPrice: number;
  marginReserved: number;
  stopLoss: number | null;
  takeProfit: number | null;
  entryTime: Date;
  txHash: string;
  status: "open" | "closed";
  exitPrice?: number;
  pnl?: number;
  exitTime?: Date;
}

/** Content of the "Trade Confirmation (demo)" modal. */
export interface TxReceipt {
  type: string;
  product: string;
  qty: number;
  /** The unit the quantity was entered in. */
  qtyUnit: string;
  /** USD per kg */
  price: number;
  /** USD, quantity × price with the quantity in kg. */
  total: number;
  settlement: "solana" | "bank";
  txHash: string;
}

export interface Toast {
  id: number;
  message: string;
  type: "info" | "success" | "error" | "warning" | string;
}

/** Market watchlist entry (legacy `watchlist`, in memory only). */
export interface WatchItem {
  country: string;
  product: ProductKey;
  /** USD per kg when added */
  priceAdded: number;
  dateAdded: Date;
}

/** Overview price alert (legacy `priceAlertsList`, in memory only). */
export interface PriceAlert {
  product: ProductKey;
  country: string;
  dir: "above" | "below";
  /** USD per kg */
  target: number;
  /** true once the trigger toast has been shown (reset when the price moves back). */
  notified?: boolean;
}

/** Where alerts and the digest are "sent" (v51, saved in localStorage). */
export interface AlertChannel {
  channel: "whatsapp" | "sms";
  phone: string;
  connected: boolean;
}

export interface DigestState {
  items: { k: string; on: boolean }[];
  custom: string[];
}

/** Phone-style message preview (v51ShowMessage). */
export interface PhoneMessage {
  title: string;
  text: string;
  channel: AlertChannel["channel"];
  to: string;
}

/** Commercial invoice builder (legacy `invB`). */
export interface InvoiceDraft {
  /** index into getLanes(product) */
  ri: number;
  product: ProductKey;
  exp: string;
  imp: string;
  qty: string;
  incoterm: string;
  price: string;
  ins: string;
  terms: string;
  errors: string;
  /** Bumped whenever the original redrew the whole panel (inputs recreated, focus lost). */
  rev: number;
}

export type PreviewKind = "price" | "volatility" | "routes" | "weather";

/** Quick preview popup from the Commodity Intelligence card. */
export interface PreviewState {
  kind: PreviewKind;
  /** Bumped on every open so the popup snapshots its data again. */
  seq: number;
}

export interface AppState {
  /** true once the client has read localStorage (nothing user-specific renders before this). */
  hydrated: boolean;
  email: string | null;
  plan: Plan;
  darkMode: boolean;
  currentProduct: ProductKey;
  currentUnit: PriceUnit;
  currency: Currency;
  currentChart: ChartKind;
  /** Live copy of the dataset; prices tick every 5 s. */
  products: Products;
  /** Increments on every price tick (5 s). */
  priceTick: number;
  /** Increments when heavy views (charts, tables, wallet) should rebuild (at most every 10 s). */
  heavyTick: number;
  /** Header "Oracle (demo)" price, USD/kg; null until the first update. */
  oraclePrice: number | null;
  wallet: WalletState;
  syntheticPositions: SyntheticPosition[];
  syntheticSeq: number;
  trades: Trade[];
  positions: Trade[];
  /** Result line under the Market synthetic order form (also used by the Overview quick order). */
  synMessage: { text: string; ok: boolean } | null;
  watchlist: WatchItem[];
  priceAlerts: PriceAlert[];
  alertChannel: AlertChannel;
  digest: DigestState;
  /** Messages "sent to your phone" (newest first, max 20). */
  alertSent: { at: Date; text: string }[];
  /** Saved in localStorage: user-added merchants (agrofix_merchants_v1), admin-approved suggestions, suggestions, invoices. */
  userMerchants: Merchant[];
  approvedMerchants: Merchant[];
  merchantSuggestions: MerchantSuggestion[];
  invoices: Invoice[];
  /** Intelligence view state (legacy v48St): route sort, open merchant popups, "Read more" flags. */
  intel: { sort: string; open: Record<string, boolean>; compAll: boolean; optsExAll: boolean; optsImAll: boolean; wxAll: boolean };
  /** Merchant directory filter (legacy trMF). */
  /** `rev` counts the redraws of the directory (every change except the search box, which kept focus). */
  merchantFilter: { country: string; role: string; q: string; lane: [string, string] | null; all: boolean; rev: number };
  /** Traders marketplace: listings (seeds + the user's saved ones), offers (in memory), orders (saved), mode. */
  p2p: {
    listings: Listing[];
    offers: Offer[];
    orders: Order[];
    mode: "buy" | "sell" | "orders";
    orderView: "buyer" | "seller" | "all";
    verification: Verification;
    /** "Create a commodity listing" panel shown (#p2pListingFormPanel). */
    listingFormOpen: boolean;
    /** Counts order-list redraws (legacy renderP2POrders rebuilt the cards, closing open histories). */
    ordersRev: number;
  };
  /**
   * Terminal chat (legacy terminalHistory, terminalBusy, terminalChatArchive and the #terminalMessages DOM).
   * `initialized`: the Terminal has been opened (before that, plan changes post no message).
   * `scroll` / `focus` are bumped where the original scrolled the messages to the bottom / focused the input.
   */
  terminal: {
    initialized: boolean;
    items: TerminalItem[];
    seq: number;
    history: TerminalMessage[];
    archive: { title: string; when: string; messages: TerminalMessage[] }[];
    busy: boolean;
    scroll: number;
    focus: number;
  };
  /** Collateral Valuation Calculator (legacy #collateralTab). `result` null = "Valuation Breakdown" hidden. */
  collateral: { values: Record<CollateralField, string>; result: { market: string; grade: string; gross: string; net: string } | null };
  /** Margin calculator (legacy #marginTab). `result` null = "Margin Breakdown" hidden. */
  margin: { values: Record<MarginField, string>; result: MarginResult | null };
  /** In-memory form values that must survive page switches, as the legacy DOM did. */
  forms: Record<string, string>;
  toasts: Toast[];
  ui: {
    walletOpen: boolean;
    walletAction: WalletAction | null;
    tx: TxReceipt | null;
    /** Welcome walkthrough video popup (v81). "pending" = open shortly after sign-in. */
    walkthrough: "closed" | "pending" | "open";
    /** Admin dashboard tab, or null when closed. */
    admin: AdminTab | null;
    /** Support overlay: null when closed, otherwise the subject prefill. */
    support: string | null;
    /** Count redraws of the admin dashboard / openings of the Support window (each rebuilt its content). */
    adminRev: number;
    supportRev: number;
    /** Profile picture (data URL) chosen from the profile menu. */
    avatar: string | null;
    /** Country details modal (row click in the country table). */
    countryModal: { country: string; data: CountryData } | null;
    /** Phone message preview (alerts). */
    phoneMessage: PhoneMessage | null;
    /** Daily digest editor (WhatsApp modal). */
    digestOpen: boolean;
    /** Invoice builder overlay (#invOverlay). */
    invoice: InvoiceDraft | null;
    /** Invoice document viewer (#invViewOverlay): invoice id. */
    invoiceView: string | null;
    /** "Suggest a merchant" overlay (#merOverlay); `submitted` holds the business name after sending. */
    merchantForm: { role?: string; country?: string; submitted: string | null } | null;
    previewModal: PreviewState | null;
    /** Marketplace "Place order" overlay (#p2pBuyOverlay, legacy p2pBuy). `rev` counts full redraws. */
    p2pBuy: { id: number; step: 1 | 2; qty: string; country: string; city: string; address: string; errors: Record<string, string>; rev: number } | null;
    /**
     * Dispute Management Centre (#dcOverlay), null when closed. The filter and open case stay between
     * openings (legacy dcFilter / dcOpenId); `rev` counts body redraws, `top` scroll-to-top requests.
     */
    disputeCentre: { open: boolean; filter: string; openId: number | null; rev: number; top: number };
    /** Enterprise feature request form (#entRequestOverlay). `n` counts openings (each opens a fresh form). */
    entRequest: { title: string; n: number; received: boolean } | null;
  };
}

export type AdminTab = "disputes" | "tickets" | "merchants" | "sellers" | "enterprise";

export const WALLET_DEFAULTS: Record<WalletAsset, number> = { usdc: 22000, ngn: 1250000, usd: 500, ghs: 2000, kes: 10000 };
export const WALLET_BASE_RATES: Record<WalletAsset, number> = { usdc: 1, usd: 1, ngn: 1 / 1550, ghs: 1 / 15.5, kes: 1 / 135 };
export const WALLET_ASSET_LABELS: Record<WalletAsset, string> = { usdc: "USDC", usd: "USD", ngn: "NGN", ghs: "GHS", kes: "KES" };

/** Daily digest sections (v51, 7311-7319). */
export const DIGEST_ITEMS = [
  { k: "moves", label: "Weekly price moves", on: true },
  { k: "alerts", label: "Your price alerts", on: true },
  { k: "market", label: "Market conditions and volatility", on: true },
  { k: "weather", label: "Weather watch by origin", on: false },
  { k: "compliance", label: "Compliance and tariff changes", on: false },
  { k: "routes", label: "Best trade route this week", on: false },
  { k: "orders", label: "Orders and invoices", on: false },
];

function initialState(): AppState {
  return {
    hydrated: false,
    email: null,
    plan: "free",
    darkMode: false,
    currentProduct: "maize",
    currentUnit: "kg",
    currency: "USD",
    currentChart: "historical",
    products: structuredClone(PRODUCTS_INITIAL),
    priceTick: 0,
    heavyTick: 0,
    oraclePrice: null,
    wallet: {
      balances: { ...WALLET_DEFAULTS },
      activity: [],
      rates: { ...WALLET_BASE_RATES },
      hidden: false,
      address: "",
    },
    syntheticPositions: [],
    syntheticSeq: 0,
    trades: [],
    positions: [],
    synMessage: null,
    watchlist: [],
    priceAlerts: [],
    alertChannel: { channel: "whatsapp", phone: "", connected: false },
    digest: { items: DIGEST_ITEMS.map((i) => ({ k: i.k, on: i.on })), custom: [] },
    alertSent: [],
    userMerchants: [],
    approvedMerchants: [],
    merchantSuggestions: [],
    invoices: [],
    intel: { sort: "margin", open: {}, compAll: false, optsExAll: false, optsImAll: false, wxAll: false },
    merchantFilter: { country: "routes", role: "all", q: "", lane: null, all: false, rev: 0 },
    p2p: { listings: P2P_LISTINGS.map((l) => ({ ...l })), offers: P2P_OFFERS.map((o) => ({ ...o })), orders: [], mode: "buy", orderView: "buyer", verification: {}, listingFormOpen: false, ordersRev: 0 },
    terminal: { initialized: false, items: [], seq: 0, history: [], archive: [], busy: false, scroll: 0, focus: 0 },
    collateral: {
      values: { collateralCommodity: "maize", collateralQty: "500", collateralDiscount: "5", collateralHaircut: "20" },
      result: null,
    },
    // The page's tonne defaults (100 t, 45 / 2 / 8 USD per tonne) as the original converted them to kg at load.
    margin: {
      values: {
        marginCommodity: "maize",
        marginQty: "100000",
        marginBuyPrice: "",
        marginTransport: "0.045",
        marginStorage: "0.002",
        marginInsurance: "1.5",
        marginTaxes: "0.008",
        marginLoss: "3",
        marginSellPrice: "",
      },
      result: null,
    },
    forms: {},
    toasts: [],
    ui: {
      walletOpen: false,
      walletAction: null,
      tx: null,
      walkthrough: "closed",
      admin: null,
      support: null,
      adminRev: 0,
      supportRev: 0,
      avatar: null,
      countryModal: null,
      phoneMessage: null,
      digestOpen: false,
      invoice: null,
      invoiceView: null,
      merchantForm: null,
      previewModal: null,
      p2pBuy: null,
      disputeCentre: { open: false, filter: "All", openId: null, rev: 0, top: 0 },
      entRequest: null,
    },
  };
}

export const appStore = createStore<AppState>(initialState());

/** Subscribe to a slice of app state. */
export function useApp<S>(selector: (s: AppState) => S): S {
  return useStoreSelector(appStore, selector);
}

export const getState = () => appStore.get();
export const setState = appStore.set;
