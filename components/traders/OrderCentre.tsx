"use client";
/**
 * Orders view of the marketplace (legacy #p2pOrderCentre 2917-2928, renderP2POrders 3803-3830,
 * p2pDisputeCardHTML 3605-3608) and the Orders badge / alert (p2pUpdateOrderAlerts 3567-3580).
 */
import { Fragment, type ReactNode } from "react";
import { orderAction, p2pUnit, setOrderView, setP2PMode, type OrderAction } from "@/lib/actions/p2p";
import { p2pDisplayQty, p2pMoney, type Order } from "@/lib/p2p/data";
import { disputeActive, isMine, needsAction, ORDER_STEPS, orderAlerts, orderPriority, orderStep, type OrderView } from "@/lib/p2p/orders";
import { useApp } from "@/lib/store";

const lines = (items: { label: string; at: string }[]) =>
  items.map((h, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {`${h.label} · ${new Date(h.at).toLocaleString()}`}
    </Fragment>
  ));

function DisputeNote({ o }: { o: Order }) {
  const d = o.dispute;
  if (!d) return null;
  const pend = d.requests.filter((r) => !r.response);
  return (
    <div className="p2p-order-note">
      <strong>{`Dispute ${d.id} · ${d.status}`}</strong>
      {disputeActive(o) && (
        <>
          <br />
          {"Order paused at "}
          <strong>{o.status}</strong>
          {". It continues from this stage if the dispute is resolved in favour of continuing."}
        </>
      )}
      <br />
      <strong>Issue:</strong>
      {` ${d.reason}`}
      {pend.map((r, i) => (
        <Fragment key={i}>
          <br />
          <strong>{`Agrofix needs from ${r.to}:`}</strong>
          {` ${r.text}`}
        </Fragment>
      ))}
      {d.status === "Resolved" && (
        <>
          <br />
          <strong>Outcome:</strong>
          {` ${d.outcome} · ${d.outcomeReason}`}
        </>
      )}
    </div>
  );
}

function OrderCard({ o, view }: { o: Order; view: OrderView }) {
  const listings = useApp((s) => s.p2p.listings);
  const unit = useApp((s) => p2pUnit(s));
  const isComplete = String(o.status).startsWith("Completed");
  const isDisputed = disputeActive(o);
  const isCancelled = String(o.status).startsWith("Cancelled");
  const current = orderStep(o);
  const btn = (action: OrderAction, label: string, primary = false) => (
    <button key={action} className={primary ? "primary" : undefined} onClick={() => orderAction(o.id, action)}>
      {label}
    </button>
  );
  let actions: ReactNode[] = [];
  const seller = view === "seller" || view === "all";
  const buyer = view === "buyer" || view === "all";
  if (seller) {
    if (o.status === "Awaiting seller acceptance") {
      if (!o.stockConfirmed) actions.push(btn("stock", "Confirm stock available", true));
      else
        actions.push(
          <span key="ok" className="p2p-reliability">
            ✓ Stock confirmed · demo
          </span>,
          btn("accept", "Accept order", true),
        );
      actions.push(btn("reject", "Reject"));
    }
    if (o.status === "Ready for dispatch") actions.push(btn("dispatch", "Mark dispatched", true));
    if (o.status === "In transit") actions.push(btn("delivered", "Mark delivered", true));
  }
  if (buyer) {
    if (["Awaiting delivery details", "Awaiting seller acceptance", "Awaiting payment confirmation"].includes(o.status))
      actions.push(btn("address", "Add / update delivery address"));
    if (o.status === "Awaiting payment confirmation") actions.push(btn("payment", "Simulate payment secured", true));
    if (o.status === "Awaiting buyer confirmation") actions.push(btn("confirm", "Confirm receipt", true));
    if (!isComplete && !isDisputed && !isCancelled && o.status !== "Rejected by seller") actions.push(btn("dispute", "Raise a dispute"));
  }
  if (isDisputed) {
    actions = [];
    if (seller) actions.push(btn("dispute-response", "Submit seller response / evidence", true));
    if (buyer) actions.push(btn("dispute-evidence", "Add buyer evidence / reply", true));
  }
  const history = o.history || [];
  const small = (label: string, value: string) => (
    <div className="p2p-muted text-[.78rem]">
      {`${label}: `}
      <strong>{value}</strong>
    </div>
  );
  return (
    <article className="p2p-order-card">
      <div className="p2p-order-card-head">
        <div>
          <strong>{`${o.commodity} · #${String(o.id).slice(-6)}`}</strong>
          <div className="p2p-muted text-[.78rem] mt-[.2rem]">
            {`Buyer: ${o.buyer || "Buyer"} · Seller: ${o.seller}`}
            {view === "seller" && !isMine(o, "seller", listings) && (
              <>
                {" · "}
                <em>demo: you are acting as this seller</em>
              </>
            )}
          </div>
        </div>
        <span className="flex gap-[.35rem] flex-wrap">
          <span className="p2p-order-pill">{o.status}</span>
          {o.dispute && <span className="p2p-order-pill [background:rgba(192,57,43,.15)]">{`⚖ Dispute: ${o.dispute.status}`}</span>}
          {needsAction(o, view, listings) && <span className="p2p-order-pill [background:rgba(35,107,66,.18)]">● Action needed</span>}
        </span>
      </div>
      <div className="p2p-order-meta">
        {(
          [
            ["Quantity", `${Number(p2pDisplayQty(o.quantity, unit)).toLocaleString()} ${unit}`],
            ["Agreed value", p2pMoney(o.total)],
            ["Payment status", o.paymentStatus || "Not paid · demo"],
            ["Stock confirmation", o.stockConfirmed ? "Seller confirmed · demo" : "Awaiting seller confirmation"],
            ["Delivery method", "Direct to buyer"],
            ["Destination", [o.destinationCity, o.destinationCountry].filter(Boolean).join(", ") || "Awaiting buyer address"],
            ["Estimated delivery", o.deliveryEstimate || "Seller to confirm"],
          ] as const
        ).map(([l, v]) => (
          <div key={l}>
            <small>{l}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {o.stockConfirmed && (
        <div className="p2p-order-note">
          {`Seller stock confirmation: ${Number(o.stockConfirmedQuantity || o.quantity).toLocaleString()} tonnes declared available; ${o.stockAllocated ? "order quantity allocated to this order" : ""}. Demo declaration only; production requires evidence and periodic revalidation.`}
        </div>
      )}
      <div className="p2p-order-timeline">
        {ORDER_STEPS.map((st, i) => (
          <span key={st} className={`p2p-order-step ${i <= current ? "done" : ""}`}>{`${i + 1}. ${st}`}</span>
        ))}
      </div>
      {o.trackingReference && small("Dispatch reference", o.trackingReference)}
      {o.dispatchEvidence && <div className="p2p-muted text-[.78rem]">{`Dispatch evidence: ${o.dispatchEvidence}`}</div>}
      {o.deliveryEvidence && <div className="p2p-muted text-[.78rem]">{`Delivery evidence: ${o.deliveryEvidence}`}</div>}
      {o.deliveryAddress && <div className="p2p-muted text-[.78rem]">{`Delivery address: ${o.deliveryAddress}`}</div>}
      <DisputeNote o={o} />
      <div className="p2p-order-actions">
        {actions.length ? actions : <span className="p2p-muted text-[.78rem]">No action required at this stage.</span>}
      </div>
      <details className="p2p-order-history">
        <summary>Order activity history</summary>
        {history.length ? lines(history) : "No activity recorded."}
      </details>
    </article>
  );
}

function OrderList() {
  const orders = useApp((s) => s.p2p.orders);
  const listings = useApp((s) => s.p2p.listings);
  const view = useApp((s) => s.p2p.orderView);
  const visible = orders.filter(
    (o) => view === "all" || (view === "buyer" ? isMine(o, "buyer", listings) : isMine(o, "seller", listings) || isMine(o, "buyer", listings)),
  );
  const active = orders.filter(
    (o) => !String(o.status).startsWith("Completed") && o.status !== "Rejected by seller" && !String(o.status).startsWith("Cancelled"),
  ).length;
  const summary: [string, number][] = [
    ["Needs action", visible.filter((o) => needsAction(o, view, listings)).length],
    ["Disputes", orders.filter(disputeActive).length],
    ["In progress", active],
    ["Completed", orders.filter((o) => String(o.status).startsWith("Completed")).length],
  ];
  const sorted = visible
    .slice()
    .sort((a, b) => orderPriority(a, listings) - orderPriority(b, listings) || (b.createdAt || "").localeCompare(a.createdAt || ""));
  return (
    <>
      <div id="p2pOrderSummary" className="p2p-order-summary">
        {summary.map(([l, n]) => (
          <div key={l}>
            <small>{l}</small>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div id="p2pOrdersList">
        {sorted.length ? (
          sorted.map((o) => <OrderCard key={o.id} o={o} view={view} />)
        ) : (
          <p className="p2p-muted">No orders yet. Place an order from a listing or accept a buyer offer to see its progress here.</p>
        )}
      </div>
    </>
  );
}

export function OrderCentre() {
  const view = useApp((s) => s.p2p.orderView);
  const rev = useApp((s) => s.p2p.ordersRev);
  const unit = useApp((s) => p2pUnit(s));
  const tab = (v: OrderView, id: string, label: string) => (
    <button type="button" className={view === v ? "active" : ""} id={id} onClick={() => setOrderView(v)}>
      {label}
    </button>
  );
  return (
    <div className="p2p-order-centre" id="p2pOrderCentre">
      <div className="section-title">Orders & disputes</div>
      <p className="p2p-muted text-[.82rem] [margin:.25rem_0]">
        Follow every order from placement through seller acceptance, payment status, dispatch, delivery and completion.
      </p>
      <div className="p2p-order-tabs" role="tablist" aria-label="Order management views">
        {tab("buyer", "p2pTabBuyer", "My Orders")}
        {tab("seller", "p2pTabSeller", "Sales & Orders")}
        {tab("all", "p2pTabAll", "All Activity")}
      </div>
      {/* The original rebuilt the summary and cards on every change (closing open histories). */}
      <Fragment key={`${rev}|${unit}`}>
        <OrderList />
      </Fragment>
      <div className="p2p-order-note">
        <strong>Payment protection in this demo:</strong>
        {
          " Payment and release steps are simulations only. Agrofix does not receive, custody or escrow funds here. A live protected-payment flow would require an appropriately licensed payment/escrow partner. Goods travel directly from seller to buyer; Agrofix does not receive or warehouse the goods."
        }
      </div>
    </div>
  );
}

/** Count on the Orders mode button. */
export function OrdersBadge() {
  const orders = useApp((s) => s.p2p.orders);
  const listings = useApp((s) => s.p2p.listings);
  const n = orderAlerts(orders, listings).attention;
  return (
    <span className="p2p-badge" id="p2pOrdersBadge" style={{ display: n ? "inline-flex" : "none" }}>
      {n || ""}
    </span>
  );
}

/** "📦 N open orders · …  View orders →" strip, hidden in Orders mode. */
export function OrdersAlert() {
  const orders = useApp((s) => s.p2p.orders);
  const listings = useApp((s) => s.p2p.listings);
  const mode = useApp((s) => s.p2p.mode);
  const { open, disputes, act } = orderAlerts(orders, listings);
  if ((!open && !disputes) || mode === "orders") return <div id="p2pOrdersAlert" className="p2p-orders-alert [display:none]"></div>;
  const bits: ReactNode[] = [<strong key="o">{`📦 ${open} open order${open === 1 ? "" : "s"}`}</strong>];
  if (disputes)
    bits.push(
      <span key="d" className="text-[#a23b2a] font-[700]">
        {`⚖ ${disputes} open dispute${disputes === 1 ? "" : "s"}`}
      </span>,
    );
  if (act) bits.push(`${act} need${act === 1 ? "s" : ""} your action`);
  return (
    <div id="p2pOrdersAlert" className="p2p-orders-alert" style={{ display: "flex" }}>
      <div>
        {/* One text node per run of text, as bits.join(' · ') produced. */}
        {bits.map((b, i) =>
          typeof b === "string" ? (
            <Fragment key={i}>{` · ${b}`}</Fragment>
          ) : (
            <Fragment key={i}>
              {i > 0 && " · "}
              {b}
            </Fragment>
          ),
        )}
      </div>
      <button className="p2p-action" type="button" onClick={() => setP2PMode("orders")}>
        View orders →
      </button>
    </div>
  );
}
