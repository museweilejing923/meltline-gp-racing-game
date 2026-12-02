// Synthesised sound for Meltline GP: engine hum, drift scrape, countdown
// beeps, boost whoosh, ice splash and a finish jingle, all made live with
// WebAudio oscillators and filtered noise. No audio files are loaded.

export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let noiseGain = null;
  let unlocked = false;
  function ensure() {
    if (ctx) return true;
    if (!unlocked) return false;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1400;
      noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(band).connect(noiseGain).connect(ctx.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }
  function beep(freq, dur, vol, type) {
    if (!ensure()) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }
  return {
    unlock() { unlocked = true; if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    setEngine(speedRatio, drifting, racing) {
      if (!ctx) return;
      engine.frequency.value = 55 + speedRatio * 165;
      engineGain.gain.value = racing ? 0.035 + speedRatio * 0.03 : 0;
      noiseGain.gain.value = drifting ? 0.05 : 0;
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.35 : 0.16, 0.12); },
    boost() { beep(220, 0.3, 0.06, 'sawtooth'); },
    splash() { beep(160, 0.4, 0.1, 'sine'); },
    pad() { beep(660, 0.12, 0.07, 'triangle'); },
    finish() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.22, 0.1, 'triangle'), i * 110));
    },
  };
}
