// ============================================================
// SKY MAESTRO - CrazyGames SDK wrapper (defensive, v3)
// Every call is feature-detected so the game also runs fine
// outside of CrazyGames (GitHub Pages, local dev, itch...).
// SDK v3 patterns: init(), loadingStart/Stop, gameplayStart/Stop,
// ad.requestAd(type, callbacks), environment + platform mute.
// ============================================================

function sdk() {
  try {
    return (typeof window !== 'undefined' && window.CrazyGames && window.CrazyGames.SDK) || null;
  } catch (e) {
    return null;
  }
}

export const sdkAvailable = () => !!sdk();

/** 'crazygames' | 'local' | 'disabled' | null (no SDK) */
export function sdkEnvironment() {
  try {
    const s = sdk();
    return (s && s.environment) || null;
  } catch (e) {
    return null;
  }
}

let initialized = false;
let adHooks = { start: null, end: null };

/** Register pause/resume hooks invoked around ad playback (sim + mute). */
export function setAdHooks(hooks) {
  adHooks = hooks || {};
}

function beginAdPause() {
  try { if (typeof adHooks.start === 'function') adHooks.start(); } catch (e) { /* ignore */ }
}

function endAdPause() {
  try { if (typeof adHooks.end === 'function') adHooks.end(); } catch (e) { /* ignore */ }
}

function callLoading(fnName) {
  const s = sdk();
  if (!s) return;
  try {
    if (typeof s[fnName] === 'function') s[fnName]();
    else if (s.game && typeof s.game[fnName] === 'function') s.game[fnName]();
  } catch (e) { /* ignore */ }
}

export async function initSDK() {
  const s = sdk();
  if (!s) return false;
  try {
    if (typeof s.init === 'function') await s.init();
    initialized = true;
  } catch (e) {
    initialized = false;
  }
  callLoading('loadingStart');
  return initialized;
}

/** Call once the game is fully booted and interactive (hides the CG loading screen). */
export function loadingDone() {
  callLoading('loadingStop');
}

export function gameplayStart() {
  try {
    const s = sdk();
    if (s && s.game && typeof s.game.gameplayStart === 'function') s.game.gameplayStart();
  } catch (e) { /* ignore */ }
}

export function gameplayStop() {
  try {
    const s = sdk();
    if (s && s.game && typeof s.game.gameplayStop === 'function') s.game.gameplayStop();
  } catch (e) { /* ignore */ }
}

/**
 * Platform-level mute from CrazyGames settings. When true the game
 * must silence all audio regardless of its internal toggles.
 */
export function platformMuted() {
  try {
    const s = sdk();
    return !!(s && s.game && s.game.settings && s.game.settings.muteAudio === true);
  } catch (e) {
    return false;
  }
}

/**
 * Show a rewarded ad. Resolves true when the reward should be granted.
 * Uses the SDK v3 callback style (adStarted/adFinished/adError) and also
 * tolerates a promise-returning implementation. The simulation is paused
 * and audio muted while the ad plays. Without the SDK (dev / GitHub
 * Pages) it resolves true after a short simulated delay.
 */
export function showRewardedAd() {
  const s = sdk();
  if (!s || !s.ad || typeof s.ad.requestAd !== 'function') {
    return new Promise((resolve) => setTimeout(() => resolve(true), 400));
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      endAdPause();
      resolve(ok);
    };
    try {
      beginAdPause();
      const ret = s.ad.requestAd('rewarded', {
        adStarted: () => { /* pause already active */ },
        adFinished: () => finish(true),
        adError: () => finish(false),
      });
      if (ret && typeof ret.then === 'function') {
        ret.then(() => finish(true)).catch(() => finish(false));
      }
      // safety net if the SDK never calls back
      setTimeout(() => finish(false), 30000);
    } catch (e) {
      finish(false);
    }
  });
}

/** Midgame position - used by CrazyGames to place ads between runs. */
export function midgamePosition() {
  try {
    const s = sdk();
    if (s && s.game && typeof s.game.midgamePosition === 'function') return s.game.midgamePosition();
  } catch (e) { /* ignore */ }
  return null;
}

export function getUsername() {
  try {
    const s = sdk();
    if (s && s.player && typeof s.player.getUsername === 'function') {
      const n = s.player.getUsername();
      if (typeof n === 'string' && n.trim()) return n.trim();
    }
  } catch (e) { /* ignore */ }
  return null;
}
