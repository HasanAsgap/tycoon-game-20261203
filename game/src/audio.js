// KEDAI SENJA — sound: small WebAudio oscillator bleeps, no audio files.
// The context is created on the first user gesture; everything is muted
// with one flag.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = !!value;
}

function ensureContext() {
  if (!ctx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Unlock audio from a click or key press (browsers require a gesture).
export function unlockAudio() {
  ensureContext();
}

function tone(freq, startAt, duration, type, volume) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + startAt);
  gain.gain.setValueAtTime(0.0001, ac.currentTime + startAt);
  gain.gain.exponentialRampToValueAtTime(volume, ac.currentTime + startAt + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + startAt + duration);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(ac.currentTime + startAt);
  osc.stop(ac.currentTime + startAt + duration + 0.05);
}

// Soft ding on each sale.
export function playCoin() {
  tone(1320, 0, 0.12, 'sine', 0.12);
  tone(1760, 0.07, 0.18, 'sine', 0.1);
}

// Pop when a building is placed.
export function playPop() {
  tone(520, 0, 0.09, 'triangle', 0.16);
  tone(780, 0.05, 0.12, 'triangle', 0.12);
}

// Chime at day end.
export function playChime() {
  tone(660, 0, 0.2, 'sine', 0.12);
  tone(880, 0.12, 0.2, 'sine', 0.12);
  tone(1320, 0.24, 0.35, 'sine', 0.1);
}

// Low thud when a customer walks away unhappy.
export function playWalkAway() {
  tone(220, 0, 0.18, 'sawtooth', 0.05);
}

// Bright fanfare on a win.
export function playWin() {
  tone(523, 0, 0.18, 'triangle', 0.14);
  tone(659, 0.15, 0.18, 'triangle', 0.14);
  tone(784, 0.3, 0.18, 'triangle', 0.14);
  tone(1047, 0.45, 0.4, 'triangle', 0.14);
}
