// ============================================================
// SKY MAESTRO - User interface (all screens, HUD, modals)
// ============================================================
import {
  PLANES, PLANE_BY_ID, MODULE_BY_ID, PAINTS, UPGRADES, upgradeCost,
  BOOSTS, RARITY, SLOTS, FORGE, tierCost, tuneCost, scrapValue,
  rollBonus, BONUS_POOL, xpForLevel, MAX_LEVEL, SHOP,
} from './config.js';
import { computeStats, slotUnlocked } from './stats.js';
import {
  persist, addModule, removeModule, ownsModule, isBoostActive, buyBoost,
} from './save.js';
import { ensureFreshOffers, regenerateOffers, msToNextRefresh, formatCountdown } from './shop.js';
import { showRewardedAd, getUsername } from './sdk.js';
import { sfx, setSound, setMusic, startMusic, stopMusic } from './audio.js';
import { makeSpriteCanvas, drawSprite } from './sprites.js';

const $ = (id) => document.getElementById(id);

export class UI {
  constructor({ save, game, leaderboard }) {
    this.save = save;
    this.game = game;
    this.lb = leaderboard;
    this.currentScreen = 'scr-menu';
    this.shopTab = 'planes';
    this.forgeSlot = 'all';
    this.forgeSelected = null;
    this.bannerTimer = null;
    this.rankTimer = 0;
    this.boostSecond = -1;
    this.lastShieldSig = '';
    this.lastCoinStr = '';
  }

  // ==========================================================
  // Boot
  // ==========================================================
  init() {
    // apply saved settings
    setSound(this.save.settings.sound);
    setMusic(this.save.settings.music);

    // ---- global chrome ----
    document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', () => {
      sfx('click');
      this.showScreen('scr-menu');
    }));
    document.querySelectorAll('.coins-val').forEach((el) => { el.dataset.bind = 'coins'; });

    // ---- menu ----
    $('btn-play').addEventListener('click', () => { sfx('click'); this.game.startRun(); });
    $('btn-hangar').addEventListener('click', () => { sfx('click'); this.openHangar(); });
    $('btn-shop').addEventListener('click', () => { sfx('click'); this.openShop(); });
    $('btn-forge').addEventListener('click', () => { sfx('click'); this.openForge(); });
    $('btn-rank').addEventListener('click', () => { sfx('click'); this.openRank(); });
    $('btn-upgrades').addEventListener('click', () => { sfx('click'); this.openUpgrades(); });
    $('btn-help').addEventListener('click', () => { sfx('click'); this.showScreen('scr-help'); });
    $('btn-sound').addEventListener('click', () => this.toggleSound());
    $('btn-music').addEventListener('click', () => this.toggleMusic());

    // ---- hud ----
    $('btn-pause').addEventListener('click', () => { sfx('click'); this.game.pause(); });

    // ---- pause ----
    $('btn-resume').addEventListener('click', () => { sfx('click'); this.game.resume(); });
    $('btn-restart').addEventListener('click', () => { sfx('click'); this.game.restartRun(); });
    $('btn-pause-sound').addEventListener('click', () => this.toggleSound());
    $('btn-pause-music').addEventListener('click', () => this.toggleMusic());
    $('btn-quit').addEventListener('click', () => {
      sfx('click');
      $('scr-pause').classList.add('hidden');
      this.game.quitToMenu();
    });

    // ---- gameover ----
    $('btn-retry').addEventListener('click', () => { sfx('click'); this.game.startRun(); });
    $('btn-go-menu').addEventListener('click', () => {
      sfx('click');
      $('scr-gameover').classList.add('hidden');
      this.game.quitToMenu();
    });
    $('btn-revive').addEventListener('click', () => this.reviveWithAd());

    // ---- shop ----
    $('shop-tabs').querySelectorAll('.tab').forEach((t) => {
      t.addEventListener('click', () => {
        sfx('click');
        this.shopTab = t.dataset.tab;
        $('shop-tabs').querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
        this.renderShop();
      });
    });
    $('btn-instant-refresh').addEventListener('click', () => this.instantRefresh());

    // ---- forge ----
    $('forge-tabs').querySelectorAll('.tab').forEach((t) => {
      t.addEventListener('click', () => {
        sfx('click');
        this.forgeSlot = t.dataset.slot;
        $('forge-tabs').querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
        this.forgeSelected = null;
        this.renderForge();
      });
    });

    // ---- rank ----
    $('btn-callsign').addEventListener('click', () => this.editCallsign());

    // ---- modal backdrop click closes (no destructive action) ----
    $('modal').addEventListener('click', (e) => {
      if (e.target === $('modal')) this.hideModal();
    });

    // ---- shop refresh ticker ----
    this.refreshTimer = setInterval(() => this.tickShopClock(), 1000);

    // callsign from CrazyGames username
    const uname = getUsername();
    if (uname && this.save.callsign === 'ACE') {
      this.save.callsign = uname.replace(/[^A-Za-z0-9_\- ]/g, '').slice(0, 14).toUpperCase() || 'ACE';
    }

    this.refreshGlobal();
    this.showScreen('scr-menu');
    this.updateSoundLabels();
  }

  // ==========================================================
  // Screen management
  // ==========================================================
  showScreen(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.add('hidden'));
    $('scr-pause').classList.add('hidden');
    $('scr-gameover').classList.add('hidden');
    if (id) {
      const el = $(id);
      if (el) el.classList.remove('hidden');
    }
    this.currentScreen = id;
    this.refreshGlobal();
  }

  setHud(visible) {
    $('hud').classList.toggle('hidden', !visible);
    if (!visible) {
      $('boss-bar').classList.add('hidden');
      $('scr-pause').classList.add('hidden');
      $('scr-gameover').classList.add('hidden');
    }
  }

  refreshGlobal() {
    const coins = String(Math.floor(this.save.coins));
    if (coins !== this.lastCoinStr) {
      this.lastCoinStr = coins;
      document.querySelectorAll('.coins-val').forEach((el) => { el.textContent = coins; });
      $('menu-coins').textContent = coins;
      $('hud-coins').textContent = coins;
    }
    $('menu-level').textContent = this.save.level;
    const stats = computeStats(this.save);
    $('menu-power').textContent = stats.power;
    const rank = this.lb.getRank();
    $('menu-rank').textContent = '#' + rank;
    $('btn-sound').textContent = 'SOUND ' + (this.save.settings.sound ? 'ON' : 'OFF');
    $('btn-music').textContent = 'MUSIC ' + (this.save.settings.music ? 'ON' : 'OFF');
    $('btn-pause-sound').textContent = 'SOUND ' + (this.save.settings.sound ? 'ON' : 'OFF');
    $('btn-pause-music').textContent = 'MUSIC ' + (this.save.settings.music ? 'ON' : 'OFF');
  }

  toggleSound() {
    this.save.settings.sound = !this.save.settings.sound;
    setSound(this.save.settings.sound);
    if (this.save.settings.sound) sfx('click');
    persist(this.save);
    this.refreshGlobal();
  }

  toggleMusic() {
    this.save.settings.music = !this.save.settings.music;
    setMusic(this.save.settings.music);
    if (this.save.settings.music) { startMusic(); } else { stopMusic(); }
    persist(this.save);
    this.refreshGlobal();
  }

  updateSoundLabels() {
    this.refreshGlobal();
  }

  // ==========================================================
  // Game events
  // ==========================================================
  handleGameEvent(name, payload) {
    switch (name) {
      case 'runstart':
        this.setHud(true);
        this.showScreen(null);
        $('boss-bar').classList.add('hidden');
        break;
      case 'menu':
        this.setHud(false);
        this.showScreen('scr-menu');
        break;
      case 'wave':
        if (payload.boss) {
          this.banner('BOSS WAVE!', 'boss', 1800);
          $('boss-bar').classList.remove('hidden');
        } else {
          this.banner('WAVE ' + payload.wave, '', 1200);
        }
        break;
      case 'waveClear':
        this.banner('WAVE CLEAR', '', 900);
        break;
      case 'boss':
        if (payload.action === 'dead') $('boss-bar').classList.add('hidden');
        break;
      case 'levelup':
        this.banner('LEVEL ' + payload.level + '!', 'level', 1500);
        this.toast('LEVEL UP! +' + payload.reward + ' coins', 'gold');
        break;
      case 'maxlevel':
        this.banner('MAX LEVEL!', 'level', 2200);
        break;
      case 'pause':
        $('scr-pause').classList.remove('hidden');
        break;
      case 'resume':
        $('scr-pause').classList.add('hidden');
        break;
      case 'gameover':
        this.showGameOver(payload);
        break;
      case 'revive':
        $('scr-gameover').classList.add('hidden');
        this.toast('SHIP RESTORED - FLY, PILOT!', 'good');
        break;
      case 'tutorial':
        this.toast('DRAG TO MOVE - GUNS FIRE AUTOMATICALLY', 'good');
        setTimeout(() => this.toast('SHIELD ABSORBS 3 HITS - GRAB THE BLUE CORES', ''), 3200);
        setTimeout(() => this.toast('COLLECT COINS - UPGRADE IN HANGAR & SHOP', 'gold'), 6400);
        break;
      default:
        break;
    }
  }

  banner(text, cls = '', dur = 1400) {
    const el = $('run-banner');
    el.textContent = text;
    el.className = 'run-banner ' + cls;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { el.classList.add('hidden'); el.className = 'run-banner hidden'; }, dur);
  }

  // ==========================================================
  // HUD (called every frame)
  // ==========================================================
  updateHUD() {
    const g = this.game;
    const p = g.player;
    if (!p) return;

    const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    $('hp-fill').style.width = hpPct + '%';
    $('hp-fill').classList.toggle('low', hpPct < 30);
    $('hp-text').textContent = Math.ceil(p.hp) + '/' + p.maxHp;

    const sig = p.shield + '/' + p.maxShield;
    if (sig !== this.lastShieldSig) {
      this.lastShieldSig = sig;
      const wrap = $('shield-pips');
      wrap.innerHTML = '';
      for (let i = 0; i < p.maxShield; i++) {
        const pip = document.createElement('i');
        if (i >= p.shield) pip.className = 'empty';
        wrap.appendChild(pip);
      }
    }

    $('hud-level').textContent = this.save.level >= MAX_LEVEL ? 'MAX' : this.save.level;
    const need = xpForLevel(this.save.level);
    const pct = this.save.level >= MAX_LEVEL ? 100 : Math.min(100, (this.save.xp / need) * 100);
    $('xp-fill').style.width = pct + '%';

    $('wave-chip').textContent = 'WAVE ' + Math.max(1, g.wave);

    const coins = String(Math.floor(this.save.coins));
    if (coins !== this.lastCoinStr) {
      this.lastCoinStr = coins;
      $('hud-coins').textContent = coins;
      document.querySelectorAll('.coins-val').forEach((el) => { el.textContent = coins; });
      $('menu-coins').textContent = coins;
    }
    $('coin-2x').classList.toggle('hidden', !isBoostActive(this.save, 'coin2'));
    $('hud-score').textContent = g.score;

    // combo
    const combo = $('combo-chip');
    if (g.combo >= 2) {
      combo.classList.remove('hidden');
      combo.textContent = 'x' + g.combo;
    } else combo.classList.add('hidden');

    // nuke
    const nuke = $('nuke-chip');
    if (g.runNuke > 0 && g.mode === 'play') {
      nuke.classList.remove('hidden');
      nuke.querySelector('b').textContent = g.runNuke;
    } else nuke.classList.add('hidden');

    // boss bar
    const boss = g.getBoss();
    const bossBar = $('boss-bar');
    if (boss) {
      bossBar.classList.remove('hidden');
      $('boss-fill').style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';
    } else if (g.mode === 'play' && g.wave % 5 !== 0) {
      bossBar.classList.add('hidden');
    }

    // boost chips (1s resolution)
    const sec = Math.floor(Date.now() / 1000);
    if (sec !== this.boostSecond) {
      this.boostSecond = sec;
      this.renderBoostHud();
      // menu chips (rank may shift)
      if (this.currentScreen === 'scr-menu') this.refreshGlobal();
      if (this.currentScreen === 'scr-rank') this.renderRank(true);
      if (this.currentScreen === 'scr-shop') this.tickShopClock();
    }
  }

  renderBoostHud() {
    const wrap = $('boost-hud');
    const parts = [];
    for (const id of ['exp2', 'coin2']) {
      const until = this.save.boosts[id] || 0;
      if (until > Date.now()) {
        const left = Math.ceil((until - Date.now()) / 1000);
        const m = Math.floor(left / 60);
        const s = left % 60;
        parts.push(`<div class="boost-chip ${id === 'coin2' ? 'coin' : ''}">${BOOSTS[id].name} ${m}:${String(s).padStart(2, '0')}</div>`);
      }
    }
    const html = parts.join('');
    if (wrap.dataset.sig !== html) {
      wrap.dataset.sig = html;
      wrap.innerHTML = html;
    }
  }

  // ==========================================================
  // Game over
  // ==========================================================
  showGameOver(p) {
    $('go-title').textContent = p.revived ? 'RUN COMPLETE' : 'SHIP DESTROYED';
    $('go-stats').innerHTML = `
      <div class="go-stat">WAVE<b>${p.wave}</b></div>
      <div class="go-stat">KILLS<b>${p.kills}</b></div>
      <div class="go-stat gold">COINS<b>+${p.coins}</b></div>
      <div class="go-stat violet">XP<b>+${p.xp}</b></div>
      <div class="go-stat">SCORE<b>${p.score}</b></div>
      <div class="go-stat violet">LEVELS<b>+${p.levels}</b></div>`;
    const lv = $('go-levels');
    if (p.levels > 0) {
      lv.classList.remove('hidden');
      lv.textContent = 'LEVEL UP x' + p.levels + '!';
    } else lv.classList.add('hidden');

    const reviveBtn = $('btn-revive');
    reviveBtn.classList.toggle('hidden', !p.canRevive);
    $('scr-gameover').classList.remove('hidden');
  }

  async reviveWithAd() {
    const btn = $('btn-revive');
    btn.disabled = true;
    btn.textContent = 'LOADING AD...';
    const ok = await showRewardedAd();
    btn.disabled = false;
    btn.textContent = 'WATCH AD · REVIVE';
    if (ok) {
      this.game.revive();
    } else {
      this.toast('AD NOT READY - TRY AGAIN', 'bad');
    }
  }

  // ==========================================================
  // Toast & modal
  // ==========================================================
  toast(msg, cls = '') {
    const wrap = $('toasts');
    while (wrap.children.length >= 5) wrap.removeChild(wrap.firstChild);
    const t = document.createElement('div');
    t.className = 'toast ' + cls;
    t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 260);
    }, 2400);
  }

  showModal({ title, body = '', actions = [] }) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = body;
    const wrap = $('modal-actions');
    wrap.innerHTML = '';
    for (const a of actions) {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.cls || '');
      b.textContent = a.label;
      b.addEventListener('click', () => {
        sfx('click');
        this.hideModal();
        if (a.onClick) a.onClick();
      });
      wrap.appendChild(b);
    }
    $('modal').classList.remove('hidden');
  }

  hideModal() {
    $('modal').classList.add('hidden');
  }

  confirm(title, body, okLabel = 'CONFIRM', cls = 'primary') {
    return new Promise((resolve) => {
      $('modal-title').textContent = title;
      $('modal-body').innerHTML = body;
      const wrap = $('modal-actions');
      wrap.innerHTML = '';
      const cancel = document.createElement('button');
      cancel.className = 'btn';
      cancel.textContent = 'CANCEL';
      cancel.addEventListener('click', () => { this.hideModal(); resolve(false); });
      const ok = document.createElement('button');
      ok.className = 'btn ' + cls;
      ok.textContent = okLabel;
      ok.addEventListener('click', () => { sfx('click'); this.hideModal(); resolve(true); });
      wrap.appendChild(cancel);
      wrap.appendChild(ok);
      $('modal').classList.remove('hidden');
    });
  }

  // ==========================================================
  // HANGAR
  // ==========================================================
  openHangar() {
    this.showScreen('scr-hangar');
    this.renderHangar();
  }

  renderHangar() {
    const save = this.save;

    // ---- plane list ----
    const list = $('plane-list');
    list.innerHTML = '';
    for (const plane of PLANES) {
      const owned = save.planes.includes(plane.id);
      if (!owned) continue;
      const row = document.createElement('button');
      row.className = 'plane-row' + (save.selectedPlane === plane.id ? ' active' : '');
      const mini = makeSpriteCanvas(plane.sprite, 2, { '1': plane.colors[0], '2': plane.colors[1] });
      row.appendChild(mini);
      const info = document.createElement('div');
      info.innerHTML = `<div class="p-name">${plane.name}</div><div class="p-sub">HP ${plane.hp} · SPD ${plane.speed} · DMG ${plane.dmg}</div><div class="p-trait" title="${plane.trait ? plane.trait.desc : ''}">★ ${plane.trait ? plane.trait.name : ''}</div>`;
      row.appendChild(info);
      const pw = document.createElement('span');
      pw.className = 'p-power';
      pw.textContent = computeStats({ ...save, selectedPlane: plane.id }).power;
      row.appendChild(pw);
      row.addEventListener('click', () => {
        sfx('click');
        save.selectedPlane = plane.id;
        if (!save.paintSel[plane.id]) save.paintSel[plane.id] = 0;
        if (!save.paints[plane.id]) save.paints[plane.id] = [0];
        persist(save);
        this.game.refreshStats();
        this.renderHangar();
      });
      list.appendChild(row);
    }

    // ---- preview ----
    const plane = PLANE_BY_ID[save.selectedPlane] || PLANES[0];
    const pid = save.paintSel[plane.id] || 0;
    const paint = PAINTS.find((x) => x.id === pid);
    const colors = (paint && paint.colors) || plane.colors;
    const cv = $('plane-preview');
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawSprite(ctx, plane.sprite, cv.width / 2, cv.height / 2, {
      pal: { '1': colors[0], '2': colors[1] }, scale: 5,
    });
    $('plane-name').textContent = plane.name;
    $('plane-desc').textContent = plane.desc;
    const traitLine = $('plane-trait');
    if (traitLine && plane.trait) {
      traitLine.textContent = '★ ' + plane.trait.name + ' — ' + plane.trait.desc;
    }

    // ---- paints ----
    const paintRow = $('paint-row');
    paintRow.innerHTML = '';
    const ownedPaints = save.paints[plane.id] || [0];
    for (const p of PAINTS) {
      const wrap = document.createElement('div');
      const owned = ownedPaints.includes(p.id);
      const sw = document.createElement('div');
      const c1 = (p.colors || plane.colors)[0];
      const c2 = (p.colors || plane.colors)[1];
      sw.className = 'paint-swatch' + (pid === p.id ? ' active' : '') + (owned ? '' : ' locked');
      sw.style.background = `linear-gradient(135deg, ${c1} 50%, ${c2} 50%)`;
      sw.title = p.name;
      sw.addEventListener('click', async () => {
        if (owned) {
          sfx('click');
          save.paintSel[plane.id] = p.id;
          persist(save);
          this.renderHangar();
        } else {
          const ok = await this.confirm(
            'BUY PAINT',
            `<div class="center"><b>${p.name}</b><br><span style="color:#ffd166">${p.price} coins</span></div>`,
            'BUY', 'gold');
          if (!ok) return;
          if (save.coins < p.price) { this.toast('NOT ENOUGH COINS', 'bad'); sfx('error'); return; }
          save.coins -= p.price;
          ownedPaints.push(p.id);
          save.paintSel[plane.id] = p.id;
          persist(save);
          sfx('buy');
          this.toast('PAINT UNLOCKED: ' + p.name, 'good');
          this.refreshGlobal();
          this.renderHangar();
        }
      });
      wrap.appendChild(sw);
      const lbl = document.createElement('div');
      lbl.className = 'paint-price';
      lbl.textContent = owned ? p.name : p.price + 'c';
      wrap.appendChild(lbl);
      paintRow.appendChild(wrap);
    }

    // ---- stats bars ----
    const st = computeStats(save);
    const bars = [
      ['HULL', st.hp, 420, ''],
      ['SPEED', st.speed, 460, ''],
      ['RATE', st.rate, 9, '/s'],
      ['DAMAGE', st.dmg, 46, ''],
      ['SHIELD', st.shield, 6, ''],
      ['MAGNET', st.magnet, 320, ''],
      ['DPS', st.dps, 60, ''],
    ];
    $('stat-bars').innerHTML = bars.map(([lbl, val, max, unit]) => `
      <div class="bar-row">
        <span class="lbl">${lbl}</span>
        <div class="track"><div class="fill" style="width:${Math.min(100, (val / max) * 100)}%"></div></div>
        <span class="val">${val}${unit}</span>
      </div>`).join('');
    $('hangar-power').textContent = st.power;

    // ---- module slots ----
    const slots = $('module-slots');
    slots.innerHTML = '';
    for (const slot of SLOTS) {
      const unlocked = slotUnlocked(save, slot.id);
      const btn = document.createElement('button');
      btn.className = 'slot' + (unlocked ? '' : ' locked');
      const uid = save.equip[slot.id];
      const mod = uid ? save.modules.find((m) => m.uid === uid) : null;
      const def = mod ? MODULE_BY_ID[mod.id] : null;
      const icon = def ? 'ic_' + slot.id : 'ic_' + slot.id;
      btn.appendChild(makeSpriteCanvas(icon, 2));
      const info = document.createElement('div');
      if (!unlocked) {
        info.innerHTML = `<div class="s-label">${slot.name}</div><div class="s-name">UNLOCKS LV ${slot.unlockLevel}</div>`;
      } else if (def) {
        info.innerHTML = `<div class="s-label">${slot.name}</div><div class="s-name">${def.name}</div>`;
      } else {
        info.innerHTML = `<div class="s-label">${slot.name}</div><div class="s-name empty">EMPTY - TAP TO EQUIP</div>`;
      }
      btn.appendChild(info);
      const stars = document.createElement('span');
      stars.className = 'stars';
      stars.textContent = mod ? '★'.repeat(mod.tier) : '';
      btn.appendChild(stars);
      if (unlocked) {
        btn.addEventListener('click', () => { sfx('click'); this.openPicker(slot.id); });
      }
      slots.appendChild(btn);
    }
  }

  openPicker(slotId) {
    const slot = SLOTS.find((s) => s.id === slotId);
    const owned = this.save.modules.filter((m) => (MODULE_BY_ID[m.id] || {}).slot === slotId);
    const equipped = this.save.equip[slotId];
    let html = '<div class="pick-list">';
    if (owned.length === 0) {
      html += `<div class="center dim" style="padding:14px">NO ${slot.name} MODULES YET.<br>BUY SOME IN THE SHOP!</div>`;
    }
    for (const m of owned) {
      const def = MODULE_BY_ID[m.id];
      html += `<button class="pick-item ${m.uid === equipped ? 'equipped' : ''}" data-uid="${m.uid}">
        <span class="stars">${'★'.repeat(m.tier)}</span>
        <div><div class="pk-name">${def.name}</div>
        <div class="pk-sub">${RARITY[def.rarity].name}${m.bonus ? ' · +' + this.bonusLabel(m.bonus) : ''}</div></div>
      </button>`;
    }
    if (equipped) {
      html += `<button class="pick-item" data-uid=""><div><div class="pk-name">UNEQUIP</div><div class="pk-sub">Go back to stock weapon</div></div></button>`;
    }
    html += '</div>';
    this.showModal({ title: 'EQUIP ' + slot.name, body: html });
    $('modal-body').querySelectorAll('.pick-item').forEach((el) => {
      el.addEventListener('click', () => {
        const uid = el.dataset.uid || null;
        this.save.equip[slotId] = uid;
        persist(this.save);
        this.game.refreshStats();
        this.hideModal();
        sfx('buy');
        this.toast(uid ? 'MODULE EQUIPPED' : 'MODULE UNEQUIPPED', 'good');
        this.renderHangar();
      });
    });
  }

  bonusLabel(b) {
    const info = BONUS_POOL.find((x) => x.key === b.key);
    if (!info) return b.key;
    if (info.kind === 'pct') return info.label + ' +' + Math.round(b.val * 100) + '%';
    return info.label + ' +' + b.val;
  }

  // ==========================================================
  // SHOP
  // ==========================================================
  openShop() {
    ensureFreshOffers(this.save);
    this.showScreen('scr-shop');
    this.renderShop();
    this.tickShopClock();
  }

  tickShopClock() {
    if (this.currentScreen !== 'scr-shop') return;
    const before = this.save.shop.hour;
    const fresh = ensureFreshOffers(this.save);
    if (fresh && before !== -1) {
      this.toast('NEW HOUR, NEW STOCK!', 'gold');
      this.renderShop();
      persist(this.save);
    }
    $('shop-timer').textContent = 'REFRESH IN ' + formatCountdown(msToNextRefresh());
    $('btn-instant-refresh').textContent = 'REFRESH NOW (' + SHOP.instantCost + ')';
  }

  instantRefresh() {
    if (this.save.coins < SHOP.instantCost) {
      this.toast('NOT ENOUGH COINS', 'bad');
      sfx('error');
      return;
    }
    this.save.coins -= SHOP.instantCost;
    regenerateOffers(this.save);
    persist(this.save);
    sfx('buy');
    this.toast('STOCK REFRESHED!', 'good');
    this.refreshGlobal();
    this.renderShop();
    this.tickShopClock();
  }

  renderShop() {
    const grid = $('shop-grid');
    grid.innerHTML = '';
    if (this.shopTab === 'planes') this.renderShopPlanes(grid);
    else if (this.shopTab === 'modules') this.renderShopModules(grid);
    else this.renderShopBoosts(grid);
    this.tickShopClock();
  }

  renderShopPlanes(grid) {
    const ids = this.save.shop.planes || [];
    if (ids.length === 0) {
      grid.innerHTML = '<div class="empty-note">ALL PLANES OWNED - YOU ARE A FLEET ACE!</div>';
      return;
    }
    for (const id of ids) {
      const plane = PLANE_BY_ID[id];
      if (!plane) continue;
      const owned = this.save.planes.includes(id);
      const locked = this.save.level < plane.unlockLevel;
      const card = document.createElement('div');
      card.className = 'card' + (owned ? ' owned' : '') + (locked ? ' locked' : '');
      const stats = computeStats({ ...this.save, selectedPlane: id });
      card.innerHTML = `
        <div class="rarity" style="background:${owned ? '#5ee0a0' : '#ffd166'}"></div>
        <h4>${plane.name}</h4>
        <div class="preview-box"></div>
        <div class="desc">${plane.desc}</div>
        <div class="trait-chip" title="${plane.trait ? plane.trait.desc : ''}">★ ${plane.trait ? plane.trait.name : ''} · ${plane.trait ? plane.trait.desc : ''}</div>
        <div class="mini-stats">
          <span>HULL <b>${plane.hp}</b> · SPEED <b>${plane.speed}</b></span>
          <span>DAMAGE <b>${plane.dmg}</b> · RATE <b>${plane.rate}/s</b></span>
          <span>SHIELD <b>${plane.shield}</b> · POWER <b>${stats.power}</b></span>
        </div>`;
      card.querySelector('.preview-box').appendChild(
        makeSpriteCanvas(plane.sprite, 4, { '1': plane.colors[0], '2': plane.colors[1] }));
      const row = document.createElement('div');
      row.className = 'price-row';
      if (owned) {
        row.innerHTML = '<div class="lock-note" style="color:#5ee0a0;border-color:#5ee0a0">OWNED</div>';
      } else if (locked) {
        row.innerHTML = `<div class="lock-note">UNLOCKS AT LEVEL ${plane.unlockLevel}</div>`;
      } else {
        row.innerHTML = `<span class="price"><i class="coin-ico"></i>${plane.price}</span>`;
        const buy = document.createElement('button');
        buy.className = 'btn primary small';
        buy.textContent = 'BUY';
        buy.addEventListener('click', () => this.buyPlane(plane));
        row.appendChild(buy);
      }
      card.appendChild(row);
      grid.appendChild(card);
    }
  }

  async buyPlane(plane) {
    if (this.save.planes.includes(plane.id)) return;
    if (this.save.level < plane.unlockLevel) { this.toast('LEVEL TOO LOW', 'bad'); return; }
    if (this.save.coins < plane.price) { this.toast('NOT ENOUGH COINS', 'bad'); sfx('error'); return; }
    const ok = await this.confirm('BUY ' + plane.name,
      `<div class="center">Unlock <b>${plane.name}</b> for <span style="color:#ffd166">${plane.price} coins</span>?</div>`,
      'BUY', 'gold');
    if (!ok) return;
    if (this.save.coins < plane.price) { this.toast('NOT ENOUGH COINS', 'bad'); return; }
    this.save.coins -= plane.price;
    this.save.planes.push(plane.id);
    this.save.paintSel[plane.id] = 0;
    this.save.paints[plane.id] = [0];
    persist(this.save);
    sfx('buy');
    this.toast('PLANE UNLOCKED: ' + plane.name, 'good');
    this.refreshGlobal();
    this.renderShop();
  }

  renderShopModules(grid) {
    const offers = this.save.shop.modules || [];
    if (offers.length === 0) {
      grid.innerHTML = '<div class="empty-note">ALL MODULES OWNED - FORGE THEM TO 5 STARS!</div>';
      return;
    }
    for (const offer of offers) {
      const def = MODULE_BY_ID[offer.id];
      if (!def) continue;
      const owned = ownsModule(this.save, def.id);
      const card = document.createElement('div');
      card.className = 'card' + (owned ? ' owned' : '');
      const r = RARITY[def.rarity];
      card.innerHTML = `
        <div class="rarity" style="background:${r.color}"></div>
        <h4 style="color:${r.color}">${def.name}</h4>
        <div class="preview-box"></div>
        <div class="rarity-tag" style="color:${r.color}">${r.name} · ${def.slot.toUpperCase()}</div>
        <div class="desc">${def.desc}</div>
        <div class="mini-stats">${this.moduleStatLines(def)}</div>`;
      card.querySelector('.preview-box').appendChild(makeSpriteCanvas('ic_' + def.slot, 4));
      const row = document.createElement('div');
      row.className = 'price-row';
      if (owned) {
        row.innerHTML = '<div class="lock-note" style="color:#5ee0a0;border-color:#5ee0a0">OWNED</div>';
      } else {
        row.innerHTML = `<span class="price"><i class="coin-ico"></i>${offer.price}</span>`;
        const buy = document.createElement('button');
        buy.className = 'btn primary small';
        buy.textContent = 'BUY';
        buy.addEventListener('click', () => this.buyModule(def, offer.price));
        row.appendChild(buy);
      }
      card.appendChild(row);
      grid.appendChild(card);
    }
  }

  moduleStatLines(def) {
    const st = def.stats;
    const out = [];
    if (st.proj) {
      out.push(`PATTERN <b>${st.proj.toUpperCase()}</b>`);
      out.push(`DMG x<b>${st.dmgMult}</b> · RATE x<b>${st.rateMult}</b>`);
    }
    if (st.hp) out.push(`HULL <b>+${st.hp}</b>`);
    if (st.speed) out.push(`SPEED <b>+${st.speed}</b>`);
    if (st.rate) out.push(`RATE <b>+${st.rate}/s</b>`);
    if (st.dmg) out.push(`DAMAGE <b>+${st.dmg}</b>`);
    if (st.shield) out.push(`SHIELD <b>+${st.shield}</b>`);
    if (st.magnet) out.push(`MAGNET <b>+${st.magnet}</b>`);
    if (st.coin) out.push(`COINS <b>+${Math.round(st.coin * 100)}%</b>`);
    if (st.exp) out.push(`XP <b>+${Math.round(st.exp * 100)}%</b>`);
    return out.map((l) => `<span>${l}</span>`).join('');
  }

  async buyModule(def, price) {
    if (ownsModule(this.save, def.id)) return;
    if (this.save.coins < price) { this.toast('NOT ENOUGH COINS', 'bad'); sfx('error'); return; }
    const ok = await this.confirm('BUY ' + def.name,
      `<div class="center">Buy <b>${def.name}</b> for <span style="color:#ffd166">${price} coins</span>?</div>`,
      'BUY', 'gold');
    if (!ok) return;
    if (this.save.coins < price) { this.toast('NOT ENOUGH COINS', 'bad'); return; }
    this.save.coins -= price;
    addModule(this.save, def);
    persist(this.save);
    sfx('buy');
    this.toast('MODULE ACQUIRED: ' + def.name, 'good');
    this.refreshGlobal();
    this.renderShop();
  }

  renderShopBoosts(grid) {
    for (const id of ['exp2', 'coin2']) {
      const b = BOOSTS[id];
      const until = this.save.boosts[id] || 0;
      const active = until > Date.now();
      const left = active ? Math.ceil((until - Date.now()) / 1000) : 0;
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="rarity" style="background:${id === 'coin2' ? '#ffd166' : '#b388ff'}"></div>
        <h4 style="color:${id === 'coin2' ? '#ffd166' : '#b388ff'}">${b.name}</h4>
        <div class="preview-box"><div style="font-size:34px;color:${id === 'coin2' ? '#ffd166' : '#b388ff'}">2X</div></div>
        <div class="desc">${b.desc}</div>
        <div class="mini-stats">
          <span>DURATION <b>${b.duration / 60} MIN</b></span>
          <span>MAX STACK <b>2 HOURS</b></span>
          ${active ? `<span class="active-note">ACTIVE: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} LEFT</span>` : ''}
        </div>`;
      const row = document.createElement('div');
      row.className = 'price-row';
      row.innerHTML = `<span class="price"><i class="coin-ico"></i>${b.price}</span>`;
      const buy = document.createElement('button');
      buy.className = 'btn primary small';
      buy.textContent = active ? 'EXTEND' : 'BUY';
      buy.addEventListener('click', () => this.buyBoostAction(b));
      row.appendChild(buy);
      card.appendChild(row);
      grid.appendChild(card);
    }
  }

  async buyBoostAction(b) {
    if (this.save.coins < b.price) { this.toast('NOT ENOUGH COINS', 'bad'); sfx('error'); return; }
    const ok = await this.confirm('BUY ' + b.name,
      `<div class="center">Activate <b>${b.name}</b> for <span style="color:#ffd166">${b.price} coins</span>?</div>`,
      'BUY', 'gold');
    if (!ok) return;
    if (this.save.coins < b.price) { this.toast('NOT ENOUGH COINS', 'bad'); return; }
    this.save.coins -= b.price;
    buyBoost(this.save, b);
    persist(this.save);
    sfx('buy');
    this.toast(b.name + ' ACTIVE!', 'gold');
    this.refreshGlobal();
    this.renderShop();
  }

  // ==========================================================
  // FORGE
  // ==========================================================
  openForge() {
    this.showScreen('scr-forge');
    this.forgeSelected = null;
    this.renderForge();
  }

  renderForge() {
    const list = $('forge-list');
    const detail = $('forge-detail');
    const mods = this.save.modules.filter((m) => {
      const def = MODULE_BY_ID[m.id];
      return def && (this.forgeSlot === 'all' || def.slot === this.forgeSlot);
    });

    list.innerHTML = '';
    if (mods.length === 0) {
      list.innerHTML = '<div class="empty-note">NO MODULES YET - RAID THE SHOP, PILOT!</div>';
    }
    for (const m of mods) {
      const def = MODULE_BY_ID[m.id];
      const btn = document.createElement('button');
      btn.className = 'forge-item' + (this.forgeSelected === m.uid ? ' active' : '');
      btn.appendChild(makeSpriteCanvas('ic_' + def.slot, 2));
      const info = document.createElement('div');
      info.innerHTML = `<div class="f-name">${def.name}</div><div class="f-sub">${RARITY[def.rarity].name} · ${def.slot.toUpperCase()}</div>`;
      btn.appendChild(info);
      const stars = document.createElement('span');
      stars.className = 'stars';
      stars.textContent = '★'.repeat(m.tier);
      btn.appendChild(stars);
      btn.addEventListener('click', () => {
        sfx('click');
        this.forgeSelected = m.uid;
        this.renderForge();
      });
      list.appendChild(btn);
    }

    const m = this.save.modules.find((x) => x.uid === this.forgeSelected);
    if (!m) {
      detail.innerHTML = '<div class="empty-note">SELECT A MODULE TO UPGRADE,<br>TUNE OR SCRAP.</div>';
      return;
    }
    this.renderForgeDetail(m);
  }

  renderForgeDetail(m) {
    const def = MODULE_BY_ID[m.id];
    const r = RARITY[def.rarity];
    const el = $('forge-detail');
    const tierMul = 1 + 0.15 * (m.tier - 1);
    const nextMul = m.tier < FORGE.maxTier ? 1 + 0.15 * m.tier : null;

    const lines = [];
    const st = def.stats;
    const fmtPct = (v) => Math.round(v * tierMul * 100) + '%';
    const fmtNextPct = (v) => Math.round(v * nextMul * 100) + '%';
    const cmp = (label, cur, next, isPct) => {
      lines.push(`<div class="line"><span>${label}</span><span>${isPct ? '+' + cur : '+' + cur}${next ? ` <span class="next">→ +${next}</span>` : ''}</span></div>`);
    };

    if (st.proj) {
      lines.push(`<div class="line"><span>PATTERN</span><span>${st.proj.toUpperCase()}</span></div>`);
      lines.push(`<div class="line"><span>DMG MULTIPLIER</span><span>x${(st.dmgMult * tierMul).toFixed(2)}${nextMul ? ` <span class="next">→ x${(st.dmgMult * nextMul).toFixed(2)}</span>` : ''}</span></div>`);
      lines.push(`<div class="line"><span>RATE MULTIPLIER</span><span>x${(st.rateMult * tierMul).toFixed(2)}${nextMul ? ` <span class="next">→ x${(st.rateMult * nextMul).toFixed(2)}</span>` : ''}</span></div>`);
    }
    if (st.hp) cmp('HULL', Math.round(st.hp * tierMul), nextMul ? Math.round(st.hp * nextMul) : 0, false);
    if (st.speed) cmp('SPEED', Math.round(st.speed * tierMul), nextMul ? Math.round(st.speed * nextMul) : 0, false);
    if (st.rate) cmp('FIRE RATE', (st.rate * tierMul).toFixed(2), nextMul ? (st.rate * nextMul).toFixed(2) : 0, false);
    if (st.dmg) cmp('DAMAGE', Math.round(st.dmg * tierMul), nextMul ? Math.round(st.dmg * nextMul) : 0, false);
    if (st.shield) cmp('SHIELD', Math.round(st.shield * tierMul), nextMul ? Math.round(st.shield * nextMul) : 0, false);
    if (st.magnet) cmp('MAGNET', Math.round(st.magnet * tierMul), nextMul ? Math.round(st.magnet * nextMul) : 0, false);
    if (st.coin) cmp('COIN FIND', fmtPct(st.coin), nextMul ? fmtNextPct(st.coin) : 0, true);
    if (st.exp) cmp('XP FIND', fmtPct(st.exp), nextMul ? fmtNextPct(st.exp) : 0, true);

    const maxed = m.tier >= FORGE.maxTier;
    const upCost = maxed ? 0 : tierCost(def, m.tier);
    const tCost = tuneCost(def, m.tuneCount || 0);
    const scrap = scrapValue(def, m.tier);

    el.innerHTML = `
      <h3 style="color:${r.color}">${def.name}</h3>
      <div class="rarity-tag" style="color:${r.color}">${r.name} · ${def.slot.toUpperCase()}</div>
      <div class="stars-big">${'★'.repeat(m.tier)}<span style="color:#2b3f6e">${'★'.repeat(FORGE.maxTier - m.tier)}</span></div>
      <div class="desc dim" style="font-size:10px;line-height:1.6">${def.desc}</div>
      <div class="section-label">STATS ${maxed ? '(MAX TIER)' : '(CURRENT → NEXT)'}</div>
      <div class="stat-compare">${lines.join('')}</div>
      <div class="bonus-line">
        <span>${m.bonus ? 'BONUS: ' + this.bonusLabel(m.bonus) : 'NO TUNED BONUS YET'}</span>
        <button class="btn tiny" id="btn-tune" ${this.save.coins < tCost ? 'disabled' : ''}>TUNE ${tCost}c</button>
      </div>
      <div class="forge-actions">
        <button class="btn primary" id="btn-upgrade" ${maxed || this.save.coins < upCost ? 'disabled' : ''}>
          ${maxed ? 'MAX TIER REACHED' : 'UPGRADE TO ★' + (m.tier + 1) + ' - ' + upCost + 'c'}
        </button>
        <button class="btn danger" id="btn-scrap">SCRAP FOR ${scrap}c</button>
      </div>
      <div class="forge-hint">TUNE re-rolls a random bonus stat (cost grows each time).<br>SCRAP refunds part of the value and returns the slot.</div>`;

    $('btn-upgrade').addEventListener('click', () => this.forgeUpgrade(m));
    $('btn-tune').addEventListener('click', () => this.forgeTune(m));
    $('btn-scrap').addEventListener('click', () => this.forgeScrap(m));
  }

  async forgeUpgrade(m) {
    const def = MODULE_BY_ID[m.id];
    if (m.tier >= FORGE.maxTier) return;
    const cost = tierCost(def, m.tier);
    if (this.save.coins < cost) { this.toast('NOT ENOUGH COINS', 'bad'); sfx('error'); return; }
    const ok = await this.confirm('FORGE UPGRADE',
      `<div class="center">Upgrade <b>${def.name}</b> to <span style="color:#ffd166">★${m.tier + 1}</span>?<br>
       <span style="color:#ffd166">${cost} coins</span></div>`, 'UPGRADE', 'primary');
    if (!ok) return;
    if (this.save.coins < cost) { this.toast('NOT ENOUGH COINS', 'bad'); return; }
    this.save.coins -= cost;
    m.tier += 1;
    persist(this.save);
    this.game.refreshStats();
    sfx('buy');
    this.toast(def.name + ' → ★' + m.tier + '!', 'gold');
    this.refreshGlobal();
    this.renderForge();
  }

  async forgeTune(m) {
    const def = MODULE_BY_ID[m.id];
    const cost = tuneCost(def, m.tuneCount || 0);
    if (this.save.coins < cost) { this.toast('NOT ENOUGH COINS', 'bad'); sfx('error'); return; }
    const ok = await this.confirm('TUNE BONUS',
      `<div class="center">Re-roll a custom bonus stat on <b>${def.name}</b>?<br>
       <span style="color:#ffd166">${cost} coins</span><br>
       <span class="dim">Pool: ${BONUS_POOL.map((b) => b.label).join(', ')}</span></div>`, 'TUNE', 'primary');
    if (!ok) return;
    if (this.save.coins < cost) { this.toast('NOT ENOUGH COINS', 'bad'); return; }
    this.save.coins -= cost;
    m.bonus = rollBonus();
    m.tuneCount = (m.tuneCount || 0) + 1;
    persist(this.save);
    this.game.refreshStats();
    sfx('powerup');
    this.toast('TUNED: +' + this.bonusLabel(m.bonus), 'gold');
    this.refreshGlobal();
    this.renderForge();
  }

  async forgeScrap(m) {
    const def = MODULE_BY_ID[m.id];
    const refund = scrapValue(def, m.tier);
    const ok = await this.confirm('SCRAP MODULE',
      `<div class="center">Scrap <b>${def.name}</b> for <span style="color:#ffd166">${refund} coins</span>?<br>
       <span class="dim">This cannot be undone.</span></div>`, 'SCRAP', 'danger');
    if (!ok) return;
    this.save.coins += refund;
    removeModule(this.save, m.uid);
    if (this.forgeSelected === m.uid) this.forgeSelected = null;
    persist(this.save);
    this.game.refreshStats();
    sfx('buy');
    this.toast('SCRAPPED +' + refund + ' coins', 'good');
    this.refreshGlobal();
    this.renderForge();
  }

  // ==========================================================
  // RANK
  // ==========================================================
  openRank() {
    this.showScreen('scr-rank');
    this.lb.pullRemote();
    this.renderRank(true);
  }

  renderRank(force = false) {
    const board = this.lb.getBoard(20);
    const save = this.save;

    $('my-rank').textContent = '#' + board.myRank;
    $('rank-total').textContent = 'of ' + board.total;
    $('rank-my-level').textContent = save.level;
    $('rank-my-power').textContent = computeStats(save).power;
    $('rank-best').textContent = save.rank.best != null ? '#' + save.rank.best : '#-';
    const need = xpForLevel(save.level);
    const pct = save.level >= MAX_LEVEL ? 100 : Math.min(100, (save.xp / need) * 100);
    $('rank-xp-fill').style.width = pct + '%';
    $('rank-xp-caption').textContent = save.level >= MAX_LEVEL
      ? 'MAX LEVEL REACHED'
      : `${Math.floor(save.xp)} / ${need} XP TO LV ${save.level + 1}`;
    $('btn-callsign').innerHTML = save.callsign + ' &#9998;';

    const rows = board.top.map((r, i) => {
      const pos = i + 1;
      const cls = r.isMe ? 'me' : pos === 1 ? 'top1' : pos === 2 ? 'top2' : pos === 3 ? 'top3' : '';
      const crown = pos === 1 ? '👑 ' : '';
      return `<div class="rank-row ${cls}">
        <span class="pos">${pos === 1 ? '1ST' : pos === 2 ? '2ND' : pos === 3 ? '3RD' : '#' + pos}</span>
        <span class="who">${crown}${this.escapeHtml(r.name)}${r.isMe ? ' (YOU)' : ''}</span>
        <span class="lv">LV ${r.level}</span>
      </div>`;
    }).join('');

    const wrap = $('rank-rows');
    const sig = rows + '|' + board.myRank;
    if (force || wrap.dataset.sig !== sig) {
      wrap.dataset.sig = sig;
      wrap.innerHTML = rows;
    }
    // record best rank
    const newBest = this.lb.recordBestRank();
    if (newBest !== null) persist(save);
  }

  escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  editCallsign() {
    this.showModal({
      title: 'CALLSIGN',
      body: `<div class="center">
        <input id="callsign-input" maxlength="14" value="${this.escapeHtml(this.save.callsign)}"
          style="width:100%;font-family:inherit;font-size:16px;letter-spacing:3px;text-align:center;
          background:#0a1128;border:2px solid #2b3f6e;color:#4ff0c1;padding:10px;outline:none;text-transform:uppercase;">
        <div class="dim" style="font-size:10px;margin-top:8px">Shown on the real-time leaderboard.</div>
      </div>`,
      actions: [
        { label: 'CANCEL', cls: '', onClick: () => {} },
        {
          label: 'SAVE', cls: 'primary', onClick: () => {},
        },
      ],
    });
    // custom save handler (modal auto-closes on action, so read before close)
    const input = $('callsign-input');
    const okBtn = $('modal-actions').lastChild;
    okBtn.replaceWith(okBtn.cloneNode(true));
    const fresh = $('modal-actions').lastChild;
    fresh.addEventListener('click', () => {
      const v = (input.value || '').replace(/[^A-Za-z0-9_\- ]/g, '').trim().toUpperCase().slice(0, 14);
      if (v) {
        this.save.callsign = v;
        persist(this.save);
        this.toast('CALLSIGN SET: ' + v, 'good');
        this.renderRank(true);
      }
      this.hideModal();
    });
  }

  // ==========================================================
  // UPGRADES
  // ==========================================================
  openUpgrades() {
    this.showScreen('scr-upgrades');
    this.renderUpgrades();
  }

  renderUpgrades() {
    const wrap = $('upgrade-list');
    wrap.innerHTML = '';
    for (const u of UPGRADES) {
      const lv = this.save.upgrades[u.id] || 0;
      const maxed = lv >= u.max;
      const cost = maxed ? 0 : upgradeCost(u, lv);
      const row = document.createElement('div');
      row.className = 'up-row' + (maxed ? ' maxed' : '');
      const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      row.innerHTML = `
        <div class="u-info">
          <div class="u-name">${u.name} <span class="dim">LV ${lv}/${u.max}</span></div>
          <div class="u-desc">${u.desc}</div>
          <div class="pips">${pips}</div>
        </div>`;
      const btn = document.createElement('button');
      btn.className = 'btn small';
      if (maxed) {
        btn.textContent = 'MAXED';
        btn.disabled = true;
      } else {
        btn.innerHTML = `BUY · ${cost} <i class="coin-ico"></i>`;
        btn.disabled = this.save.coins < cost;
        btn.addEventListener('click', () => this.buyUpgrade(u, cost));
      }
      row.appendChild(btn);
      wrap.appendChild(row);
    }
  }

  async buyUpgrade(u, cost) {
    const lv = this.save.upgrades[u.id] || 0;
    if (lv >= u.max) return;
    if (this.save.coins < cost) { this.toast('NOT ENOUGH COINS', 'bad'); sfx('error'); return; }
    this.save.coins -= cost;
    this.save.upgrades[u.id] = lv + 1;
    persist(this.save);
    this.game.refreshStats();
    sfx('buy');
    this.toast(u.name + ' → LV ' + (lv + 1), 'good');
    this.refreshGlobal();
    this.renderUpgrades();
  }

  // ==========================================================
  // Cleanup
  // ==========================================================
  destroy() {
    clearInterval(this.refreshTimer);
    clearTimeout(this.bannerTimer);
  }
}
