/** In-race overlay: place, item slot, fish, progress bar, timer, countdown, messages, touch buttons. */
import type { Input, ItemId, Level, Racer, RacerTag, SimEvent, World } from '../core/types';
import { ITEM_IDS } from '../core/types';
import { BUBBLE_TIME, MAX_COINS, ROULETTE_TIME, SHRINK_TIME, STAR_TIME } from '../core/constants';
import { ITEM_INFO, clock, ordinal } from './data';
import { $, $$, calm, el, esc, face, item, ol, play, setOl } from './dom';
import { icon } from './icons';

const N = ITEM_IDS.length;
export interface HudDeps { input(i: Partial<Input>): void; pause(): void; color(slot: RacerTag): string; say(t: string): void }

export class Hud {
  readonly root: HTMLElement;
  private tags: RacerTag[] = []; private me = 0; private start = 0; private span = 1;
  private place: HTMLElement; private slot: HTMLElement; private strip: HTMLElement; private reel: HTMLElement; private fishN: HTMLElement; private fishBox: HTMLElement; private bar: HTMLElement; private fill: HTMLElement;
  private time: Text[] = []; private pins: HTMLElement[] = []; private pinX: number[] = []; private barW = 0; private lastFill = -1;
  private toasts: HTMLElement; private msg: HTMLElement; private band: HTMLElement; private warn: HTMLElement; private warnIcon: HTMLElement[]; private edge: Record<'hit' | 'star' | 'boost', HTMLElement>; private chips: Record<'bubble' | 'star' | 'storm', { el: HTMLElement; bar: HTMLElement; k: number }>;
  private shownPlace = 0; private wantPlace = 0; private placeWait = 0; private shownFish = -1; private shownTime = ''; private slotState = ''; private warnState = ''; private starOn = false; private boostOn = false; private stretch = false; private done = false; private ended = false; private timers: number[] = [];
  private pads: HTMLElement; private held: Input = { up: false, down: false, use: false };

  constructor(private d: HudDeps) {
    const strip = [...ITEM_IDS, ITEM_IDS[0]].map(i => item(i)).join('');
    const chip = (id: ItemId) => `<div class="chip" data-chip="${id}">${item(id)}<div class="chipbar"><i></i></div></div>`;
    this.root = el(`<section class="hud" aria-label="Race display">
      <div class="edge e-star"></div><div class="edge e-boost"></div><div class="edge e-hit"></div>
      <div class="h-tl"><div class="place" data-p="1">${ol('1', 'num')}${ol('st', 'ord')}</div><div class="h-stats"><div class="fishbox"><span class="fi">${icon('fish')}</span>${ol('0', 'fn')}<div class="scales">${'<i></i>'.repeat(MAX_COINS)}</div></div><div class="chips">${chip('bubble')}${chip('star')}${chip('storm')}</div></div></div>
      <div class="h-top"><div class="bar"><div class="rail"><div class="fill"></div></div><span class="goal">${icon('flag')}</span><div class="pins"></div></div><div class="toasts"></div></div>
      <div class="h-tr"><div class="timer" role="timer">${'0:00.00'.split('').map(c => `<span class="${/\d/.test(c) ? 'd' : 'p'}">${c}</span>`).join('')}</div><button type="button" class="pausebtn" data-act="pause" aria-label="Pause">${icon('pause')}</button></div>
      <div class="warn" aria-hidden="true"><div class="warnin"><span class="wi">${item('yarn')}${item('mouse')}</span><span class="wx">${icon('warn')}</span></div></div>
      <div class="band"></div><div class="msg"></div>
      <button type="button" class="slot empty" aria-label="Use item" tabindex="-1"><span class="win"><span class="nopaw">${icon('paw')}</span><span class="reel"><span class="strip">${strip}</span></span></span><kbd>Space</kbd></button>
      <div class="pads" aria-hidden="true"><span class="pad p-up">${icon('up')}</span><span class="pad p-down">${icon('down')}</span></div>
    </section>`);
    const r = this.root;
    this.place = $(r, '.place'); this.slot = $(r, '.slot'); this.strip = $(r, '.strip'); this.reel = $(r, '.reel'); this.fishBox = $(r, '.fishbox'); this.fishN = $(r, '.fn'); this.bar = $(r, '.pins'); this.fill = $(r, '.fill');
    this.time = $$(r, '.timer span').map(s => s.firstChild as Text); this.toasts = $(r, '.toasts'); this.msg = $(r, '.msg'); this.band = $(r, '.band');
    this.warn = $(r, '.warn'); this.warnIcon = $$(r, '.wi .it'); this.pads = $(r, '.pads');
    this.edge = { hit: $(r, '.e-hit'), star: $(r, '.e-star'), boost: $(r, '.e-boost') };
    const c = (id: string) => { const e = $(r, `[data-chip=${id}]`); return { el: e, bar: $(e, 'i'), k: -1 }; };
    this.chips = { bubble: c('bubble'), star: c('star'), storm: c('storm') };
    new ResizeObserver(() => { this.barW = this.bar.clientWidth; this.pinX.fill(-99); this.lastFill = -1; }).observe(this.bar);
    this.wireTouch();
  }

  // ───── touch ─────
  private wireTouch(): void {
    const set = (k: keyof Input, v: boolean, e: HTMLElement) => { if (this.held[k] === v) return; this.held[k] = v; e.classList.toggle('on', v); this.d.input({ [k]: v }); };
    const up = $(this.root, '.p-up'), down = $(this.root, '.p-down'), ptr = new Map<number, 'up' | 'down'>(), use = new Set<number>();
    let cu = { x: 0, y: 0 }, cd = { x: 0, y: 0 };
    const mid = (e: HTMLElement) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
    const which = (e: PointerEvent, was?: 'up' | 'down'): 'up' | 'down' => {
      const du = Math.hypot(e.clientX - cu.x, e.clientY - cu.y), dd = Math.hypot(e.clientX - cd.x, e.clientY - cd.y), edge = was ? 8 : 0;   // a little stickiness so that a resting thumb does not flicker
      return was === 'up' ? (dd + edge < du ? 'down' : 'up') : was === 'down' ? (du + edge < dd ? 'up' : 'down') : du <= dd ? 'up' : 'down';
    };
    const sync = () => { const v = [...ptr.values()]; set('up', v.includes('up'), up); set('down', v.includes('down'), down); };
    const p = this.pads;
    p.addEventListener('pointerdown', e => { e.preventDefault(); cu = mid(up); cd = mid(down); try { p.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } ptr.set(e.pointerId, which(e)); sync(); });
    p.addEventListener('pointermove', e => { const w = ptr.get(e.pointerId); if (!w) return; const n = which(e, w); if (n !== w) { ptr.set(e.pointerId, n); sync(); } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) p.addEventListener(t, e => { if (ptr.delete(e.pointerId)) sync(); });
    const s = this.slot;
    s.addEventListener('pointerdown', e => { e.preventDefault(); try { s.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } use.add(e.pointerId); set('use', true, s); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) s.addEventListener(t, e => { if (use.delete(e.pointerId) && !use.size) set('use', false, s); });
    this.release = () => { ptr.clear(); use.clear(); sync(); set('use', false, s); };
    // iOS would otherwise zoom on a double tap or show the magnifier on a long press
    this.root.addEventListener('touchstart', e => { if ((e.target as Element).closest('.pads,.slot')) e.preventDefault(); }, { passive: false });
  }
  /** Lets go of every touch button. */
  release: () => void = () => {};

  // ───── race set-up ─────
  begin(tags: RacerTag[], level: Level, title: string, sub: string): void {
    this.tags = tags; this.me = Math.max(0, tags.findIndex(t => t.isPlayer)); this.start = level.startX; this.span = Math.max(1, level.finishX - level.startX);
    this.timers.forEach(clearTimeout); this.timers = []; this.release();
    this.shownPlace = this.wantPlace = 0; this.shownFish = -1; this.shownTime = ''; this.slotState = ''; this.warnState = ''; this.stretch = this.done = this.ended = this.starOn = this.boostOn = false; this.lastFill = -1;
    this.toasts.replaceChildren(); this.msg.replaceChildren(); this.band.replaceChildren(); this.warn.className = 'warn'; this.edge.star.classList.remove('on'); this.edge.boost.classList.remove('on'); this.root.classList.remove('done', 'off'); this.toastT.forEach(clearTimeout); this.toastT.clear();
    for (const c of Object.values(this.chips)) { c.k = -1; c.el.classList.remove('on'); }
    this.bar.innerHTML = tags.map(t => `<div class="pin${t.isPlayer ? ' me' : ''}" style="--c:${this.d.color(t)}"><div class="pinface">${face(t.look.cat)}</div></div>`).join('');
    this.pins = $$(this.bar, '.pin'); this.pinX = tags.map(() => -99); this.barW = this.bar.clientWidth;
    const b = el(`<div class="intro"><span class="ribbon"><span>${esc(sub)}</span></span>${ol(title, 'introt')}</div>`);
    this.band.append(b); play(b, [{ transform: 'translateX(-110%) skewX(12deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 620, 'cubic-bezier(.2,1.3,.4,1)');
    this.later(9000, () => this.dropIntro());
  }
  private later(ms: number, f: () => void): void { this.timers.push(window.setTimeout(f, ms)); }
  private dropIntro(): void { const b = this.band.querySelector('.intro'); if (b) this.leave(b, [{ transform: 'none', opacity: 1 }, { transform: 'translateX(60%) skewX(-12deg)', opacity: 0 }], 260); }
  private leave(e: Element, k: Keyframe[], ms: number): void { if (e.classList.contains('bye')) return; e.classList.add('bye'); play(e, k, ms, 'cubic-bezier(.5,0,.9,.4)', 'forwards').finished.then(() => e.remove(), () => e.remove()); }

  /** Everything off at once, for the results screen. Late events are ignored until the next begin(). */
  end(): void {
    this.ended = this.done = true; this.release(); this.timers.forEach(clearTimeout); this.timers = []; this.toastT.forEach(clearTimeout); this.toastT.clear();
    this.toasts.replaceChildren(); this.msg.replaceChildren(); this.band.replaceChildren(); this.warnState = ''; this.warn.className = 'warn'; this.starOn = this.boostOn = false; this.edge.star.classList.remove('on'); this.edge.boost.classList.remove('on'); this.root.classList.add('off');
  }

  // ───── every frame ─────
  update(w: World, dt: number): void {
    if (this.ended) return;
    const p = w.racers[this.me]; if (!p) return;
    // place: hold for a moment so that a neck-and-neck race does not flicker
    if (p.place !== this.wantPlace) { this.wantPlace = p.place; this.placeWait = this.shownPlace ? 0.12 : 0; }
    if (this.shownPlace !== this.wantPlace && (this.placeWait -= dt) <= 0) this.setPlace(this.wantPlace);
    if (p.coins !== this.shownFish) this.setFish(p.coins);
    const t = clock(p.finishTime ?? w.raceTime);
    if (t !== this.shownTime) { for (let i = 0; i < 7; i++) if (t[i] !== this.shownTime[i]) this.time[i].data = t[i]; this.shownTime = t; }
    this.updateSlot(p); this.updateBar(w); this.updateWarn(w, p);
    this.chip('bubble', p.bubble / BUBBLE_TIME); this.chip('star', p.star / STAR_TIME); this.chip('storm', p.shrink / SHRINK_TIME);
    const star = p.star > 0 && !this.done, boost = p.boost > 0 && !star && !this.done;
    if (star !== this.starOn) this.edge.star.classList.toggle('on', this.starOn = star);
    if (boost !== this.boostOn) this.edge.boost.classList.toggle('on', this.boostOn = boost);
    if (!this.stretch && !this.done && w.phase === 'racing' && (p.x - this.start) / this.span > 0.85) { this.stretch = true; this.finalStretch(); }
  }
  private setPlace(n: number): void {
    const was = this.shownPlace; this.shownPlace = n; this.place.dataset.p = String(n);
    setOl(this.place.children[0], n); setOl(this.place.children[1], ordinal(n)); this.place.setAttribute('aria-label', n + ordinal(n) + ' place');
    if (!was) return;
    if (n < was) play(this.place, [{ transform: 'scale(1.75) rotate(-9deg)' }, { transform: 'scale(.92) rotate(3deg)', offset: .55 }, { transform: 'none' }], 480);
    else play(this.place, [{ transform: 'translateX(-.5em) scale(.72)' }, { transform: 'translateX(.35em) scale(1.06)', offset: .4 }, { transform: 'translateX(-.15em)', offset: .7 }, { transform: 'none' }], 420, 'ease-out');
  }
  private setFish(n: number): void {
    const was = this.shownFish; this.shownFish = n; setOl(this.fishN, n); this.fishBox.classList.toggle('full', n >= MAX_COINS);
    const d = this.fishBox.querySelectorAll('.scales i'); for (let i = 0; i < d.length; i++) d[i].classList.toggle('on', i < n);
    if (was < 0) return;
    if (n > was) play(this.fishBox.firstElementChild!, [{ transform: 'translateY(-.45em) scale(1.35) rotate(-14deg)' }, { transform: 'none' }], 320);
    else play(this.fishBox, [{ transform: 'translateX(-.4em)' }, { transform: 'translateX(.4em)' }, { transform: 'translateX(-.2em)' }, { transform: 'none' }], 300, 'linear');
  }
  private updateSlot(p: Racer): void {
    const spin = p.roulette > 0 && p.item !== null, s = spin ? 'spin' : p.item ?? 'empty';
    if (spin && !calm.matches) {
      // the reel slows down and stops exactly on the item that the sim has already picked
      const k = Math.min(1, p.roulette / ROULETTE_TIME), pos = (((ITEM_IDS.indexOf(p.item!) - 17 * Math.pow(k, 1.8)) % N) + N) % N;
      this.strip.style.transform = `translate3d(0,${(-pos / (N + 1) * 100).toFixed(2)}%,0)`;
    }
    if (s === this.slotState) return;
    const was = this.slotState; this.slotState = s; this.slot.classList.toggle('empty', s === 'empty'); this.slot.classList.toggle('spin', s === 'spin'); this.slot.classList.toggle('ready', s !== 'empty' && s !== 'spin');
    if (s === 'spin') play(this.slot, [{ transform: 'scale(.86)' }, { transform: 'none' }], 300);
    else if (s !== 'empty') {
      this.strip.style.transform = `translate3d(0,${(-ITEM_IDS.indexOf(p.item!) / (N + 1) * 100).toFixed(2)}%,0)`;
      this.slot.setAttribute('aria-label', 'Use ' + ITEM_INFO[p.item!].name);
      if (was) { play(this.reel, [{ transform: 'translateY(-14%) scale(1.28,.8)' }, { transform: 'translateY(6%) scale(.9,1.14)', offset: .45 }, { transform: 'none' }], 460); play(this.slot, [{ transform: 'scale(1.18)' }, { transform: 'none' }], 420); }
    } else if (was) { this.slot.setAttribute('aria-label', 'No item'); play(this.slot, [{ transform: 'scale(1.14) rotate(6deg)' }, { transform: 'none' }], 300); }
  }
  private updateBar(w: World): void {
    const W = this.barW; if (!W) return;
    for (let i = 0; i < this.pins.length; i++) {
      const r = w.racers[i]; if (!r) continue; const k = Math.min(1, Math.max(0, (r.x - this.start) / this.span)), x = Math.round(k * W * 2) / 2;
      if (x === this.pinX[i]) continue; this.pinX[i] = x; this.pins[i].style.transform = `translate3d(${x}px,0,0)`;
      if (i === this.me) { const f = Math.round(k * 500) / 500; if (f !== this.lastFill) { this.lastFill = f; this.fill.style.transform = `scaleX(${f})`; } }
    }
  }
  private updateWarn(w: World, p: Racer): void {
    let best = 26, kind = '';
    if (!this.done) for (let i = 0; i < w.projectiles.length; i++) { const q = w.projectiles[i], d = p.x - q.x; if (q.owner !== p.slot && d > 0.5 && d < best && (q.kind === 'yarn' || q.target === p.slot)) { best = d; kind = q.kind; } }
    const s = kind ? kind + (best < 11 ? ' near' : '') : ''; if (s === this.warnState) return;
    const fresh = !this.warnState && s; this.warnState = s; this.warn.className = 'warn ' + (s && 'on ') + s;
    if (kind) { this.warnIcon[0].style.display = kind === 'yarn' ? '' : 'none'; this.warnIcon[1].style.display = kind === 'mouse' ? '' : 'none'; }
    if (fresh) play(this.warn, [{ transform: 'translateX(-120%)' }, { transform: 'none' }], 320);
  }
  private chip(id: 'bubble' | 'star' | 'storm', v: number): void {
    const c = this.chips[id], k = v <= 0 || this.done ? 0 : Math.max(0.02, Math.round(Math.min(1, v) * 60) / 60); if (k === c.k) return;
    if (!k !== !(c.k > 0)) { c.el.classList.toggle('on', k > 0); if (k > 0) play(c.el, [{ transform: 'scale(0)' }, { transform: 'none' }], 320); }
    c.k = k; c.bar.style.transform = `scaleX(${k})`;
  }

  // ───── events ─────
  private name(s: number): string { return this.tags[s]?.name ?? 'A cat'; }
  handle(e: SimEvent): void {
    if (this.ended) return; const me = this.me;
    switch (e.t) {
      case 'count': this.dropIntro(); this.count(e.n); break;
      case 'hit': {
        const it = e.cause === 'star' ? 'star' : e.cause;
        if (e.slot === me) {
          this.flash('hit');
          if (e.by === me) this.toast('That was your own ' + ITEM_INFO[it].name + '!', it, 'bad', me);
          else if (e.by === null) this.toast('Bonk!', it, 'bad', me);
          else this.toast(e.cause === 'star' ? `${this.name(e.by)} bowled you over!` : e.cause === 'cucumber' ? `You met ${this.name(e.by)}'s Cucumber!` : `${this.name(e.by)} hit you with a ${ITEM_INFO[it].name}!`, it, 'bad', e.by);
        } else if (e.by === me) this.toast(e.cause === 'star' ? `You bowled over ${this.name(e.slot)}!` : e.cause === 'cucumber' ? `${this.name(e.slot)} met your Cucumber!` : `You hit ${this.name(e.slot)} with a ${ITEM_INFO[it].name}!`, it, 'good', e.slot);
        break;
      }
      case 'storm': if (e.slots.includes(me)) { this.flash('hit'); this.toast(`${this.name(e.by)}'s Storm Cloud got you!`, 'storm', 'bad', e.by); } else if (e.by === me && e.slots.length) this.toast(e.slots.length === 1 ? `You zapped ${this.name(e.slots[0])}!` : `You zapped ${e.slots.length} cats!`, 'storm', 'good', e.slots[0]); break;
      case 'swap': if (e.a === me) this.toast(`You swapped with ${this.name(e.b)}!`, 'box', 'good', e.b); else if (e.b === me) { this.flash('hit'); this.toast(`${this.name(e.a)} swapped with you!`, 'box', 'bad', e.a); } break;
      case 'block': if (e.slot === me) this.toast('Your Bubble saved you!', 'bubble', 'good', me); break;
      case 'die': if (e.slot === me) this.flash('hit'); break;
      case 'finish': if (e.slot === me) this.finish(e.place); else if (!this.done) this.toast(`${this.name(e.slot)} finished ${e.place}${ordinal(e.place)}!`, null, 'info', e.slot); break;
    }
  }
  private flash(k: 'hit'): void { play(this.edge[k], [{ opacity: .95 }, { opacity: 0 }], 620, 'ease-out'); }
  private count(n: 0 | 1 | 2 | 3): void {
    this.msg.replaceChildren(); const e = el(`<div class="count c${n}">${ol(n ? n : 'GO!', '')}</div>`); this.msg.append(e);
    if (n) play(e, [{ transform: 'scale(2.6) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.88) rotate(3deg)', opacity: 1, offset: .28 }, { transform: 'scale(1)', opacity: 1, offset: .42 }, { transform: 'scale(1)', opacity: 1, offset: .78 }, { transform: 'scale(.5)', opacity: 0 }], 960, 'ease-out', 'forwards');
    else play(e, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.15) rotate(-3deg)', opacity: 1, offset: .2 }, { transform: 'scale(1)', opacity: 1, offset: .5 }, { transform: 'scale(1.5)', opacity: 0 }], 500, 'ease-out', 'forwards').finished.then(() => e.remove(), () => {});
  }
  private toastT = new Map<HTMLElement, number>();
  /** At most two short messages (one on low screens). A repeat only stays longer; a new one pushes the oldest out at once. */
  private toast(text: string, it: ItemId | null, tone: 'good' | 'bad' | 'info', who: number): void {
    const live = ([...this.toasts.children] as HTMLElement[]).filter(c => !c.classList.contains('bye')), same = live.find(c => c.dataset.m === text), keep = (t: HTMLElement) => { clearTimeout(this.toastT.get(t)); this.toastT.set(t, window.setTimeout(() => this.drop(t), 1400)); };
    if (same) { keep(same); play(same, [{ transform: 'scale(1.1)' }, { transform: 'none' }], 260); return; }
    const max = innerHeight < 480 ? 1 : 2; for (const c of [...this.toasts.children].slice(max - 1) as HTMLElement[]) { clearTimeout(this.toastT.get(c)); this.toastT.delete(c); c.remove(); }
    const tag = this.tags[who], t = el(`<div class="toast ${tone}">${tag ? `<span class="tface" style="--c:${this.d.color(tag)}">${face(tag.look.cat)}</span>` : ''}<span class="tt">${esc(text)}</span>${it ? item(it) : ''}</div>`);
    t.dataset.m = text; this.toasts.prepend(t); play(t, [{ transform: 'translateY(-60%) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 280); keep(t); this.d.say(text);
  }
  private drop(t: HTMLElement): void { this.toastT.delete(t); if (t.isConnected) this.leave(t, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.7)', opacity: 0 }], 200); }
  private finalStretch(): void {
    const b = el(`<div class="stretch"><span class="stripes"></span>${ol('Final stretch!')}<span class="stripes"></span></div>`); this.band.append(b);
    play(b, [{ transform: 'translateX(-100%) skewX(-12deg)', opacity: 1 }, { transform: 'translateX(0) skewX(-12deg)', opacity: 1, offset: .2 }, { transform: 'translateX(1%) skewX(-12deg)', opacity: 1, offset: .8 }, { transform: 'translateX(100%) skewX(-12deg)', opacity: 1 }], 2000, 'cubic-bezier(.3,.9,.6,.4)', 'forwards').finished.then(() => b.remove(), () => {});
  }
  private finish(place: number): void {
    this.done = true; this.release(); this.setPlace(this.wantPlace = place); this.root.classList.add('done'); this.msg.replaceChildren(); this.band.replaceChildren();
    const f = el(`<div class="fin"><div class="finband"><span class="stripes"></span>${ol('Finish!')}<span class="stripes"></span></div><div class="finplace" data-p="${place}">${ol(place, 'num')}${ol(ordinal(place), 'ord')}</div></div>`); this.msg.append(f);
    play(f.children[0], [{ transform: 'translateX(-110%) skewX(-12deg)' }, { transform: 'translateX(0) skewX(-12deg)' }], 420, 'cubic-bezier(.2,1.25,.4,1)', 'backwards');
    play(f.children[1], [{ transform: 'scale(3.4) rotate(-20deg)', opacity: 0 }, { transform: 'scale(.86) rotate(4deg)', opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }], 640, 'ease-out', 'backwards', 520);
    if (place <= 3 && !calm.matches) this.msg.prepend(confetti(place === 1 ? 54 : 26));
    this.d.say(`Finished ${place}${ordinal(place)}`);
  }
}
const PAPER = ['#ffc629', '#ff6b57', '#1fc4b8', '#fff6e4', '#ff9fb4', '#8a6fe0'];
export function confetti(n: number): HTMLElement {
  const box = el('<div class="confetti"></div>');
  for (let i = 0; i < n; i++) { const c = document.createElement('i'), r = Math.random; c.style.cssText = `left:${(r() * 100).toFixed(1)}%;background:${PAPER[i % 6]};--d:${(r() * 1.4).toFixed(2)}s;--t:${(2 + r() * 1.8).toFixed(2)}s;--x:${((r() - .5) * 14).toFixed(1)}em;--r:${(360 + r() * 900).toFixed(0)}deg;width:${(.6 + r() * .7).toFixed(2)}em;border-radius:${i % 3 ? '.15em' : '50%'}`; box.append(c); }
  return box;
}
