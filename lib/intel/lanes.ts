"use client";
/**
 * The v48 lane model (legacy/index.html 6761-6898) with the v49 formatting (7133-7146).
 * One lane list per commodity drives Route breakdown, Trade options, Compliance, the merchant
 * popups and the invoice builder. Country prices don't tick, so lanes only change with the commodity.
 */
import type { Products, ProductKey, TradeRoute, ComplianceRule, CountryData } from "../data/types";
import { appStore, getState } from "../store";
import { TR_SEED, type Merchant } from "./merchants";

const V48_COORD: Record<string, [number, number]> = {
  USA: [39.8, -98.6], Brazil: [-14.2, -51.9], China: [35.9, 104.2], Egypt: [26.8, 30.8], India: [20.6, 79.0], Mexico: [23.6, -102.6],
  Indonesia: [-0.8, 113.9], Nigeria: [9.1, 8.7], "South Africa": [-30.6, 22.9], Canada: [56.1, -106.3], Ukraine: [48.4, 31.2],
  Russia: [61.5, 105.3], Thailand: [15.9, 100.9], Vietnam: [14.1, 108.3], Philippines: [12.9, 121.8], Argentina: [-38.4, -63.6],
  EU: [50.5, 9.5], Australia: [-25.3, 133.8], Turkey: [38.9, 35.2], Pakistan: [30.4, 69.3], Japan: [36.2, 138.3],
  Bangladesh: [23.7, 90.4], Myanmar: [21.9, 95.9], Cambodia: [12.6, 104.9], Laos: [19.9, 102.5], "South Korea": [35.9, 127.8],
  "Ivory Coast": [7.5, -5.5], "Cote d Ivoire": [7.5, -5.5], Ghana: [7.9, -1.0], Cameroon: [7.4, 12.4], Ecuador: [-1.8, -78.2],
  Peru: [-9.2, -75.0], "Dominican Republic": [18.7, -70.2], Mali: [17.6, -4.0], Togo: [8.6, 0.8], "Sierra Leone": [8.5, -11.8],
  Vanuatu: [-15.4, 166.9], "Papua New Guinea": [-6.3, 144.0], Haiti: [19.0, -72.3], Colombia: [4.6, -74.1], Ethiopia: [9.1, 40.5],
  Honduras: [15.2, -86.2], Uganda: [1.4, 32.3], Guatemala: [15.8, -90.2], Kenya: [-0.0, 37.9], Tanzania: [-6.4, 34.9],
  Malaysia: [4.2, 101.98], Benin: [9.3, 2.3], "Solomon Islands": [-9.6, 160.2], Liberia: [6.4, -9.4], Paraguay: [-23.4, -58.4],
  Bolivia: [-16.3, -63.6], Senegal: [14.5, -14.5], Mozambique: [-18.7, 35.5], Malawi: [-13.3, 34.3], Madagascar: [-18.8, 46.9],
  Zambia: [-13.1, 27.8], Netherlands: [52.1, 5.3], Belgium: [50.5, 4.5], Germany: [51.2, 10.4],
};

/** Indicative export levies (demo assumptions). Anything not listed is 0% and labelled that way. */
const V48_EXPORT_LEVY: Record<string, Partial<Record<ProductKey, number>>> = {
  Argentina: { maize: 9.5, wheat: 9.5, soybean: 9.5 },
  Russia: { wheat: 10, maize: 10 },
  Indonesia: { palm: 10 },
};

const V48_TYPICAL_REQ: Record<ProductKey, string> = {
  maize: "Phytosanitary certificate · aflatoxin test · GMO labelling where required",
  wheat: "Phytosanitary certificate · mycotoxin (DON) limits · quality certificate",
  rice: "Phytosanitary certificate · pesticide residue limits · quarantine clearance",
  cocoa: "Residue limits · traceability and deforestation-free proof (EU) · origin certificate",
  coffee: "Phytosanitary certificate · ochratoxin test · origin certificate",
  palm: "Sustainability certification (RSPO) · deforestation-free proof (EU) · FFA limits",
  soybean: "Phytosanitary certificate · GMO disclosure · residue limits",
  cassava: "Phytosanitary certificate · cyanide (HCN) limits · quarantine clearance",
};

export interface Requirement {
  text: string;
  src: string;
}

export interface Lane {
  key: ProductKey;
  from: string;
  to: string;
  mode: string;
  /** USD per tonne */
  freight: number;
  freightSrc: "listed" | "estimated";
  days: number;
  transit: string;
  levy: number;
  levySrc: string;
  levyAmt: number;
  tariff: number;
  tariffSrc: string;
  impDuty: number;
  /** USD per tonne */
  origin: number;
  dest: number;
  landed: number;
  margin: number;
  marginPct: number;
  status: string;
  exportReq: Requirement;
  importReq: Requirement;
  listed: boolean;
}

export interface CountryScore {
  c: string;
  d: CountryData;
  score: number;
}

function v48Km(a: string, b: string): number | null {
  const A = V48_COORD[a];
  const B = V48_COORD[b];
  if (!A || !B) return null;
  const r = (x: number) => (x * Math.PI) / 180;
  const dLa = r(B[0] - A[0]);
  const dLo = r(B[1] - A[1]);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(A[0])) * Math.cos(r(B[0])) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.3; // 1.3 = routing factor over great-circle distance
}

/** Used only where the demo lists no freight: bulk sea USD 22 + 0.0022/t per km, road USD 4 + 0.012/t per km. */
function v48FreightEst(from: string, to: string, mode: string): { usd: number | null; days: number | null } {
  const km = v48Km(from, to);
  if (km === null) return { usd: null, days: null };
  const road = mode === "Road";
  return { usd: Math.round(road ? 4 + 0.012 * km : 22 + 0.0022 * km), days: Math.max(1, Math.round(road ? 1 + km / 500 : 3 + km / 550)) };
}

function v48Norm(arr: number[], x: number) {
  const mn = Math.min(...arr);
  const mx = Math.max(...arr);
  return mx === mn ? 0 : (x - mn) / (mx - mn);
}

export function topExporters(products: Products, key: ProductKey, n: number): CountryScore[] {
  const rows = Object.entries(products[key].countries);
  const vol = rows.map(([, d]) => d.volume);
  const pr = rows.map(([, d]) => d.price);
  return rows
    .map(([c, d]) => ({ c, d, score: Math.round(100 * (0.5 * v48Norm(vol, d.volume) + 0.5 * (1 - v48Norm(pr, d.price)))) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

export function topImporters(products: Products, key: ProductKey, n: number): CountryScore[] {
  const rows = Object.entries(products[key].countries);
  const pr = rows.map(([, d]) => d.price);
  const ch = rows.map(([, d]) => d.change || 0);
  return rows
    .map(([c, d]) => ({ c, d, score: Math.round(100 * (0.7 * v48Norm(pr, d.price) + 0.3 * v48Norm(ch, d.change || 0))) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

export function buildLane(
  products: Products,
  key: ProductKey,
  from: string,
  to: string,
  listedRow: ComplianceRule | undefined,
  routeRow: TradeRoute | null,
): Lane | null {
  const p = products[key];
  const pf = p.countries[from]?.price;
  const pt = p.countries[to]?.price;
  if (pf == null || pt == null) return null;
  const origin = pf * 1000;
  const dest = pt * 1000;
  const est = v48FreightEst(from, to, routeRow ? routeRow.mode : "Vessel");
  const freight = (routeRow ? routeRow.freight : est.usd) as number;
  const freightSrc = routeRow ? "listed" : "estimated";
  const days = (routeRow ? parseInt(routeRow.transit) || est.days : est.days) as number;
  const transit = routeRow ? routeRow.transit : `${days} days (est.)`;
  const levyTable = V48_EXPORT_LEVY[from]?.[key];
  const levy = levyTable != null ? levyTable : 0;
  const levySrc = levyTable != null ? "indicative" : "none assumed";
  let tariff: number;
  let tariffSrc: string;
  if (listedRow) {
    tariff = parseFloat(listedRow.tariff) || 0;
    tariffSrc = "listed";
  } else {
    const into = (p.compliance || []).filter((c) => c.to === to);
    tariff = into.length ? into.reduce((a, c) => a + (parseFloat(c.tariff) || 0), 0) / into.length : 5;
    tariffSrc = into.length ? "avg. of listed imports" : "default";
  }
  const levyAmt = (origin * levy) / 100;
  const impDuty = ((origin + freight) * tariff) / 100;
  const landed = origin + levyAmt + freight + impDuty;
  const margin = dest - landed;
  const fromRows = (p.compliance || []).filter((c) => c.from === from);
  const toRows = (p.compliance || []).filter((c) => c.to === to);
  const exRow = listedRow || fromRows[0];
  const imRow = listedRow || toRows[0];
  const typical = V48_TYPICAL_REQ[key] || "Check with the national authority";
  return {
    key,
    from,
    to,
    mode: routeRow ? routeRow.mode : "Vessel",
    freight,
    freightSrc,
    days,
    transit,
    levy,
    levySrc,
    levyAmt,
    tariff,
    tariffSrc,
    impDuty,
    origin,
    dest,
    landed,
    margin,
    marginPct: landed ? (margin / landed) * 100 : 0,
    status: listedRow ? listedRow.status : "No demo record",
    exportReq: exRow ? { text: exRow.rules, src: listedRow ? "listed for this lane" : "listed for origin" } : { text: typical, src: "typical" },
    importReq: imRow ? { text: imRow.rules, src: listedRow ? "listed for this lane" : "listed for destination" } : { text: typical, src: "typical" },
    listed: !!routeRow,
  };
}

/**
 * The legacy page kept one cached lane list (for the last commodity asked for). Invoicing a merchant
 * whose country has no lane appends a lane to that list until the commodity changes.
 */
let laneCache: { key: ProductKey | null; lanes: Lane[] } = { key: null, lanes: [] };

export function getLanes(key: ProductKey): Lane[] {
  if (laneCache.key === key) return laneCache.lanes;
  const products = getState().products;
  const p = products[key];
  const out: Lane[] = [];
  const seen = new Set<string>();
  const add = (from: string, to: string, routeRow: TradeRoute | null) => {
    const id = from + ">" + to;
    if (from === to || seen.has(id)) return;
    seen.add(id);
    const comp = (p.compliance || []).find((c) => c.from === from && c.to === to);
    const l = buildLane(products, key, from, to, comp, routeRow);
    if (l) out.push(l);
  };
  p.routes.forEach((r) => add(r.from, r.to, r));
  const ex = topExporters(products, key, 5).map((x) => x.c);
  const im = topImporters(products, key, 5).map((x) => x.c);
  ex.forEach((f) => im.forEach((t) => add(f, t, null)));
  laneCache = { key, lanes: out };
  return out;
}

/** Every product switch re-read the lanes for the new commodity (the dashboard refresh did this). */
if (typeof window !== "undefined") {
  let last = getState().currentProduct;
  appStore.subscribe(() => {
    const k = getState().currentProduct;
    if (k !== last) {
      last = k;
      getLanes(k);
    }
  });
}

export const rankedLanes = (lanes: Lane[]) => [...lanes].sort((a, b) => b.marginPct - a.marginPct);

export function sortedLanes(lanes: Lane[], sort: string) {
  const by = (
    {
      margin: (a: Lane, b: Lane) => b.marginPct - a.marginPct,
      landed: (a: Lane, b: Lane) => a.landed - b.landed,
      freight: (a: Lane, b: Lane) => a.freight - b.freight,
      transit: (a: Lane, b: Lane) => a.days - b.days,
    } as Record<string, (a: Lane, b: Lane) => number>
  )[sort];
  return [...lanes].sort(by);
}

export function laneCountries(key: ProductKey) {
  const s = new Set<string>();
  getLanes(key).forEach((l) => {
    s.add(l.from);
    s.add(l.to);
  });
  return [...s];
}

/** All merchants: sample registry + user-added + admin-approved suggestions (v56Directory). */
export function allMerchants(s = getState()): Merchant[] {
  return TR_SEED.concat(s.userMerchants, s.approvedMerchants);
}

export function findMerchant(id: string, s = getState()) {
  return allMerchants(s).find((m) => m.id === id);
}

export function laneMerchants(l: { from: string; to: string }, merchants: Merchant[]) {
  return {
    exp: merchants.filter((m) => m.country === l.from && (m.role === "export" || m.role === "both")),
    imp: merchants.filter((m) => m.country === l.to && (m.role === "import" || m.role === "both")),
  };
}

export function partyList(country: string, side: "export" | "import", merchants: Merchant[]) {
  return merchants.filter((m) => m.country === country && (m.role === side || m.role === "both"));
}

/** v49 money formats: v48Money = $x.xx, v49Kg = $ per kg from $ per tonne. */
export const v48Money = (v: number) => "$" + Number(v || 0).toFixed(2);
export const v49Kg = (v: number) => "$" + (Number(v || 0) / 1000).toFixed(3);
export const isEstimateTag = (tag: string) =>
  tag === "estimated" || tag === "indicative" || tag === "default" || tag === "avg. of listed imports" || tag === "none assumed";

/** Deterministic hash for the synthetic weather cards (v50Hash). */
export const v50Hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
