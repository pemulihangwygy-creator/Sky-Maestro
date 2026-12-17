// ============================================================
// SKY MAESTRO - Configuration & Balance Data
// All game balance lives here. Pure data + pure functions so
// it can be unit-tested outside the browser.
// ============================================================

export const GAME_VERSION = '1.1.0';
export const MAX_LEVEL = 100;

// ------------------------------------------------------------
// Rarities
// ------------------------------------------------------------
export const RARITY = {
  common:    { name: 'COMMON',    color: '#9fb4cc', mult: 1.0, weight: 34 },
  uncommon:  { name: 'UNCOMMON',  color: '#5ee0a0', mult: 1.6, weight: 30 },
  rare:      { name: 'RARE',      color: '#5ab4ff', mult: 2.4, weight: 20 },
  epic:      { name: 'EPIC',      color: '#c77dff', mult: 3.6, weight: 11 },
  legendary: { name: 'LEGENDARY', color: '#ffb347', mult: 5.5, weight: 5 },
};

// ------------------------------------------------------------
// Module slots (unlock levels)
// ------------------------------------------------------------
export const SLOTS = [
  { id: 'weapon', name: 'WEAPON',  unlockLevel: 1 },
  { id: 'engine', name: 'ENGINE',  unlockLevel: 2 },
  { id: 'armor',  name: 'ARMOR',   unlockLevel: 4 },
  { id: 'gadget', name: 'GADGET',  unlockLevel: 6 },
];

// ------------------------------------------------------------
// Planes (only 2 offered in shop at a time, refresh hourly)
// ------------------------------------------------------------
export const PLANES = [
  {
    id: 'arrow', name: 'ARROW', price: 0, unlockLevel: 1, sprite: 'plane_arrow',
    desc: 'Reliable starter fighter. Balanced in every way.',
    hp: 100, speed: 265, rate: 3.2, dmg: 11, shield: 3, magnet: 70,
    colors: ['#4cc9f0', '#2a6fbb'],
    trait: { name: 'ACE WING', desc: '+12% fire rate' },
  },
  {
    id: 'hornet', name: 'HORNET', price: 2600, unlockLevel: 1, sprite: 'plane_hornet',
    desc: 'Sting-first interceptor with a quick trigger.',
    hp: 125, speed: 282, rate: 3.6, dmg: 12, shield: 3, magnet: 80,
    colors: ['#ffd166', '#e09f3e'],
    trait: { name: 'SWARM ROUNDS', desc: 'Bullets pierce +1 target' },
  },
  {
    id: 'viper', name: 'VIPER', price: 6800, unlockLevel: 6, sprite: 'plane_viper',
    desc: 'Glass cannon dart. Fast, fragile, deadly.',
    hp: 105, speed: 332, rate: 4.3, dmg: 10, shield: 3, magnet: 70,
    colors: ['#80ff72', '#2ec4b6'],
    trait: { name: 'VIPER FANG', desc: '+18% damage' },
  },
  {
    id: 'titan', name: 'TITAN', price: 15000, unlockLevel: 14, sprite: 'plane_titan',
    desc: 'Flying fortress. Slow turn, huge hull.',
    hp: 235, speed: 215, rate: 2.7, dmg: 18, shield: 4, magnet: 90,
    colors: ['#c77dff', '#7b2cbf'],
    trait: { name: 'AEGIS HULL', desc: 'Incoming damage -12%' },
  },
  {
    id: 'phantom', name: 'PHANTOM', price: 28000, unlockLevel: 24, sprite: 'plane_phantom',
    desc: 'Stealth frame with a charged shield matrix.',
    hp: 150, speed: 305, rate: 4.1, dmg: 15, shield: 4, magnet: 95,
    colors: ['#b388ff', '#4a4e69'],
    trait: { name: 'PHASE CLOAK', desc: '15% chance to negate a hit' },
  },
  {
    id: 'comet', name: 'COMET', price: 52000, unlockLevel: 38, sprite: 'plane_comet',
    desc: 'Endgame interceptor. Nothing survives its wake.',
    hp: 175, speed: 335, rate: 4.6, dmg: 17, shield: 5, magnet: 110,
    colors: ['#ff5d73', '#ff9f1c'],
    trait: { name: 'AFTERBURNER', desc: '+14% speed, faster rounds' },
  },
];

// ------------------------------------------------------------
// Modules (shop stock, forge-able, equip-able)
// stats keys: hp speed rate dmg shield magnet coin exp
// weapons additionally: proj + dmgMult + rateMult
// ------------------------------------------------------------
export const MODULES = [
  // --- WEAPONS ---
  { id: 'w_twin', slot: 'weapon', name: 'TWIN BARREL', rarity: 'common', price: 300,
    desc: 'Two parallel cannons. Steady and cheap.',
    stats: { proj: 'double', dmgMult: 0.82, rateMult: 1.0 } },
  { id: 'w_triple', slot: 'weapon', name: 'TRIPLE SPREAD', rarity: 'uncommon', price: 800,
    desc: 'Three shots in a wide arc. Great vs swarms.',
    stats: { proj: 'triple', dmgMult: 0.72, rateMult: 0.97 } },
  { id: 'w_flak', slot: 'weapon', name: 'FLAK CANNON', rarity: 'uncommon', price: 950,
    desc: 'Five-pellet shotgun. Shreds at close range.',
    stats: { proj: 'flak', dmgMult: 0.55, rateMult: 0.85 } },
  { id: 'w_quad', slot: 'weapon', name: 'QUAD LANCE', rarity: 'rare', price: 1700,
    desc: 'Four piercing lances fired in formation.',
    stats: { proj: 'quad', dmgMult: 0.66, rateMult: 1.0 } },
  { id: 'w_laser', slot: 'weapon', name: 'PULSE LASER', rarity: 'rare', price: 2000,
    desc: 'Rapid-fire beams that punch through armor.',
    stats: { proj: 'laser', dmgMult: 0.5, rateMult: 2.3 } },
  { id: 'w_homing', slot: 'weapon', name: 'HOMING MISSILES', rarity: 'epic', price: 3600,
    desc: 'Pair of tracking warheads. Never miss.',
    stats: { proj: 'homing', dmgMult: 1.6, rateMult: 0.6 } },
  { id: 'w_plasma', slot: 'weapon', name: 'PLASMA CANNON', rarity: 'legendary', price: 6500,
    desc: 'Slow orb of annihilation. Pierces everything.',
    stats: { proj: 'plasma', dmgMult: 2.8, rateMult: 0.45 } },

  // --- ENGINES ---
  { id: 'e_stabilizer', slot: 'engine', name: 'STABILIZERS', rarity: 'common', price: 420,
    desc: 'Trimmed wings for smoother, faster flight.', stats: { speed: 18 } },
  { id: 'e_turbo', slot: 'engine', name: 'TURBO JETS', rarity: 'uncommon', price: 950,
    desc: 'Twin turbines. +34 top speed.', stats: { speed: 34 } },
  { id: 'e_afterburn', slot: 'engine', name: 'AFTERBURNERS', rarity: 'rare', price: 1900,
    desc: 'Burn more fuel, fly harder. +speed, +rate.',
    stats: { speed: 48, rate: 0.3 } },
  { id: 'e_warp', slot: 'engine', name: 'WARP DRIVE', rarity: 'epic', price: 3800,
    desc: 'Experimental drive. Massive speed and rate.',
    stats: { speed: 62, rate: 0.5 } },

  // --- ARMOR ---
  { id: 'a_plate', slot: 'armor', name: 'STEEL PLATE', rarity: 'common', price: 480,
    desc: 'Bolted-on plating. +35 hull.', stats: { hp: 35 } },
  { id: 'a_reactive', slot: 'armor', name: 'REACTIVE SHELL', rarity: 'uncommon', price: 1150,
    desc: 'Explodes outward on impact. +70 hull.',
    stats: { hp: 70 } },
  { id: 'a_nano', slot: 'armor', name: 'NANOFIBER HULL', rarity: 'rare', price: 2300,
    desc: 'Self-repairing weave. +hull, +speed.',
    stats: { hp: 110, speed: 8 } },
  { id: 'a_aegis', slot: 'armor', name: 'AEGIS FIELD', rarity: 'epic', price: 4400,
    desc: 'Hard-light barrier. +160 hull, +1 shield.',
    stats: { hp: 160, shield: 1 } },

  // --- GADGETS ---
  { id: 'g_magnet', slot: 'gadget', name: 'MAGNET CORE', rarity: 'common', price: 400,
    desc: 'Pulls coins from far away. +70 magnet.', stats: { magnet: 70 } },
  { id: 'g_coin', slot: 'gadget', name: 'COIN SCANNER', rarity: 'uncommon', price: 900,
    desc: 'Finds richer wrecks. +15% coins.', stats: { coin: 0.15 } },
  { id: 'g_exp', slot: 'gadget', name: 'XP DATAPAD', rarity: 'uncommon', price: 900,
    desc: 'Learns from every kill. +15% XP.', stats: { exp: 0.15 } },
  { id: 'g_rapid', slot: 'gadget', name: 'AUTOLOADER', rarity: 'rare', price: 1800,
    desc: 'Drum mags on everything. +0.6 fire rate.', stats: { rate: 0.6 } },
  { id: 'g_shield', slot: 'gadget', name: 'SHIELD MATRIX', rarity: 'rare', price: 2000,
    desc: 'Recharges one extra shield charge.', stats: { shield: 1 } },
  { id: 'g_lucky', slot: 'gadget', name: 'LUCKY CHARM', rarity: 'epic', price: 4200,
    desc: 'Four-leafed avionics. +30% coins, +30% XP.',
    stats: { coin: 0.3, exp: 0.3 } },
  { id: 'g_overclock', slot: 'gadget', name: 'OVERCLOCK CHIP', rarity: 'legendary', price: 7200,
    desc: 'Void-tuned silicon. +rate and +damage.',
    stats: { rate: 0.9, dmg: 12 } },
];

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));
export const PLANE_BY_ID = Object.fromEntries(PLANES.map((p) => [p.id, p]));

// ------------------------------------------------------------
// Permanent upgrades (coins)
// ------------------------------------------------------------
export const UPGRADES = [
  { id: 'hull',        name: 'HULL PLATING',   desc: '+28 max hull per level',   max: 10, base: 220, growth: 1.50, apply: (s, lv) => { s.hp += 28 * lv; } },
  { id: 'thrusters',   name: 'THRUSTERS',      desc: '+14 speed per level',      max: 10, base: 200, growth: 1.50, apply: (s, lv) => { s.speed += 14 * lv; } },
  { id: 'firecontrol', name: 'FIRE CONTROL',   desc: '+0.14 fire rate per level', max: 10, base: 260, growth: 1.55, apply: (s, lv) => { s.rate += 0.14 * lv; } },
  { id: 'damage',      name: 'DAMAGE AMP',     desc: '+1.6 damage per level',    max: 10, base: 260, growth: 1.55, apply: (s, lv) => { s.dmg += 1.6 * lv; } },
  { id: 'shieldcap',   name: 'SHIELD CAP',     desc: '+1 shield charge (max 5)', max: 2,  base: 1800, growth: 2.20, apply: (s, lv) => { s.shield += lv; } },
  { id: 'magnet',      name: 'MAGNET ARRAY',   desc: '+28 coin magnet radius',   max: 8,  base: 170, growth: 1.45, apply: (s, lv) => { s.magnet += 28 * lv; } },
  { id: 'coinfind',    name: 'COIN FIND',      desc: '+6% coins per level',      max: 8,  base: 320, growth: 1.60, apply: (s, lv) => { s.coin += 0.06 * lv; } },
  { id: 'expfind',     name: 'XP FIND',        desc: '+6% XP per level',         max: 8,  base: 320, growth: 1.60, apply: (s, lv) => { s.exp += 0.06 * lv; } },
];
export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export function upgradeCost(upg, level) {
  return Math.round(upg.base * Math.pow(upg.growth, level));
}

// ------------------------------------------------------------
// Paint jobs (plane customization)
// ------------------------------------------------------------
export const PAINTS = [
  { id: 0, name: 'FACTORY', price: 0,   colors: null },
  { id: 1, name: 'CRIMSON', price: 250, colors: ['#e63946', '#a4161a'] },
  { id: 2, name: 'AZURE',   price: 250, colors: ['#4cc9f0', '#4361ee'] },
  { id: 3, name: 'GOLD',    price: 400, colors: ['#ffd166', '#f4a261'] },
  { id: 4, name: 'TOXIC',   price: 400, colors: ['#80ff72', '#2ec4b6'] },
  { id: 5, name: 'VOID',    price: 600, colors: ['#b388ff', '#7b2cbf'] },
];

// ------------------------------------------------------------
// Boosts (bought with coins)
// ------------------------------------------------------------
export const BOOSTS = {
  exp2:  { id: 'exp2',  name: '2X EXP',   price: 600, duration: 1800, desc: 'Double XP for 30 minutes.' },
  coin2: { id: 'coin2', name: '2X COINS', price: 900, duration: 1800, desc: 'Double coins for 30 minutes.' },
};
export const BOOST_MAX_STACK = 7200; // 2 hours max

// ------------------------------------------------------------
// Shop rules (hourly refresh, 2 planes / 4 modules shown)
// ------------------------------------------------------------
export const SHOP = {
  planeOffers: 2,
  moduleOffers: 4,
  refreshMs: 3600000, // 1 hour
  instantCost: 300,
};

// ------------------------------------------------------------
// Forge (create / upgrade plane power & attacks)
// ------------------------------------------------------------
export const FORGE = {
  maxTier: 5,
  tuneBase: 260,
  tuneGrowth: 1.7,
  scrapRate: 0.35,
};

export const BONUS_POOL = [
  { key: 'dmg',   label: 'DAMAGE',    kind: 'pct',  min: 0.05, max: 0.12 },
  { key: 'rate',  label: 'FIRE RATE', kind: 'pct',  min: 0.04, max: 0.10 },
  { key: 'hp',    label: 'HULL',      kind: 'flat', min: 15,   max: 45 },
  { key: 'speed', label: 'SPEED',     kind: 'flat', min: 8,    max: 22 },
  { key: 'magnet',label: 'MAGNET',    kind: 'flat', min: 25,   max: 60 },
  { key: 'coin',  label: 'COIN FIND', kind: 'pct',  min: 0.05, max: 0.12 },
  { key: 'exp',   label: 'XP BOOST',  kind: 'pct',  min: 0.05, max: 0.12 },
  { key: 'shield',label: 'SHIELD',    kind: 'flat', min: 1,    max: 1 },
];

export function rollBonus(rng = Math.random) {
  const b = BONUS_POOL[Math.floor(rng() * BONUS_POOL.length)];
  const raw = b.min + rng() * (b.max - b.min);
  if (b.kind === 'pct') return { key: b.key, val: Math.round(raw * 1000) / 1000 };
  if (b.key === 'shield') return { key: b.key, val: 1 };
  return { key: b.key, val: Math.round(raw) };
}

export function tierCost(mod, tier) {
  return Math.round((mod.price || 1000) * 0.45 * Math.pow(1.9, tier - 1));
}

export function tuneCost(mod, tuneCount) {
  const mult = RARITY[mod.rarity].mult;
  return Math.round(FORGE.tuneBase * mult * Math.pow(FORGE.tuneGrowth, tuneCount));
}

export function scrapValue(mod, tier) {
  return Math.round((mod.price || 1000) * FORGE.scrapRate * tier);
}

// ------------------------------------------------------------
// Level curve (1 -> 100)
// ------------------------------------------------------------
export function xpForLevel(level) {
  if (level >= MAX_LEVEL) return Infinity;
  return Math.floor(25 + 15 * level + 0.9 * level * level);
}

export function levelReward(level) {
  return 60 + 40 * level;
}

// ------------------------------------------------------------
// Enemies
// ------------------------------------------------------------
export const ENEMIES = {
  grunt: {
    sprite: 'e_grunt', hp: 14, speed: 52, contact: 12, score: 10, coins: 3, xp: 6, size: 7,
    fire: { interval: 2.4, speed: 165, dmg: 8, type: 'aimed', count: 1 },
  },
  zigzag: {
    sprite: 'e_zigzag', hp: 10, speed: 76, contact: 10, score: 12, coins: 3, xp: 7, size: 7,
    fire: { interval: 2.0, speed: 185, dmg: 7, type: 'aimed', count: 1 },
    sine: { amp: 62, freq: 2.6 },
  },
  kamikaze: {
    sprite: 'e_kamikaze', hp: 9, speed: 116, contact: 24, score: 14, coins: 4, xp: 9, size: 7,
    fire: null, chase: true,
  },
  tank: {
    sprite: 'e_tank', hp: 60, speed: 30, contact: 16, score: 30, coins: 9, xp: 16, size: 9,
    fire: { interval: 2.8, speed: 150, dmg: 8, type: 'burst', count: 3, spread: 0.16 },
  },
  sniper: {
    sprite: 'e_sniper', hp: 20, speed: 46, contact: 12, score: 26, coins: 7, xp: 14, size: 8,
    fire: { interval: 3.0, speed: 330, dmg: 14, type: 'aimed', count: 1, charge: 1.1 },
    hoverY: 58,
  },
  boss: {
    sprite: 'e_boss', hp: 520, speed: 26, contact: 26, score: 250, coins: 130, xp: 230, size: 22,
    fire: { interval: 1.5, speed: 175, dmg: 10, type: 'spread', count: 5, spread: 0.55 },
    boss: true,
  },
};

// Scale an enemy definition to a given player level / wave.
export function scaleEnemy(def, level, wave, bossTier = 0) {
  const hpMul = (1 + 0.10 * (level - 1)) * (1 + 0.10 * (wave - 1)) * (1 + 0.65 * bossTier);
  const dmgMul = 1 + 0.05 * (level - 1);
  const spdMul = Math.min(1.45, 1 + 0.008 * (level - 1));
  const rewMul = 1 + 0.05 * (level - 1) + 0.04 * (wave - 1);
  const fire = def.fire
    ? { ...def.fire, interval: Math.max(0.55, def.fire.interval * Math.pow(0.985, level - 1)) }
    : null;
  return {
    ...def,
    fire,
    hp: Math.round(def.hp * hpMul),
    dmg: Math.round(def.dmg * dmgMul),
    contact: Math.round(def.contact * dmgMul),
    speed: def.speed * spdMul,
    coins: Math.max(1, Math.round(def.coins * rewMul)),
    xp: Math.max(1, Math.round(def.xp * rewMul)),
    score: Math.round(def.score * (1 + 0.03 * (level - 1))),
    bossTier,
  };
}

// Which enemy types are available at a given wave
export function wavePool(wave) {
  const pool = ['grunt'];
  if (wave >= 2) pool.push('zigzag');
  if (wave >= 4) pool.push('kamikaze');
  if (wave >= 6) pool.push('tank');
  if (wave >= 8) pool.push('sniper');
  return pool;
}

// ------------------------------------------------------------
// Leaderboard rival names (simulated real-time rivals; a real
// backend can be plugged in via LEADERBOARD_URL - see README)
// ------------------------------------------------------------
export const LEADERBOARD_URL = ''; // e.g. 'https://your-worker.example.com/leaderboard'

export const BOT_NAMES = [
  'SKY_LORD', 'NOVA_7', 'IRON_WING', 'VIPER_X', 'GHOST_09', 'SUNBURST',
  'RAZOR_FOX', 'ECHO_BLADE', 'DUST_DEVIL', 'QUASAR', 'STORM_KING', 'BLUE_HALO',
  'MARAUDER', 'ZENITH', 'FALCON_9', 'ACE_HEART', 'NIGHT OWL', 'TALON',
];

// ------------------------------------------------------------
// Misc
// ------------------------------------------------------------
export const GAME = {
  width: 480,
  height: 270,
  shieldPickupCharges: 3,
  nukeDamage: 9999,
  reviveAdLimit: 1,
};
