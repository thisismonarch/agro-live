"use client";
/** Watchlist (legacy/index.html 5660-5697), in memory only. */
import type { ProductKey } from "../data/types";
import { getState, setState } from "../store";
import { showToast } from "./core";

export function addToWatchlist(country: string, product: ProductKey) {
  const s = getState();
  if (s.watchlist.find((w) => w.country === country && w.product === product)) {
    showToast(`${country} already in watchlist`, "info");
    return;
  }
  const item = { country, product, priceAdded: s.products[product].pricePerKg, dateAdded: new Date() };
  setState((st) => ({ watchlist: [...st.watchlist, item] }));
  showToast(`${country} added to watchlist!`, "success");
}

export function removeFromWatchlist(country: string, product: ProductKey) {
  setState((s) => ({ watchlist: s.watchlist.filter((w) => !(w.country === country && w.product === product)) }));
  showToast("Removed from watchlist", "info");
}
