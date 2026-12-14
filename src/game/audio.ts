/**
 * Web Audio API procedural sound synthesizer (v2.0 expanded).
 * Crisp arcade/indie feedback with zero external audio assets.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureCtx();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14,
    delay = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainPeak = 0.12, filterFreq = 1200): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public jump(isDouble = false): void {
    if (isDouble) {
      this.playTone(360, 780, 0.13, 'triangle', 0.14);
    } else {
      this.playTone(230, 560, 0.14, 'triangle', 0.15);
    }
  }

  public bounce(): void {
    this.playTone(190, 880, 0.22, 'sine', 0.18);
  }

  public land(): void {
    this.playTone(140, 70, 0.07, 'sine', 0.09);
  }

  public orbitFlow(): void {
    this.playTone(420, 720, 0.1, 'sine', 0.09);
  }

  public playDash(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    // Crisp swept bandpass noise whoosh
    const now = ctx.currentTime;
    const dur = 0.13;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.4, now);
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    // Quick upward/downward synth zip for kinetic punch
    this.playTone(280, 720, 0.055, 'triangle', 0.095);
    this.playTone(680, 210, 0.09, 'sine', 0.075, 0.032);
  }

  public shoot(kind: 'pulse' | 'glaive' | 'scatter' | 'arc' | 'melee' | 'heavy' | 'laser' | 'blackhole'): void {
    switch (kind) {
      case 'pulse':
        this.playTone(720, 260, 0.08, 'square', 0.07);
        break;
      case 'glaive':
        this.playTone(540, 920, 0.12, 'sawtooth', 0.07);
        break;
      case 'scatter':
        this.playNoise(0.09, 0.13, 950);
        this.playTone(260, 90, 0.1, 'sawtooth', 0.1);
        break;
      case 'arc':
        this.playTone(1100, 420, 0.09, 'sawtooth', 0.08);
        this.playTone(1500, 700, 0.06, 'square', 0.05, 0.02);
        break;
      case 'melee':
        this.playNoise(0.08, 0.11, 2100);
        this.playTone(460, 200, 0.09, 'triangle', 0.11);
        break;
      case 'heavy':
        this.playNoise(0.14, 0.16, 600);
        this.playTone(190, 58, 0.18, 'sawtooth', 0.15);
        break;
      case 'laser':
        this.playTone(1240, 560, 0.14, 'sawtooth', 0.1);
        break;
      case 'blackhole':
        this.playTone(220, 85, 0.28, 'sine', 0.16);
        this.playTone(110, 420, 0.24, 'triangle', 0.1, 0.06);
        break;
    }
  }

  public parry(): void {
    this.playTone(920, 1680, 0.11, 'triangle', 0.14);
    this.playTone(1380, 2100, 0.08, 'sine', 0.1, 0.03);
  }

  public weaponSwap(): void {
    this.playTone(380, 620, 0.07, 'triangle', 0.09);
  }

  public weaponPickup(): void {
    this.playTone(440, 660, 0.08, 'triangle', 0.12);
    this.playTone(660, 990, 0.12, 'sine', 0.12, 0.07);
  }

  public mpEmpty(): void {
    this.playTone(180, 120, 0.08, 'square', 0.08);
  }

  public hit(crit = false): void {
    if (crit) {
      this.playTone(640, 1220, 0.09, 'triangle', 0.12);
    } else {
      this.playTone(320, 160, 0.06, 'square', 0.07);
    }
  }

  public enemyDie(): void {
    this.playTone(440, 110, 0.16, 'sawtooth', 0.12);
    this.playNoise(0.11, 0.09, 1400);
  }

  public skill(kind: 'nova' | 'slash' | 'chrono' | 'aegis' | 'beacon' | 'wingman' | 'supernova'): void {
    switch (kind) {
      case 'nova':
        this.playTone(150, 520, 0.12, 'sawtooth', 0.14);
        this.playTone(520, 90, 0.24, 'triangle', 0.15, 0.06);
        break;
      case 'slash':
        this.playNoise(0.15, 0.15, 2400);
        this.playTone(900, 260, 0.16, 'sawtooth', 0.12);
        break;
      case 'chrono':
        this.playTone(880, 220, 0.35, 'sine', 0.15);
        this.playTone(660, 165, 0.35, 'triangle', 0.1, 0.05);
        break;
      case 'aegis':
        this.playTone(320, 640, 0.16, 'sine', 0.14);
        this.playTone(480, 960, 0.18, 'triangle', 0.12, 0.07);
        break;
      case 'beacon':
        this.playTone(300, 740, 0.18, 'triangle', 0.14);
        this.playTone(740, 480, 0.16, 'sine', 0.1, 0.08);
        break;
      case 'wingman':
        this.playTone(580, 1160, 0.11, 'square', 0.09);
        this.playTone(760, 1340, 0.12, 'triangle', 0.1, 0.07);
        break;
      case 'supernova':
        this.playTone(520, 180, 0.22, 'sine', 0.14);
        this.playTone(180, 62, 0.34, 'sawtooth', 0.18, 0.16);
        this.playNoise(0.24, 0.15, 900);
        break;
    }
  }

  public diamond(): void {
    this.playTone(740, 1180, 0.09, 'sine', 0.11);
    this.playTone(1180, 1560, 0.1, 'triangle', 0.08, 0.05);
  }

  public mpOrb(): void {
    this.playTone(620, 940, 0.08, 'sine', 0.08);
  }

  public flavor(): void {
    this.playTone(523, 784, 0.1, 'triangle', 0.13);
    this.playTone(784, 1046, 0.13, 'sine', 0.13, 0.07);
  }

  public shieldRegen(): void {
    this.playTone(460, 690, 0.09, 'sine', 0.07);
  }

  public shieldBreak(): void {
    this.playTone(520, 160, 0.18, 'sawtooth', 0.15);
    this.playNoise(0.12, 0.11, 1600);
  }

  public hurt(): void {
    this.playTone(210, 75, 0.24, 'sawtooth', 0.18);
    this.playNoise(0.16, 0.14, 600);
  }

  public shieldBlock(): void {
    this.playTone(420, 880, 0.14, 'sine', 0.15);
    this.playTone(880, 620, 0.14, 'triangle', 0.12, 0.05);
  }

  public crumbleBreak(): void {
    this.playNoise(0.2, 0.14, 700);
    this.playTone(180, 65, 0.22, 'square', 0.1);
  }

  public crumbleRespawn(): void {
    this.playTone(260, 520, 0.16, 'sine', 0.09);
  }

  public chomp(): void {
    this.playTone(280, 95, 0.14, 'sawtooth', 0.18);
    this.playNoise(0.1, 0.14, 900);
    this.playTone(440, 660, 0.12, 'triangle', 0.13, 0.18);
    this.playTone(660, 880, 0.16, 'triangle', 0.14, 0.28);
    this.playTone(880, 1320, 0.24, 'sine', 0.15, 0.39);
  }

  public uiMove(): void {
    this.playTone(520, 620, 0.045, 'triangle', 0.07);
  }

  public uiConfirm(): void {
    this.playTone(520, 880, 0.1, 'triangle', 0.11);
  }

  public laserFire(): void {
    this.playTone(880, 210, 0.24, 'sawtooth', 0.13);
    this.playNoise(0.18, 0.1, 2200);
  }

  public mortarPop(): void {
    this.playTone(260, 80, 0.16, 'triangle', 0.14);
    this.playNoise(0.14, 0.11, 750);
  }

  public enemySpread(): void {
    this.playTone(480, 290, 0.11, 'sine', 0.08);
  }

  public styleRankUp(rank: 'A' | 'S'): void {
    if (rank === 'A') {
      // Crisp ascending cyan-gold triad chime
      this.playTone(523.25, 587.33, 0.1, 'triangle', 0.12, 0);
      this.playTone(659.25, 783.99, 0.13, 'sine', 0.13, 0.055);
      this.playTone(1046.5, 1174.66, 0.16, 'sine', 0.09, 0.11);
    } else {
      // Radiant S-rank Supernova chord + shockwave punch
      this.playTone(220, 72, 0.24, 'sine', 0.17, 0);
      this.playNoise(0.18, 0.13, 1800);
      this.playTone(587.33, 880, 0.15, 'triangle', 0.13, 0.02);
      this.playTone(880, 1174.66, 0.2, 'sine', 0.13, 0.07);
      this.playTone(1174.66, 1567.98, 0.28, 'sine', 0.11, 0.13);
    }
  }
}

export const sfx = new SoundEngine();
