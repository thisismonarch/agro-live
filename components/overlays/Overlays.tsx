"use client";
/**
 * Modal overlays, in the same DOM positions as the legacy page:
 *  - <TerminalOverlays>: inside .terminal (wallet overlay)
 *  - <Overlays>: body level (wallet actions, trade confirmation, country details, digest, admin,
 *    disputes, support, enterprise requests, buy flow, invoices, merchant suggestion)
 * Each overlay is filled in as its feature is ported.
 */
import { DigestModal, PhoneMessageModal } from "./AlertModals";
import { BuyOverlay } from "./BuyOverlay";
import { DisputeCentre } from "./DisputeCentre";
import { AdminDashboard, SupportOverlay } from "./AdminSupport";
import { EntRequestOverlay } from "./EntRequestOverlay";
import { WalletOverlays } from "./WalletOverlays";
import CountryModal from "./CountryModal";
import { InvoiceOverlays } from "./InvoiceOverlays";
import { PreviewModal } from "./PreviewModal";
import TxModal from "./TxModal";

export function TerminalOverlays() {
  return null;
}

export default function Overlays() {
  return (
    <>
      {/* The wallet sat inside the app frame, ahead of the body-level modals. */}
      <WalletOverlays />
      <TxModal />
      <CountryModal />
      <DigestModal />
      <PhoneMessageModal />
      <DisputeCentre />
      <BuyOverlay />
      <InvoiceOverlays />
      <PreviewModal />
      {/* Created on first use and appended to <body> in the original, so it comes last. */}
      <EntRequestOverlay />
      <AdminDashboard />
      <SupportOverlay />
    </>
  );
}
