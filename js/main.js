// ============================================================
// SKY MAESTRO - Bootstrap & main loop
// ============================================================
import { GAME } from './config.js';
import { loadSave, persist } from './save.js';
import { ensureFreshOffers } from './shop.js';
import { Leaderboard } from './leaderboard.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { initInput } from './input.js';
import { unlockAudio, startMusic, stopMusic, suspendAudio } from './audio.js';
import { initSDK, loadingDone, setAdHooks } from './sdk.js';

const canvas = document.getElementById('game');
const save = loadSave();
ensureFreshOffers(save);

const leaderboard = new Leaderboard(save);

let ui = null;
const game = new Game({
  canvas,
  save,
  on: (name, payload) => {
    if (name === 'runstart' || name === 'resume' || name === 'revive') requestWake();
    else if (name === 'pause' || name === 'gameover' || name === 'menu') releaseWake();
    if (ui) ui.handleGameEvent(name, payload);
  },
});

ui = new UI({ save, game, leaderboard });
ui.init();
initInput(canvas);

// ---- CrazyGames SDK (v3): loading screen + ad pause hooks ----
initSDK().then(() => loadingDone()).catch(() => loadingDone());
setAdHooks({
  start: () => { suspendAudio(true); stopMusic(); },
  end: () => { suspendAudio(false); if (save.settings.music) startMusic(); },
});

// ---- screen wake lock while a run is active ----
let wakeLock = null;
async function requestWake() {
  try {
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (e) { /* not supported / permission denied */ }
}
function releaseWake() {
  try {
    if (wakeLock) { wakeLock.release(); wakeLock = null; }
  } catch (e) { /* ignore */ }
}

// ---- audio unlock on first user gesture ----
let unlocked = false;
const unlock = () => {
  if (unlocked) return;
  unlocked = true;
  unlockAudio();
  startMusic();
};
window.addEventListener('pointerdown', unlock, { once: false });
window.addEventListener('keydown', unlock, { once: false });

// ---- responsive letterboxing (integer-ish pixel scaling) ----
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = GAME.width / GAME.height;
  let cw = w;
  let ch = w / aspect;
  if (ch > h) {
    ch = h;
    cw = h * aspect;
  }
  canvas.style.width = Math.floor(cw) + 'px';
  canvas.style.height = Math.floor(ch) + 'px';
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
resize();

// ---- enter menu attract mode ----
game.enterMenu();

// ---- main loop ----
let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05; // clamp long frames (tab switch)
  if (dt < 0) dt = 0;

  try {
    game.update(dt);
    game.render();
    if (game.mode !== 'menu') ui.updateHUD();
    leaderboard.tick(dt);
  } catch (err) {
    // Never white-screen the game: log and keep the loop alive.
    if (!window.__smLogged) {
      window.__smLogged = true;
      console.error('[SkyMaestro] loop error:', err);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- persistence ----
setInterval(() => persist(save), 8000);
window.addEventListener('beforeunload', () => persist(save));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    persist(save);
    if (game.mode === 'play') game.pause();
    stopMusic();
  } else if (save.settings.music) {
    startMusic();
  }
});

// expose for debugging / tests
window.__sky = { game, save, ui, leaderboard };
