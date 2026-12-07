"use client";
/**
 * Alert delivery popups (v51):
 *  - PhoneMessageModal: phone-style preview of a WhatsApp/SMS message (v51ShowMessage 7341-7360)
 *  - DigestModal: "Daily digest preview" editor (#whatsappModal markup 8732-8761, v51RenderDigest 7455-7469)
 */
import { getLanes } from "@/lib/intel/lanes";
import { addDigestLine, alertDestination, removeDigestLine, saveDigest, toggleDigestItem } from "@/lib/actions/alerts";
import { setUi } from "@/lib/actions/core";
import { PRODUCT_KEYS } from "@/lib/data/types";
import { formatUnitPrice } from "@/lib/format";
import { useFormValue } from "@/lib/hooks";
import { useMemo } from "react";
import { DIGEST_ITEMS, getState, useApp, type AppState } from "@/lib/store";

export function PhoneMessageModal() {
  const m = useApp((s) => s.ui.phoneMessage);
  if (!m) return null;
  const close = () => setUi({ phoneMessage: null });
  const sms = m.channel === "sms";
  return (
    <div
      id="v51MsgModal"
      className="fixed inset-0 bg-[rgba(0,0,0,.5)] z-[1100] flex items-center justify-center p-[1rem]"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="[background:var(--bg-primary)] rounded-[12px] w-full max-w-[380px] overflow-hidden [box-shadow:0_8px_28px_rgba(0,0,0,.25)]">
        <div className={`${sms ? "[background:#4a4f57]" : "[background:#1f8a4c]"} text-[#fff] py-[.9rem] px-[1.1rem]`}>
          <div className="font-[700]">{m.title}</div>
          <div className="text-[.78rem] opacity-[.9]">{`${sms ? "SMS" : "WhatsApp"} to ${m.to}`}</div>
        </div>
        <div className="p-[1.1rem] [background:var(--bg-secondary)]">
          <div className={sms ? "v51-bubble v51-bubble-sms" : "v51-bubble v51-bubble-wa"}>{m.text}</div>
          <div className="v51-muted mt-[.7rem]">This is the preview. Your phone receives the message exactly like this.</div>
        </div>
        <div className="flex justify-end py-[.8rem] px-[1rem]">
          <button className="dc-btn primary" type="button" onClick={close}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

/** Digest text (v51BuildDigestLines 7418-7455). */
function buildDigestLines(s: AppState): string[] {
  const lines: string[] = [];
  const p = s.products[s.currentProduct];
  const on = (k: string) => !!s.digest.items.find((x) => x.k === k)?.on;
  const fmt = (perKg: number) => formatUnitPrice(perKg, s.currency, s.currentUnit);
  if (on("moves")) {
    lines.push("THIS WEEK'S MOVES");
    PRODUCT_KEYS.slice(0, 4).forEach((k) => {
      const yp = s.products[k].yearlyPrices || [];
      const a = yp[yp.length - 2];
      const b = yp[yp.length - 1];
      const ch = a ? ((b - a) / a) * 100 : 0;
      lines.push(`• ${s.products[k].name} ${fmt(s.products[k].pricePerKg)} (${ch >= 0 ? "+" : ""}${ch.toFixed(1)}% year)`);
    });
  }
  if (on("alerts")) {
    lines.push("YOUR ALERTS");
    if (!s.priceAlerts.length) lines.push("• No alerts set");
    s.priceAlerts.forEach((a) => lines.push(`• ${s.products[a.product].name} ${a.country} ${a.dir === "above" ? "above" : "below"} ${fmt(a.target)}`));
  }
  if (on("market")) {
    const v = p.volatility || [];
    const avg = v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0;
    lines.push("MARKET CONDITIONS", `• ${p.name} average volatility ${avg.toFixed(1)}%`);
  }
  if (on("weather")) {
    lines.push("WEATHER WATCH");
    Object.entries(p.weather || {}).forEach(([r, d]) => lines.push(`• ${r}: ${d.condition}, yield ${d.yield}% (${d.risk} risk)`));
  }
  if (on("compliance")) {
    lines.push("COMPLIANCE");
    (p.compliance || []).slice(0, 2).forEach((c) => lines.push(`• ${c.from} → ${c.to}: ${c.rules}, tariff ${c.tariff}`));
  }
  if (on("routes")) {
    const lanes = getLanes(s.currentProduct);
    if (lanes.length) {
      const b = [...lanes].sort((x, y) => y.marginPct - x.marginPct)[0];
      lines.push("BEST TRADE ROUTE", `• ${b.from} → ${b.to}, margin ${b.marginPct.toFixed(1)}%`);
    }
  }
  if (on("orders")) {
    // Counts every marketplace order that is not completed or cancelled.
    const open = s.p2p.orders.filter((o) => !String(o.status).startsWith("Completed") && !String(o.status).startsWith("Cancelled")).length;
    lines.push("ORDERS", `• ${open} open order${open === 1 ? "" : "s"}`);
  }
  s.digest.custom.forEach((c) => lines.push("", c));
  return lines;
}

export function DigestModal() {
  const open = useApp((s) => s.ui.digestOpen);
  return open ? <DigestPanel /> : null;
}

const close = () => setUi({ digestOpen: false });

function DigestPanel() {
  const digest = useApp((s) => s.digest);
  const channel = useApp((s) => s.alertChannel);
  const [line, setLine] = useFormValue("v51CustomLine", "");
  const sms = channel.channel === "sms";
  // Like the original, the preview is redrawn when the modal opens and when an option changes.
  const { preview, time } = useMemo(() => {
    const now = new Date();
    const head = `Agrofix digest · ${now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} · 7:00 AM`;
    return {
      preview: [head, "", ...buildDigestLines(getState())].join("\n"),
      time: now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    };
  }, [digest, channel]);

  return (
    <div id="whatsappModal" className="flex fixed top-0 left-0 w-full h-full bg-[rgba(0,0,0,0.5)] z-[1000] items-center justify-center">
      <div className="[background:var(--bg-primary)] rounded-[12px] w-[92%] max-w-[520px] max-h-[90vh] overflow-y-auto [box-shadow:0_4px_20px_rgba(0,0,0,0.2)]">
        <div className="[background:linear-gradient(135deg,#1f8a4c_0%,#1FAE5D_100%)] text-[white] py-[1.2rem] px-[1.5rem] flex justify-between items-center">
          <div>
            <div className="font-[600] text-[1.1rem]">Daily digest preview</div>
            <div className="text-[0.8rem] opacity-[0.9]">Tick what you want. This is what arrives at 7am.</div>
          </div>
          <button onClick={close} className="[background:none] [border:none] text-[white] text-[1.5rem] cursor-pointer">
            ×
          </button>
        </div>
        <div className="v51-panel py-[1.2rem] px-[1.5rem]">
          <div className="v51-section-label">What to include</div>
          <div id="v51DigestOptions" className="v51-options">
            {DIGEST_ITEMS.map((i) => (
              <label key={i.k} className="v51-opt">
                <input
                  type="checkbox"
                  checked={!!digest.items.find((x) => x.k === i.k)?.on}
                  onChange={(e) => toggleDigestItem(i.k, e.target.checked)}
                />
                {` ${i.label}`}
              </label>
            ))}
          </div>
          <div className="v51-section-label">Add your own</div>
          <div className="v51-add-row">
            <input id="v51CustomLine" placeholder="Something else you want to see, e.g. sesame prices in Ghana" value={line} onChange={(e) => setLine(e.target.value)} />
            <button
              className="btn-small"
              type="button"
              onClick={() => {
                if (addDigestLine(line)) setLine("");
              }}
            >
              Add
            </button>
          </div>
          <div id="v51DigestCustom" className="v51-custom-list">
            {digest.custom.map((c, i) => (
              <div key={i} className="v51-custom-item">
                <span>{c}</span>
                <button className="btn-small" type="button" onClick={() => removeDigestLine(i)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
          <div className="v51-section-label">Preview on your phone</div>
          <div id="v51Chat" className={`v51-chat ${sms ? "v51-chat-sms" : "v51-chat-wa"}`}>
            <div id="digestPreview" className={`v51-bubble ${sms ? "v51-bubble-sms" : "v51-bubble-wa"}`}>
              {preview}
            </div>
            <div className="v51-time" id="v51ChatTime">
              {time}
            </div>
          </div>
          <div className="v51-chat-note" id="v51DigestTo">{`Delivered via ${alertDestination(channel)}`}</div>
          <div className="flex justify-end gap-[.5rem]">
            <button className="dc-btn" type="button" onClick={close}>
              Close
            </button>
            <button className="dc-btn primary" type="button" onClick={saveDigest}>
              Save digest settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
