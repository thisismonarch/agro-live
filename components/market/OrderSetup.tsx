"use client";
/**
 * "Market & Order Setup", "Open Positions" and "Trade History" on the Market page
 * (legacy markup 2223-2330; updateRiskDisplay 4567-4584, updatePositions 5537-5573, updateTradeHistory 5575-5600).
 * As in the original, the entry price is reset to the market price on every dashboard refresh.
 */
import { useEffect, useMemo } from "react";
import { exportTableToCSV } from "@/lib/actions/csv";
import { changeTradeQtyUnit, closePosition, placeTrade, tradeLabels, updateTradePrice } from "@/lib/actions/trading";
import { EXCHANGE_RATES, formatUsd, TONNE_DISCOUNT } from "@/lib/format";
import { useDashboardProduct, useFmt, useFormValue } from "@/lib/hooks";
import { getState, useApp } from "@/lib/store";

function RiskDisplay() {
  const forms = useApp((s) => s.forms);
  const currency = useApp((s) => s.currency);
  const available = useApp((s) => s.wallet.balances.usdc);

  const qtyInput = parseFloat(forms.tradeQty ?? "") || 0;
  const priceField = parseFloat(forms.tradePrice ?? "") || 0;
  const qtyUnit = forms.tradeQtyUnit === "tonne" ? "tonne" : "kg";
  const qtyTonnes = qtyUnit === "tonne" ? qtyInput : qtyInput / 1000;
  const denom = (EXCHANGE_RATES[currency] || 1) * (qtyUnit === "tonne" ? 1000 * TONNE_DISCOUNT : 1);
  const entryUsdPerKg = priceField > 0 ? priceField / denom : 0;
  const estimatedNotional = qtyTonnes * 1000 * entryUsdPerKg;
  const estimatedMargin = estimatedNotional * 0.1;
  const freeAfterOrder = available - estimatedMargin;
  const riskPercent = parseFloat(forms.riskPercent ?? "2") || 2;

  // calculatePositionSize: account size is the available USDC shown in the form.
  const accountSize = parseFloat(available.toFixed(2)) || 10000;
  const entryPrice = parseFloat(forms.tradePrice ?? "");
  const stopLoss = parseFloat(forms.stopLoss ?? "");
  let risk: { riskAmount: number; positionSize: number } | null = null;
  if (entryPrice && stopLoss && entryPrice !== stopLoss) {
    const riskAmount = (accountSize * riskPercent) / 100;
    risk = { riskAmount, positionSize: riskAmount / Math.abs(entryPrice - stopLoss) };
  }

  return (
    <div id="riskDisplay">
      <div className="risk-display">
        <strong>Risk &amp; Margin Preview</strong>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(145px,1fr))] gap-[.65rem] mt-[.65rem]">
          <div>
            <small>Available USDC</small>
            <br />
            <strong>{formatUsd(available)}</strong>
          </div>
          <div>
            <small>Estimated order value</small>
            <br />
            <strong>{formatUsd(estimatedNotional)}</strong>
          </div>
          <div>
            <small>Initial margin (10%)</small>
            <br />
            <strong>{formatUsd(estimatedMargin)}</strong>
          </div>
          <div>
            <small>Balance after order</small>
            <br />
            <strong className={freeAfterOrder >= 0 ? "text-[color:var(--success-green)]" : "text-[color:var(--danger-red)]"}>
              {formatUsd(freeAfterOrder)}
            </strong>
          </div>
        </div>
        <div className="mt-[.7rem]">
          {risk ? (
            <>
              <div>
                Stop-loss risk budget: <strong>{formatUsd(risk.riskAmount)}</strong>
                {` (${riskPercent}% of available balance)`}
              </div>
              <div>
                Estimated position size at stop: <strong>{`${risk.positionSize.toFixed(2)} ${qtyUnit}`}</strong>
              </div>
            </>
          ) : (
            <div className="text-[color:var(--text-secondary)]">Add a stop-loss price to calculate the risk budget and position size.</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function OrderSetup() {
  const { rebuild } = useDashboardProduct();
  const currency = useApp((s) => s.currency);
  const available = useApp((s) => s.wallet.balances.usdc);
  const [qty, setQty] = useFormValue("tradeQty", "");
  const [unit] = useFormValue("tradeQtyUnit", "kg");
  const [price, setPrice] = useFormValue("tradePrice", "");
  const [stop, setStop] = useFormValue("stopLoss", "");
  const [take, setTake] = useFormValue("takeProfit", "");
  const [riskPct, setRiskPct] = useFormValue("riskPercent", "2");
  const labels = tradeLabels(currency, unit);

  // updateDashboard → updateTradePrice
  useEffect(() => {
    updateTradePrice();
  }, [rebuild]);

  return (
    <div id="advancedOrders" className="sub-tab">
      <div className="section">
        <div className="section-title">
          {"🧾 Market & Order Setup "}
          <span className="text-[12px] text-[color:var(--text-secondary)] font-[400]">Demo execution · no on-chain settlement</span>
        </div>
        <div className="content-box">
          <div className="trade-panel">
            <div className="trade-form-group">
              <label id="lblQty">{labels.qty}</label>
              <div className="flex gap-[0.4rem]">
                <input
                  type="number"
                  id="tradeQty"
                  placeholder="100"
                  min="1"
                  step="1"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="[flex:1] min-w-0"
                />
                <select id="tradeQtyUnit" value={unit} onChange={(e) => changeTradeQtyUnit(e.target.value)} className="w-[92px]">
                  <option value="kg">kg</option>
                  <option value="tonne">tonne</option>
                </select>
              </div>
            </div>
            <div className="trade-form-group">
              <label id="lblEntry">{labels.entry}</label>
              <input type="number" id="tradePrice" placeholder="0.00" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div className="trade-form-group">
              <label id="lblStop">{labels.stop}</label>
              <input type="number" id="stopLoss" placeholder="Optional" step="0.01" value={stop} onChange={(e) => setStop(e.target.value)} />
            </div>
            <div className="trade-form-group">
              <label id="lblTake">{labels.take}</label>
              <input type="number" id="takeProfit" placeholder="Optional" step="0.01" value={take} onChange={(e) => setTake(e.target.value)} />
            </div>
            <div className="trade-form-group">
              <label id="lblAccount">{labels.account}</label>
              <input type="number" id="accountSize" value={available.toFixed(2)} step="0.01" readOnly aria-readonly="true" />
            </div>
            <div className="trade-form-group">
              <label>Risk %</label>
              <input
                type="number"
                id="riskPercent"
                min="0.1"
                max="10"
                step="0.1"
                value={riskPct}
                onChange={(e) => setRiskPct(e.target.value)}
              />
            </div>
          </div>
          <RiskDisplay />
          <div className="flex gap-[1rem]">
            <button className="trade-btn" onClick={() => placeTrade("buy")}>
              🟢 Buy
            </button>
            <button className="trade-btn sell" onClick={() => placeTrade("sell")}>
              🔴 Sell
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const SECONDARY = "text-[12px] text-[color:var(--text-secondary)]";

export function OpenPositions() {
  const heavy = useApp((s) => s.heavyTick);
  const positions = useApp((s) => s.positions);
  const fmt = useFmt();
  // Rebuilt on the 10 s refresh, on trades and on currency/unit changes (updatePositions).
  const open = useMemo(() => {
    const s = getState();
    return positions.filter((p) => p.status === "open").map((pos) => ({ pos, currentPrice: s.products[pos.product].pricePerKg }));
  }, [positions, heavy, fmt]);

  return (
    <div id="activePositionsBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">📍 Open Positions</div>
        <div className="content-box" id="activePositions">
          {open.length === 0 ? (
            <p className="text-[color:var(--text-secondary)] italic">No active positions</p>
          ) : (
            open.map(({ pos, currentPrice }) => {
              const pnl = (currentPrice - pos.entryPrice) * pos.qty * 1000 * (pos.side === "buy" ? 1 : -1);
              const exposure = pos.qty * 1000 * pos.entryPrice;
              // Fixed G6: the original divided by a notional missing the ×1000 (tonnes → kg).
              const pnlPercent = ((pnl / exposure) * 100).toFixed(2);
              const margin = (pos.marginReserved || exposure * 0.1).toFixed(2);
              return (
                <div key={pos.id} className="position-card">
                  <div className="position-header">
                    <strong>{`${pos.productName || pos.product} - ${pos.side.toUpperCase()}`}</strong>
                    <span className={pnl >= 0 ? "text-[color:var(--success-green)]" : "text-[color:var(--danger-red)]"}>
                      {`P&L: ${fmt.price(pnl)} (${pnlPercent}%)`}
                    </span>
                  </div>
                  <div className="position-meta">
                    <div>
                      <div className="meta-label">Entry</div>
                      <div className="meta-value">{fmt.unitPrice(pos.entryPrice)}</div>
                    </div>
                    <div>
                      <div className="meta-label">Current</div>
                      <div className="meta-value">{fmt.unitPrice(currentPrice)}</div>
                    </div>
                    <div>
                      <div className="meta-label">Qty</div>
                      <div className="meta-value">{pos.qtyInput != null ? `${pos.qtyInput} ${pos.qtyUnit}` : `${pos.qty} tonnes`}</div>
                    </div>
                    <div>
                      <div className="meta-label">Exposure</div>
                      <div className="meta-value">{fmt.price(exposure)}</div>
                    </div>
                    <div>
                      <div className="meta-label">Margin Used</div>
                      <div className="meta-value">{fmt.price(Number(margin))}</div>
                    </div>
                  </div>
                  {pos.stopLoss ? <p className={SECONDARY}>{`🛑 SL: ${fmt.unitPrice(pos.stopLoss)}`}</p> : null}
                  {pos.takeProfit ? <p className={SECONDARY}>{`🎯 TP: ${fmt.unitPrice(pos.takeProfit)}`}</p> : null}
                  <div className="flex justify-end mt-[.75rem]">
                    <button type="button" className="btn-small" onClick={() => closePosition(pos.id)}>
                      Close position
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function TradeHistory() {
  const trades = useApp((s) => s.trades);
  const fmt = useFmt();
  return (
    <div id="historyBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">📋 Trade History &amp; Execution Records</div>
        <div className="content-box">
          <button className="btn-small mb-[1rem]" onClick={() => exportTableToCSV("trades")}>
            📥 Export CSV
          </button>
          <div className="table-wrapper">
            <div className="tbl-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Product</th>
                    <th>Side</th>
                    <th>Qty</th>
                    <th>Entry</th>
                    <th>Exit</th>
                    <th>P&amp;L</th>
                    <th>Status</th>
                    <th>Tx Hash</th>
                  </tr>
                </thead>
                <tbody id="tradeHistoryBody">
                  {trades.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center text-[color:var(--text-secondary)]">
                        No trades yet
                      </td>
                    </tr>
                  ) : (
                    trades.map((t) => {
                      const pnlColor =
                        t.pnl && t.pnl > 0
                          ? "text-[color:var(--success-green)]"
                          : t.pnl && t.pnl < 0
                            ? "text-[color:var(--danger-red)]"
                            : "[color:inherit]";
                      return (
                        <tr key={t.id}>
                          <td>{t.entryTime.toLocaleDateString()}</td>
                          <td>{t.productName || t.product}</td>
                          <td>{t.side.toUpperCase()}</td>
                          <td>{t.qty}</td>
                          <td>{fmt.unitPrice(t.entryPrice)}</td>
                          <td>{t.exitPrice ? fmt.unitPrice(t.exitPrice) : "-"}</td>
                          <td className={pnlColor}>{t.pnl !== undefined ? fmt.price(t.pnl) : "-"}</td>
                          <td>{t.status}</td>
                          <td>
                            <span className="text-[11px]">{`${t.txHash.slice(0, 8)}... (demo)`}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

