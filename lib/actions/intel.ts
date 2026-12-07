"use client";
/**
 * Intelligence view actions: Read more / sort / merchant popups (v48Toggle, v48Pop, v48Sort 6801-6803),
 * the Commodity Intelligence quick previews (4636-4745) and the data-source toast (showProvenance 6273).
 */
import { getState, setState, type AppState, type PreviewKind } from "../store";
import { setUi, showToast } from "./core";

type Flag = "compAll" | "optsExAll" | "optsImAll" | "wxAll";

export function toggleIntelFlag(flag: Flag) {
  setState((s) => ({ intel: { ...s.intel, [flag]: !s.intel[flag] } }));
}

export function toggleMerchantPop(id: string) {
  setState((s) => ({ intel: { ...s.intel, open: { ...s.intel.open, [id]: !s.intel.open[id] } } }));
}

export function setLaneSort(v: string) {
  setState((s) => ({ intel: { ...s.intel, sort: v } }));
}

let previewSeq = 0;
export function openPreview(kind: PreviewKind) {
  setUi({ previewModal: { kind, seq: ++previewSeq } });
}

/** The ✕ or a click on the dark backdrop closes the popup. Fixed G14/G15: the original's ✕ removed only part of it. */
export function closePreview() {
  setUi({ previewModal: null });
}

export function showProvenance(commodity: string) {
  const products = getState().products as AppState["products"] & Record<string, AppState["products"][keyof AppState["products"]]>;
  const intel = products[commodity]?.intelligence;
  const msg = `
📊 Data Source: ${intel?.dataFreshness || "Market data"}
Grade: Standard
Market: Global spot
Confidence: Demo data (not live)
Updated: ${new Date().toLocaleTimeString()}
            `.trim();
  showToast(msg, "info");
}
