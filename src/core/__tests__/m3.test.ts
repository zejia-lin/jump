import assert from 'node:assert/strict';
import test from 'node:test';

import {
  BASE_INITIAL_LIVES,
  CAMO_DETECT_RADIUS_PX,
  FIXED_DT,
  HALF_TILE_SIZE,
  HELMET_INVULN_DURATION,
  MINE_SWEEPER_DURATION,
  MINE_TELEPORT_CHANCE,
  PLAYER_INITIAL_SHIELD,
  PLAYER_MAX_SHIELD,
  SHOVEL_FORTIFY_DURATION,
  SPIDER_WEB_DURATION,
} from '../config/constants.ts';
import type { LevelDefinition } from '../config/levels.ts';
import { SECONDARY_WEAPON_CONFIGS } from '../config/weapons.ts';
import { BaseEagle } from '../entities/BaseEagle.ts';
import { Mine } from '../entities/Mine.ts';
import { POWERUP_RARITY_TABLE, rollPowerupKind } from '../entities/Pickup.ts';
import { Projectile } from '../entities/Projectile.ts';
import { Tank } from '../entities/Tank.ts';
import { EventQueue } from '../events.ts';
import { GameEngine } from '../GameEngine.ts';
import { TileMap } from '../map/TileMap.ts';
import { isPlayerDetectableByEnemy } from '../systems/BasicEnemyAI.ts';
import { CombatSystem } from '../systems/CombatSystem.ts';

function makeM3Level(
  gridRows: readonly string[],
  overrides: Partial<LevelDefinition> = {},
): LevelDefinition {
  const rows = gridRows.length;
  const cols = gridRows[0].length;
  return {
    id: 'm3-arena',
    name: 'M3 Arena',
    description: 'M3 deterministic test arena',
    cols,
    rows,
    grid: gridRows,
    baseGrid: { col: 6, row: rows - 2 },
    playerSpawns: {
      1: { col: 2, row: rows - 2 },
      2: { col: 10, row: rows - 2 },
    },
    enemySpawns: [{ col: cols - 2, row: 0 }],
    maxActiveEnemies: 4,
    enemyWave: [{ enemyType: 'STANDARD', shield: 0 }],
    ...overrides,
  };
}

test('M3.1: 5-armor cap, 0.5 MG precision, AP_SHELL 1-hit kill through 5 armor + equipment + FRONTAL_ARMOR (blocked only by HELMET/invuln), and HE_SHELL 3 dmg with NO steel break', () => {
  assert.equal(PLAYER_MAX_SHIELD, 5);
  assert.equal(PLAYER_INITIAL_SHIELD, 3);
  assert.equal(SECONDARY_WEAPON_CONFIGS.MACHINE_GUN.damage, 0.5);
  assert.equal(SECONDARY_WEAPON_CONFIGS.AP_SHELL.instantKill, true);
  assert.equal(SECONDARY_WEAPON_CONFIGS.HE_SHELL.damage, 4);
  assert.equal(SECONDARY_WEAPON_CONFIGS.HE_SHELL.canBreakSteel, false);

  const combat = new CombatSystem();
  const events = new EventQueue();
  const map = TileMap.fromGrid(Array.from({ length: 12 }, () => '.'.repeat(12)));
  const base = new BaseEagle(0, 10);

  // 1. 0.5 MG damage steps cleanly from 5 -> 4.5 -> 4.0
  const tank5 = new Tank({
    id: 't5',
    team: 'ENEMY',
    enemyType: 'ARMOR_PIERCING',
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    shield: 5,
    maxShield: 5,
    invulnerableTimer: 0,
  });
  assert.equal(tank5.applyDamage(0.5).outcome, 'SHIELD_HIT');
  assert.equal(tank5.shield, 4.5);
  assert.equal(tank5.applyDamage(0.5).outcome, 'SHIELD_HIT');
  assert.equal(tank5.shield, 4);

  // 2. AP_SHELL is blocked ONLY by invulnerability (e.g. HELMET)
  const invulnTank = new Tank({
    id: 'helmet_tank',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    direction: 'UP',
    shield: 5,
    maxShield: 5,
    invulnerableTimer: HELMET_INVULN_DURATION,
    equipment: 'FRONTAL_ARMOR',
  });
  const apBlocked = [
    new Projectile({
      id: 'ap_vs_helmet',
      ownerId: 'e1',
      ownerTeam: 'ENEMY',
      ownerPlayerId: null,
      kind: 'AP_SHELL',
      x: invulnTank.x + 16,
      y: invulnTank.y - 8,
      direction: 'DOWN',
      speed: 440,
      damage: 2,
      powerLevel: 0,
    }),
  ];
  for (let i = 0; i < 10; i++) {
    combat.stepProjectiles(FIXED_DT, apBlocked, map, base, [invulnTank], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(invulnTank.alive, true, 'HELMET invulnerability blocks AP_SHELL');
  assert.equal(invulnTank.shield, 5);
  assert.equal(invulnTank.equipment, 'FRONTAL_ARMOR');

  // 3. Expire invulnerability -> AP_SHELL instant kills through FRONTAL_ARMOR + equipment + 5 armor!
  invulnTank.invulnerableTimer = 0;
  const apLethal = [
    new Projectile({
      id: 'ap_lethal',
      ownerId: 'e1',
      ownerTeam: 'ENEMY',
      ownerPlayerId: null,
      kind: 'AP_SHELL',
      x: invulnTank.x + 16,
      y: invulnTank.y - 8,
      direction: 'DOWN',
      speed: 440,
      damage: 2,
      powerLevel: 0,
    }),
  ];
  let droppedEqCount = 0;
  for (let i = 0; i < 10; i++) {
    const step = combat.stepProjectiles(FIXED_DT, apLethal, map, base, [invulnTank], events, {
      friendlyFireBullets: false,
    });
    droppedEqCount += step.equipmentDrops.length;
  }
  assert.equal(invulnTank.alive, false, 'AP_SHELL instant-kills through 5 armor + FRONTAL_ARMOR');
  assert.equal(invulnTank.shield, 0);
  assert.equal(invulnTank.equipment, null);
  assert.equal(droppedEqCount, 1);

  // 4. HE_SHELL deals 3 damage & CANNOT break STEEL
  const steelMap = TileMap.fromGrid([
    '..........',
    '....S.....',
    '....B.....',
    '..........',
    '..........',
  ]);
  const heShot = [
    new Projectile({
      id: 'he_steel',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'HE_SHELL',
      x: 4 * HALF_TILE_SIZE + 8,
      y: 3 * HALF_TILE_SIZE + 8,
      direction: 'UP',
      speed: 260,
      damage: 3,
      powerLevel: 0,
    }),
  ];
  for (let i = 0; i < 15; i++) {
    combat.stepProjectiles(FIXED_DT, heShot, steelMap, base, [], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(steelMap.getCell(4, 2)?.type, 'EMPTY', 'HE_SHELL breaks BRICK');
  assert.equal(steelMap.getCell(4, 1)?.type, 'STEEL', 'HE_SHELL MUST NOT break STEEL');
});

test('M3.2: Unified MINE (50 cap, 2 dmg, breaks NO walls, 35% teleport launches surviving tank to safe even-aligned tile)', () => {
  assert.equal(SECONDARY_WEAPON_CONFIGS.MINE.maxAmmo, 50);
  assert.equal(SECONDARY_WEAPON_CONFIGS.MINE.damage, 2);
  assert.equal(MINE_TELEPORT_CHANCE, 0.35);

  const grid = [
    '............',
    '............',
    '....BRSE....',
    '............',
    '....IIII....',
    '....IIII....',
    '............',
    '............',
  ];
  const map = TileMap.fromGrid(grid);
  const base = new BaseEagle(0, 6);
  const combat = new CombatSystem();
  const events = new EventQueue();

  const mine = new Mine({
    id: 'm_tp',
    ownerId: 'e1',
    ownerTeam: 'ENEMY',
    col: 5,
    row: 4,
    armTimer: 0,
  });

  // Surviving player on snow with active slide state & 3 armor bars
  const player = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    shield: 3,
    invulnerableTimer: 0,
  });
  player.sliding = true;
  player.slideRemainingPx = 18;
  player.slideDirection = 'RIGHT';
  const origX = player.x;
  const origY = player.y;

  // Deterministic rng: first call 0.10 (< 0.35 triggers teleport), second call 0.0 picks first safe candidate
  let rngCall = 0;
  const deterministicRng = () => (rngCall++ === 0 ? 0.1 : 0.0);

  const mines = [mine];
  combat.stepMines(FIXED_DT, mines, map, base, [player], events, {
    rng: deterministicRng,
  });

  assert.equal(mines.length, 0);
  assert.equal(player.alive, true, 'Player with 3 armor survives 2-dmg mine');
  assert.equal(player.shield, 1, 'Mine strips 2 armor (3 -> 1)');
  assert.ok(player.x !== origX || player.y !== origY, 'Surviving tank should teleport when roll < 0.35');
  assert.equal((player.x / HALF_TILE_SIZE) % 2, 0, 'Teleport X must be even-aligned');
  assert.equal((player.y / HALF_TILE_SIZE) % 2, 0, 'Teleport Y must be even-aligned');
  assert.equal(map.canTankOccupy(player.x, player.y, player.width, player.height, null), true);
  assert.equal(player.sliding, false, 'Teleport resets snow slide state');
  assert.equal(player.slideRemainingPx, 0);

  const evs = events.consume();
  assert.ok(evs.some((e) => e.type === 'TANK_TELEPORTED' && e.tankId === 'p1'));

  // Walls around mine remain completely untouched
  assert.equal(map.getCell(4, 2)?.type, 'BRICK');
  assert.equal(map.getCell(5, 2)?.type, 'REINFORCED_BRICK');
  assert.equal(map.getCell(6, 2)?.type, 'STEEL');
  assert.equal(map.getCell(7, 2)?.type, 'ENERGY_WALL');
});

test('M3.3: Default MACHINE_GUN, ammo depletion retains weapon at 0 (no auto-revert), and AMMO_CRATE refills retained weapon', () => {
  const grid = Array.from({ length: 14 }, () => '.'.repeat(16));
  grid[12] = '......QQ........';
  grid[13] = '......QQ........';

  const level = makeM3Level(grid, {
    playerSpawns: {
      1: { col: 2, row: 10 },
      2: { col: 10, row: 10 },
    },
    initialPickups: [
      { kind: 'AP_SHELL', col: 4, row: 10 },
      { kind: 'AMMO_CRATE', col: 8, row: 10 },
    ],
  });

  const engine = new GameEngine({ levels: [level], mode: '1P', autoStart: true });
  const [p1] = engine.getPlayers();

  // Starts with default MACHINE_GUN (250/250)
  assert.equal(p1.secondary?.type, 'MACHINE_GUN');
  assert.equal(p1.secondary?.ammo, 250);

  // Pick up AP_SHELL -> replaces MACHINE_GUN
  for (let i = 0; i < 30 && engine.getSnapshot().players[0].secondary?.type !== 'AP_SHELL'; i++) {
    engine.stepFixed({
      1: { direction: 'RIGHT', firePrimary: false, fireSecondary: false },
    });
  }
  assert.equal(engine.getSnapshot().players[0].secondary?.type, 'AP_SHELL');
  assert.equal(p1.secondary?.ammo, 30);

  // Drain to 1 and fire last round -> retains AP_SHELL with ammo === 0
  p1.secondary!.ammo = 1;
  p1.secondaryCooldown = 0;
  engine.stepFixed({
    1: { direction: null, firePrimary: false, fireSecondary: true },
  });
  assert.equal(p1.secondary?.type, 'AP_SHELL');
  assert.equal(p1.secondary?.ammo, 0);

  // Drive onto AMMO_CRATE -> refills retained AP_SHELL by +50% (0 -> 15) without reverting to MG!
  for (let i = 0; i < 60 && p1.secondary?.ammo === 0; i++) {
    engine.stepFixed({
      1: { direction: 'RIGHT', firePrimary: false, fireSecondary: false },
    });
  }
  assert.equal(p1.secondary?.type, 'AP_SHELL');
  assert.equal(p1.secondary?.ammo, 15, 'AMMO_CRATE adds +50% maxAmmo (15) to retained AP_SHELL');
});

test('M3.4: Equipment = 1 outer shield (symmetric for players & enemies), pops & re-spawns randomly on map (allowed on non-empty tiles, never ENERGY_WALL/BASE_EAGLE), multi-tank coexistence & enemy pickup', () => {
  // Arena packed with BRICK, FOREST, SNOW, RIVER, STEEL, ENERGY_WALL, and BASE_EAGLE
  const grid = [
    '..EE..BB..FF..SS',
    '..EE..BB..FF..SS',
    '................',
    '................',
    '..WW..II..RR..BB',
    '..WW..II..RR..BB',
    '................',
    '................',
    '......QQ........',
    '......QQ........',
  ];

  const level = makeM3Level(grid, {
    baseGrid: { col: 6, row: 8 },
    playerSpawns: {
      1: { col: 2, row: 6 },
      2: { col: 10, row: 6 },
    },
    enemySpawns: [{ col: 6, row: 2 }],
    enemyWave: [
      { enemyType: 'STANDARD', shield: 2, equipment: 'AMPHIBIOUS' },
    ],
    initialPickups: [
      { kind: 'SNOW_TREADS', col: 4, row: 2 },
    ],
  });

  const engine = new GameEngine({ levels: [level], mode: '2P', autoStart: true });
  const [p1, p2] = engine.getPlayers();

  // Multi-tank simultaneous equipment: BOTH 1P and 2P can wear AMPHIBIOUS at the same time!
  p1.equipment = 'AMPHIBIOUS';
  p2.equipment = 'AMPHIBIOUS';
  assert.equal(p1.equipment, 'AMPHIBIOUS');
  assert.equal(p2.equipment, 'AMPHIBIOUS');

  // Spawn enemy (also wearing AMPHIBIOUS!)
  for (let i = 0; i < 30 && engine.getEnemies().length === 0; i++) {
    engine.stepFixed({});
  }
  const [enemy] = engine.getEnemies();
  assert.ok(enemy);
  assert.equal(enemy.equipment, 'AMPHIBIOUS');

  // Enemy moves onto SNOW_TREADS crate -> swaps to SNOW_TREADS & re-spawns AMPHIBIOUS on map!
  enemy.x = 4 * HALF_TILE_SIZE;
  enemy.y = 2 * HALF_TILE_SIZE;
  engine.consumeEvents();
  engine.stepFixed({});
  const swapEvents = engine.consumeEvents();
  assert.equal(enemy.equipment, 'SNOW_TREADS', 'Enemy picked up SNOW_TREADS crate');
  assert.ok(
    swapEvents.some((e) => e.type === 'PICKUP_COLLECTED' && e.collectorTeam === 'ENEMY' && e.kind === 'SNOW_TREADS'),
  );
  assert.ok(
    swapEvents.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'AMPHIBIOUS'),
  );
  assert.ok(
    swapEvents.some((e) => e.type === 'PICKUP_SPAWNED' && e.kind === 'AMPHIBIOUS'),
  );

  // Shoot enemy with primary cannon -> SNOW_TREADS acts as 1 outer shield layer, pops off, shield untouched, re-spawns on map!
  enemy.invulnerableTimer = 0;
  enemy.shield = 2;
  enemy.x = 6 * HALF_TILE_SIZE;
  enemy.y = 3 * HALF_TILE_SIZE;
  enemy.aiTurnTimer = 10;
  enemy.aiFireTimer = 10;
  p1.x = enemy.x;
  p1.y = enemy.y + 48;
  p1.direction = 'UP';
  p1.fireCooldown = 0;
  engine.consumeEvents();

  engine.stepFixed({
    1: { direction: 'UP', firePrimary: true, fireSecondary: false },
  });
  for (let i = 0; i < 20 && enemy.equipment !== null; i++) {
    engine.stepFixed({});
  }
  const hitEvents = engine.consumeEvents();
  assert.equal(enemy.alive, true);
  assert.equal(enemy.equipment, null, 'Enemy equipment popped off absorbing the hit');
  assert.equal(enemy.shield, 2, 'Enemy armor bars untouched by equipment-absorbed hit');
  assert.ok(hitEvents.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'SNOW_TREADS'));
  assert.ok(hitEvents.some((e) => e.type === 'PICKUP_SPAWNED' && e.kind === 'SNOW_TREADS'));

  // Stress-test random non-empty placement: can spawn on non-empty tiles, NEVER on ENERGY_WALL or BASE_EAGLE
  const map = engine.getTileMap();
  let landedOnNonEmpty = false;
  for (let i = 0; i < 25; i++) {
    const p = engine.spawnRandomPickup('ARMOR_UP', 10);
    if (!p) break;
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) {
        const t = map.getCell(p.col + dc, p.row + dr)?.type;
        assert.notEqual(t, 'ENERGY_WALL', 'Random pickup must NEVER spawn on ENERGY_WALL');
        assert.notEqual(t, 'BASE_EAGLE', 'Random pickup must NEVER spawn on BASE_EAGLE');
        if (t && t !== 'EMPTY') {
          landedOnNonEmpty = true;
        }
      }
    }
  }
  assert.equal(landedOnNonEmpty, true, 'Random pickups can spawn on non-empty tiles (forest/snow/river/brick/steel)');
});

test('M3.5: All 17 classic powerups (incl. SUPER_STAR & SCORE_200..2000), strict rarity weights (T1 > T2 > T3 > T4, GOLDEN_EAGLE rarest), persistent multi-life Base across nextLevel(), and CAMOUFLAGE AI stealth', () => {
  // 1. Verify strict rarity weight table (total = 100, T1=56 > T2=27 > T3=15 > T4=2, GOLDEN_EAGLE = 2)
  const tierTotals = { T1: 0, T2: 0, T3: 0, T4: 0 };
  for (const entry of POWERUP_RARITY_TABLE) {
    tierTotals[entry.tier] += entry.weight;
  }
  assert.equal(tierTotals.T1 + tierTotals.T2 + tierTotals.T3 + tierTotals.T4, 100);
  assert.equal(tierTotals.T1, 56);
  assert.equal(tierTotals.T2, 27);
  assert.equal(tierTotals.T3, 15);
  assert.equal(tierTotals.T4, 2);
  assert.ok(tierTotals.T1 > tierTotals.T2 && tierTotals.T2 > tierTotals.T3 && tierTotals.T3 > tierTotals.T4);
  const goldenEntry = POWERUP_RARITY_TABLE.find((e) => e.kind === 'GOLDEN_EAGLE');
  assert.equal(goldenEntry?.weight, 2, 'GOLDEN_EAGLE must be the rarest ultra-rare drop (weight 2)');
  assert.equal(rollPowerupKind(0.0), 'AMMO_CRATE');
  assert.equal(rollPowerupKind(0.99), 'GOLDEN_EAGLE');

  // 2. Test all 12 classic powerups + Base Eagle life persistence across nextLevel()
  const makeStage = (id: string): LevelDefinition => {
    const grid = Array.from({ length: 16 }, () => '.'.repeat(16));
    grid[2] = '....FF..........';
    grid[3] = '....FF..........';
    grid[13] = '.....BBBB.......';
    grid[14] = '.....BQQB.......';
    grid[15] = '.....BQQB.......';
    return makeM3Level(grid, {
      id,
      baseGrid: { col: 6, row: 14 },
      playerSpawns: {
        1: { col: 2, row: 10 },
        2: { col: 12, row: 10 },
      },
      enemySpawns: [
        { col: 2, row: 0 },
        { col: 12, row: 0 },
      ],
      maxActiveEnemies: 2,
      enemyWave: [
        { enemyType: 'STANDARD', shield: 0, isElite: true, equipment: 'CAMOUFLAGE' },
        { enemyType: 'MINELAYER', shield: 2, equipment: 'FRONTAL_ARMOR' },
      ],
    });
  };

  const engine = new GameEngine({
    levels: [makeStage('s1'), makeStage('s2')],
    mode: '1P',
    autoStart: true,
  });
  const [p1] = engine.getPlayers();

  // Wait for both enemies to spawn
  for (let i = 0; i < 200 && engine.getEnemies().length < 2; i++) {
    engine.stepFixed({});
  }
  assert.equal(engine.getEnemies().length, 2);

  const collectAtPlayer = (kind: Parameters<GameEngine['spawnPickupAt']>[0]) => {
    engine.spawnPickupAt(kind, Math.round(p1.x / HALF_TILE_SIZE), Math.round(p1.y / HALF_TILE_SIZE));
    engine.consumeEvents();
    engine.stepFixed({});
    return engine.consumeEvents();
  };

  // UPGRADE_PRIMARY & UPGRADE_SPEED
  collectAtPlayer('UPGRADE_PRIMARY');
  assert.equal(p1.primaryLevel, 1);
  collectAtPlayer('UPGRADE_SPEED');
  assert.equal(p1.speedLevel, 1);

  // SUPER_STAR (+1 armor, +1 speed, +1 primary simultaneously!)
  p1.shield = 2;
  collectAtPlayer('SUPER_STAR');
  assert.equal(p1.shield, 3);
  assert.equal(p1.speedLevel, 2);
  assert.equal(p1.primaryLevel, 2);

  // SCORE_200 / 500 / 1000 / 2000 instant score tokens
  const scoreBefore = engine.getSnapshot().score[1];
  collectAtPlayer('SCORE_200');
  collectAtPlayer('SCORE_500');
  collectAtPlayer('SCORE_1000');
  collectAtPlayer('SCORE_2000');
  assert.equal(engine.getSnapshot().score[1], scoreBefore + 3700, 'Score tokens grant 200+500+1000+2000 = 3700 pts');

  // ARMOR_UP (3 -> 4 -> 5 -> capped at 5)
  assert.equal(p1.shield, 3);
  collectAtPlayer('ARMOR_UP');
  assert.equal(p1.shield, 4);
  collectAtPlayer('ARMOR_UP');
  assert.equal(p1.shield, 5);
  collectAtPlayer('ARMOR_UP');
  assert.equal(p1.shield, 5, 'ARMOR_UP caps at PLAYER_MAX_SHIELD = 5');

  // AMMO_CRATE
  p1.secondary = { type: 'HE_SHELL', ammo: 10, maxAmmo: 60 };
  collectAtPlayer('AMMO_CRATE');
  assert.equal(p1.secondary.ammo, 40);

  // HELMET (10s invuln)
  p1.invulnerableTimer = 0;
  collectAtPlayer('HELMET');
  assert.ok(p1.invulnerableTimer >= HELMET_INVULN_DURATION - 0.1);

  // EXTRA_LIFE
  const livesBefore = p1.lives;
  collectAtPlayer('EXTRA_LIFE');
  assert.equal(p1.lives, livesBefore + 1);

  // SHOVEL: fortifies base enclosure to STEEL for 18s, then reverts to BRICK on expiry!
  const map = engine.getTileMap();
  map.setCell(6, 13, 'EMPTY'); // damage top wall first
  const shovelEvs = collectAtPlayer('SHOVEL');
  assert.ok(shovelEvs.some((e) => e.type === 'BASE_FORTIFIED' && e.durationSec === SHOVEL_FORTIFY_DURATION));
  assert.equal(map.getCell(6, 13)?.type, 'STEEL');
  assert.equal(map.getCell(5, 14)?.type, 'STEEL');
  // Expire fortify timer -> reverts inner enclosure to 3HP REINFORCED_BRICK
  engine.getBase().fortifiedTimer = FIXED_DT * 0.5;
  engine.stepFixed({});
  assert.equal(map.getCell(6, 13)?.type, 'REINFORCED_BRICK', 'SHOVEL enclosure reverts to REINFORCED_BRICK when timer expires');

  // FIRE_EXTINGUISHER: extinguishes burning forest WITHOUT scorching it!
  const tmpEv = new EventQueue();
  engine.getFireSystem().igniteAt(4, 2, map, tmpEv);
  assert.equal(engine.getFireSystem().getActiveCount(), 1);
  const extEvs = collectAtPlayer('FIRE_EXTINGUISHER');
  assert.equal(engine.getFireSystem().getActiveCount(), 0);
  assert.equal(map.getCell(4, 2)?.type, 'FOREST', 'FIRE_EXTINGUISHER saves burning FOREST without scorching');
  assert.equal(map.getCell(4, 2)?.burning, false);
  assert.ok(extEvs.some((e) => e.type === 'FIRE_EXTINGUISHED' && e.clearedCount === 1));

  // MINE_SWEEPER: reveals all hidden enemy mines for 15s
  const hiddenMine = new Mine({
    id: 'hidden_m',
    ownerId: 'enemy_2',
    ownerTeam: 'ENEMY',
    col: 10,
    row: 4,
    armTimer: 0,
  });
  assert.equal(hiddenMine.detected, false);
  (engine.getMines() as Mine[]).push(hiddenMine);
  const sweepEvs = collectAtPlayer('MINE_SWEEPER');
  assert.equal(hiddenMine.detected, true, 'MINE_SWEEPER reveals hidden enemy mines');
  assert.ok(engine.getSnapshot().mineRevealTimer >= MINE_SWEEPER_DURATION - 0.1);
  assert.ok(sweepEvs.some((e) => e.type === 'MINE_SWEEPER_ACTIVATED' && e.revealedCount === 1));

  // SPIDER_WEB: freezes ALL alive enemies for 10s (zero movement/firing!)
  const webEvs = collectAtPlayer('SPIDER_WEB');
  assert.ok(webEvs.some((e) => e.type === 'SPIDER_WEB_CAST' && e.durationSec === SPIDER_WEB_DURATION));
  assert.ok(engine.getSnapshot().spiderWebTimer >= SPIDER_WEB_DURATION - 0.1);
  const enemy0 = engine.getEnemies()[0];
  const frozenX = enemy0.x;
  const frozenY = enemy0.y;
  enemy0.aiFireTimer = 0;
  for (let i = 0; i < 15; i++) {
    engine.stepFixed({});
  }
  assert.equal(enemy0.x, frozenX, 'Webbed enemy must not move');
  assert.equal(enemy0.y, frozenY, 'Webbed enemy must not move');

  // GOLDEN_EAGLE: +1 base life & repairs base enclosure to 3HP REINFORCED_BRICK
  assert.equal(engine.getBase().lives, BASE_INITIAL_LIVES);
  map.setCell(6, 13, 'EMPTY');
  const eagleEvs = collectAtPlayer('GOLDEN_EAGLE');
  assert.equal(engine.getBase().lives, BASE_INITIAL_LIVES + 1);
  assert.equal(map.getCell(6, 13)?.type, 'REINFORCED_BRICK', 'GOLDEN_EAGLE repairs base enclosure to REINFORCED_BRICK');
  assert.ok(eagleEvs.some((e) => e.type === 'BASE_LIFE_GAINED' && e.lives === BASE_INITIAL_LIVES + 1));

  // GRENADE: wipes all alive enemies cleanly; drops equipment ONLY from armored enemies (shield > 0), NOT 0-armor grunts!
  const grenadeEvs = collectAtPlayer('GRENADE');
  assert.equal(engine.getEnemies().length, 0, 'GRENADE destroys all alive enemies');
  assert.ok(grenadeEvs.some((e) => e.type === 'GRENADE_BLAST' && e.destroyedCount === 2));
  assert.equal(
    grenadeEvs.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'CAMOUFLAGE'),
    false,
    '0-armor enemy must NOT drop equipment on GRENADE kill',
  );
  assert.equal(
    grenadeEvs.some((e) => e.type === 'PICKUP_SPAWNED' && e.kind === 'CAMOUFLAGE'),
    false,
    '0-armor enemy equipment must NOT re-spawn on map after GRENADE kill',
  );
  assert.ok(
    grenadeEvs.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'FRONTAL_ARMOR'),
    'Armored (shield > 0) enemy MUST drop worn equipment on GRENADE kill',
  );
  assert.ok(
    grenadeEvs.some((e) => e.type === 'PICKUP_SPAWNED' && e.kind === 'FRONTAL_ARMOR'),
    'Armored (shield > 0) enemy equipment MUST re-spawn on map after GRENADE kill',
  );
  assert.equal(engine.getStatus(), 'STAGE_CLEAR');

  // Persistent Golden Eagle lives across nextLevel()!
  assert.equal(engine.nextLevel(), true);
  assert.equal(
    engine.getBase().lives,
    BASE_INITIAL_LIVES + 1,
    'Base Eagle lives MUST persist across nextLevel()',
  );

  // 3. Verify CAMOUFLAGE stealth AI rule (hidden in FOREST beyond 64px unless fireExposeTimer > 0)
  const camoPlayer = new Tank({
    id: 'camo_p',
    team: 'PLAYER',
    playerId: 1,
    x: 0,
    y: 0,
    equipment: 'CAMOUFLAGE',
  });
  camoPlayer.inForest = true;
  camoPlayer.fireExposeTimer = 0;

  const farEnemy = new Tank({
    id: 'far_e',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: CAMO_DETECT_RADIUS_PX + 32,
    y: 0,
  });
  assert.equal(isPlayerDetectableByEnemy(farEnemy, camoPlayer), false, 'Camouflaged player in FOREST hidden >64px');

  // Firing briefly exposes camouflaged player
  camoPlayer.fireExposeTimer = 0.5;
  assert.equal(isPlayerDetectableByEnemy(farEnemy, camoPlayer), true, 'Firing exposes camouflaged player');

  // Close enemy (<= 64px) detects camouflaged player even without firing
  camoPlayer.fireExposeTimer = 0;
  const nearEnemy = new Tank({
    id: 'near_e',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 48,
    y: 0,
  });
  assert.equal(isPlayerDetectableByEnemy(nearEnemy, camoPlayer), true, 'Close enemy (<=64px) detects camouflaged player');

  // 4. Red-flashing elite kill GUARANTEES 1 rarity-weighted powerup drop!
  const eliteGrid = Array.from({ length: 12 }, () => '.'.repeat(12));
  eliteGrid[10] = '....QQ......';
  eliteGrid[11] = '....QQ......';
  const eliteLevel = makeM3Level(eliteGrid, {
    baseGrid: { col: 4, row: 10 },
    playerSpawns: { 1: { col: 6, row: 8 }, 2: { col: 8, row: 8 } },
    enemySpawns: [{ col: 6, row: 2 }],
    enemyWave: [{ enemyType: 'STANDARD', shield: 0, isElite: true }],
  });
  const eliteEngine = new GameEngine({ levels: [eliteLevel], mode: '1P', autoStart: true });
  for (let i = 0; i < 30 && eliteEngine.getEnemies().length === 0; i++) {
    eliteEngine.stepFixed({});
  }
  const [ep1] = eliteEngine.getPlayers();
  const [elite] = eliteEngine.getEnemies();
  elite.invulnerableTimer = 0;
  elite.aiTurnTimer = 10;
  elite.aiFireTimer = 10;
  ep1.x = elite.x;
  ep1.y = elite.y + 48;
  ep1.direction = 'UP';
  eliteEngine.consumeEvents();
  eliteEngine.stepFixed({ 1: { direction: 'UP', firePrimary: true, fireSecondary: false } });
  const collectedEvents = [];
  for (let i = 0; i < 30 && eliteEngine.getEnemies().length > 0; i++) {
    eliteEngine.stepFixed({});
    collectedEvents.push(...eliteEngine.consumeEvents());
  }
  collectedEvents.push(...eliteEngine.consumeEvents());
  assert.ok(
    collectedEvents.some((e) => e.type === 'PICKUP_SPAWNED' && e.category === 'POWERUP'),
    'Killing a red-flashing elite MUST guarantee a rarity-weighted powerup drop',
  );
});

test('M3.6: AP_SHELL 5-layer armor-piercing over-penetration through multiple tanks & red/grey wall penetration distance', () => {
  const combat = new CombatSystem();
  const events = new EventQueue();
  const base = new BaseEagle(0, 14);

  // 1. Over-penetration through 3 lined-up enemy tanks: 2-armor -> 2-armor -> 4-armor!
  //    Fresh AP_SHELL (5 pierce):
  //    - Kills Tank 1 (2 armor) -> 3 pierce left, PIERCES THROUGH!
  //    - Kills Tank 2 (2 armor) -> 1 pierce left, PIERCES THROUGH!
  //    - Hits Tank 3 (4 armor > 1 left) -> strips 1 armor (4 -> 3), Tank 3 SURVIVES, shell stops!
  const openMap = TileMap.fromGrid(Array.from({ length: 16 }, () => '.'.repeat(12)));
  const t1 = new Tank({
    id: 'ap_t1',
    team: 'ENEMY',
    enemyType: 'ASSAULT',
    x: 4 * HALF_TILE_SIZE,
    y: 8 * HALF_TILE_SIZE,
    shield: 2,
    maxShield: 5,
    invulnerableTimer: 0,
  });
  const t2 = new Tank({
    id: 'ap_t2',
    team: 'ENEMY',
    enemyType: 'MINELAYER',
    x: 4 * HALF_TILE_SIZE,
    y: 5 * HALF_TILE_SIZE,
    shield: 2,
    maxShield: 5,
    invulnerableTimer: 0,
  });
  const t3 = new Tank({
    id: 'ap_t3',
    team: 'ENEMY',
    enemyType: 'DEMOLITION',
    x: 4 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    shield: 4,
    maxShield: 5,
    invulnerableTimer: 0,
  });

  const apShot = [
    new Projectile({
      id: 'ap_skewer',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'AP_SHELL',
      x: 4 * HALF_TILE_SIZE + 16,
      y: 12 * HALF_TILE_SIZE,
      direction: 'UP',
      speed: 460,
      damage: 5,
      powerLevel: 0,
    }),
  ];

  for (let i = 0; i < 40 && apShot.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, apShot, openMap, base, [t1, t2, t3], events, {
      friendlyFireBullets: false,
    });
  }

  assert.equal(t1.alive, false, 'AP_SHELL destroys 1st tank (2 armor, 5->3 pierce left)');
  assert.equal(t2.alive, false, 'AP_SHELL pierces through & destroys 2nd tank (2 armor, 3->1 pierce left)');
  assert.equal(t3.alive, true, '3rd tank (4 armor) survives weakened AP_SHELL with 1 pierce left');
  assert.equal(t3.shield, 3, 'Weakened AP_SHELL strips exact remaining 1 armor layer (4 -> 3)');
  assert.equal(apShot.length, 0, 'AP_SHELL stops once remaining armor-pierce hits 0');

  // 2. Fresh AP_SHELL vs 5-armor tank: kills it and STOPS (does not hit tank behind it)
  const heavyFront = new Tank({
    id: 'ap_heavy5',
    team: 'ENEMY',
    enemyType: 'ARMOR_PIERCING',
    x: 4 * HALF_TILE_SIZE,
    y: 8 * HALF_TILE_SIZE,
    shield: 5,
    maxShield: 5,
    invulnerableTimer: 0,
  });
  const behindHeavy = new Tank({
    id: 'ap_behind',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    shield: 0,
    invulnerableTimer: 0,
  });
  const apVs5 = [
    new Projectile({
      id: 'ap_vs5',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'AP_SHELL',
      x: 4 * HALF_TILE_SIZE + 16,
      y: 12 * HALF_TILE_SIZE,
      direction: 'UP',
      speed: 460,
      damage: 5,
      powerLevel: 0,
    }),
  ];
  for (let i = 0; i < 40 && apVs5.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, apVs5, openMap, base, [heavyFront, behindHeavy], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(heavyFront.alive, false, 'AP_SHELL 1-shots 5-armor tank');
  assert.equal(behindHeavy.alive, true, 'Spending all 5 pierce on 5-armor tank stops AP_SHELL');

  // 3. Red BRICK (up to 4 half-tiles) & Grey REINFORCED_BRICK (penetrates 2 half-tiles + breaches 3rd) wall penetration
  const wallGrid = [
    '............',
    '..B...R.....',
    '..B...R.....',
    '..B...R.....',
    '..B...R.....',
    '..B.........',
    '............',
    '............',
  ];
  const wallMap = TileMap.fromGrid(wallGrid);
  const fireWallAp = (col: number, tanksInWall: Tank[] = []) => {
    const projs = [
      new Projectile({
        id: `ap_wall_${col}`,
        ownerId: 'p1',
        ownerTeam: 'PLAYER',
        ownerPlayerId: 1,
        kind: 'AP_SHELL',
        x: col * HALF_TILE_SIZE + 8,
        y: 7 * HALF_TILE_SIZE,
        direction: 'UP',
        speed: 460,
        damage: 5,
        powerLevel: 0,
      }),
    ];
    for (let i = 0; i < 30 && projs.length > 0; i++) {
      combat.stepProjectiles(FIXED_DT, projs, wallMap, base, tanksInWall, events, {
        friendlyFireBullets: false,
      });
    }
  };

  // Red brick column (col 2, rows 5..1): punches through rows 5, 4, 3, 2 (4 half-tiles = 2 full blocks!) and stops before row 1
  fireWallAp(2);
  assert.equal(wallMap.getCell(2, 5)?.type, 'EMPTY', 'AP penetrates 1st red brick half-tile');
  assert.equal(wallMap.getCell(2, 4)?.type, 'EMPTY', 'AP penetrates 2nd red brick half-tile');
  assert.equal(wallMap.getCell(2, 3)?.type, 'EMPTY', 'AP penetrates 3rd red brick half-tile');
  assert.equal(wallMap.getCell(2, 2)?.type, 'EMPTY', 'AP penetrates 4th red brick half-tile');
  assert.equal(wallMap.getCell(2, 1)?.type, 'BRICK', 'AP stops after 4 red brick half-tiles');

  // Grey reinforced brick column (col 6, rows 4..1): penetrates rows 4, 3, 2 (cost 1.5*3=4.5 >= 4) and stops before row 1!
  fireWallAp(6);
  assert.equal(wallMap.getCell(6, 4)?.type, 'EMPTY', 'AP penetrates 1st grey reinforced half-tile');
  assert.equal(wallMap.getCell(6, 3)?.type, 'EMPTY', 'AP penetrates 2nd grey reinforced half-tile (full grey wall!)');
  assert.equal(wallMap.getCell(6, 2)?.type, 'EMPTY', 'AP breaches 3rd grey reinforced half-tile');
  assert.equal(wallMap.getCell(6, 1)?.type, 'REINFORCED_BRICK', 'AP stops after penetrating grey wall distance');
});

test('M3.7: FLAME_SHELL expands into a 3x3 burning fire area on obstacle/tank impact and deals continuous DoT damage', async () => {
  const { FireSystem } = await import('../map/FireSystem.ts');
  const grid = [
    '............',
    '............',
    '....BBBB....',
    '............',
    '............',
    '............',
    '............',
    '............',
  ];
  const map = TileMap.fromGrid(grid);
  const base = new BaseEagle(0, 6);
  const combat = new CombatSystem();
  const fireSystem = new FireSystem();
  const events = new EventQueue();

  // Enemy tank standing right near the wall where the 3x3 flame zone blooms
  const nearbyEnemy = new Tank({
    id: 'flame_dot_enemy',
    team: 'ENEMY',
    enemyType: 'ASSAULT',
    x: 4 * HALF_TILE_SIZE,
    y: 3 * HALF_TILE_SIZE,
    shield: 2,
    maxShield: 5,
    invulnerableTimer: 0,
  });

  const flameProj = [
    new Projectile({
      id: 'flame_area',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'FLAME_SHELL',
      x: 5 * HALF_TILE_SIZE + 8,
      y: 6 * HALF_TILE_SIZE,
      direction: 'UP',
      speed: 280,
      damage: 1,
      powerLevel: 0,
      maxRangePx: 256,
    }),
  ];

  // Fire straight up into BRICK wall at row 2 (or hits tank/wall)
  for (let i = 0; i < 30 && flameProj.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, flameProj, map, base, [], events, {
      friendlyFireBullets: false,
      fireSystem,
    });
  }

  // Impact on wall at (5, 2) blooms a 3x3 fire zone centered at front cell (5, 3) -> cols 4..6, rows 2..4!
  assert.ok(
    fireSystem.getActiveCount() >= 6,
    `FLAME_SHELL impact must expand into a multi-cell burning area (got ${fireSystem.getActiveCount()} cells)`,
  );
  assert.equal(fireSystem.hasFireAt(5, 3), true, 'Center cell in front of wall is burning');
  assert.equal(fireSystem.hasFireAt(4, 3), true, 'Left cell of 3x3 fire area is burning');
  assert.equal(fireSystem.hasFireAt(6, 3), true, 'Right cell of 3x3 fire area is burning');
  assert.equal(fireSystem.hasFireAt(5, 4), true, 'South cell of 3x3 fire area is burning');

  // Stand tank in the burning area -> takes repeated DoT damage every 0.4s until destroyed!
  for (let i = 0; i < 90 && nearbyEnemy.alive; i++) {
    fireSystem.step(FIXED_DT, map, base, [nearbyEnemy], events);
  }
  assert.equal(nearbyEnemy.alive, false, 'Continuous DoT from expanded fire area destroys tank standing inside');
});

test('M3.8: AP_SHELL slowest reload & slowest bullet speed, HE_SHELL second slowest, and HE_SHELL deals 3 armor dmg + chassis-damaged slow', async () => {
  const { HE_SLOW_DURATION, HE_SLOW_SPEED_MULTIPLIER } = await import('../config/constants.ts');
  const { PRIMARY_WEAPON_LEVELS } = await import('../config/weapons.ts');

  const ap = SECONDARY_WEAPON_CONFIGS.AP_SHELL;
  const he = SECONDARY_WEAPON_CONFIGS.HE_SHELL;
  const flame = SECONDARY_WEAPON_CONFIGS.FLAME_SHELL;
  const mg = SECONDARY_WEAPON_CONFIGS.MACHINE_GUN;

  // 1. Strict reload ordering: AP slowest > HE second slowest > FLAME > MACHINE_GUN (and > all primary levels)
  assert.ok(ap.cooldown > he.cooldown, 'AP_SHELL must have slower reload than HE_SHELL');
  assert.ok(he.cooldown > flame.cooldown, 'HE_SHELL must have slower reload than FLAME_SHELL');
  assert.ok(flame.cooldown > mg.cooldown, 'FLAME_SHELL must have slower reload than MACHINE_GUN');
  for (const p of PRIMARY_WEAPON_LEVELS) {
    assert.ok(ap.cooldown > p.cooldown, `AP_SHELL reload must be slower than PRIMARY Lv${p.level}`);
    assert.ok(he.cooldown > p.cooldown, `HE_SHELL reload must be slower than PRIMARY Lv${p.level}`);
  }

  // 2. Strict bullet flight speed ordering: AP slowest < HE second slowest < PRIMARY Lv0 < FLAME < MACHINE_GUN
  assert.ok(ap.bulletSpeed < he.bulletSpeed, 'AP_SHELL bullet speed must be slower than HE_SHELL');
  assert.ok(he.bulletSpeed < PRIMARY_WEAPON_LEVELS[0].bulletSpeed, 'HE_SHELL bullet speed must be slower than PRIMARY');
  assert.ok(he.bulletSpeed < flame.bulletSpeed, 'HE_SHELL bullet speed must be slower than FLAME_SHELL');
  assert.ok(flame.bulletSpeed < mg.bulletSpeed, 'FLAME_SHELL bullet speed must be slower than MACHINE_GUN');

  // 3. HE_SHELL deals 3 armor dmg AND inflicts chassis-damaged slow (55% speed for 5s), blocked by invulnerability
  const combat = new CombatSystem();
  const events = new EventQueue();
  const map = TileMap.fromGrid(Array.from({ length: 10 }, () => '.'.repeat(10)));
  const base = new BaseEagle(0, 8);

  const heavyTank = new Tank({
    id: 'he_slow_target',
    team: 'ENEMY',
    enemyType: 'ARMOR_PIERCING',
    x: 4 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    shield: 5,
    maxShield: 5,
    invulnerableTimer: 0,
  });
  const normalSpeed = heavyTank.getMoveSpeed();

  const heProj = [
    new Projectile({
      id: 'he_slow_shot',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'HE_SHELL',
      x: heavyTank.x + 16,
      y: heavyTank.y + 42,
      direction: 'UP',
      speed: he.bulletSpeed,
      damage: he.damage,
      powerLevel: 0,
    }),
  ];
  for (let i = 0; i < 30 && heProj.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, heProj, map, base, [heavyTank], events, {
      friendlyFireBullets: false,
    });
  }

  assert.equal(heavyTank.alive, true);
  assert.equal(heavyTank.shield, 1, 'HE_SHELL center direct hit strips 4 armor layers (5 -> 1)');
  assert.equal(heavyTank.slowedTimer, HE_SLOW_DURATION, 'HE_SHELL inflicts chassis-damaged slow timer');
  assert.ok(
    Math.abs(heavyTank.getMoveSpeed() - normalSpeed * HE_SLOW_SPEED_MULTIPLIER) < 0.001,
    'Chassis-damaged tank moves at reduced slow multiplier',
  );
  assert.ok(events.consume().some((e) => e.type === 'TANK_SLOWED' && e.tankId === 'he_slow_target'));

  // Verify HE_SHELL outer splash deals 3 armor damage (NOT 4) AND still inflicts chassis slow!
  const splashMap = TileMap.fromGrid([
    '..........',
    '....B.....',
    '..........',
    '..........',
    '..........',
    '..........',
  ]);
  const splashTank = new Tank({
    id: 'he_splash_target',
    team: 'ENEMY',
    enemyType: 'ARMOR_PIERCING',
    x: 5 * HALF_TILE_SIZE, // center at x=96, y=32 -> 24px (>20px center radius!) from impact at (4,1) center (72,24)
    y: 1 * HALF_TILE_SIZE,
    shield: 5,
    maxShield: 5,
    invulnerableTimer: 0,
  });
  const heSplashProj = [
    new Projectile({
      id: 'he_splash_shot',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'HE_SHELL',
      x: 4 * HALF_TILE_SIZE + 8,
      y: 3 * HALF_TILE_SIZE,
      direction: 'UP',
      speed: he.bulletSpeed,
      damage: he.damage,
      powerLevel: 0,
    }),
  ];
  for (let i = 0; i < 30 && heSplashProj.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, heSplashProj, splashMap, base, [splashTank], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(splashTank.alive, true);
  assert.equal(splashTank.shield, 2, 'HE_SHELL outer splash strips 3 armor layers (5 -> 2)');
  assert.equal(splashTank.slowedTimer, HE_SLOW_DURATION, 'HE_SHELL outer splash also inflicts chassis slow');

  // Verify sub-quadrant bullet gap pass-through: bullet flying horizontally through chipped empty half does NOT hit remaining half!
  const gapMap = TileMap.fromGrid([
    '......',
    '..B...',
    '......',
  ]);
  // Chip bottom half of (2, 1) -> only TOP 8px (y: 16..24) remains; bottom 8px (y: 24..32) is EMPTY!
  gapMap.applyProjectileHitToCell(2, 1, 'PRIMARY', 1, { direction: 'UP' });
  assert.equal(gapMap.getCell(2, 1)?.subMask, 0b0011);
  // Small bullet flying horizontally along y = 29 (inside bottom empty 8px gap, radius 2 -> y:[27..31]) passes cleanly!
  assert.equal(
    gapMap.doesRectOverlapCellGeometry(2, 1, 34, 27, 38, 31),
    false,
    'Bullet in chipped empty bottom half must NOT collide with remaining top half',
  );
  // Bullet along y = 20 (inside intact top 8px half, y:[18..22]) DOES collide!
  assert.equal(
    gapMap.doesRectOverlapCellGeometry(2, 1, 34, 18, 38, 22),
    true,
    'Bullet overlapping remaining top 8px sub-brick MUST collide',
  );

  // Slow wears off cleanly after HE_SLOW_DURATION
  heavyTank.tickTimers(HE_SLOW_DURATION + 0.1);
  assert.equal(heavyTank.slowedTimer, 0);
  assert.equal(heavyTank.getMoveSpeed(), normalSpeed, 'Speed restores cleanly after slow expires');
});
