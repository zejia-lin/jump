export interface Vec2 {
  x: number;
  y: number;
}

export type GameScreen =
  | 'TITLE'
  | 'CHAR_SELECT'
  | 'MAP'
  | 'PLAYING'
  | 'REWARD'
  | 'SHOP'
  | 'VICTORY'
  | 'GAME_OVER';

export type CharacterId = 'pulse' | 'blade' | 'chrono' | 'volt';
export type WeaponId = 'pulse_blaster' | 'orbit_glaive' | 'starburst_scatter' | 'arc_zapper';
export type TacticalSkillId = 'gravity_nova' | 'phantom_slash' | 'chrono_field' | 'aegis_overdrive';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  accentColor: string;
  eyeColor: string;
  maxHp: number;
  moveSpeed: number;
  jumpForce: number;
  weaponId: WeaponId;
  weaponName: string;
  weaponDesc: string;
  tacticalSkillId: TacticalSkillId;
  tacticalSkillName: string;
  tacticalSkillCooldown: number;
  tacticalSkillDesc: string;
}

export type PlanetShape = 'circle' | 'rounded_box';
export type PlanetKind = 'normal' | 'crumble' | 'bounce' | 'ice' | 'moving' | 'monster' | 'start';
export type CrumbleState = 'solid' | 'shaking' | 'collapsed';

export interface Planet {
  id: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  prevX: number;
  prevY: number;
  shape: PlanetShape;
  radius: number; // for circle
  halfW: number; // for rounded_box
  halfH: number; // for rounded_box
  cornerR: number; // for rounded_box
  rotation: number;
  prevRotation: number;
  spinSpeed: number;
  gravityRadius: number;
  gravityStrength: number;
  kind: PlanetKind;

  // Moving planet orbit
  moveAmpX: number;
  moveAmpY: number;
  moveFreq: number;
  movePhase: number;

  // Crumbling planet state
  crumbleState: CrumbleState;
  crumbleTimer: number;
  crumbleDuration: number;
  respawnDuration: number;
  respawnFlash: number;

  // Visual helpers
  isBranch?: boolean;
  seed: number;
}

export interface SurfaceSample {
  distance: number; // signed distance from surface
  closest: Vec2;
  normal: Vec2; // outward unit normal
  tangentCW: Vec2; // clockwise unit tangent
}

export interface SpikeHazard {
  id: number;
  planetId: number;
  angle: number; // angle around planet center in planet local space
  widthAngle: number;
  count: number;
  destructible: boolean;
  hp: number;
  dead: boolean;
}

export type EnemyKind = 'crawler' | 'turret' | 'crystal' | 'spitter' | 'laser_tower' | 'bomber';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  planetId: number;
  angle: number; // local angle on planet
  dir: number; // +1 CW, -1 CCW
  speed: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  radius: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  fireInterval: number;
  chargeProgress: number; // 0..1 visual attack telegraph before firing
  aimAngle: number; // locked telegraph aim angle (used by laser_tower / spitter)
  hitFlash: number;
  stunTimer: number;
  dead: boolean;
  rewardDiamonds: number;
}

export interface BeamHazard {
  id: number;
  sourceId: number; // enemy id or -1 for boss
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  phase: 'telegraph' | 'firing';
  timer: number;
  maxTimer: number;
  color: string;
  dead: boolean;
}

export interface MonsterCore {
  id: number;
  orbitAngle: number;
  orbitDist: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  dead: boolean;
}

export interface Monster {
  planetId: number;
  angle: number; // local angle on monster planet
  x: number;
  y: number;
  nx: number;
  ny: number;
  radius: number;
  mouthOpen: number; // 0..1
  chompAnim: number; // 0..1 when eating player
  isBoss: boolean;
  bossName: string;
  cores: MonsterCore[];
  bossFireTimer: number;
  bossPhaseAngle: number;
  bossPatternIndex: number; // 0: spiral volley, 1: aimed fan, 2: twin telegraphed beams
  bossTelegraph: number; // 0..1 pre-attack glow
  vulnerable: boolean;
  fed: boolean;
}

export interface Pickup {
  id: number;
  kind: 'diamond' | 'flavor' | 'heart';
  x: number;
  y: number;
  planetId: number;
  angle: number;
  altitude: number;
  vx: number;
  vy: number;
  freeFlying: boolean;
  collected: boolean;
  bobPhase: number;
  value: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind: 'pulse' | 'glaive' | 'scatter' | 'arc' | 'missile' | 'boss_orb' | 'spread_orb' | 'mortar';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  gravityFactor: number;
  homing: number;
  pierce: number;
  hitIds: Set<number>;
  spin: number;
  color: string;
  trail: Vec2[];
  dead: boolean;
}

export interface SlashEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  timer: number;
  duration: number;
  color: string;
  kind: 'nova' | 'slash' | 'emp' | 'dash_blast' | 'chrono' | 'mortar_blast';
}

export interface LightningBolt {
  points: Vec2[];
  timer: number;
  duration: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'circle' | 'square' | 'diamond';
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface LockTarget {
  kind: 'enemy' | 'missile' | 'boss_core';
  id: number;
  x: number;
  y: number;
  radius: number;
  dist: number;
}

export interface PlayerModifiers {
  damageMult: number;
  fireRateMult: number;
  cooldownMult: number;
  moveSpeedMult: number;
  jumpMult: number;
  extraJumps: number;
  extraProjectiles: number;
  pierceBonus: number;
  homingBonus: number;
  magnetRadius: number;
  critChance: number;
  dashExplosion: boolean;
  killCdRefund: number;
  crumbleDelayBonus: number;
  stageShield: boolean;
  vampireKills: number; // heal 1 hp every N kills (0 = off)
  flavorBonusMult: number;
  lockRangeBonus: number;
}

export type RelicRarity = 'common' | 'rare' | 'epic';

export interface RelicDef {
  id: string;
  name: string;
  rarity: RelicRarity;
  tag: string;
  desc: string;
  icon: string;
  color: string;
  maxStacks?: number;
  apply: (run: RunState) => void;
}

export type MapNodeKind = 'normal' | 'elite' | 'treasure' | 'shop' | 'boss';

export interface MapNode {
  id: string;
  layer: number; // 0..4 within sector
  lane: number; // 0..2 vertical/horizontal position
  kind: MapNodeKind;
  nextIds: string[];
  cleared: boolean;
  seed: number;
}

export interface SectorMap {
  sectorIndex: number; // 0, 1, 2
  nodes: MapNode[];
  currentNodeId: string | null;
}

export interface ShopOffer {
  id: string;
  kind: 'relic' | 'heal' | 'max_hp' | 'weapon_swap';
  name: string;
  desc: string;
  price: number;
  color: string;
  tag: string;
  sold: boolean;
  relicId?: string;
  weaponId?: WeaponId;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  nx: number; // current up normal
  ny: number;
  facing: number; // +1 CW, -1 CCW
  grounded: boolean;
  planetId: number | null;
  gravityPlanetId: number | null;
  lastSafePlanetId: number | null;
  lastSafeAngle: number;

  coyoteTimer: number;
  jumpBufferTimer: number;
  airJumpsLeft: number;
  jumpHeld: boolean;

  // Dash (shared mobility skill)
  dashCooldown: number;
  dashMaxCooldown: number;
  dashTimer: number;
  dashDirX: number;
  dashDirY: number;

  // Tactical skill (character unique)
  tacticalCooldown: number;
  tacticalMaxCooldown: number;

  // Combat & survivability
  weaponId: WeaponId;
  fireCooldown: number;
  invulnTimer: number;
  shieldActive: boolean;
  shieldTimer: number; // >0 if timed Aegis shield
  aegisActive: boolean;

  // Animation
  runCycle: number;
  squashX: number;
  squashY: number;
  scarfTrail: Vec2[];
  dashGhosts: { x: number; y: number; nx: number; ny: number; alpha: number }[];
  eaten: boolean;
}

export interface LevelState {
  sectorIndex: number;
  nodeKind: MapNodeKind;
  planets: Planet[];
  spikes: SpikeHazard[];
  enemies: Enemy[];
  monster: Monster;
  pickups: Pickup[];
  projectiles: Projectile[];
  beams: BeamHazard[];
  slashes: SlashEffect[];
  lightnings: LightningBolt[];
  particles: Particle[];
  floatingTexts: FloatingText[];

  boundsMinX: number;
  boundsMaxX: number;
  boundsMinY: number;
  boundsMaxY: number;

  chronoTimer: number; // >0 slows world
  timeElapsed: number;
  flavorCollected: number;
  flavorTotal: number;
  diamondsCollected: number;
  killsInStage: number;
  stageCompleteTimer: number;
  stageBannerTimer: number;
  stageTitle: string;
  lockTarget: LockTarget | null;
  shakeTime: number;
  shakeIntensity: number;
  hitstopTimer: number;
}

export interface RunState {
  characterId: CharacterId;
  sectorIndex: number;
  totalSectors: number;
  hp: number;
  maxHp: number;
  diamonds: number;
  totalKills: number;
  vampireCounter: number;
  stagesCleared: number;
  weaponId: WeaponId;
  relicCounts: Record<string, number>;
  mods: PlayerModifiers;
  sectorMap: SectorMap;
}

export interface WorldPalette {
  name: string;
  skyTop: string;
  skyBottom: string;
  bgShape: string;
  planetFill: string;
  planetRim: string;
  crumbleFill: string;
  crumbleRim: string;
  bounceRim: string;
  iceFill: string;
  iceRim: string;
  spikeFill: string;
  monsterBody: string;
  monsterBelly: string;
  diamondColor: string;
  flavorColor: string;
  accent: string;
}
