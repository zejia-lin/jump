import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BASE_START_LIVES,
  CELL_SIZE,
  FIXED_DT,
  HALF_WALL_HEIGHT,
  PLAYER_HULL_TURN_RATE,
  SUB_ALL_8,
  SUB_LOWER_MASK,
  SUB_UPPER_MASK,
  TANK_RADIUS,
  TANK_TURRET_Y,
  forwardToYaw,
  subVoxelIndex,
} from '../constants.ts';
import { GameSim3D } from '../GameSim3D.ts';
import { LEVELS_3D } from '../levels.ts';
import type { LevelDefinition3D, PlayerIntent3D } from '../types.ts';
import { VoxelMap3D } from '../world/VoxelMap3D.ts';

function idleIntent(overrides: Partial<PlayerIntent3D> = {}): PlayerIntent3D {
  return {
    moveForward: 0,
    moveRight: 0,
    aimYaw: 0,
    aimPitch: 0,
    cameraYaw: 0,
    drivingMode: 'CAMERA_RELATIVE',
    firePrimary: false,
    fireSecondary: false,
    ...overrides,
  };
}

function makeCustomLevel(
  gridRows: string[],
  overrides: Partial<LevelDefinition3D> = {},
): LevelDefinition3D {
  const cols = gridRows[0].length;
  const rows = gridRows.length;
  return {
    id: 'test-level',
    name: 'Test Arena',
    subtitle: 'Unit test arena',
    cols,
    rows,
    grid: gridRows,
    playerSpawn: { col: 4, row: rows - 4 },
    baseGrid: { col: Math.floor(cols / 2) - 1, row: rows - 2 },
    enemySpawns: [{ col: 4, row: 0 }],
    maxActiveEnemies: 4,
    enemyWave: [],
    groundStyle: LEVELS_3D[0].groundStyle,
    ...overrides,
  };
}

function makeBlankGrid(cols: number, rows: number): string[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => '.'));
}

function gridToStrings(grid: string[][]): string[] {
  return grid.map((r) => r.join(''));
}

describe('Tank3D Pure Simulation & Physics', () => {
  it('loads all 4 levels cleanly with valid spawns and initial voxel HP', () => {
    assert.equal(LEVELS_3D.length, 4);
    for (let i = 0; i < LEVELS_3D.length; i++) {
      const level = LEVELS_3D[i];
      const map = new VoxelMap3D(level);
      assert.equal(map.cols, 64);
      assert.equal(map.rows, 42);

      // Player spawn unobstructed
      const px = (level.playerSpawn.col + 1) * CELL_SIZE;
      const pz = (level.playerSpawn.row + 1) * CELL_SIZE;
      assert.equal(
        map.canCircleOccupy(px, pz, TANK_RADIUS, false),
        true,
        `player spawn blocked on ${level.id}`,
      );

      // Check brick / reinforced brick initial sub-voxel masks & HP
      let brickChecked = false;
      let reinforcedChecked = false;
      for (const cell of map.toAllCellSnapshots()) {
        if (cell.type === 'BRICK' && !brickChecked) {
          assert.equal(cell.subMask, SUB_ALL_8);
          assert.deepEqual(cell.subHp, [1, 1, 1, 1, 1, 1, 1, 1]);
          assert.equal(cell.hp, 8);
          assert.equal(cell.maxHp, 8);
          brickChecked = true;
        }
        if (cell.type === 'REINFORCED_BRICK' && !reinforcedChecked) {
          assert.equal(cell.subMask, SUB_ALL_8);
          assert.deepEqual(cell.subHp, [3, 3, 3, 3, 3, 3, 3, 3]);
          assert.equal(cell.hp, 24);
          assert.equal(cell.maxHp, 24);
          reinforcedChecked = true;
        }
      }
      assert.equal(reinforcedChecked, true, `expected reinforced brick on ${level.id}`);

      // Sim starts and spawns enemies cleanly
      const sim = new GameSim3D(LEVELS_3D);
      assert.equal(sim.getStatus(), 'MENU');
      sim.startLevel(i);
      assert.equal(sim.getStatus(), 'PLAYING');
      for (let t = 0; t < 40; t++) {
        sim.stepFixed(idleIntent());
      }
      const snap = sim.getSnapshot();
      assert.ok(snap.enemiesAlive >= 1, `expected enemy spawn on ${level.id}`);
      assert.equal(snap.base.lives, BASE_START_LIVES);
    }
  });

  it('supports 2x2x2 sub-voxel destruction, waist-high 1.2m cover shooting, and sub-column passability', () => {
    const g = makeBlankGrid(16, 16);
    g[8][8] = 'B';
    g[8][10] = 'R';
    g[14][14] = 'Q';
    const level = makeCustomLevel(gridToStrings(g), {
      baseGrid: { col: 14, row: 14 },
    });
    const map = new VoxelMap3D(level);
    const rev0 = map.mapRevision;

    // Horizontal ray at TANK_TURRET_Y (1.32m) hits upper layer of BRICK (8,8)
    const cx = (8 + 0.5) * CELL_SIZE;
    const cz = (8 + 0.5) * CELL_SIZE;
    const hitFull = map.raycastSegment(cx, TANK_TURRET_Y, cz + 4, cx, TANK_TURRET_Y, cz - 4);
    assert.ok(hitFull !== null && hitFull.kind === 'CELL');
    if (!hitFull) throw new Error('expected hitFull');
    assert.equal(hitFull.col, 8);
    assert.equal(hitFull.row, 8);
    assert.ok(hitFull.subIndex >= 4, 'expected upper layer hit at y=1.32m');

    // Destroy all 4 upper sub-voxels (bits 4..7) -> leaves 1.2m waist-high lower cover
    for (let s = 4; s < 8; s++) {
      const res = map.damageSubVoxel(8, 8, s, 1, false);
      assert.equal(res.destroyed, true);
    }
    const cellAfterUpper = map.getCell(8, 8)!;
    assert.equal(cellAfterUpper.subMask, SUB_LOWER_MASK);
    assert.equal(cellAfterUpper.hp, 4);
    assert.ok(map.mapRevision > rev0);
    const dirty = map.consumeDirtyCells();
    assert.equal(dirty.length, 1);
    assert.equal(dirty[0].subMask, SUB_LOWER_MASK);
    assert.equal(map.consumeDirtyCells().length, 0);

    // Shot at y = 1.32m now flies CLEANLY OVER the 1.2m lower cover!
    const overShot = map.raycastSegment(cx, TANK_TURRET_Y, cz + 4, cx, TANK_TURRET_Y, cz - 4);
    assert.equal(overShot, null, 'shot at 1.32m should clear 1.2m waist-high cover');

    // Shot at y = 0.6m STILL hits lower layer!
    const lowShot = map.raycastSegment(cx, 0.6, cz + 4, cx, 0.6, cz - 4);
    assert.ok(lowShot !== null && lowShot.kind === 'CELL');
    if (!lowShot) throw new Error('expected lowShot');
    assert.ok(lowShot.subIndex >= 0 && lowShot.subIndex < 4);

    // Tank still blocked by lower sub-columns
    assert.equal(map.canCircleOccupy(cx, cz, 0.5, false), false);

    // Clear all 4 lower sub-voxels -> cell becomes EMPTY and tank passes freely
    for (let s = 0; s < 4; s++) {
      map.damageSubVoxel(8, 8, s, 1, false);
    }
    assert.equal(map.getCell(8, 8)!.type, 'EMPTY');
    assert.equal(map.canCircleOccupy(cx, cz, 0.5, false), true);

    // Verify REINFORCED_BRICK sub-voxel takes 3 damage to destroy
    const rSub = subVoxelIndex(0, 0, 1);
    assert.equal(map.damageSubVoxel(10, 8, rSub, 1, false).destroyed, false);
    assert.equal(map.damageSubVoxel(10, 8, rSub, 1, false).destroyed, false);
    assert.equal(map.damageSubVoxel(10, 8, rSub, 1, false).destroyed, true);
    assert.equal(map.getCell(10, 8)!.subMask & (1 << rSub), 0);
    assert.equal(map.getCell(10, 8)!.hp, 21);
  });

  it('resolves smooth circular wall-sliding collision, river/amphibious passability, and camera raycast', () => {
    const g = makeBlankGrid(20, 20);
    // Horizontal steel wall across row 6, river across row 10
    for (let c = 2; c < 18; c++) {
      g[6][c] = 'S';
      g[10][c] = 'W';
    }
    const map = new VoxelMap3D(makeCustomLevel(gridToStrings(g)));

    // Sliding diagonally north-east into the south face of row 6 steel wall
    const wallSouthZ = 7 * CELL_SIZE;
    let x = 8 * CELL_SIZE;
    let z = wallSouthZ + TANK_RADIUS + 0.2;
    for (let step = 0; step < 30; step++) {
      const res = map.resolveCircleCollision(x + 0.15, z - 0.15, TANK_RADIUS, false);
      x = res.x;
      z = res.z;
    }
    // Tank must slide smoothly east (+X) without penetrating the wall (z >= wallSouthZ + TANK_RADIUS)
    assert.ok(x > 8 * CELL_SIZE + 3.5, `expected smooth slide east, got x=${x}`);
    assert.ok(z >= wallSouthZ + TANK_RADIUS - 1e-4, `penetrated wall: z=${z}`);

    // Arena clamping
    const clampRes = map.resolveCircleCollision(-5, -5, TANK_RADIUS, false);
    assert.equal(clampRes.x, TANK_RADIUS);
    assert.equal(clampRes.z, TANK_RADIUS);

    // River blocks standard tank, passable with amphibious
    const riverX = 8 * CELL_SIZE;
    const riverZ = 10.5 * CELL_SIZE;
    assert.equal(map.canCircleOccupy(riverX, riverZ, TANK_RADIUS, false), false);
    assert.equal(map.canCircleOccupy(riverX, riverZ, TANK_RADIUS, true), true);

    // Camera raycast stops 0.35m before steel wall
    const camStartZ = wallSouthZ + 4.0;
    const safeDist = map.raycastCamera(8 * CELL_SIZE, 1.5, camStartZ, 0, 0, -1, 10.0);
    assert.ok(safeDist >= 1.2 && safeDist <= 4.0 - 0.35 + 0.16, `unexpected safeDist=${safeDist}`);
  });

  it('supports Mode 2 CAMERA_RELATIVE, Mode 1 TANK_STEER, and snow drift vs SNOW_TREADS', () => {
    const g = makeBlankGrid(24, 24);
    for (let r = 4; r <= 18; r++) {
      for (let c = 12; c <= 20; c++) {
        g[r][c] = 'I';
      }
    }
    const level = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 5, row: 12 },
      baseGrid: { col: 20, row: 20 },
    });
    const sim = new GameSim3D([level]);
    sim.startLevel(0);

    // Mode 2: cameraYaw = -PI/2 (facing East +X), moveForward = +1 -> moves East (+X) and aligns hullYaw
    const startX = sim.getSnapshot().player.x;
    for (let i = 0; i < 30; i++) {
      sim.stepFixed(
        idleIntent({
          drivingMode: 'CAMERA_RELATIVE',
          cameraYaw: -Math.PI / 2,
          moveForward: 1,
          aimYaw: Math.PI / 2, // independent turret pointing West!
        }),
      );
    }
    const snapMode2 = sim.getSnapshot();
    assert.ok(snapMode2.player.x > startX + 3.0, 'Mode 2 should move East along cameraYaw');
    assert.ok(Math.abs(snapMode2.player.hullYaw - -Math.PI / 2) < 0.15, 'hullYaw should align East');
    assert.ok(Math.abs(snapMode2.player.turretYaw - Math.PI / 2) < 0.2, 'turret should aim independently West');

    // Mode 1: TANK_STEER D (+1 moveRight) decreases hullYaw by -moveRight * PLAYER_HULL_TURN_RATE * dt
    const yawBefore = snapMode2.player.hullYaw;
    sim.stepFixed(
      idleIntent({
        drivingMode: 'TANK_STEER',
        moveRight: 1,
        moveForward: 0,
      }),
    );
    const yawAfter = sim.getSnapshot().player.hullYaw;
    const expectedDelta = -PLAYER_HULL_TURN_RATE * FIXED_DT;
    let diff = yawAfter - yawBefore;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff <= -Math.PI) diff += Math.PI * 2;
    assert.ok(Math.abs(diff - expectedDelta) < 1e-4, `Mode 1 turn mismatch: ${diff} vs ${expectedDelta}`);

    // Snow drift comparison: drive onto snow (col 12..20), release gas, compare coasting with & without SNOW_TREADS
    const snowLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 15, row: 10 },
      baseGrid: { col: 2, row: 20 },
    });
    const simDrift = new GameSim3D([snowLevel]);
    simDrift.startLevel(0);
    for (let i = 0; i < 40; i++) {
      simDrift.stepFixed(idleIntent({ moveForward: 1 }));
    }
    assert.equal(simDrift.getSnapshot().player.onSnow, true);
    const speedAtRelease = Math.hypot(simDrift.getSnapshot().player.vx, simDrift.getSnapshot().player.vz);
    for (let i = 0; i < 15; i++) {
      simDrift.stepFixed(idleIntent({ moveForward: 0 }));
    }
    const driftSpeedAfter = Math.hypot(simDrift.getSnapshot().player.vx, simDrift.getSnapshot().player.vz);

    const simTreads = new GameSim3D([snowLevel]);
    simTreads.startLevel(0);
    simTreads.setTestEquipment('SNOW_TREADS');
    for (let i = 0; i < 40; i++) {
      simTreads.stepFixed(idleIntent({ moveForward: 1 }));
    }
    for (let i = 0; i < 15; i++) {
      simTreads.stepFixed(idleIntent({ moveForward: 0 }));
    }
    const treadsSpeedAfter = Math.hypot(simTreads.getSnapshot().player.vx, simTreads.getSnapshot().player.vz);
    assert.ok(speedAtRelease > 5.0);
    assert.ok(
      driftSpeedAfter > treadsSpeedAfter * 3,
      `Expected snow drift (${driftSpeedAfter}) >> SNOW_TREADS (${treadsSpeedAfter})`,
    );
  });

  it('supports continuous primary fire, zero primary-vs-primary cancellation, MG interception, AP pierce, HE splash, and Flame burn', () => {
    // 0. Continuous hold-to-fire primary & zero primary-vs-primary bullet cancellation
    const gPrim = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) gPrim[0][c] = 'S';
    const primLevel = makeCustomLevel(gridToStrings(gPrim), {
      playerSpawn: { col: 9, row: 14 },
      enemySpawns: [{ col: 9, row: 4 }],
      baseGrid: { col: 2, row: 18 },
      enemyWave: [
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
      ],
    });
    const simPrim = new GameSim3D([primLevel]);
    simPrim.startLevel(0);
    let firedCount = 0;
    let sawEnemyAndPlayerPrimaryTogether = false;
    for (let t = 0; t < 180; t++) {
      simPrim.stepFixed(idleIntent({ aimYaw: 0, firePrimary: true }));
      const evs = simPrim.consumeEvents();
      for (const e of evs) {
        if (e.type === 'TANK_FIRED' && e.team === 'PLAYER' && e.kind === 'PRIMARY') {
          firedCount += 1;
        }
      }
      const snap = simPrim.getSnapshot();
      const hasPlayerP = snap.projectiles.some((p) => p.team === 'PLAYER' && p.kind === 'PRIMARY');
      const hasEnemyP = snap.projectiles.some((p) => p.team === 'ENEMY' && p.kind === 'PRIMARY');
      if (hasPlayerP && hasEnemyP) {
        sawEnemyAndPlayerPrimaryTogether = true;
      }
      // Verify no mid-air BULLET_BOUNCED with tileType === 'EMPTY' occurs between primaries
      assert.equal(
        evs.some((e) => e.type === 'BULLET_BOUNCED' && e.tileType === 'EMPTY'),
        false,
        'Primary shells must NOT cancel each other mid-air',
      );
    }
    assert.ok(firedCount >= 4, `Hold-to-fire should fire multiple shots, got ${firedCount}`);
    assert.equal(sawEnemyAndPlayerPrimaryTogether, true, 'Both teams primary shells should coexist in flight');

    // 1. AP_SHELL breaks STEEL, pierces multiple bricks & 1-hit kills shield=5 enemy
    const g = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) {
      g[0][c] = 'S';
    }
    for (let c = 7; c <= 12; c++) {
      g[10][c] = 'S'; // Steel wall between player and enemy
      g[8][c] = 'B'; // Brick behind steel
    }
    const apLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 9, row: 14 },
      enemySpawns: [{ col: 9, row: 4 }],
      baseGrid: { col: 9, row: 18 },
      enemyWave: [
        {
          enemyType: 'ARMOR_PIERCING',
          shield: 5,
          colorVariant: 0,
          isElite: true,
          equipment: 'FRONTAL_ARMOR',
        },
      ],
    });
    const simAp = new GameSim3D([apLevel]);
    simAp.startLevel(0);
    simAp.setTestSecondaryWeapon('AP_SHELL');

    // Step until enemy spawns and its 0.8s spawn invuln expires
    for (let t = 0; t < 75; t++) {
      simAp.stepFixed(idleIntent());
    }
    const enemyBefore = simAp.getSnapshot().enemies[0];
    assert.ok(enemyBefore, 'enemy should have spawned');
    assert.equal(enemyBefore.shield, 5);

    // Aim directly at enemy (through STEEL and BRICK!) and fire AP_SHELL
    const pSnap = simAp.getSnapshot().player;
    const aimYaw = forwardToYaw(enemyBefore.x - pSnap.x, enemyBefore.z - pSnap.z);
    for (let t = 0; t < 65; t++) {
      simAp.stepFixed(
        idleIntent({
          aimYaw,
          fireSecondary: t === 5,
        }),
      );
    }
    const snapAfterAp = simAp.getSnapshot();
    const steelBroken = snapAfterAp.cells.some(
      (c) => c.row === 10 && c.col >= 7 && c.col <= 12 && c.type === 'EMPTY',
    );
    assert.equal(steelBroken, true, 'AP_SHELL must destroy STEEL');
    assert.equal(snapAfterAp.enemiesAlive, 0, 'AP_SHELL must pierce and 1-hit kill shield=5 enemy');
    assert.equal(snapAfterAp.status, 'STAGE_CLEAR');

    // 2. HE_SHELL breaks brick in splash radius, never steel/energy, deals 3-4 dmg & slows survivor
    const gHe = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) gHe[0][c] = 'S';
    gHe[9][10] = 'B';
    gHe[9][11] = 'S';
    gHe[9][9] = 'E';
    const heLevel = makeCustomLevel(gridToStrings(gHe), {
      playerSpawn: { col: 9, row: 14 },
      enemySpawns: [{ col: 9, row: 6 }],
      baseGrid: { col: 2, row: 18 },
      enemyWave: [
        {
          enemyType: 'ARMOR_PIERCING',
          shield: 5,
          colorVariant: 0,
          isElite: false,
          equipment: null,
        },
      ],
    });
    const simHe = new GameSim3D([heLevel]);
    simHe.startLevel(0);
    simHe.setTestSecondaryWeapon('HE_SHELL');
    for (let t = 0; t < 25; t++) simHe.stepFixed(idleIntent());
    // Wait for enemy invuln (0.8s = 48 ticks) to expire
    for (let t = 0; t < 55; t++) simHe.stepFixed(idleIntent());

    const heEnemy = simHe.getSnapshot().enemies[0];
    const hePlayer = simHe.getSnapshot().player;
    const heYaw = forwardToYaw(heEnemy.x - hePlayer.x, heEnemy.z - hePlayer.z);
    for (let t = 0; t < 40; t++) {
      simHe.stepFixed(idleIntent({ aimYaw: heYaw, fireSecondary: t === 5 }));
    }
    const snapHe = simHe.getSnapshot();
    assert.equal(snapHe.cells.find((c) => c.col === 11 && c.row === 9)!.type, 'STEEL');
    assert.equal(snapHe.cells.find((c) => c.col === 9 && c.row === 9)!.type, 'ENERGY_WALL');
    assert.equal(snapHe.cells.find((c) => c.col === 10 && c.row === 9)!.type, 'EMPTY');
    if (snapHe.enemies[0]) {
      assert.ok(snapHe.enemies[0].shield <= 2, 'HE splash should deal 3-4 dmg');
      assert.ok(snapHe.enemies[0].slowedTimer > 0, 'HE should slow surviving target');
    }

    // 3. FLAME_SHELL ignites FOREST (3.5s burn -> scorched) and creates fireZones
    const gFl = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) gFl[0][c] = 'S';
    gFl[10][10] = 'F';
    gFl[9][10] = 'F';
    gFl[8][10] = 'S';
    const flLevel = makeCustomLevel(gridToStrings(gFl), {
      playerSpawn: { col: 9, row: 14 },
      baseGrid: { col: 2, row: 18 },
      enemyWave: [
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
      ],
      enemySpawns: [{ col: 16, row: 2 }],
    });
    const simFl = new GameSim3D([flLevel]);
    simFl.startLevel(0);
    simFl.setTestSecondaryWeapon('FLAME_SHELL');
    for (let t = 0; t < 35; t++) {
      simFl.stepFixed(idleIntent({ aimYaw: 0, fireSecondary: t === 1 }));
    }
    let snapFl = simFl.getSnapshot();
    const forestBurning = snapFl.cells.find((c) => c.col === 10 && c.row === 10)!;
    assert.equal(forestBurning.burning, true, 'FLAME_SHELL should ignite FOREST');
    assert.ok(snapFl.fireZones.length >= 1, 'FLAME_SHELL should create burning fireZones');

    // Step 4 seconds -> burning forest transitions to scorched
    for (let t = 0; t < 240; t++) {
      simFl.stepFixed(idleIntent());
    }
    snapFl = simFl.getSnapshot();
    const forestScorched = snapFl.cells.find((c) => c.col === 10 && c.row === 10)!;
    assert.equal(forestScorched.burning, false);
    assert.equal(forestScorched.scorched, true, 'forest should become scorched after 3.5s');

    // 4. MACHINE_GUN intercepts enemy shell within 0.7m radius
    const gMg = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) gMg[0][c] = 'S';
    const mgLevel = makeCustomLevel(gridToStrings(gMg), {
      playerSpawn: { col: 9, row: 14 },
      enemySpawns: [{ col: 9, row: 4 }],
      baseGrid: { col: 2, row: 18 },
      enemyWave: [
        { enemyType: 'RAPID', shield: 2, colorVariant: 0, isElite: false, equipment: null },
      ],
    });
    const simMg = new GameSim3D([mgLevel]);
    simMg.startLevel(0);
    simMg.setTestSecondaryWeapon('MACHINE_GUN');
    let intercepted = false;
    for (let t = 0; t < 260; t++) {
      const snap = simMg.getSnapshot();
      const enemy = snap.enemies[0];
      const aim = enemy
        ? forwardToYaw(enemy.x - snap.player.x, enemy.z - snap.player.z)
        : 0;
      simMg.stepFixed(idleIntent({ aimYaw: aim, fireSecondary: true }));
      const evs = simMg.consumeEvents();
      if (evs.some((e) => e.type === 'BULLET_BOUNCED' && e.tileType === 'EMPTY')) {
        intercepted = true;
        break;
      }
    }
    assert.equal(intercepted, true, 'MACHINE_GUN should intercept incoming enemy shell');
  });

  it('enforces 3D FRONTAL_ARMOR dot-product cone and 0-armor instant death rule', () => {
    const g = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) g[0][c] = 'S';
    // Enemy faces South (hullYaw = PI) toward player at south -> frontal shot!
    const armorLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 9, row: 13 },
      enemySpawns: [{ col: 9, row: 6 }],
      baseGrid: { col: 2, row: 18 },
      enemyWave: [
        {
          enemyType: 'STANDARD',
          shield: 2,
          colorVariant: 0,
          isElite: false,
          equipment: 'FRONTAL_ARMOR',
        },
      ],
    });
    const sim = new GameSim3D([armorLevel]);
    sim.startLevel(0);
    // Let enemy spawn & invuln expire
    for (let t = 0; t < 75; t++) sim.stepFixed(idleIntent());

    const enemy = sim.getSnapshot().enemies[0];
    assert.ok(enemy);
    const player = sim.getSnapshot().player;
    const yawToEnemy = forwardToYaw(enemy.x - player.x, enemy.z - player.z);

    let armorBlocked = false;
    for (let t = 0; t < 35; t++) {
      sim.stepFixed(idleIntent({ aimYaw: yawToEnemy, firePrimary: t === 5 }));
      const evs = sim.consumeEvents();
      if (evs.some((e) => e.type === 'ARMOR_BLOCKED')) {
        armorBlocked = true;
        break;
      }
    }
    assert.equal(armorBlocked, true, 'FRONTAL_ARMOR must block frontal PRIMARY hit');
    assert.equal(sim.getSnapshot().enemies[0].shield, 2, 'Blocked hit must deal 0 dmg');

    // Now test 0-armor rule: enemy with shield=0 wearing equipment dies immediately in 1 primary hit
    const zeroArmorLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 9, row: 12 },
      enemySpawns: [{ col: 9, row: 6 }],
      baseGrid: { col: 2, row: 18 },
      enemyWave: [
        {
          enemyType: 'STANDARD',
          shield: 0,
          colorVariant: 0,
          isElite: false,
          equipment: 'SNOW_TREADS',
        },
      ],
    });
    const simZero = new GameSim3D([zeroArmorLevel]);
    simZero.startLevel(0);
    for (let t = 0; t < 75; t++) simZero.stepFixed(idleIntent());
    const e0 = simZero.getSnapshot().enemies[0];
    const p0 = simZero.getSnapshot().player;
    const yaw0 = forwardToYaw(e0.x - p0.x, e0.z - p0.z);
    for (let t = 0; t < 40; t++) {
      simZero.stepFixed(idleIntent({ aimYaw: yaw0, firePrimary: t === 5 }));
    }
    assert.equal(simZero.getSnapshot().enemiesAlive, 0, 'shield=0 tank must die in 1 hit');
  });

  it('handles Base Eagle HQ lives, 3s invuln grace, GAME_OVER, pause/menu, and computeActualBarrelAimPoint', () => {
    const g = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) g[0][c] = 'S';
    g[18][10] = 'Q';
    g[18][11] = 'Q';
    g[19][10] = 'Q';
    g[19][11] = 'Q';

    const level = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 4, row: 18 },
      baseGrid: { col: 10, row: 18 },
      enemySpawns: [{ col: 10, row: 12 }],
      enemyWave: [
        { enemyType: 'STANDARD', shield: 2, colorVariant: 0, isElite: false, equipment: null },
      ],
    });
    const sim = new GameSim3D([level]);
    sim.startLevel(0);

    // Verify computeActualBarrelAimPoint aims directly onto the Base Eagle when pointing East
    sim.stepFixed(idleIntent({ aimYaw: -Math.PI / 2, aimPitch: 0 }));
    for (let t = 0; t < 25; t++) {
      sim.stepFixed(idleIntent({ aimYaw: -Math.PI / 2, aimPitch: 0 }));
    }
    const aimPt = sim.computeActualBarrelAimPoint(50);
    assert.ok(Math.abs(aimPt.x - 10 * CELL_SIZE) < 0.6, `Expected aim point on base x, got ${aimPt.x}`);

    // Verify pause stops simulation ticks
    const tickBeforePause = sim.getSnapshot().tick;
    sim.togglePause();
    assert.equal(sim.getStatus(), 'PAUSED');
    sim.stepFixed(idleIntent({ firePrimary: true }));
    assert.equal(sim.getSnapshot().tick, tickBeforePause);
    sim.togglePause();
    assert.equal(sim.getStatus(), 'PLAYING');

    // Hit Base Eagle 1st time -> BASE_UNDER_ATTACK + 3s invuln
    let sawUnderAttack = false;
    let sawNearBase = false;
    for (let t = 0; t < 45; t++) {
      sim.stepFixed(idleIntent({ aimYaw: -Math.PI / 2, firePrimary: t === 1 }));
      const evs = sim.consumeEvents();
      if (evs.some((e) => e.type === 'BASE_UNDER_ATTACK')) sawUnderAttack = true;
      if (evs.some((e) => e.type === 'ENEMY_NEAR_BASE')) sawNearBase = true;
    }
    assert.equal(sawUnderAttack, true, 'Expected BASE_UNDER_ATTACK on 1st hit');
    assert.equal(sawNearBase, true, 'Expected ENEMY_NEAR_BASE when enemy spawns near base');
    assert.equal(sim.getSnapshot().base.lives, 1);
    assert.ok(sim.getSnapshot().base.invulnerableTimer > 1.5);

    // Immediate shot during 3s invuln grace must NOT destroy base
    for (let t = 0; t < 30; t++) {
      sim.stepFixed(idleIntent({ aimYaw: -Math.PI / 2, firePrimary: t === 1 }));
    }
    assert.equal(sim.getSnapshot().base.lives, 1);
    assert.equal(sim.getStatus(), 'PLAYING');

    // Wait out remaining 3s grace, then hit base 2nd time -> BASE_DESTROYED + GAME_OVER
    for (let t = 0; t < 200; t++) {
      sim.stepFixed(idleIntent({ aimYaw: -Math.PI / 2 }));
    }
    let sawDestroyed = false;
    for (let t = 0; t < 45; t++) {
      sim.stepFixed(idleIntent({ aimYaw: -Math.PI / 2, firePrimary: t === 1 }));
      const evs = sim.consumeEvents();
      if (evs.some((e) => e.type === 'BASE_DESTROYED')) sawDestroyed = true;
    }
    assert.equal(sawDestroyed, true, 'Expected BASE_DESTROYED on 2nd hit');
    assert.equal(sim.getStatus(), 'GAME_OVER');
    assert.equal(sim.getSnapshot().gameOverReason, 'BASE_DESTROYED');

    // Restart & returnToMenu work cleanly
    sim.restartLevel();
    assert.equal(sim.getStatus(), 'PLAYING');
    assert.equal(sim.getSnapshot().base.lives, BASE_START_LIVES);
    sim.returnToMenu();
    assert.equal(sim.getStatus(), 'MENU');

    // Verify SUB_UPPER_MASK & HALF_WALL_HEIGHT sanity
    assert.equal(SUB_LOWER_MASK | SUB_UPPER_MASK, SUB_ALL_8);
    assert.equal(HALF_WALL_HEIGHT, 1.2);
  });
});
