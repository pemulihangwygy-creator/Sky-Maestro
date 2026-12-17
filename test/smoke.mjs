// ============================================================
// SKY MAESTRO - Headless smoke test
// Stubs the DOM/canvas/WebAudio just enough to boot the real
// game code in Node and drive it for thousands of frames.
// Run: node test/smoke.mjs
// ============================================================

// ------------------------------------------------------------
// DOM / browser stubs (must exist before importing modules)
// ------------------------------------------------------------
function makeCtx() {
  const noop = () => {};
  return {
    canvas: null,
    fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1,
    imageSmoothingEnabled: true, font: '', textAlign: '', textBaseline: '',
    fillRect: noop, strokeRect: noop, clearRect: noop, drawImage: noop,
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop,
    beginPath: noop, arc: noop, stroke: noop, fill: noop, moveTo: noop,
    lineTo: noop, closePath: noop, fillText: noop, strokeText: noop,
    rect: noop, ellipse: noop, setTransform: noop, transform: noop, resetTransform: noop,
    measureText: () => ({ width: 0 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
    putImageData: noop, createImageData: () => ({ data: new Uint8ClampedArray(4) }),
  };
}

function makeCanvas(w = 480, h = 270) {
  const c = {
    width: w, height: h, style: {}, className: '', dataset: {},
    _ctx: null,
    addEventListener: () => {}, removeEventListener: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 270 }),
    getContext() {
      if (!c._ctx) { c._ctx = makeCtx(); c._ctx.canvas = c; }
      return c._ctx;
    },
    cloneNode: () => makeCanvas(w, h),
  };
  return c;
}

let elCounter = 0;
function makeEl(tag = 'div') {
  const listeners = {};
  const el = {
    __id: 'el' + (elCounter++),
    tagName: tag.toUpperCase(),
    style: {}, dataset: {}, children: [],
    className: '', textContent: '', value: '', title: '', disabled: false,
    _html: '',
    classList: (() => {
      const set = new Set();
      return {
        add: (...c) => c.forEach((x) => set.add(x)),
        remove: (...c) => c.forEach((x) => set.delete(x)),
        toggle: (c, f) => { if (f === undefined) { set.has(c) ? set.delete(c) : set.add(c); } else if (f) set.add(c); else set.delete(c); },
        contains: (c) => set.has(c),
      };
    })(),
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v); },
    appendChild(c) { this.children.push(c); return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
    remove() {},
    replaceWith() {},
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    removeEventListener() {},
    dispatch(type, ev) { (listeners[type] || []).forEach((fn) => fn(ev || { target: el, preventDefault() {} })); },
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    getContext: () => makeCanvas(96, 96).getContext(),
    cloneNode: () => makeEl(tag),
    focus() {},
    get lastChild() { return this.children[this.children.length - 1] || null; },
  };
  return el;
}

const elementsById = new Map();
const documentStub = {
  createElement: (tag) => (tag === 'canvas' ? makeCanvas(16, 16) : makeEl(tag)),
  createElementNS: (ns, tag) => makeEl(tag),
  getElementById: (id) => {
    if (!elementsById.has(id)) elementsById.set(id, makeEl(id.startsWith('btn-') ? 'button' : 'div'));
    return elementsById.get(id);
  },
  querySelector: () => makeEl(),
  querySelectorAll: () => [],
  addEventListener: () => {},
  removeEventListener: () => {},
  body: makeEl('body'),
  documentElement: makeEl('html'),
  hidden: false,
};

const storage = new Map();
const localStorageStub = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k),
  clear: () => storage.clear(),
};

const windowListeners = {};
globalThis.window = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener: (t, fn) => { (windowListeners[t] = windowListeners[t] || []).push(fn); },
  removeEventListener: () => {},
  dispatch: (t, ev) => (windowListeners[t] || []).forEach((fn) => fn(ev || {})),
  localStorage: localStorageStub,
  location: { href: 'https://example.test/', search: '' },
  AudioContext: undefined, webkitAudioContext: undefined,
  CrazyGames: undefined,
  setTimeout, clearTimeout, setInterval, clearInterval,
};
globalThis.document = documentStub;
globalThis.localStorage = localStorageStub;
globalThis.requestAnimationFrame = () => 0;
try {
  Object.defineProperty(globalThis, 'navigator', {
    value: { userAgent: 'smoke-test', language: 'en' },
    configurable: true,
  });
} catch (e) { /* node >= 21 exposes a getter-only navigator; unused anyway */ }
if (!globalThis.performance) globalThis.performance = { now: () => Date.now() };

// ------------------------------------------------------------
// Assertions
// ------------------------------------------------------------
let passed = 0;
let failed = 0;
function ok(cond, msg) {
  if (cond) { passed++; }
  else { failed++; console.error('  ASSERT FAILED:', msg); }
}
function section(name) { console.log('\n== ' + name); }

// ------------------------------------------------------------
// Tests
// ------------------------------------------------------------
const run = async () => {
  section('config / level curve');
  const cfg = await import('../js/config.js');
  ok(cfg.xpForLevel(1) > 0, 'xpForLevel(1) > 0');
  let monotonic = true;
  for (let l = 1; l < 100; l++) if (cfg.xpForLevel(l) >= cfg.xpForLevel(l + 1)) monotonic = false;
  ok(monotonic, 'xp curve is strictly increasing to 100');
  ok(cfg.xpForLevel(100) === Infinity, 'level 100 is cap');
  ok(cfg.PLANES.length >= 6 && cfg.MODULES.length >= 15, 'content pools present');
  ok(cfg.ENEMIES.boss && cfg.wavePool(10).length >= 5, 'wave pool unlocks');
  ok(cfg.GAME_VERSION === '1.1.0', 'GAME_VERSION bumped to 1.1.0');

  section('sprites integrity');
  const { SPRITES, drawSprite } = await import('../js/sprites.js');
  let spriteOk = true;
  for (const [name, def] of Object.entries(SPRITES)) {
    if (def.rows.length !== def.h) spriteOk = false;
    for (const row of def.rows) if (row.length !== def.w) spriteOk = false;
  }
  ok(spriteOk, 'all sprites sized correctly (' + Object.keys(SPRITES).length + ' sprites)');
  const ctx = makeCanvas().getContext();
  drawSprite(ctx, 'plane_arrow', 10, 10); // exercises canvas cache
  ok(true, 'drawSprite renders into stub context');

  section('save round-trip');
  const saveMod = await import('../js/save.js');
  let s = saveMod.loadSave();
  ok(s.level === 1 && s.coins === 0, 'fresh save defaults');
  s.coins = 1234;
  saveMod.persist(s);
  const s2 = saveMod.loadSave();
  ok(s2.coins === 1234, 'coins persist across load');
  ok(Array.isArray(s2.modules) && s2.planes.includes('arrow'), 'arrays survive merge');

  section('stats computation');
  const { computeStats } = await import('../js/stats.js');
  let st = computeStats(s2);
  ok(st.hp === 100 && st.proj === 'single', 'base stats from ARROW');
  ok(st.power > 100, 'power rating computed (' + st.power + ')');
  // equip a triple module
  const triple = saveMod.addModule(s2, cfg.MODULE_BY_ID['w_triple']);
  s2.equip.weapon = triple.uid;
  st = computeStats(s2);
  ok(st.proj === 'triple', 'equipped weapon changes projectile pattern');
  triple.tier = 3;
  st = computeStats(s2);
  ok(st.power > 100, 'tier scales stats');
  // upgrade
  s2.upgrades.hull = 5;
  st = computeStats(s2);
  ok(st.hp === 100 + 28 * 5, 'hull upgrade applies (+140)');

  section('shop offers (hourly, 2 planes / 4 modules)');
  const shop = await import('../js/shop.js');
  const shopSave = saveMod.loadSave();
  shop.regenerateOffers(shopSave);
  ok(shopSave.shop.planes.length <= 2, 'at most 2 plane offers');
  ok(shopSave.shop.planes.every((id) => !shopSave.planes.includes(id)), 'offers exclude owned planes');
  ok(shopSave.shop.modules.length <= 4, 'at most 4 module offers');
  ok(shopSave.shop.modules.length === new Set(shopSave.shop.modules.map((m) => m.id)).size, 'module offers unique');
  ok(shop.msToNextRefresh() > 0 && shop.msToNextRefresh() <= cfg.SHOP.refreshMs, 'countdown within the hour');
  ok(shop.formatCountdown(90000) === '01:30', 'countdown formats mm:ss (' + shop.formatCountdown(90000) + ')');
  const freshSave = saveMod.loadSave();
  freshSave.shop.hour = -1;
  ok(shop.ensureFreshOffers(freshSave) === true, 'stale hour triggers refresh');

  section('leaderboard real-time');
  const { Leaderboard } = await import('../js/leaderboard.js');
  const lb = new Leaderboard(s2);
  const before = lb.getBoard();
  ok(before.myRank >= 1, 'player has a rank (' + before.myRank + ')');
  const lvlBefore = lb.bots.reduce((a, b) => a + b.level, 0);
  for (let i = 0; i < 600; i++) lb.tick(1 / 60); // 10 simulated seconds
  const lvlAfter = lb.bots.reduce((a, b) => a + b.level, 0);
  ok(lvlAfter >= lvlBefore, 'rivals gain XP over time');
  const board = lb.getBoard();
  ok(board.top.length >= 10 && board.top.every((r, i, a) => i === 0 ||
    a[i - 1].level > r.level || (a[i - 1].level === r.level && a[i - 1].xp >= r.xp)), 'board sorted by level then xp');

  section('game boot + 60s of gameplay');
  const { Game } = await import('../js/game.js');
  const events = [];
  const game = new Game({
    canvas: makeCanvas(480, 270),
    save: s2,
    on: (name, payload) => events.push({ name, payload }),
  });
  game.enterMenu();
  for (let i = 0; i < 300; i++) game.update(1 / 60); // menu attract
  ok(game.enemies.some((e) => e.decor), 'menu attract mode spawns decorative enemies');
  game.render();
  ok(true, 'menu render did not throw');

  game.startRun();
  ok(game.mode === 'play', 'run started');
  ok(events.some((e) => e.name === 'runstart'), 'runstart event emitted');

  // Give the player a triple laser-ish weapon for deterministic kills
  game.refreshStats();

  // Drive the simulation: hold "up" intent by nudging enemies into the line of fire
  let sawEnemy = false;
  let sawBullet = false;
  for (let frame = 0; frame < 3600; frame++) { // 60 seconds
    game.update(1 / 60);
    if (game.enemies.length) sawEnemy = true;
    if (game.bullets.length) sawBullet = true;
    // keep a fresh target right in front of the guns every 2s
    if (frame % 120 === 40 && game.mode === 'play') {
      const t = (await import('../js/entities.js')).spawnEnemy(game, 'grunt', game.player.x, game.player.y - 70);
      if (t) t.def = { ...t.def, fire: null };
    }
    if (frame % 30 === 0) game.render();
  }
  ok(sawEnemy, 'enemies spawned during the run');
  ok(sawBullet, 'player fired bullets');
  ok(game.wave >= 1, 'wave director advanced (wave ' + game.wave + ')');
  ok(s2.stats.kills > 0, 'enemies were killed (' + s2.stats.kills + ' total)');
  ok(game.score > 0, 'score accumulated (' + game.score + ')');
  ok(s2.xp > 0 || s2.level > 1, 'xp granted from kills');

  section('rewards, coins, level-up');
  const coinsBefore = s2.coins;
  const { spawnPowerup, collectPowerup } = await import('../js/entities.js');
  const coin = spawnPowerup(game, 'coin', game.player.x, game.player.y, 50);
  collectPowerup(game, coin);
  ok(s2.coins > coinsBefore, 'coin pickup increases wallet');

  const lvlBeforeRun = s2.level;
  game.gainXP(cfg.xpForLevel(s2.level));
  ok(s2.level === lvlBeforeRun + 1, 'xp threshold triggers level up (' + s2.level + ')');
  ok(events.some((e) => e.name === 'levelup'), 'levelup event emitted');

  section('shield, damage, death, revive');
  const p = game.player;
  p.shield = 3;
  p.invuln = 0;
  const hpBefore = p.hp;
  const { hitPlayer, useNuke } = await import('../js/entities.js');
  p.invuln = 0;
  hitPlayer(game, 20);
  ok(p.shield === 2 && p.hp === hpBefore, 'shield absorbs the first hit');
  p.invuln = 0;
  hitPlayer(game, 20);
  p.invuln = 0;
  hitPlayer(game, 20);
  ok(p.shield === 0, 'three hits break the shield');
  p.invuln = 0;
  hitPlayer(game, 20);
  ok(p.hp === hpBefore - 20, 'damage lands after shield is gone');

  // nuke
  game.runNuke = 1;
  const e2 = (await import('../js/entities.js')).spawnEnemy(game, 'tank', 240, 60);
  useNuke(game);
  ok(game.runNuke === 0 && e2.dead, 'nuke consumes ammo and destroys enemies');

  // death
  p.invuln = 0;
  p.shield = 0;
  p.hp = 5;
  hitPlayer(game, 999);
  ok(game.mode === 'over', 'lethal hit ends the run');
  ok(events.some((e) => e.name === 'gameover'), 'gameover event emitted with summary');
  const goEvent = events.filter((e) => e.name === 'gameover').pop();
  ok(goEvent.payload && typeof goEvent.payload.score === 'number', 'summary carries score/wave/coins');

  ok(game.revive() === true, 'revive succeeds once');
  ok(game.mode === 'play' && p.alive, 'revive returns to play');
  ok(game.revive() === false, 'second revive is blocked');

  section('v1.1: plane traits, elites, FX');
  const ent = await import('../js/entities.js');
  const { computeStats: cs } = await import('../js/stats.js');
  const pristine = (plane) => ({
    ...s2, selectedPlane: plane, upgrades: {},
    equip: { weapon: null, engine: null, armor: null, gadget: null }, modules: [],
  });
  const aSt = cs(pristine('arrow'));
  const vSt = cs(pristine('viper'));
  const cSt = cs(pristine('comet'));
  ok(Math.abs(aSt.rate - 3.2 * 1.12) < 0.02, 'ARROW trait: +12% fire rate (' + aSt.rate + ')');
  ok(Math.abs(vSt.dmg - 10 * 1.18) < 0.05, 'VIPER trait: +18% damage (' + vSt.dmg + ')');
  ok(Math.abs(cSt.speed - Math.round(335 * 1.14)) <= 1 && cSt.bulletMul === 1.12,
    'COMET trait: +speed and faster rounds');
  ok(cfg.PLANES.every((pl) => pl.trait && pl.trait.name && pl.trait.desc),
    'every plane defines a named trait');

  // TITAN damage reduction (shield off so damage lands on hull)
  game.save.selectedPlane = 'titan';
  game.refreshStats();
  const tp = game.player;
  tp.shield = 0; tp.hp = tp.maxHp; tp.invuln = 0;
  hitPlayer(game, 100);
  const lost = tp.maxHp - tp.hp;
  ok(Math.abs(lost - 88) < 0.01, 'TITAN trait reduces incoming damage 12% (lost ' + lost + ')');

  // PHANTOM phase cloak (force the 15% roll)
  game.save.selectedPlane = 'phantom';
  game.refreshStats();
  const fp = game.player;
  fp.shield = 0; fp.hp = fp.maxHp; fp.invuln = 0;
  const hp0 = fp.hp;
  const origRandom = Math.random;
  Math.random = () => 0.01;
  hitPlayer(game, 50);
  Math.random = origRandom;
  ok(fp.hp === hp0 && fp.invuln > 0, 'PHANTOM trait negates the hit (phase)');

  // HORNET swarm rounds add pierce
  game.save.selectedPlane = 'hornet';
  game.refreshStats();
  game.player.alive = true;
  game.bullets.length = 0;
  ent.fireWeapon(game);
  ok(game.bullets.length > 0 && game.bullets.every((b) => b.pierce >= 1),
    'HORNET trait: swarm rounds pierce +1');

  // ELITE enemies at wave >= 10
  game.wave = 10;
  Math.random = () => 0.0;
  const el = ent.spawnEnemy(game, 'grunt', 100, 40);
  Math.random = origRandom;
  ok(el && el.elite === true, 'wave 10+ spawns elite enemies');
  ok(el && Math.abs(el.hp - Math.round(el.def.hp * 2.2)) <= 1, 'elite hp x2.2');
  Math.random = () => 0.99;
  const el2 = ent.spawnEnemy(game, 'grunt', 140, 40);
  Math.random = origRandom;
  ok(el && el2 && !el2.elite, 'control spawn is NOT elite');
  ok(el && el2 && el.def.coins === Math.round(el2.def.coins * 2)
    && el.def.xp === Math.round(el2.def.xp * 2),
    'elite rewards doubled (coins ' + (el && el.def.coins) + ' vs ' + (el2 && el2.def.coins) + ')');

  // FX: hit-stop + shockwave rings on boss kill, WARNING on boss wave
  const boss = ent.spawnEnemy(game, 'boss', 240, 60);
  ok(boss && boss.isBoss, 'boss spawns for FX test');
  game.hitStop = 0;
  game.rings.length = 0;
  ent.damageEnemy(game, boss, 999999);
  ok(game.hitStop > 0, 'boss kill triggers hit-stop');
  ok(game.rings.length >= 2, 'boss kill spawns shockwave rings (' + game.rings.length + ')');
  game.hitStop = 0;
  game.wave = 4;
  game.startWave();
  ok(game.bossWarn > 0, 'boss wave arms the WARNING banner');
  game.bossWarn = 0;
  game.save.selectedPlane = 'arrow';
  game.refreshStats();

  section('pause / quit / menu');
  game.pause();
  ok(game.mode === 'pause', 'pause works');
  game.resume();
  ok(game.mode === 'play', 'resume works');
  game.quitToMenu();
  ok(game.mode === 'menu', 'quit returns to menu');

  section('UI screens render (stub DOM)');
  const { UI } = await import('../js/ui.js');
  const ui = new UI({ save: s2, game, leaderboard: lb });
  ui.init();
  const screenCalls = [
    () => ui.openHangar(),
    () => ui.openShop(),
    () => ui.openForge(),
    () => ui.openRank(),
    () => ui.openUpgrades(),
    () => ui.showScreen('scr-help'),
    () => ui.showScreen('scr-menu'),
  ];
  let uiOk = true;
  for (const call of screenCalls) {
    try { call(); } catch (e) { uiOk = false; console.error('  UI error:', e.message); }
  }
  ok(uiOk, 'all screens render without throwing');

  // shop tabs
  try {
    ui.shopTab = 'modules'; ui.renderShop();
    ui.shopTab = 'boosts'; ui.renderShop();
    ui.shopTab = 'planes'; ui.renderShop();
    uiOk = true;
  } catch (e) { uiOk = false; console.error('  shop tab error:', e.message); }
  ok(uiOk, 'all shop tabs render');

  // forge + events + hud + toasts + gameover screen
  try {
    s2.modules[0] && (ui.forgeSelected = s2.modules[0].uid);
    ui.renderForge();
    ui.handleGameEvent('wave', { wave: 3, boss: false });
    ui.handleGameEvent('wave', { wave: 5, boss: true });
    ui.handleGameEvent('levelup', { level: 5, reward: 260 });
    ui.handleGameEvent('boss', { action: 'dead' });
    ui.handleGameEvent('pause');
    ui.handleGameEvent('resume');
    ui.handleGameEvent('gameover', { wave: 4, kills: 12, coins: 300, xp: 240, score: 900, levels: 1, revived: false, canRevive: true });
    ui.handleGameEvent('revive');
    ui.handleGameEvent('tutorial');
    ui.toast('TEST TOAST', 'good');
    ui.showGameOver({ wave: 5, kills: 20, coins: 500, xp: 400, score: 1500, levels: 2, revived: false, canRevive: false });
    uiOk = true;
  } catch (e) { uiOk = false; console.error('  ui event error:', e.message, e.stack); }
  ok(uiOk, 'game events + gameover screen handled');

  // HUD tick with an active player
  try {
    game.startRun();
    for (let i = 0; i < 120; i++) { game.update(1 / 60); ui.updateHUD(); }
    uiOk = true;
  } catch (e) { uiOk = false; console.error('  hud error:', e.message, e.stack); }
  ok(uiOk, 'HUD updates during gameplay');

  // full end-to-end render while playing
  try {
    for (let i = 0; i < 300; i++) { game.update(1 / 60); game.render(); }
    uiOk = true;
  } catch (e) { uiOk = false; console.error('  render error:', e.message, e.stack); }
  ok(uiOk, '300 rendered gameplay frames without throwing');

  ui.destroy();

  console.log('\n----------------------------------------');
  console.log(`PASSED: ${passed}   FAILED: ${failed}`);
  console.log('----------------------------------------');
  process.exit(failed === 0 ? 0 : 1);
};

run().catch((e) => {
  console.error('SMOKE TEST CRASHED:', e);
  process.exit(1);
});
