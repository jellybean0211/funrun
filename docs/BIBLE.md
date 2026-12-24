# Zoomies! — build bible

A side-scrolling 4-cat foot race: Fun Run's rules and controls, kart-racer production values. Real-time 3D models on a 2D track.
Everything is original: no names, characters, art, sounds or melodies from Fun Run, Mario Kart or any other game.

**Controls.** Cats run by themselves. Up = jump (hold = higher; again on a wall = wall jump). Down = slide on the ground, dive in the air. Use item = Space / Enter / Right / item button.
Keyboard Up/W, Down/S. Touch: item button on the left, big up and down buttons on the right.

**Items** (random boxes, roulette, weighted by place):
| id | name | effect |
|---|---|---|
| zoomies | Catnip Zoomies | big speed burst |
| yarn | Yarn Ball | rolls forward along the ground, bowls over the first cat it meets |
| mouse | Wind-up Mouse | homes in on the next cat ahead |
| cucumber | Cucumber | dropped behind; the cat who meets it leaps in fright and tumbles |
| bubble | Bubble | absorbs one hit |
| storm | Storm Cloud | zaps every cat ahead: they shrink and slow down |
| star | Golden Bell | invincible and fast, bowls over cats it touches (last places only) |
| box | Cardboard Box | swaps places with the cat ahead |

Fish (coins) raise top speed slightly, up to 10.

## Art direction
- Reference feel: a modern first-party kart racer or a premium vinyl-toy diorama. Chunky, rounded, bevelled forms; clean silhouettes; saturated, slightly warm palettes; soft big shadows; crisp highlights. Nothing flat-shaded low-poly, no raw boxes, no visible primitives stuck together, no untextured plain planes.
- Every hard edge gets a bevel. Every large surface gets secondary form (seams, trims, planks, tufts) and tertiary detail (subtle procedural texture, colour variation, baked AO in vertex colours).
- Readability first: the play line reads instantly at speed on a phone. Track tops are bright and light; backgrounds step back through haze, lower contrast and lower saturation. Hazards are red/steel with a warm glow, helpful things are yellow/cyan.
- Colour: meadow = noon, turquoise sky, lime grass, cream dirt, red and white accents. harbor = golden hour, peach sky, teal water, timber, striped awnings, coral accents. neon = rainy night city rooftops, indigo and violet base, magenta, cyan and amber signs, wet reflections.
- Cats are the stars: kitten proportions (head ≈ 45 % of the height), huge glossy eyes, tiny muzzle, stubby legs, fat soft tail, visible toe beans. Expressive: squash and stretch, blinking, ears and tail with follow-through.

## Tech rules
- TypeScript strict, Three.js r188 (`three`, `three/addons/...`), WebGL2, no other runtime dependencies and no network requests. All assets are made in code (geometry, canvas textures, WebAudio). Read `src/core/types.ts`, `src/core/constants.ts`, `src/render/kit.ts` and `src/render/stage.ts` first: they are the contract. Do not edit them, `package.json`, `vite.config.ts` or another owner's folder; if you need a change, say so in your final report (or keep a local workaround).
- Use `toy()` / `toyPatch()` from the kit for lit surfaces. Colours are given in sRGB hex.
- Budget for the whole frame at `high`: ≤ 250 draw calls, ≤ 500 k triangles; `low` (phones) about a third. Merge static geometry, use InstancedMesh, cull by x range in chunks. No allocation per frame in update().  No per-frame `new Vector3()`.
- Must also run on phones: no float render targets beyond HalfFloat, no compute, max 1 shadow-casting light, 2048 shadow map at high.
- Deterministic things live in `src/sim` only; the views never change the world.
- All builder functions take < 1 s each on a laptop. createX() is sync unless the contract says otherwise.

## Working together
- Several agents edit this one checkout at the same time. Touch only your own folder(s) plus `sandbox/<yours>.*`. Do not run git commands that change anything; the integrator commits. Do not run a formatter over the repo.
- Dev server: already running on http://127.0.0.1:5173 with HMR off (reload to see changes). Do not start or kill it.
- Look at your work: make `sandbox/<name>.html` + `.ts`, set `window.__ready = true` when the first good frame is up, then `node tools/shot.mjs "sandbox/<name>.html?x=1" .shots/<name>/a.png --size 960x540` and Read the PNG. Use query parameters for variants and frozen times. Rendering is software WebGL on 4 shared cores: slow, so keep pages light, render on demand or a few frames rather than a free-running 60 fps loop, and don't run several browsers at once. FPS here means nothing; count draw calls and triangles with `renderer.info`.
- The bar is what a player sees. Look at every screenshot as an art director would, name the three weakest things, fix them, repeat: at least 4 rounds for visual work. Stop when it would pass in a shipped console game.
- `npx tsc --noEmit` must be clean for your files; run tests with `npx vitest run tests/<yours>.test.ts`.
- Finish with a short report: what exists, exported API, anything that departs from the contract, known gaps.
