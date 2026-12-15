import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BASE_START_LIVES,
  CELL_SIZE,
  ENEMY_MAX_MINES,
  FIXED_DT,
  HALF_WALL_HEIGHT,
  HELMET_DURATION,
  MINE_ARM_DELAY,
  MINE_LAUNCH_DURATION,
  MINE_MAX_AMMO,
  PLAYER_HULL_TURN_RATE,
  SHOVEL_DURATION,
  SPIDER_WEB_DURATION,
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
import type { LevelDefinition3D, PickupKind3D, PlayerIntent3D } from '../types.ts';
import { FlowField3D } from '../world/FlowField3D.ts';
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
    chapter: 1,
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
  it('loads all 51 levels (stage-00..stage-50) cleanly with valid spawns, initial voxel HP, and 26 stage-00 showcase pickups', () => {
    assert.equal(LEVELS_3D.length, 51);
    assert.equal(LEVELS_3D[0].id, 'stage-00');
    assert.equal(LEVELS_3D[50].id, 'stage-50');

    let waterStageCount = 0;
    for (let i = 0; i < LEVELS_3D.length; i++) {
      const level = LEVELS_3D[i];
      const map = new VoxelMap3D(level);
      assert.equal(map.cols, 64, `cols mismatch on ${level.id}`);
      assert.equal(map.rows, 42, `rows mismatch on ${level.id}`);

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
      let hasRiver = false;
      for (const cell of map.toAllCellSnapshots()) {
        if (cell.type === 'RIVER') hasRiver = true;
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
      if (hasRiver) waterStageCount += 1;
      assert.equal(reinforcedChecked, true, `expected reinforced brick on ${level.id}`);
    }
    assert.ok(waterStageCount >= 5, `expected multiple water stages, got ${waterStageCount}`);

    // Stage 00 spawns all 26 unique persistent pickups
    const sim0 = new GameSim3D(LEVELS_3D);
    assert.equal(sim0.getStatus(), 'MENU');
    sim0.startLevel(0);
    assert.equal(sim0.getStatus(), 'PLAYING');
    const snap0 = sim0.getSnapshot();
    assert.equal(snap0.pickups.length, 26, 'stage-00 must spawn all 26 pickups');
    const uniqueKinds = new Set<PickupKind3D>(snap0.pickups.map((p) => p.kind));
    assert.equal(uniqueKinds.size, 26, 'all 26 stage-00 pickups must be unique kinds');
    assert.ok(
      snap0.pickups.every((p) => p.ttl === null),
      'stage-00 showcase pickups must persist forever (ttl === null)',
    );

    // Sample across chapters: sim starts and spawns enemies cleanly
    for (const idx of [0, 1, 10, 25, 40, 50]) {
      const sim = new GameSim3D(LEVELS_3D);
      sim.startLevel(idx);
      for (let t = 0; t < 40; t++) {
        sim.stepFixed(idleIntent());
      }
      const snap = sim.getSnapshot();
      assert.ok(snap.enemiesAlive >= 1, `expected enemy spawn on ${LEVELS_3D[idx].id}`);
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
      g[10][c] = 'S'; // Steel wall between player and enemy
      g[8][c] = 'B'; // Brick behind steel
    }
    // Keep enemy inside the central firing lane for deterministic AP pierce verification
    for (let r = 1; r <= 10; r++) {
      g[r][8] = 'S';
      g[r][11] = 'S';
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
      enemySpawns: [{ col: 9, row: 7 }],
      baseGrid: { col: 2, row: 18 },
      enemyWave: [
        {
          enemyType: 'STANDARD',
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

    const hePlayer = simHe.getSnapshot().player;
    const brickX = (10 + 0.5) * CELL_SIZE;
    const brickZ = (9 + 0.5) * CELL_SIZE;
    const heYaw = forwardToYaw(brickX - hePlayer.x, brickZ - hePlayer.z);
    let sawTankSlowed = false;
    for (let t = 0; t < 40; t++) {
      simHe.stepFixed(idleIntent({ aimYaw: heYaw, fireSecondary: t === 5 }));
      if (simHe.consumeEvents().some((e) => e.type === 'TANK_SLOWED')) {
        sawTankSlowed = true;
      }
    }
    const snapHe = simHe.getSnapshot();
    assert.equal(snapHe.cells.find((c) => c.col === 11 && c.row === 9)!.type, 'STEEL');
    assert.equal(snapHe.cells.find((c) => c.col === 9 && c.row === 9)!.type, 'ENERGY_WALL');
    assert.equal(snapHe.cells.find((c) => c.col === 10 && c.row === 9)!.type, 'EMPTY');
    assert.ok(snapHe.enemies[0], 'Expected surviving enemy');
    assert.ok(snapHe.enemies[0].shield <= 2, 'HE splash should deal 3-4 dmg');
    assert.ok(snapHe.enemies[0].slowedTimer > 0, 'HE should slow surviving target');
    assert.equal(sawTankSlowed, true, 'HE slow should emit TANK_SLOWED');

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

  it('supports concealed 3D mines: placement, detection, SNOW_TREADS immunity, HE clearing, wall preservation, and 3D parabolic launch', () => {
    // 1. Player MINE placement (50 ammo), arm delay, enemy trigger, NO wall breakage, and 3D launch arc
    const g = makeBlankGrid(24, 24);
    for (let c = 0; c < 24; c++) g[0][c] = 'S';
    // Put brick right beside mine lane to verify mines break NO walls
    g[10][8] = 'B';
    const mineLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 10, row: 16 },
      enemySpawns: [{ col: 10, row: 4 }],
      baseGrid: { col: 10, row: 21 },
      enemyWave: [
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
        { enemyType: 'STANDARD', shield: 5, colorVariant: 0, isElite: false, equipment: null },
      ],
      maxActiveEnemies: 6,
    });
    const sim = new GameSim3D([mineLevel]);
    sim.startLevel(0);
    sim.setTestSecondaryWeapon('MINE');
    assert.equal(sim.getSnapshot().player.secondaryMaxAmmo, MINE_MAX_AMMO);

    // Lay a cluster of mines along the enemy's approach lane from north to south
    let placedCount = 0;
    let sawDetonated = false;
    let sawLaunched = false;
    let sawMidAirY = false;
    let sawLandedAfterLaunch = false;
    const launchedIds = new Set<string>();

    const observeTick = () => {
      const evs = sim.consumeEvents();
      for (const e of evs) {
        if (e.type === 'MINE_PLACED') placedCount += 1;
        if (e.type === 'MINE_DETONATED') sawDetonated = true;
        if (e.type === 'TANK_LAUNCHED') {
          sawLaunched = true;
          launchedIds.add(e.tankId);
        }
      }
      const snap = sim.getSnapshot();
      for (const en of snap.enemies) {
        if (en.launching && en.y > 1.0) {
          sawMidAirY = true;
        }
        if (launchedIds.has(en.id) && !en.launching && en.y === 0) {
          sawLandedAfterLaunch = true;
        }
      }
    };

    for (let step = 0; step < 5; step++) {
      for (let t = 0; t < 20; t++) {
        sim.stepFixed(idleIntent({ moveForward: 1, fireSecondary: t === 10 }));
        observeTick();
      }
      for (let t = 0; t < 25; t++) {
        sim.stepFixed(idleIntent());
        observeTick();
      }
    }
    assert.ok(placedCount >= 4, `Expected multiple player mines laid, got ${placedCount}`);

    // Move player aside and observe enemies stepping on mines -> detonation & 3D parabolic launch (y > 0)
    for (let t = 0; t < 650; t++) {
      sim.stepFixed(idleIntent({ moveRight: t < 40 ? 1 : 0 }));
      observeTick();
      if (sawDetonated && sawLaunched && sawMidAirY && sawLandedAfterLaunch) {
        break;
      }
    }
    assert.equal(sawDetonated, true, 'Expected enemy to trigger player mine');
    assert.equal(sawLaunched, true, 'Expected 35% 3D launch across multiple mine hits');
    assert.equal(sawMidAirY, true, 'Expected launching tank to reach y > 1.0m mid-arc');
    assert.equal(sawLandedAfterLaunch, true, 'Expected launched tank to land back at y === 0');
    // Verify brick wall next to mine lane was NOT broken by mine blasts
    const brickCell = sim.getSnapshot().cells.find((c) => c.col === 8 && c.row === 10)!;
    assert.equal(brickCell.type, 'BRICK');
    assert.equal(brickCell.subMask, SUB_ALL_8);
    assert.ok(MINE_ARM_DELAY > 0 && MINE_LAUNCH_DURATION > 0);

    // 2. Concealed ENEMY MINELAYER mine: detection, SNOW_TREADS immunity, and HE_SHELL clearing
    const g2 = makeBlankGrid(24, 24);
    for (let c = 0; c < 24; c++) g2[0][c] = 'S';
    const minelayerLevel = makeCustomLevel(gridToStrings(g2), {
      playerSpawn: { col: 10, row: 20 },
      enemySpawns: [{ col: 10, row: 6 }],
      baseGrid: { col: 2, row: 21 },
      enemyWave: [
        { enemyType: 'MINELAYER', shield: 5, colorVariant: 0, isElite: false, equipment: null },
      ],
    });
    const sim2 = new GameSim3D([minelayerLevel]);
    sim2.startLevel(0);
    sim2.setTestEquipment('SNOW_TREADS');

    // Step until MINELAYER spawns and drops a concealed mine (far from player initially)
    let mineX = 0;
    let mineZ = 0;
    let foundConcealedMine = false;
    for (let t = 0; t < 260; t++) {
      sim2.stepFixed(idleIntent());
      const snap = sim2.getSnapshot();
      const enemyMine = snap.mines.find((m) => m.ownerTeam === 'ENEMY');
      if (enemyMine) {
        foundConcealedMine = true;
        assert.equal(enemyMine.revealed, false, 'Enemy mine far from player must start concealed');
        mineX = enemyMine.x;
        mineZ = enemyMine.z;
        break;
      }
    }
    assert.equal(foundConcealedMine, true, 'MINELAYER should place a concealed mine');
    assert.ok(sim2.getSnapshot().mines.length <= ENEMY_MAX_MINES);

    // Wait for mine to arm, then drive player WITH SNOW_TREADS right onto the mine:
    // must emit MINE_DETECTED when within 7.2m, and must NOT detonate!
    let sawDetected = false;
    let detonatedOnSnowTreads = false;
    for (let t = 0; t < 260; t++) {
      const p = sim2.getSnapshot().player;
      const dx = mineX - p.x;
      const dz = mineZ - p.z;
      const dist = Math.hypot(dx, dz);
      const yaw = dist > 0.2 ? forwardToYaw(dx, dz) : 0;
      sim2.stepFixed(
        idleIntent({
          cameraYaw: yaw,
          moveForward: dist > 0.2 ? 1 : 0,
        }),
      );
      const evs = sim2.consumeEvents();
      if (evs.some((e) => e.type === 'MINE_DETECTED')) sawDetected = true;
      if (evs.some((e) => e.type === 'MINE_DETONATED')) detonatedOnSnowTreads = true;
      if (dist <= 0.5 && t > 60) break;
    }
    assert.equal(sawDetected, true, 'Player approaching concealed enemy mine must trigger MINE_DETECTED');
    assert.equal(detonatedOnSnowTreads, false, 'SNOW_TREADS must be completely immune to mines');
    assert.equal(
      sim2.getSnapshot().mines.some((m) => m.ownerTeam === 'ENEMY' && m.revealed),
      true,
      'Detected mine must remain revealed and intact under SNOW_TREADS',
    );

    // Back away and shoot HE_SHELL onto the enemy mine -> clears it AND emits MINE_DETONATED!
    for (let t = 0; t < 45; t++) {
      sim2.stepFixed(idleIntent({ cameraYaw: Math.PI, moveForward: 1 }));
    }
    sim2.setTestSecondaryWeapon('HE_SHELL');
    const pBack = sim2.getSnapshot().player;
    const yawToMine = forwardToYaw(mineX - pBack.x, mineZ - pBack.z);
    let clearedByHe = false;
    for (let t = 0; t < 75; t++) {
      sim2.stepFixed(idleIntent({ aimYaw: yawToMine, aimPitch: -0.14, fireSecondary: t === 12 }));
      const evs = sim2.consumeEvents();
      if (evs.some((e) => e.type === 'MINE_DETONATED')) {
        clearedByHe = true;
        break;
      }
    }
    assert.equal(clearedByHe, true, 'HE_SHELL splash must clear/detonate enemy mines');
  });

  it('handles classic powerups: SHOVEL steel HQ + expiry restore, SPIDER_WEB freezing newly spawned enemies, GRENADE, FIRE_EXTINGUISHER, MINE_SWEEPER, SUPER_STAR, AMMO_CRATE, GOLDEN_EAGLE, UPGRADE_SPEED', () => {
    // 1. SHOVEL fortifies 8-cell HQ ring to STEEL and restores to 3HP REINFORCED_BRICK after SHOVEL_DURATION
    const gShovel = makeBlankGrid(20, 20);
    for (let c = 0; c < 20; c++) gShovel[0][c] = 'S';
    // 2x2 base at (10, 18) with damaged brick enclosure
    gShovel[18][10] = 'Q';
    gShovel[18][11] = 'Q';
    gShovel[19][10] = 'Q';
    gShovel[19][11] = 'Q';
    gShovel[17][9] = 'B';
    gShovel[17][10] = 'B';
    gShovel[17][11] = 'B';
    gShovel[17][12] = 'B';
    gShovel[18][9] = 'B';
    gShovel[18][12] = 'B';
    gShovel[19][9] = 'B';
    gShovel[19][12] = 'B';

    const shovelLevel = makeCustomLevel(gridToStrings(gShovel), {
      playerSpawn: { col: 5, row: 17 },
      baseGrid: { col: 10, row: 18 },
      initialPickups: [
        { kind: 'SHOVEL', col: 5, row: 17, ttl: null },
        { kind: 'GOLDEN_EAGLE', col: 5, row: 15, ttl: null },
        { kind: 'SUPER_STAR', col: 5, row: 13, ttl: null },
        { kind: 'HELMET', col: 5, row: 11, ttl: null },
        { kind: 'EXTRA_LIFE', col: 5, row: 9, ttl: null },
        { kind: 'SCORE_2000', col: 5, row: 7, ttl: null },
      ],
    });
    const simSh = new GameSim3D([shovelLevel]);
    simSh.startLevel(0);
    simSh.stepFixed(idleIntent());
    const evsShovel = simSh.consumeEvents();
    assert.ok(evsShovel.some((e) => e.type === 'BASE_FORTIFIED'), 'Expected BASE_FORTIFIED');
    const snapFort = simSh.getSnapshot();
    assert.ok(snapFort.baseFortifiedTimer > SHOVEL_DURATION - 0.5);

    const ringCoords: Array<[number, number]> = [
      [9, 17],
      [10, 17],
      [11, 17],
      [12, 17],
      [9, 18],
      [12, 18],
      [9, 19],
      [12, 19],
    ];
    for (const [c, r] of ringCoords) {
      assert.equal(
        snapFort.cells.find((cell) => cell.col === c && cell.row === r)!.type,
        'STEEL',
        `HQ ring (${c},${r}) must be STEEL while fortified`,
      );
    }

    // Drive north to collect GOLDEN_EAGLE, SUPER_STAR, HELMET, EXTRA_LIFE, SCORE_2000
    let sawBaseLifeGained = false;
    for (let t = 0; t < 160; t++) {
      simSh.stepFixed(idleIntent({ moveForward: 1 }));
      if (simSh.consumeEvents().some((e) => e.type === 'BASE_LIFE_GAINED')) {
        sawBaseLifeGained = true;
      }
    }
    const snapPowered = simSh.getSnapshot();
    assert.equal(sawBaseLifeGained, true, 'Expected BASE_LIFE_GAINED from GOLDEN_EAGLE');
    assert.equal(snapPowered.base.lives, BASE_START_LIVES + 1);
    assert.ok(snapPowered.player.primaryLevel >= 1, 'SUPER_STAR must upgrade primaryLevel');
    assert.ok(snapPowered.player.speedLevel >= 1, 'SUPER_STAR must upgrade speedLevel');
    assert.ok(snapPowered.player.shield >= 3, 'SUPER_STAR must boost shield');
    assert.ok(snapPowered.player.invulnerableTimer > HELMET_DURATION - 4, 'HELMET must grant invuln');
    assert.ok(snapPowered.player.lives >= 4, 'EXTRA_LIFE must grant +1 life');
    assert.ok(snapPowered.score >= 2000, 'SCORE_2000 must add 2000 score');

    // Step past SHOVEL_DURATION -> all 8 ring cells restore to full 3HP REINFORCED_BRICK!
    const revBeforeExpire = simSh.getSnapshot().mapRevision;
    for (let t = 0; t < Math.ceil(SHOVEL_DURATION * 60) + 10; t++) {
      simSh.stepFixed(idleIntent());
    }
    const snapRestored = simSh.getSnapshot();
    assert.equal(snapRestored.baseFortifiedTimer, 0);
    assert.ok(snapRestored.mapRevision > revBeforeExpire);
    for (const [c, r] of ringCoords) {
      const cell = snapRestored.cells.find((cl) => cl.col === c && cl.row === r)!;
      assert.equal(cell.type, 'REINFORCED_BRICK', `HQ ring (${c},${r}) must restore to REINFORCED_BRICK`);
      assert.equal(cell.hp, 24);
      assert.equal(cell.subMask, SUB_ALL_8);
    }

    // 2. SPIDER_WEB freezes existing AND newly spawned enemies + GRENADE kills all alive enemies
    const gWeb = makeBlankGrid(24, 24);
    for (let c = 0; c < 24; c++) gWeb[0][c] = 'S';
    const webLevel = makeCustomLevel(gridToStrings(gWeb), {
      playerSpawn: { col: 10, row: 18 },
      baseGrid: { col: 10, row: 21 },
      enemySpawns: [{ col: 10, row: 3 }],
      maxActiveEnemies: 4,
      enemyWave: [
        { enemyType: 'RAPID', shield: 2, colorVariant: 0, isElite: false, equipment: null },
        { enemyType: 'RAPID', shield: 2, colorVariant: 0, isElite: false, equipment: null },
        { enemyType: 'RAPID', shield: 2, colorVariant: 0, isElite: false, equipment: null },
      ],
      initialPickups: [
        { kind: 'SPIDER_WEB', col: 10, row: 16, ttl: null },
        { kind: 'GRENADE', col: 10, row: 12, ttl: null },
      ],
    });
    const simWeb = new GameSim3D([webLevel]);
    simWeb.startLevel(0);
    // Let 1st enemy spawn before picking up SPIDER_WEB
    for (let t = 0; t < 25; t++) simWeb.stepFixed(idleIntent());
    assert.equal(simWeb.getSnapshot().enemiesAlive, 1);

    // Drive north onto SPIDER_WEB
    let sawWebCast = false;
    for (let t = 0; t < 35; t++) {
      simWeb.stepFixed(idleIntent({ moveForward: 1 }));
      if (simWeb.consumeEvents().some((e) => e.type === 'SPIDER_WEB_CAST')) {
        sawWebCast = true;
        break;
      }
    }
    assert.equal(sawWebCast, true, 'Expected SPIDER_WEB_CAST');
    assert.ok(simWeb.getSnapshot().spiderWebTimer > SPIDER_WEB_DURATION - 1);

    // Wait for 2nd enemy to spawn WHILE SPIDER_WEB is active
    for (let t = 0; t < 180; t++) {
      simWeb.stepFixed(idleIntent());
      if (simWeb.getSnapshot().enemiesAlive >= 2) break;
    }
    const snapTwoEnemies = simWeb.getSnapshot();
    assert.ok(snapTwoEnemies.enemiesAlive >= 2, '2nd enemy should spawn while SPIDER_WEB is active');
    const secondEnemy = snapTwoEnemies.enemies[1];
    assert.ok(secondEnemy.webbedTimer > 2.0, 'Newly spawned enemy must inherit spiderWebTimer!');
    const posBefore = { x: secondEnemy.x, z: secondEnemy.z };
    for (let t = 0; t < 40; t++) simWeb.stepFixed(idleIntent());
    const secondAfter = simWeb.getSnapshot().enemies.find((e) => e.id === secondEnemy.id)!;
    assert.equal(secondAfter.x, posBefore.x, 'Webbed enemy must not move');
    assert.equal(secondAfter.z, posBefore.z, 'Webbed enemy must not move');

    // Now drive north onto GRENADE -> kills all alive enemies with EXPLOSION(GRENADE)
    let sawGrenadeExplosion = false;
    for (let t = 0; t < 90; t++) {
      simWeb.stepFixed(idleIntent({ moveForward: 1 }));
      const evs = simWeb.consumeEvents();
      if (evs.some((e) => e.type === 'EXPLOSION' && e.kind === 'GRENADE')) {
        sawGrenadeExplosion = true;
        break;
      }
    }
    assert.equal(sawGrenadeExplosion, true, 'Expected EXPLOSION(GRENADE)');
    assert.equal(simWeb.getSnapshot().enemiesAlive, 0, 'GRENADE must kill all alive enemies');

    // 3. FIRE_EXTINGUISHER, MINE_SWEEPER, AMMO_CRATE, and UPGRADE_SPEED
    const gUtil = makeBlankGrid(24, 24);
    for (let c = 0; c < 24; c++) gUtil[0][c] = 'S';
    // Keep minelayer patrolling in north pen so it doesn't body-block the flame shot
    for (let c = 0; c < 24; c++) gUtil[10][c] = 'S';
    gUtil[14][11] = 'F';
    gUtil[13][11] = 'S';
    const utilLevel = makeCustomLevel(gridToStrings(gUtil), {
      playerSpawn: { col: 10, row: 18 },
      baseGrid: { col: 2, row: 21 },
      enemySpawns: [{ col: 16, row: 4 }],
      enemyWave: [
        { enemyType: 'MINELAYER', shield: 5, colorVariant: 0, isElite: false, equipment: null },
      ],
      initialPickups: [
        { kind: 'FIRE_EXTINGUISHER', col: 10, row: 16, ttl: null },
        { kind: 'MINE_SWEEPER', col: 12, row: 16, ttl: null },
        { kind: 'AMMO_CRATE', col: 14, row: 16, ttl: null },
        { kind: 'UPGRADE_SPEED', col: 16, row: 16, ttl: null },
      ],
    });
    const simU = new GameSim3D([utilLevel]);
    simU.startLevel(0);
    simU.setTestSecondaryWeapon('FLAME_SHELL');

    // Wait for MINELAYER to drop an enemy mine AND shoot FLAME_SHELL to ignite forest + create fireZone
    for (let t = 0; t < 260; t++) {
      simU.stepFixed(idleIntent({ aimYaw: 0, fireSecondary: t === 200 }));
      if (
        t > 220 &&
        simU.getSnapshot().mines.some((m) => m.ownerTeam === 'ENEMY') &&
        simU.getSnapshot().fireZones.length > 0
      ) {
        break;
      }
    }
    const snapBeforeUtil = simU.getSnapshot();
    assert.ok(snapBeforeUtil.fireZones.length >= 1, 'Expected active fireZone');
    assert.equal(
      snapBeforeUtil.cells.find((c) => c.col === 11 && c.row === 14)!.burning,
      true,
      'Expected burning forest cell',
    );
    assert.ok(
      snapBeforeUtil.mines.some((m) => m.ownerTeam === 'ENEMY'),
      'Expected active enemy mine',
    );
    assert.ok(snapBeforeUtil.player.secondaryAmmo < snapBeforeUtil.player.secondaryMaxAmmo);

    // Collect FIRE_EXTINGUISHER (north), then drive east to collect MINE_SWEEPER, AMMO_CRATE, UPGRADE_SPEED
    let sawFireExt = false;
    let sawMineSweeper = false;
    let sweptCount = 0;
    for (let t = 0; t < 40; t++) {
      simU.stepFixed(idleIntent({ moveForward: 1 }));
      for (const e of simU.consumeEvents()) {
        if (e.type === 'FIRE_EXTINGUISHED') sawFireExt = true;
      }
      if (sawFireExt) break;
    }
    assert.equal(sawFireExt, true, 'Expected FIRE_EXTINGUISHED');
    assert.equal(simU.getSnapshot().fireZones.length, 0, 'fireZones must be cleared');
    assert.equal(
      simU.getSnapshot().cells.find((c) => c.col === 11 && c.row === 14)!.burning,
      false,
      'Burning forest must be extinguished',
    );

    const speedBeforeUpgrade = simU.getSnapshot().player.speedLevel;
    for (let t = 0; t < 130; t++) {
      simU.stepFixed(idleIntent({ moveRight: 1 }));
      for (const e of simU.consumeEvents()) {
        if (e.type === 'MINE_SWEEPER_ACTIVATED') {
          sawMineSweeper = true;
          sweptCount = e.clearedCount;
        }
      }
    }
    const snapAfterUtil = simU.getSnapshot();
    assert.equal(sawMineSweeper, true, 'Expected MINE_SWEEPER_ACTIVATED');
    assert.ok(sweptCount >= 1, `Expected clearedCount >= 1, got ${sweptCount}`);
    assert.equal(
      snapAfterUtil.mines.some((m) => m.ownerTeam === 'ENEMY'),
      false,
      'MINE_SWEEPER must clear all enemy mines',
    );
    assert.equal(snapAfterUtil.player.secondaryType, 'FLAME_SHELL');
    assert.equal(
      snapAfterUtil.player.secondaryAmmo,
      snapAfterUtil.player.secondaryMaxAmmo,
      'AMMO_CRATE must refill retained secondary weapon to max',
    );
    assert.equal(snapAfterUtil.player.speedLevel, speedBeforeUpgrade + 1);
  });

  it('supports symmetric enemy equipment pickup, equipment drop/respawn rules (shield >= 1 vs shield === 0), elite guaranteed drops, and player respawn penalty', () => {
    // 1. Enemy walks onto equipment crate, equips it; taking a hit with shield >= 1 pops & respawns it!
    const g = makeBlankGrid(24, 24);
    for (let c = 0; c < 24; c++) g[0][c] = 'S';
    const eqLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 10, row: 18 },
      baseGrid: { col: 10, row: 21 },
      enemySpawns: [{ col: 10, row: 4 }],
      enemyWave: [
        { enemyType: 'STANDARD', shield: 2, colorVariant: 0, isElite: true, equipment: null },
      ],
      initialPickups: [{ kind: 'AMPHIBIOUS', col: 10, row: 7, ttl: null }],
    });
    const sim = new GameSim3D([eqLevel]);
    sim.startLevel(0);

    // Wait for enemy to spawn and drive south onto AMPHIBIOUS crate
    let enemyPickedEquip = false;
    for (let t = 0; t < 160; t++) {
      sim.stepFixed(idleIntent());
      const evs = sim.consumeEvents();
      if (
        evs.some(
          (e) => e.type === 'PICKUP_COLLECTED' && e.byTeam === 'ENEMY' && e.kind === 'AMPHIBIOUS',
        )
      ) {
        enemyPickedEquip = true;
        break;
      }
    }
    assert.equal(enemyPickedEquip, true, 'Enemy must be able to pick up equipment crates symmetrically');
    assert.equal(sim.getSnapshot().enemies[0].equipment, 'AMPHIBIOUS');
    assert.equal(sim.getSnapshot().pickups.length, 0);

    // Shoot enemy once while shield === 2 (>= 1): must pop AMPHIBIOUS, respawn it on map (ttl: null), and absorb hit!
    let sawEquipDropped = false;
    for (let t = 0; t < 50; t++) {
      const snap = sim.getSnapshot();
      const e = snap.enemies[0];
      const aim = forwardToYaw(e.x - snap.player.x, e.z - snap.player.z);
      sim.stepFixed(idleIntent({ aimYaw: aim, firePrimary: t === 6 }));
      if (
        sim.consumeEvents().some(
          (ev) => ev.type === 'EQUIPMENT_DROPPED' && ev.equipment === 'AMPHIBIOUS',
        )
      ) {
        sawEquipDropped = true;
        break;
      }
    }
    assert.equal(sawEquipDropped, true, 'Hit on shield >= 1 tank with equipment must emit EQUIPMENT_DROPPED');
    const snapAfterPop = sim.getSnapshot();
    assert.equal(snapAfterPop.enemies[0].equipment, null);
    assert.equal(snapAfterPop.enemies[0].shield, 2, 'Popping equipment must absorb the hit');
    assert.equal(
      snapAfterPop.pickups.some((p) => p.kind === 'AMPHIBIOUS' && p.ttl === null),
      true,
      'Dropped equipment must respawn randomly on map with ttl === null',
    );

    // Kill the elite enemy completely -> elite ALWAYS spawns a drop!
    const pickupsBeforeEliteKill = snapAfterPop.pickups.length;
    for (let t = 0; t < 240; t++) {
      const snap = sim.getSnapshot();
      const e = snap.enemies[0];
      if (!e) break;
      const aim = forwardToYaw(e.x - snap.player.x, e.z - snap.player.z);
      sim.stepFixed(idleIntent({ aimYaw: aim, firePrimary: true }));
    }
    assert.equal(sim.getSnapshot().enemiesAlive, 0);
    assert.ok(
      sim.getSnapshot().pickups.length > pickupsBeforeEliteKill,
      'Killing an isElite enemy must always spawn a pickup drop',
    );

    // 2. shield === 0 enemy with equipment dies with ZERO equipment drop
    const zeroLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 10, row: 14 },
      baseGrid: { col: 2, row: 21 },
      enemySpawns: [{ col: 10, row: 6 }],
      enemyWave: [
        { enemyType: 'STANDARD', shield: 0, colorVariant: 0, isElite: false, equipment: 'RAINBOW_FRAME' },
      ],
    });
    const simZ = new GameSim3D([zeroLevel]);
    simZ.startLevel(0);
    for (let t = 0; t < 75; t++) simZ.stepFixed(idleIntent());
    let sawDropOnZero = false;
    for (let t = 0; t < 50; t++) {
      const snap = simZ.getSnapshot();
      const e = snap.enemies[0];
      if (!e) break;
      const aim = forwardToYaw(e.x - snap.player.x, e.z - snap.player.z);
      simZ.stepFixed(idleIntent({ aimYaw: aim, firePrimary: t === 5 }));
      if (simZ.consumeEvents().some((ev) => ev.type === 'EQUIPMENT_DROPPED')) {
        sawDropOnZero = true;
      }
    }
    assert.equal(simZ.getSnapshot().enemiesAlive, 0);
    assert.equal(sawDropOnZero, false, 'shield === 0 tank must die with ZERO equipment drop');

    // 3. Player respawn penalty: primaryLevel-1, speedLevel-1, secondaryAmmo = floor(ammo/2) retaining type
    const respawnLevel = makeCustomLevel(gridToStrings(g), {
      playerSpawn: { col: 10, row: 14 },
      baseGrid: { col: 2, row: 21 },
      enemySpawns: [{ col: 10, row: 6 }],
      enemyWave: [
        { enemyType: 'ARMOR_PIERCING', shield: 5, colorVariant: 0, isElite: false, equipment: null },
      ],
      initialPickups: [
        { kind: 'SUPER_STAR', col: 10, row: 14, ttl: null },
        { kind: 'SUPER_STAR', col: 10, row: 14, ttl: null },
        { kind: 'HE_SHELL', col: 10, row: 14, ttl: null },
      ],
    });
    const simR = new GameSim3D([respawnLevel]);
    simR.startLevel(0);
    simR.stepFixed(idleIntent());
    const beforeDeath = simR.getSnapshot().player;
    assert.equal(beforeDeath.primaryLevel, 2);
    assert.equal(beforeDeath.speedLevel, 2);
    assert.equal(beforeDeath.secondaryType, 'HE_SHELL');
    const ammoBefore = beforeDeath.secondaryAmmo;

    // Wait out player spawn invuln (3s = 180 ticks) and let AP enemy 1-shot player, then wait for respawn
    let sawPlayerKilled = false;
    let sawPlayerRespawned = false;
    for (let t = 0; t < 700; t++) {
      simR.stepFixed(idleIntent());
      for (const e of simR.consumeEvents()) {
        if (e.type === 'TANK_DESTROYED' && e.team === 'PLAYER') sawPlayerKilled = true;
        if (e.type === 'TANK_SPAWNED' && e.team === 'PLAYER' && sawPlayerKilled) {
          sawPlayerRespawned = true;
        }
      }
      if (sawPlayerRespawned) break;
    }
    assert.equal(sawPlayerKilled, true, 'Expected AP enemy to kill player');
    assert.equal(sawPlayerRespawned, true, 'Expected player to respawn');
    const afterRespawn = simR.getSnapshot().player;
    assert.equal(afterRespawn.primaryLevel, 1, 'primaryLevel must drop by 1 on respawn');
    assert.equal(afterRespawn.speedLevel, 1, 'speedLevel must drop by 1 on respawn');
    assert.equal(afterRespawn.secondaryType, 'HE_SHELL', 'secondaryType must be retained');
    assert.equal(afterRespawn.secondaryAmmo, Math.floor(ammoBefore / 2), 'secondaryAmmo must be halved');
  });

  it('routes dynamically with FlowField3D around water obstacles and reroutes through newly blasted brick gaps', () => {
    // 1. Water barrier across row 10 with bridge ONLY on east side (cols 17..18)
    const g = makeBlankGrid(20, 20);
    for (let c = 0; c < 17; c++) {
      g[10][c] = 'W';
    }
    const map = new VoxelMap3D(makeCustomLevel(gridToStrings(g)));
    const flow = new FlowField3D(map, 5, 16);

    const startX = (5 + 0.5) * CELL_SIZE;
    const startZ = (6 + 0.5) * CELL_SIZE;

    // Non-amphibious must route EAST (+dx) toward the bridge around the river
    const landDir = flow.sampleDirection(startX, startZ, false);
    assert.ok(landDir !== null);
    assert.ok(landDir.dx > 0.3, `Land tank should steer East around river, got dx=${landDir.dx}`);

    // Amphibious routes straight SOUTH (+dz) across the river
    const amphDir = flow.sampleDirection(startX, startZ, true);
    assert.ok(amphDir !== null);
    assert.ok(amphDir.dz > 0.7, `Amphibious tank should steer South across river, got dz=${amphDir.dz}`);

    // 2. Brick wall across row 10 (cols 0..16), open detour at cols 17..18
    const gBrick = makeBlankGrid(20, 20);
    for (let c = 0; c < 17; c++) {
      gBrick[10][c] = 'B';
    }
    const mapB = new VoxelMap3D(makeCustomLevel(gridToStrings(gBrick)));
    const flowB = new FlowField3D(mapB, 5, 16);

    // Before blasting: open detour East is cheaper than smashing through brick (cost 40)
    const beforeBlast = flowB.sampleDirection(startX, startZ, false);
    assert.ok(beforeBlast !== null);
    assert.ok(
      beforeBlast.dx > 0.3,
      `Before blasting brick wall, should prefer open corridor East, got dx=${beforeBlast.dx}`,
    );
    const revBefore = mapB.mapRevision;

    // Blast a gap directly at (col 5, row 10)
    for (let s = 0; s < 8; s++) {
      mapB.damageSubVoxel(5, 10, s, 1, false);
    }
    assert.ok(mapB.mapRevision > revBefore, 'Blasting brick must increment mapRevision');
    assert.equal(mapB.getCell(5, 10)!.type, 'EMPTY');

    // Immediately after blasting: FlowField3D invalidates cache and reroutes straight SOUTH through the gap!
    const afterBlast = flowB.sampleDirection(startX, startZ, false);
    assert.ok(afterBlast !== null);
    assert.ok(
      afterBlast.dz > 0.7,
      `After blasting brick gap, should reroute straight South, got dx=${afterBlast.dx}, dz=${afterBlast.dz}`,
    );
    assert.equal(flowB.getCachedRevision(), mapB.mapRevision);
  });
});
