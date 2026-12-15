import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CORNER_ASSIST_PX,
  FIXED_DT,
  HALF_TILE_SIZE,
  SNOW_SLIDE_DISTANCE_PX,
} from '../config/constants.ts';
import { LEVELS, type LevelDefinition } from '../config/levels.ts';
import {
  PRIMARY_WEAPON_LEVELS,
  SECONDARY_WEAPON_CONFIGS,
} from '../config/weapons.ts';
import { BaseEagle } from '../entities/BaseEagle.ts';
import { Projectile } from '../entities/Projectile.ts';
import { Tank } from '../entities/Tank.ts';
import { EventQueue } from '../events.ts';
import { GameEngine } from '../GameEngine.ts';
import { TileMap } from '../map/TileMap.ts';
import { CombatSystem } from '../systems/CombatSystem.ts';
import { moveTank } from '../systems/MovementSystem.ts';
import type { GameInputs, TileType } from '../types.ts';

function makeTestLevel(overrides: Partial<LevelDefinition> = {}): LevelDefinition {
  const emptyRow = '.'.repeat(16);
  const grid = Array.from({ length: 16 }, () => emptyRow);
  grid[14] = '.......QQ.......';
  grid[15] = '.......QQ.......';
  return {
    id: 'test-level',
    name: 'Test Level',
    description: 'Unit test arena',
    cols: 16,
    rows: 16,
    grid,
    baseGrid: { col: 7, row: 14 },
    playerSpawns: {
      1: { col: 3, row: 14 },
      2: { col: 11, row: 14 },
    },
    enemySpawns: [{ col: 7, row: 0 }],
    maxActiveEnemies: 2,
    enemyWave: [{ enemyType: 'STANDARD' }],
    ...overrides,
  };
}

test('Built-in M1 levels are 64x42 grand widescreen, showcase all 7 terrains, and have aligned unobstructed spawns', () => {
  assert.ok(LEVELS.length >= 2, 'Expected at least 2 starter levels');

  const requiredTerrains: TileType[] = [
    'BRICK',
    'REINFORCED_BRICK',
    'STEEL',
    'ENERGY_WALL',
    'FOREST',
    'RIVER',
    'SNOW',
    'BASE_EAGLE',
  ];
  const PURE_MAZE_STAGE_IDS = new Set([
    'stage-03',
    'stage-06',
    'stage-15',
    'stage-22',
    'stage-29',
    'stage-39',
  ]);

  for (const level of LEVELS) {
    assert.equal(level.cols, 64, `Level ${level.id} must be 64 half-tiles wide`);
    assert.equal(level.rows, 42, `Level ${level.id} must be 42 half-tiles tall`);
    assert.equal(level.grid.length, 42);
    for (let r = 0; r < level.grid.length; r++) {
      assert.equal(level.grid[r].length, 64, `Level ${level.id} row ${r} must be 64 chars`);
    }

    assert.equal(level.baseGrid.col % 2, 0, `Level ${level.id} base col must be even`);
    assert.equal(level.baseGrid.row % 2, 0, `Level ${level.id} base row must be even`);
    assert.ok(level.enemySpawns.length >= 5, `Level ${level.id} should have at least 5 enemy spawns`);

    const map = TileMap.fromLevel(level);
    const snapshot = map.toSnapshot();
    const present = new Set(snapshot.cells.map((c) => c.type));

    if (!PURE_MAZE_STAGE_IDS.has(level.id)) {
      for (const terrain of requiredTerrains) {
        assert.ok(
          present.has(terrain),
          `Level ${level.id} is missing terrain ${terrain}`,
        );
      }
    } else {
      assert.ok(present.has('BASE_EAGLE'), `Pure maze ${level.id} must contain BASE_EAGLE`);
      assert.ok(present.has('REINFORCED_BRICK'), `Pure maze ${level.id} must contain REINFORCED_BRICK`);
      assert.ok(present.has('STEEL'), `Pure maze ${level.id} must contain STEEL`);
    }

    // Verify Eagle HQ 2x2 cells, grey reinforced enclosure (top, left, right), and reinforced top cap (R S S R)
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) {
        assert.equal(
          map.getCell(level.baseGrid.col + dc, level.baseGrid.row + dr)?.type,
          'BASE_EAGLE',
        );
      }
    }
    for (let dc = -1; dc <= 2; dc++) {
      assert.equal(
        map.getCell(level.baseGrid.col + dc, level.baseGrid.row - 1)?.type,
        'REINFORCED_BRICK',
        `Level ${level.id} base inner top wall must be REINFORCED_BRICK at dc=${dc}`,
      );
    }
    assert.equal(map.getCell(level.baseGrid.col - 1, level.baseGrid.row)?.type, 'REINFORCED_BRICK');
    assert.equal(map.getCell(level.baseGrid.col + 2, level.baseGrid.row)?.type, 'REINFORCED_BRICK');
    assert.equal(map.getCell(level.baseGrid.col - 1, level.baseGrid.row - 2)?.type, 'REINFORCED_BRICK');
    assert.equal(map.getCell(level.baseGrid.col, level.baseGrid.row - 2)?.type, 'STEEL');
    assert.equal(map.getCell(level.baseGrid.col + 1, level.baseGrid.row - 2)?.type, 'STEEL');
    assert.equal(map.getCell(level.baseGrid.col + 2, level.baseGrid.row - 2)?.type, 'REINFORCED_BRICK');

    // Verify all player and enemy spawn footprints (2x2 half-tiles) are on even coords, unobstructed, and have an open exit
    const checkSpawn = (label: string, sp: { col: number; row: number }) => {
      assert.equal(sp.col % 2, 0, `${label} col must be even`);
      assert.equal(sp.row % 2, 0, `${label} row must be even`);
      const x = sp.col * HALF_TILE_SIZE;
      const y = sp.row * HALF_TILE_SIZE;
      assert.equal(
        map.canTankOccupy(x, y, 32, 32, null),
        true,
        `${label} must be unobstructed`,
      );
      const hasExit =
        map.canTankOccupy(x + HALF_TILE_SIZE, y, 32, 32, null) ||
        map.canTankOccupy(x - HALF_TILE_SIZE, y, 32, 32, null) ||
        map.canTankOccupy(x, y + HALF_TILE_SIZE, 32, 32, null) ||
        map.canTankOccupy(x, y - HALF_TILE_SIZE, 32, 32, null);
      assert.equal(hasExit, true, `${label} must have at least one unobstructed exit`);
    };

    for (const pid of [1, 2] as const) {
      checkSpawn(`Level ${level.id} player ${pid} spawn`, level.playerSpawns[pid]);
    }
    for (const [i, sp] of level.enemySpawns.entries()) {
      checkSpawn(`Level ${level.id} enemy spawn #${i} (${sp.col},${sp.row})`, sp);
    }

    // Verify all 7 enemy classes appear in the stage wave (including right in the opening 7)
    const allEnemyClasses = [
      'STANDARD',
      'RAPID',
      'ASSAULT',
      'FLAME',
      'DEMOLITION',
      'ARMOR_PIERCING',
      'MINELAYER',
    ] as const;
    const openingSeven = new Set(level.enemyWave.slice(0, 7).map((e) => e.enemyType));
    for (const cls of allEnemyClasses) {
      assert.ok(
        openingSeven.has(cls),
        `Level ${level.id} opening wave should showcase enemy class ${cls}`,
      );
    }

    // Verify exact GDD v1.3 7-class armor tiers: STANDARD 0, RAPID 1, ASSAULT 2, MINELAYER 2, FLAME 3, DEMOLITION 4, ARMOR_PIERCING 5
    const expectedArmor: Record<string, number> = {
      STANDARD: 0,
      RAPID: 1,
      ASSAULT: 2,
      MINELAYER: 2,
      FLAME: 3,
      DEMOLITION: 4,
      ARMOR_PIERCING: 5,
    };
    for (const entry of level.enemyWave) {
      assert.equal(
        entry.shield,
        expectedArmor[entry.enemyType],
        `Level ${level.id} enemy ${entry.enemyType} must have exact GDD v1.3 armor ${expectedArmor[entry.enemyType]}`,
      );
    }

    // Same-class enemies should vary colorVariant across the wave
    const standardColors = new Set(
      level.enemyWave
        .filter((e) => e.enemyType === 'STANDARD')
        .map((e) => e.colorVariant ?? 0),
    );
    assert.ok(standardColors.size >= 3, 'Same enemy class should have multiple color variants');
  }

  // Verify strict GDD v1.3 enemy speed ordering:
  // RAPID (1.42x) > ASSAULT (1.20x) > STANDARD (1.00x) > MINELAYER (0.95x) > FLAME (0.76x) > DEMOLITION (0.62x) > ARMOR_PIERCING (0.50x)
  const speedOf = (
    enemyType:
      | 'STANDARD'
      | 'RAPID'
      | 'ASSAULT'
      | 'FLAME'
      | 'DEMOLITION'
      | 'ARMOR_PIERCING'
      | 'MINELAYER',
  ) => new Tank({ id: `e_${enemyType}`, team: 'ENEMY', enemyType, x: 0, y: 0 }).getMoveSpeed();
  assert.ok(speedOf('RAPID') > speedOf('ASSAULT'));
  assert.ok(speedOf('ASSAULT') > speedOf('STANDARD'));
  assert.ok(speedOf('STANDARD') > speedOf('MINELAYER'));
  assert.ok(speedOf('MINELAYER') > speedOf('FLAME'));
  assert.ok(speedOf('FLAME') > speedOf('DEMOLITION'));
  assert.ok(speedOf('DEMOLITION') > speedOf('ARMOR_PIERCING'));
});

test('GDD v1.3 weapon config invariants: primary never breaks steel & 5 secondary weapon caps/rules', () => {
  assert.equal(PRIMARY_WEAPON_LEVELS.length, 4);
  for (const cfg of PRIMARY_WEAPON_LEVELS) {
    assert.equal(cfg.canBreakSteel, false);
  }
  assert.equal(PRIMARY_WEAPON_LEVELS[0].maxActiveBullets, 3);
  assert.equal(PRIMARY_WEAPON_LEVELS[1].maxActiveBullets, 4);
  assert.equal(PRIMARY_WEAPON_LEVELS[2].maxActiveBullets, 5);
  assert.equal(PRIMARY_WEAPON_LEVELS[3].maxActiveBullets, 6);

  assert.equal(SECONDARY_WEAPON_CONFIGS.MACHINE_GUN.maxAmmo, 250);
  assert.equal(SECONDARY_WEAPON_CONFIGS.MACHINE_GUN.damage, 0.5);
  assert.equal(SECONDARY_WEAPON_CONFIGS.MACHINE_GUN.canBreakSteel, false);

  assert.equal(SECONDARY_WEAPON_CONFIGS.AP_SHELL.maxAmmo, 30);
  assert.equal(SECONDARY_WEAPON_CONFIGS.AP_SHELL.instantKill, true);
  assert.equal(SECONDARY_WEAPON_CONFIGS.AP_SHELL.canBreakSteel, true);

  assert.equal(SECONDARY_WEAPON_CONFIGS.HE_SHELL.maxAmmo, 60);
  assert.equal(SECONDARY_WEAPON_CONFIGS.HE_SHELL.damage, 4);
  assert.equal(SECONDARY_WEAPON_CONFIGS.HE_SHELL.canBreakSteel, false);

  assert.equal(SECONDARY_WEAPON_CONFIGS.FLAME_SHELL.maxAmmo, 100);
  assert.equal(SECONDARY_WEAPON_CONFIGS.FLAME_SHELL.damage, 1);

  assert.equal(SECONDARY_WEAPON_CONFIGS.MINE.maxAmmo, 50);
  assert.equal(SECONDARY_WEAPON_CONFIGS.MINE.damage, 2);
  assert.equal(SECONDARY_WEAPON_CONFIGS.MINE.canBreakBrick, false);
  assert.equal(SECONDARY_WEAPON_CONFIGS.MINE.canBreakSteel, false);
});

test('Half-tile alignment & corner-assist snapping prevents doorway snagging', () => {
  // Corridor with brick walls leaving a 2-half-tile doorway at cols 4..5
  const grid = [
    'BBBB..BBBB',
    'BBBB..BBBB',
    '..........',
    '..........',
    '..........',
    '..........',
  ];
  const map = TileMap.fromGrid(grid);

  // Place tank 5px right of doorway x = 4 * 16 = 64 (within 7.2px corner-assist tolerance)
  const doorwayX = 4 * HALF_TILE_SIZE;
  const offset = 5;
  assert.ok(offset <= CORNER_ASSIST_PX);

  const tank = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: doorwayX + offset,
    y: 2 * HALF_TILE_SIZE,
    direction: 'RIGHT',
  });

  // Turn UP into the narrow doorway -> corner-assist snaps x to 64 and advances UP
  const res = moveTank(tank, 'UP', FIXED_DT, map, [tank]);
  assert.equal(tank.x, doorwayX, 'Corner-assist should snap x to half-tile line');
  assert.ok(tank.y < 2 * HALF_TILE_SIZE, 'Tank should smoothly enter doorway');
  assert.equal(res.blocked, false);
});

test('Terrain rules: 1HP brick, 3HP reinforced brick, steel immune to Lv3 primary, energy unbreakable', () => {
  const grid = [
    '..........',
    '..B.R.S.E.',
    '..........',
    '..........',
  ];
  const map = TileMap.fromGrid(grid);

  // 1. Normal Brick: fine-grained sub-quadrant chipping (2 primary shots to clear 16x16 half-tile)
  assert.equal(map.isTankPassableCell(2, 1, null), false);
  const brickHit1 = map.applyProjectileHitToCell(2, 1, 'PRIMARY', 1, { direction: 'UP' });
  assert.equal(brickHit1.outcome, 'DAMAGED');
  assert.equal(map.getCell(2, 1)?.type, 'BRICK');
  assert.equal(map.getCell(2, 1)?.subMask, 0b0011, '1st UP hit chips bottom half, leaving top half intact');
  assert.equal(map.isTankPassableCell(2, 1, null), false, 'Chipped half-brick STILL blocks tank movement!');
  const brickHit2 = map.applyProjectileHitToCell(2, 1, 'PRIMARY', 1, { direction: 'UP' });
  assert.equal(brickHit2.outcome, 'DESTROYED');
  assert.equal(map.getCell(2, 1)?.type, 'EMPTY');

  // 2. Reinforced Brick (3 HP) takes 3 primary shots
  assert.equal(map.getCell(4, 1)?.hp, 3);
  const r1 = map.applyProjectileHitToCell(4, 1, 'PRIMARY', 1);
  assert.equal(r1.outcome, 'DAMAGED');
  assert.equal(r1.remainingHp, 2);
  const r2 = map.applyProjectileHitToCell(4, 1, 'PRIMARY', 1);
  assert.equal(r2.outcome, 'DAMAGED');
  assert.equal(r2.remainingHp, 1);
  const r3 = map.applyProjectileHitToCell(4, 1, 'PRIMARY', 1);
  assert.equal(r3.outcome, 'DESTROYED');
  assert.equal(map.getCell(4, 1)?.type, 'EMPTY');

  // 3. Steel Wall: Lv3 Primary NEVER destroys steel (even through CombatSystem)
  const combat = new CombatSystem();
  const events = new EventQueue();
  const base = new BaseEagle(0, 0);
  const shooter = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 5 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    direction: 'UP',
    primaryLevel: 3, // Max Lv3 primary!
  });
  const projectiles: Projectile[] = [];
  const shot = combat.tryFirePrimary(shooter, projectiles, events);
  assert.ok(shot);
  assert.equal(shot.powerLevel, 3);

  for (let i = 0; i < 20; i++) {
    combat.stepProjectiles(FIXED_DT, projectiles, map, base, [shooter], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(map.getCell(6, 1)?.type, 'STEEL', 'Lv3 primary MUST NOT break steel');
  const bouncedEvents = events.consume().filter((e) => e.type === 'BULLET_BOUNCED');
  assert.ok(bouncedEvents.length > 0, 'Steel hit should emit BULLET_BOUNCED');

  // Steel is NOT breakable by HE_SHELL, and IS breakable ONLY by AP_SHELL (GDD v1.3)
  assert.equal(map.applyProjectileHitToCell(6, 1, 'HE_SHELL', 3).outcome, 'BOUNCED');
  assert.equal(map.getCell(6, 1)?.type, 'STEEL');
  const apSteel = map.applyProjectileHitToCell(6, 1, 'AP_SHELL', 2);
  assert.equal(apSteel.outcome, 'DESTROYED');
  assert.equal(map.getCell(6, 1)?.type, 'EMPTY');

  // 4. Energy Wall: absolutely unbreakable even by AP_SHELL & HE_SHELL
  assert.equal(map.applyProjectileHitToCell(8, 1, 'PRIMARY', 1).outcome, 'BOUNCED');
  assert.equal(map.applyProjectileHitToCell(8, 1, 'AP_SHELL', 2).outcome, 'BOUNCED');
  assert.equal(map.applyProjectileHitToCell(8, 1, 'HE_SHELL', 3).outcome, 'BOUNCED');
  assert.equal(map.getCell(8, 1)?.type, 'ENERGY_WALL');
});

test('Terrain rules: River blocks tank (unless AMPHIBIOUS) while bullets fly over; Forest & Scorched Forest', () => {
  const grid = [
    '..........',
    '..........',
    'WWFF......',
    'WWFF......',
    '..........',
    '..........',
  ];
  const map = TileMap.fromGrid(grid);

  // Tank without amphibious gear is blocked by river
  const tank = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 0,
    y: 4 * HALF_TILE_SIZE,
    direction: 'UP',
  });
  const blockedRes = moveTank(tank, 'UP', FIXED_DT, map, [tank]);
  assert.equal(blockedRes.blocked, true);
  assert.equal(tank.y, 4 * HALF_TILE_SIZE);

  // Bullets fly freely over river
  assert.equal(map.doesCellBlockBullet(0, 2), false);

  // Equip AMPHIBIOUS -> can drive directly onto river
  tank.equipment = 'AMPHIBIOUS';
  const passRes = moveTank(tank, 'UP', FIXED_DT, map, [tank]);
  assert.equal(passRes.blocked, false);
  assert.ok(tank.y < 4 * HALF_TILE_SIZE);

  // Forest is passable, bullets pass, and sets inForest = true; scorched forest sets inForest = false
  const forestTank = new Tank({
    id: 'p2',
    team: 'PLAYER',
    playerId: 2,
    x: 2 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    direction: 'UP',
  });
  moveTank(forestTank, null, FIXED_DT, map, [forestTank]);
  assert.equal(forestTank.inForest, true);
  assert.equal(map.doesCellBlockBullet(2, 2), false);

  // Scorch the 2x2 forest patch -> becomes SCORCHED_FOREST, walkable, inForest = false
  for (let r = 2; r <= 3; r++) {
    for (let c = 2; c <= 3; c++) {
      assert.equal(map.scorchForestCell(c, r), true);
      assert.equal(map.getCell(c, r)?.type, 'SCORCHED_FOREST');
    }
  }
  moveTank(forestTank, null, FIXED_DT, map, [forestTank]);
  assert.equal(forestTank.inForest, false);
});

test('Terrain rules: Snow causes inertia slide on key release, eliminated by SNOW_TREADS', () => {
  const grid = Array.from({ length: 6 }, () => 'IIIIIIIIII');
  const map = TileMap.fromGrid(grid);

  // Without SNOW_TREADS
  const slider = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 16,
    y: 16,
    direction: 'RIGHT',
  });

  // Drive right on snow for 10 ticks
  for (let i = 0; i < 10; i++) {
    moveTank(slider, 'RIGHT', FIXED_DT, map, [slider]);
  }
  const releaseX = slider.x;

  // Release movement key -> should continue sliding forward
  moveTank(slider, null, FIXED_DT, map, [slider]);
  assert.equal(slider.sliding, true);
  assert.ok(slider.x > releaseX, 'Tank without snow treads should slide on snow');

  for (let i = 0; i < 60; i++) {
    moveTank(slider, null, FIXED_DT, map, [slider]);
  }
  const totalSlide = slider.x - releaseX;
  assert.ok(
    Math.abs(totalSlide - SNOW_SLIDE_DISTANCE_PX) < 1.0,
    `Expected slide distance ~${SNOW_SLIDE_DISTANCE_PX}px, got ${totalSlide}px`,
  );
  assert.equal(slider.sliding, false);

  // With SNOW_TREADS -> immediate stop, zero slide
  const gripped = new Tank({
    id: 'p2',
    team: 'PLAYER',
    playerId: 2,
    x: 16,
    y: 16,
    direction: 'RIGHT',
    equipment: 'SNOW_TREADS',
  });
  for (let i = 0; i < 10; i++) {
    moveTank(gripped, 'RIGHT', FIXED_DT, map, [gripped]);
  }
  const gripReleaseX = gripped.x;
  moveTank(gripped, null, FIXED_DT, map, [gripped]);
  assert.equal(gripped.sliding, false);
  assert.equal(gripped.x, gripReleaseX, 'Tank with SNOW_TREADS must not slide');
});

test('Primary weapon Lv0..Lv3 progressive continuous fire & NO mid-air bullet cancellation', () => {
  const combat = new CombatSystem();
  const events = new EventQueue();
  const map = TileMap.fromGrid(Array.from({ length: 12 }, () => '.'.repeat(12)));
  const base = new BaseEagle(0, 0);

  const p1 = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE,
    y: 9 * HALF_TILE_SIZE,
    direction: 'UP',
    primaryLevel: 0,
  });

  const projectiles: Projectile[] = [];
  for (let i = 0; i < 3; i++) {
    p1.fireCooldown = 0;
    assert.ok(combat.tryFirePrimary(p1, projectiles, events), `Lv0 allows bullet #${i + 1}`);
  }
  p1.fireCooldown = 0;
  assert.equal(
    combat.tryFirePrimary(p1, projectiles, events),
    null,
    'Lv0 primary caps at 3 active bullets',
  );

  // Upgrade to Lv2 -> allows up to 5 active bullets simultaneously
  p1.primaryLevel = 2;
  for (let i = 0; i < 2; i++) {
    p1.fireCooldown = 0;
    assert.ok(combat.tryFirePrimary(p1, projectiles, events));
  }
  p1.fireCooldown = 0;
  assert.equal(
    combat.tryFirePrimary(p1, projectiles, events),
    null,
    'Lv2 primary caps at 5 active bullets',
  );

  // M4 rule: opposing bullets pass cleanly past each other (NO mid-air cancellation)
  const duelProjectiles: Projectile[] = [
    new Projectile({
      id: 'pb',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'PRIMARY',
      x: 80,
      y: 100,
      direction: 'UP',
      speed: 240,
      damage: 1,
      powerLevel: 0,
    }),
    new Projectile({
      id: 'eb',
      ownerId: 'e1',
      ownerTeam: 'ENEMY',
      ownerPlayerId: null,
      kind: 'PRIMARY',
      x: 80,
      y: 80,
      direction: 'DOWN',
      speed: 240,
      damage: 1,
      powerLevel: 0,
    }),
  ];

  events.clear();
  for (let i = 0; i < 10; i++) {
    combat.stepProjectiles(FIXED_DT, duelProjectiles, map, base, [], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(duelProjectiles.length, 2, 'Opposing bullets must NOT cancel each other mid-air');
  assert.equal(
    events.consume().some((e) => e.type === 'BULLET_CANCELLED'),
    false,
    'No BULLET_CANCELLED emitted when opposing shells pass each other',
  );
});

test('1P/2P simultaneous control, tank non-overlap, and NO bullet friendly fire', () => {
  const level = makeTestLevel({
    playerSpawns: {
      1: { col: 4, row: 10 },
      2: { col: 8, row: 10 },
    },
    enemyWave: [{ enemyType: 'STANDARD' }],
  });

  const engine = new GameEngine({
    levels: [level],
    mode: '2P',
    autoStart: true,
  });

  const [p1, p2] = engine.getPlayers();
  assert.ok(p1 && p2, '2P mode should spawn both players');

  // Clear spawn invulnerability to prove friendly fire is truly disabled (not masked by invulnerability)
  p1.invulnerableTimer = 0;
  p2.invulnerableTimer = 0;
  p1.shield = 0;
  p2.shield = 0;

  const p1StartY = p1.y;
  const p2StartX = p2.x;

  // Simultaneous control: 1P moves UP, 2P moves RIGHT
  const inputs: GameInputs = {
    1: { direction: 'UP', firePrimary: false, fireSecondary: false },
    2: { direction: 'RIGHT', firePrimary: false, fireSecondary: false },
  };
  for (let i = 0; i < 5; i++) {
    engine.stepFixed(inputs);
  }
  assert.ok(p1.y < p1StartY, '1P moved simultaneously');
  assert.ok(p2.x > p2StartX, '2P moved simultaneously');

  // Position 1P right next to 2P on same row: test non-overlap AND no friendly bullet damage
  p1.x = 4 * HALF_TILE_SIZE;
  p1.y = 8 * HALF_TILE_SIZE;
  p2.x = 6 * HALF_TILE_SIZE; // immediately touching 1P's right edge (64 + 32 = 96)
  p2.y = 8 * HALF_TILE_SIZE;

  engine.stepFixed({
    1: { direction: 'RIGHT', firePrimary: true, fireSecondary: false },
    2: { direction: null, firePrimary: false, fireSecondary: false },
  });
  assert.equal(p1.x, 4 * HALF_TILE_SIZE, '1P must be blocked from overlapping 2P');

  // Let 1P's bullet fly across 2P
  for (let i = 0; i < 20; i++) {
    engine.stepFixed({});
  }
  assert.equal(p2.alive, true, '2P must NOT be damaged by 1P primary bullet');
});

test('Shield + 1-hit body model, invulnerability, and GDD 5.5 respawn penalty', () => {
  const combat = new CombatSystem();
  const events = new EventQueue();
  const map = TileMap.fromGrid(Array.from({ length: 10 }, () => '.'.repeat(10)));
  const base = new BaseEagle(0, 0);

  const player = new Tank({
    id: 'player_1',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    direction: 'UP',
    shield: 2,
    invulnerableTimer: 2.0,
    primaryLevel: 2,
    speedLevel: 2,
    secondary: { type: 'AP_SHELL', ammo: 15, maxAmmo: 30 },
    equipment: 'AMPHIBIOUS',
  });

  const fireEnemyBulletAtPlayer = () => {
    const bullets: Projectile[] = [
      new Projectile({
        id: `eb_${Math.random()}`,
        ownerId: 'enemy_1',
        ownerTeam: 'ENEMY',
        ownerPlayerId: null,
        kind: 'PRIMARY',
        x: player.x + 16,
        y: player.y - 6,
        direction: 'DOWN',
        speed: 300,
        damage: 1,
        powerLevel: 0,
      }),
    ];
    for (let i = 0; i < 6; i++) {
      combat.stepProjectiles(FIXED_DT, bullets, map, base, [player], events, {
        friendlyFireBullets: false,
      });
    }
  };

  // 1. Invulnerable -> immune, equipment & shield untouched
  fireEnemyBulletAtPlayer();
  assert.equal(player.alive, true);
  assert.equal(player.equipment, 'AMPHIBIOUS');
  assert.equal(player.shield, 2);

  // 2. Expire invulnerability -> 1st hit pops equipment shield off, leaving armor bars untouched!
  player.invulnerableTimer = 0;
  events.clear();
  fireEnemyBulletAtPlayer();
  assert.equal(player.alive, true);
  assert.equal(player.equipment, null);
  assert.equal(player.shield, 2);
  assert.ok(events.consume().some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'AMPHIBIOUS'));

  // 3. 2nd hit reduces shield 2 -> 1
  events.clear();
  fireEnemyBulletAtPlayer();
  assert.equal(player.alive, true);
  assert.equal(player.shield, 1);
  assert.ok(events.consume().some((e) => e.type === 'TANK_SHIELD_HIT'));

  // 4. 3rd hit reduces shield 1 -> 0
  fireEnemyBulletAtPlayer();
  assert.equal(player.alive, true);
  assert.equal(player.shield, 0);

  // 5. 4th hit at shield 0 -> 1-hit fatal body kill
  events.clear();
  fireEnemyBulletAtPlayer();
  assert.equal(player.alive, false);
  assert.ok(events.consume().some((e) => e.type === 'TANK_DESTROYED'));

  // 6. Respawn applies GDD 5.5 penalty
  player.equipment = 'AMPHIBIOUS';
  const dropped = player.respawnAtOrigin();
  assert.equal(dropped, 'AMPHIBIOUS');
  assert.equal(player.equipment, null);
  assert.equal(player.primaryLevel, 1);
  assert.equal(player.speedLevel, 1);
  assert.equal(player.secondary?.ammo, 7); // Math.floor(15 / 2)
  assert.ok(player.invulnerableTimer > 0);
});

test('Multi-life Base Eagle loses lives with 3s grace invuln and triggers GAME_OVER on final life', () => {
  const level = makeTestLevel({
    playerSpawns: {
      1: { col: 7, row: 11 }, // directly above Base Eagle at (7,14)
      2: { col: 11, row: 14 },
    },
    enemyWave: [{ enemyType: 'STANDARD' }],
  });

  const engine = new GameEngine({
    levels: [level],
    mode: '1P',
    autoStart: true,
  });

  const [p1] = engine.getPlayers();
  const base = engine.getBase();
  assert.equal(base.lives, 3, 'Base Eagle starts with 3 persistent lives');
  p1.direction = 'DOWN';
  engine.consumeEvents();

  // First hit drops base lives 3 -> 2, triggers grace invulnerability, game continues
  engine.stepFixed({
    1: { direction: 'DOWN', firePrimary: true, fireSecondary: false },
  });
  for (let i = 0; i < 30 && base.lives === 3; i++) {
    engine.stepFixed({});
  }
  assert.equal(base.lives, 2);
  assert.equal(base.alive, true);
  assert.ok(base.invulnerableTimer > 0);
  assert.equal(engine.getStatus(), 'PLAYING');
  assert.ok(engine.consumeEvents().some((e) => e.type === 'BASE_LIFE_LOST' && e.remainingLives === 2));
  // LIFE_LOST also repairs the protective grey reinforced brick enclosure around the Eagle!
  assert.equal(engine.getTileMap().getCell(7, 13)?.type, 'REINFORCED_BRICK');

  // Reduce to final life, clear grace invuln & top defense -> fatal hit triggers GAME_OVER
  base.lives = 1;
  base.invulnerableTimer = 0;
  engine.getTileMap().setCell(7, 12, 'EMPTY');
  engine.getTileMap().setCell(8, 12, 'EMPTY');
  engine.getTileMap().setCell(7, 13, 'EMPTY');
  engine.getTileMap().setCell(8, 13, 'EMPTY');
  p1.fireCooldown = 0;
  engine.stepFixed({
    1: { direction: 'DOWN', firePrimary: true, fireSecondary: false },
  });

  for (let i = 0; i < 30 && engine.getStatus() === 'PLAYING'; i++) {
    engine.stepFixed({});
  }

  const snap = engine.getSnapshot();
  const evs = engine.consumeEvents();
  assert.equal(snap.base.alive, false);
  assert.equal(snap.base.lives, 0);
  assert.equal(snap.status, 'GAME_OVER');
  assert.equal(snap.gameOverReason, 'BASE_DESTROYED');
  assert.ok(evs.some((e) => e.type === 'BASE_DESTROYED'));
  assert.ok(evs.some((e) => e.type === 'GAME_OVER' && e.reason === 'BASE_DESTROYED'));
});

test('Pause/resume freezes simulation and eliminating all enemies triggers STAGE_CLEAR', () => {
  const level = makeTestLevel({
    enemyWave: [{ enemyType: 'STANDARD' }],
    enemySpawns: [{ col: 7, row: 2 }],
    playerSpawns: {
      1: { col: 7, row: 8 },
      2: { col: 11, row: 14 },
    },
  });

  const engine = new GameEngine({
    levels: [level],
    mode: '1P',
    autoStart: true,
  });

  // Pause should prevent ticks from advancing
  engine.pause();
  assert.equal(engine.getStatus(), 'PAUSED');
  const tickBefore = engine.getSnapshot().tick;
  engine.step(0.5, {});
  assert.equal(engine.getSnapshot().tick, tickBefore);
  engine.resume();
  assert.equal(engine.getStatus(), 'PLAYING');

  // Step until the single enemy spawns
  for (let i = 0; i < 30 && engine.getEnemies().length === 0; i++) {
    engine.stepFixed({});
  }
  assert.equal(engine.getEnemies().length, 1);

  // Align player directly below enemy and destroy it
  const [p1] = engine.getPlayers();
  const [enemy] = engine.getEnemies();
  enemy.invulnerableTimer = 0;
  p1.x = enemy.x;
  p1.y = enemy.y + 48;
  p1.direction = 'UP';

  engine.stepFixed({
    1: { direction: 'UP', firePrimary: true, fireSecondary: false },
  });
  for (let i = 0; i < 30 && engine.getStatus() === 'PLAYING'; i++) {
    engine.stepFixed({});
  }

  const snap = engine.getSnapshot();
  assert.equal(snap.status, 'STAGE_CLEAR');
  assert.equal(snap.enemiesAlive, 0);
  assert.equal(snap.remainingEnemySpawns, 0);
  assert.ok(snap.score[1] > 0);
});

test('2P mode continues when 1P runs out of lives and ends only when both players are eliminated', () => {
  const level = makeTestLevel({
    playerSpawns: {
      1: { col: 3, row: 12 },
      2: { col: 11, row: 12 },
    },
    enemySpawns: [{ col: 3, row: 0 }],
    enemyWave: [{ enemyType: 'STANDARD' }],
  });

  const engine = new GameEngine({
    levels: [level],
    mode: '2P',
    autoStart: true,
  });

  const [p1, p2] = engine.getPlayers();
  p1.lives = 1;
  p1.invulnerableTimer = 0;
  p1.shield = 0;
  p2.lives = 1;
  p2.invulnerableTimer = 0;
  p2.shield = 0;

  // Step until enemy spawns
  for (let i = 0; i < 30 && engine.getEnemies().length === 0; i++) {
    engine.stepFixed({});
  }
  const [enemy] = engine.getEnemies();
  assert.ok(enemy);

  // Place enemy directly above 1P and fire to eliminate 1P's final life
  enemy.x = p1.x;
  enemy.y = p1.y - 48;
  enemy.direction = 'DOWN';
  enemy.aiTurnTimer = 10;
  enemy.aiFireTimer = 0;
  enemy.fireCooldown = 0;

  for (let i = 0; i < 30 && p1.alive; i++) {
    engine.stepFixed({});
  }
  assert.equal(p1.alive, false);
  assert.equal(p1.lives, 0);
  assert.equal(
    engine.getStatus(),
    'PLAYING',
    '2P game must continue while 2P still has lives',
  );

  // Now eliminate 2P's final life -> GAME_OVER (PLAYERS_ELIMINATED)
  enemy.x = p2.x;
  enemy.y = p2.y - 48;
  enemy.direction = 'DOWN';
  enemy.aiTurnTimer = 10;
  enemy.aiFireTimer = 0;
  enemy.fireCooldown = 0;

  for (let i = 0; i < 40 && engine.getStatus() === 'PLAYING'; i++) {
    engine.stepFixed({});
  }
  assert.equal(p2.alive, false);
  assert.equal(p2.lives, 0);
  const snap = engine.getSnapshot();
  assert.equal(snap.status, 'GAME_OVER');
  assert.equal(snap.gameOverReason, 'PLAYERS_ELIMINATED');
});

test('Corner-assist vertical-to-horizontal snapping and fixed-timestep accumulator', () => {
  const grid = [
    'BBBBBBBBBB',
    'BBBBBBBBBB',
    '..........',
    '..........',
    'BBBBBBBBBB',
    'BBBBBBBBBB',
  ];
  const map = TileMap.fromGrid(grid);

  // Tank is 5px below the horizontal lane y = 2 * 16 = 32 (within 7.2px tolerance)
  const laneY = 2 * HALF_TILE_SIZE;
  const tank = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 2 * HALF_TILE_SIZE,
    y: laneY + 5,
    direction: 'UP',
  });
  // Ensure open corridor at x=32..64 isn't blocked when starting slightly off-grid
  map.setCell(2, 4, 'EMPTY');
  map.setCell(3, 4, 'EMPTY');

  const res = moveTank(tank, 'RIGHT', FIXED_DT, map, [tank]);
  assert.equal(tank.y, laneY, 'Vertical-to-horizontal turn should snap y to half-tile line');
  assert.ok(tank.x > 2 * HALF_TILE_SIZE);
  assert.equal(res.blocked, false);

  // Fixed-timestep accumulator test: 0.05s = 3 ticks at 60Hz
  const engine = new GameEngine({
    levels: [makeTestLevel()],
    mode: '1P',
    autoStart: true,
  });
  engine.step(FIXED_DT * 3 + 0.001, {});
  assert.equal(engine.getSnapshot().tick, 3);
});

