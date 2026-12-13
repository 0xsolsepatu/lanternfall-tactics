// Tiny WebAudio sound effects, synthesised on the fly — no audio files.
// The context is only created after the first user interaction, as
// browsers require, and a mute toggle silences everything.

let audioContext = null;
let muted = false;

export function unlockAudioOnFirstGesture() {
  if (audioContext) return;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (AudioCtor) audioContext = new AudioCtor();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function playTone(frequency, durationSeconds, type, volume, slideTo) {
  if (!audioContext || muted) return;
  const start = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + durationSeconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationSeconds);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + durationSeconds);
}

export function playSelectSound() { playTone(660, 0.08, 'sine', 0.12); }
export function playMoveSound() { playTone(330, 0.14, 'triangle', 0.1, 440); }
export function playAttackSound() { playTone(220, 0.16, 'sawtooth', 0.12, 90); }
export function playHitSound() { playTone(140, 0.2, 'square', 0.14, 60); }
export function playMissSound() { playTone(880, 0.16, 'sine', 0.08, 1320); }
export function playHealSound() {
  playTone(523, 0.18, 'sine', 0.12);
  setTimeout(() => playTone(784, 0.24, 'sine', 0.12), 110);
}
export function playDeathSound() { playTone(300, 0.45, 'triangle', 0.14, 55); }
export function playVictoryFanfare() {
  [523, 659, 784, 1047].forEach((note, index) =>
    setTimeout(() => playTone(note, 0.32, 'triangle', 0.16), index * 150));
}
export function playDefeatSound() {
  [392, 330, 262, 196].forEach((note, index) =>
    setTimeout(() => playTone(note, 0.36, 'triangle', 0.14), index * 190));
}
