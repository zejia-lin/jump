export interface Vec2 {
  x: number;
  y: number;
}

export type GameScreen =
  | 'TITLE'
  | 'CHAR_SELECT'
  | 'MAP'
  | 'PLAYING'
  | 'PAUSED'
  | 'REWARD'
  | 'SHOP'
  | 'SECTOR3_CHOICE'
  | 'VICTORY'
  | 'GAME_OVER';

export type CharacterId =
  | 'pulse'
  | 'blade'
  | 'chrono'
  | 'volt'
  | 'singularity'
  | 'stareye'
  | 'flare';

export type TacticalSkillId =
  | 'gravity_nova'
  | 'phantom_slash'
  | 'chrono_field'
  | 'aegis_overdrive'
  | 'singularity_beacon'
  | 'wingman_salvo'
  | 'supernova_blast';

export type WeaponId =
  // A. Melee / Parry (5)
  | 'phase_blade'
  | 'quake_hammer'
  | 'cyclone_ring'
  | 'recoil_shield_blade'
  | 'star_katana'
  // B. Rapid / Bow (5)
  | 'pulse_blaster'
  | 'twin_pulse_rifle'
  | 'recoil_crossbow'
  | 'stardust_gatling'
  | 'gravity_starbow'
  // C. Scatter / Blast (4)
  | 'starburst_scatter'
  | 'firework_cannon'
  | 'core_flamethrower'
  | 'pulse_rocket'
  // D. Laser / Arc / Rail (4)
  | 'arc_zapper'
  | 'prism_cannon'
  | 'plasma_beam'
  | 'orbital_railgun'
  // E. Gravity / Orbit Special (6)
  | 'orbit_glaive'
  | 'orbit_rivet'
  | 'stardust_staff'
  | 'satellite_gun'
  | 'magnet_chain'
  | 'micro_blackhole';

export type WeaponCategory = 'melee' | 'rapid' | 'blast' | 'laser' | 'gravity';
export type WeaponRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type StarCoreModId =
  | 'parry_mana'
  | 'orbit_wrap'
  | 'jet_recoil'
  | 'planet_overload'
  | 'split_stardust'
  | 'lightweight'
  | 'pierce_prism'
  | 'ember_burn'
  | 'rapid_shield'
  | 'jump_pulse';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  minRarity: WeaponRarity;
  maxRarity: WeaponRarity;
  mpCost: number; // per shot or per second when continuous
  continuous?: boolean;
  melee?: boolean;
  damage: number;
  fireInterval: number; // seconds between shots (or tick interval for continuous)
  critChance: number; // intrinsic weapon crit rate (0..1)
  range: number;
  color: string;
  desc: string;
  jumpSynergy: string;
  earlyDropWeight?: number; // higher weight in Sector 1
}

export interface WeaponInstance {
  uid: number;
  weaponId: WeaponId;
  rarity: WeaponRarity;
  mods: StarCoreModId[]; // max 2
}

export interface StarCoreModDef {
  id: StarCoreModId;
  name: string;
  icon: string;
  color: string;
  price: number;
  desc: string;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  accentColor: string;
  eyeColor: string;
  maxHp: number;
  maxShield: number;
  maxMp: number;
  moveSpeed: number;
  jumpForce: number;
  weaponId: WeaponId;
  tacticalSkillId: TacticalSkillId;
  tacticalSkillName: string;
  tacticalSkillCooldown: number;
  tacticalSkillDesc: string;
  passiveName: string;
  passiveDesc: string;
}

export type BiomeId = 'candy_nebula' | 'cryo_core' | 'molten_forge' | 'void_abyss';

export type SeasoningKind = 'spicy' | 'volt_pop' | 'frost_mint' | 'star_gold';

export interface SeasoningDef {
  id: SeasoningKind;
  name: string;
  icon: string;
  color: string;
  buffDesc: string;
  price: number;
}

export interface RecipeTriggerResult {
  id: string;
  name: string;
  icon: string;
  color: string;
  desc: string;
  effectText: string;
}

export type PlanetShape = 'circle' | 'rounded_box';
export type PlanetKind =
  | 'normal'
  | 'start'
  | 'monster'
  | 'crumble'
  | 'bounce'
  | 'ice'
  | 'rotating'
  | 'orbiting'
  | 'conveyor'
  | 'molten'
  | 'phase'
  | 'singularity';

export type CrumbleState = 'solid' | 'shaking' | 'collapsed';
export type MoltenState = 'cool' | 'warning' | 'hot';
export type PhaseState = 'solid' | 'fading' | 'ghost';

export interface Planet {
  id: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  prevX: number;
  prevY: number;
  shape: PlanetShape;
  radius: number;
  halfW: number;
  halfH: number;
  cornerR: number;
  rotation: number;
  prevRotation: number;
  spinSpeed: number;
  gravityRadius: number;
  gravityStrength: number;
  kind: PlanetKind;

  // Orbiting satellite / binary motion
  orbitParentId: number | null;
  orbitRadius: number;
  orbitSpeed: number;
  orbitAngle: number;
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

  // Molten pulse planet state (Sector 3)
  moltenState: MoltenState;
  moltenTimer: number;

  // Phase blink planet state (Sector 4)
  phaseState: PhaseState;
  phaseTimer: number;

  // Frozen overlay (Boss 2 P2)
  frozenOverlayTimer: number;

  // Conveyor belt direction (+1 CW, -1 CCW)
  conveyorDir?: 1 | -1;

  isBranch?: boolean;
  seed: number;
}

export interface WormholePortal {
  id: number;
  pairId: number;
  x: number;
  y: number;
  radius: number;
  color: string;
  planetId: number;
  angle: number;
  altitude: number;
}

export interface BoostRing {
  id: number;
  x: number;
  y: number;
  angle: number; // launch direction (world radians)
  radius: number;
  boostSpeed: number;
  color: string;
  cooldown: number;
}

export interface ExplosiveBarrel {
  id: number;
  planetId: number;
  angle: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  dead: boolean;
}

export interface SurfaceSample {
  distance: number;
  closest: Vec2;
  normal: Vec2;
  tangentCW: Vec2;
}

export interface RaycastHit {
  distance: number;
  point: Vec2;
  normal: Vec2;
  planetId: number;
}

export interface SpikeHazard {
  id: number;
  planetId: number;
  angle: number;
  widthAngle: number;
  count: number;
  destructible: boolean;
  hp: number;
  dead: boolean;
}

export type EnemyTier = 'normal' | 'elite';

export type EnemyKind =
  | 'crystal'
  // 12 Normal archetypes (+ paired shadow_blink for #12)
  | 'crawler'
  | 'spitter'
  | 'laser_tower'
  | 'sniper_bee'
  | 'ice_beetle'
  | 'frost_cannon'
  | 'bomber'
  | 'gravity_jelly'
  | 'spark_bug'
  | 'turret'
  | 'repair_bee'
  | 'phase_worm'
  | 'shadow_blink'
  // 6 Elite archetypes
  | 'elite_slime'
  | 'elite_frost_tower'
  | 'elite_shield_captain'
  | 'elite_roller_mech'
  | 'elite_missile_carrier'
  | 'elite_twin_oracle';

export type BossId = 'glutton_prime' | 'frost_whale' | 'forge_tyrant' | 'void_god';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  tier: EnemyTier;
  planetId: number; // -1 for free-hovering space enemies (sniper_bee, gravity_jelly, repair_bee, missile_carrier)
  angle: number;
  dir: number;
  speed: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  nx: number;
  ny: number;
  radius: number;
  hp: number;
  maxHp: number;
  shieldHp: number; // temporary shield from repair_bee or missile_carrier
  fireTimer: number;
  fireInterval: number;
  chargeProgress: number;
  aimAngle: number;
  aiState: 'idle' | 'charge' | 'dash' | 'recover' | 'phased' | 'rolling' | 'sweeping';
  aiTimer: number;
  burnTimer: number;
  burnDps: number;
  vulnTimer: number; // extra damage taken (e.g. Supernova)
  slowTimer: number; // from orbit rivet mine
  pairId: number; // links twin oracles
  hitFlash: number;
  stunTimer: number;
  contactCooldown?: number; // per-enemy melee contact tick guard (no global player invuln!)
  dead: boolean;
  rewardDiamonds: number;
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
  angle: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  radius: number;
  mouthOpen: number;
  chompAnim: number;
  isBoss: boolean;
  bossId: BossId | null;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  cores: MonsterCore[];
  bossFireTimer: number;
  bossPhaseAngle: number;
  bossPatternIndex: number;
  bossTelegraph: number;
  bossTideSign: number; // Sector 4 gravity tide wave
  vulnerable: boolean;
  fed: boolean;
  feedReaction: 'none' | 'flame' | 'burp' | 'sparkle';
}

export interface Pickup {
  id: number;
  kind: 'diamond' | 'mp_orb' | 'heart' | 'seasoning';
  seasoningKind?: SeasoningKind;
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

export interface DroppedWeapon {
  id: number;
  weapon: WeaponInstance;
  planetId: number;
  angle: number;
  altitude: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  bobPhase: number;
}

export interface BeamHazard {
  id: number;
  sourceId: number; // enemy id or -1 for boss
  x: number;
  y: number;
  angle: number;
  sweepSpeed: number; // rad/s while firing (e.g., Frost Tower, Boss 2/3)
  length: number;
  actualLength: number; // clipped by raycastPlanets!
  width: number;
  phase: 'telegraph' | 'firing';
  timer: number;
  maxTimer: number;
  damage: number;
  hitCooldown?: number; // per-beam damage tick guard (no global player invuln!)
  color: string;
  dead: boolean;
}

export interface SurfaceWave {
  id: number;
  fromPlayer: boolean;
  planetId: number;
  angle: number;
  dir: number; // +1 CW, -1 CCW
  speed: number; // rad/s
  life: number;
  maxLife: number;
  damage: number;
  radius: number;
  color: string;
  hitIds: Set<number>;
  dead: boolean;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind:
    | 'pulse'
    | 'glaive'
    | 'scatter'
    | 'bolt'
    | 'arrow'
    | 'firework'
    | 'firework_sub'
    | 'flame'
    | 'rocket'
    | 'rivet'
    | 'staff_orb'
    | 'katana_wave'
    | 'meteor'
    | 'stardust'
    | 'missile'
    | 'boss_orb'
    | 'spread_orb'
    | 'mortar'
    | 'sniper_shot'
    | 'frost_shard'
    | 'gear_shot';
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
  parryable: boolean; // true for solid enemy orbs/missiles/mortars/shards
  cleaveProjectiles?: boolean; // true for katana_wave
  burn?: boolean;
  chill?: boolean;
  orbitWrap?: boolean; // StarCoreMod: orbit_wrap
  orbitingPlanetId?: number | null;
  orbitRemaining?: number;
  splitStardust?: boolean; // StarCoreMod: split_stardust
  subCount?: number; // firework sub bombs
  blastRadius?: number;
  dead: boolean;
}

export interface PlayerSummon {
  id: number;
  kind: 'beacon' | 'defense_orb' | 'wingman' | 'mine' | 'supernova_zone';
  x: number;
  y: number;
  planetId: number;
  orbitAngle: number;
  orbitRadius: number;
  timer: number;
  maxTimer: number;
  fireTimer: number;
  radius: number;
  damage: number;
  color: string;
  dead: boolean;
}

export interface BlackHole {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  pullRadius: number;
  timer: number;
  maxTimer: number;
  damage: number;
  overloaded: boolean;
  dead: boolean;
}

export interface OrbitSatellite {
  id: number;
  planetId: number;
  orbitAngle: number;
  orbitDist: number;
  x: number;
  y: number;
  migrating: boolean;
  damage: number;
  color: string;
  dead: boolean;
}

export interface TetherBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  width: number;
  kind: 'magnet' | 'plasma' | 'repair' | 'oracle';
}

export interface LaserRayFx {
  points: Vec2[];
  timer: number;
  duration: number;
  width: number;
  color: string;
  piercing?: boolean;
}

export interface MeleeSwingFx {
  x: number;
  y: number;
  angle: number;
  arc: number; // 2*PI for 360 whirlwind
  radius: number;
  timer: number;
  duration: number;
  color: string;
  kind: 'blade' | 'hammer' | 'ring' | 'shield' | 'katana';
  followPlayer?: boolean;
}

export interface SlashEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  timer: number;
  duration: number;
  color: string;
  kind: 'nova' | 'slash' | 'emp' | 'chrono' | 'mortar_blast' | 'supernova' | 'jump_pulse' | 'blackhole_boom';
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
  kind: 'enemy' | 'missile' | 'boss_core' | 'boss_body';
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
  killCdRefund: number;
  crumbleDelayBonus: number;
  blueShield: boolean; // 星盾缓冲（破盾防溢出扣血）
  vampireKills: number;
  flavorBonusMult: number;
  lockRangeBonus: number;
  mpRegenBonus: number;
  shieldRegenSpeedMult: number;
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
  layer: number;
  lane: number;
  kind: MapNodeKind;
  nextIds: string[];
  cleared: boolean;
  seed: number;
}

export interface SectorMap {
  sectorIndex: number; // 0..3 (3 = extra Void Abyss!)
  nodes: MapNode[];
  currentNodeId: string | null;
}

export interface ShopItem {
  id: string;
  shelf: 'weapon' | 'mod' | 'seasoning' | 'supply';
  name: string;
  desc: string;
  subText?: string;
  price: number;
  color: string;
  icon: string;
  tag: string;
  sold: boolean;
  weapon?: WeaponInstance;
  modId?: StarCoreModId;
  seasoningKind?: SeasoningKind;
  supplyKind?: 'heal' | 'max_shield' | 'max_mp' | 'relic';
  relicId?: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  nx: number;
  ny: number;
  facing: number;
  grounded: boolean;
  planetId: number | null;
  gravityPlanetId: number | null;
  lastSafePlanetId: number | null;
  lastSafeAngle: number;

  coyoteTimer: number;
  jumpBufferTimer: number;
  airJumpsLeft: number;
  jumpHeld: boolean;

  // Orbit Flow (星跃节奏) signals
  justJumped: boolean;
  peakAltitude: number;
  landedNewPlanetTimer: number; // >0 after jumping to a new planet (1.6s window)
  landedFirstHitReady: boolean; // consumed on first attack after landing on a new planet
  lastLandedPlanetId: number | null;
  stayOnPlanetTimer: number; // for Singularity passive
  pulseBoostTimer: number; // Pulse passive buff
  stareyeBoostTimer: number; // Stareye passive buff
  shotsFiredCount: number; // Stareye 4th shot tracker
  mpSpentAccum: number; // Flare 25-MP meteor tracker
  voltChargeBonus: boolean; // Volt shield regen bonus shot
  wingmanTimer: number; // Stareye active skill duration
  gatlingHeat: number; // 0..1 ramp
  railChargeTimer: number; // Orbital railgun ground charge
  plasmaTargetId: number | null;
  plasmaRampStack: number; // 0..5
  cycloneActive: boolean;

  // Cooldowns & status
  tacticalCooldown: number;
  tacticalMaxCooldown: number;
  fireCooldown: number;
  invulnTimer: number;
  hazardTickTimer: number; // per-floor/spike tick guard only (NOT global post-hit invuln)
  portalCooldown: number;
  chillTimer: number;
  aegisShieldHp: number; // extra temporary shield from Volt active skill
  aegisTimer: number;

  // Animation
  runCycle: number;
  squashX: number;
  squashY: number;
  scarfTrail: Vec2[];
  eaten: boolean;
}

export interface LevelState {
  sectorIndex: number;
  biomeId: BiomeId;
  nodeKind: MapNodeKind;
  planets: Planet[];
  spikes: SpikeHazard[];
  portals: WormholePortal[];
  boostRings: BoostRing[];
  barrels: ExplosiveBarrel[];
  enemies: Enemy[];
  monster: Monster;
  pickups: Pickup[];
  droppedWeapons: DroppedWeapon[];
  nearbyWeapon: DroppedWeapon | null;
  projectiles: Projectile[];
  beams: BeamHazard[];
  surfaceWaves: SurfaceWave[];
  summons: PlayerSummon[];
  blackHoles: BlackHole[];
  orbitSatellites: OrbitSatellite[];
  tethers: TetherBeam[];
  laserRays: LaserRayFx[];
  meleeSwings: MeleeSwingFx[];
  slashes: SlashEffect[];
  lightnings: LightningBolt[];
  particles: Particle[];
  floatingTexts: FloatingText[];

  boundsMinX: number;
  boundsMaxX: number;
  boundsMinY: number;
  boundsMaxY: number;

  chronoTimer: number;
  timeElapsed: number;
  seasonings: SeasoningKind[]; // collected in current stage (plus pre-bought from shop)
  diamondsCollected: number;
  killsInStage: number;
  stageCompleteTimer: number;
  stageBannerTimer: number;
  stageTitle: string;
  lockTarget: LockTarget | null;
  shakeTime: number;
  shakeIntensity: number;
  hitstopTimer: number;
  mpFlashTimer: number;
}

export interface RunState {
  characterId: CharacterId;
  sectorIndex: number; // 0..3
  mainSectors: number; // 3 main sectors (+ 4th bonus Void Abyss)
  inVoidAbyss: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  shieldRegenDelay: number; // countdown since last damage
  shieldRegenAccum: number;
  mp: number;
  maxMp: number;
  diamonds: number;
  totalKills: number;
  vampireCounter: number;
  stagesCleared: number;
  weapons: WeaponInstance[]; // 1..2 weapons
  activeWeaponIdx: number; // 0 or 1
  nextWeaponUid: number;
  carriedSeasonings: SeasoningKind[]; // bought in shop, carried into next stage!
  nextStageEnemyHpCut: boolean; // from Double Spicy recipe!
  nextStageBonusRarity: number; // from Volt+Spicy recipe!
  relicCounts: Record<string, number>;
  mods: PlayerModifiers;
  sectorMap: SectorMap;
  shopRerollCost: number;
}

export interface BiomePalette {
  id: BiomeId;
  name: string;
  subtitle: string;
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
  moltenFill: string;
  moltenRim: string;
  phaseFill: string;
  phaseRim: string;
  singularityFill: string;
  singularityRim: string;
  spikeFill: string;
  monsterBody: string;
  monsterBelly: string;
  diamondColor: string;
  mpOrbColor: string;
  accent: string;
}
