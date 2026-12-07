"use client";
/**
 * Trade invoices: builder, register and document (legacy/index.html v48 7017-7117 for the lane-based
 * builder, 6157-6215 for the register, document, print and download).
 */
import { buildLane, findMerchant, getLanes, allMerchants, partyList, topExporters, topImporters } from "../intel/lanes";
import { TR_HS, TR_INV_KEY, trDate, trSave, trUSD, type Invoice, type Merchant } from "../intel/merchants";
import { escapeHtml } from "../format";
import { getState, setState, type InvoiceDraft } from "../store";
import { setUi, showToast } from "./core";

/** Picks a default exporter/importer for the lane, preferring verified ones (trDefaultParties). */
function withDefaultParties(d: InvoiceDraft): InvoiceDraft {
  const l = getLanes(d.product)[d.ri];
  const ms = allMerchants();
  const ex = partyList(l.from, "export", ms);
  const im = partyList(l.to, "import", ms);
  const next = { ...d };
  if (!ex.find((m) => m.id === next.exp)) next.exp = (ex.find((m) => m.verified) || ex[0])?.id || "";
  if (!im.find((m) => m.id === next.imp)) next.imp = (im.find((m) => m.verified) || im[0])?.id || "";
  return next;
}

export function openInvoice(i: number, pre?: Partial<InvoiceDraft>) {
  const key = getState().currentProduct;
  const l = getLanes(key)[i];
  if (!l) return;
  const draft: InvoiceDraft = {
    ri: i,
    product: key,
    exp: "",
    imp: "",
    qty: "100",
    incoterm: "CIF",
    price: l.origin.toFixed(2),
    ins: "0.5",
    terms: "Net 30",
    errors: "",
    rev: 0,
    ...pre,
  };
  // v58Suggest also closed the merchant form whenever an invoice was open.
  setUi({ invoice: withDefaultParties(draft), merchantForm: null });
}

/** "Invoice" / "Generate invoice" next to a merchant (trInvoiceWith). */
export function invoiceWith(mid: string) {
  const m = findMerchant(mid);
  if (!m) return;
  const s = getState();
  const key = s.currentProduct;
  const lanes = getLanes(key);
  let i = lanes.findIndex((l) => (m.role !== "import" && l.from === m.country) || (m.role !== "export" && l.to === m.country));
  if (i < 0) i = lanes.findIndex((l) => l.from === m.country || l.to === m.country);
  if (i < 0) {
    // Merchant's country has no lane for this commodity yet: price a lane to the top partner on the other side.
    const top = m.role === "import" ? topExporters(s.products, key, 1)[0].c : topImporters(s.products, key, 1)[0].c;
    const from = m.role === "import" ? top : m.country;
    const to = m.role === "import" ? m.country : top;
    const lane = buildLane(
      s.products,
      key,
      from,
      to,
      (s.products[key].compliance || []).find((c) => c.from === from && c.to === to),
      null,
    );
    if (!lane) {
      showToast(`${m.name} is not priced for ${s.products[key].name} in the demo data.`, "info");
      return;
    }
    lanes.push(lane);
    i = lanes.length - 1;
  }
  const asExp = m.role !== "import" && lanes[i].from === m.country;
  openInvoice(i, asExp ? { exp: m.id } : { imp: m.id });
}

/** "Generate Invoice" in the country details modal. */
export function generateInvoice(from: string, to: string) {
  const s = getState();
  const lanes = getLanes(s.currentProduct);
  let i = lanes.findIndex((l) => l.from === from && l.to === to);
  if (i < 0) i = lanes.findIndex((l) => l.from === from || l.to === from);
  if (i < 0) {
    showToast(`Pick a lane from Route breakdown for ${s.products[s.currentProduct].name}.`, "info");
    return;
  }
  openInvoice(i);
}

export function invoiceCalc(d: InvoiceDraft) {
  const p = getState().products[d.product];
  const l = getLanes(d.product)[d.ri];
  const q = Number(d.qty) || 0;
  const up = Number(d.price) || 0;
  const goods = q * up;
  const fr = d.incoterm === "FOB" ? 0 : q * l.freight;
  const ins = d.incoterm === "CIF" ? ((goods + fr) * (Number(d.ins) || 0)) / 100 : 0;
  const total = goods + fr + ins;
  const tariff = l.tariff;
  return { p, lane: l, q, up, goods, fr, ins, total, tariff, duty: (total * tariff) / 100 };
}

/**
 * Field edits in the invoice builder. `redraw` marks the edits after which the original rebuilt the
 * panel (lane, parties, incoterm, errors); typing quantity, price or insurance, or picking payment
 * terms, did not.
 */
export function updateInvoice(partial: Partial<InvoiceDraft>, redraw = false) {
  const d = getState().ui.invoice;
  if (d) setUi({ invoice: { ...d, ...partial, rev: d.rev + (redraw ? 1 : 0) } });
}

export function pickInvoiceLane(k: string) {
  const d = getState().ui.invoice;
  if (!d) return;
  const ri = Number(k);
  const price = getLanes(d.product)[ri].origin.toFixed(2);
  setUi({ invoice: withDefaultParties({ ...d, ri, price, exp: "", imp: "", rev: d.rev + 1 }) });
}

export function closeInvoice() {
  setUi({ invoice: null });
}

function saveInvoices(list: Invoice[]) {
  trSave(TR_INV_KEY, list);
  setState({ invoices: list });
}

export function issueInvoice() {
  const d = getState().ui.invoice;
  if (!d) return;
  const c = invoiceCalc(d);
  const e = findMerchant(d.exp);
  const i2 = findMerchant(d.imp);
  if (!e || !i2) {
    updateInvoice({ errors: "Select both an exporter and an importer." }, true);
    return;
  }
  if (!(c.q > 0) || !(c.up > 0)) {
    updateInvoice({ errors: "Enter a quantity and unit price greater than zero." }, true);
    return;
  }
  const list = [...getState().invoices];
  const now = new Date();
  const due = new Date(now);
  const days = /30/.test(d.terms) ? 30 : /14/.test(d.terms) ? 14 : 0;
  due.setDate(due.getDate() + days);
  const both = !!(e.verified && i2.verified);
  const l = c.lane;
  const inv: Invoice = {
    id: `INV-${now.getFullYear()}-${String(list.length + 1).padStart(4, "0")}`,
    createdAt: now.toISOString(),
    dueAt: due.toISOString(),
    product: d.product,
    commodity: c.p.name,
    hs: TR_HS[d.product] || "—",
    route: { from: l.from, to: l.to, mode: l.mode, transit: l.transit, freight: l.freight },
    exportReq: l.exportReq.text,
    importReq: l.importReq.text,
    exportLevy: l.levy,
    rule: l.importReq.text,
    ruleStatus: l.status,
    tariff: l.tariff,
    qty: c.q,
    unitPrice: c.up,
    incoterm: d.incoterm,
    terms: d.terms,
    goods: c.goods,
    freight: c.fr,
    insurance: c.ins,
    total: c.total,
    duty: c.duty,
    exporter: { ...e },
    importer: { ...i2 },
    status: both ? "Issued" : "Draft",
  };
  list.unshift(inv);
  saveInvoices(list);
  closeInvoice();
  viewInvoice(inv.id);
  showToast(
    both ? `Invoice ${inv.id} issued.` : `Invoice ${inv.id} saved as a draft until both parties are verified.`,
    both ? "success" : "info",
  );
}

// ---------------------------------------------------------------- register

export function setInvoiceStatus(id: string, status: string) {
  const list = getState().invoices.map((v) => {
    if (v.id !== id) return v;
    const next = { ...v, status };
    if (status === "Issued") next.issuedAt = new Date().toISOString();
    if (status === "Paid") next.paidAt = new Date().toISOString();
    return next;
  });
  if (!list.some((v) => v.id === id)) return;
  saveInvoices(list);
}

export function issueDraftInvoice(id: string) {
  const v = getState().invoices.find((x) => x.id === id);
  if (!v) return;
  const e = findMerchant(v.exporter.id);
  const i = findMerchant(v.importer.id);
  if (!(e && e.verified && i && i.verified)) {
    showToast("Both the exporter and the importer must be verified before this invoice can be issued.", "error");
    return;
  }
  saveInvoices(getState().invoices.map((x) => (x.id === id ? { ...x, exporter: { ...e }, importer: { ...i } } : x)));
  setInvoiceStatus(id, "Issued");
  showToast(`Invoice ${id} issued.`, "success");
}

export function invoiceDocHTML(v: Invoice) {
  const E = escapeHtml;
  const party = (t: string, m: Merchant) =>
    `<div class="b"><h4>${t}</h4><strong>${E(m.name)}</strong><br>${E(m.address || "")}<br>${E(m.country)}<br>Reg. no. ${E(m.reg)}<br>Tax ID ${E(m.tax)}<br>Licence ${E(m.licence)}${m.email ? "<br>" + E(m.email) : ""}<br><span class="${m.verified ? "ok" : "no"}">${m.verified ? "✔ Verified" : "Not yet verified"}</span></div>`;
  const doc = v.route.mode === "Air" ? "Air waybill" : v.route.mode === "Road" ? "Road consignment note (CMR)" : "Bill of lading";
  const sample = [v.exporter, v.importer].some((m) => m.source === "Sample registry");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${v.id}</title><style>
                body{font:13px/1.5 Arial,Helvetica,sans-serif;color:#1c2420;margin:0;padding:28px;background:#fff}
                .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #236b42;padding-bottom:12px;margin-bottom:16px}
                h1{margin:0;font-size:22px;letter-spacing:.04em}h4{margin:0 0 4px;font-size:11px;text-transform:uppercase;color:#5f6b63}
                .g{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px}.b{border:1px solid #dcdfd6;border-radius:6px;padding:10px}
                table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border-bottom:1px solid #dcdfd6;padding:7px 6px;text-align:left}th{font-size:11px;text-transform:uppercase;color:#5f6b63}td.r,th.r{text-align:right}
                .tot td{font-weight:700;border-top:2px solid #1c2420}.ok{color:#236b42;font-weight:700}.no{color:#a23b2a;font-weight:700}
                .stamp{display:inline-block;padding:3px 10px;border:2px solid ${v.status === "Draft" ? "#a23b2a" : "#236b42"};color:${v.status === "Draft" ? "#a23b2a" : "#236b42"};font-weight:700;border-radius:4px;transform:rotate(-3deg)}
                .n{font-size:11px;color:#5f6b63;margin-top:12px}ul{margin:4px 0 0 18px;padding:0}
            </style></head><body>
                <div class="top"><div><h1>COMMERCIAL INVOICE</h1><div>No. <strong>${v.id}</strong></div><div>Issued ${trDate(v.issuedAt || v.createdAt)} · Due ${trDate(v.dueAt)}</div></div><div style="text-align:right"><span class="stamp">${v.status.toUpperCase()}${v.status === "Paid" ? " (DEMO)" : ""}</span><div style="margin-top:8px"><strong>Agrofix</strong><br>Trade documentation</div></div></div>
                <div class="g">${party("Exporter (seller)", v.exporter)}${party("Importer (buyer)", v.importer)}</div>
                <div class="g"><div class="b"><h4>Shipment</h4>Route: ${E(v.route.from)} → ${E(v.route.to)}<br>Mode: ${E(v.route.mode)} · Transit ${E(v.route.transit)}<br>Port of loading: ${E(v.exporter.port || v.route.from)}<br>Port of discharge: ${E(v.importer.port || v.route.to)}<br>Incoterm: ${E(v.incoterm)}</div><div class="b"><h4>Payment</h4>Terms: ${E(v.terms)}<br>Currency: USD<br>Settlement: USDC on Solana (simulated in this demo)<br>Import duty est. ${v.tariff}% (${trUSD(v.duty)}), payable by importer</div></div>
                <table><thead><tr><th>Description</th><th>HS code</th><th class="r">Quantity</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead><tbody>
                <tr><td>${E(v.commodity)}</td><td>${E(v.hs)}</td><td class="r">${Number(v.qty).toLocaleString()} t</td><td class="r">${trUSD(v.unitPrice)}</td><td class="r">${trUSD(v.goods)}</td></tr>
                ${v.freight ? `<tr><td colspan="4">Freight (${E(v.route.mode)})</td><td class="r">${trUSD(v.freight)}</td></tr>` : ""}${v.insurance ? `<tr><td colspan="4">Insurance</td><td class="r">${trUSD(v.insurance)}</td></tr>` : ""}
                <tr class="tot"><td colspan="4">Total due (USD)</td><td class="r">${trUSD(v.total)}</td></tr></tbody></table>
                <div class="b"><h4>Shipping documents and compliance</h4><ul><li>${doc}</li><li>Packing list</li><li>Certificate of origin</li><li>Phytosanitary certificate</li><li>Export requirement: ${E(v.exportReq || "n/a")}</li><li>Import requirement: ${E(v.importReq || v.rule || "n/a")} (import tariff ${v.tariff}%)</li><li>Export levy: ${v.exportLevy || 0}% (indicative)</li></ul></div>
                <p class="n">We declare that the particulars above are true and correct. ${v.status === "Draft" ? "<strong>DRAFT: not valid for customs or payment until both parties are verified and the invoice is issued.</strong>" : ""} ${sample ? "One or more parties are sample-registry records, so this document is for demonstration." : ""}<br>Generated by Agrofix · reference prices are indicative.</p>
            </body></html>`;
}

export function viewInvoice(id: string) {
  if (!getState().invoices.find((x) => x.id === id)) return;
  setUi({ invoiceView: id });
}

export function closeInvoiceView() {
  setUi({ invoiceView: null });
}

export function printInvoice(id: string) {
  const v = getState().invoices.find((x) => x.id === id);
  if (!v) return;
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  f.srcdoc = invoiceDocHTML(v);
  f.onload = () => {
    try {
      f.contentWindow!.focus();
      f.contentWindow!.print();
    } catch {
      showToast("Printing is blocked here. Use Download instead.", "error");
    }
    setTimeout(() => f.remove(), 2000);
  };
  document.body.appendChild(f);
}

export function downloadInvoice(id: string) {
  const v = getState().invoices.find((x) => x.id === id);
  if (!v) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([invoiceDocHTML(v)], { type: "text/html" }));
  a.download = v.id + ".html";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
