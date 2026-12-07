"use client";
/** "Enterprise features" cards on the Enterprise page (legacy v57Blocks 7645-7657). */
import { openEntRequest } from "@/lib/actions/enterprise";

const FEATURES: [string, string][] = [
  ["Team seats and roles", "Invite colleagues with buyer, seller, finance or read-only roles. Every action is logged."],
  ["Contract and forward buying", "Request for quotation across verified exporters, with fixed-price or forward contracts."],
  ["Warehouse receipts and inventory finance", "Use warehouse receipts as collateral for finance. Requests are reviewed by Agrofix."],
  ["EUDR traceability reports", "Plot-to-shipment traceability packs for deforestation-free and origin requirements."],
  ["Supplier scorecards", "Delivery reliability, quality and compliance history for every supplier you trade with."],
  ["ERP and API integration", "Connect prices, orders and invoices to your ERP through a secure API."],
  ["Custom market reports", "Scheduled reports for your commodities, countries and routes."],
  ["Dedicated analyst and SLA support", "A named analyst and priority response times for enterprise tickets."],
];

export default function EnterpriseFeatures() {
  return (
    <div id="enterpriseFeaturesBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">Enterprise features</div>
        <p className="v57-sub">
          Everything in Traders and Intelligence, plus the tools below. Request any of them and the Agrofix team will get in touch.
        </p>
        <div className="v57-grid">
          {FEATURES.map(([t, d]) => (
            <div key={t} className="v57-card">
              <b>{t}</b>
              <p>{d}</p>
              <button className="btn-small" type="button" onClick={() => openEntRequest(t)}>
                Request
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
