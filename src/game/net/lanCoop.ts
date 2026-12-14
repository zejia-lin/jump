import { COSMIC_WEATHER_META } from '../data/meta';
import type {
  BossId,
  CharacterId,
  ClusterEventState,
  CoopGuestInput,
  CoopPartnerView,
  CoopRole,
  CosmicWeatherId,
  CosmicWeatherMeteor,
  CrumbleState,
  DroppedWeapon,
  Enemy,
  EnemyKind,
  EnemyTier,
  GameDifficulty,
  GameScreen,
  LanRoomInfo,
  LevelState,
  MapComplexity,
  MoltenState,
  MonsterCore,
  MutatorId,
  PhaseState,
  Pickup,
  Planet,
  PlayerState,
  Projectile,
  RunState,
  StyleRank,
  WeaponInstance,
} from '../types';

export const LAN_DEFAULT_PORT = 29455;

const PREVIEW_CHANNEL_NAME = 'fed_rogue_lan_apk_preview_v1';
const ROOM_STALE_MS = 4000;
const PING_INTERVAL_MS = 2000;
const PEER_TIMEOUT_MS = 7500;
const PREVIEW_BEACON_INTERVAL_MS = 1000;
const MAX_SNAPSHOT_PROJECTILES = 140;
const SNAP_TELEPORT_DIST_SQ = 180 * 180;

export type PickupKind = Pickup['kind'];

export interface LanHostMeta {
  roomCode: string;
  roomName: string;
  hostHero: CharacterId;
  difficulty: GameDifficulty;
  mapComplexity: MapComplexity;
  port?: number;
}

export type LanSessionStatus =
  | 'idle'
  | 'hosting'
  | 'scanning'
  | 'connecting'
  | 'connected'
  | 'error';

export type LanCoopEvent =
  | { type: 'host_started'; ip: string; port: number; roomCode: string }
  | { type: 'rooms_updated'; rooms: LanRoomInfo[] }
  | { type: 'peer_connected'; remoteIp?: string }
  | { type: 'peer_disconnected'; reason: string }
  | { type: 'error'; message: string };

export interface LanCoopSessionCallbacks {
  onMessage?: (msg: LanWireMessage) => void;
  onEvent?: (ev: LanCoopEvent) => void;
}

export interface LanPlayerSnap {
  x: number;
  y: number;
  vx: number;
  vy: number;
  nx: number;
  ny: number;
  facing: number;
  grounded: boolean;
  planetId: number | null;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  mp: number;
  maxMp: number;
  downed: boolean;
  reviveProgress: number;
  weapons: WeaponInstance[];
  activeWeaponIdx: number;
  tacticalCooldown: number;
  tacticalMaxCooldown: number;
  dashTimer: number;
  invulnTimer: number;
  runCycle: number;
  squashX: number;
  squashY: number;
  styleEnergy: number;
  styleRank: StyleRank;
  styleInCruise: boolean;
  styleBurstVisualTimer: number;
  styleBurstX: number;
  styleBurstY: number;
  styleTagText: string;
  styleTagTimer: number;
  characterId: CharacterId;
  chromaticSkin: boolean;
}

export interface LanWorldSnapshot {
  seq: number;
  screen: GameScreen;
  waitingText: string | null;
  timeElapsed: number;
  diamonds: number;
  totalKills: number;
  killsInStage: number;
  stageCompleteTimer: number;
  chronoTimer: number;
  relicCounts: Record<string, number>;
  host: LanPlayerSnap;
  guest: LanPlayerSnap;
  enemies: Array<{
    id: number;
    kind: EnemyKind;
    tier: EnemyTier;
    x: number;
    y: number;
    vx: number;
    vy: number;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    facing: number;
    planetId: number | null;
    angle: number;
    radius: number;
    aiState: string;
    stunned: number;
    burn: number;
    hitFlash: number;
  }>;
  projectiles: Array<{
    id: number;
    fp: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    c: string;
    p: boolean;
    k?: string;
  }>;
  pickups: Array<{
    id: number;
    kind: PickupKind;
    x: number;
    y: number;
    val: number;
  }>;
  droppedWeapons: Array<{
    id: number;
    x: number;
    y: number;
    planetId: number;
    angle: number;
    weapon: WeaponInstance;
  }>;
  planetStates: Array<{
    id: number;
    rot: number;
    crumble?: string;
    crumbleT?: number;
    molten?: string;
    phase?: string;
    x?: number;
    y?: number;
  }>;
  poiUsedIds: number[];
  barrelExplodedIds: number[];
  clusterEvents?: Array<{
    id: number;
    state: string;
    timer?: number;
    playerDamaged?: boolean;
  }>;
  weather?: {
    id: CosmicWeatherId;
    windAngle: number;
    windActive: boolean;
    meteors: Array<{
      x: number;
      y: number;
      tx: number;
      ty: number;
      warn: number;
      r: number;
      hit: boolean;
    }>;
  } | null;
  boss: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    phase: number;
    vulnerable: boolean;
    fed: boolean;
    eatProgress: number;
    cores: Array<{
      id: number;
      x: number;
      y: number;
      hp: number;
      maxHp: number;
      dead: boolean;
    }>;
  };
  eventBanner?: {
    text: string;
    sub?: string | null;
    color?: string;
    timer: number;
  } | null;
}

export type LanWireMessage =
  | { t: 'hello'; role: CoopRole; hero: CharacterId; chromatic?: boolean }
  | {
      t: 'lobby_state';
      hostHero: CharacterId;
      hostChromatic?: boolean;
      guestHero: CharacterId;
      guestReady: boolean;
      difficulty: GameDifficulty;
      mapComplexity: MapComplexity;
      mutatorsEnabled: boolean;
      activeMutators: MutatorId[];
      roomCode: string;
    }
  | { t: 'guest_hero'; hero: CharacterId; chromatic?: boolean; ready: boolean }
  | {
      t: 'start_run';
      runSeed: number;
      stageSeed: number;
      hostHero: CharacterId;
      hostChromatic?: boolean;
      guestHero: CharacterId;
      guestChromatic?: boolean;
      difficulty: GameDifficulty;
      mapComplexity: MapComplexity;
      activeMutators: MutatorId[];
    }
  | {
      t: 'stage_init';
      sectorIndex: number;
      stageIndex: number;
      seed: number;
      forcedBossId?: BossId;
      hostHero: CharacterId;
      guestHero: CharacterId;
      hostHp: number;
      hostMaxHp: number;
      hostShield: number;
      hostMaxShield: number;
      guestHp: number;
      guestMaxHp: number;
      guestShield: number;
      guestMaxShield: number;
      guestWeapons: WeaponInstance[];
      guestActiveWeaponIdx: number;
      diamonds: number;
      relicCounts: Record<string, number>;
    }
  | { t: 'input'; input: CoopGuestInput }
  | { t: 'snap'; snap: LanWorldSnapshot }
  | { t: 'ping'; ts: number }
  | { t: 'pong'; ts: number }
  | { t: 'leave'; reason?: string };

interface AndroidLanBridge {
  isAvailable?: () => boolean;
  getLocalIp?: () => string;
  startHost?: (metaJson: string) => boolean | string | void;
  updateHostMeta?: (metaJson: string) => void;
  startScan?: () => void;
  stopScan?: () => void;
  connect?: (ip: string, port: number) => void;
  send?: (jsonLine: string) => boolean | void;
  close?: () => void;
}

interface AndroidLanWindow {
  AndroidLan?: AndroidLanBridge;
  __onAndroidLanEvent?: (raw: string | Record<string, unknown>) => void;
  __onAndroidLanMessage?: (raw: string | LanWireMessage) => void;
}

type PreviewChannelPacket =
  | { ch: 'beacon'; from: string; room: LanRoomInfo }
  | { ch: 'scan_req'; from: string }
  | { ch: 'connect_req'; from: string; targetIp: string; port: number }
  | { ch: 'connect_ack'; from: string; to: string; hostIp: string }
  | { ch: 'msg'; from: string; to: string; payload: string }
  | { ch: 'disconnect'; from: string; to?: string; reason?: string };

function getLanWindow(): AndroidLanWindow | null {
  if (typeof window === 'undefined') return null;
  return window as unknown as AndroidLanWindow;
}

function getAndroidBridge(): AndroidLanBridge | null {
  const w = getLanWindow();
  if (!w || !w.AndroidLan) return null;
  return w.AndroidLan;
}

function r1(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 10) / 10;
}

function r2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function cloneWeapon(w: WeaponInstance): WeaponInstance {
  return {
    uid: w.uid,
    weaponId: w.weaponId,
    rarity: w.rarity,
    mods: [...w.mods],
  };
}

let snapshotSeqCounter = 0;

export function createEmptyGuestInput(seq = 0): CoopGuestInput {
  return {
    seq,
    moveDir: 0,
    aimX: 0,
    aimY: 0,
    aimIsDir: false,
    aimActive: false,
    firing: false,
    jumpPressed: false,
    jumpHeld: false,
    dashPressed: false,
    skillPressed: false,
    swapPressed: false,
    interactPressed: false,
  };
}

export function generateRoomCode(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return String(n);
}

export class LanCoopSession {
  readonly isApk: boolean;

  status: LanSessionStatus = 'idle';
  role: CoopRole = 'none';
  localIp = '';
  remoteIp = '';
  port = LAN_DEFAULT_PORT;
  roomCode = '';
  pingMs = 0;
  lastError: string | null = null;

  onMessage: ((msg: LanWireMessage) => void) | null;
  onEvent: ((ev: LanCoopEvent) => void) | null;

  private readonly instanceId: string;
  private readonly discoveredRooms = new Map<string, LanRoomInfo>();
  private hostMeta: (LanHostMeta & { port: number }) | null = null;
  private scanning = false;
  private channel: BroadcastChannel | null = null;
  private peerInstanceId: string | null = null;

  private lastNowMs: number | null = null;
  private lastRxAt = 0;
  private lastPingSentAt = 0;
  private lastBeaconSentAt = 0;

  private boundAndroidEvent: ((raw: string | Record<string, unknown>) => void) | null = null;
  private boundAndroidMessage: ((raw: string | LanWireMessage) => void) | null = null;

  constructor(callbacks?: LanCoopSessionCallbacks) {
    this.isApk = typeof window !== 'undefined' && Boolean(getAndroidBridge()?.isAvailable?.());
    this.onMessage = callbacks?.onMessage ?? null;
    this.onEvent = callbacks?.onEvent ?? null;
    this.instanceId = `lan_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;

    if (this.isApk) {
      this.wireAndroidCallbacks();
      this.localIp = this.getLocalIp();
    } else {
      this.localIp = '127.0.0.1';
    }
  }

  getLocalIp(): string {
    if (this.isApk) {
      try {
        const ip = getAndroidBridge()?.getLocalIp?.() ?? '';
        if (ip) {
          this.localIp = ip;
          return ip;
        }
      } catch {
        // Ignore bridge query errors
      }
      return this.localIp;
    }
    this.localIp = '127.0.0.1';
    return this.localIp;
  }

  getDiscoveredRooms(): LanRoomInfo[] {
    return Array.from(this.discoveredRooms.values()).sort((a, b) =>
      a.roomCode.localeCompare(b.roomCode) || a.hostIp.localeCompare(b.hostIp)
    );
  }

  startHost(meta: LanHostMeta): boolean {
    const port = meta.port ?? LAN_DEFAULT_PORT;
    this.stopScan();
    this.peerInstanceId = null;
    this.role = 'host';
    this.port = port;
    this.roomCode = meta.roomCode;
    this.hostMeta = { ...meta, port };
    this.lastError = null;
    this.pingMs = 0;
    this.lastRxAt = 0;
    this.lastPingSentAt = 0;

    if (this.isApk) {
      this.wireAndroidCallbacks();
      this.localIp = this.getLocalIp();
      this.status = 'hosting';
      try {
        const bridge = getAndroidBridge();
        const result = bridge?.startHost?.(JSON.stringify(this.hostMeta));
        if (result === false) {
          this.status = 'error';
          this.lastError = 'Failed to start LAN host';
          this.emitEvent({ type: 'error', message: this.lastError });
          return false;
        }
        if (typeof result === 'string' && result.length > 0 && !result.startsWith('err')) {
          this.localIp = result;
        }
        this.emitEvent({
          type: 'host_started',
          ip: this.localIp,
          port,
          roomCode: meta.roomCode,
        });
        return true;
      } catch (err) {
        this.status = 'error';
        this.lastError = err instanceof Error ? err.message : 'LAN host error';
        this.emitEvent({ type: 'error', message: this.lastError });
        return false;
      }
    }

    this.localIp = '127.0.0.1';
    this.status = 'hosting';
    this.ensurePreviewChannel();
    this.emitEvent({
      type: 'host_started',
      ip: this.localIp,
      port,
      roomCode: meta.roomCode,
    });
    this.broadcastPreviewBeacon();
    return true;
  }

  updateHostMeta(meta: LanHostMeta): void {
    const port = meta.port ?? this.port ?? LAN_DEFAULT_PORT;
    this.port = port;
    this.roomCode = meta.roomCode;
    this.hostMeta = { ...meta, port };

    if (this.isApk) {
      try {
        getAndroidBridge()?.updateHostMeta?.(JSON.stringify(this.hostMeta));
      } catch {
        // Ignore transient bridge meta update failure
      }
      return;
    }

    if (this.status === 'hosting') {
      this.broadcastPreviewBeacon();
    }
  }

  startScan(): void {
    this.scanning = true;
    if (this.role === 'none') {
      this.role = 'guest';
    }
    if (this.status !== 'connected') {
      this.status = 'scanning';
    }
    this.lastError = null;

    if (this.isApk) {
      this.wireAndroidCallbacks();
      try {
        getAndroidBridge()?.startScan?.();
      } catch (err) {
        this.lastError = err instanceof Error ? err.message : 'LAN scan error';
        this.emitEvent({ type: 'error', message: this.lastError });
      }
      return;
    }

    this.ensurePreviewChannel();
    this.postPreview({ ch: 'scan_req', from: this.instanceId });
  }

  stopScan(): void {
    if (!this.scanning && this.status !== 'scanning') return;
    this.scanning = false;
    if (this.status === 'scanning') {
      this.status = 'idle';
    }
    if (this.isApk) {
      try {
        getAndroidBridge()?.stopScan?.();
      } catch {
        // Ignore stopScan errors
      }
    }
  }

  connect(ip: string, port = LAN_DEFAULT_PORT): void {
    this.stopScan();
    this.role = 'guest';
    this.status = 'connecting';
    this.remoteIp = ip;
    this.port = port;
    this.lastError = null;
    this.pingMs = 0;
    this.lastRxAt = 0;
    this.lastPingSentAt = 0;
    this.peerInstanceId = null;

    if (this.isApk) {
      this.wireAndroidCallbacks();
      try {
        getAndroidBridge()?.connect?.(ip, port);
      } catch (err) {
        this.status = 'error';
        this.lastError = err instanceof Error ? err.message : 'LAN connect error';
        this.emitEvent({ type: 'error', message: this.lastError });
      }
      return;
    }

    this.ensurePreviewChannel();
    this.postPreview({
      ch: 'connect_req',
      from: this.instanceId,
      targetIp: ip,
      port,
    });
  }

  send(msg: LanWireMessage): boolean {
    if (this.status !== 'connected') return false;
    const json = JSON.stringify(msg);

    if (this.isApk) {
      try {
        const res = getAndroidBridge()?.send?.(json);
        return res === undefined ? true : Boolean(res);
      } catch {
        return false;
      }
    }

    if (!this.channel || !this.peerInstanceId) return false;
    this.postPreview({
      ch: 'msg',
      from: this.instanceId,
      to: this.peerInstanceId,
      payload: json,
    });
    return true;
  }

  tick(nowMs: number = Date.now()): void {
    this.lastNowMs = nowMs;

    // 1. Prune stale rooms (> 4000ms without beacon)
    if (this.discoveredRooms.size > 0) {
      let changed = false;
      for (const [key, room] of this.discoveredRooms) {
        if (nowMs - room.lastSeenAt > ROOM_STALE_MS) {
          this.discoveredRooms.delete(key);
          changed = true;
        }
      }
      if (changed) {
        this.emitEvent({ type: 'rooms_updated', rooms: this.getDiscoveredRooms() });
      }
    }

    // 2. Preview BroadcastChannel periodic host beacon
    if (!this.isApk && this.status === 'hosting' && this.hostMeta) {
      if (this.lastBeaconSentAt === 0 || nowMs < this.lastBeaconSentAt) {
        this.lastBeaconSentAt = nowMs;
      } else if (nowMs - this.lastBeaconSentAt >= PREVIEW_BEACON_INTERVAL_MS) {
        this.lastBeaconSentAt = nowMs;
        this.broadcastPreviewBeacon();
      }
    }

    // 3. Connected keepalive ping (every 2000ms) & silence timeout (> 7500ms)
    if (this.status === 'connected') {
      if (this.lastRxAt === 0 || nowMs < this.lastRxAt) {
        this.lastRxAt = nowMs;
      }
      if (this.lastPingSentAt === 0 || nowMs < this.lastPingSentAt) {
        this.lastPingSentAt = nowMs;
      }

      if (nowMs - this.lastRxAt > PEER_TIMEOUT_MS) {
        this.handleDisconnect('timeout', true);
        return;
      }

      if (nowMs - this.lastPingSentAt >= PING_INTERVAL_MS) {
        this.lastPingSentAt = nowMs;
        this.send({ t: 'ping', ts: nowMs });
      }
    }
  }

  close(): void {
    if (this.status === 'connected') {
      this.send({ t: 'leave', reason: 'closed' });
    }

    if (this.isApk) {
      try {
        getAndroidBridge()?.close?.();
      } catch {
        // Ignore close errors
      }
      this.unwireAndroidCallbacks();
    } else if (this.channel) {
      if (this.peerInstanceId) {
        this.postPreview({
          ch: 'disconnect',
          from: this.instanceId,
          to: this.peerInstanceId,
          reason: 'closed',
        });
      }
      try {
        this.channel.close();
      } catch {
        // Ignore BroadcastChannel close errors
      }
      this.channel = null;
    }

    this.status = 'idle';
    this.role = 'none';
    this.scanning = false;
    this.peerInstanceId = null;
    this.hostMeta = null;
    this.discoveredRooms.clear();
    this.pingMs = 0;
    this.lastRxAt = 0;
    this.lastPingSentAt = 0;
    this.lastBeaconSentAt = 0;
  }

  private now(): number {
    return this.lastNowMs ?? Date.now();
  }

  private emitEvent(ev: LanCoopEvent): void {
    this.onEvent?.(ev);
  }

  private wireAndroidCallbacks(): void {
    const w = getLanWindow();
    if (!w) return;
    if (!this.boundAndroidEvent) {
      this.boundAndroidEvent = (raw) => this.handleAndroidEvent(raw);
    }
    if (!this.boundAndroidMessage) {
      this.boundAndroidMessage = (raw) => this.handleIncomingWire(raw);
    }
    w.__onAndroidLanEvent = this.boundAndroidEvent;
    w.__onAndroidLanMessage = this.boundAndroidMessage;
  }

  private unwireAndroidCallbacks(): void {
    const w = getLanWindow();
    if (!w) return;
    if (this.boundAndroidEvent && w.__onAndroidLanEvent === this.boundAndroidEvent) {
      w.__onAndroidLanEvent = undefined;
    }
    if (this.boundAndroidMessage && w.__onAndroidLanMessage === this.boundAndroidMessage) {
      w.__onAndroidLanMessage = undefined;
    }
  }

  private handleAndroidEvent(raw: string | Record<string, unknown>): void {
    let ev: Record<string, unknown> | null = null;
    if (typeof raw === 'string') {
      try {
        ev = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return;
      }
    } else if (raw && typeof raw === 'object') {
      ev = raw;
    }
    if (!ev) return;

    const kind = String(ev.type ?? ev.event ?? '');
    switch (kind) {
      case 'room_found':
      case 'room_discovered':
      case 'room': {
        const roomObj = (ev.room && typeof ev.room === 'object'
          ? (ev.room as Record<string, unknown>)
          : ev);
        if (this.upsertDiscoveredRoom(roomObj)) {
          this.emitEvent({ type: 'rooms_updated', rooms: this.getDiscoveredRooms() });
        }
        break;
      }
      case 'rooms_updated': {
        if (Array.isArray(ev.rooms)) {
          let updated = false;
          for (const item of ev.rooms) {
            if (item && typeof item === 'object') {
              if (this.upsertDiscoveredRoom(item as Record<string, unknown>)) {
                updated = true;
              }
            }
          }
          if (updated || this.discoveredRooms.size === 0) {
            this.emitEvent({ type: 'rooms_updated', rooms: this.getDiscoveredRooms() });
          }
        }
        break;
      }
      case 'host_started':
      case 'hosting': {
        const ip = String(ev.ip ?? ev.hostIp ?? this.getLocalIp());
        const port = Number(ev.port ?? this.port ?? LAN_DEFAULT_PORT);
        const roomCode = String(ev.roomCode ?? this.roomCode ?? '');
        this.localIp = ip;
        this.port = port;
        this.roomCode = roomCode;
        this.status = 'hosting';
        this.emitEvent({ type: 'host_started', ip, port, roomCode });
        break;
      }
      case 'peer_connected':
      case 'connected':
      case 'client_connected': {
        const remoteIp =
          typeof ev.remoteIp === 'string'
            ? ev.remoteIp
            : typeof ev.ip === 'string'
              ? ev.ip
              : undefined;
        this.status = 'connected';
        if (remoteIp) this.remoteIp = remoteIp;
        this.pingMs = 0;
        this.lastRxAt = this.lastNowMs ?? 0;
        this.lastPingSentAt = this.lastNowMs ?? 0;
        this.emitEvent({ type: 'peer_connected', remoteIp });
        break;
      }
      case 'peer_disconnected':
      case 'disconnected':
      case 'closed': {
        const reason = typeof ev.reason === 'string' ? ev.reason : 'disconnected';
        this.handleDisconnect(reason, false);
        break;
      }
      case 'error': {
        const message = String(ev.message ?? ev.error ?? 'LAN error');
        this.lastError = message;
        if (this.status === 'connecting') {
          this.status = 'error';
        }
        this.emitEvent({ type: 'error', message });
        break;
      }
      default:
        break;
    }
  }

  private upsertDiscoveredRoom(raw: Record<string, unknown>): boolean {
    const hostIp = String(raw.hostIp ?? raw.ip ?? '');
    if (!hostIp) return false;
    const port = Number(raw.port ?? LAN_DEFAULT_PORT) || LAN_DEFAULT_PORT;
    const room: LanRoomInfo = {
      hostIp,
      port,
      roomCode: String(raw.roomCode ?? ''),
      roomName: String(raw.roomName ?? '星际联机房'),
      hostHero: (raw.hostHero as CharacterId) ?? 'flare',
      difficulty: (raw.difficulty as GameDifficulty) ?? 'normal',
      mapComplexity: (raw.mapComplexity as MapComplexity) ?? 'normal',
      lastSeenAt: this.now(),
    };
    const key = `${room.hostIp}:${room.port}`;
    this.discoveredRooms.set(key, room);
    return true;
  }

  private handleIncomingWire(raw: string | LanWireMessage): void {
    let msg: LanWireMessage | null = null;
    if (typeof raw === 'string') {
      try {
        msg = JSON.parse(raw) as LanWireMessage;
      } catch {
        return;
      }
    } else if (raw && typeof raw === 'object') {
      msg = raw;
    }
    if (!msg || typeof msg.t !== 'string') return;

    const currentNow = this.now();
    this.lastRxAt = currentNow;

    if (msg.t === 'ping') {
      this.send({ t: 'pong', ts: msg.ts });
      this.onMessage?.(msg);
      return;
    }

    if (msg.t === 'pong') {
      const wallNow = Date.now();
      const useWall = Math.abs(wallNow - msg.ts) < 60000;
      const refNow = useWall ? wallNow : currentNow;
      const rtt = Math.max(0, Math.round(refNow - msg.ts));
      this.pingMs = this.pingMs > 0 ? Math.round(this.pingMs * 0.6 + rtt * 0.4) : rtt;
      this.onMessage?.(msg);
      return;
    }

    if (msg.t === 'leave') {
      this.onMessage?.(msg);
      this.handleDisconnect(msg.reason ?? 'peer_left', false);
      return;
    }

    this.onMessage?.(msg);
  }

  private handleDisconnect(reason: string, notifyRemote: boolean): void {
    const wasActive = this.status === 'connected' || this.status === 'connecting';
    const prevPeer = this.peerInstanceId;
    this.peerInstanceId = null;
    this.pingMs = 0;
    this.lastRxAt = 0;
    this.lastPingSentAt = 0;

    if (this.status !== 'idle') {
      this.status = this.role === 'host' && reason !== 'closed' ? 'hosting' : 'idle';
    }

    if (notifyRemote && !this.isApk && prevPeer) {
      this.postPreview({
        ch: 'disconnect',
        from: this.instanceId,
        to: prevPeer,
        reason,
      });
    }

    if (wasActive) {
      this.emitEvent({ type: 'peer_disconnected', reason });
    }
  }

  private ensurePreviewChannel(): void {
    if (this.channel || typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel(PREVIEW_CHANNEL_NAME);
      ch.onmessage = (ev: MessageEvent<PreviewChannelPacket>) => {
        this.handlePreviewPacket(ev.data);
      };
      this.channel = ch;
    } catch {
      this.channel = null;
    }
  }

  private postPreview(pkt: PreviewChannelPacket): void {
    if (!this.channel) return;
    try {
      this.channel.postMessage(pkt);
    } catch {
      // Ignore postMessage failures when channel is closing
    }
  }

  private broadcastPreviewBeacon(): void {
    if (!this.hostMeta) return;
    const room: LanRoomInfo = {
      hostIp: this.localIp || '127.0.0.1',
      port: this.hostMeta.port,
      roomCode: this.hostMeta.roomCode,
      roomName: this.hostMeta.roomName,
      hostHero: this.hostMeta.hostHero,
      difficulty: this.hostMeta.difficulty,
      mapComplexity: this.hostMeta.mapComplexity,
      lastSeenAt: this.now(),
    };
    this.postPreview({ ch: 'beacon', from: this.instanceId, room });
  }

  private handlePreviewPacket(pkt: PreviewChannelPacket | null | undefined): void {
    if (!pkt || typeof pkt !== 'object' || pkt.from === this.instanceId) return;

    switch (pkt.ch) {
      case 'scan_req': {
        if (this.role === 'host' && this.status === 'hosting' && this.hostMeta) {
          this.broadcastPreviewBeacon();
        }
        break;
      }
      case 'beacon': {
        if (this.scanning || this.status === 'scanning') {
          const room: LanRoomInfo = {
            ...pkt.room,
            lastSeenAt: this.now(),
          };
          this.discoveredRooms.set(`${room.hostIp}:${room.port}`, room);
          this.emitEvent({ type: 'rooms_updated', rooms: this.getDiscoveredRooms() });
        }
        break;
      }
      case 'connect_req': {
        if (
          this.role === 'host' &&
          this.status === 'hosting' &&
          !this.peerInstanceId &&
          pkt.port === this.port &&
          (pkt.targetIp === this.localIp ||
            pkt.targetIp === '127.0.0.1' ||
            pkt.targetIp === 'localhost' ||
            pkt.targetIp === '')
        ) {
          this.peerInstanceId = pkt.from;
          this.status = 'connected';
          this.remoteIp = '127.0.0.1';
          this.pingMs = 0;
          this.lastRxAt = this.lastNowMs ?? 0;
          this.lastPingSentAt = this.lastNowMs ?? 0;
          this.postPreview({
            ch: 'connect_ack',
            from: this.instanceId,
            to: pkt.from,
            hostIp: this.localIp || '127.0.0.1',
          });
          this.emitEvent({ type: 'peer_connected', remoteIp: '127.0.0.1' });
        }
        break;
      }
      case 'connect_ack': {
        if (this.role === 'guest' && this.status === 'connecting' && pkt.to === this.instanceId) {
          this.peerInstanceId = pkt.from;
          this.status = 'connected';
          this.remoteIp = pkt.hostIp;
          this.pingMs = 0;
          this.lastRxAt = this.lastNowMs ?? 0;
          this.lastPingSentAt = this.lastNowMs ?? 0;
          this.emitEvent({ type: 'peer_connected', remoteIp: pkt.hostIp });
        }
        break;
      }
      case 'msg': {
        if (
          this.status === 'connected' &&
          pkt.to === this.instanceId &&
          (!this.peerInstanceId || pkt.from === this.peerInstanceId)
        ) {
          this.handleIncomingWire(pkt.payload);
        }
        break;
      }
      case 'disconnect': {
        if (
          this.status === 'connected' &&
          pkt.from === this.peerInstanceId &&
          (!pkt.to || pkt.to === this.instanceId)
        ) {
          this.handleDisconnect(pkt.reason ?? 'peer_disconnected', false);
        }
        break;
      }
      default:
        break;
    }
  }
}

function serializePlayerSnap(player: PlayerState, run: RunState): LanPlayerSnap {
  return {
    x: r1(player.x),
    y: r1(player.y),
    vx: r1(player.vx),
    vy: r1(player.vy),
    nx: r2(player.nx),
    ny: r2(player.ny),
    facing: player.facing >= 0 ? 1 : -1,
    grounded: Boolean(player.grounded),
    planetId: player.planetId,
    hp: r1(run.hp),
    maxHp: r1(run.maxHp),
    shield: r1(run.shield),
    maxShield: r1(run.maxShield),
    mp: r1(run.mp),
    maxMp: r1(run.maxMp),
    downed: Boolean(player.downed),
    reviveProgress: r2(player.reviveProgress ?? 0),
    weapons: run.weapons.map(cloneWeapon),
    activeWeaponIdx: run.activeWeaponIdx,
    tacticalCooldown: r1(player.tacticalCooldown),
    tacticalMaxCooldown: r1(player.tacticalMaxCooldown),
    dashTimer: r1(player.dashTimer),
    invulnTimer: r1(player.invulnTimer),
    runCycle: r1(player.runCycle),
    squashX: r2(player.squashX),
    squashY: r2(player.squashY),
    styleEnergy: r1(player.styleEnergy ?? 0),
    styleRank: player.styleRank ?? 'NONE',
    styleInCruise: Boolean(player.styleInCruise),
    styleBurstVisualTimer: r1(player.styleBurstVisualTimer ?? 0),
    styleBurstX: r1(player.styleBurstX ?? 0),
    styleBurstY: r1(player.styleBurstY ?? 0),
    styleTagText: player.styleTagText ?? '',
    styleTagTimer: r1(player.styleTagTimer ?? 0),
    characterId: run.characterId,
    chromaticSkin: Boolean(run.chromaticSkin),
  };
}

export function serializeWorldSnapshot(
  level: LevelState,
  hostPlayer: PlayerState,
  hostRun: RunState,
  guestPlayer: PlayerState,
  guestRun: RunState,
  screen: GameScreen,
  waitingText: string | null
): LanWorldSnapshot {
  const activeProjs = level.projectiles.filter((p) => !p.dead);
  let selectedProjs = activeProjs;
  if (activeProjs.length > MAX_SNAPSHOT_PROJECTILES) {
    selectedProjs = activeProjs
      .map((p) => {
        const dgx = p.x - guestPlayer.x;
        const dgy = p.y - guestPlayer.y;
        const dhx = p.x - hostPlayer.x;
        const dhy = p.y - hostPlayer.y;
        const distSq = Math.min(dgx * dgx + dgy * dgy, dhx * dhx + dhy * dhy);
        return { p, distSq };
      })
      .sort((a, b) => a.distSq - b.distSq)
      .slice(0, MAX_SNAPSHOT_PROJECTILES)
      .map((entry) => entry.p);
  }

  const m = level.monster;

  return {
    seq: ++snapshotSeqCounter,
    screen,
    waitingText,
    timeElapsed: r1(level.timeElapsed),
    diamonds: Math.round(hostRun.diamonds),
    totalKills: Math.round(hostRun.totalKills),
    killsInStage: Math.round(level.killsInStage),
    stageCompleteTimer: r1(level.stageCompleteTimer),
    chronoTimer: r1(level.chronoTimer),
    relicCounts: { ...hostRun.relicCounts },
    host: serializePlayerSnap(hostPlayer, hostRun),
    guest: serializePlayerSnap(guestPlayer, guestRun),
    enemies: level.enemies
      .filter((e) => !e.dead)
      .map((e) => ({
        id: e.id,
        kind: e.kind,
        tier: e.tier,
        x: r1(e.x),
        y: r1(e.y),
        vx: r1(e.vx),
        vy: r1(e.vy),
        hp: r1(e.hp),
        maxHp: r1(e.maxHp),
        shield: r1(e.shieldHp),
        maxShield: r1(e.shieldHp > 0 ? Math.max(e.shieldHp, e.maxHp * 0.5) : 0),
        facing: e.dir >= 0 ? 1 : -1,
        planetId: e.planetId < 0 ? null : e.planetId,
        angle: r2(e.angle),
        radius: r1(e.radius),
        aiState: e.aiState,
        stunned: r1(e.stunTimer),
        burn: r1(e.burnTimer),
        hitFlash: r1(e.hitFlash),
      })),
    projectiles: selectedProjs.map((p) => ({
      id: p.id,
      fp: p.fromPlayer,
      x: r1(p.x),
      y: r1(p.y),
      vx: r1(p.vx),
      vy: r1(p.vy),
      r: r1(p.radius),
      c: p.color,
      p: p.parryable,
      k: p.kind,
    })),
    pickups: level.pickups
      .filter((pk) => !pk.collected)
      .map((pk) => ({
        id: pk.id,
        kind: pk.kind,
        x: r1(pk.x),
        y: r1(pk.y),
        val: pk.value,
      })),
    droppedWeapons: level.droppedWeapons.map((dw) => ({
      id: dw.id,
      x: r1(dw.x),
      y: r1(dw.y),
      planetId: dw.planetId,
      angle: r2(dw.angle),
      weapon: cloneWeapon(dw.weapon),
    })),
    planetStates: level.planets.map((p) => {
      const ps: LanWorldSnapshot['planetStates'][number] = {
        id: p.id,
        rot: r2(p.rotation),
      };
      if (p.kind === 'crumble') {
        ps.crumble = p.crumbleState;
        ps.crumbleT = r1(p.crumbleTimer);
      }
      if (p.kind === 'molten') {
        ps.molten = p.moltenState;
      }
      if (p.kind === 'phase') {
        ps.phase = p.phaseState;
      }
      if (
        p.orbitParentId !== null ||
        p.moveAmpX !== 0 ||
        p.moveAmpY !== 0 ||
        (p.trackPoints && p.trackPoints.length >= 2)
      ) {
        ps.x = r1(p.x);
        ps.y = r1(p.y);
      }
      return ps;
    }),
    poiUsedIds: level.pois.filter((poi) => poi.used).map((poi) => poi.id),
    barrelExplodedIds: level.barrels.filter((b) => b.dead).map((b) => b.id),
    clusterEvents:
      level.clusterEvents && level.clusterEvents.length > 0
        ? level.clusterEvents.map((ce) => ({
            id: ce.id,
            state: ce.state,
            timer: ce.timer !== undefined ? r1(ce.timer) : undefined,
            playerDamaged: ce.playerDamaged,
          }))
        : undefined,
    weather: level.weather
      ? {
          id: level.weather.id,
          windAngle: r2(level.weather.windAngle),
          windActive: Boolean(level.weather.activePhase),
          meteors: level.weather.meteors.map((mt) => ({
            x: r1(mt.x),
            y: r1(mt.y),
            tx: r1(mt.x),
            ty: r1(mt.y),
            warn: r1(mt.timer),
            r: r1(mt.radius),
            hit: mt.timer <= 0,
          })),
        }
      : null,
    boss: {
      x: r1(m.x),
      y: r1(m.y),
      hp: r1(m.bossHp),
      maxHp: r1(m.bossMaxHp),
      phase: m.bossPhase,
      vulnerable: Boolean(m.vulnerable),
      fed: Boolean(m.fed),
      eatProgress: r1(m.chompAnim),
      cores: m.cores.map((c) => ({
        id: c.id,
        x: r1(c.x),
        y: r1(c.y),
        hp: r1(c.hp),
        maxHp: r1(c.maxHp),
        dead: Boolean(c.dead),
      })),
    },
    eventBanner:
      level.eventBannerText && (level.eventBannerTimer ?? 0) > 0
        ? {
            text: level.eventBannerText,
            sub: level.eventBannerSub ?? null,
            color: level.eventBannerColor,
            timer: r1(level.eventBannerTimer ?? 0),
          }
        : null,
  };
}

function smoothPos(
  curX: number,
  curY: number,
  targetX: number,
  targetY: number,
  alpha: number
): { x: number; y: number; teleported: boolean } {
  const dx = targetX - curX;
  const dy = targetY - curY;
  if (dx * dx + dy * dy > SNAP_TELEPORT_DIST_SQ) {
    return { x: targetX, y: targetY, teleported: true };
  }
  return {
    x: curX + dx * alpha,
    y: curY + dy * alpha,
    teleported: false,
  };
}

function applyPlayerSnap(target: PlayerState, snap: LanPlayerSnap, alpha: number): void {
  const pos = smoothPos(target.x, target.y, snap.x, snap.y, alpha);
  target.x = pos.x;
  target.y = pos.y;
  if (pos.teleported) {
    target.scarfTrail = [];
  }

  target.vx = snap.vx;
  target.vy = snap.vy;

  const nx = target.nx + (snap.nx - target.nx) * alpha;
  const ny = target.ny + (snap.ny - target.ny) * alpha;
  const nLen = Math.hypot(nx, ny);
  if (nLen > 0.001) {
    target.nx = nx / nLen;
    target.ny = ny / nLen;
  } else {
    target.nx = snap.nx;
    target.ny = snap.ny;
  }

  target.facing = snap.facing >= 0 ? 1 : -1;
  target.grounded = snap.grounded;
  target.planetId = snap.planetId;
  if (snap.planetId !== null) {
    target.gravityPlanetId = snap.planetId;
  }
  target.tacticalCooldown = snap.tacticalCooldown;
  target.tacticalMaxCooldown = snap.tacticalMaxCooldown;
  target.dashTimer = snap.dashTimer;
  target.invulnTimer = snap.invulnTimer;
  target.runCycle = snap.runCycle;
  target.squashX = target.squashX + (snap.squashX - target.squashX) * alpha;
  target.squashY = target.squashY + (snap.squashY - target.squashY) * alpha;

  target.downed = snap.downed;
  target.reviveProgress = snap.reviveProgress;

  target.styleEnergy = snap.styleEnergy;
  target.styleRank = snap.styleRank;
  target.styleInCruise = snap.styleInCruise;
  target.styleBurstVisualTimer = snap.styleBurstVisualTimer;
  target.styleBurstX = snap.styleBurstX;
  target.styleBurstY = snap.styleBurstY;
  target.styleTagText = snap.styleTagText;
  target.styleTagTimer = snap.styleTagTimer;
}

export function applyWorldSnapshotToGuest(
  level: LevelState,
  guestPlayer: PlayerState,
  guestRun: RunState,
  hostPartner: CoopPartnerView,
  snap: LanWorldSnapshot,
  dt: number
): void {
  const safeDt = Math.max(0.001, Math.min(0.1, Number.isFinite(dt) ? dt : 0.016));
  const alpha = 1 - Math.exp(-22 * safeDt);

  // 1. Guest player & run stats
  applyPlayerSnap(guestPlayer, snap.guest, alpha);
  guestRun.characterId = snap.guest.characterId;
  guestRun.chromaticSkin = snap.guest.chromaticSkin;
  guestRun.hp = snap.guest.hp;
  guestRun.maxHp = snap.guest.maxHp;
  guestRun.shield = snap.guest.shield;
  guestRun.maxShield = snap.guest.maxShield;
  guestRun.mp = snap.guest.mp;
  guestRun.maxMp = snap.guest.maxMp;
  guestRun.diamonds = snap.diamonds;
  guestRun.totalKills = snap.totalKills;
  guestRun.weapons = snap.guest.weapons.map(cloneWeapon);
  guestRun.activeWeaponIdx = Math.max(
    0,
    Math.min(Math.max(0, guestRun.weapons.length - 1), snap.guest.activeWeaponIdx)
  );
  guestRun.relicCounts = { ...snap.relicCounts };

  // 2. Host partner player & HUD stats
  applyPlayerSnap(hostPartner.player, snap.host, alpha);
  hostPartner.characterId = snap.host.characterId;
  hostPartner.chromaticSkin = snap.host.chromaticSkin;
  hostPartner.hp = snap.host.hp;
  hostPartner.maxHp = snap.host.maxHp;
  hostPartner.shield = snap.host.shield;
  hostPartner.maxShield = snap.host.maxShield;
  hostPartner.mp = snap.host.mp;
  hostPartner.maxMp = snap.host.maxMp;
  hostPartner.downed = snap.host.downed;
  hostPartner.reviveProgress = snap.host.reviveProgress;
  hostPartner.weapons = snap.host.weapons.map(cloneWeapon);
  hostPartner.activeWeaponIdx = Math.max(
    0,
    Math.min(Math.max(0, hostPartner.weapons.length - 1), snap.host.activeWeaponIdx)
  );

  // 3. Level timers & banners
  level.timeElapsed = snap.timeElapsed;
  level.killsInStage = snap.killsInStage;
  level.stageCompleteTimer = snap.stageCompleteTimer;
  level.chronoTimer = snap.chronoTimer;
  level.coopWaitingBanner = snap.waitingText;

  if (snap.eventBanner) {
    level.eventBannerText = snap.eventBanner.text;
    level.eventBannerSub = snap.eventBanner.sub ?? null;
    if (snap.eventBanner.color !== undefined) {
      level.eventBannerColor = snap.eventBanner.color;
    }
    level.eventBannerTimer = snap.eventBanner.timer;
  } else if (snap.eventBanner === null) {
    level.eventBannerText = null;
    level.eventBannerSub = null;
    level.eventBannerTimer = 0;
  }

  // 4. Reconcile enemies by id (smooth lerp + create mid-stage spawns + prune dead)
  const existingEnemies = new Map<number, Enemy>();
  for (const e of level.enemies) {
    existingEnemies.set(e.id, e);
  }
  const nextEnemies: Enemy[] = [];
  for (const se of snap.enemies) {
    const existing = existingEnemies.get(se.id);
    const planetId = se.planetId === null ? -1 : se.planetId;
    if (existing) {
      const pos = smoothPos(existing.x, existing.y, se.x, se.y, alpha);
      existing.x = pos.x;
      existing.y = pos.y;
      existing.vx = se.vx;
      existing.vy = se.vy;
      existing.hp = se.hp;
      existing.maxHp = se.maxHp;
      existing.shieldHp = se.shield;
      existing.dir = se.facing >= 0 ? 1 : -1;
      existing.planetId = planetId;
      existing.angle = se.angle;
      if (planetId >= 0) {
        existing.nx = Math.cos(se.angle);
        existing.ny = Math.sin(se.angle);
      }
      existing.radius = se.radius;
      existing.aiState = se.aiState as Enemy['aiState'];
      existing.stunTimer = se.stunned;
      existing.burnTimer = se.burn;
      existing.hitFlash = se.hitFlash;
      existing.dead = false;
      nextEnemies.push(existing);
    } else {
      nextEnemies.push({
        id: se.id,
        kind: se.kind,
        tier: se.tier,
        planetId,
        angle: se.angle,
        dir: se.facing >= 0 ? 1 : -1,
        speed: 0,
        x: se.x,
        y: se.y,
        homeX: se.x,
        homeY: se.y,
        vx: se.vx,
        vy: se.vy,
        nx: Math.cos(se.angle),
        ny: Math.sin(se.angle),
        radius: se.radius,
        hp: se.hp,
        maxHp: se.maxHp,
        shieldHp: se.shield,
        fireTimer: 0,
        fireInterval: 1.5,
        chargeProgress: 0,
        aimAngle: 0,
        aiState: se.aiState as Enemy['aiState'],
        aiTimer: 0,
        burnTimer: se.burn,
        burnDps: 0,
        vulnTimer: 0,
        slowTimer: 0,
        pairId: -1,
        hitFlash: se.hitFlash,
        stunTimer: se.stunned,
        dead: false,
        rewardDiamonds: 2,
      });
    }
  }
  level.enemies = nextEnemies;

  // 5. Reconcile projectiles by id
  const existingProjs = new Map<number, Projectile>();
  for (const p of level.projectiles) {
    existingProjs.set(p.id, p);
  }
  const nextProjs: Projectile[] = [];
  for (const sp of snap.projectiles) {
    const existing = existingProjs.get(sp.id);
    if (existing) {
      const pos = smoothPos(existing.x, existing.y, sp.x, sp.y, alpha);
      if (pos.teleported) {
        existing.trail = [{ x: pos.x, y: pos.y }];
      } else {
        existing.trail.push({ x: pos.x, y: pos.y });
        if (existing.trail.length > 6) {
          existing.trail.shift();
        }
      }
      existing.x = pos.x;
      existing.y = pos.y;
      existing.vx = sp.vx;
      existing.vy = sp.vy;
      existing.radius = sp.r;
      existing.color = sp.c;
      existing.parryable = sp.p;
      existing.fromPlayer = sp.fp;
      if (sp.k) {
        existing.kind = sp.k as Projectile['kind'];
      }
      existing.dead = false;
      nextProjs.push(existing);
    } else {
      nextProjs.push({
        id: sp.id,
        fromPlayer: sp.fp,
        kind: (sp.k as Projectile['kind']) ?? (sp.fp ? 'pulse' : 'boss_orb'),
        x: sp.x,
        y: sp.y,
        vx: sp.vx,
        vy: sp.vy,
        radius: sp.r,
        damage: 0,
        life: 1,
        maxLife: 1,
        gravityFactor: 0,
        homing: 0,
        pierce: 0,
        hitIds: new Set<number>(),
        spin: 0,
        color: sp.c,
        trail: [{ x: sp.x, y: sp.y }],
        parryable: sp.p,
        dead: false,
      });
    }
  }
  level.projectiles = nextProjs;

  // 6. Reconcile pickups by id
  const existingPickups = new Map<number, Pickup>();
  for (const pk of level.pickups) {
    existingPickups.set(pk.id, pk);
  }
  const nextPickups: Pickup[] = [];
  for (const spk of snap.pickups) {
    const existing = existingPickups.get(spk.id);
    if (existing) {
      const pos = smoothPos(existing.x, existing.y, spk.x, spk.y, alpha);
      existing.x = pos.x;
      existing.y = pos.y;
      existing.kind = spk.kind;
      existing.value = spk.val;
      existing.collected = false;
      nextPickups.push(existing);
    } else {
      nextPickups.push({
        id: spk.id,
        kind: spk.kind,
        x: spk.x,
        y: spk.y,
        planetId: -1,
        angle: 0,
        altitude: 0,
        vx: 0,
        vy: 0,
        freeFlying: true,
        collected: false,
        bobPhase: (spk.id % 10) * 0.6,
        value: spk.val,
      });
    }
  }
  level.pickups = nextPickups;

  // 7. Reconcile dropped weapons by id
  const existingDropped = new Map<number, DroppedWeapon>();
  for (const dw of level.droppedWeapons) {
    existingDropped.set(dw.id, dw);
  }
  const nextDropped: DroppedWeapon[] = [];
  for (const sdw of snap.droppedWeapons) {
    const existing = existingDropped.get(sdw.id);
    if (existing) {
      existing.x = sdw.x;
      existing.y = sdw.y;
      existing.planetId = sdw.planetId;
      existing.angle = sdw.angle;
      existing.nx = Math.cos(sdw.angle);
      existing.ny = Math.sin(sdw.angle);
      existing.weapon = cloneWeapon(sdw.weapon);
      nextDropped.push(existing);
    } else {
      nextDropped.push({
        id: sdw.id,
        weapon: cloneWeapon(sdw.weapon),
        planetId: sdw.planetId,
        angle: sdw.angle,
        altitude: 18,
        x: sdw.x,
        y: sdw.y,
        nx: Math.cos(sdw.angle),
        ny: Math.sin(sdw.angle),
        bobPhase: (sdw.id % 10) * 0.5,
      });
    }
  }
  level.droppedWeapons = nextDropped;

  // 8. Planets rotations, crumble/molten/phase & orbiting positions
  const planetById = new Map<number, Planet>();
  for (const p of level.planets) {
    planetById.set(p.id, p);
  }
  for (const ps of snap.planetStates) {
    const planet = planetById.get(ps.id);
    if (!planet) continue;
    planet.prevRotation = planet.rotation;
    planet.rotation = ps.rot;
    if (ps.crumble !== undefined) {
      planet.crumbleState = ps.crumble as CrumbleState;
    }
    if (ps.crumbleT !== undefined) {
      planet.crumbleTimer = ps.crumbleT;
    }
    if (ps.molten !== undefined) {
      planet.moltenState = ps.molten as MoltenState;
    }
    if (ps.phase !== undefined) {
      planet.phaseState = ps.phase as PhaseState;
    }
    if (ps.x !== undefined && ps.y !== undefined) {
      planet.prevX = planet.x;
      planet.prevY = planet.y;
      const pos = smoothPos(planet.x, planet.y, ps.x, ps.y, alpha);
      planet.x = pos.x;
      planet.y = pos.y;
    }
  }

  // 9. POIs used flags
  const usedPoiSet = new Set<number>(snap.poiUsedIds);
  for (const poi of level.pois) {
    poi.used = usedPoiSet.has(poi.id);
  }

  // 10. Barrels exploded flags
  const explodedBarrelSet = new Set<number>(snap.barrelExplodedIds);
  for (const b of level.barrels) {
    b.dead = explodedBarrelSet.has(b.id);
    if (b.dead) b.hp = 0;
  }

  // 11. Cluster events
  if (snap.clusterEvents && level.clusterEvents) {
    const ceById = new Map<number, ClusterEventState>();
    for (const ce of level.clusterEvents) {
      ceById.set(ce.id, ce);
    }
    for (const sce of snap.clusterEvents) {
      const ce = ceById.get(sce.id);
      if (!ce) continue;
      ce.state = sce.state as ClusterEventState['state'];
      if (sce.timer !== undefined) ce.timer = sce.timer;
      if (sce.playerDamaged !== undefined) ce.playerDamaged = sce.playerDamaged;
    }
  }

  // 12. Cosmic weather
  if (snap.weather === null) {
    level.weather = null;
  } else if (snap.weather) {
    const prevMeteors = level.weather?.meteors ?? [];
    if (!level.weather || level.weather.id !== snap.weather.id) {
      const meta = COSMIC_WEATHER_META[snap.weather.id];
      level.weather = {
        id: snap.weather.id,
        name: meta.name,
        desc: meta.desc,
        color: meta.color,
        windAngle: snap.weather.windAngle,
        cycleTimer: 0,
        activePhase: snap.weather.windActive,
        meteors: [],
      };
    } else {
      level.weather.windAngle = snap.weather.windAngle;
      level.weather.activePhase = snap.weather.windActive;
    }
    level.weather.meteors = snap.weather.meteors.map((sm): CosmicWeatherMeteor => {
      const mx = sm.tx ?? sm.x;
      const my = sm.ty ?? sm.y;
      const prev = prevMeteors.find((pm) => Math.hypot(pm.x - mx, pm.y - my) < 24);
      const timer = sm.hit ? 0 : Math.max(0, sm.warn);
      return {
        x: mx,
        y: my,
        timer,
        maxTimer: prev ? Math.max(prev.maxTimer, timer) : Math.max(1.2, timer),
        radius: sm.r,
      };
    });
  }

  // 13. Monster / Boss state & cores
  const m = level.monster;
  const bossPos = smoothPos(m.x, m.y, snap.boss.x, snap.boss.y, alpha);
  m.x = bossPos.x;
  m.y = bossPos.y;
  m.bossHp = snap.boss.hp;
  m.bossMaxHp = snap.boss.maxHp;
  m.bossPhase = snap.boss.phase >= 2 ? 2 : 1;
  m.vulnerable = snap.boss.vulnerable;
  m.fed = snap.boss.fed;
  m.chompAnim = snap.boss.eatProgress;
  const targetMouth = m.vulnerable && !m.fed ? 1 : 0;
  m.mouthOpen += (targetMouth - m.mouthOpen) * Math.min(1, safeDt * 8);

  const coreById = new Map<number, MonsterCore>();
  for (const c of m.cores) {
    coreById.set(c.id, c);
  }
  const nextCores: MonsterCore[] = [];
  for (const sc of snap.boss.cores) {
    const existing = coreById.get(sc.id);
    if (existing) {
      const cPos = smoothPos(existing.x, existing.y, sc.x, sc.y, alpha);
      existing.x = cPos.x;
      existing.y = cPos.y;
      existing.hp = sc.hp;
      existing.maxHp = sc.maxHp;
      existing.dead = sc.dead;
      nextCores.push(existing);
    } else {
      nextCores.push({
        id: sc.id,
        orbitAngle: 0,
        orbitDist: 70,
        x: sc.x,
        y: sc.y,
        radius: 18,
        hp: sc.hp,
        maxHp: sc.maxHp,
        hitFlash: 0,
        dead: sc.dead,
      });
    }
  }
  m.cores = nextCores;
}
