// Plays the real game by hand-stepping it (?manual) and saves frames.
// node tools/play.mjs "<query>" outPrefix --size 1280x720 --at 2,5,10  (seconds of race time after the intro; the sim runs undrawn in between)
// --menu home,cats,...  shoots menu screens instead.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { dirname } from 'node:path';
const pw = createRequire(import.meta.url)('playwright');
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const [w, h] = opt('size', '1280x720').split('x').map(Number), out = a[1]; mkdirSync(dirname(out), { recursive: true });
const base = opt('base', 'http://127.0.0.1:5173/');
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: a.includes('--touch'), isMobile: a.includes('--touch') });
const seen = new Set();
p.on('console', m => { const t = m.text().slice(0, 400); if (['error', 'warning'].includes(m.type()) && !t.includes('ReadPixels') && !seen.has(t)) { seen.add(t); console.log(`[${m.type()}]`, t); } });
p.on('pageerror', e => console.log('[pageerror]', e.message, (e.stack || '').slice(0, 600)));
try {
  const t0 = Date.now();
  await p.goto(base + 'index.html?manual=1&' + a[0]); await p.waitForFunction('window.__ready===true', null, { timeout: 240000 }); console.log('ready', Date.now() - t0, 'ms');
  const shot = async n => { await p.screenshot({ path: `${out}-${n}.png`, timeout: 120000 }); const i = await p.evaluate(() => { const r = __game.renderer.info, x = __game.race?.world; return { calls: r.render.calls, tris: r.render.triangles, geo: r.memory.geometries, tex: r.memory.textures, state: __game.state, r: x?.racers.map(q => [q.mode, +q.x.toFixed(1), +q.y.toFixed(1), q.place, q.item].join(' ')) }; }); console.log(n, JSON.stringify(i)); };
  const menu = opt('menu');
  if (menu) for (const s of menu.split(',')) { await p.evaluate(s => { __game.ui.show(s); }, s); for (let i = 0; i < 6; i++) await p.evaluate(() => __game.advance(0.3, 10)); await p.waitForTimeout(900); await shot(s); }
  else {
    if (a.includes('--intro')) { await p.evaluate(() => __game.advance(0.3, 10)); await shot('intro'); }
    let t = 0; await p.evaluate(() => __game.advance(2.8, 10));
    for (const s of opt('at', '3').split(',').map(Number)) { await p.evaluate(d => { __game.ff(Math.max(0, d - 0.5)); __game.advance(0.5, 20); }, s - t); t = s; await p.waitForTimeout(1500); await shot(s); }
    if (a.includes('--podium')) { await p.evaluate(() => { for (let i = 0; i < 200 && __game.race.world.phase !== 'over'; i++) __game.ff(1); for (let i = 0; i < 40 && __game.state !== 'podium'; i++) __game.advance(0.2, 10); __game.advance(2, 8); }); await p.waitForTimeout(3000); await shot('podium'); }
  }
} finally { await b.close(); }
