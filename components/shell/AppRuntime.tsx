"use client";
/**
 * Background timers of the legacy app, started once per page load after sign-in:
 *  - shared price tick every 5 s (3898)          - wallet FX drift every 15 s (6336)
 *  - oracle badge every 5 s (initApp, 6257)       - market-event toasts every 45 s (5844-5851)
 *  - "Welcome to Agrofix!" toast (initApp)        - walkthrough popup 700 ms after sign-in (v81)
 */
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { markHeavyRefresh, setPlan, setUi, showToast, tickOracle, tickPrices, tickWalletFx } from "@/lib/actions/core";
import { openDisputeCentre } from "@/lib/actions/disputes";
import { runPeriodicChecks } from "@/lib/actions/runtime-hooks";
// Registers the price-alert check with the periodic checks.
import "@/lib/actions/alerts";
// Registers the Terminal's "Plan updated" note with plan changes.
import "@/lib/actions/terminal";
// Keeps the lane cache on the selected commodity, as the dashboard refresh did.
import "@/lib/intel/lanes";
import type { Plan } from "@/lib/data/types";
import { getState, setState, useApp } from "@/lib/store";

const MARKET_EVENTS = [
  { msg: "Freight rates easing on key Atlantic routes", type: "success" },
  { msg: "New export quotas announced — watch supply spreads", type: "warning" },
  { msg: "Weather risk rising in major growing regions", type: "warning" },
  { msg: "Demand surge reported in deficit markets", type: "info" },
  { msg: "Oracle demo prices refreshed", type: "info" },
];

let welcomed = false;

export default function AppRuntime() {
  const pathname = usePathname();
  const product = useApp((s) => s.currentProduct);
  const heavyTick = useApp((s) => s.heavyTick);
  const currency = useApp((s) => s.currency);
  const unit = useApp((s) => s.currentUnit);
  const walkthrough = useApp((s) => s.ui.walkthrough);

  // Development-only hook for the screenshot scripts (scripts/capture-app.ts). Not in production builds.
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    (window as unknown as { __agrofix: object }).__agrofix = {
      setPlan: (plan: Plan) => setPlan(plan),
      // Shortcuts used by scripts/flow.ts: the admin's dispute centre button, and v56VerifySeller (not saved).
      openDisputeCentre: () => openDisputeCentre(),
      verifySeller: () =>
        setState((s) => ({ p2p: { ...s.p2p, verification: { ...s.p2p.verification, identity: "Verified · demo", stock: "Verified · demo" } } })),
    };
  }, []);

  useEffect(() => {
    if (!welcomed) {
      welcomed = true;
      showToast("Welcome to Agrofix!", "info");
    }
    const ids = [
      setInterval(tickPrices, 5000),
      setInterval(tickWalletFx, 15000),
      setInterval(tickOracle, 5000),
      setInterval(() => {
        if (document.hidden) return;
        const ev = MARKET_EVENTS[Math.floor(Math.random() * MARKET_EVENTS.length)];
        showToast(`📰 ${ev.msg}`, ev.type);
        runPeriodicChecks();
      }, 45000),
    ];
    return () => ids.forEach(clearInterval);
  }, []);

  // A page switch rebuilds the dashboard in the original; mark it so the 10 s heavy-refresh throttle restarts.
  useEffect(() => {
    markHeavyRefresh();
  }, [pathname]);

  // updateDashboard() refreshed the oracle badge (and ran alert checks) on these changes.
  useEffect(() => {
    tickOracle();
    runPeriodicChecks();
  }, [product, heavyTick, currency, unit, pathname]);

  useEffect(() => {
    if (walkthrough !== "pending") return;
    const id = setTimeout(() => {
      if (getState().ui.walkthrough === "pending") setUi({ walkthrough: "open" });
    }, 700);
    return () => clearTimeout(id);
  }, [walkthrough]);

  return null;
}
