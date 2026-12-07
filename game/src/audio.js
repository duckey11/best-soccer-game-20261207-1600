// Synthesised sound only: WebAudio oscillators and noise, no audio files, no network.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure(); if (!ac) return;
    const o = ac.createOscillator(); const g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(); o.stop(ac.currentTime + dur);
  }
  function noise(dur, gain, filterFreq) {
    const ac = ensure(); if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq || 900;
    const g = ac.createGain(); g.gain.value = gain || 0.2;
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
  }
  return {
    unlock() { ensure(); },
    kick() { tone(160, 0.12, 'triangle', 0.25, 60); noise(0.06, 0.15, 500); },
    pass() { tone(420, 0.08, 'sine', 0.1, 300); },
    whistle(long) { tone(2400, long ? 0.7 : 0.25, 'square', 0.08); tone(2500, long ? 0.7 : 0.25, 'square', 0.05); },
    cheer() { noise(1.4, 0.3, 1000); noise(1.2, 0.2, 1600); tone(523, 0.4, 'sine', 0.06); tone(659, 0.4, 'sine', 0.06); },
    click() { tone(700, 0.05, 'sine', 0.08); },
    foul() { tone(220, 0.2, 'sawtooth', 0.1, 110); },
  };
}
