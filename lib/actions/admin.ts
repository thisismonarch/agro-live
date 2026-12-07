/**
 * Admin dashboard (legacy v63 openAdmin 8269-8290 as wrapped by v57 7733-7744 and v62 8264-8265) and
 * the Support window (v57 openSupport/v57SubmitTicket 7698-7718).
 * Final behaviour: five tabs; tickets follow Open → In progress → Resolved (Resolved can be reopened),
 * enterprise requests follow New → In review → Completed (Completed can be reopened for review).
 */
import { APPROVED_MERCHANTS_KEY, SUGGESTIONS_KEY, trSave, type Merchant } from "../intel/merchants";
import { getState, setState, type AdminTab } from "../store";
import { ENT_REQUESTS_KEY, loadEntRequests } from "./enterprise";
import { setUi, showToast } from "./core";
import { physicalInspection, reviewIdentity, reviewLocation } from "./p2p";

// ---------------------------------------------------------------- admin dashboard
let lastTab: AdminTab = "disputes";
/** openAdmin(): with no tab it reopens the last tab used (window.v56AdminTab). Every call redraws it. */
export function openAdmin(tab?: AdminTab) {
  lastTab = tab || lastTab;
  setState((s) => ({ ui: { ...s.ui, admin: lastTab, adminRev: s.ui.adminRev + 1 } }));
}
export function closeAdmin() {
  setUi({ admin: null });
}
const redraw = () => setState((s) => ({ ui: { ...s.ui, adminRev: s.ui.adminRev + 1 } }));

export const isDecided = (status: string | undefined) => status === "Approved" || status === "Rejected";

/**
 * v56Decide: approving adds the suggestion to the approved merchants.
 * Fixed G27: the original kept decided suggestions under "awaiting review", and approving twice added
 * the merchant twice. A suggestion can now be decided once.
 */
export function decideSuggestion(id: string, status: "Approved" | "Rejected") {
  const s = getState();
  const list = s.merchantSuggestions.map((x) => ({ ...x }));
  const sug = list.find((x) => x.id === id);
  if (!sug || isDecided(sug.status)) return;
  sug.status = status;
  trSave(SUGGESTIONS_KEY, list);
  let approved = s.approvedMerchants;
  if (status === "Approved") {
    approved = [...approved, { id: "a-" + id, name: sug.name, country: sug.country, role: sug.role, reg: sug.reg, verified: true } as unknown as Merchant];
    trSave(APPROVED_MERCHANTS_KEY, approved);
  }
  setState({ merchantSuggestions: list, approvedMerchants: approved });
  showToast(`${sug.name}: ${status.toLowerCase()}.`, "success");
  openAdmin("merchants");
}

/** v57VerifySeller: the three Agrofix review steps, then identity and stock marked verified (not saved). */
export function adminVerifySeller() {
  try {
    reviewIdentity();
  } catch {}
  try {
    reviewLocation();
  } catch {}
  try {
    physicalInspection();
  } catch {}
  setState((s) => {
    const v = s.p2p.verification;
    return { p2p: { ...s.p2p, verification: { ...v, identity: v.identity && /^Verified/.test(v.identity) ? v.identity : "Verified · demo", stock: "Verified · demo" } } };
  });
  showToast("Seller verified by Agrofix (demo).", "success");
  openAdmin("sellers");
}

// ---------------------------------------------------------------- support tickets
export const SUPPORT_KEY = "agrofixSupportTickets";
export interface Ticket {
  id: string;
  from: string;
  subject: string;
  category: string;
  message: string;
  status: string;
  submittedAt: string;
  resolvedAt?: string;
}
export function loadTickets(): Ticket[] {
  try {
    return JSON.parse(localStorage.getItem(SUPPORT_KEY) || "[]");
  } catch {
    return [];
  }
}
const saveTickets = (l: Ticket[]) => localStorage.setItem(SUPPORT_KEY, JSON.stringify(l));

const TICKET_NEXT: Record<string, string[]> = { Open: ["In progress", "Resolved"], "In progress": ["Resolved"], Resolved: ["Open"] };
export function setTicketStatus(id: string, status: string) {
  const l = loadTickets();
  const t = l.find((x) => x.id === id);
  if (!t) return;
  if (!(TICKET_NEXT[t.status] || []).includes(status)) {
    showToast(`A ${t.status.toLowerCase()} ticket cannot move to ${status.toLowerCase()}.`, "error");
    return;
  }
  t.status = status;
  if (status === "Resolved") t.resolvedAt = new Date().toLocaleString();
  saveTickets(l);
  redraw();
}

const REQ_NEXT: Record<string, string[]> = { New: ["In review"], "In review": ["Completed"], Completed: ["In review"] };
export function setRequestStatus(id: string, status: string) {
  const l = loadEntRequests();
  const r = l.find((x) => x.id === id);
  if (!r) return;
  const cur = r.status || "New";
  if (!(REQ_NEXT[cur] || []).includes(status)) {
    showToast(`A ${cur.toLowerCase()} request cannot move to ${status.toLowerCase()}.`, "error");
    return;
  }
  r.status = status;
  if (status === "Completed") r.completedAt = new Date().toLocaleString();
  localStorage.setItem(ENT_REQUESTS_KEY, JSON.stringify(l));
  redraw();
}

/** openSupport(prefill): each opening shows a fresh form. */
export function openSupport(prefill = "") {
  setState((s) => ({ ui: { ...s.ui, support: prefill, supportRev: s.ui.supportRev + 1 } }));
}
export function closeSupport() {
  setUi({ support: null });
}
export function submitTicket(d: Record<string, string>) {
  const list = loadTickets();
  list.unshift({ id: "t-" + Date.now(), from: "You (demo)", subject: d.subject, category: d.category, message: d.message, status: "Open", submittedAt: new Date().toLocaleString() });
  saveTickets(list);
  showToast("Ticket raised. The Agrofix team will reply here.", "success");
  openSupport();
}
