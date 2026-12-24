/** Arrow-key navigation between whatever is focusable in the open screen, by position on the page. */
const SEL = 'button:not([disabled]),input:not([disabled])';
export type Dir = 'left' | 'right' | 'up' | 'down';
export const focusables = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(SEL)].filter(e => e.offsetParent !== null && !e.closest('[inert]'));
export function move(root: ParentNode, dir: Dir): HTMLElement | null {
  const all = focusables(root), cur = document.activeElement as HTMLElement | null; if (!all.length) return null;
  if (!cur || !all.includes(cur)) return all.find(e => e.hasAttribute('data-first')) ?? all[0];
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, score = Infinity;
  for (const e of all) {
    if (e === cur) continue; const b = e.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const horiz = dir === 'left' || dir === 'right', main = dir === 'left' ? ax - bx : dir === 'right' ? bx - ax : dir === 'up' ? ay - by : by - ay; if (main < 4) continue;
    // gap across the travel direction: zero when the two overlap on that axis
    const off = horiz ? Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) : Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)), mis = horiz ? Math.abs(ay - by) : Math.abs(ax - bx);
    if (horiz && off > 0) continue;
    const s = main + off * 3 + mis * 0.35; if (s < score) { score = s; best = e; }
  }
  return best;
}
