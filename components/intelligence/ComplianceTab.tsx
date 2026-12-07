"use client";
/**
 * Compliance table and weather cards (legacy #complianceTab 2439-2450 with the v49 updateCompliance
 * 7242-7257 and the v50 updateWeather 7259-7283).
 */
import type { Product, ProductKey, WeatherData } from "@/lib/data/types";
import { getLanes, v49Kg, v50Hash } from "@/lib/intel/lanes";
import { getState, useApp } from "@/lib/store";
import { Est, MoreButton } from "./shared";

function Compliance({ productKey }: { productKey: ProductKey }) {
  const all = useApp((s) => s.intel.compAll);
  const lanes = getLanes(productKey);
  const list = all ? lanes : lanes.slice(0, 5);
  return (
    <div id="complianceAlerts">
      <div className="overflow-x-auto">
        <div className="tbl-scroll">
          <table className="data-table pc-table min-w-[900px]">
            <thead>
              <tr>
                <th>Origin → destination</th>
                <th>Export requirement</th>
                <th>Import requirement</th>
                <th>Import tariff</th>
                <th>Export levy</th>
                <th>Import duty</th>
              </tr>
            </thead>
            <tbody>
              {list.map((l) => (
                <tr key={`${l.from}>${l.to}`}>
                  <td>
                    <strong>{`${l.from} → ${l.to}`}</strong>
                    <br />
                    <span className="v48-tag">{l.status}</span>
                  </td>
                  <td>
                    {l.exportReq.text}
                    <br />
                    <Est tag={l.exportReq.src} />
                  </td>
                  <td>
                    {l.importReq.text}
                    <br />
                    <Est tag={l.importReq.src} />
                  </td>
                  <td>
                    {`${l.tariff.toFixed(1)}% `}
                    <Est tag={l.tariffSrc} />
                  </td>
                  <td>
                    {`${l.levy}% `}
                    <Est tag={l.levySrc} />
                  </td>
                  <td>{`${v49Kg(l.impDuty)}/kg`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-[.6rem]">
        <MoreButton flag="compAll" total={lanes.length} shown={5} />
      </div>
    </div>
  );
}

const CONDITIONS = ["Normal rainfall", "Dry spell", "Heavy rain", "Heat stress", "Ideal season"];

/** Listed weather regions first, then a generated card for every origin without data. */
function weatherCards(p: Product): [string, WeatherData][] {
  const withData = Object.entries(p.weather || {});
  const covered = withData.map(([k]) => k);
  const cards: [string, WeatherData][] = [...withData];
  Object.keys(p.countries || {})
    .filter((c) => !covered.some((w) => w.toLowerCase().includes(c.toLowerCase())))
    .forEach((c) => {
      const h = v50Hash(c + p.name);
      const yld = 62 + (h % 31);
      cards.push([c, { condition: CONDITIONS[h % CONDITIONS.length], yield: yld, risk: yld < 72 ? "High" : yld < 84 ? "Medium" : "Low" }]);
    });
  return cards;
}

function WeatherCard({ region, data }: { region: string; data: WeatherData }) {
  const riskColor = data.risk === "High" ? "#E74C3C" : data.risk === "Medium" ? "#a5733e" : "#1f8a4c";
  return (
    <div className="route-card">
      <div className="font-[600] mb-[1rem] text-[color:var(--text-primary)]">{region}</div>
      <div className="text-[14px] mb-[0.5rem]">
        <strong>Condition:</strong>
        {` ${data.condition}`}
      </div>
      <div className="mb-[0.5rem]">
        <div className="meta-label">Yield Forecast</div>
        <div className="meta-value">{`${data.yield}%`}</div>
      </div>
      <div className="w-full h-[6px] [background:var(--bg-secondary)] rounded-[3px] mb-[1rem]">
        <div style={{ width: `${data.yield}%`, height: "100%", background: riskColor, borderRadius: "3px" }}></div>
      </div>
      <span className="badge inline-block" style={{ background: `${riskColor}20`, color: riskColor }}>{`Risk: ${data.risk}`}</span>
    </div>
  );
}

function Weather({ productKey }: { productKey: ProductKey }) {
  const all = useApp((s) => s.intel.wxAll);
  const cards = weatherCards(getState().products[productKey]);
  const shown = all ? cards : cards.slice(0, 3);
  return (
    <div id="weatherContent" className="routes-grid">
      {shown.map(([region, data]) => (
        <WeatherCard key={region} region={region} data={data} />
      ))}
      <div className="[grid-column:1/-1]">
        <MoreButton flag="wxAll" total={cards.length} shown={3} />
      </div>
    </div>
  );
}

export default function ComplianceTab() {
  const key = useApp((s) => s.currentProduct);
  return (
    <div id="complianceTab" className="sub-tab">
      <div className="section">
        <div className="section-title">⚠️ Compliance, Tariffs &amp; Certification</div>
        <div className="content-box">
          <Compliance productKey={key} />
        </div>
      </div>
      <div className="section">
        <div className="section-title">🌦️ Weather Impact & Yield</div>
        <Weather productKey={key} />
      </div>
    </div>
  );
}
