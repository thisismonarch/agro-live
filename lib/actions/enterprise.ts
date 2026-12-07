/**
 * Enterprise page: Collateral Valuation Calculator (legacy updateCollateralCalc 5322-5358) and the
 * per-feature request forms behind "Request" (v62 8199-8245; v57Request's support-ticket version is
 * superseded). Requests are saved for the admin dashboard's "Enterprise requests" tab.
 */
import { CURRENCY_SYMBOLS, EXCHANGE_RATES, TONNE_DISCOUNT } from "../format";
import { getState, setState, type CollateralField } from "../store";
import { setUi } from "./core";
import { registerCurrencyHook } from "./runtime-hooks";

// ---------------------------------------------------------------- collateral calculator
export function setCollateralField(field: CollateralField, value: string) {
  setState((s) =>
    s.collateral.values[field] === value ? {} : { collateral: { ...s.collateral, values: { ...s.collateral.values, [field]: value } } },
  );
}

/** Like the original, results are written on "Calculate" or a committed change, then stay as written. */
const group = (n: number, digits: number) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function collateralCalc() {
  const s = getState();
  const v = s.collateral.values;
  const qty = parseFloat(v.collateralQty) || 0;
  const gradeDiscount = parseFloat(v.collateralDiscount) || 0;
  const volatilityHaircut = parseFloat(v.collateralHaircut) || 0;
  if (!qty || qty <= 0) return;
  const product = (s.products as Record<string, { pricePerKg: number } | undefined>)[v.collateralCommodity];
  if (!product) return;

  // Market price per tonne (convert from per kg)
  const pricePerTonne = product.pricePerKg * 1000 * TONNE_DISCOUNT;
  const marketValue = pricePerTonne * qty;
  const gradeAdjustedValue = marketValue * (1 - gradeDiscount / 100);
  // Volatility haircut (loanable = gross after grade discount)
  const loanableGross = gradeAdjustedValue;
  const loanableNet = loanableGross * (1 - volatilityHaircut / 100);
  const sym = CURRENCY_SYMBOLS[s.currency];
  const rate = EXCHANGE_RATES[s.currency];
  setState({
    collateral: {
      values: v,
      result: {
        // Fixed G24: the original had no thousands separators here.
        market: `${sym}${group(pricePerTonne * rate, 2)}/t`,
        grade: `${sym}${group(pricePerTonne * (1 - gradeDiscount / 100) * rate, 2)}/t`,
        gross: `${sym}${group(loanableGross * rate, 0)}`,
        net: `${sym}${group(loanableNet * rate, 0)}`,
      },
    },
  });
}
// Fixed G22: a currency change now recalculates a valuation already shown.
registerCurrencyHook(() => {
  if (getState().collateral.result) collateralCalc();
});

// ---------------------------------------------------------------- feature requests
export const ENT_REQUESTS_KEY = "agrofixEnterpriseRequests";

export interface EntRequestField {
  n: string;
  l: string;
  t: "number" | "select" | "text" | "email";
  /** Select options; "commodities" = every commodity name. */
  o?: string[] | "commodities";
  ph?: string;
}

export const ENT_FEATURES: Record<string, { intro: string; fields: EntRequestField[]; ack: string }> = {
  "Team seats and roles": {
    intro: "Tell us how many people need access and what they do. We will set up the roles.",
    fields: [
      { n: "seats", l: "Number of seats", t: "number" },
      { n: "roles", l: "Roles needed", t: "select", o: ["Buyer", "Seller", "Finance", "Read-only", "Mixed"] },
      { n: "company", l: "Company name", t: "text" },
      { n: "contact", l: "Contact email", t: "email" },
    ],
    ack: "We will set up your team seats and roles.",
  },
  "Contract and forward buying": {
    intro: "Describe the volume you want to buy forward. We will send it to verified exporters.",
    fields: [
      { n: "commodity", l: "Commodity", t: "select", o: "commodities" },
      { n: "volume", l: "Volume (tonnes)", t: "number" },
      { n: "window", l: "Delivery window", t: "text", ph: "e.g. Mar–May 2027" },
      { n: "pricing", l: "Pricing", t: "select", o: ["Fixed price", "Forward price", "Open to offers"] },
      { n: "origin", l: "Preferred origin (optional)", t: "text" },
    ],
    ack: "We will source quotes from verified exporters for this contract.",
  },
  "Warehouse receipts and inventory finance": {
    intro: "Tell us about the stock you hold in a warehouse and the finance you need against it.",
    fields: [
      { n: "commodity", l: "Commodity", t: "select", o: "commodities" },
      { n: "receipt", l: "Warehouse receipt volume (tonnes)", t: "number" },
      { n: "warehouse", l: "Warehouse location", t: "text" },
      { n: "finance", l: "Finance amount requested (USD)", t: "number" },
      { n: "term", l: "Term", t: "select", o: ["30 days", "60 days", "90 days", "Longer"] },
    ],
    ack: "Our finance team will review the receipts and contact you about the facility.",
  },
  "EUDR traceability reports": {
    intro: "Tell us the commodity and origins, and we will prepare plot-to-shipment traceability packs.",
    fields: [
      { n: "commodity", l: "Commodity", t: "select", o: "commodities" },
      { n: "origins", l: "Origin countries", t: "text", ph: "e.g. Ghana, Côte d’Ivoire" },
      { n: "plots", l: "Number of farms or plots", t: "number" },
      { n: "period", l: "Reporting period", t: "text", ph: "e.g. 2026 season" },
      { n: "market", l: "Destination market", t: "select", o: ["European Union", "Other"] },
    ],
    ack: "A traceability specialist will confirm the data needed for your report.",
  },
  "Supplier scorecards": {
    intro: "Name the suppliers you want scored. We will report delivery reliability, quality and compliance history.",
    fields: [
      { n: "suppliers", l: "Suppliers to score", t: "text", ph: "Names, separated by commas" },
      { n: "commodities", l: "Commodities", t: "select", o: "commodities" },
      { n: "period", l: "Period to cover", t: "select", o: ["Last 6 months", "Last 12 months", "Since onboarding"] },
    ],
    ack: "Your supplier scorecards will be prepared from the Agrofix record.",
  },
  "ERP and API integration": {
    intro: "Tell us which system you use and what should connect to it.",
    fields: [
      { n: "erp", l: "ERP or system", t: "select", o: ["SAP", "Oracle", "Microsoft Dynamics", "Sage", "Other or custom"] },
      { n: "scope", l: "What to connect", t: "select", o: ["Prices only", "Orders and deliveries", "Invoices", "All of the above"] },
      { n: "tech", l: "Technical contact", t: "email" },
    ],
    ack: "Our integrations team will contact your technical contact.",
  },
  "Custom market reports": {
    intro: "Describe the report you want. We will schedule it for you.",
    fields: [
      { n: "commodities", l: "Commodities", t: "select", o: "commodities" },
      { n: "countries", l: "Countries of interest", t: "text" },
      { n: "frequency", l: "Frequency", t: "select", o: ["Weekly", "Monthly", "Quarterly"] },
      { n: "metrics", l: "What the report should cover", t: "text", ph: "e.g. prices, supply, spread, routes" },
    ],
    ack: "We will set up the report schedule and confirm the first delivery date.",
  },
  "Dedicated analyst and SLA support": {
    intro: "Tell us how you want to work with a dedicated analyst and the response times you need.",
    fields: [
      { n: "team", l: "Team size", t: "number" },
      { n: "hours", l: "Preferred contact hours", t: "text", ph: "e.g. 9:00–17:00 WAT" },
      { n: "urgency", l: "Typical urgency", t: "select", o: ["Standard (2 business days)", "Priority (same day)", "Critical (within hours)"] },
      { n: "scope", l: "Scope of work", t: "text" },
    ],
    ack: "An account manager will propose an analyst and an SLA for your team.",
  },
};

export interface EntRequest {
  id: string;
  feature: string;
  details: Record<string, string>;
  submittedAt: string;
  status?: string;
  completedAt?: string;
}

export function loadEntRequests(): EntRequest[] {
  try {
    return JSON.parse(localStorage.getItem(ENT_REQUESTS_KEY) || "[]");
  } catch {
    return [];
  }
}

export function openEntRequest(title: string) {
  if (!ENT_FEATURES[title]) return;
  const n = (getState().ui.entRequest?.n ?? 0) + 1;
  setUi({ entRequest: { title, n, received: false } });
}

export function closeEntRequest() {
  setUi({ entRequest: null });
}

export function submitEntRequest(title: string, details: Record<string, string>) {
  const all = loadEntRequests();
  all.unshift({ id: "r-" + Date.now(), feature: title, details, submittedAt: new Date().toLocaleString() });
  localStorage.setItem(ENT_REQUESTS_KEY, JSON.stringify(all));
  const cur = getState().ui.entRequest;
  if (cur) setUi({ entRequest: { ...cur, received: true } });
}
