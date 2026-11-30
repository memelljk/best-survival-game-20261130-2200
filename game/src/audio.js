// Tiny WebAudio sound kit for EMBERFALL: every sound is synthesised from
// oscillators and filtered noise, so the game ships no audio files at all.
export function createAudio() {
  const audio = {
    context: null,
    muted: false,
    rainGain: null,
  };

  /** Create the AudioContext on the first user gesture (browsers block it before). */
  audio.unlock = function unlock() {
    if (audio.context) {
      if (audio.context.state === 'suspended') audio.context.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      audio.context = new Ctor();
    } catch {
      audio.context = null;
    }
  };

  function tone(freq, dur, type, vol, slideTo) {
    if (!audio.context || audio.muted) return;
    const now = audio.context.currentTime;
    const osc = audio.context.createOscillator();
    const gain = audio.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain).connect(audio.context.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, vol, lowFreq) {
    if (!audio.context || audio.muted) return;
    const now = audio.context.currentTime;
    const len = Math.max(1, Math.floor(audio.context.sampleRate * dur));
    const buffer = audio.context.createBuffer(1, len, audio.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = audio.context.createBufferSource();
    source.buffer = buffer;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = audio.context.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter).connect(gain).connect(audio.context.destination);
    source.start(now);
  }

  audio.chop = () => { noiseBurst(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.18, 70); };
  audio.pickup = () => { tone(660, 0.09, 'sine', 0.16, 990); };
  audio.eat = () => { tone(300, 0.12, 'sine', 0.2, 520); tone(520, 0.1, 'sine', 0.12, 700); };
  audio.craft = () => { tone(523, 0.1, 'triangle', 0.18); setTimeout(() => tone(784, 0.14, 'triangle', 0.18), 90); };
  audio.fire = () => { noiseBurst(0.5, 0.12, 500); tone(220, 0.3, 'sawtooth', 0.05, 110); };
  audio.hurt = () => { tone(180, 0.18, 'sawtooth', 0.22, 60); noiseBurst(0.12, 0.2, 400); };
  audio.wolfDie = () => { tone(320, 0.3, 'sawtooth', 0.16, 50); };
  audio.growl = () => { tone(70, 0.5, 'sawtooth', 0.12, 45); tone(95, 0.4, 'square', 0.05, 60); };
  audio.cook = () => { tone(440, 0.08, 'triangle', 0.14, 660); tone(660, 0.12, 'triangle', 0.14, 880); };
  audio.nightfall = () => { tone(196, 0.6, 'triangle', 0.14, 98); tone(147, 0.8, 'triangle', 0.1, 73); };
  audio.deny = () => { tone(160, 0.12, 'square', 0.1, 120); };
  audio.gameOver = () => { tone(392, 0.4, 'triangle', 0.16, 196); setTimeout(() => tone(262, 0.7, 'triangle', 0.16, 131), 350); };
  return audio;
}
