import type { AudioView, MusicId } from '../core/types';
import { Bank } from './bank';
import { Core, prime } from './core';
import { firstKeys } from './player';

/**
 * Music and sound effects, all computed at run time. Nothing happens before unlock(), which has to come from a user gesture;
 * calls made earlier (music, volumes) are remembered.
 */
export function createAudio(): AudioView & { debug(): unknown } {
  type W = Window & { webkitAudioContext?: typeof AudioContext };
  let ctx: AudioContext | null = null, core: Core | null = null, bank: Bank | null = null, dead = false, want: MusicId | null = null, vm = 1, vs = 1, seen = 0, inRace = false;
  const wake = () => { if (ctx && ctx.state !== 'running' && !document.hidden) void ctx.resume().catch(() => {}); };
  function render(): void {                                          // works through the sound list in small slices
    if (!core) return; const more = document.hidden || core.bank.pump(inRace ? 2.5 : 4.5); setTimeout(render, more ? (document.hidden ? 300 : inRace ? 12 : 5) : 60);
  }
  /** The title screen waits for a tap: use that time to get the first bars ready. */
  function warmUp(id: MusicId): void {
    if (bank || dead || typeof AudioBuffer === 'undefined') return;
    try { bank = new Bank(48000); bank.request(firstKeys(id), 0); prime(bank); } catch { bank = null; return; }
    const go = () => { if (!core && bank) { try { if (document.hidden || bank.pump(3)) setTimeout(go, document.hidden ? 500 : 14); } catch { bank = null; } } }; setTimeout(go, 400);
  }
  return {
    unlock() {
      if (dead) return; if (ctx) { wake(); return; }
      const AC = typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as W).webkitAudioContext; if (!AC) { dead = true; return; }
      try {
        ctx = new AC({ latencyHint: 'interactive' }); core = new Core(ctx, bank ?? undefined);
        const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start();   // iOS wants a sound inside the gesture
        wake(); core.mix.setVolumes(vm, vs); core.music(want); render();
        setInterval(() => { if (core && ctx!.state === 'running') { core.tick(); core.watchdog(performance.now() - seen); } }, 30);
        document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx!.suspend().catch(() => {}); else wake(); });
        addEventListener('pageshow', wake); addEventListener('focus', wake);
      } catch { dead = true; ctx = null; core = null; }
    },
    setVolumes(m, s) { vm = m; vs = s; core?.mix.setVolumes(m, s); },
    music(id) { want = id; if (core) core.music(id); else if (id) warmUp(id); },
    setIntensity(k) { core?.setIntensity(k); },
    setStar(on) { core?.setStar(on); },
    duck(on) { core?.duck(on); },
    handle(e, w, lx) { if (ctx?.state === 'running') core!.handle(e, w, lx); },
    update(w, dt) { inRace = !!w; seen = performance.now(); if (ctx?.state === 'running') core!.update(w, dt); },
    ui(k) { core?.ui(k); },
    /** Voices, memory, render state: for tests and tuning. */
    debug: () => core?.debug ?? null,
  };
}
