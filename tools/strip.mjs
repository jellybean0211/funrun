// Contact sheet of consecutive moments at true 60 fps stepping: node tools/strip.mjs level start_s out.jpg [every_frames=6] [count=12] [seed]
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs';
const pw = createRequire(import.meta.url)('playwright'); const [lv, at, out, every = 6, n = 12, seed = 5] = process.argv.slice(2); mkdirSync('.shots/strip', { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => console.log(e.message));
await p.goto(`http://127.0.0.1:5173/index.html?manual=1&level=${lv}&auto=0.9&seed=${seed}&q=low`); await p.waitForFunction('window.__ready===true', null, { timeout: 200000 });
await p.evaluate(s => { __game.advance(2.8, 10); __game.ff(s); const r = __game.race, d = r.post.render.bind(r.post); window.__d = d; for (let i = 0; i < 90; i++) { r.post.render = () => {}; __game.advance(1 / 60); } r.post.calm(); r.post.render = d; }, +at);
const fs = [], cam = [];
for (let i = 0; i < +n; i++) { cam.push(await p.evaluate(k => { const r = __game.race; r.post.render = () => {}; for (let i = 0; i < k - 1; i++) __game.advance(1 / 60); r.post.render = dt => window.__d(dt * k); __game.advance(1 / 60); return [r.player.mode, r.player.x, r.player.y, r.rig.cam.position.x - r.player.x, r.rig.cam.position.y - r.player.y].map(v => typeof v === 'number' ? +v.toFixed(2) : v).join(' '); }, +every)); const f = `.shots/strip/${lv}${i}.png`; await p.screenshot({ path: f }); fs.push(f); }
await b.close(); console.log(cam.join('\n'));
execFileSync('python3', ['-c', `import sys\nfrom PIL import Image\nf=sys.argv[2:];o=Image.new('RGB',(1920,360*((len(f)+2)//3)))\nfor i,k in enumerate(f):o.paste(Image.open(k).convert('RGB'),((i%3)*640,(i//3)*360))\no.save(sys.argv[1],quality=85)`, out, ...fs]);
