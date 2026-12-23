let AC = null, muted = false;

export function ac() {
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
  return AC;
}

export function blip(freq, dur = 0.09, vol = 0.15, type = 'sine') {
  if (muted) return;
  try {
    const a = ac(), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
  } catch (e) {}
}

export function chime() {
  blip(880, 0.12, 0.14);
  setTimeout(() => blip(1318, 0.2, 0.12), 110);
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() { return muted; }
