// ============================================================
// SKY MAESTRO - Real-time rank / leaderboard
//
// Default mode: simulated live rivals that keep gaining XP while
// you play, so the ranking is genuinely dynamic every second.
// Optional mode: point LEADERBOARD_URL (js/config.js) at any
// CORS-enabled endpoint to get a true global real-time board
// (see README for a ready-to-deploy worker example).
// ============================================================
import { BOT_NAMES, LEADERBOARD_URL, xpForLevel, MAX_LEVEL } from './config.js';

const clampLv = (n) => Math.max(1, Math.min(MAX_LEVEL, n));

export class Leaderboard {
  constructor(save) {
    this.save = save;
    this.bots = [];
    this.remoteRows = null;
    this.lastRemotePush = 0;
    this.lastRemotePull = 0;
    this.live = true;
    this.initBots();
  }

  initBots() {
    const base = this.save.level;
    this.bots = BOT_NAMES.map((name, i) => {
      // Bots start near the player's band and keep climbing
      const offset = Math.round((Math.random() * 14) - 3) + (i % 3);
      const level = clampLv(Math.max(1, base + offset));
      return {
        name,
        level,
        xp: Math.floor(Math.random() * xpForLevel(Math.min(level, MAX_LEVEL - 1))),
        rate: 1.2 + Math.random() * 9, // xp per second
        burst: 0,
      };
    });
  }

  /** Advance rival XP (call every frame while the game is open). */
  tick(dt) {
    for (const b of this.bots) {
      if (b.level >= MAX_LEVEL) continue;
      // occasional live "burst" so ranks visibly shuffle
      if (Math.random() < dt * 0.05) b.burst = 2 + Math.random() * 3;
      const mult = 1 + b.burst;
      b.xp += b.rate * mult * dt;
      b.burst = Math.max(0, b.burst - dt * 1.5);
      let need = xpForLevel(b.level);
      while (b.level < MAX_LEVEL && b.xp >= need) {
        b.xp -= need;
        b.level += 1;
        b.rate *= 1.04;
        need = xpForLevel(b.level);
      }
      if (b.level >= MAX_LEVEL) b.xp = 0;
    }
    this.pullRemote();
  }

  playerRow() {
    return {
      name: this.save.callsign || 'ACE',
      level: this.save.level,
      xp: this.save.xp,
      isMe: true,
      power: 0,
    };
  }

  /** Sorted rows (top 20) + the player's absolute rank (1-based). */
  getBoard(limit = 20) {
    let rows = [...this.bots.map((b) => ({ name: b.name, level: b.level, xp: b.xp, isMe: false }))];
    if (this.remoteRows && this.remoteRows.length) rows = this.remoteRows;
    rows.push(this.playerRow());
    rows.sort((a, b) => (b.level - a.level) || (b.xp - a.xp) || (a.name < b.name ? -1 : 1));
    const myIndex = rows.findIndex((r) => r.isMe);
    return {
      top: rows.slice(0, limit),
      myRank: myIndex + 1,
      total: rows.length,
      live: this.live,
    };
  }

  getRank() {
    return this.getBoard(1000).myRank;
  }

  recordBestRank() {
    const rank = this.getRank();
    if (this.save.rank.best == null || rank < this.save.rank.best) {
      this.save.rank.best = rank;
      return rank;
    }
    return null;
  }

  // ----------------------------------------------------------
  // Optional remote backend
  // ----------------------------------------------------------
  async pushRemote() {
    if (!LEADERBOARD_URL) return;
    const now = Date.now();
    if (now - this.lastRemotePush < 25000) return;
    this.lastRemotePush = now;
    try {
      await fetch(LEADERBOARD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: this.save.callsign,
          level: this.save.level,
          xp: this.save.xp,
          score: this.save.stats.bestScore,
        }),
      });
    } catch (e) { /* offline - keep local board */ }
  }

  async pullRemote() {
    if (!LEADERBOARD_URL) return;
    const now = Date.now();
    if (now - this.lastRemotePull < 8000) return;
    this.lastRemotePull = now;
    try {
      const res = await fetch(LEADERBOARD_URL + '?limit=50');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data) && data.length) {
        this.remoteRows = data.map((r) => ({
          name: String(r.name || '???').slice(0, 14),
          level: clampLv(r.level | 0),
          xp: Math.max(0, r.xp | 0),
          isMe: String(r.name) === String(this.save.callsign),
        }));
        this.live = true;
      }
    } catch (e) {
      this.live = false;
    }
  }
}
