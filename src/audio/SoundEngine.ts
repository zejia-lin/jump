import type { GameEvent, PickupKind, ProjectileKind } from '../core/types.ts';

const MUTE_STORAGE_KEY = 'tank2004_sound_muted_v1';

/**
 * Pure Web Audio API retro-arcade military sound synthesizer (M4).
 * Zero external audio file dependencies; driven strictly by Core GameEvent[].
 * Gracefully degrades to a silent no-op in environments without Web Audio API.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;
  private readonly lastPlayedAt = new Map<string, number>();
  private readonly unlockHandler = (): void => {
    this.unlock();
  };

  constructor() {
    this.muted = this.loadMutedPreference();
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.unlockHandler, { passive: true });
      window.addEventListener('keydown', this.unlockHandler, { passive: true });
    }
  }

  private loadMutedPreference(): boolean {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
      }
    } catch {
      // Ignore storage access failures in private browsing
    }
    return false;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
      }
    } catch {
      // Ignore storage failures
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.playTone(660, 880, 0.08, 'triangle', 0.1);
    }
    return this.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return;
      try {
        this.ctx = new AudioCtor();
        this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  dispose(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.unlockHandler);
      window.removeEventListener('keydown', this.unlockHandler);
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.noiseBuffer = null;
    }
  }

  playEvents(events: readonly GameEvent[]): void {
    if (this.muted || events.length === 0) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    for (const ev of events) {
      switch (ev.type) {
        case 'TANK_FIRED':
          this.playFire(ev.kind, ev.team === 'PLAYER');
          break;
        case 'TILE_DAMAGED':
          if (this.allow('tile_dmg', 45)) {
            this.playNoiseBurst(0.055, 950, 0.08);
          }
          break;
        case 'TILE_DESTROYED':
          if (this.allow('tile_break', 55)) {
            this.playNoiseBurst(0.11, 620, 0.13);
            this.playTone(170, 75, 0.09, 'triangle', 0.09);
          }
          break;
        case 'BULLET_BOUNCED':
          if (this.allow('bounce', 50)) {
            this.playTone(1180, 1620, 0.06, 'square', 0.07);
          }
          break;
        case 'ARMOR_BLOCKED':
          if (this.allow('armor_clang', 55)) {
            this.playTone(540, 290, 0.11, 'sawtooth', 0.11);
            this.playTone(1080, 720, 0.08, 'triangle', 0.08);
          }
          break;
        case 'TANK_SHIELD_HIT':
          if (this.allow('shield_hit', 45)) {
            this.playTone(320, 140, 0.12, 'sawtooth', 0.12);
          }
          break;
        case 'TANK_SLOWED':
          if (this.allow('slowed', 90)) {
            this.playTone(210, 88, 0.22, 'sawtooth', 0.11);
          }
          break;
        case 'TANK_DESTROYED':
          if (this.allow('tank_boom', 65)) {
            this.playExplosion(0.32, 0.2);
          }
          break;
        case 'TANK_TELEPORTED':
          if (this.allow('warp', 80)) {
            this.playTone(280, 1240, 0.22, 'sine', 0.14);
          }
          break;
        case 'EXPLOSION':
          if (ev.kind === 'HE_SHELL' && this.allow('he_boom', 70)) {
            this.playExplosion(0.36, 0.22);
          } else if (ev.kind === 'FLAME_IMPACT' && this.allow('flame_hit', 75)) {
            this.playNoiseBurst(0.22, 420, 0.15);
            this.playTone(240, 110, 0.18, 'triangle', 0.09);
          } else if (ev.kind === 'GRENADE' && this.allow('grenade', 120)) {
            this.playExplosion(0.55, 0.26);
          }
          break;
        case 'MINE_PLACED':
          if (this.allow('mine_set', 60)) {
            this.playTone(460, 320, 0.07, 'triangle', 0.08);
          }
          break;
        case 'MINE_DETECTED':
          if (this.allow('mine_ping', 120)) {
            this.playTone(980, 1320, 0.07, 'sine', 0.06);
          }
          break;
        case 'MINE_DETONATED':
          if (this.allow('mine_boom', 75)) {
            this.playExplosion(0.34, 0.22);
          }
          break;
        case 'FOREST_IGNITED':
          if (this.allow('fire_ign', 140)) {
            this.playNoiseBurst(0.14, 1400, 0.07);
          }
          break;
        case 'PICKUP_COLLECTED':
          this.playPickup(ev.kind);
          break;
        case 'SPIDER_WEB_CAST':
          this.playArpeggio([740, 587, 880, 1175], 0.065, 'sine', 0.11);
          break;
        case 'FIRE_EXTINGUISHED':
          this.playNoiseBurst(0.32, 2200, 0.13);
          break;
        case 'MINE_SWEEPER_ACTIVATED':
          this.playArpeggio([660, 990, 1320], 0.07, 'sine', 0.1);
          break;
        case 'BASE_FORTIFIED':
          this.playArpeggio([392, 523, 659, 784], 0.065, 'triangle', 0.12);
          break;
        case 'BASE_LIFE_GAINED':
          this.playArpeggio([523, 659, 784, 1046], 0.08, 'triangle', 0.15);
          break;
        case 'BASE_UNDER_ATTACK':
        case 'BASE_LIFE_LOST':
          if (this.allow('base_alarm', 240)) {
            this.playArpeggio([880, 622, 880], 0.09, 'sawtooth', 0.15);
          }
          break;
        case 'BASE_DESTROYED':
          this.playExplosion(0.7, 0.28);
          break;
        case 'STAGE_CLEAR':
          this.playArpeggio([523, 659, 784, 1046, 1318], 0.1, 'triangle', 0.16);
          break;
        case 'GAME_OVER':
          this.playArpeggio([392, 349, 311, 261], 0.16, 'sawtooth', 0.14);
          break;
        default:
          break;
      }
    }
  }

  private allow(key: string, minIntervalMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayedAt.get(key) ?? -Infinity;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  private playFire(kind: ProjectileKind, isPlayer: boolean): void {
    const vol = isPlayer ? 1.0 : 0.45;
    switch (kind) {
      case 'MACHINE_GUN':
        if (!this.allow('fire_mg', 42)) return;
        this.playTone(760, 290, 0.04, 'square', 0.065 * vol);
        this.playNoiseBurst(0.03, 1800, 0.05 * vol);
        break;
      case 'AP_SHELL':
        if (!this.allow('fire_ap', 70)) return;
        this.playTone(1380, 220, 0.18, 'sawtooth', 0.13 * vol);
        this.playTone(960, 1480, 0.08, 'sine', 0.08 * vol);
        break;
      case 'HE_SHELL':
        if (!this.allow('fire_he', 80)) return;
        this.playTone(185, 62, 0.2, 'sawtooth', 0.15 * vol);
        this.playNoiseBurst(0.14, 480, 0.12 * vol);
        break;
      case 'FLAME_SHELL':
        if (!this.allow('fire_flame', 70)) return;
        this.playNoiseBurst(0.16, 750, 0.12 * vol);
        this.playTone(320, 145, 0.13, 'triangle', 0.08 * vol);
        break;
      case 'PRIMARY':
      default:
        if (!this.allow(isPlayer ? 'fire_p' : 'fire_e', 50)) return;
        this.playTone(340, 120, 0.09, 'square', 0.09 * vol);
        this.playNoiseBurst(0.05, 1100, 0.06 * vol);
        break;
    }
  }

  private playPickup(kind: PickupKind): void {
    if (!this.allow('pickup', 55)) return;
    if (kind === 'GOLDEN_EAGLE' || kind === 'SUPER_STAR' || kind === 'EXTRA_LIFE') {
      this.playArpeggio([587, 740, 880, 1175], 0.075, 'triangle', 0.15);
    } else if (
      kind === 'SCORE_200' ||
      kind === 'SCORE_500' ||
      kind === 'SCORE_1000' ||
      kind === 'SCORE_2000'
    ) {
      this.playArpeggio([784, 1046], 0.06, 'sine', 0.12);
    } else {
      this.playArpeggio([523, 659, 784], 0.055, 'triangle', 0.11);
    }
  }

  private playTone(
    startHz: number,
    endHz: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, startHz), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endHz), now + durationSec);

    gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  private playArpeggio(
    notesHz: readonly number[],
    stepSec: number,
    type: OscillatorType,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const base = ctx.currentTime;
    notesHz.forEach((hz, idx) => {
      const t0 = base + idx * stepSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(hz, t0);
      gain.gain.setValueAtTime(Math.max(0.0001, volume), t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + stepSec * 1.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + stepSec * 1.2);
    });
  }

  private playNoiseBurst(
    durationSec: number,
    filterHz: number,
    volume: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, filterHz * 0.25), now + durationSec);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + durationSec + 0.01);
  }

  private playExplosion(durationSec: number, volume: number): void {
    this.playNoiseBurst(durationSec, 560, volume);
    this.playTone(135, 36, durationSec * 0.85, 'sawtooth', volume * 0.72);
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.8);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 20042026;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }
    return buf;
  }
}
