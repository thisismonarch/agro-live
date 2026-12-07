"use client";
/**
 * Signed-in app frame (legacy #mainApp > .terminal). Reads the saved session on the client;
 * signed-out visitors are sent to /login. Nothing user-specific renders before that check,
 * so server and client output always match.
 */
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { hydrate } from "@/lib/actions/core";
import { useApp } from "@/lib/store";
import AppRuntime from "./AppRuntime";
import ControlsBar from "./ControlsBar";
import TopBar from "./TopBar";
import { WelcomeVideo } from "./Walkthrough";
import Overlays, { TerminalOverlays } from "../overlays/Overlays";

export default function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const hydrated = useApp((s) => s.hydrated);
  const email = useApp((s) => s.email);

  useEffect(() => {
    hydrate();
  }, []);

  useEffect(() => {
    if (hydrated && !email) router.replace("/login");
  }, [hydrated, email, router]);

  if (!hydrated || !email) return null;

  return (
    <>
      <div id="mainApp">
        <div className="terminal">
          <TopBar />
          <ControlsBar />
          {children}
          <TerminalOverlays />
        </div>
      </div>
      <Overlays />
      <WelcomeVideo />
      <AppRuntime />
    </>
  );
}
