"use client";
/**
 * Merchant directory actions (legacy trMFSet 6022, trVerifyMerchant 6052, v56 "Suggest a merchant"
 * 7529-7558 with the v57 wrapper that opens the overlay 7747-7748).
 */
import { SUGGESTIONS_KEY, TR_MER_KEY, trSave, type MerchantSuggestion } from "../intel/merchants";
import { getState, setState, type AppState } from "../store";
import { setUi, showToast } from "./core";

type Filter = AppState["merchantFilter"];

export function setMerchantFilter<K extends "country" | "role" | "q" | "all">(k: K, v: Filter[K]) {
  setState((s) => {
    const f: Filter = { ...s.merchantFilter, [k]: v };
    if (k === "country") f.lane = null;
    // Any other change goes back to the first 12. Fixed G17: the original reset this on "Show all"
    // itself, so that button never expanded the list.
    if (k !== "all") f.all = false;
    if (k !== "q") f.rev++;
    return { merchantFilter: f };
  });
}

export function verifyMerchant(id: string) {
  const u = getState().userMerchants;
  if (!u.find((x) => x.id === id)) return;
  const next = u.map((m) => (m.id === id ? { ...m, verified: true, verifiedAt: new Date().toISOString() } : m));
  trSave(TR_MER_KEY, next);
  setState({ userMerchants: next });
  showToast("Verification recorded (simulated review). In production this needs document checks.", "success");
}

export function openMerchantForm(role?: string, country?: string) {
  setUi({ merchantForm: { role, country, submitted: null } });
}
/** Fixed G16: the original overlay had no Close button, so it stayed until the page was reloaded. */
export function closeMerchantForm() {
  setUi({ merchantForm: null });
}

export function submitMerchantSuggestion(d: Record<string, string>) {
  const list = [...getState().merchantSuggestions];
  list.unshift({ id: "s-" + Date.now(), status: "Pending review", submittedAt: new Date().toLocaleString(), ...d } as MerchantSuggestion);
  trSave(SUGGESTIONS_KEY, list);
  setState({ merchantSuggestions: list });
  setUi({ merchantForm: { ...getState().ui.merchantForm, submitted: d.name } });
  showToast("Suggestion sent to the Agrofix team for review.", "success");
}
