"use client";
/**
 * Body-level trade overlays (legacy 8764-8766): invoice builder (#invOverlay, v48 invRender 7071-7101),
 * invoice document viewer (#invViewOverlay, invView 6198-6203) and "Suggest a merchant" (#merOverlay, v56 7533-7558).
 */
import { useMemo, type FormEvent } from "react";
import {
  closeInvoice,
  closeInvoiceView,
  downloadInvoice,
  invoiceCalc,
  invoiceDocHTML,
  issueInvoice,
  pickInvoiceLane,
  printInvoice,
  updateInvoice,
} from "@/lib/actions/invoices";
import { closeMerchantForm, openMerchantForm, submitMerchantSuggestion } from "@/lib/actions/merchants";
import { getLanes, partyList, v48Money } from "@/lib/intel/lanes";
import { TR_COUNTRIES, trUSD, type Merchant } from "@/lib/intel/merchants";
import { getState, useApp, type InvoiceDraft } from "@/lib/store";
import { useMerchants } from "@/components/intelligence/shared";

const TERMS = ["Net 30", "Net 14", "50% advance, balance on delivery", "100% advance"];

function InvoiceTotals({ d }: { d: InvoiceDraft }) {
  const c = invoiceCalc(d);
  return (
    <div id="invTotals" className="mt-[.8rem]">
      <div className="dc-grid">
        <div>
          <small>Goods value</small>
          <strong>{trUSD(c.goods)}</strong>
        </div>
        <div>
          <small>{`Freight${d.incoterm === "FOB" ? " (buyer arranges)" : ""}`}</small>
          <strong>{trUSD(c.fr)}</strong>
        </div>
        <div>
          <small>Insurance</small>
          <strong>{trUSD(c.ins)}</strong>
        </div>
        <div>
          <small>Invoice total</small>
          <strong>{trUSD(c.total)}</strong>
        </div>
      </div>
      <div className="dc-muted">{`Estimated import duty at ${c.tariff}%: ${trUSD(c.duty)} · payable by the importer at destination, not part of this invoice.`}</div>
    </div>
  );
}

function PartySelect({ list, value, onChange }: { list: Merchant[]; value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {list.map((m) => (
        <option key={m.id} value={m.id}>
          {`${m.name} · ${m.verified ? "✔ verified" : "unverified"}`}
        </option>
      ))}
    </select>
  );
}

function InvoiceBuilder({ d }: { d: InvoiceDraft }) {
  const merchants = useMerchants();
  const productName = useApp((s) => s.products[d.product].name);
  const lanes = getLanes(d.product);
  const l = lanes[d.ri];
  if (!l) return null;
  const ex = partyList(l.from, "export", merchants);
  const im = partyList(l.to, "import", merchants);
  const e = merchants.find((m) => m.id === d.exp);
  const i2 = merchants.find((m) => m.id === d.imp);
  const unver = [e, i2].filter((m): m is Merchant => !!m && !m.verified);

  return (
    <div className="dc-overlay open" id="invOverlay">
      <div className="dc-panel max-w-[760px]" id="invPanel">
        <div className="dc-head">
          <div>
            <h2 className="text-[1.1rem]">{`🧾 Commercial invoice · ${productName}`}</h2>
            <div className="dc-muted">{`Lanes below are the ${productName} lanes shown in Route breakdown.`}</div>
          </div>
        </div>
        <div className="bo-field">
          <label>Trade lane</label>
          <select value={String(d.ri)} onChange={(ev) => pickInvoiceLane(ev.target.value)}>
            {lanes.map((x, k) => (
              <option key={k} value={k}>
                {`${x.from} → ${x.to} · ${x.mode} · ${x.transit}`}
              </option>
            ))}
          </select>
          <label>{`Exporter (seller) · ${l.from}`}</label>
          {ex.length ? (
            <PartySelect list={ex} value={d.exp} onChange={(v) => updateInvoice({ exp: v }, true)} />
          ) : (
            <div className="dc-muted">No exporter registered in this country yet.</div>
          )}
          {/* Fixed G12: a later patch in the original hid these while an invoice was open, so they couldn't be used. */}
          <button className="dc-btn mt-[.3rem]" type="button" onClick={() => openMerchantForm("export", l.from)}>
            ＋ Suggest exporter
          </button>
          <label>{`Importer (buyer) · ${l.to}`}</label>
          {im.length ? (
            <PartySelect list={im} value={d.imp} onChange={(v) => updateInvoice({ imp: v }, true)} />
          ) : (
            <div className="dc-muted">No importer registered in this destination yet.</div>
          )}
          <button className="dc-btn mt-[.3rem]" type="button" onClick={() => openMerchantForm("import", l.to)}>
            ＋ Suggest importer
          </button>
          <div className="dc-cols mt-[.4rem]">
            <div>
              <label>Quantity (tonnes)</label>
              <input type="number" min="1" step="any" value={d.qty} onChange={(ev) => updateInvoice({ qty: ev.target.value })} />
            </div>
            <div>
              <label>Unit price (USD / tonne)</label>
              <input type="number" min="0" step="any" value={d.price} onChange={(ev) => updateInvoice({ price: ev.target.value })} />
            </div>
          </div>
          <div className="dc-cols">
            <div>
              <label>Incoterm</label>
              <select value={d.incoterm} onChange={(ev) => updateInvoice({ incoterm: ev.target.value }, true)}>
                {["FOB", "CFR", "CIF"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Payment terms</label>
              <select value={d.terms} onChange={(ev) => updateInvoice({ terms: ev.target.value })}>
                {TERMS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>
          {d.incoterm === "CIF" && (
            <>
              <label>Insurance (% of goods + freight)</label>
              <input type="number" min="0" step="0.1" value={d.ins} onChange={(ev) => updateInvoice({ ins: ev.target.value })} />
            </>
          )}
        </div>
        <div className="dc-ev">
          <strong>Export requirement:</strong>
          {` ${l.exportReq.text} `}
          <span className="v48-tag">{`(${l.exportReq.src})`}</span>
          <br />
          <strong>Import requirement:</strong>
          {` ${l.importReq.text} `}
          <span className="v48-tag">{`(${l.importReq.src})`}</span>
          <br />
          <strong>Import tariff:</strong>
          {` ${l.tariff.toFixed(1)}% (${l.tariffSrc}) · `}
          <strong>Export levy:</strong>
          {` ${l.levy}% (${l.levySrc}) · `}
          <strong>Freight:</strong>
          {` ${v48Money(l.freight)}/t (${l.freightSrc})`}
        </div>
        <InvoiceTotals d={d} />
        {unver.length > 0 && (
          <div className="dc-ev [border-left-color:#a23b2a]">
            {`Unverified: ${unver.map((m) => m.name).join(", ")}. The invoice will be saved as a `}
            <strong>draft</strong>
            {" until both parties are verified."}
          </div>
        )}
        <div className="bo-err">{d.errors || ""}</div>
        <div className="bo-actions">
          <button className="dc-btn" type="button" onClick={closeInvoice}>
            Cancel
          </button>
          <button className="dc-btn primary" type="button" onClick={issueInvoice}>
            {unver.length ? "Save as draft" : "Issue invoice"}
          </button>
        </div>
      </div>
    </div>
  );
}

function InvoiceViewer({ id }: { id: string }) {
  // The document is drawn when the viewer opens, like the original.
  const doc = useMemo(() => {
    const v = getState().invoices.find((x) => x.id === id);
    return v ? invoiceDocHTML(v) : "";
  }, [id]);
  return (
    <div className="dc-overlay open" id="invViewOverlay">
      <div className="dc-panel max-w-[900px]" id="invViewPanel">
        <div className="dc-head">
          <strong>{id}</strong>
          <span className="flex gap-[.4rem] flex-wrap">
            <button className="dc-btn primary" onClick={() => printInvoice(id)}>
              Print / Save PDF
            </button>
            <button className="dc-btn" onClick={() => downloadInvoice(id)}>
              Download .html
            </button>
            <button className="dc-btn" onClick={closeInvoiceView}>
              Close ✕
            </button>
          </span>
        </div>
        <iframe
          id="invFrame"
          srcDoc={doc}
          className="w-full h-[68vh] [border:1px_solid_var(--border-color)] rounded-[8px] [background:#fff]"
        ></iframe>
      </div>
    </div>
  );
}

function MerchantForm({ role, country, submitted }: { role?: string; country?: string; submitted: string | null }) {
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    submitMerchantSuggestion(d);
  };
  return (
    <div className="dc-overlay open" id="merOverlay">
      <div className="dc-panel max-w-[560px]" id="merPanel">
        {submitted !== null ? (
          <div className="dc-head">
            <div>
              <h2 className="text-[1.1rem]">Suggestion received</h2>
              <div className="dc-muted">{`Thank you. The Agrofix team will review ${submitted} and its documents. You will be told when the merchant is approved and available for invoices.`}</div>
            </div>
            <button className="btn-small" type="button" onClick={closeMerchantForm}>
              Close
            </button>
          </div>
        ) : (
          <>
            <div className="dc-head">
              <div>
                <h2 className="text-[1.1rem]">Suggest a merchant</h2>
                <div className="dc-muted">
                  Give the full details of the merchant. The Agrofix team reviews every suggestion before it is added to the approved list used for
                  invoices.
                </div>
              </div>
              <button className="btn-small" type="button" onClick={closeMerchantForm}>
                Close
              </button>
            </div>
            <form className="bo-field" onSubmit={onSubmit}>
              <label>Business name *</label>
              <input name="name" required />
              <label>Country *</label>
              <select name="country" defaultValue={country && TR_COUNTRIES[country] ? country : undefined}>
                {Object.keys(TR_COUNTRIES)
                  .sort()
                  .map((c) => (
                    <option key={c}>{c}</option>
                  ))}
              </select>
              <label>Role *</label>
              <select name="role" defaultValue={role === "export" || role === "import" ? role : undefined}>
                <option value="export">Exporter</option>
                <option value="import">Importer</option>
                <option value="both">Exporter &amp; importer</option>
              </select>
              <label>Company registration number *</label>
              <input name="reg" required />
              <label>Tax identification number *</label>
              <input name="tin" required />
              <label>Business address *</label>
              <input name="address" required />
              <label>Contact person and email *</label>
              <input name="contact" required />
              <label>Products handled</label>
              <input name="products" placeholder="e.g. maize, soybean" />
              <label>Supporting documents (describe or link)</label>
              <textarea name="docs" rows={2}></textarea>
              <div className="mt-[.75rem]">
                <button className="btn-small" type="submit">
                  Submit for review
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export function InvoiceOverlays() {
  const invoice = useApp((s) => s.ui.invoice);
  const view = useApp((s) => s.ui.invoiceView);
  const mer = useApp((s) => s.ui.merchantForm);
  return (
    <>
      {invoice && <InvoiceBuilder d={invoice} />}
      {mer && <MerchantForm role={mer.role} country={mer.country} submitted={mer.submitted} />}
      {view && <InvoiceViewer id={view} />}
    </>
  );
}
