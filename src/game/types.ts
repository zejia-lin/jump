export interface Vec2 {
  x: number;
  y: number;
}

export type GameScreen =
  | 'TITLE'
  | 'CHAR_SELECT'
  | 'LAN_LOBBY'
  | 'SAVES'
  | 'HISTORY'
  | 'CODEX'
  | 'TUTORIAL_DONE'
  | 'PLAYING'
  | 'PAUSED'
  | 'REWARD'
  | 'SHOP'
  | 'FORGE'
  | 'SACRIFICE'
  | 'SECTOR3_CHOICE'
  | 'VICTORY'
  | 'GAME_OVER';

export type CoopRole = 'none' | 'host' | 'guest';

export interface LanRoomInfo {
  hostIp: string;
  port: number;
  roomCode: string;
  roomName: string;
  hostHero: CharacterId;
  difficulty: GameDifficulty;
  mapComplexity: MapComplexity;
  lastSeenAt: number;
}

export interface CoopGuestInput {
  seq: number;
  moveDir: number; // -1..1
  aimX: number; // world X or aim direction X
  aimY: number; // world Y or aim direction Y
  aimIsDir?: boolean; // true when touch stick supplies unit aim direction
  aimActive: boolean;
  firing: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  skillPressed: boolean;
  swapPressed: boolean;
  interactPressed: boolean;
}

export interface CoopPartnerView {
  slot: 1 | 2; // 1 = Host, 2 = Guest
  label: string; // 'P1 房主' | 'P2 队友'
  characterId: CharacterId;
  chromaticSkin?: boolean;
  player: PlayerState;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  mp: number;
  maxMp: number;
  downed: boolean;
  reviveProgress: number; // 0..1
  weapons: WeaponInstance[];
  activeWeaponIdx: number;
}

export type GameDifficulty = 'easy' | 'normal' | 'hard' | 'hell';
export type MapComplexity = 'simple' | 'normal' | 'huge';

export type CharacterId =
  | 'zephyr'
  | 'blade'
  | 'chrono'
  | 'volt'
  | 'singularity'
  | 'stareye'
  | 'flare';

export type TacticalSkillId =
  | 'phase_evade'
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
  | 'micro_blackhole'
  // F. Hidden Legendary Fusion Weapons (5 — forged only at Cosmic Forge!)
  | 'star_ring_blade'
  | 'corona_inferno'
  | 'thunder_kaleidoscope'
  | 'astral_orrery'
  | 'starbane_railbow';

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
  rarity: WeaponRarity; // fixed canonical rarity of this weapon (never mutates)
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
  isFusion?: boolean; // true for hidden legendary weapons forged via Cosmic Forge fusion
}

export interface WeaponFusionRecipe {
  id: string;
  ingredientA: WeaponId;
  ingredientB: WeaponId;
  result: WeaponId;
  name: string;
  desc: string;
}

export interface WeaponSynergyInfo {
  kind: 'resonance' | 'cross' | 'none';
  name: string;
  desc: string;
  color: string;
  category?: WeaponCategory;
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

  // Fixed-rail track motion (Mario-style horizontal / vertical / L-shape / conveyor rails)
  trackPoints?: Vec2[]; // >=2 waypoints in world coordinates
  trackSpeed?: number; // linear speed along polyline (px/s)
  trackProgress?: number; // current distance along track path (px)
  trackDir?: 1 | -1; // +1 forward, -1 backward (for ping-pong rails)
  trackLoop?: boolean; // true = closed continuous conveyor loop; false = ping-pong back and forth
  trackPauseTimer?: number; // countdown while paused at a ping-pong endpoint
  trackPauseDuration?: number; // pause duration at endpoints (s), e.g. 0.35
  trackKind?: 'horizontal' | 'vertical' | 'l_shape' | 'conveyor';
  trackGroupId?: number; // shared ID for multiple planets riding the same closed-loop conveyor rail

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

export interface SpringPad {
  id: number;
  planetId: number;
  angle: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  targetX: number;
  targetY: number;
  launchDirX: number;
  launchDirY: number;
  launchSpeed: number;
  color: string;
  compressAnim: number;
  isBranchReturn?: boolean; // true on dead-end branch-tip return springs
  pairedReturnSpawned?: boolean; // true once landing has spawned the return spring back to that branch tip
  spawnAnim?: number; // 1..0 pop-in rise animation when newly spawned beside player
}

export interface CheckpointNode {
  id: number;
  planetId: number;
  angle: number; // planet-local surface angle
  x: number;
  y: number;
  nx: number;
  ny: number;
  label: string;
  activated: boolean;
  activateAnim: number; // 1..0 glow pulse on activation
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

export type BossId =
  | 'glutton_prime'
  | 'frost_whale'
  | 'forge_tyrant'
  | 'twin_seraphs'
  | 'prism_weaver'
  | 'void_god';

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
  bossTideSign: number; // Sector 4 gravity tide wave / glutton pull-push sign
  bossSubAngle?: number; // Twin Seraphs twin-core phase / Prism Weaver rotating lattice
  bossFreeFloat?: boolean; // true = free-floating roaming boss; false/undefined = anchored boss
  bossHomeX?: number;
  bossHomeY?: number;
  bossVx?: number;
  bossVy?: number;
  bossMoveTimer?: number;
  bossMoveState?: 'orbit' | 'swoop_telegraph' | 'swoop' | 'blink_telegraph' | 'stalk';
  bossTargetX?: number;
  bossTargetY?: number;
  vulnerable: boolean;
  fed: boolean;
}

export interface Pickup {
  id: number;
  kind: 'diamond' | 'mp_orb' | 'heart';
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
  planetSkims?: number; // Remaining orbital planet surface glancings/wraps
  splitStardust?: boolean; // StarCoreMod: split_stardust
  subCount?: number; // firework sub bombs
  blastRadius?: number;
  // Parametric math-function bullet trajectories
  pattern?: 'sine' | 'spiral' | 'accel' | 'curve' | 'pulse' | 'flower';
  patternTime?: number;
  patternAmp?: number;
  patternFreq?: number;
  patternPhase?: number;
  baseAngle?: number;
  baseSpeed?: number;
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
  cx?: number; // Optional quadratic Bezier control point for gravitational-lensing curved beams
  cy?: number;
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
  critPulse?: boolean;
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
  vampireKills: number; // 嗜血味蕾（每累计击杀 N 名敌人回 1 HP）
  lockRangeBonus: number;
  mpRegenBonus: number;
  shieldRegenSpeedMult: number;

  // Flat, non-stackable gravity / bounce / barrage / weapon-synergy talents
  slingshotAce: boolean; // 引力弹弓手：弹弓滞空更久 + 滞空首击发射高伤穿星弹
  meteorSlam: boolean; // 陨星震落：高空落地震出清弹击退冲击波
  lowGravGlide: boolean; // 低重滑翔：下落时被动缓降滑翔
  planetHopper: boolean; // 跨星余韵：跳落新星球回 8 蓝 + 1.5s 移速提升
  grazeCharge: boolean; // 擦弹充能：近距离擦弹回 4 蓝 + 缩减 0.45s 技能 CD
  parryReflect: boolean; // 折光反击：劈碎敌弹将其反弹伤敌并回 4 蓝
  shieldBurst: boolean; // 破盾震波：破盾瞬间震碎周围弹幕并击退敌人
  allTerrain: boolean; // 全地形抓地：碎裂星+1.2s、冰星防滑且免寒霜减速
  airOverdrive: boolean; // 滞空过载：滞空期间攻速 +25%、暴击率 +20%
  gravityCurve: boolean; // 引力弧线：常规投射物受星球引力强烈弯曲 + 12% 伤害
  quickSwap: boolean; // 快切连击：切武后 2.2s 内下一击 0 蓝且伤害 +40%
  focusedLock: boolean; // 精准锁敌：固定锁敌范围 +80 且优先锁定蓄力怪/精英
  skillVault: boolean; // 战技弹射：放技能立即启动护盾回充 + 2.5s 下次跳高 +25%
}

export interface RelicDef {
  id: string;
  name: string;
  tag: string;
  desc: string;
  icon: string;
  color: string;
  apply: (run: RunState) => void;
}

export type MapNodeKind = 'normal' | 'boss';

export type StagePoiKind = 'shop' | 'sacrifice' | 'elite' | 'forge' | 'vault' | 'bounty';

export type ClusterEventKind =
  | 'vault'
  | 'bounty'
  | 'forge'
  | 'anomaly_pulse'
  | 'anomaly_double_elite';

export type ForgeMode = 'fuse' | 'dismantle' | 'reforge';

export interface ClusterEventState {
  id: number;
  kind: ClusterEventKind;
  corePlanetId: number;
  companionPlanetIds: number[];
  x: number;
  y: number;
  label: string;
  color: string;
  state: 'idle' | 'active' | 'completed' | 'failed';
  // Shielded Vault: energy pylons on companion planets (tracked by enemy IDs!)
  pylonEnemyIds?: number[];
  pylonsTotal?: number;
  // Bounty Trial: enclosed arena barrier + wave clear
  bountyMode?: 'timed' | 'no_hit' | 'arena';
  timer?: number;
  maxTimer?: number;
  playerDamaged?: boolean;
  targetEnemyIds?: number[];
  arenaCenterX?: number;
  arenaCenterY?: number;
  arenaRadius?: number;
  // Anomaly: pulsing gravity or high-speed slingshot
  pulsePhase?: number;
}

export type CosmicWeatherId =
  | 'solar_wind'
  | 'meteor_shower'
  | 'low_gravity'
  | 'gravity_tide'
  | 'mana_storm';

export interface CosmicWeatherMeteor {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  radius: number;
}

export interface CosmicWeatherState {
  id: CosmicWeatherId;
  name: string;
  desc: string;
  color: string;
  windAngle: number;
  cycleTimer: number;
  activePhase: boolean;
  meteors: CosmicWeatherMeteor[];
}

export type MutatorId =
  | 'all_clusters'
  | 'turbo_mana'
  | 'all_rotating'
  | 'auto_orbit_wrap'
  | 'double_chaos'
  | 'glass_cannon';

export interface MutatorDef {
  id: MutatorId;
  icon: string;
  name: string;
  desc: string;
  color: string;
}

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  rewardText: string;
  color: string;
}

export interface CodexData {
  discoveredWeapons: WeaponId[];
  discoveredRelics: string[];
  enemyKills: Record<string, number>;
  bossKills: Record<string, number>;
  charBestDifficulty: Partial<Record<CharacterId, GameDifficulty>>;
  unlockedAchievements: string[];
  unlockedChromaticChars: CharacterId[];
}

export interface StagePoi {
  id: number;
  kind: StagePoiKind;
  planetId: number;
  angle: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  radius: number;
  used: boolean;
  label: string;
  shopItems?: ShopItem[];
  shopRerollCost?: number;
  sacrificeOffer?: SacrificeChoice;
  forgeMode?: ForgeMode;
}

export type SacrificeCostKind =
  | 'hp_2'
  | 'max_hp_1'
  | 'max_shield_1'
  | 'max_mp_25'
  | 'gold_cost'
  | 'sacrifice_weapon';

export type SacrificeRewardKind =
  | 'star_core_mod'
  | 'talent_pick'
  | 'forge_epic_weapon'
  | 'forge_weapon'
  | 'boost_shield_2'
  | 'boost_hp_2'
  | 'boost_mp_45'
  | 'gold_jackpot';

export interface SacrificeChoice {
  id: string;
  title: string;
  costKind: SacrificeCostKind;
  costAmount: number;
  costText: string;
  rewardKind: SacrificeRewardKind;
  rewardText: string;
  desc: string;
  icon: string;
  color: string;
  canAfford: boolean;
  disabledReason?: string;
}

export interface ShopItem {
  id: string;
  shelf: 'weapon' | 'supply';
  name: string;
  desc: string;
  subText?: string;
  price: number;
  color: string;
  icon: string;
  tag: string;
  sold: boolean;
  weapon?: WeaponInstance;
  supplyKind?: 'heal' | 'mp_refill' | 'max_shield' | 'max_mp' | 'max_hp' | 'talent_reroll';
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

  // Orbit Flow (星跃节奏) & Slingshot / Talent signals
  justJumped: boolean;
  peakAltitude: number;
  landedNewPlanetTimer: number; // >0 after jumping to a new planet (1.6s window)
  landedFirstHitReady: boolean; // consumed on first attack after landing on a new planet
  lastLandedPlanetId: number | null;
  stayOnPlanetTimer: number; // for Singularity passive
  pulseBoostTimer: number; // Pulse passive buff / planetHopper speed buff
  stareyeBoostTimer: number; // Stareye passive buff
  slingshotTimer: number; // >0 after launching from rotating/conveyor/bounce planet
  slingshotShotReady: boolean; // empowered first shot during slingshot (slingshotAce)
  springFlightTimer: number; // >0 during guided directional spring-pad travel across long distances
  quickSwapTimer: number; // >0 after swapping weapons (quickSwap talent)
  skillVaultTimer: number; // >0 after casting skill (skillVault talent)
  grazeCooldown: number; // prevents spam-triggering grazeCharge on same tick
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
  swapStrikeCooldown?: number; // Cross-category Swap Strike internal cooldown (3.5s)
  invulnTimer: number;
  hazardTickTimer: number; // per-floor/spike tick guard only (NOT global post-hit invuln)
  portalCooldown: number;
  chillTimer: number;
  aegisShieldHp: number; // extra temporary shield from Volt active skill
  aegisTimer: number;

  // Dash (冲刺 + 短暂无敌)
  dashTimer: number; // >0 while actively dashing
  dashCooldown: number; // remaining cooldown seconds
  dashMaxCooldown: number; // total cooldown seconds for HUD/button ring
  dashMode: 'none' | 'ground' | 'air';
  dashDirX: number; // unit direction X for air dash
  dashDirY: number; // unit direction Y for air dash
  dashGroundDir: 1 | -1; // +1 CW, -1 CCW for planet-surface dash
  evadeEmpoweredShots?: number; // Zephyr Ranger: empowered crit attacks after successful dodge
  evadeEmpoweredTimer?: number; // Remaining window for empowered attacks
  evadeDodgedThisDash?: boolean; // Prevents double-triggering dodge bonus during the same dash
  dashGhosts: Array<{
    x: number;
    y: number;
    nx: number;
    ny: number;
    facing: number;
    alpha: number;
  }>;

  // Animation
  runCycle: number;
  squashX: number;
  squashY: number;
  scarfTrail: Vec2[];
  eaten: boolean;

  // Star Orbit Style Rank (星轨连段: Hidden 0..44 | A 45..84 | S 85..100)
  styleEnergy?: number;
  styleRank?: StyleRank;
  styleHoldTimer?: number;
  styleTagText?: string;
  styleTagTimer?: number;
  stylePopTimer?: number;
  styleBurstCooldown?: number;
  styleBurstVisualTimer?: number;
  styleBurstX?: number;
  styleBurstY?: number;
  styleInCruise?: boolean;
  stylePlanetLandTimer?: number;
  styleSamePlanetKills?: number;
  styleLastKillPlanetId?: number | null;
  styleGrazeCd?: number;
  styleParryCd?: number;
  styleBlockCd?: number;
  styleSkillCd?: number;

  // 2P LAN Co-op downed & revive state
  downed?: boolean;
  reviveProgress?: number; // 0..1
}

export type StyleRank = 'NONE' | 'A' | 'S';

export interface TutorialBeacon {
  id: number;
  planetId: number;
  angle: number;
  altitude: number;
  title: string;
  desktopText: string;
  touchText: string;
  color: string;
}

export interface LevelState {
  sectorIndex: number;
  stageIndex: number; // 0..4 within current sector (4 = Boss)
  biomeId: BiomeId;
  nodeKind: MapNodeKind;
  layoutName: string;
  difficulty?: GameDifficulty;
  mapComplexity?: MapComplexity;
  isTutorial?: boolean;
  tutorialBeacons?: TutorialBeacon[];
  planets: Planet[];
  spikes: SpikeHazard[];
  portals: WormholePortal[];
  barrels: ExplosiveBarrel[];
  springs: SpringPad[];
  checkpoints?: CheckpointNode[];
  pois: StagePoi[];
  clusterEvents?: ClusterEventState[];
  weather?: CosmicWeatherState | null;
  nearbyPoi: StagePoi | null;
  nearbyPortal: WormholePortal | null;
  nearbyMonsterFeed: boolean;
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
  diamondsCollected: number;
  killsInStage: number;
  stageCompleteTimer: number;
  stageBannerTimer: number;
  stageTitle: string;
  eventBannerText?: string | null;
  eventBannerSub?: string | null;
  eventBannerColor?: string;
  eventBannerTimer?: number;
  lockTarget: LockTarget | null;
  shakeTime: number;
  shakeIntensity: number;
  hitstopTimer: number;
  mpFlashTimer: number;

  // 2P LAN Co-op runtime view & overlay state
  coopPartner?: CoopPartnerView | null;
  coopWaitingBanner?: string | null;
  coopPingMs?: number;
}

export interface RunState {
  characterId: CharacterId;
  sectorIndex: number; // 0..3
  stageIndex: number; // 0..4 (5 linear stages per sector; 4 = Boss)
  stagesPerSector: number; // 5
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
  relicCounts: Record<string, number>;
  relicOrder?: RelicId[]; // acquisition history for shop talent reroll
  mods: PlayerModifiers;
  shopRerollCost: number;
  shopTalentRerollCost?: number; // escalating gold cost to reroll a talent in shop
  forgeGachaCount?: number; // escalating cost counter for Cosmic Forge weapon gacha
  activeMutators?: MutatorId[]; // enabled rerollable mutators for this run
  chromaticSkin?: boolean; // unlocked Hell-clear chromatic hero palette
  bossDamagedThisStage?: boolean; // tracks boss no-hit achievement
  usedNonMeleeThisRun?: boolean; // tracks pure-melee achievement
  fusedWeaponThisRun?: boolean; // tracks fusion achievement
  maxStyleRank?: StyleRank; // highest Star Orbit Style Rank reached in this run
  styleSTimeSec?: number; // cumulative seconds maintained at S rank in this run
  difficulty?: GameDifficulty;
  mapComplexity?: MapComplexity;
  isTutorial?: boolean;
  saveSlotIndex?: number; // 0..2
  runElapsedSec?: number;
}

export interface SaveSlotData {
  slotIndex: number; // 0..2
  savedAt: number; // epoch ms
  runSeed: number;
  run: RunState;
}

export interface ClearRecordWeapon {
  weaponId: WeaponId;
  rarity: WeaponRarity;
  mods: StarCoreModId[];
}

export interface ClearRecord {
  id: string;
  clearedAt: number; // epoch ms
  characterId: CharacterId;
  ending: 'main' | 'abyss';
  stagesCleared: number;
  totalKills: number;
  diamonds: number;
  durationSec: number;
  weapons: ClearRecordWeapon[];
  talents: string[]; // relic IDs
  difficulty?: GameDifficulty;
  mapComplexity?: MapComplexity;
  maxStyleRank?: StyleRank;
  styleSTimeSec?: number;
}

export interface ClearHistoryStats {
  totalClears: number;
  abyssClears: number;
  fastestSec: number | null;
  totalKills: number;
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
