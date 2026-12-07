"use client";
/**
 * Top bar: brand, theme toggle, wallet figure, profile menu, page navigation, currency selector
 * and oracle badge (legacy/index.html 2129-2176, plus v56 rename, v57 Support, v59 tags, v81 Start here,
 * and phoneHeaderItems which moves the wallet and profile into the menu on phones).
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { logout, setCurrency, setUi, showToast, toggleDarkMode } from "@/lib/actions/core";
import { openWalletMenu } from "@/lib/actions/wallet";
import { openAdmin, openSupport } from "@/lib/actions/admin";
import type { Currency, PageKey } from "@/lib/data/types";
import { walletNumber } from "@/lib/format";
import { useFmt, useHasTier, useMediaQuery } from "@/lib/hooks";
import { walletPortfolioTotal } from "@/lib/ledger";
import { getState, useApp } from "@/lib/store";
import { PAGE_HREF, pageFromPath } from "@/lib/pages";

const CURRENCIES: [Currency, string][] = [
  ["USD", "USD"],
  ["NGN", "₦ NGN"],
  ["GHS", "₵ GHS"],
  ["KES", "KES"],
];

function WalletButton() {
  const heavyTick = useApp((s) => s.heavyTick);
  const wallet = useApp((s) => s.wallet);
  const positions = useApp((s) => s.positions);
  const synthetic = useApp((s) => s.syntheticPositions);
  const total = useMemo(
    () => walletPortfolioTotal(getState()),
    // Recomputed when the original re-rendered the wallet: heavy refresh, FX tick, wallet or position changes.
    [heavyTick, wallet, positions, synthetic],
  );
  return (
    <button
      type="button"
      className="wallet-info wallet-header-trigger connected"
      id="walletInfo"
      aria-label="Open full Agrofix Wallet"
      title="Open Agrofix Wallet"
      onClick={openWalletMenu}
    >
      <strong id="headerWalletPortfolio" className="wallet-figure" data-tip="Estimated Portfolio Value">
        {wallet.hidden ? "••••••" : "$" + walletNumber(total)}
      </strong>
    </button>
  );
}

function ProfileMenu() {
  const email = useApp((s) => s.email) ?? "";
  const avatar = useApp((s) => s.ui.avatar);
  const [open, setOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Legacy behaviour: any click elsewhere on the page closes the menu.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);

  const letter = email.split("@")[0].charAt(0).toUpperCase();

  function action(kind: "start" | "admin" | "password" | "picture") {
    setOpen(false);
    if (kind === "start") setUi({ walkthrough: "open" });
    else if (kind === "admin") openAdmin();
    else if (kind === "picture") fileRef.current?.click();
    else showToast("Change password (coming soon)", "info");
  }

  function onPicture(input: HTMLInputElement) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setUi({ avatar: String(ev.target?.result ?? "") });
    reader.readAsDataURL(file);
  }

  return (
    <div className="top-profile">
      <button
        className={`user-avatar${avatar ? " has-photo" : ""}`}
        id="userAvatar"
        style={avatar ? { backgroundImage: `url(${avatar})` } : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        <span className="avatar-letter">{letter}</span>
        <span className="profile-label">Profile</span>
      </button>
      <div className={`profile-menu${open ? " open" : ""}`} id="profileMenu">
        <button type="button" data-start="1" onClick={() => action("start")}>
          ▶️ Start here
        </button>
        <button onClick={() => action("admin")}>🛠️ Admin dashboard</button>
        <button onClick={() => action("password")}>🔑 Change password</button>
        <button onClick={() => action("picture")}>🖼️ Change profile picture</button>
        <hr />
        <button className="danger" onClick={logout}>
          🚪 Logout
        </button>
      </div>
      <input type="file" id="avatarInput" ref={fileRef} accept="image/*" className="hidden" onChange={(e) => onPicture(e.currentTarget)} />
    </div>
  );
}

export default function TopBar() {
  const router = useRouter();
  const page = pageFromPath(usePathname());
  const currency = useApp((s) => s.currency);
  const oracle = useApp((s) => s.oraclePrice);
  const fmt = useFmt();
  const pro = useHasTier("pro");
  const trader = useHasTier("trader");
  const enterprise = useHasTier("enterprise");
  const phone = useMediaQuery("(max-width: 768px)");
  const [navOpen, setNavOpen] = useState(false);

  function go(tab: PageKey) {
    // The original switched pages without scrolling.
    router.push(PAGE_HREF[tab], { scroll: false });
    if (navOpen) setNavOpen(false);
  }

  const navBtn = (tab: PageKey, label: string, tag?: ReactNode) => (
    <button
      // The original's onclick="togglePage('terminal')" also picked up a dark-mode button style.
      className={`page-nav-btn${page === tab ? " active" : ""}${tab === "terminal" ? " onclick-terminal" : ""}`}
      data-tab={tab}
      onClick={() => go(tab)}
    >
      {label}
      {tag}
    </button>
  );
  const paid = <span className="paid-tag">Paid</span>;

  return (
    <div className="top-bar">
      <div className="top-bar-left">
        <h2>🌾 Agrofix</h2>
        <p>Trade commodities on real pricing intelligence</p>
      </div>
      <div className="top-actions" id="topActions">
        <button className="theme-toggle theme-toggle-corner" onClick={toggleDarkMode} title="Toggle dark mode">
          🌙
        </button>
        {!phone && <WalletButton />}
        {!phone && <ProfileMenu />}
        <button className="mobile-menu-btn" id="mobileMenuBtn" onClick={() => setNavOpen((o) => !o)} aria-label="Open menu">
          {navOpen ? "✕" : "☰"}
        </button>
      </div>
      <div className={`page-nav${navOpen ? " open" : ""}`} id="pageNav">
        {phone && (
          <div id="phoneMenuItems" className="phone-menu-items">
            <WalletButton />
            <ProfileMenu />
          </div>
        )}
        {navBtn("overview", "📊 Overview", pro ? <span className="pro-tag">PRO</span> : null)}
        {navBtn("market", "⚖️ Market")}
        {navBtn("pro", "🧭 Intelligence", pro ? null : paid)}
        {navBtn("traders", "💹 Traders", trader ? null : paid)}
        {navBtn("enterprise", "🏦 Enterprise", enterprise ? null : paid)}
        {navBtn("terminal", "⚡ Terminal")}
        <button type="button" className="page-nav-btn" data-support="1" onClick={() => openSupport()}>
          💬 Support
        </button>
      </div>
      <div className="top-bar-right">
        <div className="currency-selector">
          {CURRENCIES.map(([c, label]) => (
            <button key={c} className={`currency-btn${currency === c ? " active" : ""}`} onClick={() => setCurrency(c)}>
              {label}
            </button>
          ))}
        </div>
        <div className="oracle-badge" id="oracleBadge">
          <span>🔗 Oracle (demo)</span>
          <span id="oraclePrice">{oracle == null ? "—" : fmt.unitPrice(oracle)}</span>
        </div>
      </div>
    </div>
  );
}
