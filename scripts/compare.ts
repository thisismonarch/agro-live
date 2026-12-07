/**
 * Compares legacy vs new screenshots with Chrome's canvas (no image libraries needed).
 *
 *   bun scripts/compare.ts desktop/light/free/overview [more paths…]   (paths relative to screenshots/<set>/, no .png)
 *   bun scripts/compare.ts --all                                       (every file in screenshots/app)
 *   add --bands to also list the vertical ranges (y from–to) that contain differences
 *
 * Writes screenshots/compare/<path>.png = [original | new | differences in red] and prints the
 * share of differing pixels and the page heights.
 */
import { chromium } from "playwright-core";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

async function listAll(dir: string, prefix = ""): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...(await listAll(`${dir}/${e.name}`, `${prefix}${e.name}/`)));
    else if (e.name.endsWith(".png")) out.push(prefix + e.name.replace(/\.png$/, ""));
  }
  return out;
}

const COMPARE_FN = `async ({ a, b }) => {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
  const ca = new OffscreenCanvas(w, h), cb = new OffscreenCanvas(w, h);
  const xa = ca.getContext('2d'), xb = cb.getContext('2d');
  xa.fillStyle = xb.fillStyle = '#ff00ff'; xa.fillRect(0, 0, w, h); xb.fillRect(0, 0, w, h);
  xa.drawImage(ia, 0, 0); xb.drawImage(ib, 0, 0);
  const da = xa.getImageData(0, 0, w, h).data, db = xb.getImageData(0, 0, w, h).data;
  const cd = new OffscreenCanvas(w, h), xd = cd.getContext('2d'); xd.drawImage(ib, 0, 0);
  const dd = xd.getImageData(0, 0, w, h);
  let diff = 0;
  const rowHits = new Uint8Array(h);
  for (let i = 0; i < da.length; i += 4) {
    const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
    if (d > 48) { diff++; rowHits[Math.floor(i / 4 / w)] = 1; dd.data[i] = 255; dd.data[i + 1] = 0; dd.data[i + 2] = 0; dd.data[i + 3] = 255; }
    else { dd.data[i + 3] = 60; }
  }
  xd.putImageData(dd, 0, 0);
  const gap = 12, out = new OffscreenCanvas(w * 3 + gap * 2, h), xo = out.getContext('2d');
  xo.fillStyle = '#888'; xo.fillRect(0, 0, out.width, h);
  xo.drawImage(ia, 0, 0); xo.drawImage(ib, w + gap, 0); xo.fillStyle = '#fff'; xo.fillRect(2 * (w + gap), 0, w, h); xo.drawImage(cd, 2 * (w + gap), 0);
  const blob = await out.convertToBlob({ type: 'image/png' });
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const bands = [];
  for (let y = 0; y < h; y++) {
    if (!rowHits[y]) continue;
    const last = bands[bands.length - 1];
    if (last && y - last[1] <= 8) last[1] = y; else bands.push([y, y]);
  }
  return { png: btoa(bin), pct: diff / (w * h) * 100, ha: ia.height, hb: ib.height, bands };
}`;

async function main() {
  const args = process.argv.slice(2);
  const showBands = args.includes("--bands");
  const named = args.filter((a) => !a.startsWith("--"));
  const paths = args.includes("--all") ? await listAll("screenshots/app") : named;
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage();
  const rows: string[] = [];
  for (const p of paths) {
    const fa = `screenshots/legacy/${p}.png`, fb = `screenshots/app/${p}.png`;
    if (!existsSync(fa) || !existsSync(fb)) { rows.push(`${p}: missing ${existsSync(fa) ? "app" : "legacy"} screenshot`); continue; }
    const a = "data:image/png;base64," + (await readFile(fa)).toString("base64");
    const b = "data:image/png;base64," + (await readFile(fb)).toString("base64");
    const r = (await page.evaluate(`(${COMPARE_FN})(${JSON.stringify({ a, b })})`)) as { png: string; pct: number; ha: number; hb: number; bands: [number, number][] };
    const out = `screenshots/compare/${p}.png`;
    await mkdir(out.substring(0, out.lastIndexOf("/")), { recursive: true });
    await writeFile(out, Buffer.from(r.png, "base64"));
    rows.push(`${p.padEnd(40)} ${r.pct.toFixed(2).padStart(6)}% differ   height legacy ${r.ha} / new ${r.hb}`);
    if (showBands && r.bands.length) rows.push(`    differing rows: ${r.bands.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(", ")}`);
  }
  await browser.close();
  console.log(rows.join("\n"));
}

main().catch((e) => { console.error(e); process.exit(1); });
