// ============================================================
// SKY MAESTRO - Chiptune audio (WebAudio synthesis, no assets)
// ============================================================
import { platformMuted } from './sdk.js';

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let noiseBuf = null;

let soundOn = true;
let musicOn = true;
let suspended = false; // true while a rewarded/midgame ad plays
let musicTimer = null;
let musicStep = 0;
let nextNoteTime = 0;
let intensity = 0; // 0 = normal, 1 = boss

const TEMPO = 138;
const STEP_DUR = 60 / TEMPO / 2; // 8th notes

// Patterns (MIDI-ish note numbers, 0 = rest)
// 16-step bass & lead loops
const BASS = [33, 0, 33, 0, 40, 0, 33, 0, 36, 0, 36, 0, 31, 0, 31, 0];
const LEAD = [
  69, 0, 72, 74, 0, 72, 69, 0,
  67, 0, 69, 72, 0, 69, 67, 0,
];
const LEAD_B = [
  76, 74, 72, 0, 74, 0, 72, 69,
  72, 0, 74, 76, 79, 0, 76, 74,
];

function ensure() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 1;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.42;
    musicBus.connect(master);
    // white noise buffer
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function unlockAudio() {
  ensure();
}

function applyMaster() {
  if (!master) return;
  const on = soundOn && !suspended && !platformMuted();
  master.gain.value = on ? 0.9 : 0;
}

/** Silence everything while an ad is playing (CrazyGames requirement). */
export function suspendAudio(v) {
  suspended = !!v;
  applyMaster();
}

export function setSound(on) {
  soundOn = on;
  applyMaster();
}

export function setMusic(on) {
  musicOn = on;
  if (!on) stopMusic();
}

export function audioState() {
  return { sound: soundOn, music: musicOn };
}

function env(node, t, a, d, peak = 1) {
  const g = node.gain;
  g.cancelScheduledValues(t);
  g.setValueAtTime(0.0001, t);
  g.linearRampToValueAtTime(peak, t + a);
  g.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone({ type = 'square', f0 = 440, f1 = 0, dur = 0.15, vol = 0.2, delay = 0, bus }) {
  if (!ensure() || !soundOn) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, 0.005, dur, vol);
  o.connect(g);
  g.connect(bus || sfxBus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise({ dur = 0.2, vol = 0.2, f0 = 1200, f1 = 0, delay = 0, type = 'lowpass', bus }) {
  if (!ensure() || !soundOn) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.frequency.setValueAtTime(f0, t);
  if (f1) filt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = ctx.createGain();
  env(g, t, 0.004, dur, vol);
  src.connect(filt);
  filt.connect(g);
  g.connect(bus || sfxBus);
  src.start(t, Math.random() * 0.2);
  src.stop(t + dur + 0.05);
}

export function sfx(name) {
  applyMaster();
  if (!soundOn || suspended || platformMuted()) return;
  switch (name) {
    case 'shoot':
      tone({ type: 'square', f0: 900, f1: 420, dur: 0.07, vol: 0.07 });
      break;
    case 'laser':
      tone({ type: 'sawtooth', f0: 1500, f1: 700, dur: 0.06, vol: 0.06 });
      break;
    case 'enemyShoot':
      tone({ type: 'square', f0: 300, f1: 170, dur: 0.1, vol: 0.05 });
      break;
    case 'hit':
      noise({ dur: 0.07, vol: 0.14, f0: 2600, f1: 600, type: 'highpass' });
      break;
    case 'explode':
      noise({ dur: 0.34, vol: 0.3, f0: 1400, f1: 90 });
      tone({ type: 'triangle', f0: 140, f1: 40, dur: 0.3, vol: 0.22 });
      break;
    case 'bigExplode':
      noise({ dur: 0.7, vol: 0.4, f0: 1800, f1: 60 });
      tone({ type: 'sawtooth', f0: 190, f1: 34, dur: 0.6, vol: 0.28 });
      break;
    case 'coin':
      tone({ type: 'square', f0: 1180, dur: 0.05, vol: 0.1 });
      tone({ type: 'square', f0: 1560, dur: 0.08, vol: 0.1, delay: 0.05 });
      break;
    case 'gem':
      tone({ type: 'square', f0: 1320, dur: 0.06, vol: 0.11 });
      tone({ type: 'square', f0: 1760, dur: 0.06, vol: 0.11, delay: 0.06 });
      tone({ type: 'square', f0: 2200, dur: 0.1, vol: 0.11, delay: 0.12 });
      break;
    case 'powerup':
      [660, 880, 1100, 1320].forEach((f, i) =>
        tone({ type: 'square', f0: f, dur: 0.07, vol: 0.1, delay: i * 0.05 }));
      break;
    case 'shield':
      tone({ type: 'sine', f0: 520, f1: 980, dur: 0.2, vol: 0.16 });
      break;
    case 'shieldBreak':
      noise({ dur: 0.25, vol: 0.2, f0: 900, f1: 200 });
      break;
    case 'hurt':
      tone({ type: 'sawtooth', f0: 260, f1: 70, dur: 0.28, vol: 0.24 });
      break;
    case 'levelup':
      [523, 659, 784, 1046].forEach((f, i) =>
        tone({ type: 'square', f0: f, dur: 0.11, vol: 0.13, delay: i * 0.08 }));
      break;
    case 'click':
      tone({ type: 'square', f0: 720, f1: 640, dur: 0.045, vol: 0.08 });
      break;
    case 'buy':
      [784, 988, 1318].forEach((f, i) =>
        tone({ type: 'square', f0: f, dur: 0.08, vol: 0.11, delay: i * 0.06 }));
      break;
    case 'error':
      tone({ type: 'square', f0: 200, f1: 150, dur: 0.16, vol: 0.12 });
      break;
    case 'boss':
      tone({ type: 'sawtooth', f0: 130, f1: 55, dur: 0.9, vol: 0.3 });
      noise({ dur: 0.8, vol: 0.16, f0: 400, f1: 80 });
      break;
    case 'nuke':
      noise({ dur: 1.0, vol: 0.42, f0: 2400, f1: 50 });
      tone({ type: 'sawtooth', f0: 420, f1: 40, dur: 0.9, vol: 0.3 });
      break;
    case 'revive':
      [392, 523, 659, 784, 1046].forEach((f, i) =>
        tone({ type: 'triangle', f0: f, dur: 0.14, vol: 0.14, delay: i * 0.09 }));
      break;
    case 'gameover':
      [523, 466, 392, 311].forEach((f, i) =>
        tone({ type: 'square', f0: f, dur: 0.22, vol: 0.16, delay: i * 0.16 }));
      break;
    default:
      break;
  }
}

// ------------------------------------------------------------
// Music sequencer
// ------------------------------------------------------------
function scheduleNote(step, time) {
  const b = BASS[step % BASS.length];
  if (b) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = 440 * Math.pow(2, (b - 69) / 12);
    env(g, time, 0.01, STEP_DUR * 1.6, 0.5);
    o.connect(g);
    g.connect(musicBus);
    o.start(time);
    o.stop(time + STEP_DUR * 2);
  }
  const leadPat = intensity > 0.5 ? LEAD_B : LEAD;
  const n = leadPat[step % leadPat.length];
  if (n) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = 440 * Math.pow(2, (n - 69) / 12);
    env(g, time, 0.008, STEP_DUR * 1.1, 0.16);
    o.connect(g);
    g.connect(musicBus);
    o.start(time);
    o.stop(time + STEP_DUR * 1.5);
  }
  // hat
  if (step % 2 === 1 && noiseBuf) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 6500;
    const g = ctx.createGain();
    env(g, time, 0.002, 0.04, 0.12);
    src.connect(f);
    f.connect(g);
    g.connect(musicBus);
    src.start(time, Math.random() * 0.1);
    src.stop(time + 0.08);
  }
}

function scheduler() {
  if (!ctx || !musicOn) return;
  applyMaster();
  if (suspended || platformMuted()) return;
  while (nextNoteTime < ctx.currentTime + 0.12) {
    scheduleNote(musicStep, nextNoteTime);
    musicStep = (musicStep + 1) % 16;
    nextNoteTime += STEP_DUR;
  }
}

export function startMusic() {
  if (!ensure() || !musicOn || musicTimer) return;
  musicStep = 0;
  nextNoteTime = ctx.currentTime + 0.08;
  musicTimer = setInterval(scheduler, 40);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function setIntensity(v) {
  intensity = v;
}
