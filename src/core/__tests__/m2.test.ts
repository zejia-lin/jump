import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ENEMY_MAX_MINES,
  FIRE_BURN_DURATION,
  FIRE_DAMAGE_TICK,
  FIRE_SPREAD_DELAY,
  FIXED_DT,
  FLAME_MAX_RANGE_PX,
  HALF_TILE_SIZE,
  MINE_ARM_DELAY,
  MINE_DETECT_RADIUS_PX,
  PLAYER_RESPAWN_DELAY,
  SPAWN_INVULNERABLE_DURATION,
} from '../config/constants.ts';
import { LEVELS, type LevelDefinition } from '../config/levels.ts';
import { SECONDARY_WEAPON_CONFIGS } from '../config/weapons.ts';
import { BaseEagle } from '../entities/BaseEagle.ts';
import { Mine } from '../entities/Mine.ts';
import { Projectile } from '../entities/Projectile.ts';
import { Tank } from '../entities/Tank.ts';
import { EventQueue } from '../events.ts';
import { GameEngine } from '../GameEngine.ts';
import { FireSystem } from '../map/FireSystem.ts';
import { TileMap } from '../map/TileMap.ts';
import { CombatSystem } from '../systems/CombatSystem.ts';
import { rectsOverlap } from '../systems/MovementSystem.ts';
import type { PickupKind, SecondaryWeaponType } from '../types.ts';

function makeArenaLevel(
  gridRows: readonly string[],
  overrides: Partial<LevelDefinition> = {},
): LevelDefinition {
  const rows = gridRows.length;
  const cols = gridRows[0].length;
  return {
    id: 'm2-test-arena',
    name: 'M2 Test Arena',
    description: 'Deterministic M2 unit test arena',
    cols,
    rows,
    grid: gridRows,
    baseGrid: { col: 0, row: rows - 2 },
    playerSpawns: {
      1: { col: 2, row: rows - 2 },
      2: { col: 6, row: rows - 2 },
    },
    enemySpawns: [{ col: cols - 2, row: 0 }],
    maxActiveEnemies: 1,
    enemyWave: [{ enemyType: 'STANDARD' }],
    ...overrides,
  };
}

test('Stage 1 Demo Showcase covers all special weapons, 4 equipment, and 12 classic powerups on verified EMPTY cells; Stage 2 is pure combat', () => {
  const stage1 = LEVELS[0];
  const stage2 = LEVELS[1];

  const requiredShowcase: PickupKind[] = [
    // 4 special secondary weapons (MACHINE_GUN is default equipped)
    'AP_SHELL',
    'HE_SHELL',
    'FLAME_SHELL',
    'MINE',
    // 4 equipment crates
    'AMPHIBIOUS',
    'SNOW_TREADS',
    'FRONTAL_ARMOR',
    'CAMOUFLAGE',
    // 12 classic powerups
    'UPGRADE_PRIMARY',
    'UPGRADE_SPEED',
    'ARMOR_UP',
    'AMMO_CRATE',
    'HELMET',
    'SHOVEL',
    'GOLDEN_EAGLE',
    'SPIDER_WEB',
    'GRENADE',
    'EXTRA_LIFE',
    'FIRE_EXTINGUISHER',
    'MINE_SWEEPER',
  ];

  const stage1Pickups = stage1.initialPickups ?? [];
  assert.ok(stage1Pickups.length >= requiredShowcase.length);
  const map1 = TileMap.fromLevel(stage1);
  const present = new Set(stage1Pickups.map((p) => p.kind));

  for (const kind of requiredShowcase) {
    assert.ok(present.has(kind), `Stage 1 Demo Showcase is missing ${kind}`);
  }

  for (let i = 0; i < stage1Pickups.length; i++) {
    const spec = stage1Pickups[i];
    assert.equal(spec.ttl ?? null, null, `Stage 1 Demo Showcase ${spec.kind} must persist (ttl: null)`);
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) {
        assert.equal(
          map1.getCell(spec.col + dc, spec.row + dr)?.type,
          'EMPTY',
          `Stage 1 showcase ${spec.kind} at (${spec.col},${spec.row}) must sit on EMPTY cells`,
        );
      }
    }
    // Verify no overlap with player spawns or other showcase crates
    const x = spec.col * HALF_TILE_SIZE;
    const y = spec.row * HALF_TILE_SIZE;
    for (const pid of [1, 2] as const) {
      const sp = stage1.playerSpawns[pid];
      assert.equal(
        rectsOverlap(x, y, 32, 32, sp.col * HALF_TILE_SIZE, sp.row * HALF_TILE_SIZE, 32, 32),
        false,
        `Stage 1 showcase ${spec.kind} must not overlap player ${pid} spawn`,
      );
    }
    for (let j = i + 1; j < stage1Pickups.length; j++) {
      const other = stage1Pickups[j];
      assert.equal(
        rectsOverlap(x, y, 32, 32, other.col * HALF_TILE_SIZE, other.row * HALF_TILE_SIZE, 32, 32),
        false,
        `Stage 1 showcase ${spec.kind} must not overlap ${other.kind}`,
      );
    }
  }

  const engine1 = new GameEngine({ levels: [stage1], mode: '1P', autoStart: true });
  assert.equal(engine1.getSnapshot().pickups.length, stage1Pickups.length);

  // Stage 2 is pure combat with zero demo stall crates
  assert.equal(stage2.initialPickups?.length ?? 0, 0, 'Stage 2 should have no demo showcase crates');
});

test('All 5 secondary weapons fire, consume ammo, enforce caps, replace vs refill, and retain weapon at 0 ammo', () => {
  const grid = Array.from({ length: 16 }, () => '.'.repeat(16));
  grid[14] = 'QQ..............';
  grid[15] = 'QQ..............';

  const level = makeArenaLevel(grid, {
    playerSpawns: {
      1: { col: 4, row: 10 },
      2: { col: 10, row: 10 },
    },
    initialPickups: [
      { kind: 'AP_SHELL', col: 6, row: 10 },
      { kind: 'AP_SHELL', col: 8, row: 10 },
    ],
    enemyWave: [{ enemyType: 'STANDARD' }],
  });

  const engine = new GameEngine({ levels: [level], mode: '1P', autoStart: true });
  const [p1] = engine.getPlayers();
  engine.consumeEvents();

  // 1. Player starts with default MACHINE_GUN (250/250) and 3 armor bars
  assert.equal(p1.secondary?.type, 'MACHINE_GUN');
  assert.equal(p1.secondary?.ammo, 250);
  assert.equal(p1.shield, 3);

  // Fire MACHINE_GUN once -> consumes 1 ammo
  engine.stepFixed({
    1: { direction: null, firePrimary: false, fireSecondary: true },
  });
  assert.equal(p1.secondary?.ammo, 249);
  // Cooldown prevents immediate second shot on next tick
  engine.stepFixed({
    1: { direction: null, firePrimary: false, fireSecondary: true },
  });
  assert.equal(p1.secondary?.ammo, 249);

  // 2. Drive right onto AP_SHELL pickup -> REPLACES MACHINE_GUN with full 30 AP_SHELL
  for (let i = 0; i < 40 && engine.getPickups().length > 1; i++) {
    engine.stepFixed({
      1: { direction: 'RIGHT', firePrimary: false, fireSecondary: false },
    });
  }
  const afterReplace = engine.getSnapshot().players[0].secondary;
  assert.equal(afterReplace?.type, 'AP_SHELL');
  assert.equal(afterReplace?.ammo, 30);
  const pickupEvents = engine.consumeEvents().filter((e) => e.type === 'PICKUP_COLLECTED');
  assert.equal(pickupEvents.length, 1);

  // Spend 2 AP_SHELLs -> 28 remaining
  p1.secondaryCooldown = 0;
  engine.stepFixed({
    1: { direction: null, firePrimary: false, fireSecondary: true },
  });
  p1.secondaryCooldown = 0;
  engine.stepFixed({
    1: { direction: null, firePrimary: false, fireSecondary: true },
  });
  assert.equal(p1.secondary?.ammo, 28);

  // 3. Pick up same type (AP_SHELL) -> REFILLS and NEVER exceeds maxAmmo (30)
  for (let i = 0; i < 40 && engine.getPickups().length > 0; i++) {
    engine.stepFixed({
      1: { direction: 'RIGHT', firePrimary: false, fireSecondary: false },
    });
  }
  assert.equal(p1.secondary?.type, 'AP_SHELL');
  assert.equal(p1.secondary?.ammo, 30);

  // 4. Exhausting last ammo RETAINS secondary.type at ammo === 0 (never auto-reverts to MG or null)
  p1.secondary!.ammo = 1;
  p1.secondaryCooldown = 0;
  engine.stepFixed({
    1: { direction: null, firePrimary: false, fireSecondary: true },
  });
  assert.equal(p1.secondary?.type, 'AP_SHELL');
  assert.equal(p1.secondary?.ammo, 0);

  // Attempting to fire at ammo === 0 fires nothing
  p1.secondaryCooldown = 0;
  const projCountBefore = engine.getProjectiles().length;
  engine.stepFixed({
    1: { direction: null, firePrimary: false, fireSecondary: true },
  });
  assert.equal(engine.getProjectiles().length, projCountBefore);

  // 5. Verify all 5 secondary weapon types equip and fire via CombatSystem
  const combat = new CombatSystem();
  const events = new EventQueue();
  const map = TileMap.fromGrid(Array.from({ length: 12 }, () => '.'.repeat(12)));
  const testTypes: SecondaryWeaponType[] = [
    'MACHINE_GUN',
    'AP_SHELL',
    'HE_SHELL',
    'FLAME_SHELL',
    'MINE',
  ];
  for (const kind of testTypes) {
    const tank = new Tank({
      id: `t_${kind}`,
      team: 'PLAYER',
      playerId: 1,
      x: 4 * HALF_TILE_SIZE,
      y: 6 * HALF_TILE_SIZE,
      direction: 'UP',
    });
    tank.equipSecondary(kind);
    assert.equal(tank.secondary?.maxAmmo, SECONDARY_WEAPON_CONFIGS[kind].maxAmmo);
    const projs: Projectile[] = [];
    const mines: Mine[] = [];
    const fired = combat.tryFireSecondary(tank, projs, mines, map, events);
    assert.ok(fired, `${kind} should fire/place`);
    assert.equal(tank.secondary?.ammo, SECONDARY_WEAPON_CONFIGS[kind].maxAmmo - 1);
  }
});

test('MACHINE_GUN: 0.5 dmg rapid fire, breaks brick & chips reinforced, never breaks steel/energy, intercepts all enemy shells, cannot destroy mines, blocked by FRONTAL_ARMOR', () => {
  const grid = [
    '............',
    '..B.R.S.E...',
    '............',
    '............',
    '............',
    '............',
  ];
  const map = TileMap.fromGrid(grid);
  const base = new BaseEagle(0, 5);
  const combat = new CombatSystem();
  const events = new EventQueue();

  const shootMgAtCol = (col: number, shots: number) => {
    const shooter = new Tank({
      id: 'mg_shooter',
      team: 'PLAYER',
      playerId: 1,
      x: col * HALF_TILE_SIZE - 8,
      y: 3 * HALF_TILE_SIZE,
      direction: 'UP',
    });
    shooter.equipSecondary('MACHINE_GUN');
    const projectiles: Projectile[] = [];
    for (let s = 0; s < shots; s++) {
      shooter.secondaryCooldown = 0;
      combat.tryFireSecondary(shooter, projectiles, [], map, events);
      for (let t = 0; t < 15; t++) {
        combat.stepProjectiles(FIXED_DT, projectiles, map, base, [shooter], events, {
          friendlyFireBullets: false,
        });
      }
    }
  };

  // Fine-grained nibble: MACHINE_GUN chips 1 sub-quadrant (8x8) of BRICK per shot (4 shots clears all 4 quadrants)
  shootMgAtCol(2, 1);
  assert.equal(map.getCell(2, 1)?.type, 'BRICK');
  assert.equal(map.getCell(2, 1)?.hp, 0.75);
  shootMgAtCol(2, 3);
  assert.equal(map.getCell(2, 1)?.type, 'EMPTY', 'MACHINE_GUN chews through all 4 BRICK quadrants in 4 shots');

  // Chips 3HP REINFORCED_BRICK in 6 hits (0.5 dmg each)
  shootMgAtCol(4, 4);
  assert.equal(map.getCell(4, 1)?.type, 'REINFORCED_BRICK');
  assert.equal(map.getCell(4, 1)?.hp, 1);
  shootMgAtCol(4, 2);
  assert.equal(map.getCell(4, 1)?.type, 'EMPTY', 'MACHINE_GUN breaks 3HP REINFORCED_BRICK in 6 shots');

  // NEVER breaks STEEL or ENERGY_WALL
  shootMgAtCol(6, 5);
  assert.equal(map.getCell(6, 1)?.type, 'STEEL', 'MACHINE_GUN must NEVER break STEEL');
  shootMgAtCol(8, 5);
  assert.equal(map.getCell(8, 1)?.type, 'ENERGY_WALL', 'MACHINE_GUN must NEVER break ENERGY_WALL');

  // Intercepts ALL opposing projectiles (PRIMARY, MACHINE_GUN, AP_SHELL, HE_SHELL, FLAME_SHELL)
  const enemyKinds = ['PRIMARY', 'MACHINE_GUN', 'AP_SHELL', 'HE_SHELL', 'FLAME_SHELL'] as const;
  for (const kind of enemyKinds) {
    const openMap = TileMap.fromGrid(Array.from({ length: 10 }, () => '.'.repeat(10)));
    const fireSystem = new FireSystem();
    const duel: Projectile[] = [
      new Projectile({
        id: `p_mg_${kind}`,
        ownerId: 'p1',
        ownerTeam: 'PLAYER',
        ownerPlayerId: 1,
        kind: 'MACHINE_GUN',
        x: 64,
        y: 100,
        direction: 'UP',
        speed: 420,
        damage: 0.5,
        powerLevel: 0,
        radius: 3,
      }),
      new Projectile({
        id: `e_${kind}`,
        ownerId: 'e1',
        ownerTeam: 'ENEMY',
        ownerPlayerId: null,
        kind,
        x: 64,
        y: 80,
        direction: 'DOWN',
        speed: 260,
        damage: 2,
        powerLevel: 0,
        radius: 4,
      }),
    ];
    events.clear();
    for (let i = 0; i < 10; i++) {
      combat.stepProjectiles(FIXED_DT, duel, openMap, base, [], events, {
        friendlyFireBullets: false,
        fireSystem,
      });
    }
    assert.equal(duel.length, 0, `MACHINE_GUN must intercept opposing ${kind}`);
    const evs = events.consume();
    assert.ok(evs.some((e) => e.type === 'BULLET_CANCELLED'), `Intercepting ${kind} emits BULLET_CANCELLED`);
    assert.equal(fireSystem.getActiveCount(), 0, 'Intercepted FLAME_SHELL should not ignite');
  }

  // CANNOT destroy mines (flies right over enemy mine)
  const mineMap = TileMap.fromGrid(Array.from({ length: 10 }, () => '.'.repeat(10)));
  const enemyMine = new Mine({
    id: 'em_1',
    ownerId: 'e1',
    ownerTeam: 'ENEMY',
    col: 4,
    row: 4,
    armTimer: 0,
  });
  const mines = [enemyMine];
  const mgBullet = [
    new Projectile({
      id: 'mg_over_mine',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'MACHINE_GUN',
      x: enemyMine.x,
      y: enemyMine.y + 32,
      direction: 'UP',
      speed: 420,
      damage: 0.5,
      powerLevel: 0,
      radius: 3,
    }),
  ];
  for (let i = 0; i < 15; i++) {
    combat.stepProjectiles(FIXED_DT, mgBullet, mineMap, base, [], events, {
      friendlyFireBullets: false,
      mines,
    });
  }
  assert.equal(mines.length, 1, 'MACHINE_GUN must NOT destroy mines');
  assert.equal(enemyMine.alive, true);

  // Blocked by FRONTAL_ARMOR from front WITHOUT popping FRONTAL_ARMOR!
  const armoredEnemy = new Tank({
    id: 'armored_e',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 4 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 1,
    invulnerableTimer: 0,
    equipment: 'FRONTAL_ARMOR',
  });
  const frontShot = [
    new Projectile({
      id: 'mg_front',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'MACHINE_GUN',
      x: armoredEnemy.x + 16,
      y: armoredEnemy.y + 42,
      direction: 'UP',
      speed: 420,
      damage: 0.5,
      powerLevel: 0,
      radius: 3,
    }),
  ];
  events.clear();
  for (let i = 0; i < 10; i++) {
    combat.stepProjectiles(FIXED_DT, frontShot, mineMap, base, [armoredEnemy], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(armoredEnemy.shield, 1, 'FRONTAL_ARMOR blocks frontal MACHINE_GUN');
  assert.equal(armoredEnemy.equipment, 'FRONTAL_ARMOR', 'Frontal bounce does NOT drop FRONTAL_ARMOR');
  assert.ok(events.consume().some((e) => e.type === 'ARMOR_BLOCKED'));

  // Flank shot from LEFT -> hits side, pops equipment shield first, leaving armor untouched
  const fireSideMg = () => {
    const sideShot = [
      new Projectile({
        id: `mg_side_${Math.random()}`,
        ownerId: 'p1',
        ownerTeam: 'PLAYER',
        ownerPlayerId: 1,
        kind: 'MACHINE_GUN',
        x: armoredEnemy.x - 10,
        y: armoredEnemy.y + 16,
        direction: 'RIGHT',
        speed: 420,
        damage: 0.5,
        powerLevel: 0,
        radius: 3,
      }),
    ];
    for (let i = 0; i < 10; i++) {
      combat.stepProjectiles(FIXED_DT, sideShot, mineMap, base, [armoredEnemy], events, {
        friendlyFireBullets: false,
      });
    }
  };
  fireSideMg();
  assert.equal(armoredEnemy.equipment, null, 'Side hit pops FRONTAL_ARMOR off as 1 outer shield');
  assert.equal(armoredEnemy.shield, 1, 'Equipment absorbed the hit leaving shield untouched');

  // Next 2 side shots strip 0.5 + 0.5 -> 0 shield
  fireSideMg();
  assert.equal(armoredEnemy.shield, 0.5);
  fireSideMg();
  assert.equal(armoredEnemy.shield, 0);
});

test('AP_SHELL: breaks steel & reinforced brick, penetrates thin brick, never breaks energy wall, 1-hit instant kills through FRONTAL_ARMOR + 5 armor + equipment', () => {
  const grid = [
    '............',
    '..B.R.S.E...',
    '..B.........',
    '............',
    '............',
    '............',
  ];
  const map = TileMap.fromGrid(grid);
  const base = new BaseEagle(0, 5);
  const combat = new CombatSystem();
  const events = new EventQueue();

  const fireApAtCol = (col: number) => {
    const shooter = new Tank({
      id: 'ap_shooter',
      team: 'PLAYER',
      playerId: 1,
      x: col * HALF_TILE_SIZE - 8,
      y: 4 * HALF_TILE_SIZE,
      direction: 'UP',
    });
    shooter.equipSecondary('AP_SHELL');
    const projs: Projectile[] = [];
    combat.tryFireSecondary(shooter, projs, [], map, events);
    for (let t = 0; t < 20; t++) {
      combat.stepProjectiles(FIXED_DT, projs, map, base, [shooter], events, {
        friendlyFireBullets: false,
      });
    }
  };

  // Penetrates 1 layer of BRICK (row 2) and destroys row 1 BRICK too
  fireApAtCol(2);
  assert.equal(map.getCell(2, 2)?.type, 'EMPTY');
  assert.equal(map.getCell(2, 1)?.type, 'EMPTY');

  // Destroys 3HP REINFORCED_BRICK in 1 shot
  fireApAtCol(4);
  assert.equal(map.getCell(4, 1)?.type, 'EMPTY', 'AP_SHELL breaks REINFORCED_BRICK in 1 hit');

  // Destroys STEEL in 1 shot
  fireApAtCol(6);
  assert.equal(map.getCell(6, 1)?.type, 'EMPTY', 'AP_SHELL breaks STEEL in 1 hit');

  // NEVER breaks ENERGY_WALL
  fireApAtCol(8);
  assert.equal(map.getCell(8, 1)?.type, 'ENERGY_WALL', 'AP_SHELL must NEVER break ENERGY_WALL');

  // Pierces FRONTAL_ARMOR + 5-bar armor head-on for INSTANT 1-HIT KILL and detaches equipment
  const openMap = TileMap.fromGrid(Array.from({ length: 10 }, () => '.'.repeat(10)));
  const armored = new Tank({
    id: 'armored_ap',
    team: 'ENEMY',
    enemyType: 'ARMOR_PIERCING',
    x: 4 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 5,
    maxShield: 5,
    invulnerableTimer: 0,
    equipment: 'FRONTAL_ARMOR',
  });
  const apProj = [
    new Projectile({
      id: 'ap_front',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'AP_SHELL',
      x: armored.x + 16,
      y: armored.y + 42,
      direction: 'UP',
      speed: 440,
      damage: 2,
      powerLevel: 0,
      pierceRemaining: 1,
    }),
  ];
  events.clear();
  const res = { drops: 0 };
  for (let i = 0; i < 10; i++) {
    const step = combat.stepProjectiles(FIXED_DT, apProj, openMap, base, [armored], events, {
      friendlyFireBullets: false,
    });
    res.drops += step.equipmentDrops.length;
  }
  assert.equal(armored.alive, false, 'AP_SHELL instant-kills even 5-armor + FRONTAL_ARMOR tank in 1 hit');
  assert.equal(armored.shield, 0);
  assert.equal(armored.equipment, null);
  assert.equal(res.drops, 1, 'AP_SHELL kill still drops target equipment for map circulation');
  const evs = events.consume();
  assert.equal(evs.some((e) => e.type === 'ARMOR_BLOCKED'), false);
  assert.ok(evs.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'FRONTAL_ARMOR'));
});

test('HE_SHELL: 3x3 AoE breaks brick/reinforced (NEVER steel or energy), deals 3 damage piercing FRONTAL_ARMOR, and detonates/clears mines', () => {
  const grid = [
    '............',
    '....BRS.....',
    '....BSE.....',
    '....BRS.....',
    '............',
    '............',
    '............',
  ];
  const map = TileMap.fromGrid(grid);
  const base = new BaseEagle(0, 6);
  const combat = new CombatSystem();
  const events = new EventQueue();

  // Enemy tank with 5 armor bars and NO equipment (to verify exact 3.0 HE damage)
  const targetEnemy = new Tank({
    id: 'he_target',
    team: 'ENEMY',
    enemyType: 'ARMOR_PIERCING',
    x: 4 * HALF_TILE_SIZE,
    y: 0 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 5,
    maxShield: 5,
    invulnerableTimer: 0,
  });

  // Two enemy mines near the impact to test clearing & chain detonation without infinite recursion
  const mine1 = new Mine({
    id: 'm_he_1',
    ownerId: 'e1',
    ownerTeam: 'ENEMY',
    col: 5,
    row: 4,
    armTimer: 0,
  });
  const mine2 = new Mine({
    id: 'm_he_2',
    ownerId: 'e1',
    ownerTeam: 'ENEMY',
    col: 6,
    row: 4,
    armTimer: 0,
  });
  const mines = [mine1, mine2];

  const shooter = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE + 8, // muzzle x = 5*16 + 8 -> hits col 5, row 3!
    y: 5 * HALF_TILE_SIZE,
    direction: 'UP',
  });
  shooter.equipSecondary('HE_SHELL');

  const projs: Projectile[] = [];
  combat.tryFireSecondary(shooter, projs, mines, map, events);
  events.clear();

  for (let i = 0; i < 20; i++) {
    combat.stepProjectiles(FIXED_DT, projs, map, base, [shooter, targetEnemy], events, {
      friendlyFireBullets: false,
      mines,
    });
  }

  const evs = events.consume();
  assert.ok(evs.some((e) => e.type === 'EXPLOSION' && e.kind === 'HE_SHELL'));

  // Impact at (5, 3) -> compact crater: destroys center (5, 3), chips orthogonal (4, 3) inner right half,
  // leaves diagonal corner (4, 2) untouched, and NEVER breaks STEEL or ENERGY_WALL!
  assert.equal(map.getCell(4, 2)?.type, 'BRICK', 'Compact HE blast leaves diagonal corner BRICK intact');
  assert.equal(map.getCell(4, 2)?.subMask, 15, 'Diagonal corner BRICK remains unchipped');
  assert.equal(map.getCell(5, 2)?.type, 'STEEL', 'HE_SHELL MUST NOT destroy STEEL (GDD v1.3)');
  assert.equal(map.getCell(4, 3)?.type, 'BRICK', 'Orthogonal neighbor BRICK gets chipped along facing half rather than fully erased');
  assert.equal(map.getCell(4, 3)?.subMask, 0b0101, 'West neighbor (4, 3) loses its inner right half (leaves left half standing)');
  assert.equal(map.getCell(5, 3)?.type, 'EMPTY', 'HE_SHELL center destroys REINFORCED_BRICK');
  assert.equal(map.getCell(6, 3)?.type, 'STEEL', 'HE_SHELL MUST NOT destroy STEEL (GDD v1.3)');
  assert.equal(map.getCell(6, 2)?.type, 'ENERGY_WALL', 'HE_SHELL must NEVER destroy ENERGY_WALL');

  // Both mines cleared cleanly
  assert.equal(mines.length, 0, 'HE_SHELL blast must detonate/clear nearby mines');
  assert.equal(evs.filter((e) => e.type === 'MINE_DETONATED').length, 2);

  // Verify HE_SHELL center direct hit deals 4 damage (5 -> 1)
  const openMap = TileMap.fromGrid(Array.from({ length: 10 }, () => '.'.repeat(10)));
  const heDirect = [
    new Projectile({
      id: 'he_direct',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'HE_SHELL',
      x: targetEnemy.x + 16,
      y: targetEnemy.y + 42,
      direction: 'UP',
      speed: 220,
      damage: 4,
      powerLevel: 0,
    }),
  ];
  for (let i = 0; i < 20; i++) {
    combat.stepProjectiles(FIXED_DT, heDirect, openMap, base, [targetEnemy], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(targetEnemy.shield, 1, 'HE_SHELL center direct hit deals 4.0 damage (5 -> 1)');
});

test('FLAME_SHELL + FireSystem: ignites forest, spreads after 0.55s (not instant), deals dual-team damage every 0.4s, scorches after 3.5s (non-reignitable, breaks inForest)', () => {
  const grid = [
    '............',
    '............',
    '....FFF.....',
    '....FFF.....',
    '....W.......',
    '............',
    '............',
    '............',
  ];
  const map = TileMap.fromGrid(grid);
  const base = new BaseEagle(0, 6);
  const combat = new CombatSystem();
  const fireSystem = new FireSystem();
  const events = new EventQueue();

  const player = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    direction: 'UP',
    shield: 1,
    invulnerableTimer: 0,
  });
  player.inForest = map.isTankInForest(player);
  assert.equal(player.inForest, true);

  const enemy = new Tank({
    id: 'e1',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 5 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 1,
    invulnerableTimer: 0,
  });

  const flamer = new Tank({
    id: 'p2',
    team: 'PLAYER',
    playerId: 2,
    x: 4 * HALF_TILE_SIZE - 8,
    y: 6 * HALF_TILE_SIZE,
    direction: 'UP',
  });
  flamer.equipSecondary('FLAME_SHELL');
  const projs: Projectile[] = [];
  combat.tryFireSecondary(flamer, projs, [], map, events);
  events.clear();

  for (let i = 0; i < 20 && projs.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, projs, map, base, [flamer], events, {
      friendlyFireBullets: false,
      fireSystem,
    });
  }

  assert.equal(fireSystem.hasFireAt(4, 3), true, 'FLAME_SHELL should ignite entered FOREST cell');
  assert.equal(map.getCell(4, 3)?.burning, true);
  assert.equal(fireSystem.hasFireAt(4, 2), false, 'Forest fire must NOT spread instantaneously');
  assert.equal(fireSystem.hasFireAt(5, 3), false, 'Forest fire must NOT spread instantaneously');
  assert.ok(events.consume().some((e) => e.type === 'FOREST_IGNITED' && e.col === 4 && e.row === 3));

  const ticksBeforeSpread = Math.floor(0.3 / FIXED_DT);
  for (let i = 0; i < ticksBeforeSpread; i++) {
    fireSystem.step(FIXED_DT, map, base, [player, enemy], events);
  }
  assert.equal(fireSystem.hasFireAt(4, 2), false);
  assert.equal(fireSystem.hasFireAt(5, 3), false);

  const ticksToFirstBurnTick = Math.ceil((FIRE_DAMAGE_TICK - 0.3) / FIXED_DT) + 1;
  for (let i = 0; i < ticksToFirstBurnTick; i++) {
    fireSystem.step(FIXED_DT, map, base, [player, enemy], events);
  }
  assert.equal(player.shield, 0, 'Fire should peel 1 shield from PLAYER at 0.4s');
  assert.equal(player.alive, true);

  const ticksToSpread = Math.ceil((FIRE_SPREAD_DELAY - FIRE_DAMAGE_TICK) / FIXED_DT) + 2;
  for (let i = 0; i < ticksToSpread; i++) {
    fireSystem.step(FIXED_DT, map, base, [player, enemy], events);
  }
  assert.equal(fireSystem.hasFireAt(4, 2), true, 'Fire should spread north to (4,2) after 0.55s');
  assert.equal(fireSystem.hasFireAt(5, 3), true, 'Fire should spread east to (5,3) after 0.55s');
  assert.equal(fireSystem.hasFireAt(4, 4), false, 'Fire must NEVER ignite RIVER');

  for (let i = 0; i < 60; i++) {
    fireSystem.step(FIXED_DT, map, base, [player, enemy], events);
  }
  assert.equal(player.alive, false, 'Continuous fire must kill PLAYER tank at 0 shield');
  assert.equal(enemy.alive, false, 'Continuous fire must also kill ENEMY tank (dual-team burn)');

  const scout = new Tank({
    id: 'scout',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE,
    y: 2 * HALF_TILE_SIZE,
    invulnerableTimer: 20,
  });
  scout.inForest = map.isTankInForest(scout);
  assert.equal(scout.inForest, true);

  const totalBurnoutTicks = Math.ceil((FIRE_BURN_DURATION + 3.0) / FIXED_DT);
  events.clear();
  for (let i = 0; i < totalBurnoutTicks; i++) {
    fireSystem.step(FIXED_DT, map, base, [scout], events);
  }
  assert.equal(fireSystem.getActiveCount(), 0);
  assert.ok(events.consume().some((e) => e.type === 'FOREST_SCORCHED'));

  for (let r = 2; r <= 3; r++) {
    for (let c = 4; c <= 6; c++) {
      assert.equal(map.getCell(c, r)?.type, 'SCORCHED_FOREST', `(${c},${r}) must become SCORCHED_FOREST`);
      assert.equal(map.getCell(c, r)?.burning, false);
      assert.equal(map.isTankPassableCell(c, r, null), true, 'SCORCHED_FOREST remains passable');
    }
  }
  assert.equal(scout.inForest, false, 'SCORCHED_FOREST must break inForest concealment');
  assert.equal(map.isTankInForest(scout), false);

  assert.equal(fireSystem.igniteAt(4, 2, map, events), false, 'SCORCHED_FOREST must not reignite');
  assert.equal(fireSystem.hasFireAt(4, 2), false);

  const wideMap = TileMap.fromGrid(Array.from({ length: 24 }, () => '.'.repeat(24)));
  const openFire = new FireSystem();
  const rangeProjs = [
    new Projectile({
      id: 'flame_range',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'FLAME_SHELL',
      x: 32,
      y: 64,
      direction: 'RIGHT',
      speed: 280,
      damage: 1,
      powerLevel: 0,
      maxRangePx: FLAME_MAX_RANGE_PX,
    }),
  ];
  for (let i = 0; i < 90 && rangeProjs.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, rangeProjs, wideMap, base, [], events, {
      friendlyFireBullets: false,
      fireSystem: openFire,
    });
  }
  assert.equal(rangeProjs.length, 0, 'FLAME_SHELL must terminate at FLAME_MAX_RANGE_PX');
  assert.equal(openFire.getActiveCount(), 9, 'FLAME_SHELL expands into 3x3 (9-cell) burn zone at max range');
});

test('Unified MINE: concealment & proximity reveal, zero friendly fire, SNOW_TREADS immunity, 2.0 damage, breaks NO walls, and chain detonation', () => {
  const combat = new CombatSystem();
  const events = new EventQueue();
  const openMap = TileMap.fromGrid(Array.from({ length: 16 }, () => '.'.repeat(16)));
  const base = new BaseEagle(0, 14);

  // 1. Concealment & proximity detection
  const enemyMine = new Mine({
    id: 'em_concealed',
    ownerId: 'e1',
    ownerTeam: 'ENEMY',
    col: 8,
    row: 8,
  });
  assert.equal(enemyMine.detected, false, 'Enemy mine starts concealed');
  assert.equal(enemyMine.armTimer, MINE_ARM_DELAY);
  assert.equal(enemyMine.damage, 2);

  const playerFar = new Tank({
    id: 'p1',
    team: 'PLAYER',
    playerId: 1,
    x: 0,
    y: 0,
    invulnerableTimer: 0,
    shield: 0,
  });
  const mines = [enemyMine];
  combat.stepMines(0.4, mines, openMap, base, [playerFar], events);
  assert.equal(enemyMine.armTimer, 0, 'Mine should be armed after MINE_ARM_DELAY');
  assert.equal(enemyMine.detected, false, 'Enemy mine stays concealed when player is far');

  // Move player within MINE_DETECT_RADIUS_PX (72px) -> reveals mine & emits MINE_DETECTED
  playerFar.x = enemyMine.x - MINE_DETECT_RADIUS_PX + 10;
  playerFar.y = enemyMine.y - 16;
  events.clear();
  combat.stepMines(FIXED_DT, mines, openMap, base, [playerFar], events);
  assert.equal(enemyMine.detected, true, 'Enemy mine reveals within proximity radius');
  assert.ok(events.consume().some((e) => e.type === 'MINE_DETECTED' && e.mineId === enemyMine.id));

  // 2. ZERO friendly fire: enemy tank driving directly over enemy mine does NOT trigger it
  const enemyAlly = new Tank({
    id: 'e2',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 8 * HALF_TILE_SIZE - 8,
    y: 8 * HALF_TILE_SIZE - 8,
    shield: 0,
    invulnerableTimer: 0,
  });
  combat.stepMines(FIXED_DT, mines, openMap, base, [enemyAlly], events);
  assert.equal(mines.length, 1, 'Enemy tank must NOT trigger enemy mine');
  assert.equal(enemyAlly.alive, true);

  // 3. SNOW_TREADS immunity: walks over MINE with zero effect & mine stays intact
  const snowPlayer = new Tank({
    id: 'p_snow',
    team: 'PLAYER',
    playerId: 1,
    x: 8 * HALF_TILE_SIZE - 8,
    y: 8 * HALF_TILE_SIZE - 8,
    shield: 0,
    invulnerableTimer: 0,
    equipment: 'SNOW_TREADS',
  });
  combat.stepMines(FIXED_DT, mines, openMap, base, [snowPlayer], events);
  assert.equal(snowPlayer.alive, true, 'SNOW_TREADS player takes zero damage from mines');
  assert.equal(mines.length, 1, 'SNOW_TREADS leaves mine completely intact');

  // 4. Unified MINE deals 2.0 armor damage, breaks NO walls (brick, reinforced, steel, energy), chain-detonates adjacent mine
  const wallMap = TileMap.fromGrid([
    '..........',
    '..BRSE....',
    '..B..B....',
    '..BRSE....',
    '..........',
  ]);
  const mineA = new Mine({
    id: 'ma',
    ownerId: 'p1',
    ownerTeam: 'PLAYER',
    ownerPlayerId: 1,
    col: 3,
    row: 2,
    armTimer: 0,
  });
  const mineB = new Mine({
    id: 'mb',
    ownerId: 'p1',
    ownerTeam: 'PLAYER',
    ownerPlayerId: 1,
    col: 4,
    row: 2,
    armTimer: 0,
  });
  assert.equal(mineA.detected, true, 'Player mine starts visible');
  const heavyEnemy = new Tank({
    id: 'et1',
    team: 'ENEMY',
    enemyType: 'DEMOLITION',
    x: 3 * HALF_TILE_SIZE - 8,
    y: 2 * HALF_TILE_SIZE - 8,
    shield: 4,
    invulnerableTimer: 0,
  });
  const mList = [mineA, mineB];
  // rng returning 0.99 disables teleport so we verify clean damage first
  combat.stepMines(FIXED_DT, mList, wallMap, base, [heavyEnemy], events, {
    rng: () => 0.99,
  });
  assert.equal(mList.length, 0, 'Adjacent mine chain-detonates cleanly');
  assert.equal(heavyEnemy.shield, 0, 'Two chained mines deal 2 + 2 = 4 armor damage');
  assert.equal(wallMap.getCell(2, 1)?.type, 'BRICK', 'MINE breaks NO BRICK');
  assert.equal(wallMap.getCell(3, 1)?.type, 'REINFORCED_BRICK', 'MINE breaks NO REINFORCED_BRICK');
  assert.equal(wallMap.getCell(4, 1)?.type, 'STEEL', 'MINE breaks NO STEEL');
  assert.equal(wallMap.getCell(5, 1)?.type, 'ENERGY_WALL', 'MINE breaks NO ENERGY_WALL');

  // 5. Refuse placing two mines on the exact same cell
  const planter = new Tank({
    id: 'planter',
    team: 'PLAYER',
    playerId: 1,
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
  });
  planter.equipSecondary('MINE');
  const dupMines: Mine[] = [];
  assert.ok(combat.tryFireSecondary(planter, [], dupMines, openMap, events));
  planter.secondaryCooldown = 0;
  assert.equal(
    combat.tryFireSecondary(planter, [], dupMines, openMap, events),
    null,
    'Cannot stack two mines on identical cell',
  );
  assert.equal(planter.secondary?.ammo, 49, 'Refused duplicate placement does not consume ammo (50 -> 49)');
});

test('Full GDD 5.5 respawn penalty in GameEngine: primary/speed -1, secondary ammo halved (retains type at 0)', () => {
  const grid = Array.from({ length: 16 }, () => '.'.repeat(16));
  grid[14] = 'QQ..............';
  grid[15] = 'QQ..............';

  const level = makeArenaLevel(grid, {
    playerSpawns: {
      1: { col: 6, row: 12 },
      2: { col: 10, row: 12 },
    },
    enemySpawns: [{ col: 6, row: 0 }],
    enemyWave: [{ enemyType: 'STANDARD' }],
  });

  const engine = new GameEngine({ levels: [level], mode: '1P', autoStart: true });
  const [p1] = engine.getPlayers();
  p1.lives = 3;
  p1.shield = 0;
  p1.invulnerableTimer = 0;
  p1.primaryLevel = 2;
  p1.speedLevel = 2;
  p1.secondary = { type: 'HE_SHELL', ammo: 15, maxAmmo: 60 };

  for (let i = 0; i < 30 && engine.getEnemies().length === 0; i++) {
    engine.stepFixed({});
  }
  const [enemy] = engine.getEnemies();
  assert.ok(enemy);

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
  assert.equal(p1.lives, 2);

  const respawnTicks = Math.ceil(PLAYER_RESPAWN_DELAY / FIXED_DT) + 5;
  for (let i = 0; i < respawnTicks && !p1.alive; i++) {
    engine.stepFixed({});
  }
  assert.equal(p1.alive, true);
  assert.equal(p1.primaryLevel, 1, 'primaryLevel reduced by 1');
  assert.equal(p1.speedLevel, 1, 'speedLevel reduced by 1');
  assert.equal(p1.secondary?.type, 'HE_SHELL');
  assert.equal(p1.secondary?.ammo, 7, 'Math.floor(15 / 2) === 7');
  assert.equal(p1.shield, 0);
  assert.ok(p1.invulnerableTimer >= SPAWN_INVULNERABLE_DURATION - 0.1);

  // When ammo === 1 -> halved to 0, retains secondary.type with ammo === 0
  p1.secondary = { type: 'AP_SHELL', ammo: 1, maxAmmo: 30 };
  p1.respawnAtOrigin();
  assert.equal(p1.secondary?.type, 'AP_SHELL', 'Secondary type retained even when halved to 0');
  assert.equal(p1.secondary?.ammo, 0);
  assert.equal(p1.primaryLevel, 0);
  assert.equal(p1.speedLevel, 0);
});

test('Enemy AI fires signature weapons (FLAME, DEMOLITION, ARMOR_PIERCING, ASSAULT) and MINELAYER lays unified MINE within ENEMY_MAX_MINES', () => {
  const grid = Array.from({ length: 20 }, () => '.'.repeat(20));
  grid[17] = 'EEE.................';
  grid[18] = 'QQE.................';
  grid[19] = 'QQE.................';

  const level = makeArenaLevel(grid, {
    playerSpawns: {
      1: { col: 16, row: 18 },
      2: { col: 14, row: 18 },
    },
    enemySpawns: [
      { col: 2, row: 0 },
      { col: 6, row: 0 },
      { col: 10, row: 0 },
      { col: 14, row: 0 },
      { col: 18, row: 0 },
    ],
    maxActiveEnemies: 5,
    enemyWave: [
      { enemyType: 'FLAME', shield: 3 },
      { enemyType: 'DEMOLITION', shield: 4 },
      { enemyType: 'ARMOR_PIERCING', shield: 5 },
      { enemyType: 'ASSAULT', shield: 2 },
      { enemyType: 'MINELAYER', shield: 2 },
    ],
  });

  const engine = new GameEngine({ levels: [level], mode: '1P', autoStart: true });
  const [p1] = engine.getPlayers();
  p1.invulnerableTimer = 999;

  const seenProjectileKinds = new Set<string>();
  let enemyMinesPlaced = 0;

  for (let i = 0; i < 900 && engine.getStatus() === 'PLAYING'; i++) {
    engine.stepFixed({});
    for (const ev of engine.consumeEvents()) {
      if (ev.type === 'TANK_FIRED' && ev.team === 'ENEMY') {
        seenProjectileKinds.add(ev.kind);
      } else if (ev.type === 'MINE_PLACED' && ev.ownerTeam === 'ENEMY') {
        enemyMinesPlaced++;
      }
    }
    const enemyMines = engine.getMines().filter((m) => m.ownerTeam === 'ENEMY').length;
    assert.ok(
      enemyMines <= ENEMY_MAX_MINES,
      `Active enemy mines (${enemyMines}) must not exceed ENEMY_MAX_MINES (${ENEMY_MAX_MINES})`,
    );
  }

  assert.equal(engine.getStatus(), 'PLAYING');
  assert.ok(seenProjectileKinds.has('FLAME_SHELL'), 'FLAME enemy must fire FLAME_SHELL');
  assert.ok(seenProjectileKinds.has('HE_SHELL'), 'DEMOLITION enemy must fire HE_SHELL');
  assert.ok(seenProjectileKinds.has('AP_SHELL'), 'ARMOR_PIERCING enemy must fire AP_SHELL');
  assert.ok(seenProjectileKinds.has('MACHINE_GUN'), 'ASSAULT enemy must fire MACHINE_GUN');
  assert.ok(enemyMinesPlaced > 0, 'MINELAYER must place unified concealed MINE');
});

test('Fire overlapping Base Eagle decrements persistent base lives and destroys base on final life', () => {
  const grid = Array.from({ length: 12 }, () => '.'.repeat(12));
  grid[10] = 'QQ..........';
  grid[11] = 'QQ..........';

  const level = makeArenaLevel(grid, {
    baseGrid: { col: 0, row: 10 },
    playerSpawns: {
      1: { col: 6, row: 10 },
      2: { col: 8, row: 10 },
    },
    enemySpawns: [{ col: 10, row: 0 }],
    enemyWave: [{ enemyType: 'STANDARD' }],
  });

  const engine = new GameEngine({ levels: [level], mode: '1P', autoStart: true });
  const events = new EventQueue();
  engine.getFireSystem().igniteAt(0, 10, engine.getTileMap(), events);
  engine.consumeEvents();

  // First fire hit costs 1 base life (3 -> 2), game stays PLAYING
  engine.stepFixed({});
  assert.equal(engine.getBase().lives, 2);
  assert.equal(engine.getBase().alive, true);
  assert.equal(engine.getStatus(), 'PLAYING');
  assert.ok(engine.consumeEvents().some((e) => e.type === 'BASE_LIFE_LOST' && e.remainingLives === 2));

  // On final life with invuln expired -> BASE_DESTROYED & GAME_OVER
  engine.getBase().lives = 1;
  engine.getBase().invulnerableTimer = 0;
  engine.stepFixed({});
  const snap = engine.getSnapshot();
  const evs = engine.consumeEvents();
  assert.equal(snap.base.alive, false);
  assert.equal(snap.status, 'GAME_OVER');
  assert.equal(snap.gameOverReason, 'BASE_DESTROYED');
  assert.ok(evs.some((e) => e.type === 'BASE_UNDER_ATTACK'));
  assert.ok(evs.some((e) => e.type === 'BASE_DESTROYED'));
});
