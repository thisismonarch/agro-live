"use client";
/**
 * Page header + commodity selector, live price and kg/tonne toggle
 * (legacy/index.html 2178-2199; visibility rules from switchTab, 4359-4376).
 */
import { usePathname } from "next/navigation";
import { setProduct, setUnit, showToast } from "@/lib/actions/core";
import { PRODUCT_KEYS, type ProductKey } from "@/lib/data/types";
import { useFmt, useProduct } from "@/lib/hooks";
import { getState } from "@/lib/store";
import { pageFromPath } from "@/lib/pages";

/** Commodity selector labels (also used by the watchlist). */
export const PRODUCT_OPTIONS: Record<ProductKey, string> = {
  maize: "🌾 Maize",
  wheat: "🌾 Wheat",
  rice: "🍚 Rice",
  cocoa: "🍫 Cocoa",
  coffee: "☕ Coffee",
  palm: "🌴 Palm Oil",
  soybean: "🌱 Soybeans",
  cassava: "🥔 Cassava",
};

/** Toast shown whenever the commodity changes (legacy checkVolatility, 5823-5834). */
export function checkVolatility() {
  const s = getState();
  const product = s.products[s.currentProduct];
  const avgVol = product.volatility.reduce((a, b) => a + b, 0) / product.volatility.length;
  const latestVol = product.volatility[product.volatility.length - 1];
  if (latestVol > 3) showToast(`⚠️ HIGH VOLATILITY: ${latestVol.toFixed(1)}% spike detected in ${product.name}`, "error");
  else if (avgVol > 2.7) showToast(`📊 ELEVATED VOLATILITY: ${avgVol.toFixed(1)}% average in ${product.name}`, "warning");
  else showToast(`📈 ${product.name} market stable — ${avgVol.toFixed(1)}% avg volatility`, "info");
}

export default function ControlsBar() {
  const page = pageFromPath(usePathname());
  const { key, product } = useProduct();
  const fmt = useFmt();
  const isTerminal = page === "terminal";
  const showLivePrice = page === "market" || page === "traders" || page === "enterprise";

  return (
    <>
      <div className="header">
        <h1>Market Dashboard</h1>
        <p>Advanced agricultural commodities trading with technical analysis, risk management, and Solana settlement</p>
      </div>

      <div className="controls-bar" id="legacyMarketControls">
        <select
          id="productSelect"
          className={isTerminal ? "hidden" : undefined}
          value={key}
          onChange={(e) => {
            setProduct(e.target.value as ProductKey);
            requestAnimationFrame(checkVolatility);
          }}
        >
          {PRODUCT_KEYS.map((k) => (
            <option key={k} value={k}>
              {PRODUCT_OPTIONS[k]}
            </option>
          ))}
        </select>
        <div id="globalLivePrice" className={`items-center text-[16px] font-bold whitespace-nowrap text-brand ${showLivePrice ? "flex" : "hidden"}`}>
          {`${product.name}: ${fmt.unitPrice(product.pricePerKg)} /${fmt.unit}`}
        </div>
        <div className={`btn-group${isTerminal ? " hidden" : ""}`} id="unitToggleGroup">
          <button className={`btn-toggle${fmt.unit === "kg" ? " active" : ""}`} onClick={() => setUnit("kg")}>
            Price per kg
          </button>
          <button className={`btn-toggle${fmt.unit === "tonne" ? " active" : ""}`} onClick={() => setUnit("tonne")}>
            Price per tonne
          </button>
        </div>
      </div>
    </>
  );
}
