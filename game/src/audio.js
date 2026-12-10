// Sound, synthesized live with WebAudio: no audio files, so the game loads
// nothing over the network. Every sound is a short oscillator or filtered
// noise burst. The context only starts on a user gesture, as browsers require.
export function createAudio() {
  const audio = {
    context: null,
    master: null,
    muted: false,
    rainNodes: null,
  };

  function ensure() {
    if (audio.context) {
      if (audio.context.state === 'suspended') audio.context.resume();
      return true;
    }
    const Ctor = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!Ctor) return false;
    audio.context = new Ctor();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.context.destination);
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || audio.muted) return;
    const t0 = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, slideTo) {
    if (!ensure() || audio.muted) return;
    const t0 = audio.context.currentTime;
    const len = Math.max(1, Math.floor(audio.context.sampleRate * dur));
    const buffer = audio.context.createBuffer(1, len, audio.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = audio.context.createBufferSource();
    src.buffer = buffer;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t0 + dur);
    const gain = audio.context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  return {
    ensure,
    get muted() {
      return audio.muted;
    },
    setMuted(m) {
      audio.muted = m;
      if (audio.master) audio.master.gain.value = m ? 0 : 0.5;
      if (m) this.stopRain();
    },
    flipper() {
      tone(220, 0.04, 'square', 0.12);
    },
    bumper() {
      tone(120, 0.12, 'sine', 0.4, 60);
      noise(0.06, 0.2, 900);
    },
    sling() {
      tone(180, 0.07, 'square', 0.2, 90);
    },
    target() {
      tone(880, 0.12, 'triangle', 0.3, 1320);
    },
    lane() {
      tone(1200, 0.08, 'sine', 0.2);
    },
    spinner() {
      tone(1500, 0.05, 'sine', 0.15, 1800);
    },
    ramp() {
      tone(300, 0.4, 'sawtooth', 0.15, 900);
    },
    launch() {
      noise(0.3, 0.25, 400, 2400);
    },
    drain() {
      tone(320, 0.5, 'sawtooth', 0.2, 70);
    },
    skillShot() {
      tone(660, 0.1, 'triangle', 0.3);
      setTimeout(() => tone(990, 0.14, 'triangle', 0.3), 90);
      setTimeout(() => tone(1320, 0.2, 'triangle', 0.3), 180);
    },
    thunder() {
      noise(1.4, 0.5, 220, 60);
    },
    startRain() {
      if (!ensure() || audio.muted || audio.rainNodes) return;
      const len = audio.context.sampleRate * 2;
      const buffer = audio.context.createBuffer(1, len, audio.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = audio.context.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = audio.context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 0.6;
      const gain = audio.context.createGain();
      gain.gain.value = 0.05;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      src.start();
      audio.rainNodes = { src, gain };
    },
    stopRain() {
      if (!audio.rainNodes) return;
      try {
        audio.rainNodes.src.stop();
      } catch {
        // Already stopped.
      }
      audio.rainNodes = null;
    },
  };
}
