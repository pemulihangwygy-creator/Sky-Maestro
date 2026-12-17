// ============================================================
// SKY MAESTRO - Stats computation (pure, unit-testable)
// Combines plane + permanent upgrades + equipped modules
// (tier & bonus) into final combat stats + a POWER rating.
// ============================================================
import { PLANES, PLANE_BY_ID, MODULE_BY_ID, UPGRADES, SLOTS } from './config.js';

const PROJ_POWER = {
  single: 0, double: 60, triple: 130, quad: 200,
  flak: 150, laser: 240, homing: 340, plasma: 460,
};

export function slotUnlocked(save, slotId) {
  const slot = SLOTS.find((s) => s.id === slotId);
  return !!slot && save.level >= slot.unlockLevel;
}

export function equippedModules(save) {
  const out = {};
  for (const slot of SLOTS) {
    const uid = save.equip[slot.id];
    out[slot.id] = uid ? save.modules.find((m) => m.uid === uid) || null : null;
  }
  return out;
}

function applyBonus(s, bonus) {
  const { key, val } = bonus;
  switch (key) {
    case 'dmg': s.dmg *= 1 + val; break;
    case 'rate': s.rate *= 1 + val; break;
    case 'hp': s.hp += val; break;
    case 'speed': s.speed += val; break;
    case 'magnet': s.magnet += val; break;
    case 'shield': s.shield += val; break;
    case 'coin': s.coin += val; break;
    case 'exp': s.exp += val; break;
    default: break;
  }
}

export function computeStats(save) {
  const plane = PLANE_BY_ID[save.selectedPlane] || PLANES[0];
  const s = {
    planeId: plane.id,
    planeName: plane.name,
    hp: plane.hp,
    speed: plane.speed,
    rate: plane.rate,
    dmg: plane.dmg,
    shield: plane.shield,
    magnet: plane.magnet,
    coin: 0,
    exp: 0,
    proj: 'single',
    dmgMult: 1,
    rateMult: 1,
    bulletMul: 1,
    weaponName: 'STOCK CANNON',
    weaponRarity: 'common',
    weaponModule: null,
  };

  // Permanent upgrades
  for (const u of UPGRADES) {
    const lv = save.upgrades[u.id] || 0;
    if (lv > 0) u.apply(s, lv);
  }

  // Equipped modules
  const eq = equippedModules(save);
  for (const slot of SLOTS) {
    const m = eq[slot.id];
    if (!m) continue;
    const def = MODULE_BY_ID[m.id];
    if (!def) continue;
    const tierMul = 1 + 0.15 * ((m.tier || 1) - 1);
    const st = def.stats;
    if (slot.id === 'weapon') {
      s.proj = st.proj;
      s.dmgMult = st.dmgMult;
      s.rateMult = st.rateMult;
      s.weaponName = def.name;
      s.weaponRarity = def.rarity;
      s.weaponModule = def;
    } else {
      if (st.hp) s.hp += st.hp * tierMul;
      if (st.speed) s.speed += st.speed * tierMul;
      if (st.rate) s.rate += st.rate * tierMul;
      if (st.dmg) s.dmg += st.dmg * tierMul;
      if (st.shield) s.shield += st.shield * tierMul;
      if (st.magnet) s.magnet += st.magnet * tierMul;
      if (st.coin) s.coin += st.coin * tierMul;
      if (st.exp) s.exp += st.exp * tierMul;
    }
    if (m.bonus) applyBonus(s, m.bonus);
  }

  // Weapon multipliers
  s.dmg *= s.dmgMult;
  s.rate *= s.rateMult;

  // Plane traits (unique passives)
  if (s.planeId === 'arrow') s.rate *= 1.12;
  else if (s.planeId === 'viper') s.dmg *= 1.18;
  else if (s.planeId === 'comet') { s.speed *= 1.14; s.bulletMul = 1.12; }

  // Clamp & round
  s.hp = Math.max(1, Math.round(s.hp));
  s.speed = Math.max(80, Math.round(s.speed));
  s.dmg = Math.max(1, Math.round(s.dmg * 10) / 10);
  s.rate = Math.max(0.5, Math.round(s.rate * 100) / 100);
  s.shield = Math.max(0, Math.round(s.shield));
  s.magnet = Math.max(40, Math.round(s.magnet));
  s.coin = Math.round(s.coin * 1000) / 1000;
  s.exp = Math.round(s.exp * 1000) / 1000;

  s.dps = Math.round(s.dmg * s.rate * 10) / 10;
  s.power = Math.round(
    s.hp * 0.6 + s.speed * 0.5 + s.rate * 22 + s.dmg * 9 +
    s.shield * 45 + s.magnet * 0.3 + (s.coin + s.exp) * 180 +
    (PROJ_POWER[s.proj] || 0)
  );
  return s;
}

/** Effective coin multiplier for the current run (module + upgrade + boost) */
export function coinMultiplier(stats, boosted) {
  return (1 + stats.coin) * (boosted ? 2 : 1);
}

/** Effective XP multiplier for the current run */
export function expMultiplier(stats, boosted) {
  return (1 + stats.exp) * (boosted ? 2 : 1);
}
