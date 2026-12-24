// Screenshot a dev-server page with software WebGL.
// node tools/shot.mjs "<path or url>" out.png [--size 1280x720] [--wait ms] [--eval "js"] [--frames 4 --every 300] [--scale 1]
// Waits for window.__ready === true (max 60 s), then --wait ms. Prints console errors.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const [target, out] = a; const [w, h] = opt('size', '1280x720').split('x').map(Number);
mkdirSync(dirname(out) || '.', { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt('scale', 1)) });
p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 600)); });
p.on('pageerror', e => console.log('[pageerror]', e.message, (e.stack || '').slice(0, 500)));
try {
  await p.goto(target.startsWith('http') ? target : 'http://127.0.0.1:5173/' + target.replace(/^\//, ''), { timeout: 60000 });
  await p.waitForFunction('window.__ready === true', null, { timeout: 60000 }).catch(() => console.log('[shot] __ready never became true'));
  await p.waitForTimeout(Number(opt('wait', 300)));
  const ev = opt('eval'); if (ev) console.log('[eval]', JSON.stringify(await p.evaluate(ev)));
  const n = Number(opt('frames', 1));
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? out.replace(/\.png$/, `-${i}.png`) : out;
    await p.screenshot({ path: f, timeout: 60000 }); console.log('saved', f);
    if (i < n - 1) await p.waitForTimeout(Number(opt('every', 300)));
  }
} finally { await b.close(); }
