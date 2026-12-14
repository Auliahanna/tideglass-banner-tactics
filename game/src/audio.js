// audio.js — every sound is a few oscillators; nothing is loaded.
// A soft harbour ambience under short, readable combat cues.

let ctx = null;
let master = null;
let muted = false;
let ambienceNodes = null;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

// Call from a user gesture: browsers keep audio locked until then.
export function unlockAudio() {
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  startAmbience();
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.12, filterFreq = 900, delay = 0) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const frames = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const env = ac.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

// Slow filtered noise for the tide, plus a distant bell every so often.
function startAmbience() {
  if (!ctx || ambienceNodes) return;
  const frames = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < frames; i++) {
    last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.028;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
  ambienceNodes = { src, lfo };
}

export const sfx = {
  select() { tone(660, 0.09, 'triangle', 0.08); },
  moveStep() { noiseBurst(0.05, 0.03, 500); },
  confirm() { tone(523, 0.1, 'triangle', 0.1); tone(784, 0.14, 'triangle', 0.1, null, 0.07); },
  swing() { noiseBurst(0.16, 0.1, 1600); },
  bowshot() { tone(900, 0.16, 'sawtooth', 0.05, 240); noiseBurst(0.1, 0.06, 2200); },
  spell() { tone(1180, 0.3, 'sine', 0.09, 420); tone(1760, 0.24, 'sine', 0.05, 700, 0.05); },
  hit() { noiseBurst(0.14, 0.16, 700); tone(150, 0.16, 'square', 0.07, 80); },
  crit() { noiseBurst(0.22, 0.2, 1100); tone(220, 0.24, 'square', 0.1, 90); tone(1320, 0.2, 'triangle', 0.1, null, 0.03); },
  miss() { noiseBurst(0.18, 0.07, 2600); },
  heal() { tone(587, 0.22, 'sine', 0.09); tone(880, 0.3, 'sine', 0.09, null, 0.1); tone(1175, 0.36, 'sine', 0.07, null, 0.2); },
  fall() { tone(330, 0.5, 'triangle', 0.12, 110); noiseBurst(0.3, 0.08, 350, 0.05); },
  turnBell() { tone(1047, 0.5, 'sine', 0.07); tone(2093, 0.34, 'sine', 0.03); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.12, null, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.11, null, i * 0.2)); },
};
