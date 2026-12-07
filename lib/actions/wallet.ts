/**
 * Demo wallet (legacy 6316-6405): the wallet window, privacy toggle, copy ID, and the simulated
 * Add funds / Convert / Send / Withdraw actions.
 */
import { walletNumber } from "../format";
import { getState, setState, type WalletAction, type WalletAsset } from "../store";
import { saveWallet, setUi, showToast } from "./core";

export const WALLET_LABELS: Record<WalletAsset, string> = { usdc: "USDC", usd: "USD", ngn: "NGN", ghs: "GHS", kes: "KES" };

export function walletAssetDisplay(asset: WalletAsset, n: number): string {
  if (asset === "usdc") return `${walletNumber(n)} USDC`;
  if (asset === "ngn") return `₦${walletNumber(n, 0)}`;
  if (asset === "usd") return `$${walletNumber(n)}`;
  if (asset === "ghs") return `₵${walletNumber(n)}`;
  return `KES ${walletNumber(n, 0)}`;
}

/** openWalletMenu re-rendered the wallet (header figure included) before showing it. */
export function openWalletMenu() {
  setState((s) => ({ wallet: { ...s.wallet }, ui: { ...s.ui, walletOpen: true } }));
  document.body.classList.add("wallet-overlay-open");
}
export function closeWalletMenu() {
  setUi({ walletOpen: false });
  document.body.classList.remove("wallet-overlay-open");
}
export function toggleWalletPrivacy() {
  setState((s) => ({ wallet: { ...s.wallet, hidden: !s.wallet.hidden } }));
}
export function copyWalletAddress(value: string) {
  if (!value || value.includes("Generating") || value.includes("generated after")) {
    showToast("Wallet ID is not ready yet.", "info");
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText)
    navigator.clipboard.writeText(value).then(
      () => showToast("Demo wallet ID copied.", "success"),
      () => showToast("Could not copy wallet ID.", "error"),
    );
  else showToast("Copy is unavailable in this browser.", "info");
}

let actionCount = 0;
/** Each opening rebuilds the form (legacy fields.innerHTML), so it starts empty. */
export const walletActionKey = () => actionCount;
export function openWalletAction(action: WalletAction) {
  actionCount++;
  setUi({ walletAction: action });
}
export function closeWalletAction() {
  setUi({ walletAction: null });
}

export function submitWalletAction(action: WalletAction, data: FormData) {
  const s = getState();
  const balances = { ...s.wallet.balances };
  let title = "";
  let amountText = "";
  if (action === "fund") {
    const asset = data.get("asset") as WalletAsset;
    const amount = Number(data.get("amount"));
    if (!(amount > 0)) return;
    balances[asset] += amount;
    title = `Demo funds added · ${WALLET_LABELS[asset]}`;
    amountText = `+${walletNumber(amount)} ${WALLET_LABELS[asset]}`;
  } else if (action === "convert") {
    const from = data.get("from") as WalletAsset;
    const to = data.get("to") as WalletAsset;
    const amount = Number(data.get("amount"));
    if (from === to) {
      showToast("Choose two different assets.", "error");
      return;
    }
    if (!(amount > 0) || amount > balances[from]) {
      showToast("Enter a valid amount within your available demo balance.", "error");
      return;
    }
    const received = (amount * s.wallet.rates[from]) / s.wallet.rates[to];
    balances[from] -= amount;
    balances[to] += received;
    title = `Converted ${WALLET_LABELS[from]} to ${WALLET_LABELS[to]}`;
    amountText = `${walletNumber(amount)} ${WALLET_LABELS[from]} → ${walletNumber(received)} ${WALLET_LABELS[to]}`;
  } else {
    const amount = Number(data.get("amount"));
    if (!(amount > 0) || amount > balances.usdc) {
      showToast("Enter a valid amount within your available USDC balance.", "error");
      return;
    }
    if (action === "send" && String(data.get("address") || "").trim().length < 20) {
      showToast("Enter a valid-looking Solana address for this demo.", "error");
      return;
    }
    balances.usdc -= amount;
    title = action === "send" ? "Simulated USDC send" : "Simulated USDC withdrawal";
    amountText = `−${walletNumber(amount)} USDC`;
  }
  const activity = [{ title, amount: amountText, when: new Date().toLocaleString() }, ...s.wallet.activity].slice(0, 15);
  setState({ wallet: { ...s.wallet, balances, activity } });
  saveWallet();
  closeWalletAction();
  showToast(`${title} recorded in demo activity.`, "success");
}
