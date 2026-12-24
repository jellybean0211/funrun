/** All menus and the race overlay, as DOM over the 3D canvas. See UiView in core/types.ts; `Ui` below adds two optional suppliers. */
import type { CatId, CatLook, HatId, ItemId, Level, Profile, RaceResult, RacerTag, ScreenId, Settings, SimEvent, UiHandlers, UiView, World } from '../core/types';
import { ITEM_IDS } from '../core/types';
import '@fontsource/lilita-one';
import '@fontsource-variable/fredoka';
import './style.css';
import { logoSvg, themeArt } from './art';
import { CATS as cats, HATS as hats, ITEM_INFO, TIPS, TRACKS as tracks, catColor, clock, ordinal } from './data';
import { $, $$, btn, calm, el, esc, face, item, ol, play, setOl, supplyFaces, supplyItems } from './dom';
import { Hud, confetti } from './hud';
import { earsSvg, hatIcon, icon } from './icons';
import { type Dir, move } from './nav';

export interface Ui extends UiView {
  /** Rendered portraits as image URLs; the drawn faces are used until then. */
  setPortraits(p: Partial<Record<CatId, string>>): void;
  /** Rendered item pictures as image URLs; the drawn icons are used until then. */
  setItemIcons(p: Partial<Record<ItemId, string>>): void;
}
type Menu = Exclude<ScreenId, 'none' | 'hud'>;
const EARS = earsSvg('#fff6e4');
const paws = (n: number) => `<span class="paws" role="img" aria-label="Difficulty ${n} of 3">${[1, 2, 3].map(i => `<span class="${i <= n ? 'on' : ''}">${icon('paw')}</span>`).join('')}</span>`;
const wallet = () => `<div class="wallet" aria-label="Your fish"><span class="fi">${icon('fish')}</span><b class="fishn">0</b></div>`;
const head = (t: string, back = true) => `<header class="top">${back ? btn('back', '', { icon: 'back', cls: 'round', aria: 'Back' }) : ''}<h1 class="ttl">${ol(t)}</h1></header>`;
const backdrop = (c: string) => `<div class="bd ${c}" aria-hidden="true"><div class="bdp"></div></div>`;

export function createUi(host: HTMLElement, H: UiHandlers): Ui {
  let profile: Profile = { look: { cat: 'mochi', hat: 'none' }, fish: 0, hats: ['none'], best: {}, cups: 0, settings: { music: .7, sfx: .9, quality: 'auto', shake: true, left: false } };
  let screen: ScreenId = 'none', shownAt = 0, settingsFrom: ScreenId = 'home', howtoFrom: ScreenId = 'home', mode: 'race' | 'cup' = 'race', trackId = tracks[0].id, tab: 'cats' | 'hats' = 'cats', look: CatLook = { ...profile.look }, shownFish = -1;
  let resultTimers: number[] = [], finalCup = false, raced = '', lastFocus: Partial<Record<ScreenId, string>> = {};

  const root = el(`<div class="zui">
    <section class="scr s-title" data-s="title"><button type="button" class="anykey" data-act="start" data-first aria-label="Start"><span class="titlelogo">${logoSvg()}</span><span class="tap"><span class="tapin"><span class="k">Press any key</span><span class="t">Tap to start</span></span></span></button></section>
    <section class="scr s-home" data-s="home" aria-label="Main menu">
      <div class="homelogo" data-in>${logoSvg()}</div>
      <nav class="menu">
        <div data-in>${btn('race', ol('Quick Race'), { icon: 'flag', cls: 'huge yel', first: true })}</div>
        <div data-in>${btn('cup', ol('Grand Prix'), { icon: 'trophy', cls: 'huge cor' })}</div>
        <div class="trio" data-in>${btn('cats', 'Cats', { icon: 'cat', cls: 'tile tur' })}${btn('howto', 'How to play', { icon: 'help', cls: 'tile cre' })}${btn('settings', 'Settings', { icon: 'gear', cls: 'tile cre' })}</div>
      </nav>
      <div class="tr" data-in>${wallet()}</div>
      <button type="button" class="nameplate" data-act="cats" data-in aria-label="Change cat"><span class="npn"></span><span class="npb"></span></button>
    </section>
    <section class="scr s-cats" data-s="cats" aria-label="Cats and hats">
      <header class="top"><span data-in>${btn('back', '', { icon: 'back', cls: 'round', aria: 'Back' })}</span><div class="tabs" role="tablist" data-in><button type="button" role="tab" data-act="tab-cats">Cats</button><button type="button" role="tab" data-act="tab-hats">Hats</button></div></header>
      <div class="panel" data-in>${EARS}<div class="grid catgrid"></div><div class="grid hatgrid"></div><div class="detail"><div class="dtext"><h2></h2><p></p></div><div class="dact"></div></div></div>
      <div class="tr" data-in>${wallet()}</div>
    </section>
    <section class="scr s-tracks" data-s="tracks" aria-label="Tracks">
      ${backdrop('b-meadow')}${backdrop('b-harbor')}${backdrop('b-neon')}<div class="wrap">${head('Pick a track')}<div class="cards"></div><footer class="foot" data-in><p class="cupnote">${icon('trophy')}<span>Three races in a row. The most points wins the cup.</span></p>${btn('go', ol('Start!'), { icon: 'flag', cls: 'huge yel go', first: true })}</footer></div>
    </section>
    <section class="scr s-howto" data-s="howto" aria-label="How to play">${backdrop('b-yel')}<div class="wrap">${head('How to play')}
      <div class="how"><div class="ctl" data-in>
        <div><span class="kb tur">${icon('up')}</span><div><h3>Jump<span class="caps"><kbd>↑</kbd><kbd>W</kbd></span></h3><p>Hold it to jump higher. Press again on a wall to climb.</p></div></div>
        <div><span class="kb cor">${icon('down')}</span><div><h3>Slide<span class="caps"><kbd>↓</kbd><kbd>S</kbd></span></h3><p>Duck under things. In the air it makes you dive.</p></div></div>
        <div><span class="kb yel">${icon('paw')}</span><div><h3>Use item<span class="caps"><kbd>Space</kbd></span></h3><p>Run through a paw box to get one. Fish add speed.</p></div></div>
      </div><div class="its">${ITEM_IDS.map(i => `<div class="itm" data-in>${item(i)}<div><h3>${ITEM_INFO[i].name}</h3><p>${ITEM_INFO[i].does}</p></div></div>`).join('')}</div></div></div></section>
    <section class="scr s-settings" data-s="settings" aria-label="Settings"><div class="dim"></div><div class="wrap">${head('Settings')}<div class="panel" data-in>${EARS}
      <label class="row"><span class="ri">${icon('music')}</span><span class="rl">Music</span><input type="range" min="0" max="100" step="5" data-set="music" data-first></label>
      <label class="row"><span class="ri">${icon('sound')}</span><span class="rl">Sounds</span><input type="range" min="0" max="100" step="5" data-set="sfx"></label>
      <div class="row"><span class="ri">${icon('sparkle')}</span><span class="rl">Graphics</span><div class="seg" role="radiogroup" aria-label="Graphics">${(['auto', 'low', 'medium', 'high'] as const).map(q => `<button type="button" role="radio" data-act="q-${q}">${{ auto: 'Auto', low: 'Low', medium: 'Mid', high: 'High' }[q]}</button>`).join('')}</div></div>
      <div class="row"><span class="ri">${icon('shake')}</span><span class="rl">Camera shake</span><button type="button" class="sw" role="switch" data-act="shake" aria-label="Camera shake"><i></i></button></div>
      <div class="row"><span class="ri">${icon('swap')}</span><span class="rl">Swap touch sides</span><button type="button" class="sw" role="switch" data-act="left" aria-label="Swap touch sides"><i></i></button></div>
    </div></div></section>
    <section class="scr s-pause" data-s="pause" aria-label="Paused"><div class="dim"></div><div class="panel" data-in>${EARS}<h1 class="ttl">${ol('Paused')}</h1><div class="stack">${btn('resume', ol('Resume'), { icon: 'play', cls: 'big yel', first: true })}${btn('restart', 'Restart', { icon: 'restart', cls: 'tur' })}<div class="duo">${btn('howto', 'Help', { icon: 'help', cls: 'cre' })}${btn('settings', 'Settings', { icon: 'gear', cls: 'cre' })}</div>${btn('quit', 'Quit race', { icon: 'home', cls: 'cor2' })}</div></div></section>
    <section class="scr s-results" data-s="results" aria-label="Results"><div class="rwrap"><div class="rhead" data-in><p class="rsub"></p><h1></h1></div><div class="panel" data-in><div class="rrows"></div><div class="rfoot"><div class="rfish"><span class="fi">${icon('fish')}</span>${ol('+0')}</div><div class="rec">${icon('star5')}<span>New record!</span></div></div></div><div class="ract"></div></div></section>
  </div>`);
  const hud = new Hud({ input: i => H.onInput(i), pause: pauseRace, color: t => t.isPlayer ? '#ffc629' : catColor(t.look.cat), say });
  const loader = el(`<div class="loader on" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100"><div class="bd b-yel"><div class="bdp"></div></div><div class="lin"><div class="lpic"><div class="llogo">${logoSvg()}</div><div class="lcard"></div></div><div class="ltrack"><div class="lthread"><i></i></div><div class="lball"><span><span class="roller">${item('yarn')}</span></span></div><span class="lgoal">${icon('cat')}</span></div><p class="llabel">${ol('')}</p><p class="ltip"></p></div></div>`);
  const live = el('<div class="sr" aria-live="polite"></div>');
  root.prepend(hud.root); root.append(loader, live); host.append(root);
  function say(t: string): void { live.textContent = t; }

  const scr = Object.fromEntries($$(root, '.scr').map(s => [s.dataset.s, s])) as Record<Menu, HTMLElement>;
  $$(root, '.scr').forEach(s => $$(s, '[data-in]').forEach((e, i) => e.style.setProperty('--i', String(i))));
  const snd = H.onUiSound;

  // ───────── screens ─────────
  function show(s: ScreenId): void {
    if (s === screen) return; const was = screen; screen = s; shownAt = performance.now(); resultTimers.forEach(clearTimeout); resultTimers = [];
    if (was !== 'none' && was !== 'hud') {
      const o = scr[was]; o.classList.remove('on'); o.inert = true; o.classList.add('out'); setTimeout(() => o.classList.remove('out'), 190);
      if (was === 'cats' && !owned(look.hat)) { look = { ...look, hat: profile.look.hat }; H.onLook({ ...look }); }   // a hat that was only tried on goes back
    }
    if (was === 'hud') hud.release();
    hud.root.classList.toggle('on', s === 'hud' || s === 'pause' || (s === 'settings' && settingsFrom === 'pause') || (s === 'howto' && howtoFrom === 'pause')); hud.root.inert = s !== 'hud';
    root.dataset.screen = s;
    if (s !== 'none' && s !== 'hud') {
      const n = scr[s]; if (s === 'cats') { look = { ...profile.look }; renderCats(); } if (s === 'home') renderHome(); if (s === 'tracks') renderTracks(); if (s === 'settings') { renderSettings(); n.classList.toggle('over', settingsFrom === 'pause'); }
      n.inert = false; n.classList.remove('out'); n.classList.add('on');
      const act = lastFocus[s], f = (act ? $(n, `[data-act="${act}"]`) : null) ?? $(n, '[data-first]') ?? (s === 'cats' ? $(n, `.${tab.slice(0, 3)}grid [aria-pressed=true]`) : null) ?? $(n, 'button'); f?.focus({ preventScroll: true });
    } else (document.activeElement as HTMLElement | null)?.blur?.();
    H.onScreen(s);
  }
  function go(s: ScreenId, from?: HTMLElement): void { if (from?.dataset.act) lastFocus[screen] = from.dataset.act; snd('swoosh'); show(s); }
  function back(): void {
    snd('back');
    if (screen === 'settings') show(settingsFrom); else if (screen === 'howto') show(howtoFrom); else if (screen === 'pause') resume(); else if (screen === 'cats' || screen === 'tracks') show('home'); else if (screen === 'results') leave();
  }
  function pauseRace(): void { snd('ok'); H.onPause(); if (screen === 'hud') show('pause'); }
  function resume(): void { show('hud'); H.onResume(); }
  function leave(): void { show('none'); H.onQuit(); if (screen === 'none') show('home'); }

  const owned = (h: HatId): boolean => profile.hats.includes(h) || hats.find(x => x.id === h)?.price === 0;
  function setFish(n: number): void {
    if (n === shownFish) return; const up = n > shownFish && shownFish >= 0; shownFish = n;
    $$(root, '.fishn').forEach(e => { e.textContent = n.toLocaleString('en-US'); }); if (up) $$(root, '.wallet').forEach(w => play(w, [{ transform: 'scale(1.2)' }, { transform: 'none' }], 400));
  }
  function renderHome(): void { const c = cats.find(x => x.id === profile.look.cat) ?? cats[0]; $(root, '.npn').textContent = c.name; $(root, '.npb').textContent = c.breed; $(root, '.nameplate').style.setProperty('--c', c.color); }

  function renderCats(): void {
    const s = scr.cats, isC = tab === 'cats'; s.dataset.tab = tab;
    $$(s, '[role=tab]').forEach(t => t.setAttribute('aria-selected', String(t.dataset.act === 'tab-' + tab)));
    const g = $(s, '.catgrid'), h = $(s, '.hatgrid');
    if (g.children.length !== cats.length) g.innerHTML = cats.map(c => `<button type="button" class="tilebtn" data-act="cat:${c.id}" style="--c:${c.color}" aria-label="${esc(c.name)}">${face(c.id)}<span class="tick">${icon('check')}</span></button>`).join('');
    if (h.children.length !== hats.length) h.innerHTML = hats.map(x => `<button type="button" class="tilebtn hat" data-act="hat:${x.id}">${hatIcon(x.id)}<span class="tick">${icon('check')}</span><span class="price">${icon('fish')}<b>${x.price}</b></span></button>`).join('');
    [...g.children].forEach((b, i) => b.setAttribute('aria-pressed', String(cats[i].id === look.cat)));
    [...h.children].forEach((b, i) => { const x = hats[i], o = owned(x.id); b.setAttribute('aria-pressed', String(x.id === look.hat)); b.classList.toggle('locked', !o); b.setAttribute('aria-label', o ? x.name : `${x.name}, ${x.price} fish`); });
    const t = $(s, 'h2'), p = $(s, '.dtext p'), a = $(s, '.dact');
    if (isC) { const c = cats.find(x => x.id === look.cat) ?? cats[0]; t.textContent = c.name; p.innerHTML = `<b>${esc(c.breed)}.</b> ${esc(c.tagline)}`; a.innerHTML = btn('done', 'Done', { icon: 'check', cls: 'yel' }); }
    else {
      const x = hats.find(q => q.id === look.hat) ?? hats[0]; t.textContent = x.name;
      if (owned(x.id)) { p.textContent = x.id === 'none' ? 'Fur looks good on you.' : 'Wearing it now.'; a.innerHTML = btn('done', 'Done', { icon: 'check', cls: 'yel' }); }
      else { const lack = x.price - profile.fish; p.textContent = lack > 0 ? `You need ${lack} more fish. Race to win some.` : 'Trying it on.'; a.innerHTML = btn('buy', `${x.price}`, { icon: 'fish', cls: lack > 0 ? 'cre poor' : 'yel', aria: `Buy ${x.name} for ${x.price} fish` }); }
    }
  }
  function wear(l: CatLook): void { look = l; if (owned(l.hat)) profile = { ...profile, look: { ...l } }; H.onLook({ ...l }); renderCats(); const t = $(scr.cats, '.dtext'); play(t, [{ transform: 'translateX(-.6em)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260); }
  function buy(): void {
    const x = hats.find(q => q.id === look.hat)!, b = $(scr.cats, '.dact .btn');
    if (profile.fish < x.price || !H.onBuyHat(x.id)) { snd('deny'); play(b, [{ transform: 'translateX(-.5em)' }, { transform: 'translateX(.5em)' }, { transform: 'translateX(-.3em)' }, { transform: 'none' }], 320, 'linear'); return; }
    if (!profile.hats.includes(x.id)) { profile = { ...profile, hats: [...profile.hats, x.id], fish: profile.fish - x.price }; setFish(profile.fish); }
    snd('buy'); wear({ ...look }); if (!calm.matches) { const c = confetti(26); scr.cats.append(c); setTimeout(() => c.remove(), 4200); }
    $(scr.cats, '.dact .btn').focus({ preventScroll: true });
  }

  function renderTracks(): void {
    const s = scr.tracks, cup = mode === 'cup'; s.classList.toggle('cup', cup); setOl($(s, '.ttl .ol'), cup ? 'Grand Prix' : 'Pick a track'); setOl($(s, '.go .ol'), cup ? 'Start cup!' : 'Race!');
    if (!tracks.some(t => t.id === trackId)) trackId = tracks[0].id;
    $(s, '.cards').innerHTML = tracks.map((t, i) => {
      const best = profile.best[t.id], inner = `<span class="cart">${themeArt(t.theme)}${cup ? `<span class="cno">${ol(i + 1)}</span>` : `<span class="tick">${icon('check')}</span>`}</span><span class="cinf"><strong>${esc(t.name)}</strong><span class="cblurb">${esc(t.blurb)}</span><span class="cmeta">${paws(t.difficulty)}<span class="cbest">${icon('clock')}<b>${best ? clock(best) : 'No time yet'}</b></span></span></span>`;
      return cup ? `<div class="card" data-in style="--i:${i + 1}">${inner}</div>` : `<button type="button" class="card" data-act="track:${t.id}" data-in style="--i:${i + 1}">${inner}</button>`;
    }).join(''); pickTrack(trackId);
  }
  function pickTrack(id: string): void { trackId = id; const cup = mode === 'cup'; scr.tracks.dataset.theme = cup ? 'harbor' : tracks.find(t => t.id === id)!.theme; $$(scr.tracks, 'button.card').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.act === 'track:' + id))); }

  function renderSettings(): void {
    const v = profile.settings, s = scr.settings;
    $$<HTMLInputElement>(s, 'input').forEach(i => { const x = Math.round(v[i.dataset.set as 'music' | 'sfx'] * 100); i.value = String(x); i.style.setProperty('--v', x + '%'); });
    $$(s, '[role=radio]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.act === 'q-' + v.quality)));
    $(s, '[data-act=shake]').setAttribute('aria-checked', String(v.shake)); $(s, '[data-act=left]').setAttribute('aria-checked', String(v.left));
  }
  function applySettings(p: Partial<Settings>): void { profile = { ...profile, settings: { ...profile.settings, ...p } }; root.classList.toggle('left', profile.settings.left); renderSettings(); H.onSettings({ ...profile.settings }); }
  $$<HTMLInputElement>(scr.settings, 'input').forEach(i => { i.addEventListener('input', () => applySettings({ [i.dataset.set!]: Number(i.value) / 100 })); i.addEventListener('change', () => snd('move')); });

  // ───────── results ─────────
  function results(r: RaceResult[], o: Parameters<UiView['results']>[1]): void {
    hud.end(); if (screen === 'results') show('none');
    const s = scr.results, cup = o.mode === 'cup', rows = r.slice().sort((a, b) => a.place - b.place), me = rows.find(x => x.isPlayer) ?? rows[0], box = $(s, '.rrows'); finalCup = cup && o.final;
    const table = rows.slice().sort((a, b) => (b.total ?? 0) - (a.total ?? 0) || a.place - b.place), myEnd = table.indexOf(me) + 1;
    $(s, '.rhead').dataset.p = String(me.place); s.classList.toggle('cup', cup); box.style.setProperty('--n', String(rows.length));
    $(s, '.rsub').textContent = cup ? `Grand Prix, race ${o.raceNo} of ${o.races}` : raced || 'Quick race';
    const title = (n: number) => `<span class="rplace" data-p="${n}">${ol(n, 'num')}${ol(ordinal(n), 'ord')}</span>${ol('place', 'rword')}`;
    $(s, 'h1').innerHTML = title(me.place);
    box.innerHTML = rows.map((x, i) => `<div class="rr${x.isPlayer ? ' me' : ''}" style="--r:${i};--c:${catColor(x.look.cat)}"><div class="rrin"><span class="medal" data-p="${x.place}">${x.place}</span><span class="rface">${face(x.look.cat)}</span><span class="rname">${esc(x.name)}${x.isPlayer ? '<small>you</small>' : ''}</span><span class="rtime">${x.time === null ? 'Did not finish' : clock(x.time)}</span>${cup ? `<span class="rpts">+${x.points ?? 0}</span><span class="rtot"><b>${(x.total ?? 0) - (x.points ?? 0)}</b><small>pts</small></span>` : `<span class="rgain">+${x.fish}${icon('fish')}</span>`}</div></div>`).join('');
    const rr = $$(box, '.rr'), n = rows.length, t0 = 350, step = calm.matches ? 0 : 170;
    $(s, '.rec').classList.toggle('on', o.newBest); setOl($(s, '.rfish .ol'), '+0');
    $(s, '.ract').innerHTML = cup ? (o.final ? btn('next', ol('Finish'), { icon: 'trophy', cls: 'big yel', first: true }) : btn('next', ol('Next race'), { icon: 'flag', cls: 'big yel', first: true }) + btn('quit', 'Menu', { icon: 'home', cls: 'cre' }))
      : btn('restart', ol('Rematch'), { icon: 'restart', cls: 'big yel', first: true }) + btn('newtrack', 'Tracks', { icon: 'flag', cls: 'tur' }) + btn('quit', 'Menu', { icon: 'home', cls: 'cre' });
    show('results');
    rr.forEach((e, i) => play(e.firstElementChild!, [{ transform: 'translateX(60%) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], 460, 'cubic-bezier(.2,1.35,.4,1)', 'backwards', t0 + (n - 1 - i) * step));
    play($(s, '.ract'), [{ transform: 'translateY(2em)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, 'cubic-bezier(.2,1.35,.4,1)', 'backwards', t0 + n * step);
    const at = (ms: number, f: () => void) => resultTimers.push(window.setTimeout(f, calm.matches ? Math.min(ms, 60) : ms)), t1 = t0 + n * step + 300;
    const roll = (a: number, b: number, ms: number, f: (v: number) => void) => { if (calm.matches) { f(b); return; } const s0 = performance.now(), tick = () => { if (screen !== 'results') return; const k = Math.min(1, (performance.now() - s0) / ms); f(Math.round(a + (b - a) * (1 - (1 - k) ** 2))); if (k < 1) resultTimers.push(window.setTimeout(tick, 33)); }; tick(); };
    at(t1, () => { roll(0, o.fishEarned, 600, v => setOl($(s, '.rfish .ol'), '+' + v)); play($(s, '.rfish .fi'), [{ transform: 'scale(1.5) rotate(-20deg)' }, { transform: 'none' }], 500); });
    if (o.newBest) at(t1, () => { play($(s, '.rec'), [{ transform: 'scale(2.4) rotate(12deg)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 460); });
    if (cup) {
      at(t1, () => rows.forEach((x, i) => { const b = $(rr[i], '.rtot b'), end = x.total ?? 0; roll(end - (x.points ?? 0), end, 800, v => { b.textContent = String(v); }); play($(rr[i], '.rpts'), [{ transform: 'translateX(0) scale(1.3)' }, { transform: 'none' }], 400); }));
      at(t1 + 1150, () => { snd('swoosh'); rows.forEach((x, i) => { const k = table.indexOf(x), m = $(rr[i], '.medal'); rr[i].style.setProperty('--r', String(k)); m.textContent = String(k + 1); m.dataset.p = String(k + 1); }); s.classList.add('sorted'); if (!o.final) $(s, '.rsub').textContent = `Standings after race ${o.raceNo} of ${o.races}`; });
      s.classList.remove('sorted');
      if (o.final) at(t1 + 1500, () => { $(s, '.rhead').dataset.p = String(myEnd); $(s, '.rsub').textContent = myEnd === 1 ? 'You won the Grand Prix' : 'Grand Prix final standings'; $(s, 'h1').innerHTML = myEnd === 1 ? `<span class="rcup">${icon('trophy')}</span>${ol('Champion!', 'rword')}` : title(myEnd); play($(s, 'h1'), [{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 480); if (myEnd === 1) party(); });
    }
    if (me.place === 1 && !finalCup) at(200, party);
    function party(): void { if (calm.matches) return; const c = confetti(48); s.prepend(c); resultTimers.push(window.setTimeout(() => c.remove(), 5000)); }
  }

  // ───────── actions ─────────
  function act(a: string, e: HTMLElement): void {
    const [k, v] = a.split(':');
    switch (k) {
      case 'start': snd('ok'); show('home'); break;
      case 'race': case 'cup': mode = k; go('tracks', e); break;
      case 'cats': go('cats', e); break;
      case 'settings': settingsFrom = screen; go('settings', e); break;
      case 'howto': howtoFrom = screen; go('howto', e); break;
      case 'back': back(); break;
      case 'done': snd('ok'); show('home'); break;
      case 'tab-cats': case 'tab-hats': { const t = k === 'tab-cats' ? 'cats' : 'hats'; if (t === tab) break; tab = t; snd('move'); if (!owned(look.hat)) wear({ ...look, hat: profile.look.hat }); renderCats(); play($(scr.cats, t === 'cats' ? '.catgrid' : '.hatgrid'), [{ transform: `translateX(${t === 'cats' ? -2 : 2}em)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 280); break; }
      case 'cat': snd('ok'); wear({ ...look, cat: v as CatId }); break;
      case 'hat': snd('ok'); wear({ ...look, hat: v as HatId }); break;
      case 'buy': buy(); break;
      case 'track': snd('ok'); pickTrack(v); if (root.classList.contains('kbd')) $(scr.tracks, '.go').focus({ preventScroll: true }); break;
      case 'go': snd('ok'); H.onStart(mode, mode === 'cup' ? tracks[0].id : trackId); break;
      case 'q-auto': case 'q-low': case 'q-medium': case 'q-high': snd('move'); applySettings({ quality: k.slice(2) as Settings['quality'] }); break;
      case 'shake': snd('move'); applySettings({ shake: !profile.settings.shake }); break;
      case 'left': snd('move'); applySettings({ left: !profile.settings.left }); break;
      case 'pause': pauseRace(); break;
      case 'resume': snd('ok'); resume(); break;
      case 'restart': snd('ok'); show('none'); H.onRestart(); break;
      case 'quit': snd('back'); leave(); break;
      case 'newtrack': snd('ok'); show('none'); H.onQuit(); mode = 'race'; show('tracks'); break;
      case 'next': snd('ok'); show('none'); H.onNext(); if (finalCup && screen === 'none') show('home'); break;
    }
  }
  root.addEventListener('click', ev => { const b = (ev.target as Element).closest<HTMLElement>('[data-act]'); if (b && !b.hasAttribute('disabled') && !loader.classList.contains('on')) act(b.dataset.act!, b); });
  root.addEventListener('pointerover', ev => { if (ev.pointerType !== 'mouse') return; const b = (ev.target as Element).closest('[data-act]'); if (b && !(ev.relatedTarget instanceof Node && b.contains(ev.relatedTarget)) && screen !== 'hud' && screen !== 'title') snd('move'); });

  const setTouch = (on: boolean) => { if (root.classList.contains('touch') === on) return; root.classList.toggle('touch', on); if (!on) hud.release(); };
  setTouch(matchMedia('(hover: none) and (pointer: coarse)').matches || (!matchMedia('(any-hover: hover)').matches && navigator.maxTouchPoints > 0));
  addEventListener('pointerdown', e => { root.classList.remove('kbd'); if (e.pointerType === 'touch') setTouch(true); else if (e.pointerType === 'mouse') setTouch(false); }, { capture: true });
  addEventListener('blur', () => hud.release()); document.addEventListener('visibilitychange', () => { if (document.hidden) hud.release(); });
  for (const t of ['contextmenu', 'gesturestart', 'selectstart', 'dragstart']) root.addEventListener(t, e => e.preventDefault());

  const DIRS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' };
  // Capture phase and stopImmediatePropagation: a key that a menu consumed must not also jump, use an item or pause again.
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; setTouch(false);
    if (screen === 'hud' || screen === 'none') return;
    const eat = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (loader.classList.contains('on') || e.timeStamp < shownAt) { eat(); return; }
    if (screen === 'title') { if (!e.repeat && !/^(Shift|F\d)/.test(e.key)) { eat(); root.classList.add('kbd'); act('start', scr.title); } return; }
    if (e.code === 'Tab') { root.classList.add('kbd'); return; }
    const cur = document.activeElement as HTMLElement | null, inside = !!cur && scr[screen].contains(cur), dir = DIRS[e.code];
    if (dir) {
      root.classList.add('kbd');
      if (inside && cur instanceof HTMLInputElement && (dir === 'left' || dir === 'right')) { eat(); cur.value = String(Number(cur.value) + (dir === 'left' ? -5 : 5)); cur.dispatchEvent(new Event('input')); snd('move'); return; }
      eat(); const n = move(scr[screen], dir); if (n && n !== cur) { n.focus({ preventScroll: true }); snd('move'); if (n.dataset.act?.startsWith('track:')) pickTrack(n.dataset.act.slice(6)); } return;
    }
    if (e.code === 'Escape' || e.code === 'Backspace') { eat(); if (!e.repeat) back(); return; }
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') { eat(); if (e.repeat) return; root.classList.add('kbd'); if (screen === 'results' && performance.now() - shownAt < 700) return; if (inside && cur.dataset.act) act(cur.dataset.act, cur); else $(scr[screen], '[data-first]')?.focus({ preventScroll: true }); return; }
    if (e.code === 'KeyP' && screen === 'pause') { eat(); if (!e.repeat) back(); }
  }, { capture: true });
  addEventListener('keyup', e => { if (screen !== 'hud' && screen !== 'none' && (e.code === 'Space' || e.code === 'Enter')) e.preventDefault(); }, { capture: true });   // buttons were already pressed on keydown

  // ───────── loader ─────────
  let loadK = 0, loadLabel = '', hideT = 0;
  function setLoading(k: number, label?: string): void {
    const on = loader.classList.contains('on'); k = Math.min(1, Math.max(0, k));
    if (k < 1 && !on) { clearTimeout(hideT); loader.classList.remove('out'); loader.classList.add('on'); loadK = 0; $(loader, '.ltip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)]; loadLabel = ''; }
    if (label !== undefined && label !== loadLabel) {
      loadLabel = label; setOl($(loader, '.llabel .ol'), label); const t = tracks.find(x => x.name === label); loader.classList.toggle('race', !!t); loader.querySelector('.bd')!.className = 'bd ' + (t ? 'b-' + t.theme : 'b-yel'); $(loader, '.lcard').innerHTML = t ? themeArt(t.theme) : '';
    }
    if (k !== loadK || !on) { loadK = k; loader.setAttribute('aria-valuenow', String(Math.round(k * 100))); loader.style.setProperty('--k', String(k)); }
    if (k >= 1 && loader.classList.contains('on')) { loader.classList.remove('on'); loader.classList.add('out'); hideT = window.setTimeout(() => loader.classList.remove('out'), 520); shownAt = performance.now(); }
  }
  $(loader, '.ltip').textContent = TIPS[0];

  return {
    show, get screen() { return screen; }, setLoading, results,
    setProfile(p) { profile = structuredClone(p); setFish(p.fish); root.classList.toggle('left', p.settings.left); if (screen === 'home') renderHome(); if (screen === 'cats') renderCats(); if (screen === 'settings') renderSettings(); if (screen === 'tracks') renderTracks(); },
    startHud(tags: RacerTag[], level: Level, m, raceNo) { raced = level.name; hud.begin(tags, level, level.name, m === 'cup' ? `Race ${raceNo} of ${tracks.length}` : 'Quick race'); show('hud'); },
    updateHud(w: World, dt: number) { hud.update(w, dt); },
    handle(e: SimEvent) { hud.handle(e); },
    setPortraits(p) { supplyFaces(root, p); }, setItemIcons(p) { supplyItems(root, p); },
  };
}
