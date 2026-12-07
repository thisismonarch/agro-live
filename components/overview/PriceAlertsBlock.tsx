"use client";
/**
 * "Alerts" on Overview, for Overview (Pro) and up (legacy markup 2487-2525, v51 logic 7310-7487,
 * updatePriceAlerts 5779-5805, v56AlertsGate 7499).
 */
import { useRef } from "react";
import { setForm } from "@/lib/actions/core";
import { alertCurrentPrice, channelChanged, channelName, connectChannel, disconnectChannel, openDigest, removeAlert, setAlert } from "@/lib/actions/alerts";
import { useDashboardProduct, useFmt, useFormValue, useHasTier } from "@/lib/hooks";
import { useApp, type AlertChannel } from "@/lib/store";

const FIELD = "p-[0.5rem] rounded-[6px] [border:1px_solid_var(--border-color,#ccc)] [background:var(--bg-secondary)] [color:inherit]";

export default function PriceAlertsBlock() {
  const pro = useHasTier("pro");
  const { product } = useDashboardProduct();
  const fmt = useFmt();
  const products = useApp((s) => s.products);
  const channel = useApp((s) => s.alertChannel);
  const alerts = useApp((s) => s.priceAlerts);
  const sent = useApp((s) => s.alertSent);
  const [phone, setPhone] = useFormValue("v51Phone", channel.phone);
  const [countryPick, setCountry] = useFormValue("alertCountry", "");
  const [dir, setDir] = useFormValue("alertDir", "above");
  const [price, setPrice] = useFormValue("alertPrice", "");
  const phoneRef = useRef<HTMLInputElement>(null);
  if (!pro) return null;

  const countries = Object.keys(product.countries);
  const country = countries.includes(countryPick) ? countryPick : countries[0];
  const bubble = channel.channel === "sms" ? "v51-bubble v51-bubble-sms" : "v51-bubble v51-bubble-wa";

  const onSet = () => {
    const r = setAlert(country, dir as "above" | "below", price);
    if (r === "noChannel") phoneRef.current?.focus();
    if (r === "ok") setPrice("");
  };

  return (
    <div id="priceAlertsBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">Alerts</div>
        <div className="content-box">
          <div className="v51-channel">
            <div className="v51-channel-head">
              <strong>Send alerts to</strong>
              <span id="v51ChannelStatus" className={`v51-status ${channel.connected ? "v51-on" : "v51-off"}`}>
                {channel.connected ? `Connected · ${channelName(channel.channel)} ${channel.phone}` : "Not connected"}
              </span>
            </div>
            <div className="v51-channel-row">
              <select
                id="v51Channel"
                value={channel.channel}
                onChange={(e) => {
                  channelChanged(e.target.value as AlertChannel["channel"]);
                  if (channel.phone) setPhone(channel.phone);
                }}
              >
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
              </select>
              <input
                ref={phoneRef}
                type="tel"
                id="v51Phone"
                placeholder="+234 801 234 5678"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <button
                className="btn-small"
                type="button"
                id="v51ConnectBtn"
                onClick={() => {
                  if (connectChannel(channel.channel, phone)) setForm("v51Phone", phone.trim().replace(/[\s()\-]/g, ""));
                }}
              >
                {channel.connected ? "Update number" : "Connect"}
              </button>
              <button className={`btn-small${channel.connected ? "" : " hidden"}`} type="button" id="v51DisconnectBtn" onClick={disconnectChannel}>
                Disconnect
              </button>
            </div>
            <div className="v51-muted">
              Your alerts and daily digest are sent to this number. Connecting shows you a preview of the welcome message.
            </div>
          </div>
          <div className="flex gap-[0.5rem] flex-wrap items-center my-[1rem] mx-0">
            <select id="alertCountry" className={`[flex:1] min-w-[120px] ${FIELD}`} value={country} onChange={(e) => setCountry(e.target.value)}>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select id="alertDir" className={FIELD} value={dir} onChange={(e) => setDir(e.target.value)}>
              <option value="above">rises above</option>
              <option value="below">falls below</option>
            </select>
            <input
              type="number"
              id="alertPrice"
              placeholder="Target price"
              min="0"
              step="0.01"
              className={`w-[120px] ${FIELD}`}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <button className="btn-small" onClick={onSet}>
              Set Alert
            </button>
          </div>
          <div className="flex justify-between items-center gap-[0.5rem] flex-wrap mb-[0.8rem]">
            <span className="v51-muted">Daily digest: choose what you receive</span>
            <button className="btn-small" type="button" onClick={openDigest}>
              Customise digest
            </button>
          </div>
          <div id="priceAlerts">
            {alerts.length === 0 ? (
              <p className="text-[color:var(--text-secondary)] italic">No active alerts</p>
            ) : (
              alerts.map((a, i) => {
                const current = alertCurrentPrice({ products }, a);
                const triggered = a.dir === "above" ? current >= a.target : current <= a.target;
                return (
                  <div key={i} className="watchlist-item">
                    <div>
                      <strong>{`${products[a.product].name} · ${a.country}`}</strong>
                      <div className="text-[12px] text-[color:var(--text-secondary)] mt-[0.25rem]">
                        {`Alert when price ${a.dir} ${fmt.unitPrice(a.target)}`}
                      </div>
                      <div
                        className={`text-[12px] mt-[0.25rem] ${triggered ? "text-[color:var(--danger-red)]" : "text-[color:var(--text-secondary)]"}`}
                      >
                        {`${triggered ? "🔴 TRIGGERED" : "🟢 Watching"} · now ${fmt.unitPrice(current)}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <button className="btn-small" onClick={() => removeAlert(i)}>
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="mt-[1rem]">
            <strong className="v51-muted">Messages sent to your phone</strong>
            <div id="v51Sent" className="mt-[.4rem]">
              {sent.length === 0 ? (
                <p className="v51-muted italic">Nothing sent yet. Triggered alerts and digests will appear here.</p>
              ) : (
                sent.map((m, i) => (
                  <div key={i} className="v51-sent-item">
                    <span className="v51-muted">
                      {`${m.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · ${channelName(channel.channel)}`}
                    </span>
                    <div className={bubble}>{m.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
