"use client";
/** Dispute Management Centre (legacy #dcOverlay 8762; p2pDCRender / dcDetailHTML 3618-3662). */
import { Fragment, useLayoutEffect, useRef, type ReactNode } from "react";
import {
  closeDisputeCentre,
  dcDecide,
  dcNote,
  dcOpen,
  dcRequestInfo,
  dcSetFilter,
  dcSetStatus,
  DC_STATUSES,
  DC_STEPS,
} from "@/lib/actions/disputes";
import { p2pMoney, type Order } from "@/lib/p2p/data";
import { disputeActive, orderStep } from "@/lib/p2p/orders";
import { useApp } from "@/lib/store";

const fmt = (t?: string | null) => (t ? new Date(t).toLocaleString() : "—");

function CaseList({ cases, filter }: { cases: Order[]; filter: string }) {
  const count = (s: string) => (s === "All" ? cases.length : cases.filter((x) => x.dispute!.status === s).length);
  const list = cases
    .filter((x) => filter === "All" || x.dispute!.status === filter)
    .sort((a, b) => (b.dispute!.raisedAt || "").localeCompare(a.dispute!.raisedAt || ""));
  return (
    <>
      <div className="dc-chips">
        {["All", ...DC_STATUSES].map((s) => (
          <button key={s} className={`dc-chip ${filter === s ? "active" : ""}`} onClick={() => dcSetFilter(s)}>
            {`${s} (${count(s)})`}
          </button>
        ))}
      </div>
      {list.length ? (
        list.map((x) => {
          const d = x.dispute!;
          return (
            <div className="dc-card" key={x.id}>
              <div className="dc-row">
                <div>
                  <strong>{`${d.id} · ${x.commodity}`}</strong>
                  <div className="dc-muted">{`Order #${String(x.id).slice(-6)} · Buyer: ${x.buyer} · Seller: ${x.seller}`}</div>
                </div>
                <span className={`dc-pill ${d.status.replace(/ /g, "")}${d.status === "Open" ? " Open" : ""}`}>{d.status}</span>
              </div>
              <div className="dc-muted [margin:.4rem_0]">
                {"Order stage: "}
                <strong>{x.status}</strong>
                {`${disputeActive(x) ? " (paused)" : ""} · Raised ${fmt(d.raisedAt)}`}
                <br />
                {`Issue: ${d.reason}`}
              </div>
              <button className="dc-btn primary" onClick={() => dcOpen(x.id)}>
                {d.status === "Resolved" ? "View case" : "Open case"}
              </button>
            </div>
          );
        })
      ) : (
        <p className="dc-muted">No disputes match this filter. Disputes raised from Order management appear here.</p>
      )}
    </>
  );
}

function Controls({ o }: { o: Order }) {
  const d = o.dispute!;
  const party = useRef<HTMLSelectElement>(null);
  const req = useRef<HTMLTextAreaElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);
  const reason = useRef<HTMLTextAreaElement>(null);
  const decision = useRef<HTMLDivElement>(null);
  const outcome = () => decision.current?.querySelector<HTMLInputElement>('input[name="dcOutcome"]:checked')?.value ?? null;
  const opt = (value: string, title: string, body: ReactNode) => (
    <label className="dc-opt">
      <input type="radio" name="dcOutcome" value={value} />
      <span>
        <strong>{title}</strong>
        <br />
        <span className="dc-muted">{body}</span>
      </span>
    </label>
  );
  return (
    <>
      <div className="dc-sec">
        <h3>Case handling</h3>
        {d.status === "Open" && (
          <button className="dc-btn" onClick={() => dcSetStatus(o.id, "Under Review")}>
            Start review (Under Review)
          </button>
        )}
        <div className="mt-[.6rem]">
          <strong className="text-[.82rem]">Request additional information</strong>
          <select id="dcReqParty" ref={party}>
            <option>Seller</option>
            <option>Buyer</option>
          </select>
          <textarea id="dcReqText" rows={2} placeholder="What does Agrofix need? e.g. weighbridge ticket, photos, delivery note" ref={req}></textarea>
          <button className="dc-btn" onClick={() => dcRequestInfo(o.id, party.current!.value, req.current!.value)}>
            Send request
          </button>
        </div>
        <div className="mt-[.6rem]">
          <strong className="text-[.82rem]">Internal case note</strong>
          <textarea id="dcNoteText" rows={2} placeholder="Visible to administrators only" ref={note}></textarea>
          <button className="dc-btn" onClick={() => dcNote(o.id, note.current!.value)}>
            Add note
          </button>
        </div>
      </div>
      <div className="dc-sec" ref={decision}>
        <h3>Record decision</h3>
        {opt(
          "resume",
          "Resume transaction",
          <>
            {"Dispute resolved. The original order continues from "}
            <strong>{o.status}</strong>
            {"."}
          </>,
        )}
        {opt("refund", "Refund or cancel", "Transaction cannot proceed. The order is cancelled and the outcome and reason are recorded.")}
        {d.status !== "Escalated" &&
          opt("escalate", "Escalate", "Unresolved; needs further investigation. The order stays paused and the case stays open.")}
        <textarea id="dcReason" rows={3} placeholder="Reason for decision (required)" ref={reason}></textarea>
        <button className="dc-btn primary" onClick={() => dcDecide(o.id, outcome(), reason.current!.value)}>
          Record decision
        </button>
      </div>
    </>
  );
}

function CaseDetail({ o }: { o: Order }) {
  const d = o.dispute!;
  const active = disputeActive(o);
  const idx = orderStep(o);
  const evList = (p: string) => {
    const e = d.evidence.filter((x) => x.party === p);
    return e.length ? (
      e.map((x, i) => (
        <div className="dc-ev" key={i}>
          {x.text}
          <div className="dc-muted">{fmt(x.at)}</div>
        </div>
      ))
    ) : (
      <div className="dc-muted">No evidence submitted yet.</div>
    );
  };
  const onRecord = [
    o.dispatchEvidence && `Dispatch evidence on order: ${o.dispatchEvidence}`,
    o.trackingReference && `Dispatch reference: ${o.trackingReference}`,
    o.deliveryEvidence && `Delivery evidence on order: ${o.deliveryEvidence}`,
  ].filter(Boolean) as string[];
  const grid: [string, string][] = [
    ["Order", `#${String(o.id).slice(-6)}`],
    ["Quantity", `${Number(o.quantity).toLocaleString()} tonnes`],
    ["Value", p2pMoney(o.total)],
    ["Buyer", o.buyer],
    ["Seller", o.seller],
    ["Payment", o.paymentStatus || "—"],
    ["Destination", [o.destinationCity, o.destinationCountry].filter(Boolean).join(", ") || "—"],
    ["Order stage (retained)", o.status],
  ];
  return (
    <>
      <button className="dc-btn" onClick={() => dcOpen(null)}>
        ← All disputes
      </button>
      <div className="dc-head mt-[.8rem]">
        <div>
          <h2 className="text-[1.1rem]">{`${d.id} · ${o.commodity}`}</h2>
          <div className="dc-muted">{`Raised ${fmt(d.raisedAt)} by ${d.raisedBy}`}</div>
        </div>
        <span className={`dc-pill ${d.status.replace(/ /g, "")}`}>{d.status}</span>
      </div>
      <div className="dc-sec">
        <h3>Order details</h3>
        <div className="dc-grid">
          {grid.map(([l, v]) => (
            <div key={l}>
              <small>{l}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="dc-steps">
          {DC_STEPS.map((s, i) => (
            <span key={s} className={`dc-step ${i <= idx ? "done" : ""}`}>{`${i + 1}. ${s}`}</span>
          ))}
        </div>
        <div className="dc-muted mt-[.4rem]">
          {active ? "Transaction paused here and will resume from this stage if the case is resolved in favour of continuing." : ""}
        </div>
      </div>
      <div className="dc-sec">
        <h3>Evidence</h3>
        <div className="dc-cols">
          <div>
            <strong className="text-[.82rem]">Buyer</strong>
            {evList("Buyer")}
          </div>
          <div>
            <strong className="text-[.82rem]">Seller</strong>
            {evList("Seller")}
            {onRecord.map((t) => (
              <div className="dc-ev" key={t}>
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="dc-sec">
        <h3>Information requests</h3>
        {d.requests.length ? (
          d.requests.map((r, i) => (
            <div className="dc-ev" key={i}>
              <strong>{`To ${r.to}`}</strong>
              {` · ${fmt(r.at)}`}
              <br />
              {r.text}
              <br />
              {r.response ? (
                <>
                  <em>{`Response (${fmt(r.respondedAt)}):`}</em>
                  {` ${r.response}`}
                </>
              ) : (
                <em>Awaiting response…</em>
              )}
            </div>
          ))
        ) : (
          <div className="dc-muted">No information requests yet.</div>
        )}
      </div>
      {active ? (
        <Controls o={o} />
      ) : (
        <div className="dc-sec">
          <div className="dc-ev [border-left-color:#236b42]">
            <strong>{`Case closed · ${d.outcome}`}</strong>
            <br />
            {d.outcomeReason}
            <div className="dc-muted">{`Closed ${fmt(d.closedAt)}`}</div>
          </div>
        </div>
      )}
      <div className="dc-sec">
        <h3>Decisions</h3>
        {d.decisions.length ? (
          d.decisions.map((x, i) => (
            <div className="dc-ev" key={i}>
              <strong>{x.outcome}</strong>
              {` · ${fmt(x.at)}`}
              <br />
              {x.reason}
            </div>
          ))
        ) : (
          <div className="dc-muted">No decisions recorded.</div>
        )}
      </div>
      <details className="dc-sec">
        <summary>Case activity log</summary>
        <div className="dc-muted mt-[.4rem]">
          {d.log.map((x, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {`${x.label} · ${fmt(x.at)}`}
            </Fragment>
          ))}
        </div>
      </details>
    </>
  );
}

function Body() {
  const { filter, openId } = useApp((s) => s.ui.disputeCentre);
  const orders = useApp((s) => s.p2p.orders);
  const cases = orders.filter((o) => o.dispute);
  const o = openId != null ? cases.find((x) => x.id === openId) : undefined;
  return o ? <CaseDetail o={o} /> : <CaseList cases={cases} filter={filter} />;
}

export function DisputeCentre() {
  const { open, rev, top } = useApp((s) => s.ui.disputeCentre);
  const overlay = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (overlay.current) overlay.current.scrollTop = 0;
  }, [top]);
  if (!open) return null;
  return (
    <div className="dc-overlay open" id="dcOverlay" ref={overlay} onClick={(e) => e.target === e.currentTarget && closeDisputeCentre()}>
      <div className="dc-panel">
        <div className="dc-head">
          <div>
            <h2>⚖️ Dispute Management Centre</h2>
            <div className="dc-muted">Administrator view (demo). Disputes pause an order at its current stage; they never reset it.</div>
          </div>
          <button className="dc-btn" onClick={closeDisputeCentre}>
            Close ✕
          </button>
        </div>
        {/* The original rebuilt the body on every change, clearing typed text and closing the log. */}
        <div id="dcBody" key={rev}>
          <Body />
        </div>
      </div>
    </div>
  );
}
