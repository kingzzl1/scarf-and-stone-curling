// audio.js — every sound is synthesised with WebAudio: granite clacks, the
// rumble of a running stone, brush swishes and a little end-of-end chime.
// No audio files, so the game stays fully offline.

let actx = null;
let enabled = true;
let rumble = null;

function ensure() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

export function setSound(on) { enabled = on; if (!on) stopRumble(); }
export function soundOn() { return enabled; }
export function unlockAudio() { if (enabled) ensure(); }

// Cache noise buffers by length: clacks and swishes fire many times a
// second while stones collide / the brush works, and re-allocating (and
// re-randomising) a fresh buffer each time is pure GC churn on the main
// thread. The same white noise replayed through different filters and
// envelopes is indistinguishable in play.
const noiseCache = new Map();
function noiseBuffer(seconds) {
  const c = ensure(); if (!c) return null;
  const key = Math.round(seconds * 100);
  const cached = noiseCache.get(key);
  if (cached && cached.sampleRate === c.sampleRate) return cached;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseCache.set(key, buf);
  return buf;
}

// Granite on granite: a short bright clack, louder for heavier hits.
export function clack(power) {
  if (!enabled) return;
  // Physics can hand us a NaN/negative impulse on a glancing contact;
  // never let that turn into a NaN gain (which silences the whole graph).
  const hit = Number.isFinite(power) ? Math.max(0, power) : 0;
  if (hit < 0.05) return; // a feather touch makes no audible clack
  const c = ensure(); if (!c) return;
  const t = c.currentTime;
  const gain = c.createGain();
  const vol = Math.min(0.65, 0.12 + hit * 0.11);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  const osc = c.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + 0.09);
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(0.08);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 1.1;
  osc.connect(gain); src.connect(bp); bp.connect(gain);
  gain.connect(c.destination);
  osc.start(t); osc.stop(t + 0.17); src.start(t);
}

// The low rumble a curling stone makes on pebbled ice, tied to its speed.
export function setRumble(speed) {
  if (!enabled || speed < 0.4) { stopRumble(); return; }
  const c = ensure(); if (!c) return;
  if (!rumble) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(2); src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 240;
    const gain = c.createGain(); gain.gain.value = 0;
    src.connect(lp); lp.connect(gain); gain.connect(c.destination);
    src.start();
    rumble = { src, gain, lp };
  }
  const t = c.currentTime;
  rumble.gain.gain.setTargetAtTime(Math.min(0.16, speed * 0.014), t, 0.08);
  rumble.lp.frequency.setTargetAtTime(160 + speed * 26, t, 0.1);
}

export function stopRumble() {
  if (!rumble || !actx) return;
  const r = rumble; rumble = null;
  r.gain.gain.setTargetAtTime(0, actx.currentTime, 0.05);
  setTimeout(() => { try { r.src.stop(); } catch (e) { /* already stopped */ } }, 250);
}

// Brush swish while sweeping.
let lastSwish = 0;
export function swish() {
  if (!enabled) return;
  const now = performance.now();
  if (now - lastSwish < 140) return;
  lastSwish = now;
  const c = ensure(); if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(0.16);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(900, t);
  bp.frequency.linearRampToValueAtTime(1700, t + 0.13);
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.11, t + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  src.connect(bp); bp.connect(gain); gain.connect(c.destination);
  src.start(t);
}

// A soft two-note chime when an end is scored.
export function chime(good) {
  if (!enabled) return;
  const c = ensure(); if (!c) return;
  const notes = good ? [659.25, 987.77] : [440, 349.23];
  notes.forEach((f, i) => {
    const t = c.currentTime + i * 0.16;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine'; osc.frequency.value = f;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(gain); gain.connect(c.destination);
    osc.start(t); osc.stop(t + 0.6);
  });
}
