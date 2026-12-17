// ============================================================
// SKY MAESTRO - Shop offer generation (hourly refresh)
// ============================================================
import { SHOP, PLANES, MODULES, RARITY } from './config.js';
import { ownsModule } from './save.js';

export function currentHour(now = Date.now()) {
  return Math.floor(now / SHOP.refreshMs);
}

/** ms remaining until the next hourly refresh */
export function msToNextRefresh(now = Date.now()) {
  return (currentHour(now) + 1) * SHOP.refreshMs - now;
}

export function formatCountdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Regenerate the current offers (2 planes + 4 modules). */
export function regenerateOffers(save, now = Date.now()) {
  save.shop.hour = currentHour(now);

  // Planes: up to 2 unowned
  const unowned = shuffle(PLANES.filter((p) => !save.planes.includes(p.id)).slice());
  save.shop.planes = unowned.slice(0, SHOP.planeOffers).map((p) => p.id);

  // Modules: weighted by rarity, excluding already owned ones
  const pool = MODULES.filter((m) => !ownsModule(save, m.id)).slice();
  const picks = [];
  while (picks.length < SHOP.moduleOffers && pool.length) {
    const total = pool.reduce((s, m) => s + RARITY[m.rarity].weight, 0);
    let r = Math.random() * total;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= RARITY[pool[i].rarity].weight;
      if (r <= 0) { idx = i; break; }
    }
    const m = pool.splice(idx, 1)[0];
    const variance = 0.92 + Math.random() * 0.16;
    picks.push({ id: m.id, price: Math.max(50, Math.round(m.price * variance)) });
  }
  save.shop.modules = picks;
}

/** Make sure the saved offers are fresh for the current hour. */
export function ensureFreshOffers(save, now = Date.now()) {
  if (save.shop.hour !== currentHour(now)) {
    regenerateOffers(save, now);
    return true;
  }
  return false;
}
