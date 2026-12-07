"use client";
/** "Trade Confirmation (demo)" modal (legacy #txModal 3021-3027, showTransaction 5510-5535). */
import { setUi } from "@/lib/actions/core";
import { useFmt } from "@/lib/hooks";
import { useApp } from "@/lib/store";

export default function TxModal() {
  const tx = useApp((s) => s.ui.tx);
  const fmt = useFmt();
  if (!tx) return null;
  const rows: [string, string][] = [
    ["Type:", tx.type],
    ["Product:", tx.product],
    // Fixed G7: the original always said "tonnes" and multiplied the quantity by the price per kg.
    ["Quantity:", `${tx.qty} ${tx.qtyUnit === "tonne" ? "tonnes" : "kg"}`],
    ["Price:", fmt.unitPrice(tx.price)],
    ["Total Value:", fmt.price(tx.total)],
    ["Settlement:", tx.settlement === "solana" ? "USDC on Solana" : "Bank Transfer"],
  ];
  return (
    <div id="txModal" className="modal active">
      <div className="modal-content">
        <span className="modal-close" onClick={() => setUi({ tx: null })}>
          ×
        </span>
        <h2>Trade Confirmation (demo)</h2>
        <div id="txContent" className="mt-[1rem] text-[13px]">
          <div className="alert-banner success mb-[1rem]">
            <strong>✓ Demo trade recorded</strong>
            <p className="mt-[0.5rem] [font-family:monospace] text-[11px] break-all">{tx.txHash}</p>
            <p className="mt-[0.5rem] text-[12px]">
              <span className="opacity-[0.7]">On-chain settlement: coming soon (no transaction was sent)</span>
            </p>
          </div>
          <h3 className="mt-[1rem] mx-0 mb-[0.75rem]">Trade Details</h3>
          <table className="w-full text-[12px] leading-[2]">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <td>
                    <strong>{k}</strong>
                  </td>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="alert-banner success mt-[1rem]">
            <strong>✓ Order Confirmed!</strong>
            <p className="mt-[0.5rem] text-[12px]">Your order has been executed successfully.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
