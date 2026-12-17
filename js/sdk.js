// ============================================================
// SKY MAESTRO - CrazyGames SDK wrapper (defensive, v3)
// Every call is feature-detected so the game also runs fine
// outside of CrazyGames (GitHub Pages, local dev, itch...).
// ============================================================

function sdk() {
  try {
    return (typeof window !== 'undefined' && window.CrazyGames && window.CrazyGames.SDK) || null;
  } catch (e) {
    return null;
  }
}

export const sdkAvailable = () => !!sdk();

let initialized = false;

export async function initSDK() {
  const s = sdk();
  if (!s) return false;
  try {
    if (typeof s.init === 'function') await s.init();
    initialized = true;
  } catch (e) {
    initialized = false;
  }
  return initialized;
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
 * Show a rewarded ad. Resolves true when the reward should be granted.
 * Without the SDK (dev / GitHub Pages) it resolves true after a short
 * simulated delay so the flow stays testable.
 */
export function showRewardedAd() {
  const s = sdk();
  if (!s || !s.ad || typeof s.ad.requestAd !== 'function') {
    return new Promise((resolve) => setTimeout(() => resolve(true), 400));
  }
  try {
    const p = s.ad.requestAd('rewarded');
    return Promise.resolve(p).then(() => true).catch(() => false);
  } catch (e) {
    return Promise.resolve(false);
  }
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
