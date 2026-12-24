// CPU cost of one frame without drawing: node tools/profile.mjs level quality [throttle]
import { createRequire } from 'node:module';
const pw = createRequire(import.meta.url)('playwright'); const [lv, q, th] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } }); p.on('pageerror', e => console.log(e.message));
if (th) { const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: +th }); }
await p.goto(`http://127.0.0.1:5173/index.html?manual=1&level=${lv}&auto=0.9&seed=5&q=${q}`); await p.waitForFunction('window.__ready===true', null, { timeout: 280000 });
console.log(lv, q, JSON.stringify(await p.evaluate(() => {
  const r = __game.race, T = { tick: 0, cats: 0, track: 0, fx: 0, env: 0, ui: 0 }; __game.advance(2.8, 10); let worst = 0; const N = 1200, h0 = performance.memory?.usedJSHeapSize;
  const wrap = (o, k, n) => { const f = o[k].bind(o); o[k] = (...a) => { const t = performance.now(), x = f(...a); T[n] += performance.now() - t; return x; }; };
  r.cats.forEach(c => wrap(c, 'update', 'cats')); wrap(r.track, 'update', 'track'); wrap(r.fx, 'update', 'fx'); wrap(r.env, 'update', 'env'); wrap(r, 'tick', 'tick'); wrap(__game.ui, 'updateHud', 'ui');
  const none = { up: false, down: false, use: false };
  for (let i = 0; i < N; i++) { const t = performance.now(); r.tick(none); r.update(1 / 60, 1, 1.78); __game.ui.updateHud(r.world, 1 / 60); worst = Math.max(worst, performance.now() - t); }
  const o = { worst: +worst.toFixed(1), heapGrowthKBperFrame: h0 ? +((performance.memory.usedJSHeapSize - h0) / N / 1024).toFixed(1) : null }; for (const k in T) o[k] = +(T[k] / N).toFixed(3); return o;
})));
await b.close();
