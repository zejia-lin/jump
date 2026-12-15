import { yawToRight } from '../sim/constants.ts';
import type {
  Event3D,
  ProjectileKind3D,
  Snapshot3D,
} from '../sim/types.ts';

const MUTE_STORAGE_KEY = 'tank3d_sound_muted_v1';

type OfficialSampleKey =
  | 'bom'
  | 'bom1'
  | 'box'
  | 'box1'
  | 'sam02'
  | 'sas12'
  | 'select';

const OFFICIAL_SAMPLE_URLS: Record<OfficialSampleKey, string> = {
  bom: '/audio/BOM.WAV',
  bom1: '/audio/BOM1.WAV',
  box: '/audio/BOX.WAV',
  box1: '/audio/BOX1.WAV',
  sam02: '/audio/SAM_02.WAV',
  sas12: '/audio/SAS_12.WAV',
  select: '/audio/Select.wav',
};

/**
 * Exact measured leading-silence offsets (seconds of buffer time) for each
 * official Tank 2004 WAV so every triggered shot/explosion/impact lands with zero latency.
 */
const SAMPLE_ONSET_SEC: Record<OfficialSampleKey, number> = {
  bom: 0.012,
  bom1: 0.200,
  box: 0.040,
  box1: 0.184,
  sam02: 0,
  sas12: 0,
  select: 0,
};

/**
 * Per-sample loudness normalization factors derived from measured 300ms active RMS
 * so quiet samples (BOX1/BOX/Select) and loud samples (BOM1/SAM_02/SAS_12) sit at
 * the exact same balanced perceived loudness as synthesized SFX.
 */
const SAMPLE_NORM_GAIN: Record<OfficialSampleKey, number> = {
  bom: 0.82,
  bom1: 0.58,
  box: 1.15,
  box1: 1.65,
  sam02: 0.78,
  sas12: 0.78,
  select: 1.65,
};

interface SpatialMix {
  gain: number;
  pan: number;
  distance: number;
}

interface FireAmbientNodes {
  brownSrc: AudioBufferSourceNode;
  panner: StereoPannerNode | null;
  lowGain: GainNode;
  busGain: GainNode;
}

/**
 * Spatial 3D Audio Engine for Tank 2004 3D:
 * - Loads the 7 official Tank 2004 WAVs with exact onset trimming & RMS normalization
 * - 3D distance attenuation & camera-yaw-relative stereo panning
 * - Enemy PRIMARY fire stays silent; crisp biu-biu MG; crisp stainless cutlery clinks
 * - Subtle spatial campfire crackle on active 3D fireZones
 */
export class Sound3D {
  private ctx: AudioContext | null = null;
  private masterBus: GainNode | null = null;
  private synthBus: GainNode | null = null;
  private outputGain: GainNode | null = null;

  private readonly samples = new Map<OfficialSampleKey, AudioBuffer>();
  private samplesLoading = false;

  private whiteNoise: AudioBuffer | null = null;
  private brownNoise: AudioBuffer | null = null;
  private fireAmbient: FireAmbientNodes | null = null;
  private fireCrackleCooldown = 0;

  private activeExplosionVoices = 0;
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
      // Ignore storage access failures
    }
    return false;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.outputGain) {
      const now = this.ctx.currentTime;
      this.outputGain.gain.cancelScheduledValues(now);
      this.outputGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.02);
    }
    if (muted) {
      this.setFireAmbientLevel(0, 0);
    }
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
      this.playSample('select', { volume: 0.45 });
    }
    return this.muted;
  }

  playUiClick(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.playSample('select', { volume: 0.42, playbackRate: 1.04 });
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
        const ctx = new AudioCtor();
        this.ctx = ctx;
        this.setupMasterChain(ctx);
        this.whiteNoise = this.buildNoiseBuffer(ctx, 'white');
        this.brownNoise = this.buildNoiseBuffer(ctx, 'brown');
        this.fireAmbient = this.setupFireAmbient(ctx);
        void this.loadOfficialSamples(ctx);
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
    if (this.fireAmbient) {
      try {
        this.fireAmbient.brownSrc.stop();
      } catch {
        // Ignore already-stopped nodes
      }
      this.fireAmbient = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterBus = null;
      this.synthBus = null;
      this.outputGain = null;
      this.whiteNoise = null;
      this.brownNoise = null;
      this.samples.clear();
      this.samplesLoading = false;
    }
  }

  /**
   * Subtle spatial wooden campfire crackle on active 3D fireZones.
   */
  updateAmbient(snapshot: Snapshot3D, cameraYaw: number, dtSec: number): void {
    if (!this.ctx || !this.fireAmbient) return;

    const fires =
      snapshot.status === 'PLAYING' && !this.muted ? snapshot.fireZones : [];

    if (fires.length === 0 || this.ctx.state !== 'running') {
      this.setFireAmbientLevel(0, 0);
      this.fireCrackleCooldown = 0.06;
      return;
    }

    let bestMix: SpatialMix = { gain: 0, pan: 0, distance: Infinity };
    let nearbyCount = 0;
    for (const f of fires) {
      const m = this.computeSpatialMix(f.x, f.z, snapshot, cameraYaw, 7.5, 38, 0);
      if (m.distance < 24) {
        nearbyCount++;
      }
      if (m.gain > bestMix.gain) {
        bestMix = m;
      }
    }

    if (bestMix.gain < 0.05) {
      this.setFireAmbientLevel(0, 0);
      return;
    }

    const densityBoost = Math.min(1.25, 0.85 + Math.log2(1 + nearbyCount) * 0.14);
    const ambientLevel = Math.min(0.3, bestMix.gain * 0.26 * densityBoost);
    this.setFireAmbientLevel(ambientLevel, bestMix.pan);

    this.fireCrackleCooldown -= Math.max(0, dtSec);
    if (this.fireCrackleCooldown <= 0) {
      const popGain = (0.03 + Math.random() * 0.04) * bestMix.gain * densityBoost;
      if (popGain >= 0.007) {
        this.playFireCracklePop(0, popGain, bestMix.pan, Math.random() < 0.3);
      }
      const interval = Math.max(0.11, 0.28 - bestMix.gain * 0.12);
      this.fireCrackleCooldown = interval * (0.55 + Math.random() * 1.1);
    }
  }

  playEvents(
    events: readonly Event3D[],
    snapshot: Snapshot3D,
    cameraYaw: number,
  ): void {
    if (this.muted || events.length === 0) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    for (const ev of events) {
      switch (ev.type) {
        case 'TANK_FIRED': {
          const isPlayer = ev.team === 'PLAYER';
          const spatial = isPlayer
            ? { gain: 1, pan: 0, distance: 0 }
            : this.computeSpatialMix(ev.x, ev.z, snapshot, cameraYaw, 10, 62, 0.08);
          this.playFire(ev.kind, isPlayer, spatial);
          break;
        }
        case 'VOXEL_DAMAGED': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            8,
            40,
            0,
          );
          if (spatial.gain >= 0.2 && this.allow('voxel_dmg', 90)) {
            this.playMasonryChip(0.75 * spatial.gain, spatial.pan);
          }
          break;
        }
        case 'VOXEL_DESTROYED': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            9,
            46,
            0,
          );
          if (spatial.gain >= 0.16 && this.allow('voxel_break', 100)) {
            this.playBrickCrumble(0.74 * spatial.gain, spatial.pan);
          }
          break;
        }
        case 'BULLET_BOUNCED': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            8,
            38,
            0,
          );
          if (spatial.gain >= 0.18 && this.allow('bounce', 90)) {
            this.playBulletBounced(0.56 * spatial.gain, spatial.pan);
          }
          break;
        }
        case 'ARMOR_BLOCKED': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            10,
            52,
            0.06,
          );
          if (spatial.gain >= 0.14 && this.allow('armor_clang', 85)) {
            this.playArmorBlocked(0.76 * spatial.gain, spatial.pan);
          }
          break;
        }
        case 'TANK_HIT': {
          const isPlayer = ev.team === 'PLAYER';
          const spatial = isPlayer
            ? this.computeSpatialMix(ev.fromX, ev.fromZ, snapshot, cameraYaw, 6, 48, 0.55)
            : this.computeSpatialMix(ev.x, ev.z, snapshot, cameraYaw, 10, 52, 0.08);
          if (spatial.gain >= 0.14 && this.allow('tank_hit', 80)) {
            this.playShieldHit((isPlayer ? 0.88 : 0.76) * spatial.gain, spatial.pan);
          }
          break;
        }
        case 'TANK_DESTROYED': {
          const isPlayer = ev.team === 'PLAYER';
          const spatial = isPlayer
            ? { gain: 1, pan: 0, distance: 0 }
            : this.computeSpatialMix(ev.x, ev.z, snapshot, cameraYaw, 12, 72, 0.14);
          if (this.allow('tank_boom', 95)) {
            this.playExplosionSample('bom1', {
              volume: (isPlayer ? 0.82 : 0.7) * spatial.gain,
              playbackRate: 0.98 * this.jitter(0.04),
              pan: spatial.pan,
            });
          }
          break;
        }
        case 'TANK_SPAWNED': {
          if (ev.team === 'PLAYER') {
            this.playSample('sas12', { volume: 0.44, playbackRate: 1.08, maxDuration: 0.35 });
          } else {
            const spatial = this.computeSpatialMix(ev.x, ev.z, snapshot, cameraYaw, 8, 36, 0);
            if (spatial.gain >= 0.25 && this.allow('enemy_spawn', 300)) {
              this.playSample('sas12', {
                volume: 0.28 * spatial.gain,
                playbackRate: 1.24,
                maxDuration: 0.25,
                pan: spatial.pan,
              });
            }
          }
          break;
        }
        case 'EXPLOSION': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            12,
            76,
            0.12,
          );
          if (ev.kind === 'HE_SHELL' && this.allow('he_boom', 110)) {
            this.playExplosionSample('bom', {
              volume: 0.78 * spatial.gain,
              playbackRate: 1.0 * this.jitter(0.03),
              pan: spatial.pan,
            });
          } else if (ev.kind === 'MINE' && this.allow('mine_boom', 95)) {
            this.playExplosionSample('bom1', {
              volume: 0.84 * spatial.gain,
              playbackRate: 0.96 * this.jitter(0.04),
              pan: spatial.pan,
            });
          } else if (ev.kind === 'GRENADE' && this.allow('grenade_boom', 160)) {
            this.playExplosionSample('bom', {
              volume: 0.92,
              playbackRate: 0.9,
              pan: 0,
            });
          } else if (ev.kind === 'FLAME_IMPACT' && this.allow('flame_hit', 120)) {
            if (spatial.gain >= 0.14) {
              this.playFlameFlareUp(0.8 * spatial.gain, spatial.pan);
            }
          } else if (ev.kind === 'BASE' && this.allow('base_boom', 150)) {
            this.playExplosionSample('bom', {
              volume: 0.9,
              playbackRate: 0.86,
              pan: spatial.pan,
            });
          }
          break;
        }
        case 'MINE_PLACED': {
          const isPlayer = ev.ownerTeam === 'PLAYER';
          const spatial = isPlayer
            ? { gain: 1, pan: 0, distance: 0 }
            : this.computeSpatialMix(ev.x, ev.z, snapshot, cameraYaw, 10, 52, 0.08);
          if (spatial.gain >= 0.14 && this.allow('mine_place', 85)) {
            this.playSample('box', {
              volume: (isPlayer ? 0.66 : 0.44) * spatial.gain,
              playbackRate: (isPlayer ? 1.04 : 0.94) * this.jitter(0.03),
              pan: spatial.pan,
            });
          }
          break;
        }
        case 'MINE_DETECTED': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            10,
            56,
            0.16,
          );
          if (this.allow('mine_detect', 150)) {
            this.playSample('select', {
              volume: 0.56 * spatial.gain,
              playbackRate: 1.48 * this.jitter(0.03),
              pan: spatial.pan,
            });
          }
          break;
        }
        case 'MINE_DETONATED': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            12,
            76,
            0.14,
          );
          if (this.allow('mine_boom', 95)) {
            this.playExplosionSample('bom1', {
              volume: 0.84 * spatial.gain,
              playbackRate: 0.96 * this.jitter(0.04),
              pan: spatial.pan,
            });
          }
          break;
        }
        case 'PICKUP_COLLECTED': {
          const isPlayer = ev.byTeam === 'PLAYER';
          const spatial = isPlayer
            ? { gain: 1, pan: 0, distance: 0 }
            : this.computeSpatialMix(ev.x, ev.z, snapshot, cameraYaw, 10, 52, 0.08);
          const isRare =
            ev.rarity === 'T3' ||
            ev.rarity === 'T4' ||
            ev.category === 'EQUIPMENT';
          if (isRare) {
            if (this.allow('sfx_sam02', 120)) {
              this.playSample('sam02', {
                volume: (isPlayer ? 0.72 : 0.42) * spatial.gain,
                playbackRate: ev.rarity === 'T4' ? 1.06 : 1.0,
                pan: spatial.pan,
              });
            }
          } else {
            if (this.allow('sfx_sas12', 110)) {
              this.playSample('sas12', {
                volume: (isPlayer ? 0.64 : 0.36) * spatial.gain,
                playbackRate: 1.05 * this.jitter(0.02),
                pan: spatial.pan,
              });
            }
          }
          break;
        }
        case 'EQUIPMENT_DROPPED': {
          const spatial = this.computeSpatialMix(
            ev.x,
            ev.z,
            snapshot,
            cameraYaw,
            10,
            56,
            0.08,
          );
          if (spatial.gain >= 0.16 && this.allow('equip_drop', 120)) {
            this.playSample('box', {
              volume: 0.46 * spatial.gain,
              playbackRate: 1.16,
              pan: spatial.pan,
            });
          }
          break;
        }
        case 'SPIDER_WEB_CAST':
        case 'BASE_LIFE_GAINED': {
          if (this.allow('sfx_sam02', 120)) {
            this.playSample('sam02', {
              volume: 0.74,
              playbackRate: ev.type === 'BASE_LIFE_GAINED' ? 1.08 : 0.96,
            });
          }
          break;
        }
        case 'BASE_FORTIFIED':
        case 'FIRE_EXTINGUISHED':
        case 'MINE_SWEEPER_ACTIVATED': {
          if (this.allow('sfx_sas12', 110)) {
            this.playSample('sas12', {
              volume: 0.68,
              playbackRate:
                ev.type === 'MINE_SWEEPER_ACTIVATED'
                  ? 1.14
                  : ev.type === 'FIRE_EXTINGUISHED'
                    ? 0.96
                    : 1.02,
            });
          }
          break;
        }
        case 'TANK_SLOWED': {
          const isPlayer = ev.tankId === 'player';
          const spatial = isPlayer
            ? { gain: 1, pan: 0, distance: 0 }
            : this.computeSpatialMix(ev.x, ev.z, snapshot, cameraYaw, 10, 52, 0.08);
          if (spatial.gain >= 0.15 && this.allow('tank_slowed', 140)) {
            this.playTankSlowedClatter((isPlayer ? 0.9 : 0.68) * spatial.gain, spatial.pan);
          }
          break;
        }
        case 'TANK_LAUNCHED': {
          const isPlayer = ev.tankId === 'player';
          const spatial = isPlayer
            ? { gain: 1, pan: 0, distance: 0 }
            : this.computeSpatialMix(
                ev.fromX,
                ev.fromZ,
                snapshot,
                cameraYaw,
                12,
                64,
                0.12,
              );
          if (spatial.gain >= 0.15 && this.allow('tank_launched', 150)) {
            this.playTankLaunchWhoosh((isPlayer ? 0.95 : 0.72) * spatial.gain, spatial.pan);
          }
          break;
        }
        case 'BASE_UNDER_ATTACK': {
          if (this.allow('base_alarm', 340)) {
            this.playSample('box1', {
              volume: 0.62,
              playbackRate: 0.72,
              maxDuration: 0.45,
            });
          }
          break;
        }
        case 'ENEMY_NEAR_BASE': {
          if (this.allow('base_warn_ping', 3600)) {
            this.playSample('select', {
              volume: 0.34,
              playbackRate: 1.28,
            });
          }
          break;
        }
        case 'BASE_DESTROYED': {
          this.playExplosionSample('bom', { volume: 0.88, playbackRate: 0.86 });
          break;
        }
        case 'STAGE_CLEAR': {
          this.playSample('sam02', { volume: 0.72, playbackRate: 1.0 });
          break;
        }
        case 'GAME_OVER': {
          this.playSample('bom', { volume: 0.7, playbackRate: 0.75 });
          break;
        }
      }
    }
  }

  private async loadOfficialSamples(ctx: AudioContext): Promise<void> {
    if (this.samplesLoading || typeof fetch === 'undefined') return;
    this.samplesLoading = true;

    const entries = Object.entries(OFFICIAL_SAMPLE_URLS) as [
      OfficialSampleKey,
      string,
    ][];

    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const resp = await fetch(url);
          if (!resp.ok) return;
          const arrayBuf = await resp.arrayBuffer();
          if (this.ctx !== ctx) return;
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          if (this.ctx === ctx) {
            this.samples.set(key, decoded);
          }
        } catch {
          // Gracefully fall back if a sample fails to load
        }
      }),
    );
  }

  private setupMasterChain(ctx: AudioContext): void {
    const masterBus = ctx.createGain();
    masterBus.gain.value = 0.9;

    const synthBus = ctx.createGain();
    synthBus.gain.value = 1.45;

    const synthBand = ctx.createBiquadFilter();
    synthBand.type = 'lowpass';
    synthBand.frequency.value = 5900;
    synthBand.Q.value = 0.65;

    const synthRetro = ctx.createWaveShaper();
    synthRetro.curve = this.buildVintageDacCurve();
    synthRetro.oversample = 'none';

    synthBus.connect(synthBand);
    synthBand.connect(synthRetro);
    synthRetro.connect(masterBus);

    const subCut = ctx.createBiquadFilter();
    subCut.type = 'highpass';
    subCut.frequency.value = 42;
    subCut.Q.value = 0.7;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 14;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const outputGain = ctx.createGain();
    outputGain.gain.value = this.muted ? 0 : 1;

    masterBus.connect(subCut);
    subCut.connect(compressor);
    compressor.connect(outputGain);
    outputGain.connect(ctx.destination);

    this.masterBus = masterBus;
    this.synthBus = synthBus;
    this.outputGain = outputGain;
  }

  private buildVintageDacCurve(): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    const steps = 160;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      const warm = Math.tanh(x * 1.18) / Math.tanh(1.18);
      const quant = Math.round(warm * steps) / steps;
      curve[i] = warm * 0.65 + quant * 0.35;
    }
    return curve;
  }

  private setupFireAmbient(ctx: AudioContext): FireAmbientNodes | null {
    if (!this.masterBus || !this.brownNoise) return null;

    const busGain = ctx.createGain();
    busGain.gain.value = 0;

    let panner: StereoPannerNode | null = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.value = 0;
      busGain.connect(panner);
      panner.connect(this.masterBus);
    } else {
      busGain.connect(this.masterBus);
    }

    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = this.brownNoise;
    brownSrc.loop = true;

    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 175;
    lowFilter.Q.value = 0.6;

    const lowGain = ctx.createGain();
    lowGain.gain.value = 0.14;

    brownSrc.connect(lowFilter);
    lowFilter.connect(lowGain);
    lowGain.connect(busGain);
    brownSrc.start();

    return { brownSrc, panner, lowGain, busGain };
  }

  private setFireAmbientLevel(level: number, pan: number): void {
    if (!this.ctx || !this.fireAmbient) return;
    const now = this.ctx.currentTime;
    const target = Math.max(0, Math.min(0.35, level));
    this.fireAmbient.busGain.gain.setTargetAtTime(
      target,
      now,
      target > 0 ? 0.15 : 0.18,
    );
    if (this.fireAmbient.panner) {
      this.fireAmbient.panner.pan.setTargetAtTime(
        Math.max(-0.85, Math.min(0.85, pan)),
        now,
        0.12,
      );
    }
  }

  /**
   * 3D spatial attenuation + camera-yaw-relative stereo pan.
   */
  private computeSpatialMix(
    sx: number,
    sz: number,
    snapshot: Snapshot3D,
    cameraYaw: number,
    nearDist: number,
    farDist: number,
    minGain: number,
  ): SpatialMix {
    const listenerX = snapshot.player.alive ? snapshot.player.x : snapshot.base.x;
    const listenerZ = snapshot.player.alive ? snapshot.player.z : snapshot.base.z;

    const dx = sx - listenerX;
    const dz = sz - listenerZ;
    const distance = Math.hypot(dx, dz);

    const right = yawToRight(cameraYaw);
    const lateral = dx * right.x + dz * right.z;
    // Scale pan smoothly so nearby sounds don't hard-snap left/right
    const pan =
      distance < 0.5
        ? 0
        : Math.max(-0.82, Math.min(0.82, lateral / Math.max(6.5, distance)));

    if (distance <= nearDist) {
      return { gain: 1, pan, distance };
    }
    if (distance >= farDist) {
      return { gain: minGain, pan, distance };
    }

    const t = (distance - nearDist) / Math.max(0.1, farDist - nearDist);
    const curve = (1 - t) * (1 - t);
    const gain = minGain + (1 - minGain) * curve;
    return { gain, pan, distance };
  }

  private allow(key: string, minIntervalMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastPlayedAt.get(key) ?? -Infinity;
    if (now - prev < minIntervalMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  private jitter(spread = 0.04): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  private connectToMaster(node: AudioNode, pan = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus) return;
    if (Math.abs(pan) > 0.03 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(this.masterBus);
    } else {
      node.connect(this.masterBus);
    }
  }

  private connectSynth(node: AudioNode, pan = 0): void {
    const ctx = this.ctx;
    const dest = this.synthBus ?? this.masterBus;
    if (!ctx || !dest) return;
    if (Math.abs(pan) > 0.03 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(dest);
    } else {
      node.connect(dest);
    }
  }

  private playSample(
    key: OfficialSampleKey,
    opts: {
      volume?: number;
      playbackRate?: number;
      maxDuration?: number;
      pan?: number;
      offsetSec?: number;
    } = {},
  ): boolean {
    const ctx = this.ctx;
    const buffer = this.samples.get(key);
    if (!ctx || !this.masterBus || !buffer) return false;

    const rawVol = opts.volume ?? 0.7;
    const volume = rawVol * SAMPLE_NORM_GAIN[key];
    if (volume <= 0.01) return false;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const rate = Math.max(0.4, Math.min(2.4, opts.playbackRate ?? 1.0));
    src.playbackRate.setValueAtTime(rate, now);

    const rawOffset = opts.offsetSec ?? SAMPLE_ONSET_SEC[key];
    const startOffset = Math.min(
      Math.max(0, rawOffset),
      Math.max(0, buffer.duration - 0.02),
    );
    const remainingBuf = Math.max(0.01, buffer.duration - startOffset);
    const naturalDur = remainingBuf / rate;
    const playDur =
      opts.maxDuration !== undefined
        ? Math.min(naturalDur, opts.maxDuration)
        : naturalDur;

    const gain = ctx.createGain();
    if (startOffset > 0.001) {
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.0025);
    } else {
      gain.gain.setValueAtTime(volume, now);
    }

    if (opts.maxDuration !== undefined && opts.maxDuration < naturalDur) {
      const fadeStart = Math.max(0.01, playDur * 0.65);
      gain.gain.setValueAtTime(volume, now + fadeStart);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
    }

    src.connect(gain);
    this.connectToMaster(gain, opts.pan ?? 0);
    src.start(now, startOffset);
    src.stop(now + playDur + 0.02);
    return true;
  }

  private playExplosionSample(
    key: 'bom' | 'bom1',
    opts: {
      volume: number;
      playbackRate?: number;
      maxDuration?: number;
      pan?: number;
      offsetSec?: number;
    },
  ): void {
    const ctx = this.ctx;
    const buffer = this.samples.get(key);
    if (!ctx || !this.masterBus || !buffer) return;
    const volume = opts.volume * SAMPLE_NORM_GAIN[key];
    if (volume <= 0.02) return;

    if (this.activeExplosionVoices >= 4) {
      return;
    }

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const rate = Math.max(0.5, Math.min(2.0, opts.playbackRate ?? 1.0));
    src.playbackRate.setValueAtTime(rate, now);

    const rawOffset = opts.offsetSec ?? SAMPLE_ONSET_SEC[key];
    const startOffset = Math.min(
      Math.max(0, rawOffset),
      Math.max(0, buffer.duration - 0.02),
    );
    const remainingBuf = Math.max(0.01, buffer.duration - startOffset);
    const naturalDur = remainingBuf / rate;
    const playDur =
      opts.maxDuration !== undefined
        ? Math.min(naturalDur, opts.maxDuration)
        : naturalDur;

    const gain = ctx.createGain();
    if (startOffset > 0.001) {
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.0025);
    } else {
      gain.gain.setValueAtTime(volume, now);
    }

    if (opts.maxDuration !== undefined && opts.maxDuration < naturalDur) {
      const fadeStart = Math.max(0.02, playDur * 0.62);
      gain.gain.setValueAtTime(volume, now + fadeStart);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + playDur);
    }

    this.activeExplosionVoices++;
    src.onended = () => {
      this.activeExplosionVoices = Math.max(0, this.activeExplosionVoices - 1);
    };

    src.connect(gain);
    this.connectToMaster(gain, opts.pan ?? 0);
    src.start(now, startOffset);
    src.stop(now + playDur + 0.02);
  }

  private playFire(
    kind: ProjectileKind3D,
    isPlayer: boolean,
    spatial: SpatialMix,
  ): void {
    switch (kind) {
      case 'MACHINE_GUN': {
        if (!isPlayer && spatial.gain < 0.14) return;
        if (!this.allow(isPlayer ? 'fire_mg_p' : 'fire_mg_e', isPlayer ? 48 : 70)) return;
        this.playRapidBiuGun((isPlayer ? 0.92 : 0.62) * spatial.gain, spatial.pan);
        break;
      }
      case 'AP_SHELL': {
        if (!this.allow(isPlayer ? 'fire_ap_p' : 'fire_ap_e', 85)) return;
        this.playSample('bom1', {
          volume: (isPlayer ? 0.74 : 0.58) * spatial.gain,
          playbackRate: 1.18 * this.jitter(0.03),
          pan: spatial.pan,
        });
        break;
      }
      case 'HE_SHELL': {
        if (!this.allow(isPlayer ? 'fire_he_p' : 'fire_he_e', 95)) return;
        this.playSample('bom', {
          volume: (isPlayer ? 0.74 : 0.58) * spatial.gain,
          playbackRate: 0.92 * this.jitter(0.03),
          pan: spatial.pan,
        });
        break;
      }
      case 'FLAME_SHELL': {
        if (!isPlayer && spatial.gain < 0.14) return;
        if (!this.allow(isPlayer ? 'fire_flame_p' : 'fire_flame_e', 85)) return;
        this.playFlamethrowerShot((isPlayer ? 0.95 : 0.65) * spatial.gain, spatial.pan);
        break;
      }
      case 'PRIMARY':
      default: {
        // Authentic Tank 2004 rule: enemy PRIMARY fire stays silent!
        if (!isPlayer) return;
        if (!this.allow('fire_p', 55)) return;
        this.playPrimaryCannon();
        break;
      }
    }
  }

  private playPrimaryCannon(): void {
    const played = this.playSample('box1', {
      volume: 0.72,
      playbackRate: 1.0 * this.jitter(0.025),
    });
    if (played) return;

    const ctx = this.ctx;
    if (!ctx || !this.masterBus || !this.whiteNoise) return;
    const now = ctx.currentTime;
    const dur = 0.14;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise;
    const offset = Math.random() * Math.max(0.01, this.whiteNoise.duration - dur - 0.02);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now);
    bp.frequency.exponentialRampToValueAtTime(320, now + dur);
    bp.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(gain);
    this.connectSynth(gain, 0);
    src.start(now, offset, dur + 0.01);
  }

  private playBrickCrumble(vol: number, pan: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || vol <= 0.015) return;
    const now = ctx.currentTime;
    const dur = 0.16;
    if (this.whiteNoise) {
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoise;
      const offset = Math.random() * Math.max(0.01, this.whiteNoise.duration - dur - 0.02);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1150 * this.jitter(0.08), now);
      lp.frequency.exponentialRampToValueAtTime(260, now + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18 * vol, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(lp);
      lp.connect(g);
      this.connectSynth(g, pan);
      src.start(now, offset, dur + 0.01);
    }
    if (this.brownNoise) {
      const bSrc = ctx.createBufferSource();
      bSrc.buffer = this.brownNoise;
      const bOff = Math.random() * Math.max(0.01, this.brownNoise.duration - dur - 0.02);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.linearRampToValueAtTime(0.22 * vol, now + 0.004);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      bSrc.connect(lp);
      lp.connect(bg);
      this.connectSynth(bg, pan);
      bSrc.start(now, bOff, dur + 0.01);
    }
  }

  private playMasonryChip(vol: number, pan: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || !this.whiteNoise || vol <= 0.015) return;

    const now = ctx.currentTime;
    const dur = 0.044;

    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise;
    const offset = Math.random() * Math.max(0.01, this.whiteNoise.duration - dur - 0.02);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1020 * this.jitter(0.12), now);
    bp.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11 * vol, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    this.connectSynth(gain, pan);
    src.start(now, offset, dur + 0.005);

    if (this.brownNoise) {
      const bSrc = ctx.createBufferSource();
      bSrc.buffer = this.brownNoise;
      const bOff = Math.random() * Math.max(0.01, this.brownNoise.duration - dur - 0.02);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(480, now);

      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.linearRampToValueAtTime(0.12 * vol, now + 0.003);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      bSrc.connect(lp);
      lp.connect(bGain);
      this.connectSynth(bGain, pan);
      bSrc.start(now, bOff, dur + 0.005);
    }
  }

  private playCutleryClink(opts: {
    baseHz: number;
    duration: number;
    volume: number;
    pan: number;
    delaySec?: number;
  }): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || opts.volume <= 0.012) return;

    const t0 = ctx.currentTime + Math.max(0, opts.delaySec ?? 0);
    const vol = opts.volume;
    const dur = opts.duration;

    const bus = ctx.createGain();
    bus.gain.value = 1;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1500, t0);
    hp.Q.value = 0.7;

    bus.connect(hp);
    this.connectSynth(hp, opts.pan);

    const ratios = [1.0, 1.42, 1.89, 2.52];
    const amps = [0.24, 0.2, 0.14, 0.09];
    for (let i = 0; i < ratios.length; i++) {
      const f = opts.baseHz * ratios[i] * this.jitter(0.008);
      if (f > 5700) continue;
      const pDur = Math.max(0.032, dur / (1 + i * 0.36));
      const amp = amps[i] * vol;

      const detunes = i < 2 ? [0, 6.5] : [0];
      for (const dtHz of detunes) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f + dtHz, t0);

        const g = ctx.createGain();
        const a = detunes.length > 1 ? amp * 0.58 : amp;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(Math.max(0.0002, a), t0 + 0.0012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + pDur);

        osc.connect(g);
        g.connect(bus);
        osc.start(t0);
        osc.stop(t0 + pDur + 0.01);
      }
    }

    if (this.whiteNoise) {
      const cDur = 0.0045;
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoise;
      const offset = Math.random() * Math.max(0.01, this.whiteNoise.duration - cDur - 0.02);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(4150 * this.jitter(0.06), t0);
      bp.Q.value = 1.6;

      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, t0);
      cg.gain.linearRampToValueAtTime(0.38 * vol, t0 + 0.0008);
      cg.gain.exponentialRampToValueAtTime(0.0001, t0 + cDur);

      src.connect(bp);
      bp.connect(cg);
      cg.connect(bus);
      src.start(t0, offset, cDur + 0.003);
    }
  }

  private playArmorBlocked(vol: number, pan: number): void {
    this.playCutleryClink({
      baseHz: 2620 * this.jitter(0.04),
      duration: 0.145,
      volume: vol * 0.92,
      pan,
    });
  }

  private playShieldHit(vol: number, pan: number): void {
    this.playCutleryClink({
      baseHz: 2140 * this.jitter(0.04),
      duration: 0.135,
      volume: vol * 0.9,
      pan,
    });
  }

  private playBulletBounced(vol: number, pan: number): void {
    this.playCutleryClink({
      baseHz: 3120 * this.jitter(0.05),
      duration: 0.085,
      volume: vol * 0.78,
      pan,
    });
  }

  private playTankSlowedClatter(vol: number, pan: number): void {
    if (vol <= 0.015) return;
    this.playCutleryClink({
      baseHz: 2440 * this.jitter(0.04),
      duration: 0.09,
      volume: vol * 0.82,
      pan,
      delaySec: 0,
    });
    this.playCutleryClink({
      baseHz: 1860 * this.jitter(0.04),
      duration: 0.115,
      volume: vol * 0.76,
      pan,
      delaySec: 0.068,
    });
  }

  private playTankLaunchWhoosh(vol: number, pan: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || vol <= 0.015) return;

    const now = ctx.currentTime;
    const dur = 0.36;

    // Rising arcade launch pitch sweep (sine + triangle through vintage synthBus)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';

    osc1.frequency.setValueAtTime(195 * this.jitter(0.03), now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + dur * 0.85);
    osc1.frequency.exponentialRampToValueAtTime(640, now + dur);

    osc2.frequency.setValueAtTime(290 * this.jitter(0.03), now);
    osc2.frequency.exponentialRampToValueAtTime(1240, now + dur * 0.82);

    const toneGain = ctx.createGain();
    toneGain.gain.setValueAtTime(0.0001, now);
    toneGain.gain.linearRampToValueAtTime(0.22 * vol, now + 0.025);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc1.connect(toneGain);
    osc2.connect(toneGain);
    this.connectSynth(toneGain, pan);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);

    // Rising airy whoosh layer
    if (this.whiteNoise) {
      const src = ctx.createBufferSource();
      src.buffer = this.whiteNoise;
      const offset = Math.random() * Math.max(0.01, this.whiteNoise.duration - dur - 0.04);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + dur * 0.9);
      bp.Q.value = 1.6;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now);
      nGain.gain.linearRampToValueAtTime(0.18 * vol, now + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(bp);
      bp.connect(nGain);
      this.connectSynth(nGain, pan);
      src.start(now, offset, dur + 0.02);
    }
  }

  private playRapidBiuGun(vol: number, pan: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || vol <= 0.015) return;

    const j = this.jitter(0.055);
    const now = ctx.currentTime;
    const dur = 0.054;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1140 * j, now);
    osc.frequency.exponentialRampToValueAtTime(320 * j, now + dur);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880 * j, now);
    osc2.frequency.exponentialRampToValueAtTime(260 * j, now + dur * 0.9);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1950, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.2 * vol, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    this.connectSynth(gain, pan);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.01);
    osc2.stop(now + dur + 0.01);
  }

  private playFlamethrowerShot(vol: number, pan: number): void {
    if (vol <= 0.02) return;
    this.playSoftEmberPuff(0.13, 0.13 * vol, pan);
    this.playFireCracklePop(0.008, 0.08 * vol, pan, true);
    this.playFireCracklePop(0.04, 0.06 * vol, pan, false);
    this.playFireCracklePop(0.08, 0.05 * vol, pan, false);
  }

  private playFlameFlareUp(vol: number, pan: number): void {
    if (vol <= 0.02) return;
    this.playSoftEmberPuff(0.11, 0.1 * vol, pan);
    this.playFireCracklePop(0.005, 0.072 * vol, pan, true);
    this.playFireCracklePop(0.042, 0.052 * vol, pan, false);
  }

  private playSoftEmberPuff(duration: number, volume: number, pan: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || !this.brownNoise) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.brownNoise;
    const offset = Math.random() * Math.max(0.01, this.brownNoise.duration - duration - 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    this.connectSynth(gain, pan);
    src.start(now, offset, duration + 0.015);
  }

  private playFireCracklePop(
    delaySec: number,
    volume: number,
    pan: number,
    warmResinPop: boolean,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterBus || !this.whiteNoise || volume <= 0.004) return;
    const t0 = ctx.currentTime + Math.max(0, delaySec);
    const dur = warmResinPop
      ? 0.009 + Math.random() * 0.008
      : 0.004 + Math.random() * 0.006;

    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise;
    const offset = Math.random() * Math.max(0.01, this.whiteNoise.duration - dur - 0.02);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = warmResinPop
      ? 1200 + Math.random() * 800
      : 2300 + Math.random() * 2000;
    bp.Q.value = warmResinPop ? 2.2 : 2.6 + Math.random() * 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t0 + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(bp);
    bp.connect(gain);
    this.connectSynth(gain, pan);
    src.start(t0, offset, dur + 0.004);

    if (warmResinPop) {
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'sine';
      const f0 = 230 + Math.random() * 110;
      osc.frequency.setValueAtTime(f0, t0);
      osc.frequency.exponentialRampToValueAtTime(105, t0 + 0.016);
      oGain.gain.setValueAtTime(0.0001, t0);
      oGain.gain.linearRampToValueAtTime(Math.max(0.0002, volume * 0.6), t0 + 0.002);
      oGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.016);
      osc.connect(oGain);
      this.connectSynth(oGain, pan);
      osc.start(t0);
      osc.stop(t0 + 0.02);
    }
  }

  private buildNoiseBuffer(ctx: AudioContext, color: 'white' | 'brown'): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 2.0);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);

    let seed = color === 'white' ? 20042026 : 98234167;
    const nextWhite = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return (seed / 4294967296) * 2 - 1;
    };

    if (color === 'white') {
      for (let i = 0; i < length; i++) {
        data[i] = nextWhite();
      }
    } else {
      let last = 0;
      for (let i = 0; i < length; i++) {
        last = (last + 0.032 * nextWhite()) * 0.985;
        data[i] = last * 3.4;
      }
    }

    let peak = 0.001;
    for (let i = 0; i < length; i++) {
      const a = Math.abs(data[i]);
      if (a > peak) peak = a;
    }
    const scale = 0.9 / peak;
    for (let i = 0; i < length; i++) {
      data[i] *= scale;
    }
    const fade = Math.min(2048, Math.floor(length / 10));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      const tailIdx = length - fade + i;
      data[tailIdx] = data[tailIdx] * (1 - t) + data[i] * t;
    }
    return buf;
  }
}
