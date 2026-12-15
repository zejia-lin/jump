import {
  BASE_START_LIVES,
  CELL_SIZE,
  ENEMY_SPAWN_INTERVAL,
  FIXED_DT,
  MG_MAX_AMMO,
  PLAYER_BASE_SPEED,
  PLAYER_HULL_TURN_RATE,
  PLAYER_MAX_SHIELD,
  PLAYER_SPAWN_INVULN,
  PLAYER_START_LIVES,
  PLAYER_TURRET_TURN_RATE,
  PRIMARY_COOLDOWNS,
  TANK_RADIUS,
} from './constants.ts';
import { LEVELS_3D } from './levels.ts';
import {
  type BaseEagleState3D,
  type FireZoneState3D,
  type MineState3D,
  type PickupState3D,
  type ProjectileState3D,
  type TankState3D,
  baseToSnapshot,
  fireZoneToSnapshot,
  mineToSnapshot,
  pickupToSnapshot,
  projectileToSnapshot,
  tankToSnapshot,
} from './state.ts';
import {
  createEnemyTankState3D,
  findEnemySpawnPoint3D,
  stepEnemyAI3D,
} from './systems/BasicAI3D.ts';
import {
  type CombatContext3D,
  getTankMuzzlePosition,
  intersectSegmentWithTank3D,
  stepFireAndBurning3D,
  stepMines3D,
  stepProjectiles3D,
  tryFirePrimary3D,
  tryFireSecondary3D,
} from './systems/Combat3D.ts';
import {
  resolveTankPairCollisions3D,
  stepLaunchArcs,
  stepPlayerMovement3D,
} from './systems/Movement3D.ts';
import {
  type PickupContext3D,
  createPickupFromInitial,
  secondaryMaxAmmoFor,
  spawnRandomPickup3D,
  stepPickups3D,
} from './systems/PickupSystem3D.ts';
import type {
  EnemyWaveEntry3D,
  EquipmentType3D,
  Event3D,
  GameStatus3D,
  LevelDefinition3D,
  PickupKind3D,
  PlayerIntent3D,
  SecondaryWeaponType3D,
  Snapshot3D,
} from './types.ts';
import { FlowField3D } from './world/FlowField3D.ts';
import { VoxelMap3D } from './world/VoxelMap3D.ts';

export class GameSim3D {
  private readonly levels: readonly LevelDefinition3D[];
  private levelIndex = 0;
  private status: GameStatus3D = 'MENU';
  private tick = 0;
  private timeSec = 0;
  private score = 0;
  private gameOverReason: 'BASE_DESTROYED' | 'PLAYER_ELIMINATED' | null = null;

  private map!: VoxelMap3D;
  private flowField!: FlowField3D;
  private player!: TankState3D;
  private base!: BaseEagleState3D;
  private enemies: TankState3D[] = [];
  private projectiles: ProjectileState3D[] = [];
  private mines: MineState3D[] = [];
  private pickups: PickupState3D[] = [];
  private fireZones: FireZoneState3D[] = [];
  private spiderWebTimer = 0;
  private baseFortifiedTimer = 0;
  private waveQueue: EnemyWaveEntry3D[] = [];
  private totalEnemies = 0;
  private spawnTimer = 0;
  private events: Event3D[] = [];

  private idCounter = 1;
  private rngState = 0x12345678;

  constructor(levels: readonly LevelDefinition3D[] = LEVELS_3D) {
    this.levels = levels.length > 0 ? levels : LEVELS_3D;
    this.loadLevelState(0);
    this.status = 'MENU';
    this.events = [];
  }

  private nextRandom(): number {
    // Mulberry32 deterministic PRNG
    this.rngState = (this.rngState + 0x6d2b79f5) | 0;
    let t = Math.imul(this.rngState ^ (this.rngState >>> 15), 1 | this.rngState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private nextId(prefix: string): string {
    const id = `${prefix}-${this.idCounter}`;
    this.idCounter += 1;
    return id;
  }

  private createPlayerState(level: LevelDefinition3D, lives: number): TankState3D {
    const px = (level.playerSpawn.col + 1) * CELL_SIZE;
    const pz = (level.playerSpawn.row + 1) * CELL_SIZE;
    return {
      id: 'player',
      team: 'PLAYER',
      enemyType: null,
      colorVariant: 0,
      isElite: false,
      x: px,
      y: 0,
      z: pz,
      vx: 0,
      vz: 0,
      hullYaw: 0,
      turretYaw: 0,
      barrelPitch: 0,
      radius: TANK_RADIUS,
      alive: true,
      lives,
      shield: 2,
      maxShield: PLAYER_MAX_SHIELD,
      hullHp: 1,
      invulnerableTimer: PLAYER_SPAWN_INVULN,
      slowedTimer: 0,
      webbedTimer: 0,
      recoil: 0,
      primaryLevel: 0,
      speedLevel: 0,
      launching: false,
      launchTimer: 0,
      launchDuration: 0,
      launchFromX: px,
      launchFromZ: pz,
      launchToX: px,
      launchToZ: pz,
      primaryCooldown: 0,
      primaryCooldownMax: PRIMARY_COOLDOWNS[0],
      secondaryType: 'MACHINE_GUN',
      secondaryAmmo: MG_MAX_AMMO,
      secondaryMaxAmmo: MG_MAX_AMMO,
      secondaryCooldown: 0,
      secondaryCooldownMax: 0.085,
      equipment: null,
      inForest: this.map.isPointInForest(px, pz),
      onSnow: this.map.isPointOnSnow(px, pz),
      moving: false,
      baseSpeed: PLAYER_BASE_SPEED,
      hullTurnRate: PLAYER_HULL_TURN_RATE,
      turretTurnRate: PLAYER_TURRET_TURN_RATE,
      respawnTimer: 0,
      fireDotTimer: 0,
      aiMoveYaw: 0,
      aiDecisionTimer: 0,
      aiFireCooldown: 0,
      aiStuckTimer: 0,
      aiNearBaseWarnTimer: 0,
    };
  }

  private loadLevelState(index: number): void {
    const clamped = Math.max(0, Math.min(this.levels.length - 1, index));
    this.levelIndex = clamped;
    const level = this.levels[clamped];

    this.tick = 0;
    this.timeSec = 0;
    this.score = 0;
    this.gameOverReason = null;
    this.idCounter = 1;
    this.rngState = (0x9e3779b9 ^ Math.imul(clamped + 1, 0x85ebca6b)) >>> 0;

    this.map = new VoxelMap3D(level);
    this.flowField = new FlowField3D(this.map, level.baseGrid.col, level.baseGrid.row);
    this.player = this.createPlayerState(level, PLAYER_START_LIVES);
    this.base = {
      col: level.baseGrid.col,
      row: level.baseGrid.row,
      x: (level.baseGrid.col + 1) * CELL_SIZE,
      z: (level.baseGrid.row + 1) * CELL_SIZE,
      alive: true,
      lives: BASE_START_LIVES,
      maxLives: BASE_START_LIVES,
      invulnerableTimer: 0,
    };

    this.enemies = [];
    this.projectiles = [];
    this.mines = [];
    this.pickups = [];
    this.fireZones = [];
    this.spiderWebTimer = 0;
    this.baseFortifiedTimer = 0;
    this.waveQueue = level.enemyWave.slice();
    this.totalEnemies = level.enemyWave.length;
    this.spawnTimer = 0.2;
    this.events = [];

    if (level.initialPickups && level.initialPickups.length > 0) {
      for (let i = 0; i < level.initialPickups.length; i++) {
        this.pickups.push(
          createPickupFromInitial(level.initialPickups[i], this.map, (p) => this.nextId(p)),
        );
      }
    }
  }

  getLevels(): readonly LevelDefinition3D[] {
    return this.levels;
  }

  getStatus(): GameStatus3D {
    return this.status;
  }

  startLevel(levelIndex: number): void {
    this.loadLevelState(levelIndex);
    this.status = 'PLAYING';
    this.events.push({
      type: 'TANK_SPAWNED',
      tankId: this.player.id,
      team: 'PLAYER',
      x: this.player.x,
      z: this.player.z,
    });
  }

  restartLevel(): void {
    this.startLevel(this.levelIndex);
  }

  nextLevel(): boolean {
    if (this.levelIndex + 1 < this.levels.length) {
      this.startLevel(this.levelIndex + 1);
      return true;
    }
    return false;
  }

  returnToMenu(): void {
    this.status = 'MENU';
  }

  togglePause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
  }

  setTestSecondaryWeapon(kind: SecondaryWeaponType3D): void {
    const maxAmmo = secondaryMaxAmmoFor(kind);
    this.player.secondaryType = kind;
    this.player.secondaryAmmo = maxAmmo;
    this.player.secondaryMaxAmmo = maxAmmo;
    this.player.secondaryCooldown = 0;
  }

  setTestEquipment(eq: EquipmentType3D | null): void {
    this.player.equipment = eq;
  }

  private createPickupContext(): PickupContext3D {
    return {
      map: this.map,
      player: this.player,
      enemies: this.enemies,
      mines: this.mines,
      pickups: this.pickups,
      fireZones: this.fireZones,
      base: this.base,
      events: this.events,
      rng: () => this.nextRandom(),
      nextId: (prefix: string) => this.nextId(prefix),
      addScore: (pts: number) => {
        this.score += pts;
      },
      getSpiderWebTimer: () => this.spiderWebTimer,
      setSpiderWebTimer: (sec: number) => {
        this.spiderWebTimer = sec;
      },
      getBaseFortifiedTimer: () => this.baseFortifiedTimer,
      setBaseFortifiedTimer: (sec: number) => {
        this.baseFortifiedTimer = sec;
      },
    };
  }

  private createCombatContext(): CombatContext3D {
    return {
      map: this.map,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      mines: this.mines,
      pickups: this.pickups,
      fireZones: this.fireZones,
      base: this.base,
      events: this.events,
      rng: () => this.nextRandom(),
      nextId: (prefix: string) => this.nextId(prefix),
      addScore: (pts: number) => {
        this.score += pts;
      },
      onBaseDestroyed: () => {
        if (this.status === 'PLAYING') {
          this.status = 'GAME_OVER';
          this.gameOverReason = 'BASE_DESTROYED';
          this.events.push({
            type: 'GAME_OVER',
            reason: 'BASE_DESTROYED',
          });
        }
      },
      onSpawnRandomPickup: (kind: PickupKind3D, ttl: number | null) => {
        spawnRandomPickup3D(kind, ttl, this.createPickupContext());
      },
    };
  }

  private tickTankTimers(tank: TankState3D, dt: number): void {
    tank.invulnerableTimer = Math.max(0, tank.invulnerableTimer - dt);
    tank.slowedTimer = Math.max(0, tank.slowedTimer - dt);
    tank.webbedTimer = Math.max(0, tank.webbedTimer - dt);
    tank.primaryCooldown = Math.max(0, tank.primaryCooldown - dt);
    tank.secondaryCooldown = Math.max(0, tank.secondaryCooldown - dt);
    tank.recoil = Math.max(0, tank.recoil - dt * 5.0);
  }

  stepFixed(intent: PlayerIntent3D): void {
    if (this.status !== 'PLAYING') {
      return;
    }

    const dt = FIXED_DT;
    const level = this.levels[this.levelIndex];
    const ctx = this.createCombatContext();

    this.tick += 1;
    this.timeSec += dt;

    // Update global powerup timers (SPIDER_WEB, SHOVEL fortification)
    this.spiderWebTimer = Math.max(0, this.spiderWebTimer - dt);
    if (this.baseFortifiedTimer > 0) {
      this.baseFortifiedTimer -= dt;
      if (this.baseFortifiedTimer <= 0) {
        this.baseFortifiedTimer = 0;
        this.map.fortifyBaseRing(this.base.col, this.base.row, false);
      }
    }

    // Update base & tank timers
    this.base.invulnerableTimer = Math.max(0, this.base.invulnerableTimer - dt);
    this.tickTankTimers(this.player, dt);
    for (let i = 0; i < this.enemies.length; i++) {
      this.tickTankTimers(this.enemies[i], dt);
    }

    // Handle player respawn (full respawn penalty: primaryLevel-1, speedLevel-1, secondaryAmmo halved)
    if (!this.player.alive && this.player.lives > 0) {
      this.player.respawnTimer -= dt;
      if (this.player.respawnTimer <= 0) {
        const prevSecType = this.player.secondaryType;
        const prevSecAmmo = this.player.secondaryAmmo;
        const prevSecMax = this.player.secondaryMaxAmmo;
        const prevPrimaryLevel = this.player.primaryLevel;
        const prevSpeedLevel = this.player.speedLevel;
        this.player = this.createPlayerState(level, this.player.lives);
        this.player.secondaryType = prevSecType;
        this.player.secondaryAmmo = Math.floor(prevSecAmmo / 2);
        this.player.secondaryMaxAmmo = prevSecMax;
        this.player.primaryLevel = Math.max(0, prevPrimaryLevel - 1);
        this.player.speedLevel = Math.max(0, prevSpeedLevel - 1);
        this.player.equipment = null;
        ctx.player = this.player;
        this.events.push({
          type: 'TANK_SPAWNED',
          tankId: this.player.id,
          team: 'PLAYER',
          x: this.player.x,
          z: this.player.z,
        });
      }
    }

    // Advance active 3D parabolic mine-launch arcs before ground movement
    stepLaunchArcs([this.player, ...this.enemies], dt, this.map);

    // Player movement & continuous weapons
    stepPlayerMovement3D(this.player, intent, dt, this.map);
    if (intent.firePrimary) {
      tryFirePrimary3D(this.player, ctx);
    }
    if (intent.fireSecondary) {
      tryFireSecondary3D(this.player, ctx);
    }

    // Spawn enemies from wave queue (inherits spiderWebTimer if SPIDER_WEB is active!)
    if (this.waveQueue.length > 0 && this.enemies.length < level.maxActiveEnemies) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const nextEntry = this.waveQueue[0];
        const allTanks: TankState3D[] = [this.player, ...this.enemies];
        const pt = findEnemySpawnPoint3D(nextEntry, level, this.map, allTanks, () =>
          this.nextRandom(),
        );
        if (pt) {
          this.waveQueue.shift();
          const enemy = createEnemyTankState3D(
            this.nextId('enemy'),
            nextEntry,
            pt.x,
            pt.z,
            this.map,
            this.spiderWebTimer,
          );
          this.enemies.push(enemy);
          this.spawnTimer = ENEMY_SPAWN_INTERVAL;
          this.events.push({
            type: 'TANK_SPAWNED',
            tankId: enemy.id,
            team: 'ENEMY',
            x: enemy.x,
            z: enemy.z,
          });
        } else {
          this.spawnTimer = 0.5;
        }
      }
    }

    // Step enemy AI with FlowField3D navigation
    const rng = () => this.nextRandom();
    for (let i = 0; i < this.enemies.length; i++) {
      stepEnemyAI3D(this.enemies[i], dt, ctx, rng, this.flowField);
    }

    // Tank-vs-tank circular separation (skips airborne launching tanks)
    resolveTankPairCollisions3D([this.player, ...this.enemies], this.map);

    // Concealed 3D mines: arming, proximity detection, trigger, chain blast & 35% launch
    stepMines3D(dt, ctx);

    // Pickups: player powerups/weapons & symmetric equipment collection + TTL expiry
    stepPickups3D(dt, this.createPickupContext());

    // Projectiles, 3D raycasts, voxel damage, frontal armor, HE/AP/Flame/MG
    stepProjectiles3D(dt, ctx);

    // Fire zones & burning forests
    stepFireAndBurning3D(dt, ctx);

    // Prune destroyed enemies
    let write = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive) {
        this.enemies[write++] = this.enemies[i];
      }
    }
    this.enemies.length = write;

    // Check game over / stage clear
    if (this.status === 'PLAYING') {
      if (!this.base.alive) {
        this.status = 'GAME_OVER';
        this.gameOverReason = 'BASE_DESTROYED';
        this.events.push({ type: 'GAME_OVER', reason: 'BASE_DESTROYED' });
      } else if (!this.player.alive && this.player.lives <= 0) {
        this.status = 'GAME_OVER';
        this.gameOverReason = 'PLAYER_ELIMINATED';
        this.events.push({ type: 'GAME_OVER', reason: 'PLAYER_ELIMINATED' });
      } else if (this.totalEnemies > 0 && this.waveQueue.length === 0 && this.enemies.length === 0) {
        this.status = 'STAGE_CLEAR';
        this.events.push({ type: 'STAGE_CLEAR', levelId: level.id });
      }
    }
  }

  getSnapshot(): Snapshot3D {
    const level = this.levels[this.levelIndex];
    return {
      tick: this.tick,
      timeSec: this.timeSec,
      status: this.status,
      levelIndex: this.levelIndex,
      levelId: level.id,
      levelName: level.name,
      groundStyle: level.groundStyle,
      cols: this.map.cols,
      rows: this.map.rows,
      worldWidth: this.map.worldWidth,
      worldDepth: this.map.worldDepth,
      mapRevision: this.map.mapRevision,
      dirtyCells: this.map.consumeDirtyCells(),
      cells: this.map.toAllCellSnapshots(),
      player: tankToSnapshot(this.player),
      enemies: this.enemies.map(tankToSnapshot),
      projectiles: this.projectiles.map(projectileToSnapshot),
      mines: this.mines.map(mineToSnapshot),
      pickups: this.pickups.map(pickupToSnapshot),
      base: baseToSnapshot(this.base),
      fireZones: this.fireZones.map(fireZoneToSnapshot),
      spiderWebTimer: this.spiderWebTimer,
      baseFortifiedTimer: this.baseFortifiedTimer,
      remainingEnemySpawns: this.waveQueue.length,
      enemiesAlive: this.enemies.length,
      totalEnemies: this.totalEnemies,
      score: this.score,
      gameOverReason: this.gameOverReason,
    };
  }

  consumeEvents(): Event3D[] {
    if (this.events.length === 0) {
      return [];
    }
    const out = this.events;
    this.events = [];
    return out;
  }

  raycastCamera(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): number {
    return this.map.raycastCamera(ox, oy, oz, dx, dy, dz, maxDist);
  }

  computeActualBarrelAimPoint(maxDist = 90): { x: number; y: number; z: number } {
    const muzzle = getTankMuzzlePosition(this.player);
    const ex = muzzle.x + muzzle.dirX * maxDist;
    const ey = muzzle.y + muzzle.dirY * maxDist;
    const ez = muzzle.z + muzzle.dirZ * maxDist;

    let bestDist = maxDist;
    let bestPoint = { x: ex, y: Math.max(0, ey), z: ez };

    const voxelHit = this.map.raycastSegment(muzzle.x, muzzle.y, muzzle.z, ex, ey, ez);
    if (voxelHit && voxelHit.dist < bestDist) {
      bestDist = voxelHit.dist;
      bestPoint = { x: voxelHit.x, y: voxelHit.y, z: voxelHit.z };
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (!enemy.alive) continue;
      const hit = intersectSegmentWithTank3D(
        muzzle.x,
        muzzle.y,
        muzzle.z,
        ex,
        ey,
        ez,
        enemy,
        0.05,
      );
      if (hit && hit.dist < bestDist) {
        bestDist = hit.dist;
        bestPoint = { x: hit.x, y: hit.y, z: hit.z };
      }
    }

    return bestPoint;
  }
}
