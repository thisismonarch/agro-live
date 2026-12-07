/**
 * Merchant directory and invoice register data (legacy/index.html 5916-5940, v56 7529-7605).
 * The sample registry is generated, user records live in localStorage under the original keys.
 */
import type { ProductKey } from "../data/types";

export type MerchantRole = "export" | "import" | "both";

export interface Merchant {
  id: string;
  name: string;
  country: string;
  role: MerchantRole | string;
  reg?: string;
  tax?: string;
  licence?: string;
  address?: string;
  port?: string;
  email?: string;
  verified?: boolean;
  verifiedAt?: string;
  source?: string;
}

export interface Invoice {
  id: string;
  createdAt: string;
  dueAt: string;
  issuedAt?: string;
  paidAt?: string;
  product: ProductKey;
  commodity: string;
  hs: string;
  route: { from: string; to: string; mode: string; transit: string; freight: number };
  exportReq?: string;
  importReq?: string;
  exportLevy?: number;
  rule: string;
  ruleStatus: string;
  tariff: number;
  qty: number;
  unitPrice: number;
  incoterm: string;
  terms: string;
  goods: number;
  freight: number;
  insurance: number;
  total: number;
  duty: number;
  exporter: Merchant;
  importer: Merchant;
  status: "Issued" | "Draft" | "Paid" | string;
}

/** "Suggest a merchant" submissions waiting for the admin review (v56). */
export interface MerchantSuggestion {
  id: string;
  status: string;
  submittedAt: string;
  name: string;
  country: string;
  role: string;
  reg: string;
  tin: string;
  address: string;
  contact: string;
  products: string;
  docs: string;
}

export const TR_COUNTRIES: Record<string, [string, string]> = {
  USA: ["US", "New Orleans"],
  China: ["CN", "Qingdao"],
  Brazil: ["BR", "Santos"],
  Egypt: ["EG", "Alexandria"],
  Argentina: ["AR", "Rosario"],
  India: ["IN", "Mundra"],
  Russia: ["RU", "Novorossiysk"],
  Turkey: ["TR", "Mersin"],
  Ukraine: ["UA", "Odesa"],
  Philippines: ["PH", "Manila"],
  Thailand: ["TH", "Laem Chabang"],
  Japan: ["JP", "Yokohama"],
  Vietnam: ["VN", "Hai Phong"],
  "Ivory Coast": ["CI", "Abidjan"],
  Netherlands: ["NL", "Rotterdam"],
  Ghana: ["GH", "Tema"],
  Belgium: ["BE", "Antwerp"],
  Indonesia: ["ID", "Tanjung Priok"],
  Colombia: ["CO", "Cartagena"],
  Germany: ["DE", "Hamburg"],
  Canada: ["CA", "Vancouver"],
  Malaysia: ["MY", "Port Klang"],
  Nigeria: ["NG", "Apapa, Lagos"],
  EU: ["EU", "Rotterdam"],
  "South Africa": ["ZA", "Durban"],
  Mexico: ["MX", "Veracruz"],
  Kenya: ["KE", "Mombasa"],
};

export const TR_HS: Record<ProductKey, string> = {
  maize: "1005.90",
  wheat: "1001.99",
  rice: "1006.30",
  cocoa: "1801.00",
  coffee: "0901.11",
  palm: "1511.10",
  soybean: "1201.90",
  cassava: "0714.10",
};

export const TR_MER_KEY = "agrofix_merchants_v1";
export const TR_INV_KEY = "agrofix_invoices_v1";
export const APPROVED_MERCHANTS_KEY = "agrofixApprovedMerchants";
export const SUGGESTIONS_KEY = "agrofixMerchantSuggestions";

/** Placeholder exporters/importers, three per country (legacy TR_SEED). */
export const TR_SEED: Merchant[] = (() => {
  const A = ["Harvest", "Meridian", "Summit", "Delta", "Coastal", "Prime", "Savanna", "Atlas"];
  const out: Merchant[] = [];
  Object.entries(TR_COUNTRIES).forEach(([c, [cc, port]], ci) => {
    const h = (n: number) => String(1000 + ((ci * 37 + n * 91 + 7) % 9000));
    const base = (suffix: string, role: MerchantRole, nm: string, pre: string, verified: boolean) =>
      out.push({
        id: `s-${cc}-${suffix}`,
        name: nm,
        country: c,
        role,
        reg: `REG-${cc}-${h(1 + suffix.length)}`,
        tax: `TIN-${cc}-${h(2)}`,
        licence: `${pre}-${cc}-${h(4 + suffix.length)}`,
        address: `Plot ${10 + ci}, Port Industrial Zone, ${port}, ${c}`,
        port,
        email: `${role === "import" ? "imports" : "exports"}@${A[ci % 8].toLowerCase()}-${cc.toLowerCase()}.example`,
        verified,
        source: "Sample registry",
      });
    base("x", "export", `${c} ${A[ci % 8]} Agri Exports Ltd`, "EXL", true);
    base("i", "import", `${c} ${A[(ci + 3) % 8]} Grain Importers Ltd`, "IML", true);
    base("b", "both", `${c} ${A[(ci + 5) % 8]} Commodity Trading Co.`, "ETL", ci % 2 === 0);
  });
  return out;
})();

export const trUSD = (n: number) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const trDate = (d: string | number | Date) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
export const trRoleLabel = (r: string) => (r === "export" ? "Exporter" : r === "import" ? "Importer" : "Exporter & importer");

export function trLoad<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
}

export function trSave(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch (e) {
    console.warn("Could not save", key, e);
  }
}
