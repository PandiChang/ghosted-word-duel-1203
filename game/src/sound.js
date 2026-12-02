// sound.js — small synthesized sounds, no audio files. A click for a letter,
// a low thud for a finished word, a sting for a challenge, a little rising
// chime for a round won. The AudioContext opens on the first user gesture,
// as browsers require, and the mute button in the header silences it all.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, at, dur, type = 'sine', gain = 0.08) {
  if (muted) return;
  try {
    if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
    if (context.state === 'suspended') void context.resume();
    const t0 = context.currentTime + at;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(context.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is a garnish; a silent game still plays.
  }
}

export function playLetter(step) {
  tone(340 + Math.min(step, 12) * 28, 0, 0.09, 'triangle', 0.07);
}

export function playGhostLetter(step) {
  tone(196 + Math.min(step, 12) * 12, 0, 0.14, 'sine', 0.08);
  tone(147, 0.02, 0.16, 'sine', 0.05);
}

export function playFinished() {
  tone(392, 0, 0.16, 'square', 0.05);
  tone(311, 0.12, 0.2, 'square', 0.05);
  tone(233, 0.26, 0.34, 'square', 0.05);
}

export function playChallenge() {
  tone(740, 0, 0.08, 'sawtooth', 0.05);
  tone(740, 0.14, 0.08, 'sawtooth', 0.05);
}

export function playRoundWon() {
  tone(523, 0, 0.1, 'triangle', 0.07);
  tone(659, 0.09, 0.1, 'triangle', 0.07);
  tone(784, 0.18, 0.16, 'triangle', 0.07);
}

export function playRoundLost() {
  tone(330, 0, 0.14, 'triangle', 0.06);
  tone(262, 0.12, 0.24, 'triangle', 0.06);
}

export function playRejected() {
  tone(140, 0, 0.1, 'sawtooth', 0.06);
}
