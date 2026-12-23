let AC = null;
let muted = false;
let unlocked = false;
let master = null;
let droneGain = null;
let reverb = null;
let dry = null;

function ctx() {
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
  return AC;
}

function ensureGraph() {
  const a = ctx();
  if (master) return a;
  master = a.createGain();
  master.gain.value = 0.0;
  dry = a.createGain();
  dry.gain.value = 0.85;
  reverb = a.createConvolver();
  reverb.buffer = makeImpulse(a, 1.8, 2.4);
  const wet = a.createGain();
  wet.gain.value = 0.28;
  dry.connect(master);
  reverb.connect(wet).connect(master);
  master.connect(a.destination);
  startDrone(a);
  return a;
}

function makeImpulse(a, seconds, decay) {
  const rate = a.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = a.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function startDrone(a) {
  droneGain = a.createGain();
  droneGain.gain.value = 0.0001;
  const o1 = a.createOscillator();
  const o2 = a.createOscillator();
  const f = a.createBiquadFilter();
  o1.type = 'sine'; o1.frequency.value = 55;
  o2.type = 'triangle'; o2.frequency.value = 82.5;
  f.type = 'lowpass'; f.frequency.value = 240;
  o1.connect(f); o2.connect(f); f.connect(droneGain);
  droneGain.connect(dry); droneGain.connect(reverb);
  o1.start(); o2.start();
}

export function unlockAudio() {
  const a = ensureGraph();
  if (a.state === 'suspended') a.resume();
  unlocked = true;
  if (!muted) master.gain.setTargetAtTime(0.7, a.currentTime, 0.05);
}

export function setInteriorMix(inside) {
  if (!unlocked || !droneGain) return;
  const a = ctx();
  droneGain.gain.setTargetAtTime(inside ? 0.045 : 0.012, a.currentTime, 0.4);
}

function envGain(a, dest, dur, vol) {
  const g = a.createGain();
  g.gain.setValueAtTime(vol, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  g.connect(dest);
  return g;
}

export function blip(freq, dur = 0.09, vol = 0.15, type = 'sine') {
  if (muted || !unlocked) return;
  try {
    const a = ctx();
    const o = a.createOscillator();
    o.type = type; o.frequency.value = freq;
    const g = envGain(a, dry, dur, vol);
    o.connect(g); o.start(); o.stop(a.currentTime + dur);
  } catch (e) {}
}

export function chime() {
  blip(880, 0.12, 0.14);
  setTimeout(() => blip(1318, 0.2, 0.12), 110);
}

export function parchment() {
  if (muted || !unlocked) return;
  const a = ctx();
  const buf = a.createBuffer(1, a.sampleRate * 0.18, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = 1800;
  const g = envGain(a, dry, 0.18, 0.18);
  src.connect(f).connect(g);
  src.start();
  chime();
}

export function footstep(surface) {
  if (muted || !unlocked) return;
  const a = ctx();
  const o = a.createOscillator();
  const n = a.createBuffer(1, a.sampleRate * 0.08, a.sampleRate);
  const data = n.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource(); src.buffer = n;
  const f = a.createBiquadFilter();
  let freq = 180, vol = 0.12, type = 'lowpass';
  if (surface === 'granite') { freq = 420; vol = 0.1; o.frequency.value = 140; }
  else if (surface === 'sand') { freq = 900; vol = 0.08; type = 'highpass'; o.frequency.value = 90; }
  else if (surface === 'wood') { freq = 260; vol = 0.11; o.frequency.value = 110; }
  else { freq = 220; vol = 0.12; o.frequency.value = 95; }
  o.type = 'sine';
  f.type = type; f.frequency.value = freq;
  const g = envGain(a, dry, 0.09, vol);
  const g2 = envGain(a, reverb, 0.09, vol * 0.5);
  src.connect(f); f.connect(g); f.connect(g2);
  o.connect(g);
  src.start(); o.start(); o.stop(a.currentTime + 0.08);
}

export function scrape() {
  if (muted || !unlocked) return;
  blip(90, 0.16, 0.08, 'sawtooth');
}

export function thud() {
  blip(70, 0.18, 0.16, 'sine');
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted || !unlocked ? 0 : 0.7;
  return muted;
}

export function isMuted() { return muted; }

export function ac() {
  unlockAudio();
  return ctx();
}
