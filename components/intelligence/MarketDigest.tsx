/** Market Digest card (legacy #digestBlock 2380-2414). Static sample content. */
const MOVERS = [
  { name: "Maize", note: "US drought watch", change: "+2.1%", dir: "up" },
  { name: "Coffee", note: "Brazil frost risk", change: "+3.4%", dir: "up" },
  { name: "Cocoa", note: "Ivorian harvest ramp", change: "−1.2%", dir: "down" },
];

const WATCH = [
  ["FX", "Naira ₦1,652/$ (+0.3%)"],
  ["EUDR", "Cocoa traceability demand +15% YoY"],
  ["Weather", "Soybean (Argentina): dry season extending"],
  ["Risk", "Black Sea corridor: wheat supply stable"],
];

export default function MarketDigest() {
  return (
    <div id="digestBlock" className="sub-tab">
      <div className="section">
        <div className="section-title">Market Digest</div>
        <div id="dailyBriefCard" className="content-box digest">
          <div className="digest-grid">
            <div>
              <div className="digest-col-title">Movers</div>
              {MOVERS.map((m) => (
                <div key={m.name} className="mover">
                  <div>
                    <div className="mover-name">{m.name}</div>
                    <div className="mover-note">{m.note}</div>
                  </div>
                  <span className={`mover-change ${m.dir}`}>{m.change}</span>
                </div>
              ))}
            </div>
            <div>
              <div className="digest-col-title">Watch</div>
              {WATCH.map(([label, text]) => (
                <div key={label} className="watch-row">
                  <span className="watch-label">{label}</span>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="digest-foot">
            <span>Demo data, not live. Figures are samples for preview.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
