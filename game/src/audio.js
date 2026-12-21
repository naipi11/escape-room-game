// audio.js — every sound synthesized with WebAudio; no audio files, no network.
// A low house-hum and occasional water drips run under the action; locks
// clunk, keypads beep, and the great door creaks. Muted with N.

let ctx = null;
let master = null;
let muted = false;
let ambientTimer = null;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}

/** Create/resume the context. Must be called from a user gesture. */
export function ensureAudio() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    startAmbient();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.15, gain = 0.15, delay = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.2, gain = 0.12, freq = 800, q = 1, delay = 0, type = 'bandpass' }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

function startAmbient() {
  // The house hums: two detuned low sines through a slow breathing gain.
  const humGain = ctx.createGain();
  humGain.gain.value = 0.016;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.007;
  lfo.connect(lfoGain).connect(humGain.gain);
  for (const freq of [55, 55.7, 110.4]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(humGain);
    osc.start();
  }
  humGain.connect(master);
  lfo.start();
  // Random drips somewhere in the walls.
  const drip = () => {
    if (!muted) tone({ freq: 900 + Math.random() * 500, end: 320, dur: 0.14, gain: 0.035 });
    ambientTimer = setTimeout(drip, 2600 + Math.random() * 5200);
  };
  ambientTimer = setTimeout(drip, 1800);
}

export const sfx = {
  click() {
    tone({ freq: 660, dur: 0.05, gain: 0.06, type: 'triangle' });
  },
  search() {
    noise({ dur: 0.28, gain: 0.07, freq: 1400, q: 0.6 });
    noise({ dur: 0.2, gain: 0.05, freq: 700, delay: 0.12 });
  },
  found() {
    tone({ freq: 880, dur: 0.12, gain: 0.1, type: 'triangle' });
    tone({ freq: 1318, dur: 0.2, gain: 0.1, type: 'triangle', delay: 0.09 });
  },
  clue() {
    tone({ freq: 523, dur: 0.14, gain: 0.07, type: 'sine' });
    tone({ freq: 784, dur: 0.18, gain: 0.06, type: 'sine', delay: 0.1 });
  },
  beep(digit = 5) {
    tone({ freq: 620 + digit * 45, dur: 0.09, gain: 0.09, type: 'square' });
  },
  dialTick() {
    noise({ dur: 0.05, gain: 0.1, freq: 2400, q: 4 });
    tone({ freq: 1180, dur: 0.05, gain: 0.05, type: 'triangle' });
  },
  symbol(index = 0) {
    const scale = [523, 587, 659, 784, 880, 1046];
    tone({ freq: scale[index % scale.length], dur: 0.22, gain: 0.1, type: 'sine' });
  },
  lever() {
    noise({ dur: 0.16, gain: 0.12, freq: 500, q: 2 });
    tone({ freq: 180, end: 90, dur: 0.18, gain: 0.12, type: 'triangle' });
  },
  unlock() {
    noise({ dur: 0.09, gain: 0.16, freq: 3000, q: 3 });
    tone({ freq: 220, end: 110, dur: 0.22, gain: 0.18, type: 'triangle', delay: 0.05 });
    for (const [i, f] of [659, 880, 1318].entries()) {
      tone({ freq: f, dur: 0.28, gain: 0.09, type: 'triangle', delay: 0.12 + i * 0.09 });
    }
  },
  wrong() {
    tone({ freq: 160, end: 110, dur: 0.3, gain: 0.16, type: 'sawtooth' });
    tone({ freq: 170, end: 118, dur: 0.3, gain: 0.12, type: 'square', delay: 0.02 });
  },
  alarm() {
    for (let i = 0; i < 3; i++) {
      tone({ freq: 740, end: 520, dur: 0.22, gain: 0.1, type: 'triangle', delay: i * 0.26 });
    }
  },
  door() {
    tone({ freq: 90, end: 55, dur: 1.1, gain: 0.16, type: 'sawtooth' });
    noise({ dur: 1.0, gain: 0.05, freq: 300, q: 6 });
    tone({ freq: 392, dur: 0.5, gain: 0.07, type: 'triangle', delay: 0.7 });
    tone({ freq: 523, dur: 0.7, gain: 0.07, type: 'triangle', delay: 0.9 });
  },
  win() {
    for (const [i, f] of [523, 659, 784, 1046, 1318].entries()) {
      tone({ freq: f, dur: 0.55, gain: 0.11, type: 'triangle', delay: i * 0.14 });
    }
    noise({ dur: 1.4, gain: 0.03, freq: 4000, q: 0.4, type: 'highpass', delay: 0.3 });
  },
  lose() {
    for (const [i, f] of [392, 330, 262, 196].entries()) {
      tone({ freq: f, dur: 0.6, gain: 0.12, type: 'triangle', delay: i * 0.28 });
    }
    tone({ freq: 65, end: 40, dur: 1.6, gain: 0.18, type: 'sine', delay: 0.4 });
  },
};
