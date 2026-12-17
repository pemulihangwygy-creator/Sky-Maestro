// ============================================================
// SKY MAESTRO - Entities: player, weapons, enemies, pickups
// All functions take the Game instance `g` as first argument.
// ============================================================
import { ENEMIES, scaleEnemy, GAME } from './config.js';
import { sfx } from './audio.js';
import { input, keyAxis, resetDrag } from './input.js';
import { spriteSize } from './sprites.js';

function buzz(ms) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------
// Particles & floating text
// ------------------------------------------------------------
export function burst(g, x, y, colors, n = 12, speed = 90, size = 2, life = 0.5) {
  if (g.reduceMotion) n = Math.ceil(n * 0.5);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    g.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.7),
      maxLife: life,
      color: colors[(Math.random() * colors.length) | 0],
      size: size + ((Math.random() * 2) | 0),
      drag: 0.9,
    });
  }
}

export function floatText(g, x, y, text, color = '#ffffff', scale = 1) {
  g.floats.push({ x, y, vy: -26, life: 0.9, text, color, scale });
}

// ------------------------------------------------------------
// Player
// ------------------------------------------------------------
export function createPlayer(g) {
  const st = g.stats;
  return {
    x: g.W / 2,
    y: g.H - 46,
    r: 6,
    hp: st.hp,
    maxHp: st.hp,
    shield: st.shield,
    maxShield: st.shield,
    invuln: 1.2,
    fireTimer: 0.35,
    flash: 0,
    rapid: 0,
    trailT: 0,
    side: 1,
    alive: true,
  };
}

export function updatePlayer(g, dt) {
  const p = g.player;
  if (!p || !p.alive) return;
  const st = g.stats;

  // keyboard movement
  const ax = keyAxis();
  const kbActive = ax.x !== 0 || ax.y !== 0;
  if (kbActive) {
    p.x += ax.x * st.speed * dt;
    p.y += ax.y * st.speed * dt;
  }

  // relative pointer drag
  if (input.dx || input.dy) {
    p.x += input.dx;
    p.y += input.dy;
    resetDrag();
  }

  p.x = Math.max(12, Math.min(g.W - 12, p.x));
  p.y = Math.max(30, Math.min(g.H - 14, p.y));

  p.invuln = Math.max(0, p.invuln - dt);
  p.flash = Math.max(0, p.flash - dt);
  p.rapid = Math.max(0, p.rapid - dt);

  // firing
  p.fireTimer -= dt;
  if (p.fireTimer <= 0) {
    fireWeapon(g);
    const rate = st.rate * (p.rapid > 0 ? 2 : 1);
    p.fireTimer = Math.max(0.05, 1 / rate);
  }

  // engine trail + damage smoke
  const planeH = spriteSize(g.currentPlaneSprite()).h;
  p.trailT -= dt;
  if (p.trailT <= 0) {
    p.trailT = 0.03;
    const plane = g.currentPlaneColors();
    g.particles.push({
      x: p.x + (Math.random() * 4 - 2),
      y: p.y + planeH / 2 + 1,
      vx: (Math.random() - 0.5) * 12,
      vy: 70 + Math.random() * 30,
      life: 0.3,
      maxLife: 0.3,
      color: Math.random() < 0.5 ? '#ffd166' : plane[1],
      size: 2,
      drag: 0.94,
    });
  }
  if (p.hp < p.maxHp * 0.5 && Math.random() < dt * 14) {
    g.particles.push({
      x: p.x + (Math.random() * 10 - 5),
      y: p.y + planeH / 2 - 2,
      vx: (Math.random() - 0.5) * 10,
      vy: -16 - Math.random() * 14,
      life: 0.55, maxLife: 0.55,
      color: Math.random() < 0.5 ? '#5a6474' : '#3c4454',
      size: 2, drag: 0.95,
    });
  }
}

// ------------------------------------------------------------
// Player weapons (by projectile pattern)
// ------------------------------------------------------------
function mkBullet(x, y, angle, opts) {
  const speed = opts.speed || 460;
  return {
    x, y,
    vx: Math.sin(angle) * speed,
    vy: -Math.cos(angle) * speed,
    angle,
    dmg: opts.dmg,
    r: opts.r || 2,
    pierce: opts.pierce || 0,
    life: opts.life || 1.4,
    kind: opts.kind || 'ball',
    homing: opts.homing || false,
    color: opts.color || '#9be8ff',
    dead: false,
  };
}

export function fireWeapon(g) {
  const p = g.player;
  const st = g.stats;
  const dmg = st.dmg;
  const muzzleY = p.y - spriteSize(g.currentPlaneSprite()).h / 2 + 2;
  const M = 460 * (st.bulletMul || 1);
  const start = g.bullets.length;
  let snd = 'shoot';

  switch (st.proj) {
    case 'double': {
      g.addBullet(mkBullet(p.x - 4, muzzleY, 0, { dmg, speed: M }));
      g.addBullet(mkBullet(p.x + 4, muzzleY, 0, { dmg, speed: M }));
      break;
    }
    case 'triple': {
      g.addBullet(mkBullet(p.x, muzzleY, 0, { dmg, speed: M }));
      g.addBullet(mkBullet(p.x - 3, muzzleY, -0.17, { dmg, speed: M }));
      g.addBullet(mkBullet(p.x + 3, muzzleY, 0.17, { dmg, speed: M }));
      break;
    }
    case 'quad': {
      [-6, -2, 2, 6].forEach((ox) =>
        g.addBullet(mkBullet(p.x + ox, muzzleY, 0, { dmg, speed: M, color: '#b8f3ff' })));
      break;
    }
    case 'flak': {
      for (let i = -2; i <= 2; i++) {
        g.addBullet(mkBullet(p.x + i, muzzleY, i * 0.15, {
          dmg, speed: 420, life: 0.55, r: 2, kind: 'flak', color: '#ffd9a0',
        }));
      }
      break;
    }
    case 'laser': {
      g.addBullet(mkBullet(p.x, muzzleY, 0, {
        dmg, speed: 640 * (st.bulletMul || 1), r: 2, pierce: 1, life: 0.8, kind: 'laser', color: '#7dffff',
      }));
      snd = 'laser';
      break;
    }
    case 'homing': {
      g.addBullet(mkBullet(p.x - 6, p.y + 2, -0.35, {
        dmg, speed: 240, r: 3, pierce: 0, life: 2.6, kind: 'missile', homing: true, color: '#ffcf70',
      }));
      g.addBullet(mkBullet(p.x + 6, p.y + 2, 0.35, {
        dmg, speed: 240, r: 3, pierce: 0, life: 2.6, kind: 'missile', homing: true, color: '#ffcf70',
      }));
      break;
    }
    case 'plasma': {
      g.addBullet(mkBullet(p.x, muzzleY, 0, {
        dmg, speed: 190, r: 5, pierce: 3, life: 2.0, kind: 'plasma', color: '#c77dff',
      }));
      break;
    }
    case 'single':
    default: {
      g.addBullet(mkBullet(p.x, muzzleY, 0, { dmg, speed: M }));
      break;
    }
  }
  // HORNET trait: swarm rounds pierce one extra target
  if (st.planeId === 'hornet') {
    for (let i = start; i < g.bullets.length; i++) g.bullets[i].pierce += 1;
  }
  sfx(snd);
}

// ------------------------------------------------------------
// Enemies
// ------------------------------------------------------------
export function spawnEnemy(g, type, x, y = -18) {
  const def = ENEMIES[type];
  if (!def) return null;
  const scaled = scaleEnemy(def, g.save.level, g.wave, g.bossTier);
  const e = {
    type,
    def: scaled,
    x,
    baseX: x,
    y,
    t: Math.random() * 10,
    hp: scaled.hp,
    maxHp: scaled.hp,
    size: scaled.size,
    r: scaled.size,
    fireTimer: scaled.fire ? scaled.fire.interval * (0.4 + Math.random() * 0.6) : 1e9,
    flash: 0,
    state: 'enter',
    charging: 0,
    chargeT: 0,
    pattern: 0,
    patternT: 0,
    summonT: 6,
    dead: false,
    isBoss: !!scaled.boss,
    bossTier: g.bossTier,
  };
  if (e.isBoss) {
    e.y = -30;
    g.event('boss', { action: 'spawn', hp: e.hp, maxHp: e.maxHp });
    sfx('boss');
  } else if (g.wave >= 10 && Math.random() < 0.16) {
    // ELITE: waves 10+, gold-tinted, tougher, double rewards
    e.elite = true;
    e.hp = Math.round(e.hp * 2.2);
    e.maxHp = e.hp;
    e.def = {
      ...e.def,
      coins: Math.round(e.def.coins * 2),
      xp: Math.round(e.def.xp * 2),
      score: Math.round(e.def.score * 2),
      contact: Math.round(e.def.contact * 1.15),
    };
    e.size = Math.max(e.size + 1, Math.round(e.size * 1.15));
    e.r = e.size;
    floatText(g, x, y + 30, 'ELITE', '#ffd166', 1);
    sfx('shield');
  }
  g.enemies.push(e);
  return e;
}

function enemyShoot(g, e) {
  const f = e.def.fire;
  if (!f) return;
  const p = g.player;
  if (!p || !p.alive) return;
  const angTo = Math.atan2(p.x - e.x, p.y - e.y); // 0 = straight down toward player
  const mk = (angle, speed, dmg) => {
    g.ebullets.push({
      x: e.x,
      y: e.y + e.size * 0.5,
      vx: Math.sin(angle) * speed,
      vy: Math.cos(angle) * speed,
      dmg,
      r: f.type === 'sniper' ? 3 : 3,
      life: 4,
      kind: 'orb',
      dead: false,
    });
  };

  if (f.type === 'aimed') {
    if (f.count > 1) {
      for (let i = 0; i < f.count; i++) {
        const a = angTo + (i - (f.count - 1) / 2) * (f.spread || 0.14);
        mk(a, f.speed, f.dmg);
      }
    } else {
      mk(angTo, f.speed, f.dmg);
    }
  } else if (f.type === 'burst') {
    for (let i = 0; i < f.count; i++) {
      const a = angTo + (i - (f.count - 1) / 2) * (f.spread || 0.16);
      mk(a, f.speed, f.dmg);
    }
  } else if (f.type === 'spread') {
    const n = f.count || 5;
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * (f.spread / Math.max(1, n - 1));
      mk(a, f.speed, f.dmg);
    }
  } else if (f.type === 'radial') {
    const n = f.count || 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.ebullets.push({
        x: e.x, y: e.y,
        vx: Math.sin(a) * f.speed,
        vy: Math.cos(a) * f.speed,
        dmg: f.dmg, r: 3, life: 4, kind: 'orb', dead: false,
      });
    }
  }
  sfx('enemyShoot');
}

export function updateEnemy(g, e, dt) {
  const d = e.def;
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt);

  // movement
  if (e.isBoss) {
    if (e.y < 46) {
      e.y += 30 * dt;
    } else {
      e.x = e.baseX + Math.sin(e.t * 0.7) * 90;
      e.x = Math.max(40, Math.min(g.W - 40, e.x));
      e.patternT -= dt;
      if (e.patternT <= 0) {
        e.pattern = (e.pattern + 1) % 3;
        e.patternT = 4.2;
        e.fireTimer = 0.25;
      }
      e.summonT -= dt;
      if (e.summonT <= 0 && g.enemies.length < 14) {
        e.summonT = 7;
        spawnEnemy(g, 'grunt', e.x - 40);
        spawnEnemy(g, 'grunt', e.x + 40);
      }
      // boss firing by pattern
      e.fireTimer -= dt * (e.hp < e.maxHp * 0.5 ? 1.45 : 1);
      if (e.fireTimer <= 0) {
        const base = { ...d.fire };
        if (e.pattern === 0) {
          enemyShoot(g, { ...e, def: { fire: base } });
          e.fireTimer = base.interval;
        } else if (e.pattern === 1) {
          enemyShoot(g, { ...e, def: { fire: { ...base, type: 'burst', count: 3, spread: 0.34, speed: 200 } } });
          e.fireTimer = base.interval * 1.2;
        } else {
          enemyShoot(g, { ...e, def: { fire: { ...base, type: 'radial', count: 14, speed: 150 } } });
          e.fireTimer = base.interval * 1.6;
        }
      }
    }
    return;
  }

  switch (e.type) {
    case 'grunt':
      e.y += d.speed * dt;
      e.x += Math.sin(e.t * 2) * 6 * dt;
      break;
    case 'zigzag':
      e.y += d.speed * dt;
      e.x = e.baseX + Math.sin(e.t * d.sine.freq) * d.sine.amp;
      e.x = Math.max(14, Math.min(g.W - 14, e.x));
      break;
    case 'kamikaze':
      if (e.state === 'enter') {
        e.y += d.speed * dt;
        if (e.y > 34) e.state = 'chase';
      } else if (g.player && g.player.alive) {
        const dx = g.player.x - e.x;
        const dy = g.player.y - e.y;
        const len = Math.hypot(dx, dy) || 1;
        e.x += (dx / len) * d.speed * dt;
        e.y += (dy / len) * d.speed * dt;
        if (Math.random() < dt * 20) {
          g.particles.push({
            x: e.x, y: e.y, vx: (Math.random() - 0.5) * 30, vy: 20,
            life: 0.25, maxLife: 0.25, color: '#ff9f1c', size: 2, drag: 0.9,
          });
        }
      }
      break;
    case 'tank':
      if (e.y < 44) e.y += d.speed * dt;
      else e.x = e.baseX + Math.sin(e.t * 0.8) * 40;
      break;
    case 'sniper':
      if (e.y < d.hoverY) e.y += d.speed * dt;
      else e.x = e.baseX + Math.sin(e.t * 0.5) * 30;
      break;
    default:
      e.y += d.speed * dt;
      break;
  }

  // firing
  if (d.fire && g.player && g.player.alive) {
    if (e.charging > 0) {
      e.chargeT -= dt;
      if (e.chargeT <= 0) {
        e.charging = 0;
        enemyShoot(g, e);
        e.fireTimer = d.fire.interval;
      }
    } else {
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        if (d.fire.charge && e.type === 'sniper') {
          e.charging = d.fire.charge;
          e.chargeT = d.fire.charge;
          e.fireTimer = 1e9;
        } else {
          enemyShoot(g, e);
          e.fireTimer = d.fire.interval;
        }
      }
    }
  }

  // elite shimmer + damage smoke
  if (e.elite && Math.random() < dt * 10) {
    g.particles.push({
      x: e.x + (Math.random() * 14 - 7), y: e.y,
      vx: 0, vy: 26, life: 0.4, maxLife: 0.4,
      color: '#ffd166', size: 1, drag: 0.95,
    });
  }
  if (!e.isBoss && e.hp < e.maxHp * 0.4 && Math.random() < dt * 12) {
    g.particles.push({
      x: e.x + (Math.random() * 10 - 5), y: e.y - 2,
      vx: (Math.random() - 0.5) * 8, vy: -12 - Math.random() * 10,
      life: 0.5, maxLife: 0.5,
      color: Math.random() < 0.5 ? '#4a5163' : '#343b4d',
      size: 2, drag: 0.95,
    });
  }

  // despawn past the bottom
  if (e.y > g.H + 26) e.dead = true;
}

// ------------------------------------------------------------
// Enemy damage / death
// ------------------------------------------------------------
export function damageEnemy(g, e, dmg) {
  if (e.dead) return;
  e.hp -= dmg;
  e.flash = 0.07;
  if (e.hp <= 0) killEnemy(g, e);
}

export function killEnemy(g, e) {
  if (e.dead) return;
  e.dead = true;
  const d = e.def;

  if (e.isBoss) {
    g.addRing(e.x, e.y, '#f72585', 96, 2.6);
    g.addRing(e.x, e.y, '#ffd166', 64, 2.2);
    g.hitStop = Math.max(g.hitStop, 0.14);
    burst(g, e.x, e.y, ['#f72585', '#ffd166', '#ffffff', '#9b5de5'], 46, 170, 3, 0.9);
    burst(g, e.x - 20, e.y, ['#ff9f1c', '#ffffff'], 20, 130, 2, 0.7);
    burst(g, e.x + 20, e.y, ['#ff9f1c', '#ffffff'], 20, 130, 2, 0.7);
    sfx('bigExplode');
    g.shake(9);
    g.save.stats.bosses += 1;

    // boss loot: gems + guaranteed powerups
    for (let i = 0; i < 3; i++) {
      spawnPowerup(g, 'gem', e.x + (i - 1) * 26, e.y, 60 + d.coins * 0.4);
    }
    spawnPowerup(g, 'shield', e.x - 30, e.y);
    spawnPowerup(g, 'nuke', e.x + 30, e.y);
    g.event('boss', { action: 'dead' });
  } else {
    if (e.elite) {
      g.addRing(e.x, e.y, '#ffd166', 46, 2.4);
      g.hitStop = Math.max(g.hitStop, 0.06);
      burst(g, e.x, e.y, ['#ffd166', '#fff3c4', '#ffffff', '#e0a111'], 20, 130, 2, 0.6);
      sfx('explode');
      g.shake(4);
    } else {
      burst(g, e.x, e.y, ['#ff9f1c', '#ffe66d', '#ffffff', d.sprite === 'e_tank' ? '#8d99ae' : '#e63946'], e.type === 'tank' ? 22 : 12, 110, 2, 0.55);
      sfx('explode');
      if (e.type === 'tank') { g.shake(3); g.addRing(e.x, e.y, '#8d99ae', 34, 2.0); }
    }
  }

  // rewards
  g.save.stats.kills += 1;
  g.onKill(e);

  // drops
  maybeDrop(g, e);
}

// ------------------------------------------------------------
// Power-ups
// ------------------------------------------------------------
export function spawnPowerup(g, type, x, y, value = 0) {
  const p = {
    type, x, y,
    vx: (Math.random() - 0.5) * 30,
    vy: 26 + Math.random() * 14,
    value,
    t: Math.random() * 6,
    r: 6,
    dead: false,
  };
  if (type === 'gem') { p.vy = 20; p.r = 7; }
  g.powerups.push(p);
  return p;
}

export function maybeDrop(g, e) {
  const d = e.def;
  // coins: always (value scales with enemy); elites always drop gems
  if (d.coins > 12 || e.elite) {
    spawnPowerup(g, 'gem', e.x, e.y, d.coins);
  } else {
    spawnPowerup(g, 'coin', e.x, e.y, d.coins);
  }
  // rare powerups
  const roll = Math.random();
  if (roll < 0.035) spawnPowerup(g, 'shield', e.x + 8, e.y);
  else if (roll < 0.06) spawnPowerup(g, 'heal', e.x - 8, e.y);
  else if (roll < 0.09) spawnPowerup(g, 'rapid', e.x, e.y - 6);
  else if (roll < 0.115) spawnPowerup(g, 'magnet', e.x + 4, e.y);
  else if (roll < 0.125) spawnPowerup(g, 'nuke', e.x, e.y);
}

export function updatePowerup(g, p, dt) {
  p.t += dt;
  const pl = g.player;
  if (pl && pl.alive) {
    const dx = pl.x - p.x;
    const dy = pl.y - p.y;
    const dist = Math.hypot(dx, dy);
    const isCoin = p.type === 'coin' || p.type === 'gem';
    const range = isCoin ? g.stats.magnet : 34;
    if (dist < range && dist > 0.5) {
      const pull = (1 - dist / range) * 520 + 60;
      p.vx += (dx / dist) * pull * dt;
      p.vy += (dy / dist) * pull * dt;
    }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= 0.97;
  if (p.y > g.H + 16) p.dead = true;
  if (p.x < -16 || p.x > g.W + 16) p.dead = true;
}

export function collectPowerup(g, p) {
  p.dead = true;
  const pl = g.player;
  switch (p.type) {
    case 'coin': {
      const v = Math.max(1, Math.round(p.value * g.coinMul));
      g.addCoins(v);
      floatText(g, p.x, p.y, '+' + v, '#ffd166');
      sfx('coin');
      break;
    }
    case 'gem': {
      const v = Math.max(1, Math.round(p.value * g.coinMul));
      g.addCoins(v);
      floatText(g, p.x, p.y, '+' + v, '#4ff0c1', 1.4);
      sfx('gem');
      burst(g, p.x, p.y, ['#4ff0c1', '#ffffff'], 10, 80, 2, 0.4);
      break;
    }
    case 'shield': {
      pl.shield = Math.min(pl.maxShield, pl.shield + GAME.shieldPickupCharges);
      floatText(g, p.x, p.y, 'SHIELD +' + GAME.shieldPickupCharges, '#5ab4ff');
      sfx('shield');
      break;
    }
    case 'heal': {
      const heal = Math.round(pl.maxHp * 0.3);
      pl.hp = Math.min(pl.maxHp, pl.hp + heal);
      floatText(g, p.x, p.y, '+' + heal + ' HP', '#80ff72');
      sfx('powerup');
      break;
    }
    case 'rapid': {
      pl.rapid = Math.max(pl.rapid, 9);
      floatText(g, p.x, p.y, 'RAPID FIRE!', '#ffe66d', 1.2);
      sfx('powerup');
      break;
    }
    case 'magnet': {
      g.magnetPulse = 0.55;
      for (const q of g.powerups) {
        if (q.type === 'coin' || q.type === 'gem') {
          const dx = pl.x - q.x;
          const dy = pl.y - q.y;
          const len = Math.hypot(dx, dy) || 1;
          q.vx += (dx / len) * 300;
          q.vy += (dy / len) * 300;
        }
      }
      floatText(g, p.x, p.y, 'MAGNET!', '#ff5d73');
      sfx('powerup');
      break;
    }
    case 'nuke': {
      g.runNuke = Math.min(3, g.runNuke + 1);
      floatText(g, p.x, p.y, 'NUKE +1', '#ff9f1c', 1.2);
      sfx('powerup');
      break;
    }
    default:
      break;
  }
}

// ------------------------------------------------------------
// Damage to player
// ------------------------------------------------------------
export function hitPlayer(g, dmg) {
  const p = g.player;
  if (!p || !p.alive || p.invuln > 0) return;

  // PHANTOM trait: phase cloak
  if (g.stats.planeId === 'phantom' && Math.random() < 0.15) {
    p.invuln = 0.35;
    floatText(g, p.x, p.y - 10, 'PHASE!', '#b388ff', 1.1);
    burst(g, p.x, p.y, ['#b388ff', '#ffffff'], 6, 90, 2, 0.3);
    sfx('shield');
    return;
  }
  // TITAN trait: reinforced hull
  if (g.stats.planeId === 'titan') dmg = Math.max(1, Math.round(dmg * 0.88 * 10) / 10);

  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 0.7;
    p.flash = 0.15;
    g.shake(3);
    burst(g, p.x, p.y, ['#5ab4ff', '#ffffff'], 12, 120, 2, 0.4);
    floatText(g, p.x, p.y - 8, 'SHIELD LOST', '#5ab4ff');
    sfx('shieldBreak');
    g.combo = 0;
    return;
  }

  p.hp -= dmg;
  p.invuln = 0.9;
  p.flash = 0.25;
  g.shake(6);
  g.hurtFlash = 0.35;
  burst(g, p.x, p.y, ['#ff5d73', '#ffffff'], 14, 130, 2, 0.45);
  g.addRing(p.x, p.y, '#ff5d73', 30, 2.2);
  sfx('hurt');
  buzz(55);
  g.combo = 0;

  if (p.hp <= 0) {
    p.hp = 0;
    p.alive = false;
    burst(g, p.x, p.y, ['#ff9f1c', '#ffe66d', '#ffffff', '#ff5d73'], 34, 160, 3, 0.8);
    sfx('bigExplode');
    g.shake(10);
    g.onPlayerDeath();
  }
}

export function useNuke(g) {
  if (g.runNuke <= 0 || g.mode !== 'play') return false;
  g.runNuke -= 1;
  g.nukeFlash = 0.8;
  g.shake(12);
  g.addRing(g.player.x, g.player.y - 56, '#ffe66d', 210, 3.0);
  g.hitStop = Math.max(g.hitStop, 0.1);
  sfx('nuke');
  for (const b of g.ebullets) b.dead = true;
  for (const e of g.enemies) {
    if (e.dead) continue;
    damageEnemy(g, e, GAME.nukeDamage);
  }
  burst(g, g.player.x, g.player.y - 60, ['#ffffff', '#ffe66d', '#ff9f1c'], 60, 240, 3, 1.0);
  floatText(g, g.player.x, g.player.y - 40, 'NUKE!', '#ff9f1c', 2);
  return true;
}
