// Sound: every beep is synthesised in code with the Web Audio API.
// No audio files ship with the game; the first user gesture unlocks the context.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = undefined;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context || null;
  }

  /** One short tone: frequency, seconds, wave shape and loudness. */
  function tone(freq, seconds, type, gain) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  /** A tone that slides from one frequency to another. */
  function sweep(from, to, seconds, type, gain) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    click() { tone(660, 0.07, 'square', 0.05); },
    scan() { sweep(1200, 320, 0.5, 'sine', 0.08); },
    pickup() { tone(880, 0.1, 'square', 0.06); tone(1320, 0.12, 'square', 0.05); },
    discover() { tone(523, 0.16, 'sine', 0.09); setTimeout(() => tone(784, 0.22, 'sine', 0.09), 120); setTimeout(() => tone(1046, 0.3, 'sine', 0.07), 260); },
    hit() { sweep(180, 60, 0.25, 'sawtooth', 0.12); },
    dock() { tone(440, 0.12, 'sine', 0.06); setTimeout(() => tone(660, 0.14, 'sine', 0.06), 100); },
    over() { sweep(392, 98, 0.9, 'triangle', 0.1); },
  };
}
