import {
  AP_MAX_AMMO,
  CELL_SIZE,
  FLAME_MAX_AMMO,
  HELMET_DURATION,
  HE_MAX_AMMO,
  MG_MAX_AMMO,
  MINE_MAX_AMMO,
  PICKUP_DEFAULT_TTL,
  PICKUP_RADIUS,
  SHOVEL_DURATION,
  SPIDER_WEB_DURATION,
} from '../constants.ts';
import type {
  BaseEagleState3D,
  FireZoneState3D,
  MineState3D,
  PickupState3D,
  TankState3D,
} from '../state.ts';
import type {
  EquipmentType3D,
  Event3D,
  InitialPickup3D,
  PickupCategory3D,
  PickupKind3D,
  PickupRarity3D,
  PowerupKind3D,
  SecondaryWeaponType3D,
} from '../types.ts';
import type { VoxelMap3D } from '../world/VoxelMap3D.ts';

export interface PickupContext3D {
  map: VoxelMap3D;
  player: TankState3D;
  enemies: TankState3D[];
  mines: MineState3D[];
  pickups: PickupState3D[];
  fireZones: FireZoneState3D[];
  base: BaseEagleState3D;
  events: Event3D[];
  rng: () => number;
  nextId: (prefix: string) => string;
  addScore: (points: number) => void;
  getSpiderWebTimer: () => number;
  setSpiderWebTimer: (sec: number) => void;
  getBaseFortifiedTimer: () => number;
  setBaseFortifiedTimer: (sec: number) => void;
}

const WEAPON_KINDS: ReadonlySet<PickupKind3D> = new Set([
  'AP_SHELL',
  'HE_SHELL',
  'FLAME_SHELL',
  'MINE',
]);

const EQUIPMENT_KINDS: ReadonlySet<PickupKind3D> = new Set([
  'AMPHIBIOUS',
  'SNOW_TREADS',
  'FRONTAL_ARMOR',
  'CAMOUFLAGE',
  'RAINBOW_FRAME',
]);

const POWERUP_DROP_TABLE: ReadonlyArray<{
  kind: PowerupKind3D;
  rarity: PickupRarity3D;
  weight: number;
}> = [
  // T1 (highest weight)
  { kind: 'UPGRADE_PRIMARY', rarity: 'T1', weight: 14 },
  { kind: 'UPGRADE_SPEED', rarity: 'T1', weight: 14 },
  { kind: 'ARMOR_UP', rarity: 'T1', weight: 14 },
  { kind: 'AMMO_CRATE', rarity: 'T1', weight: 14 },
  { kind: 'SCORE_200', rarity: 'T1', weight: 12 },
  { kind: 'SCORE_500', rarity: 'T1', weight: 10 },
  // T2 (medium weight)
  { kind: 'HELMET', rarity: 'T2', weight: 7 },
  { kind: 'SHOVEL', rarity: 'T2', weight: 7 },
  { kind: 'SPIDER_WEB', rarity: 'T2', weight: 6 },
  { kind: 'FIRE_EXTINGUISHER', rarity: 'T2', weight: 6 },
  { kind: 'MINE_SWEEPER', rarity: 'T2', weight: 6 },
  { kind: 'SCORE_1000', rarity: 'T2', weight: 6 },
  // T3 (rare)
  { kind: 'GRENADE', rarity: 'T3', weight: 3.5 },
  { kind: 'EXTRA_LIFE', rarity: 'T3', weight: 3.0 },
  { kind: 'SUPER_STAR', rarity: 'T3', weight: 3.5 },
  { kind: 'SCORE_2000', rarity: 'T3', weight: 3.0 },
  // T4 (rarest)
  { kind: 'GOLDEN_EAGLE', rarity: 'T4', weight: 1.0 },
];

const EQUIPMENT_DROP_TABLE: ReadonlyArray<{
  kind: EquipmentType3D;
  weight: number;
}> = [
  { kind: 'AMPHIBIOUS', weight: 10 },
  { kind: 'SNOW_TREADS', weight: 10 },
  { kind: 'FRONTAL_ARMOR', weight: 10 },
  { kind: 'CAMOUFLAGE', weight: 9 },
  { kind: 'RAINBOW_FRAME', weight: 6 },
];

const WEAPON_DROP_TABLE: ReadonlyArray<{
  kind: 'AP_SHELL' | 'HE_SHELL' | 'FLAME_SHELL' | 'MINE';
  weight: number;
}> = [
  { kind: 'HE_SHELL', weight: 10 },
  { kind: 'FLAME_SHELL', weight: 10 },
  { kind: 'MINE', weight: 9 },
  { kind: 'AP_SHELL', weight: 7 },
];

export function secondaryMaxAmmoFor(kind: SecondaryWeaponType3D): number {
  switch (kind) {
    case 'MACHINE_GUN':
      return MG_MAX_AMMO;
    case 'AP_SHELL':
      return AP_MAX_AMMO;
    case 'HE_SHELL':
      return HE_MAX_AMMO;
    case 'FLAME_SHELL':
      return FLAME_MAX_AMMO;
    case 'MINE':
      return MINE_MAX_AMMO;
  }
}

export function getPickupCategory(kind: PickupKind3D): PickupCategory3D {
  if (WEAPON_KINDS.has(kind)) {
    return 'WEAPON';
  }
  if (EQUIPMENT_KINDS.has(kind)) {
    return 'EQUIPMENT';
  }
  return 'POWERUP';
}

export function getPickupRarity(kind: PickupKind3D): PickupRarity3D {
  switch (kind) {
    case 'UPGRADE_PRIMARY':
    case 'UPGRADE_SPEED':
    case 'ARMOR_UP':
    case 'AMMO_CRATE':
    case 'SCORE_200':
    case 'SCORE_500':
      return 'T1';
    case 'HELMET':
    case 'SHOVEL':
    case 'SPIDER_WEB':
    case 'FIRE_EXTINGUISHER':
    case 'MINE_SWEEPER':
    case 'SCORE_1000':
    case 'HE_SHELL':
    case 'FLAME_SHELL':
    case 'MINE':
    case 'AMPHIBIOUS':
    case 'SNOW_TREADS':
    case 'FRONTAL_ARMOR':
    case 'CAMOUFLAGE':
      return 'T2';
    case 'GRENADE':
    case 'EXTRA_LIFE':
    case 'SUPER_STAR':
    case 'SCORE_2000':
    case 'AP_SHELL':
    case 'RAINBOW_FRAME':
      return 'T3';
    case 'GOLDEN_EAGLE':
      return 'T4';
  }
}

export function rollPowerupDrop(rng: () => number): PowerupKind3D {
  let total = 0;
  for (let i = 0; i < POWERUP_DROP_TABLE.length; i++) {
    total += POWERUP_DROP_TABLE[i].weight;
  }
  let r = rng() * total;
  for (let i = 0; i < POWERUP_DROP_TABLE.length; i++) {
    r -= POWERUP_DROP_TABLE[i].weight;
    if (r <= 0) {
      return POWERUP_DROP_TABLE[i].kind;
    }
  }
  return POWERUP_DROP_TABLE[0].kind;
}

export function rollEquipmentDrop(rng: () => number): EquipmentType3D {
  let total = 0;
  for (let i = 0; i < EQUIPMENT_DROP_TABLE.length; i++) {
    total += EQUIPMENT_DROP_TABLE[i].weight;
  }
  let r = rng() * total;
  for (let i = 0; i < EQUIPMENT_DROP_TABLE.length; i++) {
    r -= EQUIPMENT_DROP_TABLE[i].weight;
    if (r <= 0) {
      return EQUIPMENT_DROP_TABLE[i].kind;
    }
  }
  return EQUIPMENT_DROP_TABLE[0].kind;
}

export function rollWeaponDrop(
  rng: () => number,
): 'AP_SHELL' | 'HE_SHELL' | 'FLAME_SHELL' | 'MINE' {
  let total = 0;
  for (let i = 0; i < WEAPON_DROP_TABLE.length; i++) {
    total += WEAPON_DROP_TABLE[i].weight;
  }
  let r = rng() * total;
  for (let i = 0; i < WEAPON_DROP_TABLE.length; i++) {
    r -= WEAPON_DROP_TABLE[i].weight;
    if (r <= 0) {
      return WEAPON_DROP_TABLE[i].kind;
    }
  }
  return WEAPON_DROP_TABLE[0].kind;
}

export function createPickupFromInitial(
  init: InitialPickup3D,
  map: VoxelMap3D,
  nextId: (prefix: string) => string,
): PickupState3D {
  const x = Math.max(CELL_SIZE, Math.min(map.worldWidth - CELL_SIZE, (init.col + 1) * CELL_SIZE));
  const z = Math.max(CELL_SIZE, Math.min(map.worldDepth - CELL_SIZE, (init.row + 1) * CELL_SIZE));
  const ttl = init.ttl === undefined ? null : init.ttl;
  return {
    id: nextId('pickup'),
    kind: init.kind,
    category: getPickupCategory(init.kind),
    rarity: getPickupRarity(init.kind),
    x,
    z,
    ttl,
    maxTtl: ttl,
    alive: true,
  };
}

export function spawnRandomPickup3D(
  kind: PickupKind3D,
  ttl: number | null,
  ctx: PickupContext3D,
): PickupState3D | null {
  const avoidPoints: Array<{ x: number; z: number; minDist?: number }> = [];
  if (ctx.player.alive) {
    avoidPoints.push({ x: ctx.player.x, z: ctx.player.z, minDist: 3.5 });
  }
  for (let i = 0; i < ctx.enemies.length; i++) {
    const e = ctx.enemies[i];
    if (e.alive) {
      avoidPoints.push({ x: e.x, z: e.z, minDist: 2.5 });
    }
  }
  for (let i = 0; i < ctx.pickups.length; i++) {
    const p = ctx.pickups[i];
    if (p.alive) {
      avoidPoints.push({ x: p.x, z: p.z, minDist: 2.8 });
    }
  }

  const pt = ctx.map.findSafePoint(ctx.rng, PICKUP_RADIUS * 0.85, false, avoidPoints);
  if (!pt) {
    return null;
  }

  const effectiveTtl =
    getPickupCategory(kind) === 'EQUIPMENT' ? null : ttl === undefined ? PICKUP_DEFAULT_TTL : ttl;

  const pickup: PickupState3D = {
    id: ctx.nextId('pickup'),
    kind,
    category: getPickupCategory(kind),
    rarity: getPickupRarity(kind),
    x: pt.x,
    z: pt.z,
    ttl: effectiveTtl,
    maxTtl: effectiveTtl,
    alive: true,
  };
  ctx.pickups.push(pickup);
  return pickup;
}

function equipTankWithRespawn(
  tank: TankState3D,
  newEquipment: EquipmentType3D,
  ctx: PickupContext3D,
): void {
  const oldEquipment = tank.equipment;
  tank.equipment = newEquipment;
  if (oldEquipment !== null && oldEquipment !== newEquipment) {
    ctx.events.push({
      type: 'EQUIPMENT_DROPPED',
      equipment: oldEquipment,
      x: tank.x,
      z: tank.z,
    });
    spawnRandomPickup3D(oldEquipment, null, ctx);
  }
}

function applyPlayerPickupEffect(
  pickup: PickupState3D,
  ctx: PickupContext3D,
): void {
  const { player } = ctx;
  const kind = pickup.kind;

  // 1. Secondary weapons (4 kinds)
  if (
    kind === 'AP_SHELL' ||
    kind === 'HE_SHELL' ||
    kind === 'FLAME_SHELL' ||
    kind === 'MINE'
  ) {
    const maxAmmo = secondaryMaxAmmoFor(kind);
    player.secondaryType = kind;
    player.secondaryAmmo = maxAmmo;
    player.secondaryMaxAmmo = maxAmmo;
    player.secondaryCooldown = 0;
    return;
  }

  // 2. Equipment (5 kinds)
  if (
    kind === 'AMPHIBIOUS' ||
    kind === 'SNOW_TREADS' ||
    kind === 'FRONTAL_ARMOR' ||
    kind === 'CAMOUFLAGE' ||
    kind === 'RAINBOW_FRAME'
  ) {
    equipTankWithRespawn(player, kind, ctx);
    return;
  }

  // 3. Classic 17 powerups
  switch (kind) {
    case 'UPGRADE_PRIMARY':
      player.primaryLevel = Math.min(3, player.primaryLevel + 1);
      break;
    case 'UPGRADE_SPEED':
      player.speedLevel = Math.min(3, player.speedLevel + 1);
      break;
    case 'ARMOR_UP':
      player.shield = Math.min(
        player.maxShield,
        Math.round((player.shield + 1) * 100) / 100,
      );
      break;
    case 'SUPER_STAR':
      player.primaryLevel = Math.min(3, player.primaryLevel + 1);
      player.speedLevel = Math.min(3, player.speedLevel + 1);
      player.shield = Math.min(
        player.maxShield,
        Math.round((player.shield + 1) * 100) / 100,
      );
      break;
    case 'AMMO_CRATE': {
      const maxAmmo = secondaryMaxAmmoFor(player.secondaryType);
      player.secondaryAmmo = maxAmmo;
      player.secondaryMaxAmmo = maxAmmo;
      break;
    }
    case 'HELMET':
      player.invulnerableTimer = Math.max(player.invulnerableTimer, HELMET_DURATION);
      break;
    case 'SHOVEL':
      ctx.setBaseFortifiedTimer(Math.max(ctx.getBaseFortifiedTimer(), SHOVEL_DURATION));
      ctx.map.fortifyBaseRing(ctx.base.col, ctx.base.row, true);
      ctx.events.push({
        type: 'BASE_FORTIFIED',
        durationSec: SHOVEL_DURATION,
      });
      break;
    case 'GOLDEN_EAGLE':
      ctx.base.lives += 1;
      ctx.base.maxLives = Math.max(ctx.base.maxLives, ctx.base.lives);
      ctx.events.push({
        type: 'BASE_LIFE_GAINED',
        lives: ctx.base.lives,
      });
      break;
    case 'SPIDER_WEB':
      ctx.setSpiderWebTimer(Math.max(ctx.getSpiderWebTimer(), SPIDER_WEB_DURATION));
      for (let i = 0; i < ctx.enemies.length; i++) {
        const e = ctx.enemies[i];
        if (!e.alive) continue;
        e.webbedTimer = Math.max(e.webbedTimer, SPIDER_WEB_DURATION);
        e.vx = 0;
        e.vz = 0;
        e.moving = false;
      }
      ctx.events.push({
        type: 'SPIDER_WEB_CAST',
        durationSec: SPIDER_WEB_DURATION,
      });
      break;
    case 'GRENADE': {
      let killedAny = false;
      for (let i = 0; i < ctx.enemies.length; i++) {
        const e = ctx.enemies[i];
        if (!e.alive) continue;
        killedAny = true;
        if (e.equipment !== null) {
          const dropped = e.equipment;
          e.equipment = null;
          if (e.shield >= 1) {
            ctx.events.push({
              type: 'EQUIPMENT_DROPPED',
              equipment: dropped,
              x: e.x,
              z: e.z,
            });
            spawnRandomPickup3D(dropped, null, ctx);
          }
        }
        e.alive = false;
        e.shield = 0;
        e.hullHp = 0;
        e.vx = 0;
        e.vz = 0;
        e.moving = false;
        e.launching = false;
        ctx.addScore(e.isElite ? 300 : 100);
        ctx.events.push({
          type: 'TANK_DESTROYED',
          tankId: e.id,
          team: 'ENEMY',
          x: e.x,
          y: 0.9,
          z: e.z,
        });
        ctx.events.push({
          type: 'EXPLOSION',
          kind: 'GRENADE',
          x: e.x,
          y: 0.9,
          z: e.z,
          radius: 3.5,
        });
      }
      if (!killedAny) {
        ctx.events.push({
          type: 'EXPLOSION',
          kind: 'GRENADE',
          x: pickup.x,
          y: 0.9,
          z: pickup.z,
          radius: 4.0,
        });
      }
      break;
    }
    case 'EXTRA_LIFE':
      player.lives += 1;
      break;
    case 'FIRE_EXTINGUISHER':
      ctx.fireZones.length = 0;
      ctx.map.extinguishAllBurningForests();
      ctx.events.push({
        type: 'FIRE_EXTINGUISHED',
      });
      break;
    case 'MINE_SWEEPER': {
      let clearedCount = 0;
      for (let i = 0; i < ctx.mines.length; i++) {
        const m = ctx.mines[i];
        if (m.alive && m.ownerTeam === 'ENEMY') {
          m.alive = false;
          clearedCount += 1;
        }
      }
      // Prune cleared mines immediately
      let write = 0;
      for (let i = 0; i < ctx.mines.length; i++) {
        if (ctx.mines[i].alive) {
          ctx.mines[write++] = ctx.mines[i];
        }
      }
      ctx.mines.length = write;
      ctx.events.push({
        type: 'MINE_SWEEPER_ACTIVATED',
        clearedCount,
      });
      break;
    }
    case 'SCORE_200':
      ctx.addScore(200);
      break;
    case 'SCORE_500':
      ctx.addScore(500);
      break;
    case 'SCORE_1000':
      ctx.addScore(1000);
      break;
    case 'SCORE_2000':
      ctx.addScore(2000);
      break;
  }
}

export function stepPickups3D(dt: number, ctx: PickupContext3D): void {
  const { player, enemies, pickups } = ctx;

  // Iterate over initial length so newly spawned replacement equipment isn't immediately re-collected on the same tick
  const initialCount = pickups.length;
  for (let i = 0; i < initialCount; i++) {
    const p = pickups[i];
    if (!p.alive) continue;

    // TTL expiration (null = persistent forever)
    if (p.ttl !== null) {
      p.ttl -= dt;
      if (p.ttl <= 0) {
        p.alive = false;
        continue;
      }
    }

    // 1. Check player collection (all 26 pickup kinds)
    if (player.alive && !player.launching) {
      const collectR = PICKUP_RADIUS + player.radius * 0.6;
      const dx = player.x - p.x;
      const dz = player.z - p.z;
      if (dx * dx + dz * dz <= collectR * collectR) {
        p.alive = false;
        ctx.events.push({
          type: 'PICKUP_COLLECTED',
          kind: p.kind,
          category: p.category,
          rarity: p.rarity,
          byTeam: 'PLAYER',
          x: p.x,
          z: p.z,
        });
        applyPlayerPickupEffect(p, ctx);
        continue;
      }
    }

    // 2. Symmetric equipment pickup for ENEMIES (5 equipment kinds only!)
    if (p.category === 'EQUIPMENT') {
      for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
        const enemy = enemies[eIdx];
        if (!enemy.alive || enemy.launching) continue;
        const collectR = PICKUP_RADIUS + enemy.radius * 0.6;
        const dx = enemy.x - p.x;
        const dz = enemy.z - p.z;
        if (dx * dx + dz * dz <= collectR * collectR) {
          p.alive = false;
          ctx.events.push({
            type: 'PICKUP_COLLECTED',
            kind: p.kind,
            category: p.category,
            rarity: p.rarity,
            byTeam: 'ENEMY',
            x: p.x,
            z: p.z,
          });
          equipTankWithRespawn(enemy, p.kind as EquipmentType3D, ctx);
          break;
        }
      }
    }
  }

  // Prune collected/expired pickups in place
  let write = 0;
  for (let i = 0; i < pickups.length; i++) {
    if (pickups[i].alive) {
      pickups[write++] = pickups[i];
    }
  }
  pickups.length = write;
}
