"use client";
/**
 * Overview price alerts with WhatsApp/SMS delivery and the daily digest
 * (legacy/index.html 5743-5820, replaced by v51 at 7310-7487).
 * Alerts and sent messages are in memory; the channel and digest choices are saved.
 */
import type { ProductKey } from "../data/types";
import { formatUnitPrice, fromDisplayPrice } from "../format";
import { getState, setState, type AlertChannel, type AppState, type PriceAlert } from "../store";
import { ALERT_CHANNEL_KEY, DIGEST_KEY, setUi, showToast } from "./core";
import { registerPeriodicCheck } from "./runtime-hooks";

export const channelName = (c: AlertChannel["channel"]) => (c === "sms" ? "SMS" : "WhatsApp");

export function alertDestination(ch: AlertChannel) {
  return ch.connected ? `${channelName(ch.channel)} · ${ch.phone}` : `${channelName(ch.channel)} (not connected)`;
}

function saveChannel() {
  try {
    localStorage.setItem(ALERT_CHANNEL_KEY, JSON.stringify(getState().alertChannel));
  } catch {}
}

/** Price an alert is compared with: the country price, or the commodity price if the country has none. */
export function alertCurrentPrice(s: Pick<AppState, "products">, a: Pick<PriceAlert, "product" | "country">) {
  const p = s.products[a.product];
  return p.countries[a.country]?.price ?? p.pricePerKg;
}

function unitPrice(usdPerKg: number) {
  const s = getState();
  return formatUnitPrice(usdPerKg, s.currency, s.currentUnit);
}

function showMessage(title: string, text: string) {
  const ch = getState().alertChannel;
  setUi({ phoneMessage: { title, text, channel: ch.channel, to: ch.phone } });
}

export function channelChanged(channel: AlertChannel["channel"]) {
  setState((s) => ({ alertChannel: { ...s.alertChannel, channel } }));
  saveChannel();
}

/** Returns false when the number is rejected (the caller keeps focus on the phone field). */
export function connectChannel(channel: AlertChannel["channel"], phone: string) {
  const digits = phone.trim().replace(/[\s()\-]/g, "");
  if (!/^\+?\d{8,15}$/.test(digits)) {
    showToast("Enter a valid phone number with country code, e.g. +234 801 234 5678", "error");
    return false;
  }
  setState({ alertChannel: { channel, phone: digits, connected: true } });
  saveChannel();
  showMessage(
    "Connected",
    "Agrofix: you're connected. Your price alerts and daily digest will arrive here. Reply STOP to unsubscribe.",
  );
  return true;
}

export function disconnectChannel() {
  setState((s) => ({ alertChannel: { ...s.alertChannel, connected: false } }));
  saveChannel();
  showToast("Disconnected. Alerts will not be sent until you connect again.", "info");
}

/**
 * Sets an alert for the selected commodity. `typed` is in the displayed currency and unit.
 * Returns "noChannel" (focus the phone field), "invalid", "exists" or "ok" (clear the price field).
 */
export function setAlert(country: string, dir: PriceAlert["dir"], typed: string): "noChannel" | "invalid" | "exists" | "ok" {
  const s = getState();
  if (!s.alertChannel.connected) {
    showToast("Connect WhatsApp or SMS first so alerts can reach your phone.", "error");
    return "noChannel";
  }
  const value = parseFloat(typed);
  if (!value || value <= 0) {
    showToast("Enter a valid alert price", "error");
    return "invalid";
  }
  const product: ProductKey = s.currentProduct;
  const target = fromDisplayPrice(value, s.currency, s.currentUnit);
  if (s.priceAlerts.find((a) => a.product === product && a.country === country && a.dir === dir && a.target === target)) {
    showToast("That alert already exists", "info");
    return "exists";
  }
  setState((st) => ({ priceAlerts: [...st.priceAlerts, { product, country, dir, target }] }));
  const p = s.products[product];
  const cur = p.countries[country]?.price ?? p.pricePerKg;
  const text = `Agrofix alert set ✓\n${p.name} · ${country}\nWe will message you when the price ${dir === "above" ? "rises above" : "falls below"} ${unitPrice(target)}.\nCurrent price: ${unitPrice(cur)}`;
  showMessage("Alert set", text);
  return "ok";
}

export function removeAlert(index: number) {
  setState((s) => ({ priceAlerts: s.priceAlerts.filter((_, i) => i !== index) }));
  showToast("Alert removed", "info");
}

function deliver(text: string) {
  setState((s) => ({ alertSent: [{ at: new Date(), text }, ...s.alertSent].slice(0, 20) }));
}

/** Triggered alerts toast once and are "sent" to the connected phone (v51 checkAlerts). */
export function checkAlerts() {
  const s = getState();
  let changed = false;
  const next = s.priceAlerts.map((a) => {
    const p = s.products[a.product];
    const current = alertCurrentPrice(s, a);
    const triggered = a.dir === "above" ? current >= a.target : current <= a.target;
    if (triggered && !a.notified) {
      changed = true;
      const text = `Agrofix alert ✓ ${p.name} · ${a.country}\nPrice ${a.dir === "above" ? "rose above" : "fell below"} ${unitPrice(a.target)}. Now ${unitPrice(current)}.`;
      showToast(`ALERT: ${p.name} ${a.country} ${a.dir} ${unitPrice(a.target)} (now ${unitPrice(current)})`, "warning");
      if (s.alertChannel.connected) deliver(text);
      return { ...a, notified: true };
    }
    if (!triggered && a.notified) {
      changed = true;
      return { ...a, notified: false };
    }
    return a;
  });
  if (changed) setState({ priceAlerts: next });
}

registerPeriodicCheck(checkAlerts);

// ---------------------------------------------------------------- daily digest (WhatsApp modal)
export function openDigest() {
  setUi({ digestOpen: true });
}

export function toggleDigestItem(k: string, on: boolean) {
  setState((s) => ({ digest: { ...s.digest, items: s.digest.items.map((i) => (i.k === k ? { ...i, on } : i)) } }));
}

/** Returns false when the line is empty. */
export function addDigestLine(text: string) {
  const t = text.trim();
  if (!t) {
    showToast("Type what you would like to see first", "error");
    return false;
  }
  setState((s) => ({ digest: { ...s.digest, custom: [...s.digest.custom, t.slice(0, 160)] } }));
  return true;
}

export function removeDigestLine(i: number) {
  setState((s) => ({ digest: { ...s.digest, custom: s.digest.custom.filter((_, j) => j !== i) } }));
}

export function saveDigest() {
  const s = getState();
  try {
    localStorage.setItem(DIGEST_KEY, JSON.stringify(s.digest));
  } catch {}
  setUi({ digestOpen: false });
  const ch = s.alertChannel;
  showToast(
    ch.connected
      ? `Digest saved. Next one arrives at 7:00 AM on ${channelName(ch.channel)}.`
      : "Digest saved. Connect WhatsApp or SMS above so it can reach your phone.",
    ch.connected ? "success" : "info",
  );
}
