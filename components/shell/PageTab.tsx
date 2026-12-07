"use client";
/**
 * Page container with the legacy ID and classes, plus the plan gate for paid pages
 * (buildPlanGates/applyPlanGate 6647-6675, v56 labels, v60 Intelligence wording).
 * When the plan doesn't include the page, CSS (.plan-locked) shows only the gate and videos.
 */
import type { ReactNode } from "react";
import { setPlan } from "@/lib/actions/core";
import type { PageKey, Plan } from "@/lib/data/types";
import { useHasTier } from "@/lib/hooks";
import { PAGE_IDS, PAGE_REQUIRED_PLAN, PLAN_LABEL } from "@/lib/pages";

const PLAN_PREVIEW: Record<Exclude<Plan, "free">, { title: string; items: string[] }> = {
  pro: {
    title: "Intelligence: market intelligence",
    items: [
      "Daily market digest and briefing",
      "Commodity intelligence: what moved prices and what to watch",
      "Country market analysis and global market share",
      "Optimal trade routes and route summaries",
      "Compliance alerts and tariff and certification status",
      "Weather impact and yield outlook",
      "Price alerts, including SMS",
    ],
  },
  trader: {
    title: "Traders: physical trade and margin",
    items: [
      "Physical commodity marketplace: list, buy and make offers",
      "Orders and delivery tracking to the warehouse",
      "Holdings measured in tonnes",
      "Regional price comparison",
      "Trade route margin calculator",
      "Margin trading with risk controls (price-exposure contracts)",
    ],
  },
  enterprise: {
    title: "Enterprise: procurement and risk at scale",
    items: [
      "Collateral valuation calculator",
      "Multi-route profitability analysis",
      "Compliance and certification checks for export",
      "Supplier concentration analysis",
      "Priority enterprise support",
    ],
  },
};

function PlanGate({ req }: { req: Exclude<Plan, "free"> }) {
  const label = PLAN_LABEL[req];
  const prev = PLAN_PREVIEW[req];
  return (
    <div className="plan-gate">
      <div className="plan-gate-kicker">{`${label} plan`}</div>
      <h3>{prev.title}</h3>
      <p>{`Included when you subscribe to the ${label} plan:`}</p>
      <ul className="plan-gate-list">
        {prev.items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <div className="plan-gate-skeleton" aria-hidden="true">
        <span></span>
        <span></span>
        <span></span>
      </div>
      {req === "pro" ? (
        <span className="v60-included">Included with Overview (Pro), Traders or Enterprise</span>
      ) : (
        <button onClick={() => setPlan(req)}>{`Upgrade to ${label} (demo)`}</button>
      )}
      <p className="plan-gate-note">Your data and figures appear here once the plan is active.</p>
    </div>
  );
}

interface Props {
  page: PageKey;
  /** Content placed before the plan gate (walkthrough videos). */
  top?: ReactNode;
  children?: ReactNode;
}

export default function PageTab({ page, top, children }: Props) {
  const req = PAGE_REQUIRED_PLAN[page] as Exclude<Plan, "free"> | undefined;
  const allowed = useHasTier(req ?? "free");
  const locked = !!req && !allowed;
  return (
    <div id={PAGE_IDS[page]} className={`page-tab${locked ? " plan-locked" : ""} active`}>
      {top}
      {req && <PlanGate req={req} />}
      {/* Locked pages hide everything but the gate and videos, so their content isn't rendered. */}
      {!locked && children}
    </div>
  );
}
