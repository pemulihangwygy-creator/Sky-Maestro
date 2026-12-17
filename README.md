# SKY MAESTRO

**A pixel-art aerial combat shooter for the web — pure HTML5, no build step, no external assets.**

Pilot your fighter through endless enemy waves, blast them apart for coins and XP, then pour those coins into **planes, modules, paint jobs and forged upgrades**. Climb from **level 1 to level 100** and take **#1 on the real-time leaderboard**.

Built to be published on [CrazyGames](https://www.crazygames.com/) — also playable on GitHub Pages.

---

## FEATURES

| System | Details |
| --- | --- |
| **Combat** | Drag anywhere (or WASD/arrows / gamepad) to fly — guns fire automatically. 6 enemy types + multi-pattern bosses every 5th wave. Planes **bank into turns** with animated engine flames. |
| **Plane traits** | Every plane has a unique passive trait (shown in hangar & shop): **ACE WING** +12% rate · **SWARM ROUNDS** +1 pierce · **VIPER FANG** +18% damage · **AEGIS HULL** −12% damage taken · **PHASE CLOAK** 15% negate · **AFTERBURNER** +14% speed. |
| **Elite enemies** | From **wave 10**: gold-tinted **ELITES** with 2.2× hull, floating HP bar, double coin/XP/score rewards and gem drops. |
| **Juice / FX** | Hit-stop on big kills, shockwave rings, layered explosions, bullet trails, muzzle flash, damage smoke, **boss WARNING banner**, dusk parallax (sun glow, mountain silhouettes, dual-layer clouds). |
| **Shield** | Shield cores absorb **3 hits** each. Capacity grows with planes, armor modules and upgrades. |
| **Coins** | Every kill drops coins (magnet-collectible). Spend on planes, modules, boosts, upgrades, paint jobs. |
| **Levels** | Full **1 → 100** XP curve with coin rewards per level and a MAX LEVEL cap. |
| **Shop** | Exactly **2 planes** and **4 modules** offered at a time — **refreshes every hour** (live countdown, or instant refresh for coins). |
| **Forge** | Create your perfect attack: upgrade any module to **★5**, **tune** custom bonus stats (damage, fire rate, coins, XP, shield…), scrap for refunds. |
| **Hangar** | Equip 4 module slots (weapon / engine / armor / gadget, unlocked by level), repaint your plane (6 paint jobs), watch live stat bars + **POWER** rating. |
| **Boosts** | Spend coins on **2X EXP** and **2X COINS** (30 min each, stacks to 2 hours). |
| **Rank** | **Real-time leaderboard**: your level, your live rank, top 1…N — rival pilots keep gaining XP while you play. |
| **Weapons** | 8 projectile patterns: single, twin, triple spread, flak, quad, pulse laser, homing missiles, plasma cannon. |
| **Monetization-ready** | **CrazyGames SDK v3**: `loadingStart/Stop`, `gameplayStart/Stop` on run start/resume/pause, callback-style `requestAd` (sim paused + audio muted during ads), platform `muteAudio` override. |
| **Modern web APIs** | Gamepad (stick/dpad, A=start… pause), Screen Wake Lock during runs, Vibration on damage, `prefers-reduced-motion` support. |
| **Audio** | Fully synthesized chiptune music + SFX (WebAudio — zero audio files). |
| **Art** | 100% procedural pixel art (sprite sheet defined in code) + a generated pixel TTF for the UI. |

## CONTROLS

- **Move:** drag anywhere on the screen (mouse/touch) — relative drag, so your finger never covers the ship. Keyboard: `WASD` / `ARROWS`.
- **Fire:** automatic.
- **Nuke:** `SPACE` (nuke pickups drop from enemies, holds up to 3).
- **Pause:** `ESC`, gamepad `START`, or the pause button.
- **Gamepad:** left stick / d-pad to fly, `A` for nuke, `START` to pause.

## RUN LOCALLY

No build step — it is a static site:

```bash
# any static server works
python3 -m http.server 8080
# then open http://localhost:8080
```

## DEVELOPMENT

```bash
npm run check   # syntax-check every JS file
npm test        # headless smoke test: boots the real game in Node,
                # simulates 60s of combat, waves, kills, level-ups,
                # shield hits, death/revive and renders every screen
npm run build:font   # regenerate assets/SkyPixel.ttf from the bitmap font
```

## PROJECT LAYOUT

```
index.html            # single entry point (all screens as containers)
css/style.css         # pixel/retro UI theme
assets/SkyPixel.ttf   # generated UI font (same glyphs as the canvas font)
js/
  config.js           # ALL balance data: planes, modules, upgrades, enemies, curve
  stats.js            # pure stat calculator (plane + upgrades + modules → POWER)
  save.js             # localStorage persistence + helpers
  shop.js             # hourly offer generation (2 planes / 4 modules)
  leaderboard.js      # real-time rank service (simulated rivals + optional backend)
  game.js             # game loop, wave director, collisions, rendering
  entities.js         # player, weapons, enemy AI, power-ups, damage
  ui.js               # every screen: menu, hangar, shop, forge, rank, upgrades, HUD
  sprites.js          # pixel sprite definitions + cached canvas renderer
  font.js             # 5x7 bitmap font for the canvas
  audio.js            # WebAudio chiptune engine
  input.js            # keyboard + pointer-drag input
  sdk.js              # CrazyGames SDK wrapper (defensive, feature-detected)
  main.js             # bootstrap, resize, main loop, autosave
tools/  test/         # checks, smoke test, font builder
```

## REAL-TIME RANK / LEADERBOARD

Out of the box the board runs in **live simulated mode**: 16 rival pilots gain XP every second (with occasional "bursts"), so ranks genuinely shuffle while you play — top 1, your position, best rank, all updating live.

To make it a **true global** leaderboard, point `LEADERBOARD_URL` in `js/config.js` at any CORS-enabled endpoint:

```js
export const LEADERBOARD_URL = 'https://your-worker.example.com/leaderboard';
```

The game will then:
- `POST { name, level, xp, score }` every ~25 s and at the end of each run,
- `GET ?limit=50` every ~8 s and merge the results into the board.

Minimal Cloudflare Worker example:

```js
export default {
  async fetch(req, env) {
    const key = 'board';
    const url = new URL(req.url);
    if (req.method === 'POST') {
      const row = await req.json();
      const board = (await env.LEADER.get(key, 'json')) || [];
      const i = board.findIndex((r) => r.name === row.name);
      if (i >= 0) board[i] = { ...board[i], ...row }; else board.push(row);
      board.sort((a, b) => b.level - a.level || b.xp - a.xp);
      await env.LEADER.put(key, JSON.stringify(board.slice(0, 100)));
      return new Response('ok');
    }
    const board = (await env.LEADER.get(key, 'json')) || [];
    const n = Number(url.searchParams.get('limit') || 50);
    return new Response(JSON.stringify(board.slice(0, n)), {
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' },
    });
  },
};
```

## PUBLISHING TO CRAZYGAMES

1. Push this repository to GitHub (done — branch `arena/0602b269-sky-maestro`).
2. Grab the build: download the **`SkyMaestro-v1.1.0.zip`** from this repo's *Releases* (or zip the repo yourself — no build step needed).
3. Open the [CrazyGames developer portal](https://developer.crazygames.com/) → **New game** → upload the zip (or point it at the GitHub Pages URL).
4. The **SDK v3** integration is already wired:
   - `await SDK.init()` + `loadingStart/LoadingStop` around boot,
   - `gameplayStart()` on run start / resume / revive, `gameplayStop()` on pause / menus / game-over,
   - rewarded ad via `ad.requestAd('rewarded', { adStarted, adFinished, adError })` —
     simulation pauses and WebAudio mutes while the ad plays,
   - platform mute (`SDK.game.settings.muteAudio`) overrides the in-game toggle,
   - audio unlocks on first user gesture (their audio policy),
   - keyboard + touch + gamepad controls, responsive letterboxed canvas, mobile-safe layout,
   - no custom fullscreen button (banned by CrazyGames QA rules).
5. Test in their QA environment, then submit for review.

### GitHub Pages (one-time setup)

The workflow `.github/workflows/deploy-pages.yml` deploys the game on every push,
but GitHub only allows a **repo admin** to create the Pages site the first time:

1. Open the repo on GitHub → **Settings → Pages**
2. Under **Build and deployment → Source**, pick **GitHub Actions**
3. Done — the workflow deploys automatically (and re-runs on every push).
   Live URL: `https://pemulihangwygy-creator.github.io/Sky-Maestro/`

### Requirements checklist (met)

- [x] Works in an iframe, no `localStorage`/popup assumptions (all storage wrapped in try/catch)
- [x] No external asset requests (only the official CrazyGames SDK script)
- [x] Mobile: touch drag controls, responsive UI, safe-area insets
- [x] Pause/resume on tab visibility, no runaway loops on background tabs
- [x] English UI, pixel art style, self-contained
- [x] SDK v3 ready for Full Launch (init, loading, gameplay, ads, mute priority)
- [x] Download stays tiny (~100 KB, well under the 50 MB / 20 MB mobile caps) — no frameworks
- [x] Physics are dt-based and frame-rate independent (verified at 60+ fps, clamped long frames)
- [x] No custom fullscreen button, no cross-promotion, no external logins

## DESIGN NOTES

- **Monetization** stays player-friendly: everything is earnable with coins; rewarded ads are optional (revive only).
- **Balance knobs** all live in `js/config.js` — XP curve (`xpForLevel`), enemy scaling (`scaleEnemy`), shop stock, forge costs, plane traits.
- **No frameworks, no bundler** — vanilla ES modules so the game is instantly auditable and instantly shippable.
- **Why plain Canvas 2D in 2026:** Phaser ("Caladan" 4.x, ~1.38 MB min+gz) and PixiJS 8 (~450 KB) are excellent engines, but for a small sprite game they add hundreds of KB and a rewrite risk for zero gameplay gain — Canvas 2D remains the expert-recommended choice for this class of game, and benchmarks keep it competitive for sprite workloads. Staying dependency-free also keeps the CrazyGames package tiny (mobile-homepage eligibility wants ≤20 MB) and the whole game auditable in one sitting.

## LICENSE

MIT — see [LICENSE](LICENSE).
