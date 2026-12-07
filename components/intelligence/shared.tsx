"use client";
/** Small pieces shared by the Intelligence sections (v48Est, v49More, v49 merchant popup 7133-7154). */
import { useMemo } from "react";
import { invoiceWith } from "@/lib/actions/invoices";
import { toggleIntelFlag, toggleMerchantPop } from "@/lib/actions/intel";
import { allMerchants, isEstimateTag, laneMerchants } from "@/lib/intel/lanes";
import type { Merchant } from "@/lib/intel/merchants";
import { useApp } from "@/lib/store";

/** Every merchant (sample registry + user-added + approved), refreshed when the saved lists change. */
export function useMerchants() {
  const user = useApp((s) => s.userMerchants);
  const approved = useApp((s) => s.approvedMerchants);
  return useMemo(() => allMerchants(), [user, approved]);
}

/** Source tag under a figure: amber for estimates, italic grey for listed data. */
export function Est({ tag }: { tag: string }) {
  return <span className={isEstimateTag(tag) ? "v48-est" : "v48-tag"}>{tag}</span>;
}

/** "Read more (N)" / "Show less" (nothing when everything already fits). */
export function MoreButton({ flag, total, shown }: { flag: "compAll" | "optsExAll" | "optsImAll" | "wxAll"; total: number; shown: number }) {
  const on = useApp((s) => s.intel[flag]);
  if (total <= shown) return null;
  return (
    <button className="btn-small v49-more" type="button" onClick={() => toggleIntelFlag(flag)}>
      {on ? "Show less" : `Read more (${total - shown})`}
    </button>
  );
}

function PopItem({ m, side }: { m: Merchant; side: string }) {
  return (
    <div className="v48-pop-item">
      <span>
        <strong>{m.name}</strong>
        <br />
        <span className="v48-tag">{`${side} · ${m.country}${m.verified ? " · verified" : " · unverified"}`}</span>
      </span>
      <button className="btn-small" type="button" onClick={() => invoiceWith(m.id)}>
        Invoice
      </button>
    </div>
  );
}

/** "Merchants (n) ▾" button with the dropdown list beside it. */
export function MerchantPopup({ id, lane }: { id: string; lane: { from: string; to: string } }) {
  const open = useApp((s) => !!s.intel.open[id]);
  const { exp, imp } = laneMerchants(lane, useMerchants());
  const n = exp.length + imp.length;
  return (
    <div className="v49-merch">
      <button className="v49-mbtn" type="button" onClick={() => toggleMerchantPop(id)}>
        {`Merchants (${n}) ${open ? "▴" : "▾"}`}
      </button>
      {open && (
        <div className="v49-panel">
          {n ? (
            <>
              {exp.map((m) => (
                <PopItem key={`e-${m.id}`} m={m} side="Exporter" />
              ))}
              {imp.map((m) => (
                <PopItem key={`i-${m.id}`} m={m} side="Importer" />
              ))}
            </>
          ) : (
            <div className="v48-tag">No merchants registered on this route yet.</div>
          )}
        </div>
      )}
    </div>
  );
}
