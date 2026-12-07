"use client";
/**
 * Best Route and Trade Options (legacy #routesTab 2421-2430 with the v49 updateRouteOptimization
 * 7156-7225 and updateRoutes/v48Option 7213-7240). Lanes come from the shared lane model.
 */
import { openMerchantForm } from "@/lib/actions/merchants";
import { setLaneSort } from "@/lib/actions/intel";
import type { CountryData, ProductKey } from "@/lib/data/types";
import { getLanes, rankedLanes, sortedLanes, topExporters, topImporters, v48Money, v49Kg, type CountryScore } from "@/lib/intel/lanes";
import { getState, useApp } from "@/lib/store";
import { Est, MerchantPopup, MoreButton, useMerchants } from "./shared";

const SORT_OPTIONS: [string, string][] = [
  ["margin", "Margin"],
  ["landed", "Lowest landed cost"],
  ["freight", "Lowest freight"],
  ["transit", "Fastest"],
  ["all", "All"],
];

const gain = (v: number) => (v >= 0 ? "text-[#1F8A4C]" : "text-[#E74C3C]");

function RouteOptimization({ productKey }: { productKey: ProductKey }) {
  const sort = useApp((s) => s.intel.sort);
  const open = useApp((s) => s.intel.open);
  const merchants = useMerchants();
  const products = getState().products;
  const lanes = getLanes(productKey);
  const ranked = rankedLanes(lanes);
  const best = ranked[0];
  const exs = topExporters(products, productKey, 3);
  const ims = topImporters(products, productKey, 3);
  const ex = exs[0];
  const im = ims[0];
  const alt = (arr: CountryScore[]) => arr.slice(1).map((x) => `${x.c} (${x.score})`).join(", ") || "none";
  const tot = best.landed || 1;
  const segs: [number, string, string][] = [
    [best.origin, "#7a8f5c", "Origin price"],
    [best.levyAmt, "#a5733e", "Export levy"],
    [best.freight, "#d9972c", "Freight"],
    [best.impDuty, "#a23b2a", "Import duty"],
  ];
  const showAll = sort === "all";
  const list = showAll ? rankedLanes(lanes) : sortedLanes(lanes, sort).slice(0, 5);
  // Fixed G18: the original redrew this block on every change, which reset the table's horizontal scroll.

  return (
    <div id="routeOptimization" className="routes-grid">
      <div className="[grid-column:1/-1] [border:1px_solid_var(--border-color)] rounded-[12px] p-[1rem] [background:var(--bg-secondary)]">
        <div className="font-[700] mb-[.4rem]">Best Route: recommendation and rationale</div>
        <div className="v49-best-grid">
          <div>
            <div className="meta-label">Best export origin</div>
            <div className="meta-value">{`${ex.c} · ${v49Kg(ex.d.price * 1000)}/kg`}</div>
          </div>
          <div>
            <div className="meta-label">Best import destination</div>
            <div className="meta-value">{`${im.c} · ${v49Kg(im.d.price * 1000)}/kg`}</div>
          </div>
        </div>
        <p className="text-[.84rem] [margin:.6rem_0]">
          <b>{`Why ${ex.c} is the best export origin:`}</b>
          {` score ${ex.score}/100. Score = 50% supply volume (${ex.d.volume}k t) + 50% low price. Next best: ${alt(exs)}.`}
        </p>
        <p className="text-[.84rem] [margin:.6rem_0]">
          <b>{`Why ${im.c} is the best import destination:`}</b>
          {` score ${im.score}/100. Score = 70% high price (a sign of demand) + 30% price momentum. Next best: ${alt(ims)}.`}
        </p>
        <div className="dc-muted mb-[.4rem]">
          Lanes: landed cost = origin price + export levy + freight + import duty. Import duty is charged by the destination on goods and
          freight.
        </div>
        <div className="flex h-[12px] rounded-[6px] overflow-hidden [background:var(--bg-primary)]">
          {segs.map(([v, c, t]) => (
            <div key={t} title={t} style={{ width: `${((v / tot) * 100).toFixed(1)}%`, height: "100%", background: c }}></div>
          ))}
        </div>
        <div className="text-[.82rem] mt-[.5rem]">
          {`Origin ${v49Kg(best.origin)}/kg · levy ${v49Kg(best.levyAmt)}/kg · freight ${v49Kg(best.freight)}/kg${best.freightSrc === "estimated" ? " (est.)" : ""} · import duty ${v49Kg(best.impDuty)}/kg = landed `}
          <b>{`${v49Kg(best.landed)}/kg`}</b>
          {` vs destination ${v49Kg(best.dest)}/kg, margin `}
          <b>{`${best.marginPct.toFixed(1)}%`}</b>
          {`. Cost bar is for the highest-margin lane: ${best.from} → ${best.to}.`}
        </div>
      </div>
      <div className="[grid-column:1/-1] flex justify-between items-center gap-[.6rem] flex-wrap mt-[.4rem]">
        <strong>{`Route breakdown · ${showAll ? lanes.length + " lanes" : "top 5 of " + lanes.length + " lanes"}`}</strong>
        <label className="dc-muted">
          {"Sort by "}
          <select
            value={sort}
            onChange={(e) => setLaneSort(e.target.value)}
            style={{
              font: "inherit",
              fontSize: ".8rem",
              padding: ".3rem .4rem",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
              background: "var(--bg-primary)",
              color: "var(--text-primary)",
            }}
          >
            {SORT_OPTIONS.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="[grid-column:1/-1] overflow-x-auto">
        <div className="tbl-scroll">
          <table className="data-table pc-table min-w-[1240px]">
            <thead>
              <tr>
                <th>#</th>
                <th>Lane</th>
                <th>Origin price</th>
                <th>Destination price</th>
                <th>Freight / kg</th>
                <th>Export levy</th>
                <th>Import tariff</th>
                <th>Landed / kg</th>
                <th>Margin</th>
                <th>Export requirement</th>
                <th>Import requirement</th>
                <th>Merchants on this route</th>
              </tr>
            </thead>
            <tbody>
              {list.map((l) => {
                const id = "lane-" + productKey + "-" + l.from + "-" + l.to;
                return (
                  <tr key={id}>
                    <td>{ranked.indexOf(l) + 1}</td>
                    <td>
                      <strong>{`${l.from} → ${l.to}`}</strong>
                      <br />
                      <span className="v48-tag">{`${l.mode} · ${l.transit}`}</span>
                    </td>
                    <td>{v49Kg(l.origin)}</td>
                    <td>{v49Kg(l.dest)}</td>
                    <td>
                      {`${v49Kg(l.freight)}${l.freightSrc === "estimated" ? " " : ""}`}
                      {l.freightSrc === "estimated" && <span className="v48-est">est.</span>}
                    </td>
                    <td>
                      {`${l.levy}% `}
                      <Est tag={l.levySrc} />
                    </td>
                    <td>
                      {`${l.tariff.toFixed(1)}% `}
                      <Est tag={l.tariffSrc} />
                    </td>
                    <td>{v49Kg(l.landed)}</td>
                    <td className={`${gain(l.margin)} font-[700]`}>{`${l.marginPct.toFixed(1)}%`}</td>
                    <td className="v49-req">
                      {l.exportReq.text}
                      <br />
                      <Est tag={l.exportReq.src} />
                    </td>
                    <td className="v49-req">
                      {l.importReq.text}
                      <br />
                      <Est tag={l.importReq.src} />
                    </td>
                    <td className="v49-mcell">
                      <MerchantPopup id={id} lane={l} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="dc-muted [grid-column:1/-1]">
        <span className="v48-est">est.</span> freight is estimated from distance; <span className="v48-est">indicative</span> levies are demo
        assumptions. Confirm with carriers and customs before pricing a shipment.
      </div>
    </div>
  );
}

function OptionCard({ c, d, side, productKey }: { c: string; d: CountryData; side: "export" | "import"; productKey: ProductKey }) {
  const ms = useMerchants().filter(
    (m) => m.country === c && (side === "export" ? m.role === "export" || m.role === "both" : m.role === "import" || m.role === "both"),
  );
  const id = "opt-" + side + "-" + productKey + "-" + c;
  return (
    <div className="route-card">
      <div className="route-header">
        <span>{c}</span>
        <span className={`v49-pill ${side}`}>{side === "export" ? "Export" : "Import"}</span>
      </div>
      <div className="route-meta">
        <div>
          <div className="meta-label">Price</div>
          <div className="meta-value">{`${v48Money(d.price * 1000)}/t`}</div>
        </div>
        <div>
          <div className="meta-label">Volume</div>
          <div className="meta-value">{`${Number(d.volume).toLocaleString()}k t`}</div>
        </div>
        <div>
          <div className="meta-label">Status</div>
          <div className="meta-value">{d.status || "—"}</div>
        </div>
        <div>
          <div className="meta-label">Merchants</div>
          <div className="meta-value">{ms.length}</div>
        </div>
      </div>
      <MerchantPopup id={id} lane={{ from: side === "export" ? c : "", to: side === "import" ? c : "" }} />
      {!ms.length && (
        <button className="btn-small" type="button" onClick={() => openMerchantForm(side, c)}>
          {`Add ${side === "export" ? "exporter" : "importer"}`}
        </button>
      )}
    </div>
  );
}

function TradeOptions({ productKey }: { productKey: ProductKey }) {
  const exAll = useApp((s) => s.intel.optsExAll);
  const imAll = useApp((s) => s.intel.optsImAll);
  const products = getState().products;
  const ex = topExporters(products, productKey, 16);
  const im = topImporters(products, productKey, 16);
  const exShow = exAll ? ex : ex.slice(0, 4);
  const imShow = imAll ? im : im.slice(0, 4);
  return (
    <div id="routes" className="routes-grid">
      <div className="[grid-column:1/-1]">
        <strong>Export origins</strong>
      </div>
      {exShow.map((x) => (
        <OptionCard key={`e-${x.c}`} c={x.c} d={x.d} side="export" productKey={productKey} />
      ))}
      <div className="[grid-column:1/-1]">
        <MoreButton flag="optsExAll" total={ex.length} shown={4} />
      </div>
      <div className="[grid-column:1/-1] mt-[.4rem]">
        <strong>Import destinations</strong>
      </div>
      {imShow.map((x) => (
        <OptionCard key={`i-${x.c}`} c={x.c} d={x.d} side="import" productKey={productKey} />
      ))}
      <div className="[grid-column:1/-1]">
        <MoreButton flag="optsImAll" total={im.length} shown={4} />
      </div>
    </div>
  );
}

export default function RoutesTab() {
  const key = useApp((s) => s.currentProduct);
  // Re-read on the 10 s refresh too, as the original re-rendered these sections with the dashboard.
  useApp((s) => s.heavyTick);
  return (
    <div id="routesTab" className="sub-tab">
      <div className="section">
        <div className="section-title">🚚 Best Route: recommendation and rationale</div>
        <RouteOptimization productKey={key} />
      </div>
      <div className="section">
        <div className="section-title">🗺️ Trade Options: export origins and import destinations</div>
        <TradeOptions productKey={key} />
      </div>
    </div>
  );
}
