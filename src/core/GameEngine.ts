import {
  FIXED_DT,
  FRIENDLY_FIRE_BULLETS_DEFAULT,
  HALF_TILE_SIZE,
  MAX_FRAME_DT,
  PLAYER_INITIAL_LIVES,
  PLAYER_INITIAL_SHIELD,
  PLAYER_RESPAWN_DELAY,
  SCORE_PER_ENEMY,
} from './config/constants.ts';
import {
  LEVELS,
  getLevelSummaries,
  type LevelDefinition,
} from './config/levels.ts';
import { BaseEagle } from './entities/BaseEagle.ts';
import type { Projectile } from './entities/Projectile.ts';
import { Tank } from './entities/Tank.ts';
import { EventQueue } from './events.ts';
import { TileMap } from './map/TileMap.ts';
import { BasicEnemyAI } from './systems/BasicEnemyAI.ts';
import { CombatSystem } from './systems/CombatSystem.ts';
import { moveTank } from './systems/MovementSystem.ts';
import type {
  GameEvent,
  GameInputs,
  GameMode,
  GameOverReason,
  GameSnapshot,
  GameStatus,
  LevelSummary,
  PlayerId,
  PlayerInput,
} from './types.ts';

export interface GameEngineOptions {
  mode?: GameMode;
  levelIndex?: number;
  levels?: readonly LevelDefinition[];
  friendlyFireBullets?: boolean;
  seed?: number;
  autoStart?: boolean;
}

const EMPTY_INPUT: PlayerInput = {
  direction: null,
  firePrimary: false,
  fireSecondary: false,
};

export class GameEngine {
  private readonly levels: readonly LevelDefinition[];
  private readonly friendlyFireBullets: boolean;
  private readonly baseSeed: number;
  private readonly events = new EventQueue();
  private readonly combat = new CombatSystem();

  private mode: GameMode;
  private status: GameStatus;
  private levelIndex: number;
  private tick = 0;
  private elapsedSeconds = 0;
  private accumulator = 0;
  private gameOverReason: GameOverReason | null = null;
  private score: Record<PlayerId, number> = { 1: 0, 2: 0 };

  private map!: TileMap;
  private base!: BaseEagle;
  private players: Tank[] = [];
  private enemies: Tank[] = [];
  private projectiles: Projectile[] = [];
  private enemyAI!: BasicEnemyAI;

  constructor(options: GameEngineOptions = {}) {
    this.levels = options.levels && options.levels.length > 0 ? options.levels : LEVELS;
    this.friendlyFireBullets =
      options.friendlyFireBullets ?? FRIENDLY_FIRE_BULLETS_DEFAULT;
    this.baseSeed = options.seed ?? 2004;
    this.mode = options.mode ?? '1P';
    this.levelIndex = this.clampLevelIndex(options.levelIndex ?? 0);
    this.status = options.autoStart ? 'PLAYING' : 'MENU';

    this.loadLevel(this.levelIndex, true);
  }

  getLevels(): LevelSummary[] {
    if (this.levels === LEVELS) {
      return getLevelSummaries();
    }
    return this.levels.map((level, index) => ({
      id: level.id,
      index,
      name: level.name,
      description: level.description,
      cols: level.cols,
      rows: level.rows,
      totalEnemies: level.enemyWave.length,
    }));
  }

  getStatus(): GameStatus {
    return this.status;
  }

  getMode(): GameMode {
    return this.mode;
  }

  startGame(mode: GameMode, levelIndex = 0): void {
    this.mode = mode;
    this.levelIndex = this.clampLevelIndex(levelIndex);
    this.score = { 1: 0, 2: 0 };
    this.status = 'PLAYING';
    this.loadLevel(this.levelIndex, true);
  }

  restartLevel(): void {
    this.status = 'PLAYING';
    this.loadLevel(this.levelIndex, true);
  }

  nextLevel(): boolean {
    if (this.levelIndex + 1 >= this.levels.length) {
      return false;
    }
    this.levelIndex += 1;
    this.status = 'PLAYING';
    this.loadLevel(this.levelIndex, false);
    return true;
  }

  returnToMenu(): void {
    this.status = 'MENU';
    this.accumulator = 0;
  }

  pause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    }
  }

  resume(): void {
    if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
  }

  togglePause(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    } else if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
    }
  }

  /**
   * Advances simulation using a fixed 60Hz timestep accumulator.
   */
  step(dt: number, inputs: GameInputs = {}): void {
    if (this.status !== 'PLAYING') {
      return;
    }
    const clampedDt = Math.max(0, Math.min(MAX_FRAME_DT, dt));
    this.accumulator += clampedDt;

    while (this.accumulator >= FIXED_DT && this.status === 'PLAYING') {
      this.stepFixed(inputs);
      this.accumulator -= FIXED_DT;
    }
  }

  /**
   * Runs exactly one fixed 60Hz simulation tick.
   */
  stepFixed(inputs: GameInputs = {}): void {
    if (this.status !== 'PLAYING') {
      return;
    }

    const dt = FIXED_DT;
    this.tick += 1;
    this.elapsedSeconds += dt;

    // 1. Update timers & handle player respawns
    for (const player of this.players) {
      player.tickTimers(dt);
      if (!player.alive && player.lives > 0) {
        player.respawnTimer -= dt;
        if (player.respawnTimer <= 0) {
          player.respawnAtOrigin();
          const c = player.getCenter();
          this.events.emit({
            type: 'TANK_SPAWNED',
            tankId: player.id,
            team: 'PLAYER',
            x: c.x,
            y: c.y,
          });
        }
      }
    }

    for (const enemy of this.enemies) {
      if (enemy.alive) {
        enemy.tickTimers(dt);
      }
    }

    const allTanks: Tank[] = [...this.players, ...this.enemies];

    // 2. Player movement & primary firing (1P / 2P simultaneous)
    for (const player of this.players) {
      if (!player.alive || player.playerId === null) {
        continue;
      }
      const input = inputs[player.playerId] ?? EMPTY_INPUT;
      moveTank(player, input.direction, dt, this.map, allTanks);
      if (input.firePrimary) {
        this.combat.tryFirePrimary(player, this.projectiles, this.events);
      }
    }

    // 3. Enemy AI spawning, movement & shooting
    this.enemyAI.step(
      dt,
      this.enemies,
      allTanks,
      this.map,
      this.base,
      this.projectiles,
      this.combat,
      this.events,
    );

    // Refresh allTanks in case enemyAI spawned a new enemy
    const updatedTanks: Tank[] = [...this.players, ...this.enemies];

    // 4. Projectiles & combat resolution
    const combatRes = this.combat.stepProjectiles(
      dt,
      this.projectiles,
      this.map,
      this.base,
      updatedTanks,
      this.events,
      { friendlyFireBullets: this.friendlyFireBullets },
    );

    for (const { tank, killerPlayerId } of combatRes.destroyedTanks) {
      if (tank.team === 'ENEMY') {
        if (killerPlayerId !== null) {
          this.score[killerPlayerId] =
            (this.score[killerPlayerId] ?? 0) + SCORE_PER_ENEMY;
        }
      } else if (tank.team === 'PLAYER') {
        tank.lives = Math.max(0, tank.lives - 1);
        if (tank.lives > 0) {
          tank.respawnTimer = PLAYER_RESPAWN_DELAY;
        }
      }
    }

    // Remove dead enemies from active list
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (!this.enemies[i].alive) {
        this.enemies.splice(i, 1);
      }
    }

    // 5. Win / Lose checks (GDD Section 2)
    if (combatRes.baseDestroyed || !this.base.alive) {
      this.triggerGameOver('BASE_DESTROYED');
      return;
    }

    const anyPlayerRemaining = this.players.some((p) => p.alive || p.lives > 0);
    if (!anyPlayerRemaining) {
      this.triggerGameOver('PLAYERS_ELIMINATED');
      return;
    }

    if (
      this.enemyAI.getRemainingSpawns() === 0 &&
      this.enemies.length === 0
    ) {
      this.status = 'STAGE_CLEAR';
      this.events.emit({
        type: 'STAGE_CLEAR',
        levelIndex: this.levelIndex,
      });
    }
  }

  consumeEvents(): GameEvent[] {
    return this.events.consume();
  }

  getSnapshot(): GameSnapshot {
    const level = this.levels[this.levelIndex];
    return {
      tick: this.tick,
      elapsedSeconds: this.elapsedSeconds,
      mode: this.mode,
      status: this.status,
      levelIndex: this.levelIndex,
      levelId: level.id,
      levelName: level.name,
      map: this.map.toSnapshot(),
      base: this.base.toState(),
      players: this.players.map((p) => p.toState()),
      enemies: this.enemies.map((e) => e.toState()),
      projectiles: this.projectiles.map((p) => p.toState()),
      remainingEnemySpawns: this.enemyAI.getRemainingSpawns(),
      enemiesAlive: this.enemies.length,
      totalEnemies: level.enemyWave.length,
      score: { 1: this.score[1], 2: this.score[2] },
      gameOverReason: this.gameOverReason,
    };
  }

  // Internal accessors for deterministic unit tests
  getTileMap(): TileMap {
    return this.map;
  }

  getPlayers(): readonly Tank[] {
    return this.players;
  }

  getEnemies(): readonly Tank[] {
    return this.enemies;
  }

  getBase(): BaseEagle {
    return this.base;
  }

  getProjectiles(): readonly Projectile[] {
    return this.projectiles;
  }

  private triggerGameOver(reason: GameOverReason): void {
    this.status = 'GAME_OVER';
    this.gameOverReason = reason;
    this.events.emit({
      type: 'GAME_OVER',
      reason,
    });
  }

  private clampLevelIndex(index: number): number {
    return Math.max(0, Math.min(this.levels.length - 1, Math.floor(index)));
  }

  private loadLevel(index: number, resetPlayers: boolean): void {
    const level = this.levels[index];
    this.map = TileMap.fromLevel(level);
    this.base = new BaseEagle(level.baseGrid.col, level.baseGrid.row);
    this.enemies = [];
    this.projectiles = [];
    this.enemyAI = new BasicEnemyAI(level, this.baseSeed + index * 31);
    this.tick = 0;
    this.elapsedSeconds = 0;
    this.accumulator = 0;
    this.gameOverReason = null;
    this.events.clear();

    const prevPlayersById = new Map<PlayerId, Tank>();
    if (!resetPlayers) {
      for (const p of this.players) {
        if (p.playerId !== null) {
          prevPlayersById.set(p.playerId, p);
        }
      }
    }

    const playerIds: PlayerId[] = this.mode === '2P' ? [1, 2] : [1];
    this.players = playerIds.map((pid) => {
      const sp = level.playerSpawns[pid];
      const prev = prevPlayersById.get(pid);
      const tank = new Tank({
        id: `player_${pid}`,
        team: 'PLAYER',
        playerId: pid,
        x: sp.col * HALF_TILE_SIZE,
        y: sp.row * HALF_TILE_SIZE,
        direction: 'UP',
        lives: prev ? Math.max(1, prev.lives) : PLAYER_INITIAL_LIVES,
        shield: prev ? prev.shield : PLAYER_INITIAL_SHIELD,
        primaryLevel: prev ? prev.primaryLevel : 0,
        speedLevel: prev ? prev.speedLevel : 0,
        secondary: prev?.secondary ?? null,
        equipment: prev?.equipment ?? null,
      });

      const c = tank.getCenter();
      this.events.emit({
        type: 'TANK_SPAWNED',
        tankId: tank.id,
        team: 'PLAYER',
        x: c.x,
        y: c.y,
      });
      return tank;
    });
  }
}
