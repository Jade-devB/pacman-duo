(function (global) {
  'use strict';

  const PacManDuo = (global.PacManDuo = global.PacManDuo || {});

  /**
   * Synthétiseur rétro Web Audio API (aucun fichier audio externe requis).
   */
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.chompToggle = false;
      this.lastChompAt = 0;
    }

    ensureContext() {
      if (this.muted) return null;
      try {
        if (!this.ctx) {
          const AudioCtx = global.AudioContext || global.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
          }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      } catch (_) {
        return null;
      }
    }

    playTone(freqStart, freqEnd, duration, type = 'square', volume = 0.08, delay = 0) {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, now);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
        }
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch (_) {
        // Ignorer si l'audio est restreint par le navigateur
      }
    }

    chomp() {
      const now = performance.now();
      if (now - this.lastChompAt < 65) return;
      this.lastChompAt = now;
      this.chompToggle = !this.chompToggle;
      if (this.chompToggle) {
        this.playTone(320, 480, 0.065, 'triangle', 0.07);
      } else {
        this.playTone(460, 290, 0.065, 'triangle', 0.07);
      }
    }

    powerPellet() {
      this.playTone(220, 680, 0.18, 'sawtooth', 0.07, 0);
      this.playTone(330, 880, 0.18, 'sawtooth', 0.06, 0.12);
    }

    eatGhost() {
      this.playTone(380, 1180, 0.2, 'square', 0.09, 0);
    }

    eatFruit() {
      this.playTone(523, 659, 0.08, 'triangle', 0.09, 0);
      this.playTone(659, 988, 0.14, 'triangle', 0.09, 0.08);
    }

    death() {
      this.playTone(540, 140, 0.45, 'sawtooth', 0.09, 0);
      this.playTone(300, 90, 0.35, 'square', 0.06, 0.15);
    }

    startJingle() {
      const notes = [523, 659, 784, 659, 1046];
      notes.forEach((f, i) => {
        this.playTone(f, f * 1.02, 0.11, 'square', 0.065, i * 0.1);
      });
    }

    levelClear() {
      const notes = [523, 587, 659, 784, 1046, 1318];
      notes.forEach((f, i) => {
        this.playTone(f, f, 0.12, 'triangle', 0.08, i * 0.09);
      });
    }

    extraLife() {
      const notes = [784, 988, 1175, 1568];
      notes.forEach((f, i) => {
        this.playTone(f, f, 0.1, 'triangle', 0.085, i * 0.08);
      });
    }
  }

  PacManDuo.SoundFX = SoundFX;
})(window);
