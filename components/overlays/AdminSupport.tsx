"use client";
/**
 * Admin dashboard (#adminDashboard, legacy v63 openAdmin 8269-8290, v62RenderTickets 8254-8263,
 * v63RenderEnt 8301-8316) and Support (#supportOverlay, v57 openSupport 7698-7712).
 * Both were created on first use and appended to <body>; neither closes on a backdrop click.
 * Stored text is shown as text (the original inserted some of it as HTML).
 */
import type { FormEvent } from "react";
import {
  adminVerifySeller,
  closeAdmin,
  closeSupport,
  decideSuggestion,
  isDecided,
  loadTickets,
  openAdmin,
  setRequestStatus,
  setTicketStatus,
  submitTicket,
} from "@/lib/actions/admin";
import { openDisputeCentre } from "@/lib/actions/disputes";
import { ENT_FEATURES, loadEntRequests } from "@/lib/actions/enterprise";
import { allMerchants } from "@/lib/intel/lanes";
import { useApp, type AdminTab } from "@/lib/store";

const TABS: [AdminTab, string][] = [
  ["disputes", "Dispute management"],
  ["tickets", "Support tickets"],
  ["merchants", "Merchant verification"],
  ["sellers", "Seller verification"],
  ["enterprise", "Enterprise requests"],
];

function Tickets() {
  const t = loadTickets();
  if (!t.length) return <p className="dc-muted">No support tickets yet.</p>;
  return (
    <>
      {t.map((x) => (
        <div key={x.id} className="v56-row">
          <div>
            <b>{x.subject}</b>
            <div className="dc-muted">{`${x.from} · ${x.category} · ${x.submittedAt}${x.resolvedAt ? " · resolved " + x.resolvedAt : ""}`}</div>
            <p className="v57-sub">{x.message}</p>
          </div>
          <div className="v56-actions">
            <span className="badge">{x.status}</span>
            {x.status === "Open" ? (
              <>
                <button className="btn-small" onClick={() => setTicketStatus(x.id, "In progress")}>
                  Start progress
                </button>
                <button className="btn-small" onClick={() => setTicketStatus(x.id, "Resolved")}>
                  Resolve
                </button>
              </>
            ) : x.status === "In progress" ? (
              <button className="btn-small" onClick={() => setTicketStatus(x.id, "Resolved")}>
                Resolve
              </button>
            ) : (
              <button className="btn-small" onClick={() => setTicketStatus(x.id, "Open")}>
                Reopen ticket
              </button>
            )}
          </div>
        </div>
      ))}
    </>
  );
}

function Merchants() {
  const all = useApp((s) => s.merchantSuggestions);
  useApp((s) => s.approvedMerchants);
  const pend = all.filter((x) => !isDecided(x.status));
  const done = all.filter((x) => isDecided(x.status));
  return (
    <>
      <h3>{`Suggestions awaiting review (${pend.length})`}</h3>
      {pend.length ? (
        pend.map((s) => (
          <div key={s.id} className="v56-row">
            <div>
              <b>{s.name}</b>
              {` · ${s.country} · ${s.role}`}
              <div className="dc-muted">{`Reg ${s.reg} · TIN ${s.tin} · ${s.address} · ${s.contact}`}</div>
            </div>
            <div className="v56-actions">
              <button className="btn-small" onClick={() => decideSuggestion(s.id, "Approved")}>
                Approve
              </button>
              <button className="btn-small" onClick={() => decideSuggestion(s.id, "Rejected")}>
                Reject
              </button>
            </div>
          </div>
        ))
      ) : (
        <p className="dc-muted">No suggestions waiting.</p>
      )}
      {done.length > 0 && (
        <>
          <h3 className="mt-[1rem]">{`Reviewed (${done.length})`}</h3>
          {done.map((x) => (
            <div key={x.id} className="v56-row">
              <div>
                <b>{x.name}</b>
                {` · ${x.country} · ${x.role}`}
              </div>
              <div className="v56-actions">
                <span className="badge">{x.status}</span>
              </div>
            </div>
          ))}
        </>
      )}
      <h3 className="mt-[1rem]">Approved list</h3>
      <p className="dc-muted">{`${allMerchants().length} merchants can be selected for invoices.`}</p>
    </>
  );
}

function Sellers() {
  const s = useApp((st) => st.p2p.verification);
  return (
    <>
      <div className="v56-row">
        <div>
          <b>Demo seller account</b>
          <div className="dc-muted">{`Identity: ${s.identity || "Not submitted"} · Stock: ${s.stock || "Not submitted"}`}</div>
        </div>
        <div className="v56-actions">
          <button className="btn-small" onClick={adminVerifySeller}>
            Mark verified
          </button>
        </div>
      </div>
      <p className="dc-muted">A seller can list commodities only when identity and stock are both verified. Agrofix records these checks.</p>
    </>
  );
}

function Requests() {
  const l = loadEntRequests();
  if (!l.length) return <p className="dc-muted">No Enterprise requests yet. Requests appear here when a customer uses a feature’s Request button.</p>;
  const labelOf = (feature: string, key: string) => (ENT_FEATURES[feature]?.fields || []).find((x) => x.n === key)?.l ?? key;
  return (
    <>
      <p className="dc-muted">{`${l.length} request${l.length === 1 ? "" : "s"} from Enterprise customers. Each one is kept separate from support tickets.`}</p>
      {l.map((r) => {
        const st = r.status || "New";
        return (
          <div key={r.id} className="v56-row">
            <div className="flex-[1]">
              <b>{r.feature}</b>
              <div className="dc-muted">{`Submitted ${r.submittedAt}${r.completedAt ? " · completed " + r.completedAt : ""}`}</div>
              <div className="text-[14px] mt-[6px] leading-[1.6]">
                {Object.entries(r.details || {})
                  .filter(([, val]) => String(val).trim() !== "")
                  .map(([k, val]) => (
                    <div key={k}>
                      <span className="dc-muted">{`${labelOf(r.feature, k)}:`}</span>
                      {` ${String(val)}`}
                    </div>
                  ))}
              </div>
            </div>
            <div className="v56-actions">
              <span className="badge">{st}</span>
              {st === "New" ? (
                <button className="btn-small" onClick={() => setRequestStatus(r.id, "In review")}>
                  Start review
                </button>
              ) : st === "In review" ? (
                <button className="btn-small" onClick={() => setRequestStatus(r.id, "Completed")}>
                  Mark completed
                </button>
              ) : (
                <button className="btn-small" onClick={() => setRequestStatus(r.id, "In review")}>
                  Reopen for review
                </button>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}

export function AdminDashboard() {
  const tab = useApp((s) => s.ui.admin);
  const rev = useApp((s) => s.ui.adminRev);
  if (!tab) return null;
  return (
    <div id="adminDashboard" className="v56-admin" style={{ display: "flex" }}>
      <div className="v56-admin-card">
        <div className="v56-admin-head">
          <h2>Admin dashboard</h2>
          <button className="btn-small" onClick={closeAdmin}>
            Close
          </button>
        </div>
        <div className="v56-admin-tabs">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" className={k === tab ? "on" : ""} onClick={() => openAdmin(k)}>
              {l}
            </button>
          ))}
        </div>
        {/* Rebuilt on every openAdmin call, which also reset its scroll position. */}
        <div className="v56-admin-body" id="adminBody" key={rev}>
          {tab === "disputes" && (
            <>
              <p className="dc-muted">Open disputes are handled in the Dispute Management Centre, where evidence is reviewed and decisions are recorded.</p>
              <button
                className="btn-small"
                type="button"
                onClick={() => {
                  closeAdmin();
                  openDisputeCentre();
                }}
              >
                Open Dispute Management Centre
              </button>
            </>
          )}
          {tab === "tickets" && <Tickets />}
          {tab === "merchants" && <Merchants />}
          {tab === "sellers" && <Sellers />}
          {tab === "enterprise" && <Requests />}
        </div>
      </div>
    </div>
  );
}

const CATEGORIES = ["Account", "Trading and orders", "Merchant or invoice", "Verification", "Disputes", "Enterprise request", "Other"];

export function SupportOverlay() {
  const prefill = useApp((s) => s.ui.support);
  const rev = useApp((s) => s.ui.supportRev);
  if (prefill === null) return null;
  const mine = loadTickets().filter((t) => t.from === "You (demo)");
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submitTicket(Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>);
  };
  return (
    <div id="supportOverlay" className="dc-overlay open">
      <div className="dc-panel max-w-[720px]" key={rev}>
        <div className="dc-head">
          <div>
            <h2 className="text-[1.1rem]">Support</h2>
            <div className="dc-muted">Raise a ticket and the Agrofix team will reply here. Your tickets and their status are listed below.</div>
          </div>
          <button className="btn-small" type="button" onClick={closeSupport}>
            Close
          </button>
        </div>
        <form className="bo-field" onSubmit={onSubmit}>
          <label>Subject *</label>
          <input name="subject" required defaultValue={prefill} />
          <label>Category *</label>
          <select name="category">
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <label>Describe the issue *</label>
          <textarea name="message" rows={4} required></textarea>
          <div className="mt-[.75rem]">
            <button className="btn-small" type="submit">
              Raise ticket
            </button>
          </div>
        </form>
        <h3 className="mt-[1.2rem]">Your tickets</h3>
        {mine.length ? (
          mine.map((t) => (
            <div key={t.id} className="v56-row">
              <div>
                <b>{t.subject}</b>
                <div className="dc-muted">{`${t.category} · ${t.submittedAt}`}</div>
              </div>
              <span className="badge">{t.status}</span>
            </div>
          ))
        ) : (
          <p className="dc-muted">No tickets yet.</p>
        )}
      </div>
    </div>
  );
}
