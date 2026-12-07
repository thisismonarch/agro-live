/**
 * Terminal answer engine, as the browser ends up running it:
 *  - v61 generateTerminalResponse (memory and references, legacy 8150-8197)
 *  - v63 wrapper around v61Core (invest/outlook answers, short answer on overviews, 8317-8361)
 *  - v60/v61 v61Core (intents in priority order with the plan each needs, 7948-8126)
 *  - v29 helpers: commodity/country detection, follow-up questions (6564-6584)
 * Answers are plain text with **bold**, "- " lists and blank-line paragraphs (rendered by TerminalText).
 */
import { allMerchants } from "../intel/lanes";
import { SYNTH_LIMITS } from "../ledger";
import { formatUnitPrice } from "../format";
import type { Plan, Product, ProductKey } from "../data/types";
import { getState } from "../store";

type Row = [string, Product["countries"][string]];

/** terminalContext: what the conversation is about (reset by "New chat"). */
export const terminalContext: { commodity: string | null; country: string | null; intent: string | null } = {
  commodity: null,
  country: null,
  intent: null,
};
export function resetTerminalContext() {
  terminalContext.commodity = null;
  terminalContext.country = null;
  terminalContext.intent = null;
}

const products = () => getState().products as Record<string, Product | undefined>;
const currentProduct = () => getState().currentProduct as string;

// ---------------------------------------------------------------- entitlement (terminalGetEntitlement)
const TIER_LABEL: Record<Plan, string> = { free: "Free", pro: "Pro", trader: "Trader", enterprise: "Enterprise" };
export const terminalPlan = (): Plan => getState().plan;
export const terminalTierLabel = (tier: Plan = terminalPlan()) => TIER_LABEL[tier] || "Free";
/** refreshTerminalTier (6682-6688); the demo has no connected account. */
export const terminalTierBadge = (tier: Plan) => (tier === "free" ? "Free preview — account tier not connected" : `${terminalTierLabel(tier)} access (demo plan)`);

// ---------------------------------------------------------------- v29 helpers
export function terminalFollowups(intent: string | null, commodity: string | null): string[] {
  const name = (commodity && products()[commodity]?.name) || "this commodity";
  if (intent === "compare") return [`Estimate a purchase of 20 tonnes of ${name}`, `What risks should I monitor for ${name}?`];
  if (intent === "cost") return [`Compare ${name} prices by country`, `What additional costs should I include?`];
  if (intent === "risk") return [`Compare ${name} across markets`, `Show the available supply and weather context for ${name}`];
  return [`Compare ${name} across markets`, `What risks could affect ${name}?`, `Estimate the cost of 20 tonnes of ${name}`];
}

function detectCommodity(query: string): string | null {
  const all = products();
  const aliases: Record<string, string[]> = { soybean: ["soybeans", "soy bean", "soya"], palm_oil: ["palm oil"], cocoa: ["cocoa"], maize: ["corn"], rice: ["paddy rice"] };
  for (const key of Object.keys(all)) {
    const name = (all[key]?.name || key).toLowerCase();
    const terms = [key.toLowerCase(), name, ...(aliases[key] || [])];
    if (terms.some((term) => term && new RegExp("(^|\\W)" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(\\W|$)", "i").test(query))) return key;
  }
  return null;
}

function detectCountry(query: string, countries: Record<string, unknown> | undefined): string | null {
  const list = Object.keys(countries || {}).sort((a, b) => b.length - a.length);
  return list.find((country) => query.includes(country.toLowerCase())) || null;
}

// ---------------------------------------------------------------- v60 intents
const RANK: Record<Plan, number> = { free: 0, pro: 1, trader: 2, enterprise: 3 };
const PLAN_NAME: Record<Plan, string> = { free: "the free plan", pro: "Overview (Pro)", trader: "Traders", enterprise: "Enterprise" };
const planOk = (user: Plan, req: Plan) => (RANK[user] ?? 0) >= RANK[req];

const INTENTS: [string, RegExp, Plan][] = [
  ["enterprise", /\b(eudr|deforestation|collateral|warehouse receipt|supplier concentration|concentration|multi[- ]?route|profitab\w*|enterprise)\b/i, "enterprise"],
  ["duty", /\b(tariff|duty|duties|levy|levies|import tax|customs)\b/i, "trader"],
  ["cost", /\b(landed|margin|freight|cost|costs|procure\w*|break.?even|how much|buy \d+|import \d+)\b/i, "trader"],
  ["holdings", /\b(my holdings?|my orders?|my deliver\w*|my stock|tonnes i (hold|own))\b/i, "trader"],
  ["synthetic", /\b(synthetic|oracle|order setup|leverage|position limit|initial margin|go long|go short)\b/i, "pro"],
  ["requirements", /\b(requirement\w*|certificat\w*|phytosanitary|documents?|rules|compliance|permit)\b/i, "pro"],
  ["merchant", /\b(merchants?|exporters?|importers?|who (sells|buys|can)|invoices?|invoice)\b/i, "pro"],
  ["route", /\b(routes?|lanes?|shipping|shipment|transit|ship to)\b/i, "pro"],
  ["weather", /\b(weather|rain\w*|drought|yield\w*|season\w*|climate|flood\w*)\b/i, "pro"],
  ["drivers", /\b(why|driver\w*|driving|moved|movement|rise|rising|fall|falling|rally|outlook|forecast|what to watch|risk\w*)\b/i, "pro"],
  ["share", /\b(market share|global share|supply share|share of supply|share)\b/i, "pro"],
  ["country_full", /\b(all countries|full (country )?analysis|every country|country analysis|\d+ countries|list all)\b/i, "pro"],
  ["alerts", /\b(alerts?|notify|notification\w*)\b/i, "pro"],
  ["exporters", /\b(export\w*|origins?|surplus|sell abroad|supplier countries)\b/i, "free"],
  ["importers", /\b(import\w*|destinations?|deficit|need from outside|buyers?)\b/i, "free"],
  ["price", /\b(price|prices|cheap\w*|lowest|best|spread|compare|where (to|should) buy|value)\b/i, "free"],
];
const money = (n: number) => {
  const s = getState();
  return formatUnitPrice(n, s.currency, s.currentUnit);
};
const vol = (n: unknown) => (Number(n) || 0).toLocaleString("en-US") + "k t";
const rowsOf = (p: Product): Row[] => Object.entries(p.countries || {}).filter(([, d]) => Number.isFinite(Number(d.price)));

function holdings() {
  return getState().p2p.orders.filter((x) => {
    const o = x as unknown as { stage?: number; status?: string; closed?: string };
    return (o.stage || 0) >= 4 || /completed|released|delivered/i.test(o.status || "") || o.closed === "released";
  });
}

function core61(userQuery: string): string {
  const user = terminalPlan();
  const q = String(userQuery || "");
  const detected = detectCommodity(q.toLowerCase());
  if (detected) terminalContext.commodity = detected;
  const key = detected || terminalContext.commodity || currentProduct() || "maize";
  const p = products()[key];
  if (!p) return "I can answer about the commodities in the Agrofix dataset. Which commodity would you like to explore?";
  const rows = rowsOf(p);
  const country = detectCountry(q.toLowerCase(), p.countries);
  if (country) terminalContext.country = country;
  const exp = rows.filter(([, d]) => d.status === "Surplus").sort((a, b) => a[1].price - b[1].price);
  const imp = rows.filter(([, d]) => d.status === "Deficit").sort((a, b) => b[1].price - a[1].price);
  const low = [...rows].sort((a, b) => a[1].price - b[1].price)[0];
  const high = [...rows].sort((a, b) => b[1].price - a[1].price)[0];
  const tot = rows.reduce((s, [, d]) => s + d.volume, 0);
  const lanes = p.routes || [];
  const comp = p.compliance || [];
  const I = p.intelligence || ({} as Product["intelligence"]);
  const intent = (INTENTS.find(([, re]) => re.test(q)) || ["overview", null, "free"])[0];
  const req = ((INTENTS.find(([id]) => id === intent) || [null, null, "free"])[2] || "free") as Plan;
  terminalContext.intent = intent;
  const gate = (ok: boolean, need: Plan) => (ok ? "" : `\n\nThe full answer is included with ${PLAN_NAME[need]}.`);
  const ok = planOk(user, req);
  const bestExp = exp[0];
  const bestImp = imp[0];
  const out: string[] = [];

  if (intent === "enterprise") {
    out.push(`**${p.name}: enterprise analysis**`);
    if (/eudr|deforestation/i.test(q)) {
      const e = comp.filter((c) => /eudr|deforest/i.test(c.rules));
      out.push(
        ok
          ? e.length
            ? e.map((c) => `- ${c.from} → ${c.to}: ${c.rules}`).join("\n")
            : "No EUDR rule is listed for this commodity in the data."
          : "EUDR traceability detail is an enterprise feature.",
      );
    } else {
      out.push(
        ok
          ? `- Largest supplier share: ${bestExp ? bestExp[0] : "—"} at ${rows.length ? (((exp[0]?.[1].volume || 0) / tot) * 100).toFixed(1) : "—"}% of tracked supply\n- Listed lanes: ${lanes.length}, best margin lane shown on Traders`
          : "Supplier concentration, collateral and multi-route profitability are enterprise features.",
      );
    }
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "duty") {
    const d = comp.map((c) => `- ${c.from} → ${c.to}: import duty ${c.tariff}`);
    out.push(`**${p.name}: tariffs**`);
    out.push(
      ok
        ? d.length
          ? d.join("\n")
          : "No tariff is listed for this commodity in the data."
        : `Import duty is charged by the destination on goods it imports. Listed lanes: ${comp.length}.`,
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "cost") {
    const lane = bestExp ? lanes.find((l) => l.from === bestExp[0]) : null;
    out.push(`**${p.name}: landed cost and margin**`);
    if (lane && bestExp) {
      const freight = Number(lane.freight) / 1000;
      const duty = comp.find((c) => c.from === lane.from && c.to === lane.to);
      const dut = duty ? parseFloat(duty.tariff) || 0 : null;
      const origin = bestExp[1].price;
      const landed = origin + freight + (dut !== null ? ((origin + freight) * dut) / 100 : 0);
      out.push(
        ok
          ? `- Origin ${bestExp[0]}: ${money(origin)}/kg\n- Freight on ${lane.from} → ${lane.to}: $${freight.toFixed(3)}/kg\n- Import duty: ${dut !== null ? dut + "%" : "not listed"}\n- Estimated landed cost: ${money(landed)}/kg`
          : `- Origin ${bestExp[0]}: ${money(origin)}/kg before freight and duty.`,
      );
    } else
      out.push(
        bestExp
          ? `No listed lane starts from ${bestExp[0]}, so landed cost cannot be calculated from the data. Origin price: ${money(bestExp[1].price)}/kg.`
          : "No listed lane is available to calculate landed cost for this commodity.",
      );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "holdings") {
    const h = holdings();
    out.push(`**Your holdings and orders**`);
    out.push(
      ok
        ? h.length
          ? `- ${h.length} completed order${h.length === 1 ? "" : "s"}\n- ${h.map((o) => `${o.commodity}: ${Number(o.quantity || 0).toLocaleString()} t`).join("\n- ")}`
          : "You have no completed physical orders yet. Buy from the Traders marketplace."
        : "Holdings and orders are part of Traders.",
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "synthetic") {
    const L = SYNTH_LIMITS;
    out.push(`**${p.name}: synthetic markets and order setup**`);
    out.push(
      ok
        ? `- Reference price: ${money(p.pricePerKg)}/kg, accepted within ±${(L.maxPriceDeviation * 100).toFixed(0)}%\n- Minimum order ${L.minQtyKg} kg, maximum net position ${L.maxNetPositionKg.toLocaleString()} kg\n- Maximum leverage ${L.maxLeverage}×\n- Spot order setup requires 10% initial margin`
        : `Synthetic limits and order setup are part of Market intelligence.`,
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "requirements") {
    out.push(`**${p.name}: requirements by lane**`);
    out.push(
      ok
        ? comp.length
          ? comp.map((c) => `- ${c.from} → ${c.to}: ${c.rules}`).join("\n")
          : "No specific rule is listed in the data. Check with the national authority."
        : `Lanes with listed requirements: ${comp.length}.`,
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "merchant") {
    const ms = allMerchants();
    const c = country || (bestExp ? bestExp[0] : null);
    const list = ms.filter((m) => !c || m.country === c);
    out.push(`**Merchants${c ? " in " + c : ""}**`);
    out.push(
      ok
        ? list.length
          ? list
              .slice(0, 10)
              .map((m) => `- ${m.name} (${m.role}${(m as { verified?: boolean }).verified ? ", verified" : ""})`)
              .join("\n")
          : "No approved merchant is listed for this country."
        : `${list.length} approved merchant${list.length === 1 ? "" : "s"} listed${c ? " in " + c : ""}.`,
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "route") {
    out.push(`**${p.name}: trade routes**`);
    out.push(
      ok
        ? lanes.length
          ? lanes.map((l) => `- ${l.from} → ${l.to}: freight $${Number(l.freight).toFixed(3)}/kg, ${l.transit}, saves ${l.savings}%`).join("\n")
          : "No listed lanes for this commodity."
        : bestExp
          ? `Best export origin: ${bestExp[0]} at ${money(bestExp[1].price)}/kg.`
          : "No surplus origin in the data.",
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "weather") {
    const w = Object.entries(p.weather || {});
    out.push(`**${p.name}: weather and yield**`);
    out.push(
      ok
        ? w.length
          ? w.map(([r, d]) => `- ${r}: ${d.condition}, yield ${d.yield >= 0 ? "+" : ""}${d.yield}%, risk ${d.risk}`).join("\n")
          : "No weather data for this commodity."
        : `Weather is available for ${w.length} region${w.length === 1 ? "" : "s"} in the data.`,
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "drivers") {
    out.push(`**${p.name}: what is moving prices**`);
    out.push(`${I.whatMoved || "No recent movement note."}`);
    out.push(
      ok
        ? `**Drivers to watch**\n${(I.keyRisks || []).map((r) => "- " + r).join("\n") || "- None listed"}\n\n${I.description || ""}`
        : `Drivers and watch items are part of Overview (Pro).`,
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "share") {
    out.push(`**${p.name}: share of supply**`);
    const sh = [...rows].sort((a, b) => b[1].volume - a[1].volume);
    out.push(
      ok
        ? sh.map(([c, d]) => `- ${c}: ${((d.volume / tot) * 100).toFixed(1)}% (${vol(d.volume)})`).join("\n")
        : `Largest origin: ${sh[0] ? sh[0][0] + " at " + ((sh[0][1].volume / tot) * 100).toFixed(1) + "%" : "—"}.`,
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "country_full") {
    out.push(`**${p.name}: country analysis**`);
    const all = [...rows].sort((a, b) => a[1].price - b[1].price);
    const shown = ok ? all : all.slice(0, 5);
    out.push(
      shown.map(([c, d]) => `- ${c}: ${money(d.price)}, ${vol(d.volume)}, ${d.status}, ${d.change >= 0 ? "+" : ""}${d.change}%`).join("\n") +
        (ok ? "" : `\n\nShowing 5 of ${all.length} countries.`),
    );
    return out.join("\n\n") + gate(ok, req);
  }
  if (intent === "alerts") {
    out.push(`**${p.name}: alerts**`);
    out.push(ok ? `Alerts notify you when a commodity moves beyond your threshold. Set them in Alerts on Overview.` : "Price alerts are part of Overview (Pro).");
    return out.join("\n\n") + gate(ok, req);
  }
  if (country && p.countries?.[country]) {
    const d = p.countries[country];
    out.push(`**${country} · ${p.name}**`);
    out.push(
      `- Price: ${money(d.price)}\n- Volume: ${vol(d.volume)}\n- Status: ${d.status}\n- Change: ${d.change >= 0 ? "+" : ""}${d.change}%\n- Year on year: ${d.yoy >= 0 ? "+" : ""}${d.yoy}%`,
    );
    return out.join("\n\n");
  }
  if (intent === "exporters") {
    out.push(`**Export origins for ${p.name}** (${exp.length} with a surplus)`);
    const list = ok ? exp : exp.slice(0, 5);
    out.push(list.length ? list.map(([c, d]) => `- ${c}: ${money(d.price)}, ${vol(d.volume)}`).join("\n") : "No surplus origin in the data.");
    if (!ok && exp.length > 5) out.push(`Showing 5 of ${exp.length}. ${gate(false, "pro")}`);
    return out.join("\n\n");
  }
  if (intent === "importers") {
    out.push(`**Import destinations for ${p.name}** (${imp.length} with a deficit)`);
    const list = ok ? imp : imp.slice(0, 5);
    out.push(list.length ? list.map(([c, d]) => `- ${c}: ${money(d.price)}, ${vol(d.volume)}`).join("\n") : "No deficit destination in the data.");
    if (!ok && imp.length > 5) out.push(`Showing 5 of ${imp.length}. ${gate(false, "pro")}`);
    return out.join("\n\n");
  }
  if (intent === "price") {
    out.push(`**${p.name}: price and where to buy**`);
    out.push(
      `- Reference price: ${money(p.pricePerKg)}/kg\n- Lowest price: ${low[0]} at ${money(low[1].price)}\n- Highest price: ${high[0]} at ${money(high[1].price)}\n- Spread: ${(((high[1].price - low[1].price) / low[1].price) * 100).toFixed(1)}%`,
    );
    if (bestExp) out.push(`Best export origin: ${bestExp[0]} (surplus, ${vol(bestExp[1].volume)}).`);
    if (bestImp) out.push(`Strongest import destination: ${bestImp[0]} (deficit, ${money(bestImp[1].price)}).`);
    return out.join("\n\n");
  }
  // general overview
  out.push(`**${p.name}: overview**`);
  out.push(`- Reference price: ${money(p.pricePerKg)}/kg\n- Origins tracked: ${rows.length} (${exp.length} surplus, ${imp.length} deficit)\n- Supply tracked: ${vol(tot)}`);
  out.push(
    `Ask about export origins, import destinations, prices, a country, or a route. Drivers, shares, weather, requirements, merchants and routes are in Overview (Pro) and higher.`,
  );
  return out.join("\n\n");
}

// ---------------------------------------------------------------- v63: outlook / invest questions
const INVEST =
  /\b(invest\w*|good (time|moment|idea) to (buy|sell|invest|trade|enter|export|import)|best time|is (it|this) (a )?good|should i (buy|sell|invest|trade|enter|export|import)|worth (it|buying|investing)|outlook|opportunit\w*|profitab\w*|bullish|bearish|will (the )?price (go|rise|fall|increase|drop)|where (is|are) (the )?prices? (going|heading))\b/i;

function signals(p: Product) {
  const rows = Object.entries(p.countries || {});
  const n = rows.length || 1;
  const deficit = rows.filter(([, d]) => d.status === "Deficit").length;
  const surplus = rows.filter(([, d]) => d.status === "Surplus").length;
  const avgChange = rows.reduce((s, [, d]) => s + (Number(d.change) || 0), 0) / n;
  const prices = rows.map(([, d]) => Number(d.price)).filter(Number.isFinite);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const spread = lo > 0 ? ((hi - lo) / lo) * 100 : 0;
  const risks = (p.intelligence?.keyRisks || []).length;
  let score = 0;
  if (avgChange > 0.5) score++;
  if (avgChange < -0.5) score--;
  if (deficit >= 4) score++;
  if (surplus >= 8) score--;
  if (spread > 25) score++;
  if (risks >= 4) score--;
  const tilt = score >= 2 ? "supportive" : score <= -1 ? "cautious" : "mixed";
  return { deficit, surplus, avgChange, spread, risks, tilt, n, lo, hi };
}

function invest(): string {
  const key = terminalContext.commodity || currentProduct() || "maize";
  const p = products()[key];
  if (!p) return "Tell me which commodity you mean, and I will give you the picture.";
  const s = signals(p);
  const ok = planOk(terminalPlan(), "pro");
  const lean = ({ supportive: "leans supportive", mixed: "is mixed", cautious: "leans cautious" } as Record<string, string>)[s.tilt];
  const head = `**Short answer:** on the current data, the outlook for ${p.name} ${lean}. This is a read of the demo data, not advice to buy or sell.`;
  const why = [
    `- Price momentum: the average country price change is ${s.avgChange >= 0 ? "+" : ""}${s.avgChange.toFixed(2)}%, which is ${s.avgChange > 0.5 ? "rising" : s.avgChange < -0.5 ? "falling" : "roughly flat"}.`,
    `- Supply balance: ${s.deficit} origin${s.deficit === 1 ? "" : "s"} in deficit and ${s.surplus} in surplus of ${s.n}.`,
    `- Price spread: ${s.spread.toFixed(1)}% between the lowest (${money(s.lo)}) and highest (${money(s.hi)}) origin, before freight and duty.`,
  ];
  if (ok)
    why.push(
      `- Risk drivers: ${s.risks} watch item${s.risks === 1 ? "" : "s"} (${(p.intelligence?.keyRisks || []).slice(0, 3).join("; ") || "none listed"}).`,
    );
  const tail = ok ? "" : `\n\nThe risk drivers and the full country picture are included with Overview (Pro).`;
  return `${head}\n\n**Why**\n${why.join("\n")}${tail}\n\nBefore acting, weigh your own costs, freight, timing and risk tolerance against this picture.`;
}

/** v61Core as wrapped by v63. */
function core(q: string): string {
  if (INVEST.test(q)) {
    // Fixed G26: the original ignored a commodity named in an invest/outlook question.
    const detected = detectCommodity(q.toLowerCase());
    if (detected) terminalContext.commodity = detected;
    terminalContext.intent = "invest";
    return invest();
  }
  const out = core61(q);
  if (terminalContext.intent === "overview") {
    const key = terminalContext.commodity || currentProduct() || "maize";
    const p = products()[key];
    if (p) {
      const s = signals(p);
      return `**Short answer:** the ${p.name} market ${s.tilt === "supportive" ? "looks supportive" : s.tilt === "cautious" ? "looks cautious" : "looks mixed"} on the current data.\n\n${out}`;
    }
  }
  return out;
}

// ---------------------------------------------------------------- v61: memory and references
/** Every answered question; kept for the whole session (not cleared by "New chat"), like the original. */
const MEMORY: { q: string; answer: string; key: string | null; intent: string | null }[] = [];
const META =
  /\b(answer|repeat|say|tell me|show)\b.{0,20}\b(my|the|that|this)\b.{0,12}\b(last|previous|prior|earlier)\b.{0,12}\b(question|one|query)\b|\b(my|the) (last|previous|prior) question\b|\bwhat did i (just )?ask\b|\bwhat was (my|the) (last|previous) question\b/i;
const DATA =
  /\b(concerning|about|regarding|on|for|from|using|based on|with) (the |that |those |these )?(last|previous|prior|earlier|above|same|current) (set of )?(data|answer|results?|figures|numbers|one|table|info|information)\b|\b(that|those|these|this) (data|figures|numbers|answer|results?)\b/i;
const SHORT = /\b(shorter|shorten|brief|briefly|summari[sz]e|short version|in one line|one sentence)\b/i;
const AGAIN = /\b(again|repeat (that|it|this)|say (that|it) again)\b/i;

const strip = (q: string, re: RegExp) =>
  q
    .replace(re, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "")
    .trim();

export function generateTerminalResponse(userQuery: string): string {
  const q = String(userQuery || "").trim();
  const last = MEMORY[MEMORY.length - 1];

  // "answer my last question"
  if (META.test(q) && !/\b(data|figures|numbers)\b/i.test(q.replace(META, ""))) {
    if (!last) return "There is no earlier question in this conversation yet. Ask a question and I will answer it.";
    const again = core(last.q);
    return `Your last question was: "${last.q}"\n\n${again}`;
  }
  // "concerning the last set of data, ..." -> the rest of the sentence, in the context of the last answer
  if (DATA.test(q)) {
    const rest = strip(q, DATA);
    if (!last) return "There is no earlier answer to refer to yet. Ask a question first.";
    if (rest.length < 4 || /^(what|which|how|why|show|tell|give|list|is|are|do|does|can)?\s*(is|are|was|were|about|it|this|that)?$/i.test(rest)) {
      return `Here is the last answer again, for ${last.key ? products()[last.key]?.name || last.key : "the last commodity"}:\n\n${last.answer}`;
    }
    if (last.key) terminalContext.commodity = last.key;
    const answer = core(rest);
    MEMORY.push({ q: rest, answer, key: terminalContext.commodity || null, intent: terminalContext.intent });
    return answer;
  }
  // "make it shorter" -> the last answer, cut down
  if (SHORT.test(q) && last) {
    const lines = String(last.answer)
      .split("\n")
      .filter((l) => l.trim());
    return lines.slice(0, 3).join("\n");
  }
  // "say that again" -> the last question again
  if (AGAIN.test(q) && last && q.length < 40) return core(last.q);

  // Ordinary question: answer it and remember it
  const answer = core(q);
  const key = terminalContext.commodity || null;
  MEMORY.push({ q, answer, key, intent: terminalContext.intent });
  if (MEMORY.length > 50) MEMORY.shift();
  return answer;
}

export type { ProductKey };
