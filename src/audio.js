class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type = 'triangle', gainVal = 0.08, delay = 0, freqEnd = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  buildRoad() {
    this.tone(240, 0.08, 'triangle', 0.075, 0, 320);
  }

  buildHighway() {
    this.tone(190, 0.11, 'sine', 0.09, 0, 290);
    this.tone(380, 0.09, 'triangle', 0.04, 0.02, 460);
  }

  buildBridge() {
    this.tone(150, 0.14, 'triangle', 0.1, 0, 210);
    this.tone(420, 0.1, 'sine', 0.05, 0.04, 520);
  }

  buildPrefab() {
    this.tone(262, 0.12, 'triangle', 0.08, 0);
    this.tone(330, 0.12, 'triangle', 0.08, 0.055);
    this.tone(392, 0.18, 'triangle', 0.09, 0.11);
  }

  toggleSignal() {
    this.tone(520, 0.07, 'sine', 0.06, 0, 680);
  }

  demolish() {
    this.tone(180, 0.11, 'sawtooth', 0.045, 0, 75);
  }

  error() {
    this.tone(175, 0.12, 'sawtooth', 0.04, 0, 120);
  }

  deliver() {
    this.tone(660, 0.08, 'sine', 0.032, 0, 880);
  }

  alert() {
    this.tone(440, 0.12, 'sine', 0.05, 0, 390);
    this.tone(370, 0.16, 'sine', 0.05, 0.14, 330);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.28, 'triangle', 0.08, i * 0.095);
    });
  }

  lose() {
    this.tone(311, 0.25, 'triangle', 0.07, 0, 260);
    this.tone(233, 0.35, 'triangle', 0.07, 0.18, 175);
  }
}

export const sound = new SoundEngine();
