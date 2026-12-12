// Tiny original WebAudio sounds: a bike bell, a splash, a doorbell.
// No audio files, nothing loaded from anywhere.
let context = null;
let enabled = true;

function ensureContext() {
  if (!context) {
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return null;
    context = new Factory();
  }
  if (context.state === "suspended") context.resume();
  return context;
}

function tone(freq, seconds, type, gain, slideTo) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

export function setSoundEnabled(value) {
  enabled = value;
  return enabled;
}

export function soundEnabled() {
  return enabled;
}

export function playStep() {
  tone(220, 0.05, "triangle", 0.015);
}

export function playBump() {
  tone(110, 0.14, "square", 0.05, 70);
}

export function playSplash() {
  tone(520, 0.22, "sine", 0.06, 180);
}

export function playBell() {
  tone(1568, 0.16, "sine", 0.07);
  setTimeout(() => tone(2093, 0.2, "sine", 0.06), 90);
}

export function playKey() {
  tone(880, 0.1, "triangle", 0.07);
  setTimeout(() => tone(1318, 0.16, "triangle", 0.07), 85);
}

export function playGate() {
  tone(330, 0.18, "sawtooth", 0.035, 494);
}

export function playTip() {
  tone(1760, 0.12, "sine", 0.06, 2349);
}

export function playDelivered() {
  [523, 659, 784, 1047].forEach((freq, index) => {
    setTimeout(() => tone(freq, 0.24, "triangle", 0.08), index * 130);
  });
}

export function playHint() {
  tone(659, 0.12, "sine", 0.05);
  setTimeout(() => tone(988, 0.16, "sine", 0.05), 100);
}
