// Tiny WebAudio sounds: whistle, kick thump and crowd cheer. No audio files.
export function createSound() {
  let ctx = null;
  let crowdGain = null;
  let crowdNodes = null;

  function ensure() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0) {
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ac.currentTime + when;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, lowpass) {
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume();
    },
    kick(power) {
      tone(150 + power * 60, 0.09, 'sine', 0.25);
      noiseBurst(0.06, 0.12, 900);
    },
    pass() {
      tone(320, 0.07, 'triangle', 0.12);
    },
    clang() {
      // The ball rattling the woodwork: a bright metallic ring.
      tone(620, 0.22, 'square', 0.1);
      tone(931, 0.3, 'square', 0.06, 0.02);
      noiseBurst(0.08, 0.1, 3200);
    },
    whistle(times) {
      // A short blast to start, three long ones at full time.
      for (let i = 0; i < times; i++) tone(2350, 0.28, 'square', 0.07, i * 0.36);
    },
    cheer() {
      noiseBurst(1.4, 0.5, 1600);
      tone(523, 0.5, 'triangle', 0.08);
      tone(659, 0.5, 'triangle', 0.08, 0.08);
      tone(784, 0.7, 'triangle', 0.1, 0.16);
    },
    groan() {
      noiseBurst(0.8, 0.22, 700);
    },
    startCrowd() {
      const ac = ensure();
      if (!ac || crowdNodes) return;
      const len = ac.sampleRate * 2;
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      crowdGain = ac.createGain();
      crowdGain.gain.value = 0.035;
      src.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(ac.destination);
      src.start();
      crowdNodes = { src };
    },
    stopCrowd() {
      if (crowdNodes) {
        try { crowdNodes.src.stop(); } catch (e) { /* already stopped */ }
        crowdNodes = null;
      }
    },
    setCrowdLevel(level) {
      // The crowd murmur swells with the danger: 0 is a hush, 1 a roar.
      if (crowdGain) crowdGain.gain.value = 0.02 + Math.max(0, Math.min(1, level)) * 0.05;
    },
  };
}
