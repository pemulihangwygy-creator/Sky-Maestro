// ============================================================
// SKY MAESTRO - Game core: loop, waves, collisions, rendering
// ============================================================
import {
  PLANES, PLANE_BY_ID, PAINTS, wavePool, xpForLevel, levelReward, MAX_LEVEL, GAME,
} from './config.js';
import { computeStats } from './stats.js';
import { isBoostActive, persist } from './save.js';
import { gameplayStart, gameplayStop } from './sdk.js';
import { sfx, startMusic, setIntensity } from './audio.js';
import { consumeFlags } from './input.js';
import { drawText } from './font.js';
import { drawSprite, spriteSize } from './sprites.js';
import * as E from './entities.js';

export class Game {
  constructor({ canvas, save, on }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.save = save;
    this.on = typeof on === 'function' ? on : () => {};
    this.W = GAME.width;
    this.H = GAME.height;

    this.mode = 'menu'; // menu | play | pause | over
    this.time = 0;
    this.stats = computeStats(save);

    this.player = null;
    this.enemies = [];
    this.bullets = [];
    this.ebullets = [];
    this.powerups = [];
    this.particles = [];
    this.floats = [];

    this.wave = 0;
    this.bossTier = 0;
    this.waveActive = false;
    this.waveTime = 0;
    this.betweenTimer = 2.2;
    this.spawnQueue = [];

    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.runCoins = 0;
    this.runXp = 0;
    this.runKills = 0;
    this.runNuke = 0;
    this.revived = false;
    this.levelGained = 0;

    this.shakeAmt = 0;
    this.hurtFlash = 0;
    this.nukeFlash = 0;
    this.magnetPulse = 0;
    this.attractTimer = 2;

    this.hitStop = 0;
    this.rings = [];
    this.bossWarn = 0;
    try {
      this.reduceMotion = typeof matchMedia === 'function'
        && matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { this.reduceMotion = false; }

    this.initBackground();
  }

  // ----------------------------------------------------------
  // Events / helpers
  // ----------------------------------------------------------
  event(name, payload) {
    try { this.on(name, payload); } catch (e) { /* UI sink error - ignore */ }
  }

  get coinMul() {
    return (1 + this.stats.coin) * (isBoostActive(this.save, 'coin2') ? 2 : 1);
  }

  get expMul() {
    return (1 + this.stats.exp) * (isBoostActive(this.save, 'exp2') ? 2 : 1);
  }

  refreshStats() {
    this.stats = computeStats(this.save);
  }

  currentPlaneColors() {
    const plane = PLANE_BY_ID[this.save.selectedPlane] || PLANES[0];
    const pid = this.save.paintSel[plane.id] || 0;
    const paint = PAINTS.find((p) => p.id === pid);
    return (paint && paint.colors) || plane.colors;
  }

  currentPlaneSprite() {
    const plane = PLANE_BY_ID[this.save.selectedPlane] || PLANES[0];
    return plane.sprite;
  }

  addBullet(b) { this.bullets.push(b); }

  addCoins(n) {
    this.save.coins += n;
    this.save.stats.coinsEarned += n;
    this.runCoins += n;
  }

  shake(n) {
    if (this.save.settings.shake && !this.reduceMotion) this.shakeAmt = Math.max(this.shakeAmt, n);
  }

  addRing(x, y, color, max = 60, speed = 2.2) {
    if (this.reduceMotion) return;
    this.rings.push({ x, y, color, r: 6, max, speed, alpha: 1 });
  }

  // ----------------------------------------------------------
  // Background
  // ----------------------------------------------------------
  initBackground() {
    // static sky gradient
    const sky = document.createElement('canvas');
    sky.width = this.W;
    sky.height = this.H;
    const sctx = sky.getContext('2d');
    const grad = sctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, '#060a18');
    grad.addColorStop(0.45, '#12204a');
    grad.addColorStop(0.8, '#1e3a63');
    grad.addColorStop(1, '#2b5878');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, this.W, this.H);
    this.sky = sky;

    // stars
    this.stars = [];
    for (let i = 0; i < 70; i++) {
      const layer = (Math.random() * 3) | 0;
      this.stars.push({
        x: Math.random() * this.W,
        y: Math.random() * this.H,
        layer,
        speed: [7, 14, 24][layer],
        tw: Math.random() * 10,
        bright: Math.random(),
      });
    }

    // dusk sun glow baked into the sky
    const sunX = this.W - 64, sunY = 46;
    const glow = (r, a) => {
      sctx.globalAlpha = a;
      sctx.fillStyle = '#ffe6a8';
      sctx.beginPath();
      sctx.arc(sunX, sunY, r, 0, Math.PI * 2);
      sctx.fill();
      sctx.globalAlpha = 1;
    };
    glow(30, 0.07);
    glow(22, 0.10);
    glow(14, 0.95);
    sctx.fillStyle = '#fff6dc';
    sctx.fillRect(sunX - 6, sunY - 8, 5, 4);
    sctx.fillStyle = 'rgba(255,255,255,0.10)';
    sctx.fillRect(sunX - 44, sunY - 4, 34, 2);
    sctx.fillRect(sunX + 16, sunY + 7, 30, 2);

    // clouds (pixel blobs pre-rendered, two depth layers)
    this.clouds = [];
    for (let i = 0; i < 11; i++) {
      const far = i >= 7;
      this.clouds.push({
        far,
        x: Math.random() * this.W,
        y: Math.random() * this.H,
        speed: far ? 3 + Math.random() * 4 : 6 + Math.random() * 9,
        scale: far ? 2.2 + Math.random() * 1.4 : 1 + Math.random() * 1.6,
        alpha: far ? 0.04 + Math.random() * 0.03 : 0.05 + Math.random() * 0.07,
      });
    }

    // mountain silhouettes (own layer, drawn after stars)
    const mts = document.createElement('canvas');
    mts.width = this.W;
    mts.height = this.H;
    const m = mts.getContext('2d');
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ridge = (hBase, jag, color, step) => {
      m.fillStyle = color;
      m.beginPath();
      m.moveTo(0, this.H);
      let x = 0;
      let y = this.H - hBase - rnd() * jag;
      while (x <= this.W) {
        m.lineTo(x, y);
        x += step;
        y = this.H - hBase - rnd() * jag;
      }
      m.lineTo(this.W, this.H);
      m.closePath();
      m.fill();
    };
    ridge(34, 26, '#16324f', 26);
    ridge(20, 16, '#0d1f3a', 18);
    this.mts = mts;
  }

  updateBackground(dt) {
    for (const s of this.stars) {
      s.y += s.speed * dt;
      s.tw += dt * 3;
      if (s.y > this.H) { s.y = -2; s.x = Math.random() * this.W; }
    }
    for (const c of this.clouds) {
      c.y += c.speed * dt;
      if (c.y > this.H + 30) { c.y = -40; c.x = Math.random() * this.W; }
    }
  }

  drawBackground(ctx) {
    ctx.drawImage(this.sky, 0, 0);
    // stars
    for (const s of this.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
      ctx.globalAlpha = a * (0.4 + s.layer * 0.3);
      ctx.fillStyle = s.bright > 0.85 ? '#9be8ff' : '#ffffff';
      const sz = s.layer === 2 ? 2 : 1;
      ctx.fillRect(s.x | 0, s.y | 0, sz, sz);
    }
    ctx.globalAlpha = 1;
    // mountains
    ctx.drawImage(this.mts, 0, 0);
    // clouds: far layer first, then near
    for (const pass of [true, false]) {
      for (const c of this.clouds) {
        if (c.far !== pass) continue;
        ctx.globalAlpha = c.alpha;
        ctx.fillStyle = '#cfe6ff';
        const w = 26 * c.scale;
        const h = 7 * c.scale;
        ctx.fillRect(c.x | 0, c.y | 0, w, h);
        ctx.fillRect((c.x + 6 * c.scale) | 0, (c.y - 5 * c.scale) | 0, w * 0.6, h * 0.8);
        ctx.fillRect((c.x - 4 * c.scale) | 0, (c.y + 4 * c.scale) | 0, w * 0.75, h * 0.7);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ----------------------------------------------------------
  // Mode transitions
  // ----------------------------------------------------------
  enterMenu() {
    this.mode = 'menu';
    this.clearWorld();
    this.player = null;
    this.attractTimer = 1.2;
    setIntensity(0);
    startMusic();
    this.refreshStats();
    this.event('menu');
  }

  clearWorld() {
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.ebullets.length = 0;
    this.powerups.length = 0;
    this.particles.length = 0;
    this.floats.length = 0;
    this.rings.length = 0;
    this.spawnQueue.length = 0;
    this.waveActive = false;
    this.hitStop = 0;
    this.bossWarn = 0;
  }

  startRun() {
    this.refreshStats();
    this.clearWorld();
    this.player = E.createPlayer(this);
    this.wave = 0;
    this.bossTier = 0;
    this.waveActive = false;
    this.betweenTimer = 2.0;
    this.waveTime = 0;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.runCoins = 0;
    this.runXp = 0;
    this.runKills = 0;
    this.runNuke = 0;
    this.revived = false;
    this.levelGained = 0;
    this.shakeAmt = 0;
    this.hurtFlash = 0;
    this.nukeFlash = 0;
    this.magnetPulse = 0;
    this.mode = 'play';
    setIntensity(0);
    startMusic();
    gameplayStart();
    this.event('runstart');
    if (!this.save.tutorial.seen) {
      this.save.tutorial.seen = true;
      this.event('tutorial');
    }
  }

  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'pause';
    setIntensity(0);
    gameplayStop();
    this.event('pause');
  }

  resume() {
    if (this.mode !== 'pause') return;
    this.mode = 'play';
    gameplayStart();
    this.event('resume');
  }

  restartRun() {
    this.startRun();
  }

  quitToMenu() {
    gameplayStop();
    this.enterMenu();
  }

  onPlayerDeath() {
    this.endRun(false);
  }

  endRun(revivedFlag) {
    if (this.mode === 'over') return;
    this.mode = 'over';
    gameplayStop();
    setIntensity(0);

    const s = this.save;
    s.stats.runs += 1;
    s.stats.bestWave = Math.max(s.stats.bestWave, this.wave);
    s.stats.bestScore = Math.max(s.stats.bestScore, this.score);
    persist(s);

    this.event('gameover', {
      wave: this.wave,
      kills: this.runKills,
      coins: this.runCoins,
      xp: this.runXp,
      score: this.score,
      levels: this.levelGained,
      revived: !!revivedFlag,
      canRevive: !this.revived,
    });
  }

  revive() {
    if (this.mode !== 'over' || this.revived || !this.player) return false;
    this.revived = true;
    const p = this.player;
    p.alive = true;
    p.hp = Math.max(1, Math.round(p.maxHp * 0.5));
    p.shield = Math.min(p.maxShield, Math.max(2, p.shield));
    p.invuln = 3;
    p.flash = 0;
    for (const b of this.ebullets) b.dead = true;
    this.combo = 0;
    this.mode = 'play';
    sfx('revive');
    this.event('revive');
    gameplayStart();
    return true;
  }

  // ----------------------------------------------------------
  // Waves
  // ----------------------------------------------------------
  startWave() {
    this.wave += 1;
    this.waveActive = true;
    this.waveTime = 0;
    this.spawnQueue = [];

    if (this.wave % 5 === 0) {
      this.bossTier = Math.floor(this.wave / 5) - 1;
      this.bossWarn = 2.6;
      this.spawnQueue.push({ type: 'boss', x: this.W / 2, at: 0.8 });
      this.spawnQueue.push({ type: 'grunt', x: this.W * 0.22, at: 3.2 });
      this.spawnQueue.push({ type: 'grunt', x: this.W * 0.78, at: 3.6 });
      this.event('wave', { wave: this.wave, boss: true });
      setIntensity(1);
    } else {
      const count = Math.min(16, 4 + Math.floor(this.wave * 0.8));
      const pool = wavePool(this.wave);
      let t = 0.4;
      for (let i = 0; i < count; i++) {
        const type = pool[(Math.random() * pool.length) | 0];
        const x = 34 + Math.random() * (this.W - 68);
        this.spawnQueue.push({ type, x, at: t });
        t += 0.32 + Math.random() * 0.42;
      }
      this.event('wave', { wave: this.wave, boss: false });
      setIntensity(this.wave >= 6 ? 1 : 0);
    }
  }

  updateWaves(dt) {
    if (!this.waveActive) {
      this.betweenTimer -= dt;
      if (this.betweenTimer <= 0) this.startWave();
      return;
    }
    this.waveTime += dt;
    while (this.spawnQueue.length && this.spawnQueue[0].at <= this.waveTime) {
      const q = this.spawnQueue.shift();
      E.spawnEnemy(this, q.type, q.x);
    }
    if (this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      this.betweenTimer = 2.2;
      setIntensity(0);
      this.event('waveClear', { wave: this.wave });
      // clear hostile bullets between waves
      for (const b of this.ebullets) b.dead = true;
      // small completion bonus
      const bonus = 15 + this.wave * 6;
      this.addCoins(bonus);
      E.floatText(this, this.W / 2, this.H / 2 - 30, 'WAVE CLEAR +' + bonus, '#4ff0c1', 1.4);
    }
  }

  // ----------------------------------------------------------
  // Kill / reward pipeline (called by entities)
  // ----------------------------------------------------------
  onKill(e) {
    this.runKills += 1;
    this.combo = Math.min(99, this.combo + 1);
    this.comboTimer = 3;
    const mult = 1 + this.combo * 0.05;
    this.score += Math.round(e.def.score * mult);

    this.gainXP(e.def.xp);

    if (this.combo > 2 && this.combo % 10 === 0) {
      E.floatText(this, this.player ? this.player.x : e.x, (this.player ? this.player.y : e.y) - 16,
        'COMBO x' + this.combo, '#ffe66d', 1.3);
    }
  }

  gainXP(raw) {
    const n = Math.max(1, Math.round(raw * this.expMul));
    this.runXp += n;
    this.save.xp += n;
    if (this.player && this.player.alive) {
      E.floatText(this,
        this.player.x + (Math.random() * 16 - 8),
        this.player.y - 14,
        '+' + n + ' XP', '#b388ff', 0.9);
    }
    while (this.save.level < MAX_LEVEL && this.save.xp >= xpForLevel(this.save.level)) {
      this.save.xp -= xpForLevel(this.save.level);
      this.save.level += 1;
      this.levelGained += 1;
      const reward = levelReward(this.save.level);
      this.addCoins(reward);
      this.refreshStats();
      sfx('levelup');
      this.event('levelup', { level: this.save.level, reward });
      if (this.player && this.player.alive) {
        this.player.maxHp = this.stats.hp;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.stats.hp * 0.25));
        this.player.maxShield = this.stats.shield;
        this.player.shield = Math.min(this.player.maxShield, this.player.shield + 1);
      }
      E.burst(this, this.player ? this.player.x : this.W / 2,
        this.player ? this.player.y : this.H / 2,
        ['#ffffff', '#b388ff', '#ffe66d'], 24, 140, 2, 0.7);
    }
    if (this.save.level >= MAX_LEVEL) {
      this.save.xp = 0;
      this.event('maxlevel');
    }
  }

  // ----------------------------------------------------------
  // Update
  // ----------------------------------------------------------
  update(dt) {
    this.time += dt;
    this.updateBackground(dt);

    const flags = consumeFlags();

    if (this.mode === 'menu') {
      this.updateAttract(dt);
      this.updateEffects(dt);
      return;
    }

    if (this.mode === 'pause' || this.mode === 'over') {
      this.updateEffects(dt * 0.4);
      return;
    }

    // --- playing ---
    if (flags.esc) { this.pause(); return; }
    if (flags.bomb) E.useNuke(this);

    // hit-stop: brief freeze on big kills (keeps render alive)
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.updateEffects(dt * 0.2);
      return;
    }

    this.updateWaves(dt);
    E.updatePlayer(this, dt);

    for (const e of this.enemies) E.updateEnemy(this, e, dt);
    this.enemies = this.enemies.filter((e) => !e.dead);

    // friendly bullets
    for (const b of this.bullets) {
      if (b.dead) continue;
      if (b.homing) this.steerHoming(b, dt);
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y < -20 || b.y > this.H + 20 || b.x < -20 || b.x > this.W + 20) b.dead = true;
    }

    // enemy bullets
    for (const b of this.ebullets) {
      if (b.dead) continue;
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y < -24 || b.y > this.H + 24 || b.x < -24 || b.x > this.W + 24) b.dead = true;
    }

    // powerups & particles
    for (const p of this.powerups) E.updatePowerup(this, p, dt);
    this.powerups = this.powerups.filter((p) => !p.dead);

    this.collide();
    this.updateEffects(dt);

    // cleanup
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.ebullets = this.ebullets.filter((b) => !b.dead);

    // combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
  }

  updateEffects(dt) {
    this.shakeAmt = Math.max(0, this.shakeAmt - dt * 26);
    this.bossWarn = Math.max(0, this.bossWarn - dt);
    for (const r of this.rings) {
      r.r += r.speed * 60 * dt;
      r.alpha = Math.max(0, 1 - r.r / r.max);
    }
    this.rings = this.rings.filter((r) => r.alpha > 0);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.nukeFlash = Math.max(0, this.nukeFlash - dt * 1.4);
    this.magnetPulse = Math.max(0, this.magnetPulse - dt);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag || 0.94;
      p.vy *= p.drag || 0.94;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const f of this.floats) {
      f.y += f.vy * dt;
      f.life -= dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  updateAttract(dt) {
    // decorative fly-bys behind the menu
    this.attractTimer -= dt;
    const decor = this.enemies.filter((e) => e.decor).length;
    if (this.attractTimer <= 0 && decor < 4) {
      this.attractTimer = 1.6 + Math.random() * 1.6;
      const pool = wavePool(6);
      const type = pool[(Math.random() * pool.length) | 0];
      const e = E.spawnEnemy(this, type, 30 + Math.random() * (this.W - 60));
      if (e) { e.decor = true; e.def = { ...e.def, fire: null }; }
    }
    for (const e of this.enemies) E.updateEnemy(this, e, dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  steerHoming(b, dt) {
    let best = null;
    let bestD = 1e9;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) return;
    const desired = Math.atan2(best.x - b.x, -(best.y - b.y)); // angle from vy convention
    let cur = Math.atan2(b.vx, -b.vy);
    let diff = desired - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = 4.2 * dt;
    cur += Math.max(-maxTurn, Math.min(maxTurn, diff));
    const speed = Math.hypot(b.vx, b.vy);
    b.vx = Math.sin(cur) * speed;
    b.vy = -Math.cos(cur) * speed;
    b.angle = cur;
    if (Math.random() < dt * 30) {
      this.particles.push({
        x: b.x, y: b.y + 3, vx: 0, vy: 40, life: 0.25, maxLife: 0.25,
        color: '#ff9f1c', size: 2, drag: 0.92,
      });
    }
  }

  // ----------------------------------------------------------
  // Collisions
  // ----------------------------------------------------------
  collide() {
    const p = this.player;

    // bullets -> enemies
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const rr = (e.r + b.r) * (e.r + b.r);
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        if (dx * dx + dy * dy <= rr) {
          E.damageEnemy(this, e, b.dmg);
          b.pierce -= 1;
          if (b.pierce < 0) b.dead = true;
          E.burst(this, b.x, b.y, ['#ffffff', b.color], 3, 60, 1, 0.22);
          sfx('hit');
          if (b.dead) break;
        }
      }
    }

    if (!p || !p.alive) return;

    // enemy bullets -> player
    for (const b of this.ebullets) {
      if (b.dead) continue;
      const rr = (p.r + b.r) * (p.r + b.r);
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      if (dx * dx + dy * dy <= rr) {
        b.dead = true;
        E.hitPlayer(this, b.dmg);
      }
    }

    // enemy bodies -> player
    for (const e of this.enemies) {
      if (e.dead) continue;
      const rr = (p.r + e.r * 0.72) * (p.r + e.r * 0.72);
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      if (dx * dx + dy * dy <= rr) {
        E.hitPlayer(this, e.def.contact);
        if (!e.isBoss) E.damageEnemy(this, e, e.def.contact);
        if (this.mode !== 'play') return;
      }
    }

    // powerups -> player
    for (const q of this.powerups) {
      if (q.dead) continue;
      const rr = (p.r + q.r + 3) * (p.r + q.r + 3);
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      if (dx * dx + dy * dy <= rr) E.collectPowerup(this, q);
    }
    this.powerups = this.powerups.filter((q) => !q.dead);
  }

  getBoss() {
    return this.enemies.find((e) => e.isBoss && !e.dead) || null;
  }

  // ----------------------------------------------------------
  // Render
  // ----------------------------------------------------------
  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (this.shakeAmt > 0.2) {
      const s = this.shakeAmt;
      ctx.translate(Math.round((Math.random() - 0.5) * s), Math.round((Math.random() - 0.5) * s));
    }

    this.drawBackground(ctx);

    // magnet pulse ring
    if (this.magnetPulse > 0 && this.player) {
      ctx.globalAlpha = this.magnetPulse * 0.7;
      ctx.strokeStyle = '#ff5d73';
      ctx.lineWidth = 2;
      const r = (1 - this.magnetPulse) * 160 + 20;
      ctx.beginPath();
      ctx.arc(this.player.x, this.player.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // power-ups
    for (const q of this.powerups) {
      const bob = Math.sin(q.t * 4) * 2;
      const name = 'pu_' + q.type;
      ctx.globalAlpha = 0.95;
      drawSprite(ctx, name, q.x, q.y + bob);
      ctx.globalAlpha = 1;
      if (q.type === 'shield' || q.type === 'nuke' || q.type === 'gem') {
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(q.t * 6);
        ctx.fillStyle = q.type === 'shield' ? '#5ab4ff' : q.type === 'nuke' ? '#ff9f1c' : '#4ff0c1';
        ctx.fillRect((q.x - 8) | 0, (q.y + bob - 8) | 0, 16, 16);
        ctx.globalAlpha = 1;
      }
    }

    // enemies (elite = gold-tinted palette + floating hp bar)
    const ELITE_PAL = { '1': '#ffe9a8', '2': '#e0a111', '3': '#7a5c00', '4': '#fff6d8', '8': '#ffffff' };
    for (const e of this.enemies) {
      const pal = e.elite ? ELITE_PAL : undefined;
      drawSprite(ctx, e.def.sprite, e.x, e.y, {
        pal,
        flash: e.flash > 0,
        alpha: e.decor ? 0.75 : 1,
      });
      if (e.elite && !e.decor && e.hp < e.maxHp) {
        const bw = 20;
        const hx = Math.round(e.x - bw / 2);
        const hy = Math.round(e.y - spriteSize(e.def.sprite).h / 2 - 5);
        ctx.fillStyle = '#241a05';
        ctx.fillRect(hx, hy, bw, 3);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(hx, hy, Math.max(1, Math.round(bw * e.hp / e.maxHp)), 3);
      }
      // sniper charge telegraph
      if (e.charging > 0) {
        const a = 0.3 + 0.4 * Math.sin(this.time * 30);
        ctx.globalAlpha = a;
        drawSprite(ctx, e.def.sprite, e.x, e.y, { flash: true, flashAlpha: 1 });
        ctx.globalAlpha = 1;
      }
    }

    // player
    const p = this.player;
    if (p && (p.alive || this.mode === 'over')) {
      const blink = p.invuln > 0 && Math.floor(this.time * 22) % 2 === 0;
      const colors = this.currentPlaneColors();
      const spr = this.currentPlaneSprite();
      const size = spriteSize(spr);
      // banking: shear the sprite into the turn
      const bank = p.bank || 0;
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      if (!this.reduceMotion) ctx.transform(1, 0, -bank * 0.20, 1, 0, 0);
      drawSprite(ctx, spr, 0, 0, {
        pal: { '1': colors[0], '2': colors[1] },
        alpha: blink ? 0.35 : (p.alive ? 1 : 0),
        flash: p.flash > 0,
      });
      // animated engine flames
      if (p.alive) {
        const fy = Math.round(size.h / 2) - 1;
        const offs = [-Math.round(size.w * 0.17), Math.round(size.w * 0.17)];
        for (let i = 0; i < offs.length; i++) {
          const flick = this.reduceMotion
            ? 4
            : 3 + Math.sin(this.time * 46 + i * 2.4) * 1.6 + Math.random() * 2;
          const fh = Math.max(2, Math.round(flick));
          ctx.fillStyle = '#ff9f1c';
          ctx.fillRect(offs[i] - 1, fy, 3, fh);
          ctx.fillStyle = '#ffe66d';
          ctx.fillRect(offs[i], fy, 1, Math.max(1, fh - 2));
        }
      }
      ctx.restore();
      // muzzle flash
      if (p.alive && p.fireTimer < 0.05) {
        const ny = Math.round(p.y - size.h / 2);
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(Math.round(p.x) - 2, ny - 3, 5, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(p.x) - 1, ny - 5, 3, 3);
      }
    } else if (this.mode === 'menu') {
      // idle showcase plane on menu
      const colors = this.currentPlaneColors();
      const bob = Math.sin(this.time * 1.6) * 4;
      drawSprite(ctx, this.currentPlaneSprite(), this.W / 2, this.H - 40 + bob, {
        pal: { '1': colors[0], '2': colors[1] },
      });
    }

    // bullet trails
    ctx.globalAlpha = 0.32;
    for (const b of this.bullets) {
      if (b.px === undefined) continue;
      ctx.fillStyle = b.color;
      ctx.fillRect((b.px - 1) | 0, (b.py - 1) | 0, 3, 3);
    }
    for (const b of this.ebullets) {
      if (b.px === undefined) continue;
      ctx.fillStyle = '#ff5d73';
      ctx.fillRect((b.px - 1) | 0, (b.py - 1) | 0, 3, 3);
    }
    ctx.globalAlpha = 1;

    // friendly bullets
    for (const b of this.bullets) {
      ctx.save();
      ctx.translate(Math.round(b.x), Math.round(b.y));
      ctx.rotate(b.angle || 0);
      if (b.kind === 'laser') {
        ctx.fillStyle = b.color;
        ctx.fillRect(-1, -8, 2, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, -8, 1, 10);
      } else if (b.kind === 'missile') {
        ctx.fillStyle = '#e8eef7';
        ctx.fillRect(-2, -4, 4, 7);
        ctx.fillStyle = b.color;
        ctx.fillRect(-1, 3, 2, 3);
      } else if (b.kind === 'plasma') {
        ctx.fillStyle = '#e9d5ff';
        ctx.fillRect(-4, -4, 8, 8);
        ctx.fillStyle = b.color;
        ctx.fillRect(-5, -2, 10, 4);
        ctx.fillRect(-2, -5, 4, 10);
      } else if (b.kind === 'flak') {
        ctx.fillStyle = b.color;
        ctx.fillRect(-1, -2, 3, 4);
      } else {
        ctx.fillStyle = b.color;
        ctx.fillRect(-1, -3, 3, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, -3, 1, 2);
      }
      ctx.restore();
    }

    // enemy bullets
    for (const b of this.ebullets) {
      ctx.fillStyle = '#ff5d73';
      ctx.fillRect((b.x - 2) | 0, (b.y - 2) | 0, 5, 5);
      ctx.fillStyle = '#ffe66d';
      ctx.fillRect((b.x - 1) | 0, (b.y - 1) | 0, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x | 0, b.y | 0, 1, 1);
    }

    // particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / (pt.maxLife || pt.life)));
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x | 0, pt.y | 0, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // shockwave rings
    for (const r of this.rings) {
      ctx.globalAlpha = r.alpha * 0.9;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // floating texts
    for (const f of this.floats) {
      const a = Math.max(0, Math.min(1, f.life / 0.9));
      drawText(ctx, f.text, f.x, f.y, {
        align: 'center', scale: f.scale, color: f.color, alpha: a, shadow: 'rgba(0,0,0,0.7)',
      });
    }

    ctx.restore();

    // boss WARNING banner
    if (this.bossWarn > 0 && this.mode === 'play') {
      const cy = 66;
      const blink = Math.floor(this.bossWarn * 6) % 2 === 0;
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#3d000d';
      ctx.fillRect(0, cy - 15, this.W, 32);
      ctx.globalAlpha = 1;
      if (blink) {
        ctx.fillStyle = '#ff2b4e';
        ctx.fillRect(0, cy - 15, this.W, 2);
        ctx.fillRect(0, cy + 15, this.W, 2);
        drawText(ctx, 'WARNING', this.W / 2, cy - 9, {
          align: 'center', scale: 2, color: '#ff2b4e', shadow: '#000000',
        });
        drawText(ctx, 'BOSS INCOMING', this.W / 2, cy + 6, {
          align: 'center', scale: 1, color: '#ffd166',
        });
      }
    }

    // full-screen flashes (not shaken)
    if (this.hurtFlash > 0) {
      ctx.globalAlpha = this.hurtFlash * 0.55;
      ctx.fillStyle = '#ff0033';
      ctx.fillRect(0, 0, 6, this.H);
      ctx.fillRect(this.W - 6, 0, 6, this.H);
      ctx.fillRect(0, 0, this.W, 5);
      ctx.fillRect(0, this.H - 5, this.W, 5);
      ctx.globalAlpha = 1;
    }
    if (this.nukeFlash > 0) {
      ctx.globalAlpha = Math.min(1, this.nukeFlash);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.globalAlpha = 1;
    }
    if (this.mode === 'play' && p && p.alive && p.hp < p.maxHp * 0.3) {
      const a = 0.16 + 0.1 * Math.sin(this.time * 6);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ff0033';
      ctx.fillRect(0, 0, this.W, 4);
      ctx.fillRect(0, this.H - 4, this.W, 4);
      ctx.globalAlpha = 1;
    }
  }
}
