// Screenshots of every UI state in one browser, with checks for clipped or overflowing text and small tap targets.
// node sandbox/ui.check.mjs [--only name,name] [--sizes 844x390,…] [--noshot]
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const a = process.argv.slice(2), opt = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const STATES = { loader: 'screen=loader', loadlevel: 'screen=loader&state=level&level=1', title: 'screen=title', home: 'screen=home&kbd', cats: 'screen=cats', hats: 'screen=cats&state=hats', buy: 'screen=cats&state=buy', poor: 'screen=cats&state=poor&fish=60', tracks: 'screen=tracks', neon: 'screen=tracks&pick=2', cup: 'screen=tracks&state=cup', howto: 'screen=howto', settings: 'screen=settings', pause: 'screen=pause', results: 'screen=results', win: 'screen=results&state=win', cupres: 'screen=results&state=cup', cupfinal: 'screen=results&state=cupfinal',
  intro: 'screen=hud&state=cup', count: 'screen=hud&state=count3', go: 'screen=hud&state=go', spin: 'screen=hud&state=spin', items: 'screen=hud&state=items', star: 'screen=hud&state=star', third: 'screen=hud&state=third&level=1', stretch: 'screen=hud&state=stretch', finish: 'screen=hud&state=finish' };
const WAIT = { count: 900, go: 900, results: 2100, win: 2100, cupres: 3300, cupfinal: 4300, items: 1500, star: 1400, stretch: 700, finish: 1500 };
const only = opt('only')?.split(','), sizes = opt('sizes', '844x390,1280x720,390x844').split(','), shot = !a.includes('--noshot'); mkdirSync('.shots/ui', { recursive: true });
const b = await pw.chromium.launch(); let bad = 0;
for (const size of sizes) {
  const [width, height] = size.split('x').map(Number), touch = Math.min(width, height) < 700 && !a.includes('--mouse'), ctx = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: a.includes('--calm') ? 'reduce' : 'no-preference' }), p = await ctx.newPage();
  p.on('pageerror', e => { bad++; console.log('[pageerror]', e.message); }); p.on('console', m => { if (m.type() === 'error') { bad++; console.log('[error]', m.text().slice(0, 300)); } });
  for (const [name, q] of Object.entries(STATES)) {
    if (only && !only.includes(name)) continue;
    await p.goto('http://127.0.0.1:5173/sandbox/ui.html?' + q + (touch ? '&touch' : '')); await p.waitForFunction('window.__ready===true', null, { timeout: 30000 }); await p.waitForTimeout(WAIT[name] ?? 1000);
    const issues = await p.evaluate(() => {
      const out = [], vis = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), root = document.querySelector('.zui'), W = innerWidth, H = innerHeight;
      const skip = e => e.closest('.sr,.confetti,.bd,.strip,.out,.stretch,.intro,.count,.cno,.place');
      const layer = document.querySelector('.loader.on') ?? document.querySelector('.scr.on') ?? document.querySelector('.hud.on');
      const text = [...layer.querySelectorAll('*')].filter(e => !skip(e) && vis(e) && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
      const rects = [];
      for (const e of text) {
        const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), t = e.textContent.trim().slice(0, 40); if (!q.width) continue;
        if (q.left < -1 || q.top < -1 || q.right > W + 1 || q.bottom > H + 1) out.push(`off screen: "${t}" ${[q.left, q.top, q.right, q.bottom].map(Math.round)}`);
        const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 10.4) out.push(`tiny text ${fs}px: "${t}"`);
        for (let c = e; c && c !== layer; c = c.parentElement) { const s = getComputedStyle(c), box = c.getBoundingClientRect(), painted = s.overflow !== 'visible' || c.matches('.btn,.panel,.card,.itm,.ctl,.rrin,.toast,.ttl,.wallet,.nameplate,.tilebtn,.rsub,.rec,.tabs button,.seg button'); if (painted && (q.left < box.left - 1 || q.right > box.right + 1 || q.top < box.top - 2 || q.bottom > box.bottom + 2)) { out.push(`"${t}" leaves .${String(c.className).split(' ').join('.')} by ${[box.left - q.left, box.top - q.top, q.right - box.right, q.bottom - box.bottom].map(v => Math.round(Math.max(0, v)))}`); break; } }
        if (!e.matches('i')) rects.push([q, t, e]);
      }
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const [A, ta, ea] = rects[i], [B, tb, eb] = rects[j]; if (ea.contains(eb) || eb.contains(ea) || ea.closest('.count,.fin') || eb.closest('.count,.fin')) continue; const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top); if (w > 2 && h > 3) out.push(`text overlap: "${ta}" / "${tb}" ${Math.round(w)}x${Math.round(h)}`); }
      const targets = [...layer.querySelectorAll('button,input')].filter(vis); for (const e of targets) { const r = e.getBoundingClientRect(), n = e.dataset.act || e.className || e.dataset.set; if (r.width < 43.5 || r.height < 43.5) out.push(`small target ${n}: ${r.width.toFixed(0)}x${r.height.toFixed(0)}`); if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(`target off screen ${n}`); }
      for (let i = 0; i < targets.length; i++) for (let j = i + 1; j < targets.length; j++) { const A = targets[i].getBoundingClientRect(), B = targets[j].getBoundingClientRect(); if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 2 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 2) out.push(`targets overlap: ${targets[i].dataset.act || targets[i].className} / ${targets[j].dataset.act || targets[j].className}`); }
      for (const e of layer.querySelectorAll('.panel,.card,.itm,.ctl,.btn,.wallet,.toast,.nameplate')) { if (!vis(e) || skip(e)) continue; const r = e.getBoundingClientRect(); if (r.left < 0 || r.top < 0 || r.right > W || r.bottom > H) out.push(`box off screen .${String(e.className).split(' ').join('.')} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
      return [...new Set(out)];
    });
    bad += issues.length; if (issues.length) console.log(`${size} ${name}\n   ` + issues.join('\n   '));
    if (shot) await p.screenshot({ path: `.shots/ui/${size}-${name}.png` });
  }
  await ctx.close();
}
await b.close(); console.log(bad ? bad + ' issues' : 'no issues'); process.exit(bad ? 1 : 0);
