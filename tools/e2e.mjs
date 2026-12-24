// Real-time smoke test through the real UI: node tools/e2e.mjs desktop|touch|cup [base url]
import { createRequire } from 'node:module';
const pw = createRequire(import.meta.url)('playwright'), kind = process.argv[2] ?? 'desktop', base = process.argv[3] ?? 'http://127.0.0.1:5173/', touch = kind === 'touch';
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: touch ? { width: 640, height: 300 } : { width: 640, height: 360 }, hasTouch: touch, isMobile: touch });
let errors = 0, fails = 0; const t0 = Date.now(), log = (...a) => console.log(kind, ((Date.now() - t0) / 1000).toFixed(1), ...a);
p.on('pageerror', e => { errors++; log('PAGEERROR', e.message, (e.stack ?? '').slice(0, 300)); }); p.on('console', m => { if (m.type() === 'error') { errors++; log('ERR', m.text().slice(0, 300)); } });
const ok = (n, v) => { if (!v) fails++; log(v ? 'ok  ' : 'FAIL', n); };
const st = () => p.evaluate(() => ({ s: __game.state, scr: __game.ui.screen, r: __game.race && { x: __game.race.player.x, jumps: __game.race.player.stats.jumps, mode: __game.race.player.mode, time: __game.race.world.time, lv: __game.race.world.level.id } }));
const until = (f, ms = 40000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
const hit = async a => { const l = p.locator(`.scr.on [data-act="${a}"]`).first(); const q = (await l.count()) ? l : p.locator(`[data-act="${a}"]:visible`).first(); const o = { timeout: 15000, force: true }; touch ? await q.tap(o) : await q.click(o); };
const toEnd = () => p.evaluate(() => { for (let i = 0; i < 200 && __game.race.world.phase !== 'over'; i++) for (let k = 0; k < 60; k++) __game.race.tick({ up: k % 40 < 20, down: false, use: true }); });
try {
  await p.goto(base + 'index.html?q=low'); ok('boots', await until('window.__ready===true', 90000)); ok('title', (await st()).scr === 'title');
  touch ? await p.touchscreen.tap(300, 200) : await p.keyboard.press('Enter'); ok('home', await until('__game.ui.screen==="home"'));
  if (kind === 'cup') { await hit('cup'); await until('__game.ui.screen==="tracks"', 3000); if ((await st()).scr === 'tracks') await p.keyboard.press('Enter'); }
  else {
    await hit('cats'); await until('__game.ui.screen==="cats"'); await hit('cat:luna'); ok('look saved', await p.evaluate(() => JSON.parse(localStorage['zoomies.v1']).look.cat === 'luna')); await hit('back');
    await until('__game.ui.screen==="home"'); await hit('race'); ok('tracks', await until('__game.ui.screen==="tracks"')); await hit('track:meadow'); await p.waitForTimeout(300); if ((await st()).scr === 'tracks') await hit('go').catch(async () => { await p.keyboard.press('Enter'); });
  }
  ok('intro', await until('["intro","race"].includes(__game.state)', 60000)); ok('race', await until('__game.state==="race"')); ok('GO', await until('__game.race.world.phase==="racing"'));
  if (kind !== 'cup') {
    const j = (await st()).r.jumps;
    if (touch) { const u = p.locator('.p-up').first(); ok('jump button', await u.isVisible()); const bb = await u.boundingBox(), xy = { clientX: bb.x + bb.width / 2, clientY: bb.y + bb.height / 2 }; await u.dispatchEvent('pointerdown', { ...xy, pointerId: 5, pointerType: 'touch', isPrimary: true, bubbles: true }); await p.waitForTimeout(250); await u.dispatchEvent('pointerup', { ...xy, pointerId: 5, pointerType: 'touch', bubbles: true }); }
    else await p.keyboard.press('ArrowUp', { delay: 20 });
    ok('jumps', await until(`__game.race.player.stats.jumps>${j}`, 8000));
    if (!touch) { await p.keyboard.down('ArrowDown'); ok('slides', await until('__game.race.player.mode==="slide"', 12000)); await p.keyboard.up('ArrowDown'); }
    touch ? await p.locator('[aria-label="Pause"]').first().tap() : await p.keyboard.press('Escape'); ok('pause', await until('__game.ui.screen==="pause"', 5000));
    const a = (await st()).r.time; await p.waitForTimeout(500); ok('frozen', (await st()).r.time === a); await hit('resume'); ok('resumes', await until(`__game.race.world.time>${a}+0.2`, 8000) && (await st()).scr === 'hud');
  }
  const races = kind === 'cup' ? 3 : 1;
  for (let n = 1; n <= races; n++) {
    await toEnd(); ok(`results ${n} ${(await st()).r.lv}`, await until('__game.state==="podium"&&__game.ui.screen==="results"', 30000)); await p.waitForTimeout(5000);
    await p.screenshot({ path: `.shots/e2e/${kind}-${n}.png` });
    if (kind === 'cup') { await hit('next'); if (n < races) ok('next race', await until('__game.state==="race"', 60000)); }
    else { await hit('restart'); ok('rematch', await until('__game.state==="race"', 60000)); touch ? await p.locator('[aria-label="Pause"]').first().tap() : await p.keyboard.press('Escape'); await until('__game.ui.screen==="pause"', 5000); await hit('quit'); }
  }
  ok('back home', await until('__game.state==="menu"&&__game.ui.screen==="home"', 15000)); log('memory', JSON.stringify(await p.evaluate(() => __game.renderer.info.memory)), 'fish', await p.evaluate(() => JSON.parse(localStorage['zoomies.v1']).fish));
} catch (e) { fails++; log('CRASH', e.message.slice(0, 400), JSON.stringify(await st().catch(() => 0))); await p.screenshot({ path: `.shots/e2e/${kind}-crash.png` }).catch(() => {}); }
log(fails || errors ? `FAILED ${fails} checks, ${errors} errors` : 'PASSED'); await b.close(); process.exit(fails || errors ? 1 : 0);
