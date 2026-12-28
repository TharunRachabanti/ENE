/**
 * ENE Audio Manager — supports two seamless BGM modes:
 *   1) Drop-in custom soundtrack at `/audio/bgm.mp3` (or `/audio/bgm.ogg`)
 *      with automatic detection, looping, smooth fade-in, volume & mute control.
 *   2) Goa-sunset indie-acoustic Web Audio groove fallback (plucked acoustic
 *      chord arpeggio + warm bassline + light brushed shaker/rim pulse) when no
 *      custom track is placed in `apps/game-client/public/audio/`.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private volume = 0.5;
  private duckFactor = 1;
  private step = 0;

  private customBgm: HTMLAudioElement | null = null;
  private customBgmChecked = false;
  private customBgmAvailable = false;
  private fadeTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    if (!this.customBgmChecked) {
      this.customBgmChecked = true;
      void this.probeCustomBgm();
    } else if (this.musicEnabled) {
      this.startActiveMusic();
    }
  }

  private async probeCustomBgm(): Promise<void> {
    const candidates = ["/audio/bgm.mp3", "/audio/bgm.ogg"];
    for (const src of candidates) {
      try {
        const res = await fetch(src, { method: "HEAD" });
        const ct = res.headers.get("content-type") ?? "";
        if (res.ok && !ct.includes("text/html")) {
          const audio = new Audio(src);
          audio.loop = true;
          audio.preload = "auto";
          audio.volume = 0;
          this.customBgm = audio;
          this.customBgmAvailable = true;
          if (this.musicEnabled) this.startCustomBgm();
          return;
        }
      } catch {
        // Silently fall back to indie acoustic groove
      }
    }
    this.customBgmAvailable = false;
    if (this.musicEnabled) this.startIndieAcousticGroove();
  }

  private startActiveMusic(): void {
    if (this.customBgmAvailable && this.customBgm) {
      this.stopAcousticGroove();
      this.startCustomBgm();
    } else {
      this.startIndieAcousticGroove();
    }
  }

  private startCustomBgm(): void {
    if (!this.customBgm) return;
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    const targetVol = this.volume * 0.55;
    this.customBgm.play().catch(() => {});
    this.fadeTimer = window.setInterval(() => {
      if (!this.customBgm || !this.musicEnabled) {
        if (this.fadeTimer !== null) {
          window.clearInterval(this.fadeTimer);
          this.fadeTimer = null;
        }
        return;
      }
      const next = Math.min(targetVol, this.customBgm.volume + 0.03);
      this.customBgm.volume = next;
      if (next >= targetVol && this.fadeTimer !== null) {
        window.clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, 60);
  }

  private stopCustomBgm(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.customBgm) {
      this.customBgm.pause();
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startActiveMusic();
    } else {
      this.stopCustomBgm();
      this.stopAcousticGroove();
    }
  }

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    this.applyCustomBgmVolume();
  }

  /** Smoothly ducks background music (~40% lower) when friends are speaking on voice chat. */
  setDucking(active: boolean): void {
    const target = active ? 0.58 : 1;
    if (this.duckFactor === target) return;
    this.duckFactor = target;
    this.applyCustomBgmVolume();
  }

  private applyCustomBgmVolume(): void {
    if (this.customBgm && this.musicEnabled) {
      this.customBgm.volume = this.volume * 0.55 * this.duckFactor;
    }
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
    this.playTone(490, 650, 0.08, "triangle", 0.12);
  }

  playChime(): void {
    this.playTone(587.33, 587.33, 0.13, "sine", 0.12, 0);
    this.playTone(880, 880, 0.2, "sine", 0.1, 0.09);
  }

  playEmote(): void {
    this.playTone(440, 660, 0.11, "triangle", 0.1, 0);
    this.playTone(660, 880, 0.13, "sine", 0.09, 0.08);
  }

  playDoorLocked(): void {
    this.playTone(210, 175, 0.12, "triangle", 0.08, 0);
    this.playTone(175, 145, 0.15, "triangle", 0.06, 0.1);
  }

  playDoorStep(): void {
    this.playTone(330, 440, 0.1, "triangle", 0.1, 0);
    this.playTone(494, 587, 0.13, "sine", 0.08, 0.07);
  }

  playSwitch(): void {
    this.playTone(720, 520, 0.06, "triangle", 0.09);
  }

  playPhoneRing(): void {
    this.playTone(620, 660, 0.16, "triangle", 0.08, 0);
    this.playTone(620, 660, 0.16, "triangle", 0.08, 0.2);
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
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /**
   * Warm Goa-sunset indie-acoustic groove (Dmaj7 → Bm7 → Gmaj7 → A6)
   * with plucked guitar notes, mellow bassline, and gentle offbeat rim-tick.
   */
  private startIndieAcousticGroove(): void {
    if (this.musicTimer !== null) return;

    const progression = [
      { bass: 146.83, guitar: [293.66, 369.99, 440.0, 554.37, 440.0, 369.99, 554.37, 440.0] }, // Dmaj7
      { bass: 123.47, guitar: [246.94, 293.66, 369.99, 440.0, 369.99, 293.66, 440.0, 369.99] }, // Bm7
      { bass: 196.0, guitar: [293.66, 369.99, 493.88, 587.33, 493.88, 369.99, 587.33, 493.88] }, // Gmaj7
      { bass: 110.0, guitar: [277.18, 329.63, 440.0, 554.37, 440.0, 329.63, 554.37, 440.0] }, // A6
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
      const bar = progression[Math.floor(this.step / 8) % progression.length];
      const beat = this.step % 8;
      this.step += 1;
      const now = this.ctx.currentTime;

      // Plucked acoustic guitar string (warm filtered triangle)
      const note = bar.guitar[beat];
      this.playPluck(this.ctx, note, now, 0.42, 0.045 * this.volume * this.duckFactor, 1500);

      // Warm bass on beats 0 and 4
      if (beat === 0 || beat === 4) {
        this.playPluck(
          this.ctx,
          beat === 0 ? bar.bass : bar.bass * 1.5,
          now,
          0.65,
          0.055 * this.volume * this.duckFactor,
          420
        );
      }

      // Soft acoustic body rim/shaker tap on offbeats
      if (beat === 2 || beat === 6) {
        this.playSoftTick(this.ctx, now, 0.018 * this.volume * this.duckFactor);
      }
    }, 290); // ~103 BPM relaxed road-trip bounce
  }

  private playPluck(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    cutoffHz: number
  ): void {
    if (peakGain <= 0.0005) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoffHz, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoffHz * 0.35), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private playSoftTick(ctx: AudioContext, startTime: number, peakGain: number): void {
    if (peakGain <= 0.0005) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1180, startTime);
    osc.frequency.exponentialRampToValueAtTime(420, startTime + 0.04);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.05);
  }

  private stopAcousticGroove(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  destroy(): void {
    this.stopCustomBgm();
    this.stopAcousticGroove();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioManager = new AudioManager();
