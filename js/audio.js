/**
 * Lightweight Web Audio synthesizer for Conduit Bimetallic SFX.
 * Safely no-ops in environments without Web Audio (e.g. Node tests).
 */

let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', gainVal = 0.08, endFreq = null) {
  const ctx = getCtx();
  if (!ctx) return false;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(gainVal, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
  return true;
}

export function playPlasmaSound() {
  return playTone(180, 0.25, 'triangle', 0.06, 360);
}

export function playSurgeSound() {
  return playTone(920, 0.16, 'sawtooth', 0.05, 140);
}

export function playWindSound() {
  return playTone(240, 0.35, 'sine', 0.03, 180);
}

export function playLatchSuccessSound() {
  playTone(520, 0.12, 'triangle', 0.08, 780);
  return playTone(780, 0.18, 'sine', 0.08, 1040);
}

export function playLatchErrorSound() {
  return playTone(160, 0.22, 'sawtooth', 0.06, 110);
}

export function playFailSound() {
  return playTone(320, 0.5, 'sawtooth', 0.08, 65);
}

export function playCompleteSound() {
  playTone(440, 0.18, 'triangle', 0.07, 554);
  return playTone(659, 0.35, 'sine', 0.08, 880);
}
