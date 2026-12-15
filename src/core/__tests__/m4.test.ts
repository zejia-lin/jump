import assert from 'node:assert/strict';
import test from 'node:test';

import {
  FIXED_DT,
  HALF_TILE_SIZE,
  RAINBOW_BULLET_SPEED_MULTIPLIER,
  RAINBOW_FIRE_COOLDOWN_MULTIPLIER,
  RAINBOW_SPEED_MULTIPLIER,
  SUB_BR,
  SUB_TL,
  SUB_TR,
} from '../config/constants.ts';
import {
  ALL_STAGE_GROUND_IDS,
  GROUND_THEME_COUNT,
  STAGE_GROUND_THEMES,
  getStageGroundColor,
  getStageGroundTheme,
} from '../../render2d/GroundThemes.ts';
import type { PickupKind, TileType } from '../types.ts';
import { LEVELS, type LevelDefinition } from '../config/levels.ts';
import {
  SECONDARY_WEAPON_CONFIGS,
  getPrimaryWeaponConfig,
} from '../config/weapons.ts';
import { BaseEagle } from '../entities/BaseEagle.ts';
import { ALL_EQUIPMENT_TYPES, getPickupCategory } from '../entities/Pickup.ts';
import { Projectile } from '../entities/Projectile.ts';
import { Tank } from '../entities/Tank.ts';
import { EventQueue } from '../events.ts';
import { GameEngine } from '../GameEngine.ts';
import { TileMap } from '../map/TileMap.ts';
import { CombatSystem } from '../systems/CombatSystem.ts';

test('M4.1: Complete 50+1 stage campaign (Stage 00..50), 64x42 widescreen, all 7 terrains, fortified HQ, unobstructed spawns & pure combat rules', () => {
  assert.equal(LEVELS.length, 51, 'Campaign must ship 51 stages (stage-00 + stage-01..stage-50)');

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

  let denseCount = 0;
  let openFeaturedCount = 0;

  for (let idx = 0; idx < LEVELS.length; idx++) {
    const level = LEVELS[idx];
    const expectedId = `stage-${String(idx).padStart(2, '0')}`;
    assert.equal(level.id, expectedId, `Index ${idx} must have id ${expectedId}`);
    assert.equal(level.cols, 64, `${level.id} must be 64 cols`);
    assert.equal(level.rows, 42, `${level.id} must be 42 rows`);
    assert.equal(level.grid.length, 42, `${level.id} grid must have 42 rows`);
    for (let r = 0; r < level.grid.length; r++) {
      assert.equal(level.grid[r].length, 64, `${level.id} row ${r} must be 64 chars`);
    }

    const map = TileMap.fromLevel(level);
    const presentTerrains = new Set(map.toSnapshot().cells.map((c) => c.type));
    for (const terrain of requiredTerrains) {
      assert.ok(presentTerrains.has(terrain), `${level.id} is missing terrain ${terrain}`);
    }

    // Fortified HQ: 2x2 BASE_EAGLE + inner R ring + R S S R top roof cap
    const { col: bc, row: br } = level.baseGrid;
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) {
        assert.equal(map.getCell(bc + dc, br + dr)?.type, 'BASE_EAGLE', `${level.id} HQ eagle cell`);
      }
    }
    for (let dc = -1; dc <= 2; dc++) {
      assert.equal(map.getCell(bc + dc, br - 1)?.type, 'REINFORCED_BRICK', `${level.id} HQ inner top R`);
    }
    assert.equal(map.getCell(bc - 1, br)?.type, 'REINFORCED_BRICK', `${level.id} HQ inner left R`);
    assert.equal(map.getCell(bc - 1, br + 1)?.type, 'REINFORCED_BRICK', `${level.id} HQ inner left-bottom R`);
    assert.equal(map.getCell(bc + 2, br)?.type, 'REINFORCED_BRICK', `${level.id} HQ inner right R`);
    assert.equal(map.getCell(bc + 2, br + 1)?.type, 'REINFORCED_BRICK', `${level.id} HQ inner right-bottom R`);
    assert.equal(map.getCell(bc - 1, br - 2)?.type, 'REINFORCED_BRICK', `${level.id} HQ roof cap left R`);
    assert.equal(map.getCell(bc, br - 2)?.type, 'STEEL', `${level.id} HQ roof cap mid-left S`);
    assert.equal(map.getCell(bc + 1, br - 2)?.type, 'STEEL', `${level.id} HQ roof cap mid-right S`);
    assert.equal(map.getCell(bc + 2, br - 2)?.type, 'REINFORCED_BRICK', `${level.id} HQ roof cap right R`);

    // Spawns: even-aligned, unobstructed 2x2 footprint, >= 1 open exit
    const checkSpawn = (label: string, sp: { col: number; row: number }) => {
      assert.equal(sp.col % 2, 0, `${label} col must be even`);
      assert.equal(sp.row % 2, 0, `${label} row must be even`);
      const x = sp.col * HALF_TILE_SIZE;
      const y = sp.row * HALF_TILE_SIZE;
      assert.equal(map.canTankOccupy(x, y, 32, 32, null), true, `${label} must be unobstructed`);
      const hasExit =
        map.canTankOccupy(x + HALF_TILE_SIZE, y, 32, 32, null) ||
        map.canTankOccupy(x - HALF_TILE_SIZE, y, 32, 32, null) ||
        map.canTankOccupy(x, y + HALF_TILE_SIZE, 32, 32, null) ||
        map.canTankOccupy(x, y - HALF_TILE_SIZE, 32, 32, null);
      assert.equal(hasExit, true, `${label} must have >= 1 open exit`);
    };
    for (const pid of [1, 2] as const) {
      checkSpawn(`${level.id} P${pid} spawn`, level.playerSpawns[pid]);
    }
    assert.ok(level.enemySpawns.length >= 5, `${level.id} must have >= 5 enemy spawns`);
    for (const [si, sp] of level.enemySpawns.entries()) {
      checkSpawn(`${level.id} enemy spawn #${si} (${sp.col},${sp.row})`, sp);
    }

    // Pure combat rule for Stage 01..50: only optional 1-2 AMPHIBIOUS crates on water stages, on verified EMPTY cells
    const pickups = level.initialPickups ?? [];
    if (idx > 0) {
      assert.ok(
        pickups.length <= 2,
        `${level.id} must not have demo stalls (found ${pickups.length} pickups)`,
      );
      for (const p of pickups) {
        assert.equal(
          p.kind,
          'AMPHIBIOUS',
          `${level.id} combat stage initialPickup may only be AMPHIBIOUS (got ${p.kind})`,
        );
      }
    }
    for (const p of pickups) {
      for (let dr = 0; dr < 2; dr++) {
        for (let dc = 0; dc < 2; dc++) {
          assert.equal(
            map.getCell(p.col + dc, p.row + dr)?.type,
            'EMPTY',
            `${level.id} pickup ${p.kind} at (${p.col},${p.row}) must sit on EMPTY cells`,
          );
        }
      }
    }

    // Coverage balance across dense stages and open-featured arenas
    let nonEmpty = 0;
    const total = level.cols * level.rows;
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        if (map.getCell(c, r)?.type !== 'EMPTY') nonEmpty++;
      }
    }
    const coverage = nonEmpty / total;
    assert.ok(
      coverage >= 0.25 && coverage <= 0.92,
      `${level.id} coverage out of playable range (got ${(coverage * 100).toFixed(1)}%)`,
    );
    if (idx > 0) {
      if (coverage >= 0.68) denseCount++;
      else if (coverage >= 0.25 && coverage <= 0.45) openFeaturedCount++;
    }
  }

  assert.ok(denseCount >= 40, `Expected >= 40 high-density stages (>=68%), got ${denseCount}`);
  assert.ok(openFeaturedCount >= 4, `Expected >= 4 open-featured stages (25%-45%), got ${openFeaturedCount}`);
});

test('M4.6: Stage 00 (00 装备靶场) provides all 4 weapons, all 5 equipment (incl. RAINBOW_FRAME), and all 17 classic powerups on non-overlapping EMPTY cells', () => {
  const stage0 = LEVELS[0];
  assert.equal(stage0.id, 'stage-00');
  assert.equal(stage0.name, '00 装备靶场');

  const requiredShowcase: PickupKind[] = [
    // 4 special secondary weapons
    'AP_SHELL',
    'HE_SHELL',
    'FLAME_SHELL',
    'MINE',
    // All 5 equipment types
    'AMPHIBIOUS',
    'SNOW_TREADS',
    'FRONTAL_ARMOR',
    'CAMOUFLAGE',
    'RAINBOW_FRAME',
    // All 17 classic powerups
    'UPGRADE_PRIMARY',
    'UPGRADE_SPEED',
    'ARMOR_UP',
    'SUPER_STAR',
    'AMMO_CRATE',
    'HELMET',
    'SHOVEL',
    'GOLDEN_EAGLE',
    'SPIDER_WEB',
    'GRENADE',
    'EXTRA_LIFE',
    'FIRE_EXTINGUISHER',
    'MINE_SWEEPER',
    'SCORE_200',
    'SCORE_500',
    'SCORE_1000',
    'SCORE_2000',
  ];

  const pickups = stage0.initialPickups ?? [];
  assert.equal(pickups.length, requiredShowcase.length, 'Stage 00 must contain all 26 showcase pickups');
  const map = TileMap.fromLevel(stage0);
  const seenKinds = new Set(pickups.map((p) => p.kind));
  for (const kind of requiredShowcase) {
    assert.ok(seenKinds.has(kind), `Stage 00 showcase missing ${kind}`);
  }

  for (let i = 0; i < pickups.length; i++) {
    const a = pickups[i];
    assert.equal(a.ttl ?? null, null, `Stage 00 pickup ${a.kind} must persist (ttl: null)`);
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) {
        assert.equal(
          map.getCell(a.col + dc, a.row + dr)?.type,
          'EMPTY',
          `Stage 00 pickup ${a.kind} (${a.col},${a.row}) must be on EMPTY`,
        );
      }
    }
    for (const pid of [1, 2] as const) {
      const sp = stage0.playerSpawns[pid];
      const overlaps =
        a.col < sp.col + 2 && a.col + 2 > sp.col && a.row < sp.row + 2 && a.row + 2 > sp.row;
      assert.equal(overlaps, false, `Stage 00 pickup ${a.kind} must not overlap P${pid} spawn`);
    }
    for (let j = i + 1; j < pickups.length; j++) {
      const b = pickups[j];
      const overlaps =
        a.col < b.col + 2 && a.col + 2 > b.col && a.row < b.row + 2 && a.row + 2 > b.row;
      assert.equal(overlaps, false, `Stage 00 pickup ${a.kind} overlaps ${b.kind}`);
    }
  }
});

test('M4.7: Zero soft-locked stages (2x2 BFS reachability from player spawns to all enemy spawns & HQ) + 51 unique GroundThemes', () => {
  assert.equal(GROUND_THEME_COUNT, 51, 'GroundThemes must define 51 unique stage themes');
  assert.equal(ALL_STAGE_GROUND_IDS.length, 51);

  const groundColors = new Set<string>();
  const themeSignatures = new Set<string>();

  for (const level of LEVELS) {
    // 1. Unique ground theme & color check
    const theme = STAGE_GROUND_THEMES[level.id];
    assert.ok(theme, `Missing GroundThemes entry for ${level.id}`);
    const color = getStageGroundColor(level.id);
    assert.equal(color, theme.baseColor);
    assert.equal(getStageGroundTheme(level.id).id, level.id);
    groundColors.add(color);
    themeSignatures.add(`${theme.baseColor}|${theme.accentColor}|${theme.pattern}|${theme.seed}`);

    // 2. 2x2 BFS reachability check (breakable BRICK/REINFORCED_BRICK traversable; RIVER traversable if stage grants AMPHIBIOUS)
    const map = TileMap.fromLevel(level);
    const grantsAmphibious = (level.initialPickups ?? []).some((p) => p.kind === 'AMPHIBIOUS');

    const isPassable = (c: number, r: number): boolean => {
      for (let dr = 0; dr < 2; dr++) {
        for (let dc = 0; dc < 2; dc++) {
          const cell = map.getCell(c + dc, r + dr);
          if (!cell) return false;
          if (cell.type === 'STEEL' || cell.type === 'ENERGY_WALL' || cell.type === 'BASE_EAGLE') {
            return false;
          }
          if (cell.type === 'RIVER' && !grantsAmphibious) {
            return false;
          }
        }
      }
      return true;
    };

    const runBfs = (start: { col: number; row: number }): Set<string> => {
      const visited = new Set<string>();
      const queue: Array<[number, number]> = [[start.col, start.row]];
      visited.add(`${start.col},${start.row}`);
      while (queue.length > 0) {
        const [c, r] = queue.shift()!;
        for (const [dc, dr] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const nc = c + dc;
          const nr = r + dr;
          if (nc < 0 || nr < 0 || nc + 1 >= level.cols || nr + 1 >= level.rows) continue;
          const key = `${nc},${nr}`;
          if (visited.has(key) || !isPassable(nc, nr)) continue;
          visited.add(key);
          queue.push([nc, nr]);
        }
      }
      return visited;
    };

    const reachP1 = runBfs(level.playerSpawns[1]);
    const reachP2 = runBfs(level.playerSpawns[2]);

    assert.ok(
      reachP1.has(`${level.playerSpawns[2].col},${level.playerSpawns[2].row}`),
      `${level.id}: P1 must be able to reach P2 spawn`,
    );

    for (const [si, sp] of level.enemySpawns.entries()) {
      assert.ok(
        reachP1.has(`${sp.col},${sp.row}`),
        `${level.id}: P1 cannot reach enemy spawn #${si} (${sp.col},${sp.row})`,
      );
      assert.ok(
        reachP2.has(`${sp.col},${sp.row}`),
        `${level.id}: P2 cannot reach enemy spawn #${si} (${sp.col},${sp.row})`,
      );
    }

    // HQ apron reachability (directly adjacent to base fortification ring)
    const { col: bc, row: br } = level.baseGrid;
    const hqApron = [
      `${bc - 3},${br}`,
      `${bc + 3},${br}`,
      `${bc},${br - 3}`,
      `${bc - 2},${br - 2}`,
      `${bc + 2},${br - 2}`,
    ];
    assert.ok(
      hqApron.some((k) => reachP1.has(k)),
      `${level.id}: Base HQ defensive perimeter must be reachable from P1`,
    );
  }

  assert.equal(groundColors.size, 51, 'All 51 stages must have distinct base ground colors');
  assert.equal(themeSignatures.size, 51, 'All 51 stages must have distinct GroundTheme specs');
});

test('M4.2: Holding firePrimary continuously fires repeated shells across open battlefield without stalling', () => {
  const grid = Array.from({ length: 42 }, () => '.'.repeat(64));
  grid[40] = '.'.repeat(30) + 'QQ' + '.'.repeat(32);
  grid[41] = '.'.repeat(30) + 'QQ' + '.'.repeat(32);
  const level: LevelDefinition = {
    id: 'm4-hold-fire',
    name: 'M4 Hold Fire',
    description: 'Open range continuous fire test',
    cols: 64,
    rows: 42,
    grid,
    baseGrid: { col: 30, row: 40 },
    playerSpawns: { 1: { col: 10, row: 38 }, 2: { col: 20, row: 38 } },
    enemySpawns: [{ col: 60, row: 0 }],
    maxActiveEnemies: 1,
    enemyWave: [{ enemyType: 'STANDARD' }],
  };

  const engine = new GameEngine({ levels: [level], mode: '1P', autoStart: true });
  let firedCount = 0;

  // Hold firePrimary continuously for 1.5 seconds (90 ticks at 60Hz)
  for (let i = 0; i < 90; i++) {
    engine.stepFixed({
      1: { direction: null, firePrimary: true, fireSecondary: false },
    });
    const evs = engine.consumeEvents();
    firedCount += evs.filter((e) => e.type === 'TANK_FIRED' && e.kind === 'PRIMARY').length;
  }

  assert.ok(
    firedCount >= 3,
    `Holding primary fire for 1.5s at Lv0 must fire >= 3 continuous shells (got ${firedCount})`,
  );
  assert.equal(SECONDARY_WEAPON_CONFIGS.MACHINE_GUN.canInterceptBullets, false);
});

test('M4.3: Fine-grained lateral sub-brick chipping — tank shifted to half-edge chips ONLY that perpendicular half!', () => {
  // Single BRICK cell at (4, 2) -> x:[64..80], y:[32..48]
  // Sub-quadrants: TL=[64..72, 32..40], TR=[72..80, 32..40], BL=[64..72, 40..48], BR=[72..80, 40..48]
  const map = TileMap.fromGrid([
    '........',
    '........',
    '....B...',
    '........',
    '........',
    '........',
  ]);
  const base = new BaseEagle(0, 4);
  const combat = new CombatSystem();
  const events = new EventQueue();

  // Case A: Tank shifted left so its muzzle is at x = 64 (only right edge grazes col 4's LEFT half [64..72]!)
  const fireOffsetUp = (id: string) => {
    const projs = [
      new Projectile({
        id,
        ownerId: 'p1',
        ownerTeam: 'PLAYER',
        ownerPlayerId: 1,
        kind: 'PRIMARY',
        x: 65, // grazes ONLY col 4's left half [64..72], far from right half [72..80]!
        y: 54,
        direction: 'UP',
        speed: 260,
        damage: 1,
        powerLevel: 0,
      }),
    ];
    for (let i = 0; i < 20 && projs.length > 0; i++) {
      combat.stepProjectiles(FIXED_DT, projs, map, base, [], events, {
        friendlyFireBullets: false,
      });
    }
  };

  // 1st shifted UP shot chips ONLY BL, leaving TL | TR | BR intact!
  fireOffsetUp('lat_up_1');
  assert.equal(map.getCell(4, 2)?.type, 'BRICK');
  assert.equal(
    map.getCell(4, 2)?.subMask,
    SUB_TL | SUB_TR | SUB_BR,
    '1st shifted UP shot must chip ONLY BL, leaving TL|TR|BR intact',
  );

  // 2nd shifted UP shot travels through open BL gap and chips ONLY TL, leaving vertical right half TR|BR standing!
  fireOffsetUp('lat_up_2');
  assert.equal(map.getCell(4, 2)?.type, 'BRICK');
  assert.equal(
    map.getCell(4, 2)?.subMask,
    SUB_TR | SUB_BR,
    '2nd shifted UP shot must chip ONLY TL, leaving entire right half TR|BR standing!',
  );
  assert.equal(
    map.isTankPassableCell(4, 2, null),
    false,
    'Remaining vertical right half TR|BR still blocks tank movement',
  );

  // Case B: Horizontal RIGHT shot shifted to top edge (y = 33) chips ONLY TR, leaving BR standing!
  const hProjs = [
    new Projectile({
      id: 'lat_right_top',
      ownerId: 'p1',
      ownerTeam: 'PLAYER',
      ownerPlayerId: 1,
      kind: 'PRIMARY',
      x: 56,
      y: 33, // aligned with TOP half [32..40], away from BOTTOM half [40..48]!
      direction: 'RIGHT',
      speed: 260,
      damage: 1,
      powerLevel: 0,
    }),
  ];
  for (let i = 0; i < 20 && hProjs.length > 0; i++) {
    combat.stepProjectiles(FIXED_DT, hProjs, map, base, [], events, {
      friendlyFireBullets: false,
    });
  }
  assert.equal(map.getCell(4, 2)?.type, 'BRICK');
  assert.equal(
    map.getCell(4, 2)?.subMask,
    SUB_BR,
    'Top-shifted horizontal RIGHT shot must chip ONLY TR, leaving lone BR corner standing!',
  );
});

test('M4.4: 0-armor equipment rule — shield === 0 tank wearing equipment dies immediately with ZERO drop (PRIMARY, frontal FRONTAL_ARMOR, AP, HE, GRENADE), while shield >= 1 still blocks/drops', () => {
  const map = TileMap.fromGrid(Array.from({ length: 12 }, () => '.'.repeat(12)));
  const base = new BaseEagle(0, 10);
  const combat = new CombatSystem();
  const events = new EventQueue();

  const fireShotAt = (
    kind: 'PRIMARY' | 'AP_SHELL' | 'HE_SHELL',
    target: Tank,
  ) => {
    events.clear();
    const projs = [
      new Projectile({
        id: `shot_${kind}_${Math.random()}`,
        ownerId: 'p1',
        ownerTeam: 'PLAYER',
        ownerPlayerId: 1,
        kind,
        x: target.x + 16,
        y: target.y + target.height + 6,
        direction: 'UP',
        speed: 300,
        damage: kind === 'HE_SHELL' ? 3 : 1,
        powerLevel: 1,
      }),
    ];
    let drops = 0;
    for (let i = 0; i < 12 && projs.length > 0; i++) {
      const res = combat.stepProjectiles(FIXED_DT, projs, map, base, [target], events, {
        friendlyFireBullets: false,
      });
      drops += res.equipmentDrops.length;
    }
    return { drops, evs: events.consume() };
  };

  // (a1) 0-armor tank wearing AMPHIBIOUS hit by PRIMARY -> instant death, ZERO drop
  const zeroPrimary = new Tank({
    id: 'z_pri',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 0,
    equipment: 'AMPHIBIOUS',
  });
  const r1 = fireShotAt('PRIMARY', zeroPrimary);
  assert.equal(zeroPrimary.alive, false, '0-armor tank with equipment must die in 1 PRIMARY hit');
  assert.equal(zeroPrimary.equipment, null);
  assert.equal(r1.drops, 0, '0-armor tank must NOT drop equipment on PRIMARY kill');
  assert.equal(r1.evs.some((e) => e.type === 'EQUIPMENT_DROPPED'), false);

  // (a2) 0-armor tank wearing FRONTAL_ARMOR facing shooter -> cannot even front-bounce! Dies in 1 hit, ZERO drop
  const zeroFrontal = new Tank({
    id: 'z_front',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    direction: 'DOWN', // opposite to UP projectile!
    shield: 0,
    equipment: 'FRONTAL_ARMOR',
  });
  const rFront = fireShotAt('PRIMARY', zeroFrontal);
  assert.equal(zeroFrontal.alive, false, '0-armor tank with FRONTAL_ARMOR cannot block frontal shots');
  assert.equal(zeroFrontal.equipment, null);
  assert.equal(rFront.drops, 0, '0-armor tank with FRONTAL_ARMOR drops ZERO equipment');
  assert.equal(rFront.evs.some((e) => e.type === 'ARMOR_BLOCKED'), false);

  // (a3) 0-armor tank wearing RAINBOW_FRAME hit by AP_SHELL -> instant death, ZERO drop
  const zeroAp = new Tank({
    id: 'z_ap',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 0,
    equipment: 'RAINBOW_FRAME',
  });
  const rAp = fireShotAt('AP_SHELL', zeroAp);
  assert.equal(zeroAp.alive, false);
  assert.equal(zeroAp.equipment, null);
  assert.equal(rAp.drops, 0, '0-armor tank must NOT drop equipment on AP_SHELL kill');

  // (a4) 0-armor tank wearing SNOW_TREADS hit by HE_SHELL -> instant death, ZERO drop
  const zeroHe = new Tank({
    id: 'z_he',
    team: 'ENEMY',
    enemyType: 'STANDARD',
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 0,
    equipment: 'SNOW_TREADS',
  });
  const rHe = fireShotAt('HE_SHELL', zeroHe);
  assert.equal(zeroHe.alive, false);
  assert.equal(zeroHe.equipment, null);
  assert.equal(rHe.drops, 0, '0-armor tank must NOT drop equipment on HE_SHELL kill');

  // (a5) GRENADE on mixed enemies: 0-armor drops ZERO, >=1-armor drops equipment!
  const gGrid = Array.from({ length: 14 }, () => '.'.repeat(14));
  gGrid[12] = '......QQ......';
  gGrid[13] = '......QQ......';
  const grenadeLevel: LevelDefinition = {
    id: 'm4-grenade-armor-rule',
    name: 'Grenade Armor Rule',
    description: '0-armor vs >=1-armor grenade equipment drop test',
    cols: 14,
    rows: 14,
    grid: gGrid,
    baseGrid: { col: 6, row: 12 },
    playerSpawns: { 1: { col: 2, row: 10 }, 2: { col: 10, row: 10 } },
    enemySpawns: [
      { col: 2, row: 0 },
      { col: 10, row: 0 },
    ],
    maxActiveEnemies: 2,
    enemyWave: [
      { enemyType: 'STANDARD', shield: 0, equipment: 'RAINBOW_FRAME' },
      { enemyType: 'RAPID', shield: 1, equipment: 'SNOW_TREADS' },
    ],
  };
  const engine = new GameEngine({ levels: [grenadeLevel], mode: '1P', autoStart: true });
  for (let i = 0; i < 200 && engine.getEnemies().length < 2; i++) {
    engine.stepFixed({});
  }
  assert.equal(engine.getEnemies().length, 2);
  const [p1] = engine.getPlayers();
  engine.spawnPickupAt('GRENADE', Math.round(p1.x / HALF_TILE_SIZE), Math.round(p1.y / HALF_TILE_SIZE));
  engine.consumeEvents();
  engine.stepFixed({});
  const gEvs = engine.consumeEvents();
  assert.equal(engine.getEnemies().length, 0);
  assert.equal(
    gEvs.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'RAINBOW_FRAME'),
    false,
    'GRENADE must NOT drop equipment from 0-armor enemy',
  );
  assert.ok(
    gEvs.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'SNOW_TREADS'),
    'GRENADE MUST drop equipment from >=1-armor enemy',
  );

  // (b) >=1-armor tank wearing equipment still absorbs 1 hit and drops equipment cleanly!
  const armoredTank = new Tank({
    id: 'arm_1',
    team: 'ENEMY',
    enemyType: 'RAPID',
    x: 4 * HALF_TILE_SIZE,
    y: 4 * HALF_TILE_SIZE,
    direction: 'DOWN',
    shield: 1,
    equipment: 'RAINBOW_FRAME',
  });
  const rArm = fireShotAt('PRIMARY', armoredTank);
  assert.equal(armoredTank.alive, true, '>=1-armor tank survives hit absorbed by equipment');
  assert.equal(armoredTank.shield, 1, 'Armor bar stays untouched when equipment absorbs the hit');
  assert.equal(armoredTank.equipment, null, 'Worn equipment pops off after absorbing 1 hit');
  assert.equal(rArm.drops, 1, '>=1-armor tank MUST drop absorbed equipment for map circulation');
  assert.ok(rArm.evs.some((e) => e.type === 'EQUIPMENT_DROPPED' && e.equipment === 'RAINBOW_FRAME'));
});

test('M4.5: RAINBOW_FRAME (5th equipment) boosts move speed, primary fire cooldown, and primary bullet speed symmetrically', () => {
  assert.ok(ALL_EQUIPMENT_TYPES.includes('RAINBOW_FRAME'));
  assert.equal(getPickupCategory('RAINBOW_FRAME'), 'EQUIPMENT');

  const combat = new CombatSystem();
  const events = new EventQueue();

  // Compare baseline player vs RAINBOW_FRAME player
  const basePlayer = new Tank({
    id: 'p_base',
    team: 'PLAYER',
    playerId: 1,
    x: 64,
    y: 64,
    direction: 'UP',
    primaryLevel: 1,
    speedLevel: 1,
  });
  const rainbowPlayer = new Tank({
    id: 'p_rainbow',
    team: 'PLAYER',
    playerId: 2,
    x: 128,
    y: 64,
    direction: 'UP',
    primaryLevel: 1,
    speedLevel: 1,
    equipment: 'RAINBOW_FRAME',
  });

  // 1. Move speed boost (+25%)
  assert.ok(
    Math.abs(rainbowPlayer.getMoveSpeed() - basePlayer.getMoveSpeed() * RAINBOW_SPEED_MULTIPLIER) < 1e-6,
    'RAINBOW_FRAME must multiply tank move speed by RAINBOW_SPEED_MULTIPLIER (1.25x)',
  );

  // 2. Primary fire cooldown & bullet speed boost
  const cfg = getPrimaryWeaponConfig(1);
  const projectiles: Projectile[] = [];
  const pBaseShot = combat.tryFirePrimary(basePlayer, projectiles, events);
  const pRainbowShot = combat.tryFirePrimary(rainbowPlayer, projectiles, events);

  assert.ok(pBaseShot && pRainbowShot);
  assert.ok(
    Math.abs(pRainbowShot.speed - cfg.bulletSpeed * RAINBOW_BULLET_SPEED_MULTIPLIER) < 1e-6,
    'RAINBOW_FRAME must multiply primary bullet speed by RAINBOW_BULLET_SPEED_MULTIPLIER (1.2x)',
  );
  assert.ok(
    Math.abs(rainbowPlayer.fireCooldown - cfg.cooldown * RAINBOW_FIRE_COOLDOWN_MULTIPLIER) < 1e-6,
    'RAINBOW_FRAME must multiply primary fireCooldown by RAINBOW_FIRE_COOLDOWN_MULTIPLIER (0.72x)',
  );
  assert.ok(rainbowPlayer.fireCooldown < basePlayer.fireCooldown);
  assert.ok(pRainbowShot.speed > pBaseShot.speed);

  // 3. Symmetry on ENEMY tank wearing RAINBOW_FRAME
  const baseEnemy = new Tank({
    id: 'e_base',
    team: 'ENEMY',
    enemyType: 'RAPID',
    x: 64,
    y: 128,
    direction: 'DOWN',
  });
  const rainbowEnemy = new Tank({
    id: 'e_rainbow',
    team: 'ENEMY',
    enemyType: 'RAPID',
    x: 128,
    y: 128,
    direction: 'DOWN',
    equipment: 'RAINBOW_FRAME',
  });
  assert.ok(
    Math.abs(rainbowEnemy.getMoveSpeed() - baseEnemy.getMoveSpeed() * RAINBOW_SPEED_MULTIPLIER) < 1e-6,
    'RAINBOW_FRAME speed boost must apply symmetrically to enemy tanks',
  );
  const eRainbowShot = combat.tryFirePrimary(rainbowEnemy, projectiles, events);
  assert.ok(eRainbowShot);
  const eCfg = getPrimaryWeaponConfig(0);
  assert.ok(
    Math.abs(eRainbowShot.speed - eCfg.bulletSpeed * RAINBOW_BULLET_SPEED_MULTIPLIER) < 1e-6,
    'RAINBOW_FRAME bullet speed boost must apply symmetrically to enemy tanks',
  );
  assert.ok(
    Math.abs(rainbowEnemy.fireCooldown - eCfg.cooldown * RAINBOW_FIRE_COOLDOWN_MULTIPLIER) < 1e-6,
    'RAINBOW_FRAME fire cooldown boost must apply symmetrically to enemy tanks',
  );
});
