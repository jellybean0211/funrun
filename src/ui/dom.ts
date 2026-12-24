/** Small DOM helpers shared by the menus and the HUD. */
import type { CatId, ItemId } from '../core/types';
import { catFace, icon, itemIcon, type UiIcon } from './icons';

export const esc = (s: string | number): string => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export function el<T extends HTMLElement = HTMLElement>(html: string): T { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T; }
export const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, q: string): T => root.querySelector(q) as T;
export const $$ = <T extends HTMLElement = HTMLElement>(root: ParentNode, q: string): T[] => [...root.querySelectorAll(q)] as T[];

/** Display text with a thick outline: a stroked copy behind a gradient-filled one. */
export const ol = (t: string | number, cls = ''): string => `<span class="ol ${cls}"><i aria-hidden="true">${esc(t)}</i><b>${esc(t)}</b></span>`;
export function setOl(e: Element, t: string | number): void { const s = String(t); e.children[0].textContent = s; e.children[1].textContent = s; }

export interface BtnOpts { icon?: UiIcon; cls?: string; aria?: string; first?: boolean; attrs?: string }
export const btn = (act: string, label: string, o: BtnOpts = {}): string =>
  `<button type="button" class="btn ${o.cls ?? ''}" data-act="${act}" ${o.aria ? `aria-label="${esc(o.aria)}"` : ''} ${o.first ? 'data-first' : ''} ${o.attrs ?? ''}>${o.icon ? `<span class="bi">${icon(o.icon)}</span>` : ''}${label ? `<span class="bl">${label}</span>` : ''}</button>`;

// Rendered portraits and item pictures replace the drawn ones when the integrator supplies them.
const faces: Partial<Record<CatId, string>> = {}, items: Partial<Record<ItemId, string>> = {};
const pic = (src: string) => `<img src="${src}" alt="" draggable="false">`;
export const face = (id: CatId): string => `<span class="face" data-cat="${id}">${faces[id] ? pic(faces[id]!) : catFace(id)}</span>`;
export const item = (id: ItemId): string => `<span class="it" data-item="${id}">${items[id] ? pic(items[id]!) : itemIcon(id)}</span>`;
export function supplyFaces(root: ParentNode, p: Partial<Record<CatId, string>>): void { Object.assign(faces, p); $$(root, '[data-cat].face').forEach(e => { const s = faces[e.dataset.cat as CatId]; if (s) e.innerHTML = pic(s); }); }
export function supplyItems(root: ParentNode, p: Partial<Record<ItemId, string>>): void { Object.assign(items, p); $$(root, '[data-item].it').forEach(e => { const s = items[e.dataset.item as ItemId]; if (s) e.innerHTML = pic(s); }); }

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const SPRING = 'cubic-bezier(.34,1.7,.5,1)';
/** One-shot transform/opacity animation; a plain short fade when the player asked for less motion. */
export function play(e: Element, k: Keyframe[], ms: number, easing = SPRING, fill: FillMode = 'none', delay = 0): Animation {
  if (calm.matches) k = [{ opacity: k[0].opacity ?? 1 }, { opacity: k[k.length - 1].opacity ?? 1 }];
  return e.animate(k, { duration: ms, easing, fill, delay });
}
