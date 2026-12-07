/**
 * Dispute Management Centre, the administrator's case view (legacy/index.html 3611-3681).
 * Disputes pause an order at its stage; a decision resumes it, cancels it or escalates the case.
 */
import { disputeActive } from "../p2p/orders";
import { saveOrders } from "../p2p/data";
import { getState } from "../store";
import { setUi, showToast } from "./core";
import { dcRender, disputeLog, orderEvent, orderStatus, renderOrders } from "./p2p";

export const DC_STATUSES = ["Open", "Under Review", "Awaiting Seller Response", "Awaiting Buyer Response", "Escalated", "Resolved"];
export const DC_STEPS = ["Order placed", "Seller accepted", "Payment status", "Dispatched", "Delivered", "Completed"];

const dc = () => getState().ui.disputeCentre;

export function openDisputeCentre() {
  setUi({ disputeCentre: { ...dc(), open: true, rev: dc().rev + 1 } });
}
export function closeDisputeCentre() {
  setUi({ disputeCentre: { ...dc(), open: false } });
}
export function dcSetFilter(filter: string) {
  setUi({ disputeCentre: { ...dc(), filter, openId: null, rev: dc().rev + 1 } });
}
/** Opens a case (or the list, with null) and scrolls the overlay to the top. */
export function dcOpen(id: number | null) {
  setUi({ disputeCentre: { ...dc(), openId: id, rev: dc().rev + 1, top: dc().top + 1 } });
}

const activeOrder = (id: number) => {
  const o = getState().p2p.orders.find((x) => x.id === id);
  return o && disputeActive(o) ? o : undefined;
};

export function dcSetStatus(id: number, st: string) {
  const o = activeOrder(id);
  if (!o) return;
  o.dispute!.status = st;
  disputeLog(o.dispute!, "Status changed to " + st);
  orderEvent(o, "Dispute " + o.dispute!.id + " · " + st);
  renderOrders();
  dcRender();
}

export function dcRequestInfo(id: number, to: string, rawText: string) {
  const o = activeOrder(id);
  if (!o) return;
  const text = rawText.trim();
  if (!text) return showToast("Describe the information you need.", "error");
  const d = o.dispute!;
  const now = new Date().toISOString();
  d.requests.push({ to, text, at: now, response: undefined });
  d.status = to === "Seller" ? "Awaiting Seller Response" : "Awaiting Buyer Response";
  disputeLog(d, "Information requested from " + to + "; status changed to " + d.status);
  orderEvent(o, "Agrofix requested information from the " + to.toLowerCase() + " on dispute " + d.id);
  renderOrders();
  dcRender();
  showToast("Request sent to the " + to.toLowerCase() + ".", "success");
}

export function dcNote(id: number, rawText: string) {
  const o = activeOrder(id);
  if (!o) return;
  const t = rawText.trim();
  if (!t) return showToast("Write a note first.", "error");
  disputeLog(o.dispute!, "Admin note: " + t);
  saveOrders(getState().p2p.orders);
  dcRender();
}

export function dcDecide(id: number, outcome: string | null, rawReason: string) {
  const o = activeOrder(id);
  if (!o) return;
  const d = o.dispute!;
  const reason = rawReason.trim();
  if (!outcome) return showToast("Choose a resolution outcome.", "error");
  if (!reason) return showToast("Enter the reason for the decision.", "error");
  const now = new Date().toISOString();
  const stage = o.status;
  if (outcome === "resume") {
    d.decisions.push({ outcome: "Resume transaction", reason, at: now });
    d.status = "Resolved";
    d.outcome = "Resume transaction";
    d.outcomeReason = reason;
    d.closedAt = now;
    disputeLog(d, 'Resolved · transaction resumed at "' + stage + '"');
    orderEvent(o, "Dispute " + d.id + ' resolved · transaction resumes from "' + stage + '"');
    showToast('Dispute closed. The order resumes from "' + stage + '".', "success");
  } else if (outcome === "refund") {
    d.decisions.push({ outcome: "Refund or cancel", reason, at: now });
    d.status = "Resolved";
    d.outcome = "Refund or cancel";
    d.outcomeReason = reason;
    d.closedAt = now;
    o.cancelledAtStage = stage;
    o.paymentStatus = /secured|eligible/i.test(o.paymentStatus || "") ? "Refund due · demo only" : "No payment taken · demo";
    disputeLog(d, 'Resolved · order cancelled (was at "' + stage + '")');
    orderStatus(o, "Cancelled · dispute outcome", "Dispute " + d.id + " resolved: refund or cancel. Reason: " + reason);
    showToast("Dispute closed. Order cancelled and outcome recorded.", "success");
  } else {
    d.decisions.push({ outcome: "Escalate", reason, at: now });
    d.status = "Escalated";
    (d as { escalatedAt?: string }).escalatedAt = now;
    disputeLog(d, "Escalated for further investigation: " + reason);
    orderEvent(o, "Dispute " + d.id + ' escalated · order remains paused at "' + stage + '"');
    showToast("Case escalated. The order stays paused.", "info");
  }
  renderOrders();
  dcRender();
}
