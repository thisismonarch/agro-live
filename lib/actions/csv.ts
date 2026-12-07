"use client";
/** CSV downloads (legacy exportTableToCSV, 6215-6243). */
import { getState } from "../store";
import { showToast } from "./core";

export function exportTableToCSV(type: "country" | "trades") {
  const s = getState();
  let csv = "";
  let filename = "";

  if (type === "country") {
    csv = "Country,Price,Volume,Status,Change,YoY\n";
    const product = s.products[s.currentProduct];
    Object.entries(product.countries).forEach(([country, d]) => {
      csv += `${country},${d.price},${d.volume},${d.status},${d.change},${d.yoy}\n`;
    });
    filename = `countries-${s.currentProduct}.csv`;
  } else {
    csv = "Date,Product,Side,Qty,Entry,Exit,PnL,Status\n";
    s.trades.forEach((t) => {
      csv += `${t.entryTime.toLocaleDateString()},${t.product},${t.side},${t.qty},${t.entryPrice},${t.exitPrice || ""},${t.pnl || ""},${t.status}\n`;
    });
    filename = "trade-history.csv";
  }

  const blob = new Blob([csv], { type: "text/csv" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  showToast("File exported successfully", "success");
}
