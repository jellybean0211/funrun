# Zoomies!

A side-scrolling cat race: 3D models on a 2D track, you against three bots, in the browser. TypeScript, Three.js and Vite. All art, music and sound are made in code.

## Play

```bash
npm install
npm run dev
```

| | Keyboard | Touch |
|---|---|---|
| Jump (hold = higher, again on a wall = wall jump) | Up / W | up button |
| Slide, dive in the air | Down / S | down button |
| Use item | Space / Enter / Right | item button |
| Pause | Esc / P | pause button |

`npm run build` writes a static site to `dist/` that runs from any folder. `npm test` runs the tests.

## Code

| Folder | What |
|---|---|
| `src/sim` | The race itself: deterministic, 60 ticks/s, no rendering. Same seed and inputs = same race, so online play can build on it. `bot.ts` plans with the same physics. |
| `src/levels` | The three tracks, their helpers and a checker |
| `src/cats` | Cat meshes (made by `node tools/cat-mesh.ts`), coats, rig, animation, hats |
| `src/world`, `src/env`, `src/fx`, `src/render` | Track, scenery, effects, post-processing and shared materials |
| `src/ui`, `src/audio` | Menus and HUD; music and sound |
| `src/core`, `src/main.ts` | Contracts (`types.ts`), constants, camera, race and menu scenes, game flow |

`docs/BIBLE.md` holds the art direction and technical rules.

## Tools (dev server must be running)

- `node tools/e2e.mjs desktop|touch|cup` plays through the real UI.
- `node tools/play.mjs "level=neon&auto=0.9&seed=5" .shots/a --at 10,30 --podium` takes screenshots of a bot-driven race.
- `node tools/strip.mjs meadow 27 .shots/s.jpg` makes a contact sheet of motion.
- `node tools/profile.mjs meadow high` measures CPU cost per frame.
- `node tools/level-map.mjs` and `node tools/level-race.mjs` draw the levels and time the bots.

URL options: `?q=low|medium|high`, `?level=meadow|harbor|neon`, `?auto=0.9` (a bot plays for you).
