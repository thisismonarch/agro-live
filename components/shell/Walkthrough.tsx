"use client";
/**
 * Walkthrough videos (live-site v80/v81, legacy/index.html 8674-8730).
 *  - <WalkthroughCard>: the short video shown on each page
 *  - <WelcomeVideo>: the full walkthrough popup after sign-in / "Start here"
 */
import { useEffect, useRef } from "react";
import { setUi } from "@/lib/actions/core";
import { useApp } from "@/lib/store";

export const WALKTHROUGHS = {
  overview: { id: "v80-overview", title: "Overview and Overview (Pro)", file: "agrofix-1-overview-pro", blurb: "The dashboard, the country analysis and the upgrade to Overview (Pro)." },
  market: { id: "v80-market", title: "Market", file: "agrofix-2-market", blurb: "Watchlist, commodities, order setup, positions and margin trading." },
  intel: { id: "v80-intel", title: "Intelligence", file: "agrofix-3-intelligence", blurb: "Drivers, trade options, routes, compliance, tariffs and weather." },
  traders: { id: "v80-traders", title: "Traders", file: "agrofix-4-traders", blurb: "The Traders marketplace: listings, orders, holdings and merchants." },
  buying: { id: "v80-buying", title: "Buying process", file: "agrofix-buying-process", blurb: "How to buy physical commodities on Traders, from offer to delivery." },
  selling: { id: "v80-selling", title: "Selling process", file: "agrofix-selling-process", blurb: "How to list, verify and sell a commodity on Traders." },
  enterprise: { id: "v80-enterprise", title: "Enterprise", file: "agrofix-5-enterprise", blurb: "Enterprise features, requests and collateral." },
  terminal: { id: "v80-terminal", title: "Terminal", file: "agrofix-6-terminal", blurb: "Ask about prices, origins, routes and requirements in plain language." },
} as const;

export function WalkthroughCard({ which }: { which: keyof typeof WALKTHROUGHS }) {
  const w = WALKTHROUGHS[which];
  return (
    <section className="v80-card" id={w.id}>
      <div className="v80-head">{`🎥 ${w.title}`}</div>
      <video controls playsInline preload="metadata" src={`/videos/${w.file}.mp4`}></video>
      <p className="v80-blurb">{w.blurb}</p>
    </section>
  );
}

export function WelcomeVideo() {
  const state = useApp((s) => s.ui.walkthrough);
  const ref = useRef<HTMLVideoElement>(null);
  const open = state === "open";

  useEffect(() => {
    const vid = ref.current;
    if (!vid || !open) return;
    vid.defaultMuted = true;
    vid.muted = true;
    vid.currentTime = 0;
    vid.play()?.catch(() => {});
    return () => vid.pause();
  }, [open]);

  const close = () => setUi({ walkthrough: "closed" });

  // Like the original, the popup (and its 23 MB video) only exists once it is opened.
  if (!open) return null;

  return (
    <div id="v81Pop" className={`v81-pop${open ? " open" : ""}`}>
      <div className="v81-card" role="dialog" aria-modal="true" aria-label="Welcome walkthrough">
        <div className="v81-top">
          <b>Welcome to Agrofix</b>
          <button type="button" className="v81-x" onClick={close} aria-label="Close">
            ✕
          </button>
        </div>
        <video ref={ref} id="v81Video" controls playsInline muted preload="auto" src="/videos/agrofix-full-walkthrough.mp4"></video>
        <p className="v81-note">A walkthrough of every tab. Find it again under Start here in your profile menu.</p>
        <div className="v81-actions">
          <button type="button" className="v81-close" onClick={close}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
