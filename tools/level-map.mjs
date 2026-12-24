// Draws each level as SVG + PNG strips in .shots/levels/ and prints a summary.
// node tools/level-map.mjs [id ...] [--deaths file.json] [--paths file.json]      deaths: { [levelId]: [x, y][] } drawn as red dots
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const browser = await pw.chromium.launch();
const args = process.argv.slice(2), di = args.indexOf('--deaths');
const deaths = di >= 0 ? JSON.parse(readFileSync(args.splice(di, 2)[1], 'utf8')) : {};
const pi = args.indexOf('--paths'), paths = pi >= 0 ? JSON.parse(readFileSync(args.splice(pi, 2)[1], 'utf8')) : [];
const srv = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { LEVELS } = await srv.ssrLoadModule('/src/levels/index.ts');
const { SECTIONS } = await srv.ssrLoadModule('/src/levels/build.ts');
mkdirSync('.shots/levels', { recursive: true });
const S = 9, ROW = 190;
for (const l of LEVELS) {
  if (args.length && !args.includes(l.id)) continue;
  const ys = l.terrain.flatMap(t => t.points.map(p => p[1])), lo = Math.min(...ys) - 5, hi = Math.max(...ys) + 9;
  const X0 = -10, X1 = l.finishX + 30, rows = Math.ceil((X1 - X0) / ROW), H = (hi - lo) * S + 26;
  const y = v => (hi - v) * S; const o = [];
  const rect = (x, yt, w, h, f, extra = '') => `<rect x="${x * S}" y="${y(yt)}" width="${w * S}" height="${h * S}" fill="${f}" ${extra}/>`;
  for (let gx = 0; gx < X1; gx += 10) o.push(`<line x1="${gx * S}" x2="${gx * S}" y1="0" y2="${H}" stroke="#fff" stroke-opacity="${gx % 50 ? .15 : .45}"/>` + (gx % 50 ? '' : `<text x="${gx * S + 3}" y="${H - 14}" font-size="13" fill="#fff">${gx}</text>`));
  for (const t of l.terrain) { const p = t.points; o.push(`<polygon fill="#5b8c3a" stroke="#d6f29a" points="${p.map(q => `${q[0] * S},${y(q[1])}`).join(' ')} ${p.at(-1)[0] * S},${y(lo - 3)} ${p[0][0] * S},${y(lo - 3)}"/>`); }
  for (const [list, f] of [[l.blocks, '#8a6a4a'], [l.platforms.map(p => ({ ...p, y: p.y - .4, h: .4 })), '#f0c050']]) for (const b of list) {
    if (b.motion) o.push(rect(b.x + b.motion.dx, b.y + b.motion.dy + b.h, b.w, b.h, f, 'fill-opacity=".35"') + `<line x1="${(b.x + b.w / 2) * S}" y1="${y(b.y + b.h / 2)}" x2="${(b.x + b.motion.dx + b.w / 2) * S}" y2="${y(b.y + b.motion.dy + b.h / 2)}" stroke="#fff"/>`);
    o.push(rect(b.x, b.y + b.h, b.w, b.h, b.look === 'ceiling' ? '#6a5a8a' : b.look === 'crate' ? '#c08040' : f, 'stroke="#222"'));
  }
  for (const h of l.hazards) {
    if (h.kind === 'saw') o.push(`<circle cx="${h.x * S}" cy="${y(h.y)}" r="${h.r * S}" fill="#e33"/>` + (h.motion ? `<circle cx="${(h.x + h.motion.dx) * S}" cy="${y(h.y + h.motion.dy)}" r="${h.r * S}" fill="#e33" fill-opacity=".35"/>` : ''));
    if (h.kind === 'spikes') o.push(rect(h.x, h.dir === 'up' ? h.y + .6 : h.y, h.w, .6, '#e33'));
    if (h.kind === 'crusher') o.push(rect(h.x, h.y + h.h, h.w, h.h, '#c22') + rect(h.x, h.y + h.h - h.drop, h.w, h.h, '#e33', 'fill-opacity=".3"'));
    if (h.kind === 'swinger') for (const k of [-1, 0, 1]) { const x = h.x + Math.sin(h.arc * k) * h.len, yy = h.y - Math.cos(h.arc * k) * h.len; o.push(`<line x1="${h.x * S}" y1="${y(h.y)}" x2="${x * S}" y2="${y(yy)}" stroke="#e33"/><circle cx="${x * S}" cy="${y(yy)}" r="${h.r * S}" fill="#e33" fill-opacity="${k ? .4 : 1}"/>`); }
  }
  for (const p of l.pads) o.push(rect(p.x, p.y + .5, p.w, .5, '#2ff'));
  for (const s of l.springs) o.push(rect(s.x - .7, s.y + .9, 1.4, .9, '#f0f'));
  for (const c of l.coins) o.push(`<circle cx="${c.x * S}" cy="${y(c.y)}" r="3" fill="#ffe14a"/>`);
  for (const b of l.boxes) o.push(rect(b.x - .5, b.y + .5, 1, 1, '#fff', 'stroke="#06f" stroke-width="2"'));
  for (const s of SECTIONS[l.id] ?? []) o.push(`<line x1="${s.x * S}" x2="${s.x * S}" y1="0" y2="${H}" stroke="#ff0" stroke-dasharray="5 5"/><text x="${s.x * S + 4}" y="14" font-size="14" fill="#ff0">${s.name}</text>`);
  for (const q of paths) if (q.level === l.id) for (let i = 1; i < q.path.length; i++) { const [a, b] = [q.path[i - 1], q.path[i]]; if (b[2] !== 2 && Math.abs(b[0] - a[0]) < 4) o.push(`<line x1="${a[0] * S}" y1="${y(a[1] + .7)}" x2="${b[0] * S}" y2="${y(b[1] + .7)}" stroke="${b[2] === 1 ? '#f8f' : b[2] === 3 ? '#4ff' : '#fff'}" stroke-width="${q.skill > .7 ? 2 : 1}" stroke-opacity=".8"/>`); }
  for (const [x, yy] of deaths[l.id] ?? []) o.push(`<circle cx="${x * S}" cy="${y(yy)}" r="4" fill="#f00" fill-opacity=".5" stroke="#fff" stroke-opacity=".5"/>`);
  const svg = [...Array(rows)].map((_, r) => `<svg x="0" y="${r * H}" width="${ROW * S}" height="${H - 4}" viewBox="${(X0 + r * ROW) * S} 0 ${ROW * S} ${H - 4}"><rect x="${(X0 + r * ROW) * S}" y="0" width="${ROW * S}" height="${H}" fill="#234"/>${o.join('')}</svg>`).join('');
  const f = `.shots/levels/${l.id}`; writeFileSync(f + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${ROW * S}" height="${rows * H}">${svg}</svg>`);
  const page = await browser.newPage({ viewport: { width: ROW * S, height: Math.ceil(rows * H) } });
  await page.setContent('<body style="margin:0">' + readFileSync(f + '.svg', 'utf8'));
  await page.screenshot({ path: f + '.png' }); await page.close();
  console.log(l.id, `finish ${l.finishX.toFixed(0)}  fish ${l.coins.length}  boxes ${l.boxes.length}  hazards ${l.hazards.length}  y ${Math.min(...ys)}..${Math.max(...ys)}`);
}
await browser.close(); await srv.close();
