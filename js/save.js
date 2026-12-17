// ============================================================
// SKY MAESTRO - Save / persistence (localStorage)
// ============================================================
import { UPGRADES } from './config.js';

const KEY = 'sky_maestro_save_v1';

export function defaultSave() {
  const upgrades = {};
  for (const u of UPGRADES) upgrades[u.id] = 0;
  return {
    v: 1,
    coins: 0,
    level: 1,
    xp: 0,
    planes: ['arrow'],
    selectedPlane: 'arrow',
    paintSel: { arrow: 0 },
    paints: { arrow: [0] },
    modules: [],
    nextUid: 1,
    equip: { weapon: null, engine: null, armor: null, gadget: null },
    upgrades,
    boosts: { exp2: 0, coin2: 0 },
    shop: { hour: -1, planes: [], modules: [] },
    stats: { kills: 0, runs: 0, bestWave: 0, bestScore: 0, coinsEarned: 0, bosses: 0 },
    rank: { best: null },
    settings: { sound: true, music: true, shake: true },
    callsign: 'ACE',
    tutorial: { seen: false },
    lastSeen: 0,
  };
}

/** Deep-merge a loaded save onto defaults so new fields always exist. */
function mergeSave(base, loaded) {
  if (typeof loaded !== 'object' || loaded === null) return base;
  for (const k of Object.keys(base)) {
    if (!(k in loaded)) continue;
    const bv = base[k];
    const lv = loaded[k];
    if (bv && typeof bv === 'object' && !Array.isArray(bv) && lv && typeof lv === 'object' && !Array.isArray(lv)) {
      base[k] = mergeSave(bv, lv);
    } else {
      base[k] = lv;
    }
  }
  return base;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const loaded = JSON.parse(raw);
    const save = mergeSave(defaultSave(), loaded);
    // sanity fixes
    if (!Array.isArray(save.planes) || save.planes.length === 0) save.planes = ['arrow'];
    if (!save.planes.includes(save.selectedPlane)) save.selectedPlane = save.planes[0];
    save.modules = (save.modules || []).filter((m) => m && m.id);
    save.level = Math.min(100, Math.max(1, save.level | 0));
    return save;
  } catch (e) {
    return defaultSave();
  }
}

export function persist(save) {
  try {
    save.lastSeen = Date.now();
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (e) {
    /* storage full / disabled - ignore */
  }
}

export function resetSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------
// Save helpers used across the UI
// ------------------------------------------------------------
export function addCoins(save, n) {
  save.coins += n;
  save.stats.coinsEarned += n;
}

export function ownsModule(save, id) {
  return save.modules.some((m) => m.id === id);
}

export function addModule(save, def) {
  const m = {
    uid: 'm' + (save.nextUid++),
    id: def.id,
    tier: 1,
    bonus: null,
    tuneCount: 0,
  };
  save.modules.push(m);
  return m;
}

export function removeModule(save, uid) {
  const i = save.modules.findIndex((m) => m.uid === uid);
  if (i >= 0) save.modules.splice(i, 1);
  for (const slot of Object.keys(save.equip)) {
    if (save.equip[slot] === uid) save.equip[slot] = null;
  }
}

export function isBoostActive(save, id) {
  return (save.boosts[id] || 0) > Date.now();
}

export function buyBoost(save, def) {
  const now = Date.now();
  const current = Math.max(0, (save.boosts[def.id] || 0) - now);
  const total = Math.min(current + def.duration * 1000, 7200 * 1000);
  save.boosts[def.id] = now + total;
}
