// Offline renders of the game's audio through headless Chromium (dev server must run on :5173).
// node tools/audio.mjs songs [ids…] | hot <song> | stems <song> | sfx [names…] | raw <keys…> | race <level> <from> <sec> | demo | ending <place> | cost
// WAVs go to .shots/audio/; look at them with: python3 tools/audio_analyze.py …
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const OUT = '.shots/audio/'; mkdirSync(OUT, { recursive: true });
const wav = (name, b64) => {
  const pcm = Buffer.from(b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24); h.writeUInt32LE(44100 * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); writeFileSync(OUT + name + '.wav', Buffer.concat([h, pcm]));
};
const [cmd, ...a] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage();
p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 400)); }); p.on('pageerror', e => console.log('[pageerror]', e.message, (e.stack || '').slice(0, 400)));
p.setDefaultTimeout(600000);
const ev = (f, x) => p.evaluate(f, x);
try {
  await p.goto('http://127.0.0.1:5173/sandbox/audio.html'); await p.waitForFunction('window.__ready === true', null, { timeout: 30000 });
  if (cmd === 'songs') for (const id of a.length ? a : ['menu', 'meadow', 'harbor', 'neon', 'results', 'star', 'win1', 'win2', 'lose']) { const r = await ev(i => window.audio.song(i), id); wav('song-' + id, r.pcm); console.log(id, JSON.stringify(r.info)); }
  if (cmd === 'hot') for (const id of a) { const r = await ev(i => window.audio.song(i, { heat: 1, sec: 30, bar: 4 }), id); wav('hot-' + id, r.pcm); console.log(id, JSON.stringify(r.info)); }
  if (cmd === 'stems') for (const id of a) { const n = await ev(i => window.audio.stems(i), id); for (let i = 0; i < n.length; i++) wav(`stem-${id}-${n[i]}`, await ev(i => window.audio.stem(i), i)); }
  if (cmd === 'sfx') { const all = await ev(() => [...window.audio.sfxNames, ...window.audio.loopNames.map(n => [n, 1])]); for (const [n, v] of all) if (!a.length || a.includes(n)) for (let i = 0; i < v; i++) wav(`sfx-${n}-${i}`, await ev(([n, i]) => window.audio.sfx(n, i), [n, i])); }
  if (cmd === 'raw') for (const n of a) wav('raw-' + n.replace(/[:@]/g, '_'), await ev(n => window.audio.sfx(n, 0, true), n)); // e.g. d:k i:ep@60
  if (cmd === 'race') { const r = await ev(x => window.audio.race(x[0], x[1], x[2], { sfxOnly: x[3] === 1 }), [Number(a[0]), Number(a[1]), Number(a[2]), a[3] === 'sfx' ? 1 : 0]); wav(`race-${a[0]}-${a[1]}${a[3] ?? ''}`, r.pcm); console.log(JSON.stringify(r.info)); }
  if (cmd === 'demo') wav('demo', await ev(() => window.audio.demo()));
  if (cmd === 'ending') for (const n of a) wav('ending-' + n, await ev(n => window.audio.ending(n), Number(n)));
  if (cmd === 'cost') console.log(JSON.stringify(await ev(() => window.audio.cost()), null, 1));
  if (cmd === 'eval') console.log(JSON.stringify(await ev(a[0])));
} finally { await b.close(); }
