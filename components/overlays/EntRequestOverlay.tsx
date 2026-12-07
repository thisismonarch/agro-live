"use client";
/**
 * Enterprise feature request form (#entRequestOverlay, legacy v57Request/v62SubmitReq 8222-8245).
 * Each "Request" opens a fresh form; after "Send request" the panel shows "Request received".
 * Like the original it closes only with its Close button.
 */
import type { FormEvent } from "react";
import { closeEntRequest, ENT_FEATURES, submitEntRequest, type EntRequestField } from "@/lib/actions/enterprise";
import { PRODUCT_KEYS } from "@/lib/data/types";
import { getState, useApp } from "@/lib/store";

function Field({ f }: { f: EntRequestField }) {
  if (f.t === "select") {
    const opts = f.o === "commodities" ? PRODUCT_KEYS.map((k) => getState().products[k].name) : f.o || [];
    return (
      <>
        <label>{f.l}</label>
        <select name={f.n}>
          {opts.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </>
    );
  }
  // Fixed G23: the original required nothing, so an empty request could be sent. Every typed field is
  // now required unless its label says "(optional)".
  const required = !/\(optional\)/.test(f.l);
  return (
    <>
      <label>{required ? `${f.l} *` : f.l}</label>
      <input name={f.n} type={f.t} placeholder={f.ph} min={f.t === "number" ? "0" : undefined} required={required} />
    </>
  );
}

export function EntRequestOverlay() {
  const req = useApp((s) => s.ui.entRequest);
  if (!req) return null;
  const cfg = ENT_FEATURES[req.title];
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    submitEntRequest(req.title, d);
  };
  const close = (
    <button className="btn-small" type="button" onClick={closeEntRequest}>
      Close
    </button>
  );
  return (
    <div className="dc-overlay open" id="entRequestOverlay">
      <div className="dc-panel max-w-[640px]" key={req.n}>
        {req.received ? (
          <div className="dc-head">
            <div>
              <h2 className="text-[1.1rem]">Request received</h2>
              <div className="dc-muted">{`${cfg.ack} Your Enterprise account manager will confirm the next steps.`}</div>
            </div>
            {close}
          </div>
        ) : (
          <>
            <div className="dc-head">
              <div>
                <h2 className="text-[1.1rem]">{req.title}</h2>
                <div className="dc-muted">{cfg.intro}</div>
              </div>
              {close}
            </div>
            <form className="bo-field" onSubmit={onSubmit}>
              {cfg.fields.map((f) => (
                <Field key={f.n} f={f} />
              ))}
              <div className="mt-[.9rem]">
                <button className="btn-small" type="submit">
                  Send request
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
