"use client";
/**
 * The Agrofix Wallet window (#walletOverlay, legacy markup 2968-3011, renderWalletPage 6342-6356) and
 * the simulated wallet action dialog (#walletActionModal 3013-3023, openWalletAction 6383-6389).
 * Escape closes both; a click on the wallet's dark backdrop closes the wallet.
 */
import { useEffect, useMemo, useRef, type FormEvent } from "react";
import {
  closeWalletAction,
  closeWalletMenu,
  copyWalletAddress,
  openWalletAction,
  submitWalletAction,
  toggleWalletPrivacy,
  WALLET_LABELS,
  walletActionKey,
  walletAssetDisplay,
} from "@/lib/actions/wallet";
import { walletNumber } from "@/lib/format";
import { walletPortfolioTotal } from "@/lib/ledger";
import { getState, useApp, type WalletAction, type WalletAsset } from "@/lib/store";

const HIDDEN = "••••••";
const ASSETS: [WalletAsset, string][] = (Object.keys(WALLET_LABELS) as WalletAsset[]).map((k) => [k, WALLET_LABELS[k]]);

function AssetRow({ asset, icon, name, sub, note, featured }: { asset: WalletAsset; icon: string; name: string; sub: string; note: string; featured?: boolean }) {
  const n = useApp((s) => s.wallet.balances[asset]);
  const hidden = useApp((s) => s.wallet.hidden);
  return (
    <div className={`wallet-asset-row${featured ? " wallet-asset-featured" : ""}`}>
      <div className={`wallet-asset-icon${featured ? " wallet-icon-usdc" : ""}`}>{icon}</div>
      <div className="wallet-asset-meta">
        <strong>{name}</strong>
        <span>
          {`${sub} `}
          <i>·</i>
          {` ${asset === "usdc" ? "Solana" : "Fiat"}`}
        </span>
      </div>
      <div className="wallet-asset-amount">
        <strong data-wallet-asset={asset}>{hidden ? HIDDEN : walletAssetDisplay(asset, n)}</strong>
        <span>{note}</span>
      </div>
    </div>
  );
}

function WalletOverlay() {
  const open = useApp((s) => s.ui.walletOpen);
  const wallet = useApp((s) => s.wallet);
  const heavyTick = useApp((s) => s.heavyTick);
  const positions = useApp((s) => s.positions);
  const synthetic = useApp((s) => s.syntheticPositions);
  // Same moments as the header figure (renderWalletPage updated both).
  const total = useMemo(() => walletPortfolioTotal(getState()), [heavyTick, wallet, positions, synthetic]);
  const totalText = wallet.hidden ? HIDDEN : "$" + walletNumber(total);
  const address = wallet.address || "Generating demo wallet ID…";
  return (
    <div
      id="walletOverlay"
      className={`wallet-overlay${open ? " open" : ""}`}
      aria-hidden={open ? "false" : "true"}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeWalletMenu();
      }}
    >
      <div className="wallet-overlay-shell" role="dialog" aria-modal="true" aria-label="Agrofix Wallet">
        <div className="wallet-overlay-topbar">
          <div className="wallet-kicker">
            AGROFIX WALLET <span className="wallet-demo-tag">DEMO</span>
          </div>
          <button type="button" className="wallet-overlay-close" onClick={closeWalletMenu} aria-label="Close wallet">
            ×
          </button>
        </div>
        <div className="wallet-address-row">
          <div>
            <span>WALLET ADDRESS</span>
            <strong id="walletAddressDisplay">{address}</strong>
          </div>
          <button type="button" onClick={() => copyWalletAddress(address)}>
            Copy
          </button>
        </div>
        <section className="wallet-page">
          <div className="wallet-page-head">
            <div>
              <h1>Wallet</h1>
              <p>Manage your digital and local currency balances in one place.</p>
            </div>
            <div className="wallet-network-chip">
              <span>◎</span> USDC on Solana
            </div>
          </div>
          <div className="wallet-overview-card">
            <div className="wallet-total-block">
              <span className="wallet-overline">ESTIMATED PORTFOLIO VALUE</span>
              <strong id="walletPortfolioValue">{totalText}</strong>
              <small>Indicative USD value · simulated FX rates update periodically</small>
            </div>
            <div className="wallet-primary-block">
              <div className="wallet-primary-label">
                <span className="wallet-usdc-mark">$</span>
                <span>
                  USD Coin <small>USDC · Solana</small>
                </span>
              </div>
              <strong id="walletPrimaryBalance">
                {wallet.hidden ? (
                  HIDDEN
                ) : (
                  <>
                    {`${walletNumber(wallet.balances.usdc)} `}
                    <small>USDC</small>
                  </>
                )}
              </strong>
              <span className="wallet-network-caption">Solana network · SPL token</span>
            </div>
          </div>
          <div className="wallet-action-bar">
            <button type="button" onClick={() => openWalletAction("fund")}>
              <span>＋</span> Add funds
            </button>
            <button type="button" onClick={() => openWalletAction("convert")}>
              <span>⇄</span> Convert
            </button>
            <button type="button" onClick={() => openWalletAction("send")}>
              <span>↗</span> Send
            </button>
            <button type="button" onClick={() => openWalletAction("withdraw")}>
              <span>↓</span> Withdraw
            </button>
          </div>
          <div className="wallet-content-grid">
            <section className="wallet-panel wallet-assets-panel">
              <div className="wallet-panel-heading">
                <div>
                  <h2>Your assets</h2>
                  <p>Balances available in your demo wallet</p>
                </div>
                <button type="button" className="wallet-privacy-toggle" id="walletPrivacyToggle" onClick={toggleWalletPrivacy}>
                  {wallet.hidden ? "Show balances" : "Hide balances"}
                </button>
              </div>
              <AssetRow asset="usdc" icon="$" name="USD Coin" sub="USDC" note="Primary asset" featured />
              <AssetRow asset="ngn" icon="₦" name="Nigerian Naira" sub="NGN" note="Local currency" />
              <AssetRow asset="usd" icon="$" name="US Dollar" sub="USD" note="Fiat currency" />
              <AssetRow asset="ghs" icon="₵" name="Ghanaian Cedi" sub="GHS" note="Fiat currency" />
              <AssetRow asset="kes" icon="K" name="Kenyan Shilling" sub="KES" note="Fiat currency" />
            </section>
            <section className="wallet-panel wallet-activity-panel">
              <div className="wallet-panel-heading">
                <div>
                  <h2>Recent activity</h2>
                  <p>Your latest simulated wallet actions</p>
                </div>
              </div>
              <div id="walletActivityList" className="wallet-activity-list">
                {wallet.activity.length ? (
                  wallet.activity.map((a, i) => (
                    <div key={i} className="wallet-activity-item">
                      <span className="wallet-activity-dot"></span>
                      <div className="wallet-activity-copy">
                        <strong>{a.title}</strong>
                        <small>{`${a.when} · Demo`}</small>
                      </div>
                      <span className="wallet-activity-amount">{a.amount}</span>
                    </div>
                  ))
                ) : (
                  <div className="wallet-empty-state">No wallet activity yet. Your simulated actions will appear here.</div>
                )}
              </div>
            </section>
          </div>
          <div className="wallet-demo-disclaimer">
            <strong>Demo environment</strong>
            <span>
              All balances, rates and transactions are simulated for product demonstration. No real funds are held, and no deposits, transfers,
              withdrawals or on-chain transactions are executed.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

const CFG: Record<WalletAction, [string, string, string]> = {
  fund: ["Add demo funds", "Add a simulated balance. No payment will be collected.", "Add to demo wallet"],
  convert: ["Convert assets", "Exchange between illustrative demo balances using indicative demo FX rates that fluctuate periodically.", "Preview conversion"],
  send: ["Send USDC", "Simulate sending USDC to an external Solana address. Nothing will be broadcast.", "Simulate send"],
  withdraw: ["Withdraw USDC", "Simulate a USDC withdrawal. No funds will leave this demo wallet.", "Simulate withdrawal"],
};

function Field({ label, name, type = "number", placeholder = "" }: { label: string; name: string; type?: string; placeholder?: string }) {
  return (
    <div className="wallet-form-field">
      <label htmlFor={`walletField_${name}`}>{label}</label>
      <input
        id={`walletField_${name}`}
        name={name}
        type={type}
        min={type === "number" ? "0.000001" : undefined}
        step={type === "number" ? "any" : undefined}
        placeholder={placeholder}
        required
      />
    </div>
  );
}
function Select({ label, name, defaultValue, onChange }: { label: string; name: string; defaultValue?: string; onChange?: (el: HTMLSelectElement) => void }) {
  return (
    <div className="wallet-form-field">
      <label htmlFor={`walletField_${name}`}>{label}</label>
      <select id={`walletField_${name}`} name={name} required defaultValue={defaultValue} onChange={(e) => onChange?.(e.currentTarget)}>
        {ASSETS.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function ActionFields({ action }: { action: WalletAction }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = setTimeout(() => ref.current?.querySelector<HTMLElement>("input,select")?.focus(), 40);
    return () => clearTimeout(id);
  }, []);
  // Convert: "To" starts at NGN and moves off the "From" asset when they would match.
  const fromChanged = (from: HTMLSelectElement) => {
    const to = ref.current?.querySelector<HTMLSelectElement>('[name="to"]');
    if (to && to.value === from.value) to.value = ASSETS.find((a) => a[0] !== from.value)![0];
  };
  return (
    <div id="walletActionFields" ref={ref}>
      {action === "fund" && (
        <>
          <Select label="Asset" name="asset" />
          <Field label="Amount" name="amount" />
        </>
      )}
      {action === "convert" && (
        <>
          <Select label="From" name="from" onChange={fromChanged} />
          <Select label="To" name="to" defaultValue="ngn" />
          <Field label="Amount" name="amount" />
        </>
      )}
      {action === "send" && (
        <>
          <Field label="Destination Solana address" name="address" type="text" placeholder="Enter destination address" />
          <Field label="Amount (USDC)" name="amount" />
        </>
      )}
      {action === "withdraw" && <Field label="Amount (USDC)" name="amount" />}
    </div>
  );
}

function WalletActionModal() {
  const action = useApp((s) => s.ui.walletAction);
  const c = action ? CFG[action] : null;
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (action) submitWalletAction(action, new FormData(e.currentTarget));
  };
  return (
    <div id="walletActionModal" className={`wallet-action-modal${action ? " open" : ""}`} aria-hidden={action ? "false" : "true"}>
      <div className="wallet-action-dialog" role="dialog" aria-modal="true" aria-labelledby="walletActionTitle">
        <button type="button" className="wallet-modal-close" onClick={closeWalletAction} aria-label="Close">
          ×
        </button>
        <div className="wallet-kicker">
          AGROFIX WALLET <span className="wallet-demo-tag">SIMULATED</span>
        </div>
        <h2 id="walletActionTitle">{c ? c[0] : "Wallet action"}</h2>
        <p id="walletActionDescription">{c ? c[1] : "This action is simulated."}</p>
        <form id="walletActionForm" onSubmit={onSubmit}>
          {action ? <ActionFields key={walletActionKey()} action={action} /> : <div id="walletActionFields"></div>}
          <div className="wallet-modal-buttons">
            <button type="button" className="wallet-cancel-btn" onClick={closeWalletAction}>
              Cancel
            </button>
            <button type="submit" className="wallet-submit-btn" id="walletActionSubmit">
              {c ? c[2] : "Continue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function WalletOverlays() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeWalletAction();
        if (getState().ui.walletOpen) closeWalletMenu();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <WalletOverlay />
      <WalletActionModal />
    </>
  );
}
