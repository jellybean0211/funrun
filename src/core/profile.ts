import type { Profile } from './types';

const KEY = 'zoomies.v1';
const fresh = (): Profile => ({
  look: { cat: 'mochi', hat: 'none' }, fish: 60, hats: ['none'], best: {}, cups: 0,
  settings: { music: 0.7, sfx: 0.9, quality: 'auto', shake: true, left: false },
});
export function loadProfile(): Profile {
  const p = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s && typeof s === 'object') return { ...p, ...s, look: { ...p.look, ...s.look }, settings: { ...p.settings, ...s.settings } };
  } catch { /* storage may be blocked: play without saving */ }
  return p;
}
export function saveProfile(p: Profile): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } }
