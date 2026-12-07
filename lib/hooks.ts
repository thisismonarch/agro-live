"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { setForm } from "./actions/core";
import type { Plan } from "./data/types";
import { formatFreight, formatPrice, formatUnitPrice, fromDisplayPrice, unitFactor } from "./format";
import { getState, useApp } from "./store";

/** Formatters bound to the selected currency and kg/tonne unit. */
export function useFmt() {
  const currency = useApp((s) => s.currency);
  const unit = useApp((s) => s.currentUnit);
  return useMemo(
    () => ({
      currency,
      unit,
      unitFactor: unitFactor(unit),
      /** money amounts (P&L, equity) */
      price: (usd: number) => formatPrice(usd, currency),
      /** commodity price per kg → selected unit and currency */
      unitPrice: (perKg: number) => formatUnitPrice(perKg, currency, unit),
      freight: (perTonne: number) => formatFreight(perTonne, currency, unit),
      fromDisplay: (v: number) => fromDisplayPrice(v, currency, unit),
    }),
    [currency, unit],
  );
}

/** The selected commodity and its live data. */
export function useProduct() {
  const key = useApp((s) => s.currentProduct);
  const product = useApp((s) => s.products[key]);
  return { key, product };
}

/**
 * The selected commodity as of the last dashboard rebuild. The original rebuilt the dashboard
 * (metrics, charts, tables) on page switches, on product, currency and unit changes, and at most
 * every 10 s while prices ticked; between rebuilds those views showed the earlier figures.
 * `rebuild` changes whenever a rebuild happens.
 */
export function useDashboardProduct() {
  const key = useApp((s) => s.currentProduct);
  const heavy = useApp((s) => s.heavyTick);
  const currency = useApp((s) => s.currency);
  const unit = useApp((s) => s.currentUnit);
  const rebuild = `${key}|${heavy}|${currency}|${unit}`;
  const product = useMemo(() => getState().products[key], [rebuild]);
  return { key, product, rebuild };
}

export const TIER_RANK: Record<Plan, number> = { free: 0, pro: 1, trader: 2, enterprise: 3 };

export function hasTier(plan: Plan, required: Plan) {
  return TIER_RANK[plan] >= TIER_RANK[required];
}

/** true when the demo plan includes `required`. */
export function useHasTier(required: Plan) {
  return useApp((s) => TIER_RANK[s.plan] >= TIER_RANK[required]);
}

/** A form value kept in app memory, so it survives page switches like the legacy DOM inputs did. */
export function useFormValue(key: string, initial: string): [string, (v: string) => void] {
  const value = useApp((s) => s.forms[key]);
  return [value ?? initial, (v: string) => setForm(key, v)];
}

/** Re-render every `ms` milliseconds (for values derived from the clock). */
export function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Matches the legacy phone breakpoint checks (window.matchMedia). */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [query]);
  return matches;
}

/**
 * Keeps an uncontrolled form's typed values (and chosen files) in memory, so they survive page
 * switches and remounts like the legacy DOM forms did. A form reset clears them.
 */
const keptForms = new Map<string, Map<string, string | FileList>>();
export function useKeptForm(id: string) {
  const ref = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    const form = ref.current;
    if (!form) return;
    keptForms.get(id)?.forEach((v, name) => {
      const el = form.elements.namedItem(name) as HTMLInputElement | null;
      if (!el) return;
      if (typeof v === "string") el.value = v;
      else el.files = v;
    });
    const save = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (!t.name || t.type === "hidden") return;
      const m = keptForms.get(id) ?? new Map();
      m.set(t.name, t.type === "file" ? t.files! : t.value);
      keptForms.set(id, m);
    };
    const clear = () => keptForms.delete(id);
    form.addEventListener("input", save);
    form.addEventListener("change", save);
    form.addEventListener("reset", clear);
    return () => {
      form.removeEventListener("input", save);
      form.removeEventListener("change", save);
      form.removeEventListener("reset", clear);
    };
  }, [id]);
  return ref;
}
