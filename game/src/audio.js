// Tumble Yard — sound effects, synthesized with WebAudio. One clear job: every
// thud, pop, chime and click, with no audio files and a mute switch.
export function createAudio() {
  return { ctx: null, muted: false, master: null };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function unlockAudio(audio) {
  if (ensure(audio) && audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
}

function tone(audio, freqA, freqB, duration, type, volume) {
  if (audio.muted || !ensure(audio)) return;
  try {
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    // Sound is garnish: never break the game.
  }
}

export function playThud(audio, strength) {
  tone(audio, 140 + strength * 0.4, 55, 0.12, 'sine', Math.min(0.5, 0.1 + strength / 900));
}

export function playPop(audio) {
  tone(audio, 700, 180, 0.09, 'square', 0.22);
}

export function playClick(audio) {
  tone(audio, 900, 700, 0.05, 'triangle', 0.15);
}

export function playChime(audio) {
  tone(audio, 660, 660, 0.12, 'sine', 0.25);
  setTimeout(() => tone(audio, 880, 880, 0.18, 'sine', 0.25), 90);
  setTimeout(() => tone(audio, 1320, 1320, 0.25, 'sine', 0.22), 180);
}

export function playFanfare(audio) {
  const notes = [523, 659, 784, 1046];
  notes.forEach((freq, i) => {
    setTimeout(() => tone(audio, freq, freq, 0.22, 'triangle', 0.28), i * 110);
  });
}

export function playBoing(audio) {
  tone(audio, 180, 520, 0.16, 'sine', 0.3);
}
