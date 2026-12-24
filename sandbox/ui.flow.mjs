// Drives the menus with the keyboard and the race buttons with several fingers, and checks what the handlers were told.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const b = await pw.chromium.launch(); let bad = 0; const ok = (c, m, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m, c ? '' : x); };
const open = async (q, o = {}) => { const c = await b.newContext({ viewport: { width: 844, height: 390 }, ...o }), p = await c.newPage(); p.on('pageerror', e => { bad++; console.log('[pageerror]', e.message); }); await p.goto('http://127.0.0.1:5173/sandbox/ui.html?' + q); await p.waitForFunction('window.__ready===true'); await p.waitForTimeout(700); return p; };
const scr = p => p.evaluate('__ui.screen'), foc = p => p.evaluate('document.activeElement?.dataset?.act'), log = p => p.evaluate('__log.splice(0)');
{
  const p = await open('screen=title'), k = async (...ks) => { for (const x of ks) { await p.keyboard.press(x); await p.waitForTimeout(90); } };
  await k('x'); ok(await scr(p) === 'home', 'any key leaves the title'); ok(await foc(p) === 'race', 'Quick Race has focus', await foc(p));
  await k('ArrowDown'); ok(await foc(p) === 'cup', 'down goes to Grand Prix', await foc(p)); await k('ArrowDown', 'ArrowRight'); ok(await foc(p) === 'settings', 'reaches Settings', await foc(p));
  await k('Enter'); ok(await scr(p) === 'settings', 'Enter opens Settings'); await log(p); await k('ArrowRight'); ok((await log(p)).some(l => l.startsWith('settings') && l.includes('"music":0.75')), 'right raises the music'); await k('ArrowDown', 'ArrowDown', 'ArrowRight', 'Enter'); ok((await log(p)).some(l => /"quality":"(low|medium)"/.test(l)), 'graphics by keyboard', await foc(p));
  await k('Escape'); ok(await scr(p) === 'home' && await foc(p) === 'settings', 'Escape goes back to the same button', await foc(p));
  await k('ArrowLeft', 'ArrowLeft', 'Enter'); ok(await scr(p) === 'cats', 'opens Cats'); await log(p); for (let i = 0; i < 4 && !(await foc(p))?.startsWith('cat:'); i++) await k('ArrowDown'); ok((await foc(p))?.startsWith('cat:'), 'reaches the cat grid', await foc(p)); await k('Enter'); ok((await log(p)).some(l => l.startsWith('look')), 'picks a cat');
  await p.click('[data-act=tab-hats]'); await p.click('[data-act="hat:crown"]'); await log(p); await p.click('[data-act=buy]'); ok((await log(p)).some(l => l.startsWith('buy "crown"') || l.startsWith('buy crown')), 'buys a hat'); ok(await p.textContent('.s-cats .fishn') === '885', 'fish go down', await p.textContent('.s-cats .fishn'));
  await p.click('[data-act="hat:wizard"]'); await log(p); await k('Escape'); ok((await log(p)).some(l => l.startsWith('look') && l.includes('crown')), 'a hat only tried on goes back');
  await p.click('[data-act=race]'); await p.waitForTimeout(200); ok(await foc(p) === 'go', 'start button has focus', await foc(p)); await k('ArrowUp'); ok((await foc(p))?.startsWith('track:'), 'up reaches the cards', await foc(p)); await k('ArrowLeft'); await log(p); await k('Enter', 'Enter'); ok((await log(p)).some(l => l.startsWith('start race')), 'Enter picks, Enter starts');
}
{
  const p = await open('screen=hud'); await log(p); await p.keyboard.press('Enter'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Escape'); ok((await log(p)).length === 0 && await scr(p) === 'hud', 'keys do nothing in the race');
  await p.click('.pausebtn'); ok(await scr(p) === 'pause', 'pause button'); await p.waitForTimeout(80); await p.click('.s-pause [data-act=settings]'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); ok(await scr(p) === 'pause', 'settings return to pause'); await p.waitForTimeout(80); await log(p); await p.keyboard.press('Escape'); ok(await scr(p) === 'hud' && (await log(p)).includes('resume'), 'Escape resumes');
}
for (const left of [false, true]) {
  const p = await open('screen=hud&state=items&touch' + (left ? '&left' : ''), { hasTouch: true, isMobile: true }), cdp = await p.context().newCDPSession(p), mid = s => p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, s);
  const U = await mid('.p-up'), D = await mid('.p-down'), I = await mid('.slot'), t = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([q, id]) => ({ x: q.x, y: q.y, id })) }), inp = async () => { await p.waitForTimeout(60); return (await log(p)).filter(l => l.startsWith('input')).join(' '); };
  ok(left ? U.x < 300 && I.x > 600 : U.x > 600 && I.x < 300, 'button sides, left=' + left); await log(p);
  await t('touchStart', [U, 1]); ok(await inp() === 'input {"up":true}', 'up pressed'); await t('touchStart', [U, 1], [I, 2]); ok(await inp() === 'input {"use":true}', 'item with a second finger');
  await t('touchMove', [D, 1], [I, 2]); const s = await inp(); ok(s === 'input {"up":false} input {"down":true}', 'slide from up to down', s); await t('touchEnd'); const e = await inp(); ok(e.includes('"use":false') && e.includes('"down":false'), 'both released', e);
  await p.keyboard.press('ArrowUp'); ok(await p.evaluate('getComputedStyle(document.querySelector(".pads")).display') === 'none', 'touch buttons hide for a keyboard');
}
{ // updateHud must not touch the DOM when nothing changed
  const p = await open('screen=hud&state=items'); const n = await p.evaluate(async () => { __tick(); let n = 0; const o = new MutationObserver(m => { n += m.length; }); o.observe(document.querySelector('.hud'), { subtree: true, childList: true, attributes: true, characterData: true }); await new Promise(r => setTimeout(r, 2500)); n = 0; for (let i = 0; i < 100; i++) __ui.updateHud(__world, 1 / 60); await new Promise(r => setTimeout(r)); return n; }); ok(n === 0, 'an unchanged world writes nothing', n);
  const c = await p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 2000; i++) { __world.raceTime += 1 / 60; for (const r of __world.racers) r.x += .05; __ui.updateHud(__world, 1 / 60); } return (performance.now() - t) / 2000; }); console.log('     updateHud ' + c.toFixed(3) + ' ms');
}
await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
