"use client";
/**
 * Import & Export Merchants and Trade Invoices (legacy #tradeBlock built at 4311-4316, wrapped in
 * collapsible <details> by v48Wrap 7119-7131; renderTradeMerchants 6023-6050, renderTradeInvoices 6164-6172).
 */
import { useEffect, useRef, type ReactNode } from "react";
import { invoiceWith, issueDraftInvoice, setInvoiceStatus, viewInvoice } from "@/lib/actions/invoices";
import { openMerchantForm, setMerchantFilter, verifyMerchant } from "@/lib/actions/merchants";
import { useFormValue } from "@/lib/hooks";
import { laneCountries } from "@/lib/intel/lanes";
import { TR_COUNTRIES, trDate, trRoleLabel, trUSD } from "@/lib/intel/merchants";
import { useApp } from "@/lib/store";
import { useMerchants } from "./shared";

const COUNTRY_OPTIONS = ["routes", "all", ...Object.keys(TR_COUNTRIES).sort()];
const ROLE_OPTIONS: [string, string][] = [
  ["all", "All roles"],
  ["export", "Exporters"],
  ["import", "Importers"],
];

/** A section the original turned into an open <details>; open/closed survives page switches. */
function Collapsible({ id, title, formKey, children }: { id: string; title: string; formKey: string; children: ReactNode }) {
  const [open, setOpen] = useFormValue(formKey, "1");
  return (
    <div className="section" id={id}>
      <details className="v47-details" open={!!open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open ? "1" : "")}>
        <summary>{title}</summary>
        {children}
      </details>
    </div>
  );
}

/** Search box that applies on change (Enter or leaving the field), like the original. */
function SearchBox({ q }: { q: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onChange = () => setMerchantFilter("q", el.value);
    el.addEventListener("change", onChange);
    return () => el.removeEventListener("change", onChange);
  }, []);
  return <input ref={ref} type="search" placeholder="Search name or reg. no." defaultValue={q} />;
}

function TradeMerchants() {
  const f = useApp((s) => s.merchantFilter);
  const key = useApp((s) => s.currentProduct);
  const invoiceOpen = useApp((s) => !!s.ui.invoice);
  const merchants = useMerchants();
  const routeCountries = new Set(laneCountries(key));
  const q = f.q.trim().toLowerCase();
  let list = merchants.filter((m) => {
    if (f.lane) {
      if (!f.lane.includes(m.country)) return false;
    } else if (f.country === "routes") {
      if (!routeCountries.has(m.country)) return false;
    } else if (f.country !== "all" && m.country !== f.country) return false;
    if (f.role !== "all" && m.role !== f.role && m.role !== "both") return false;
    return !q || (m.name + " " + m.country + " " + m.reg).toLowerCase().includes(q);
  });
  const total = list.length;
  if (!f.all) list = list.slice(0, 12);

  // Fixed G18: the original redrew the whole block (controls lost focus, the table lost its scroll) on each change.
  return (
    <div id="tradeMerchants">
      <div className="dc-muted">
        Directory of exporters and importers you can invoice. Entries marked <em>Sample registry</em> are placeholder records; add your
        real counterparties with their registration, tax and licence numbers. Verification is simulated in this demo.
      </div>
      <div className="tr-ctrl">
        <select value={f.country} onChange={(e) => setMerchantFilter("country", e.target.value)}>
          {COUNTRY_OPTIONS.map((c) => (
            <option key={c} value={c}>
              {c === "routes" ? "Countries on current lanes" : c === "all" ? "All countries" : c}
            </option>
          ))}
        </select>
        <select value={f.role} onChange={(e) => setMerchantFilter("role", e.target.value)}>
          {ROLE_OPTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <SearchBox q={f.q} />
        <span className="[flex:1]"></span>
        {/* v58Suggest hid every "Suggest" button while an invoice was open. */}
        <button className={`btn-small${invoiceOpen ? " [display:none]" : ""}`} onClick={() => openMerchantForm()}>
          ＋ Suggest Merchant
        </button>
      </div>
      {f.lane && (
        <div className="dc-muted mb-[.5rem]">
          {"Showing lane: "}
          <strong>{`${f.lane[0]} ⇄ ${f.lane[1]}`}</strong>
          {" · "}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setMerchantFilter("country", "routes");
            }}
          >
            clear
          </a>
        </div>
      )}
      <div className="tr-m">
        {list.length ? (
          list.map((m) => (
            <div key={m.id} className="dc-card m-0">
              <strong className="text-[.85rem]">{m.name}</strong>
              <div className="[margin:.3rem_0]">
                <span className="tr-chip">{trRoleLabel(m.role)}</span>
                <span className={`tr-chip ${m.verified ? "ok" : "bad"}`}>{m.verified ? "✔ Verified" : "Unverified"}</span>
              </div>
              <div className="dc-muted">
                {`${m.country} · ${m.port || ""}`}
                <br />
                {`Reg ${m.reg ?? ""} · Tax ${m.tax ?? ""}`}
                <br />
                {`Licence ${m.licence ?? ""}`}
                <br />
                <em>{m.source || "User-added"}</em>
              </div>
              <div className="flex gap-[.4rem] mt-[.5rem] flex-wrap">
                <button className="btn-small" onClick={() => invoiceWith(m.id)}>
                  Generate invoice
                </button>
                {!m.verified && String(m.id).startsWith("u-") && (
                  <button className="btn-small" onClick={() => verifyMerchant(m.id)}>
                    Submit for verification
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className="dc-muted">No merchants match these filters.</p>
        )}
      </div>
      {total > list.length && (
        <div className="mt-[.7rem]">
          <button className="btn-small" onClick={() => setMerchantFilter("all", true)}>
            {`Show all ${total}`}
          </button>
        </div>
      )}
    </div>
  );
}

function TradeInvoices() {
  const invoices = useApp((s) => s.invoices);
  const merchants = useMerchants();
  if (!invoices.length)
    return (
      <div id="tradeInvoices">
        <p className="dc-muted">No invoices yet. Create one from any trade lane above; it will list here with its status.</p>
      </div>
    );
  return (
    <div id="tradeInvoices">
      <div className="tr-wrap" key={invoices.map((v) => v.id + v.status).join()}>
        <div className="tbl-scroll">
          <table className="tr-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Lane</th>
                <th>Exporter → Importer</th>
                <th>Total</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((v) => {
                const ready =
                  v.status === "Draft" &&
                  [v.exporter.id, v.importer.id].map((id) => merchants.find((m) => m.id === id)).every((m) => m && m.verified);
                return (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.id}</strong>
                    </td>
                    <td>{trDate(v.createdAt)}</td>
                    <td>{`${v.commodity} · ${v.route.from} → ${v.route.to}`}</td>
                    <td>
                      {v.exporter.name}
                      <br />
                      {`→ ${v.importer.name}`}
                    </td>
                    <td>{trUSD(v.total)}</td>
                    <td>
                      <span className={`tr-chip ${v.status === "Draft" ? "bad" : "ok"}`}>{`${v.status}${v.status === "Paid" ? " · demo" : ""}`}</span>
                    </td>
                    <td className="whitespace-nowrap">
                      <button className="btn-small" onClick={() => viewInvoice(v.id)}>
                        View
                      </button>{" "}
                      {ready && (
                        <button className="btn-small" onClick={() => issueDraftInvoice(v.id)}>
                          Issue
                        </button>
                      )}
                      {v.status === "Issued" && (
                        <button className="btn-small" onClick={() => setInvoiceStatus(v.id, "Paid")}>
                          Mark paid
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function TradeBlock() {
  return (
    <div id="tradeBlock" className="sub-tab">
      <Collapsible id="tradeMerchantsSection" title="Import & Export Merchants" formKey="v47Merchants">
        <TradeMerchants />
      </Collapsible>
      <Collapsible id="tradeInvoicesSection" title="Trade Invoices" formKey="v47Invoices">
        <TradeInvoices />
      </Collapsible>
    </div>
  );
}
