"use client";
/**
 * Checks the legacy app ran on every dashboard refresh and every market-event popup
 * (checkAlerts, updateAlerts…). Feature modules register themselves here.
 */
type Check = () => void;
const checks = new Set<Check>();

export function registerPeriodicCheck(fn: Check) {
  checks.add(fn);
  return () => checks.delete(fn);
}

export function runPeriodicChecks() {
  checks.forEach((fn) => {
    try {
      fn();
    } catch (e) {
      console.warn("[Agrofix] check failed:", e);
    }
  });
}

/** Run after the demo plan is set (setWebPlan's extras, e.g. the Terminal's "Plan updated" note). */
type PlanHook = (plan: string) => void;
const planHooks = new Set<PlanHook>();
export function registerPlanHook(fn: PlanHook) {
  planHooks.add(fn);
  return () => planHooks.delete(fn);
}
export function runPlanHooks(plan: string) {
  planHooks.forEach((fn) => fn(plan));
}

/** Run after the display currency changes (results already on screen are recalculated in it). */
type CurrencyHook = () => void;
const currencyHooks = new Set<CurrencyHook>();
export function registerCurrencyHook(fn: CurrencyHook) {
  currencyHooks.add(fn);
  return () => currencyHooks.delete(fn);
}
export function runCurrencyHooks() {
  currencyHooks.forEach((fn) => fn());
}
