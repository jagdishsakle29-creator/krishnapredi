/**
 * Synthesized Web Audio API sound effects + Funny Desi Voice Clips on User's Photo!
 */
window.SoundFX = (function () {
  let ctx = null;
  let muted = localStorage.getItem('jd_muted') === '1';

  const voiceClips = [
    new Audio('assets/boss-voice-1.m4a'),
    new Audio('assets/boss-voice-2.m4a')
  ];
  voiceClips.forEach((a) => {
    a.preload = 'auto';
    a.volume = 1.0;
  });
  let clipIndex = 0;

  function ensureCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.14, slideTo = null, delay = 0) {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const start = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    }
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(gainVal, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function synthFunnyLaugh() {
    const bursts = [
      { f1: 520, f2: 340, d: 0.11, t: 0.00 },
      { f1: 580, f2: 360, d: 0.11, t: 0.12 },
      { f1: 640, f2: 390, d: 0.11, t: 0.24 },
      { f1: 540, f2: 320, d: 0.11, t: 0.36 },
      { f1: 700, f2: 260, d: 0.24, t: 0.48 }
    ];
    for (const b of bursts) {
      tone(b.f1, b.d, 'sawtooth', 0.11, b.f2, b.t);
      tone(b.f1 * 1.5, b.d, 'triangle', 0.09, b.f2 * 1.4, b.t);
    }
  }

  return {
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      localStorage.setItem('jd_muted', muted ? '1' : '0');
      return muted;
    },
    drop() {
      tone(340, 0.09, 'sine', 0.12, 220);
    },
    merge(level, combo = 1) {
      const notes = [330, 370, 415, 440, 494, 554, 622, 659, 740, 831, 988];
      const base = notes[Math.min(level, notes.length - 1)] * (1 + Math.min(combo - 1, 4) * 0.06);
      tone(base, 0.16, 'triangle', 0.18, base * 1.25);
      if (level >= 6) {
        tone(base * 1.5, 0.22, 'sine', 0.14, null, 0.07);
      }
    },
    funnyLaugh() {
      if (muted) return;
      const clip = voiceClips[clipIndex % voiceClips.length];
      clipIndex++;
      try {
        clip.pause();
        clip.currentTime = 0;
        clip.playbackRate = 1.12;
        clip.play().catch(synthFunnyLaugh);
      } catch (e) {
        synthFunnyLaugh();
      }
    },
    powerup() {
      tone(520, 0.12, 'triangle', 0.16, 780);
      tone(780, 0.16, 'sine', 0.14, 1040, 0.09);
    },
    gameOver() {
      this.funnyLaugh();
    }
  };
})();
