import type { PageKey, Plan } from "./data/types";

/** Page keys keep the legacy tab names; each page now has its own URL. */
export const PAGE_HREF: Record<PageKey, string> = {
  overview: "/overview",
  market: "/market",
  pro: "/intelligence",
  traders: "/traders",
  enterprise: "/enterprise",
  terminal: "/terminal",
};

/** Legacy element IDs of each page container (CSS targets them). */
export const PAGE_IDS: Record<PageKey, string> = {
  overview: "overviewTab",
  market: "marketTab",
  pro: "proTab",
  traders: "tradersTab",
  enterprise: "enterpriseTab",
  terminal: "terminalPage",
};

export function pageFromPath(pathname: string): PageKey {
  const entry = (Object.entries(PAGE_HREF) as [PageKey, string][]).find(([, href]) => pathname === href || pathname.startsWith(href + "/"));
  return entry ? entry[0] : "overview";
}

/** Plan each paid page requires (WEB_PAGE_REQ). */
export const PAGE_REQUIRED_PLAN: Partial<Record<PageKey, Plan>> = { pro: "pro", traders: "trader", enterprise: "enterprise" };

/** Visible plan names (WEB_PLAN_LABEL after v56). */
export const PLAN_LABEL: Record<Exclude<Plan, "free">, string> = { pro: "Intelligence", trader: "Traders", enterprise: "Enterprise" };
