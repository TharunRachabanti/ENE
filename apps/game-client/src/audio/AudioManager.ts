/**
 * Lightweight Web Audio synthesizer for cozy ENE sound effects & soft ambient music.
 * Avoids external copyrighted MP3 dependencies during V1 development.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private volume = 0.5;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
        /* User gesture required before playback */
      });
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
    if (this.musicEnabled && this.musicTimer === null) {
      this.startAmbientLoop();
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startAmbientLoop();
    } else {
      this.stopAmbientLoop();
    }
  }

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  getVolume(): number {
    return this.volume;
  }

  playPop(): void {
    this.playTone(520, 680, 0.09, "triangle", 0.14);
  }

  playChime(): void {
    this.playTone(587.33, 587.33, 0.14, "sine", 0.14, 0);
    this.playTone(880, 880, 0.22, "sine", 0.12, 0.09);
  }

  playEmote(): void {
    this.playTone(440, 660, 0.12, "triangle", 0.12, 0);
    this.playTone(660, 880, 0.14, "sine", 0.1, 0.08);
  }

  playDoorLocked(): void {
    this.playTone(210, 170, 0.14, "square", 0.06, 0);
    this.playTone(170, 140, 0.16, "square", 0.05, 0.11);
  }

  playDoorStep(): void {
    this.playTone(320, 420, 0.11, "triangle", 0.11, 0);
    this.playTone(460, 560, 0.14, "sine", 0.09, 0.08);
  }

  playSwitch(): void {
    this.playTone(720, 520, 0.07, "triangle", 0.1);
  }

  playPhoneRing(): void {
    this.playTone(640, 680, 0.18, "triangle", 0.09, 0);
    this.playTone(640, 680, 0.18, "triangle", 0.09, 0.22);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainScale: number,
    delay = 0
  ): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    const peak = Math.max(0.001, gainScale * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private startAmbientLoop(): void {
    if (this.musicTimer !== null) return;
    // Soft warm pentatonic cozy villa music-box notes
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
    ];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
      const chord = chords[Math.floor(this.step / 4) % chords.length];
      const note = chord[this.step % chord.length];
      this.step += 1;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note * 2, now);
      const peak = Math.max(0.001, 0.032 * this.volume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    }, 900);
  }

  private stopAmbientLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  destroy(): void {
    this.stopAmbientLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioManager = new AudioManager();
