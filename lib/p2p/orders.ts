/**
 * Order rules of the marketplace (legacy/index.html 3551-3583): whose order it is, which side must act,
 * open/closed, list priority and dispute state.
 */
import { OWN, P2P_DEMO_SELLER, type Listing, type Order } from "./data";

export type OrderView = "buyer" | "seller" | "all";

export const disputeActive = (o?: Order) => !!(o && o.dispute && o.dispute.status !== "Resolved");

export function isMine(o: Order, side: "buyer" | "seller", listings: Listing[]) {
  if (side === "buyer") return String(o.buyer || "").includes("You");
  if (o.seller === P2P_DEMO_SELLER || o.sellerOwner === OWN) return true;
  const l = listings.find((x) => x.id === o.listingId);
  return !!(l && l.owner === OWN);
}

export function orderClosed(o: Order) {
  const st = String(o.status);
  return st.startsWith("Completed") || st.startsWith("Cancelled") || st === "Rejected by seller";
}

export function needsAction(o: Order, view: OrderView, listings: Listing[]) {
  if (disputeActive(o) || orderClosed(o)) return false;
  const b = ["Awaiting delivery details", "Awaiting payment confirmation", "Awaiting buyer confirmation"].includes(o.status) && isMine(o, "buyer", listings);
  const sl = ["Awaiting seller acceptance", "Ready for dispatch", "In transit"].includes(o.status) && isMine(o, "seller", listings);
  return view === "buyer" ? b : view === "seller" ? sl : b || sl;
}

export const orderPriority = (o: Order, listings: Listing[]) =>
  disputeActive(o) ? 0 : needsAction(o, "all", listings) ? 1 : orderClosed(o) ? 3 : 2;

/** Which tab the Orders view opens on: the side with more to do (p2pSetMode). */
export function pickOrderView(orders: Order[], listings: Listing[]): OrderView {
  const count = (side: "buyer" | "seller") =>
    orders.filter((o) => needsAction(o, side, listings) || (disputeActive(o) && isMine(o, side, listings))).length;
  return count("seller") > count("buyer") ? "seller" : "buyer";
}

/** Badge count and alert line (p2pUpdateOrderAlerts). */
export function orderAlerts(orders: Order[], listings: Listing[]) {
  const mine = orders.filter((o) => isMine(o, "buyer", listings) || isMine(o, "seller", listings));
  const open = mine.filter((o) => !orderClosed(o)).length;
  const disputes = mine.filter(disputeActive).length;
  const act = mine.filter((o) => needsAction(o, "all", listings)).length;
  return { open, disputes, act, attention: disputes + act };
}

/** The six progress steps and how far an order has got. */
export const ORDER_STEPS = ["Order placed", "Seller accepted", "Payment status", "Dispatched", "Delivered", "Completed"];
export function orderStep(o: Order) {
  const isComplete = String(o.status).startsWith("Completed");
  let current = 0;
  if (["Awaiting payment confirmation", "Awaiting delivery details"].includes(o.status)) current = 1;
  if (["Ready for dispatch", "In transit", "Awaiting buyer confirmation"].includes(o.status)) current = 2;
  if (["In transit", "Awaiting buyer confirmation"].includes(o.status)) current = 3;
  if (o.status === "Awaiting buyer confirmation" || isComplete) current = 4;
  if (isComplete) current = 5;
  return current;
}
