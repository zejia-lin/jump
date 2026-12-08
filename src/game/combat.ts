import { sfx } from './audio';
import { evaluateFeedingAlchemy, getSectorDifficulty, SEASONINGS } from './data/biomes';
import { getWeaponCritChance, getWeaponDef, RARITY_META } from './data/weapons';
import {
  angleDiff,
  clamp,
  dot,
  isPlanetSolid,
  normalize,
  planetOuterRadius,
  pointOnPlanetAtAngle,
  pointToSegmentDist,
  raycastPlanets,
  samplePlanetSurface,
} from './math';
import {
  addFloatingText,
  addScreenShake,
  damagePlayer,
  findPlanetById,
  selectGravityPlanet,
  spawnParticles,
} from './physics';
import type {
  Enemy,
  LevelState,
  LockTarget,
  OrbitSatellite,
  Planet,
  PlayerState,
  Projectile,
  RunState,
} from './types';
import {
  handlePlayerJump,
  handlePlayerLandNewPlanet,
  triggerAegisEmp,
  triggerChronoFold,
  triggerTacticalSkill,
  updateCharacterPassives,
  updatePlayerSummons,
} from './combat/skills';
import {
  applyDamageToBossBody,
  applyDamageToCore,
  applyDamageToEnemy,
  cancelBeamsFromSource,
  countSeasoning,
  damageBarrel,
  destroyEnemyProjectilesInRadius,
  detonateBlackHole,
  fireWeapon,
  getActiveWeapon,
  grantParryManaIfEquipped,
  nextCombatId,
  spawnSplitStardust,
  spawnSurfaceWaves,
} from './combat/weapons';

export {
  countSeasoning,
  damageBarrel,
  fireWeapon,
  handlePlayerJump,
  handlePlayerLandNewPlanet,
  triggerAegisEmp,
  triggerChronoFold,
  triggerTacticalSkill,
};

const ENEMY_DANGER_RED = '#ff2442';
const ENEMY_HAZARD_ORANGE = '#ff5722';
const satFireCooldowns = new WeakMap<OrbitSatellite, number>();

function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { x: number; y: number; dist: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) {
    return { x: x1, y: y1, dist: Math.hypot(px - x1, py - y1) };
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  return { x: cx, y: cy, dist: Math.hypot(px - cx, py - cy) };
}

function detonateMortar(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  x: number,
  y: number,
  damage: number,
  onAegisPop: () => void,
  onShieldBreak: () => void
): void {
  const blastRadius = 50;
  level.slashes.push({
    x,
    y,
    radius: 10,
    maxRadius: blastRadius,
    timer: 0.28,
    duration: 0.28,
    color: ENEMY_HAZARD_ORANGE,
    kind: 'mortar_blast',
  });
  sfx.mortarPop();
  spawnParticles(level, x, y, 12, ENEMY_HAZARD_ORANGE, 45, 165, 3, 6, 'circle');
  if (!player.eaten && Math.hypot(player.x - x, player.y - y) <= blastRadius) {
    damagePlayer(level, player, run, x, y, damage, onAegisPop, onShieldBreak);
  }
}

function detonateFirework(level: LevelState, proj: Projectile): void {
  const subCount = proj.subCount ?? 6;
  const subDmg = Math.max(8, Math.round(proj.damage * 0.45));
  const colors = ['#48f5ff', '#5cf2ff', '#00f5d4', '#74b9ff', '#81ecec', '#a8f9ff'];
  sfx.mortarPop();
  spawnParticles(level, proj.x, proj.y, 14, proj.color, 55, 190, 3, 6, 'diamond');
  for (let i = 0; i < subCount; i++) {
    const a = (i / subCount) * Math.PI * 2 + Math.random() * 0.25;
    const spd = 210 + Math.random() * 95;
    level.projectiles.push({
      id: nextCombatId(),
      fromPlayer: true,
      kind: 'firework_sub',
      x: proj.x,
      y: proj.y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: 5.5,
      damage: subDmg,
      life: 1.15,
      maxLife: 1.15,
      gravityFactor: 0.85,
      homing: 1.2,
      pierce: 0,
      hitIds: new Set<number>(),
      spin: 0,
      color: colors[i % colors.length],
      trail: [],
      parryable: false,
      burn: proj.burn,
      blastRadius: 34,
      dead: false,
    });
  }
}

function detonatePlayerBlast(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  x: number,
  y: number,
  radius: number,
  damage: number,
  color: string,
  clearEnemyBullets: boolean
): void {
  level.slashes.push({
    x,
    y,
    radius: 10,
    maxRadius: radius,
    timer: 0.28,
    duration: 0.28,
    color,
    kind: 'mortar_blast',
  });
  sfx.mortarPop();
  addScreenShake(level, 5.5, 0.14);
  spawnParticles(level, x, y, 16, color, 55, 210, 3, 7, 'diamond');

  for (const e of level.enemies) {
    if (e.dead) continue;
    if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
      applyDamageToEnemy(level, player, run, e.id, damage, {
        ignoreShield: true,
        breakFrontShield: true,
        sourceX: x,
        sourceY: y,
        knockback: 140,
      });
    }
  }
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      if (Math.hypot(c.x - x, c.y - y) <= radius + c.radius) {
        applyDamageToCore(level, player, run, c.id, damage, { ignoreShield: true });
      }
    }
    if (
      level.monster.bossHp > 0 &&
      Math.hypot(level.monster.x - x, level.monster.y - y) <= radius + level.monster.radius + 10
    ) {
      applyDamageToBossBody(level, player, run, damage, { ignoreShield: true });
    }
  }
  for (const b of level.barrels) {
    if (b.dead) continue;
    if (Math.hypot(b.x - x, b.y - y) <= radius + b.radius) {
      damageBarrel(level, player, run, b.id, damage);
    }
  }
  if (clearEnemyBullets) {
    destroyEnemyProjectilesInRadius(level, player, run, x, y, radius, color, true);
  }
}

export function swapActiveWeapon(level: LevelState, player: PlayerState, run: RunState): void {
  if (run.weapons.length <= 1) return;
  run.activeWeaponIdx = (run.activeWeaponIdx + 1) % run.weapons.length;
  player.railChargeTimer = 0;
  player.cycloneActive = false;
  sfx.weaponSwap();

  const inst = getActiveWeapon(run);
  const def = getWeaponDef(inst.weaponId);
  addFloatingText(level, player.x, player.y - 26, def.name, RARITY_META[inst.rarity].color, 1.0);
}

export function pickupOrSwapDroppedWeapon(
  level: LevelState,
  player: PlayerState,
  run: RunState
): boolean {
  const drop = level.nearbyWeapon;
  if (!drop) return false;

  const idxInLevel = level.droppedWeapons.findIndex((dw) => dw.id === drop.id);
  if (idxInLevel >= 0) {
    level.droppedWeapons.splice(idxInLevel, 1);
  }

  if (run.weapons.length < 2) {
    run.weapons.push(drop.weapon);
    run.activeWeaponIdx = run.weapons.length - 1;
  } else {
    const slot = clamp(run.activeWeaponIdx, 0, run.weapons.length - 1);
    const oldWeapon = run.weapons[slot];
    run.weapons[slot] = drop.weapon;

    // Leave old weapon (with intact mods!) on the planet at the exact same spot!
    level.droppedWeapons.push({
      id: nextCombatId(),
      weapon: oldWeapon,
      planetId: drop.planetId,
      angle: drop.angle,
      altitude: drop.altitude,
      x: drop.x,
      y: drop.y,
      nx: drop.nx,
      ny: drop.ny,
      bobPhase: 0,
    });
  }

  level.nearbyWeapon = null;
  player.railChargeTimer = 0;
  player.cycloneActive = false;
  sfx.weaponPickup();

  const def = getWeaponDef(drop.weapon.weaponId);
  const color = RARITY_META[drop.weapon.rarity].color;
  spawnParticles(level, drop.x, drop.y, 14, color, 50, 175, 3, 6, 'diamond');
  addFloatingText(level, player.x, player.y - 28, `装备 ${def.name}`, color, 1.1);
  return true;
}

export function findLockTarget(
  level: LevelState,
  player: PlayerState,
  run: RunState
): LockTarget | null {
  const activeDef = getWeaponDef(getActiveWeapon(run).weaponId);
  // Strictly respect each ranged/laser/gravity weapon's own range stat!
  const baseRange = activeDef.melee ? Math.max(240, activeDef.range * 2.6) : activeDef.range;
  const maxRange = baseRange + run.mods.lockRangeBonus;
  // Gravity weapons, orbital_railgun & arc_zapper lock cleanly behind solid planets; others prefer clear LOS!
  const checkLos =
    activeDef.category !== 'gravity' &&
    activeDef.id !== 'orbital_railgun' &&
    activeDef.id !== 'arc_zapper';
  const losPenalty = (tx: number, ty: number, dist: number): number => {
    if (!checkLos || dist <= 16) return 1.0;
    const blocked = raycastPlanets(
      level.planets,
      player.x,
      player.y,
      tx - player.x,
      ty - player.y,
      dist - 8,
      null
    );
    return blocked ? 2.4 : 1.0;
  };

  let best: LockTarget | null = null;
  let bestScore = Infinity;

  // 1. Boss parasitic cores & Boss body (high priority while not vulnerable!)
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      const d = Math.hypot(c.x - player.x, c.y - player.y);
      if (d <= maxRange * 1.15) {
        const score = d * 0.84 * losPenalty(c.x, c.y, d);
        if (score < bestScore) {
          bestScore = score;
          best = { kind: 'boss_core', id: c.id, x: c.x, y: c.y, radius: c.radius, dist: d };
        }
      }
    }
    if (level.monster.bossHp > 0) {
      const d = Math.hypot(level.monster.x - player.x, level.monster.y - player.y);
      if (d <= maxRange * 1.18) {
        const score = d * 0.9 * losPenalty(level.monster.x, level.monster.y, d);
        if (score < bestScore) {
          bestScore = score;
          best = {
            kind: 'boss_body',
            id: -1,
            x: level.monster.x,
            y: level.monster.y,
            radius: level.monster.radius + 10,
            dist: d,
          };
        }
      }
    }
  }

  // 2. Enemies (smart threat priority; skip phased enemies)
  for (const e of level.enemies) {
    if (e.dead || e.aiState === 'phased') continue;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d <= maxRange) {
      let priorityMult = 1.0;
      if (e.kind === 'repair_bee') priorityMult = 0.82;
      else if (e.kind === 'laser_tower' || e.kind === 'elite_frost_tower' || e.kind === 'elite_twin_oracle')
        priorityMult = 0.88;
      else if (
        e.kind === 'sniper_bee' ||
        e.kind === 'spitter' ||
        e.kind === 'bomber' ||
        e.kind === 'turret' ||
        e.kind === 'elite_missile_carrier'
      )
        priorityMult = 0.91;
      else if (e.tier === 'elite') priorityMult = 0.93;
      else if (e.kind === 'crystal') priorityMult = 1.12;

      const score = d * priorityMult * losPenalty(e.x, e.y, d);
      if (score < bestScore) {
        bestScore = score;
        best = { kind: 'enemy', id: e.id, x: e.x, y: e.y, radius: e.radius, dist: d };
      }
    }
  }

  // 3. Incoming shootable enemy ordnance (missiles & mortars)
  for (const p of level.projectiles) {
    if (p.dead || p.fromPlayer || (p.kind !== 'missile' && p.kind !== 'mortar')) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d <= maxRange * 0.72) {
      const score = d * 0.84 * losPenalty(p.x, p.y, d);
      if (score < bestScore) {
        bestScore = score;
        best = { kind: 'missile', id: p.id, x: p.x, y: p.y, radius: p.radius + 4, dist: d };
      }
    }
  }

  return best;
}

function spawnEnemyProjectile(
  level: LevelState,
  base: Omit<Projectile, 'id' | 'fromPlayer' | 'pierce' | 'hitIds' | 'spin' | 'trail' | 'dead'>
): void {
  const speedMult = getSectorDifficulty(level.sectorIndex).enemyProjSpeedMult;
  level.projectiles.push({
    ...base,
    vx: base.vx * speedMult,
    vy: base.vy * speedMult,
    id: nextCombatId(),
    fromPlayer: false,
    pierce: 0,
    hitIds: new Set<number>(),
    spin: 0,
    trail: [],
    dead: false,
  });
}

function spawnMiniSlimeForBoss(level: LevelState, planetId: number, angle: number): void {
  const host = findPlanetById(level, planetId);
  if (!host) return;
  const diff = getSectorDifficulty(level.sectorIndex);
  const miniHp = Math.round(35 * diff.enemyHpMult);
  const pt = pointOnPlanetAtAngle(host, angle, 12);
  level.enemies.push({
    id: nextCombatId(),
    kind: 'crawler',
    tier: 'normal',
    planetId,
    angle,
    dir: Math.random() < 0.5 ? 1 : -1,
    speed: 1.35,
    x: pt.x,
    y: pt.y,
    homeX: pt.x,
    homeY: pt.y,
    vx: 0,
    vy: 0,
    nx: pt.nx,
    ny: pt.ny,
    radius: 12,
    hp: miniHp,
    maxHp: miniHp,
    shieldHp: 0,
    fireTimer: 99,
    fireInterval: 99,
    chargeProgress: 0,
    aimAngle: 0,
    aiState: 'idle',
    aiTimer: 0,
    burnTimer: 0,
    burnDps: 0,
    vulnTimer: 0,
    slowTimer: 0,
    pairId: 0,
    hitFlash: 0,
    stunTimer: 0.25,
    contactCooldown: 0.25,
    dead: false,
    rewardDiamonds: 1,
  });
}

function spawnRepairBeeForBoss(level: LevelState, x: number, y: number): void {
  const diff = getSectorDifficulty(level.sectorIndex);
  const beeHp = Math.round(46 * diff.enemyHpMult);
  level.enemies.push({
    id: nextCombatId(),
    kind: 'repair_bee',
    tier: 'normal',
    planetId: -1,
    angle: 0,
    dir: 1,
    speed: 1.0,
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    nx: 0,
    ny: -1,
    radius: 14,
    hp: beeHp,
    maxHp: beeHp,
    shieldHp: 12,
    fireTimer: 1.2,
    fireInterval: 2.8,
    chargeProgress: 0,
    aimAngle: 0,
    aiState: 'idle',
    aiTimer: 0,
    burnTimer: 0,
    burnDps: 0,
    vulnTimer: 0,
    slowTimer: 0,
    pairId: 0,
    hitFlash: 0,
    stunTimer: 0,
    contactCooldown: 0.25,
    dead: false,
    rewardDiamonds: 2,
  });
}

function updateEnemyAI(
  e: Enemy,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number,
  eDt: number,
  onAegisPop: () => void,
  onShieldBreak: () => void
): void {
  const diff = getSectorDifficulty(level.sectorIndex);
  const distPlayer = Math.hypot(player.x - e.x, player.y - e.y);

  // Free-hovering space enemies (planetId === -1)
  if (e.planetId === -1) {
    const hoverT = level.timeElapsed * 1.9 + e.id * 1.3;
    const desiredX = e.homeX + Math.cos(hoverT) * 24;
    const desiredY = e.homeY + Math.sin(hoverT * 1.25) * 18;
    e.vx += (desiredX - e.x) * 2.8 * eDt;
    e.vy += (desiredY - e.y) * 2.8 * eDt;
    e.vx *= Math.pow(0.22, dt);
    e.vy *= Math.pow(0.22, dt);
    e.x += e.vx * eDt;
    e.y += e.vy * eDt;
    e.nx = 0;
    e.ny = -1;

    if (e.kind === 'sniper_bee') {
      const telegraphWindow = 0.72;
      if (distPlayer < 620 && !player.eaten) {
        e.fireTimer -= eDt;
        if (e.fireTimer <= telegraphWindow) {
          e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
          e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
        } else {
          e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
        }
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval;
          e.chargeProgress = 0;
          const aim = normalize(player.x - e.x, player.y - e.y);
          e.aimAngle = Math.atan2(aim.y, aim.x);
          spawnEnemyProjectile(level, {
            kind: 'sniper_shot',
            x: e.x + aim.x * 12,
            y: e.y + aim.y * 12,
            vx: aim.x * 430,
            vy: aim.y * 430,
            radius: 5.5,
            damage: diff.mediumDmg,
            life: 2.2,
            maxLife: 2.2,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
          });
          sfx.shoot('pulse');
        }
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
    } else if (e.kind === 'gravity_jelly') {
      e.fireTimer -= eDt;
      if (e.fireTimer <= 0.65) {
        e.chargeProgress = clamp(1 - e.fireTimer / 0.65, 0, 1);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 3);
      }
      if (e.fireTimer <= 0 && !player.eaten) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        const pushSign = e.dir >= 0 ? 1 : -1;
        e.dir = -e.dir; // Alternate push & pull gently!
        level.slashes.push({
          x: e.x,
          y: e.y,
          radius: 16,
          maxRadius: 210,
          timer: 0.4,
          duration: 0.4,
          color: pushSign > 0 ? ENEMY_HAZARD_ORANGE : ENEMY_DANGER_RED,
          kind: 'nova',
        });
        if (!player.grounded && distPlayer < 240) {
          const dir = normalize(player.x - e.x, player.y - e.y);
          player.vx += dir.x * 155 * pushSign;
          player.vy += dir.y * 155 * pushSign;
        }
        for (const p of level.projectiles) {
          if (p.dead) continue;
          const dp = Math.hypot(p.x - e.x, p.y - e.y);
          if (dp < 210) {
            const dir = normalize(p.x - e.x, p.y - e.y);
            p.vx += dir.x * 120 * pushSign;
            p.vy += dir.y * 120 * pushSign;
          }
        }
      }
    } else if (e.kind === 'repair_bee') {
      // Find nearest allied enemy within 330px and project repair tether + temporary shield
      let ally: Enemy | null = null;
      let bestD = 330;
      for (const other of level.enemies) {
        if (other.dead || other.id === e.id || other.kind === 'crystal' || other.kind === 'repair_bee') continue;
        const d = Math.hypot(other.x - e.x, other.y - e.y);
        if (d < bestD) {
          bestD = d;
          ally = other;
        }
      }
      if (ally) {
        level.tethers.push({
          x1: e.x,
          y1: e.y,
          x2: ally.x,
          y2: ally.y,
          color: '#55efc4',
          width: 3.5,
          kind: 'repair',
        });
        e.fireTimer -= eDt;
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval;
          ally.shieldHp = Math.min(35, ally.shieldHp + 20);
          spawnParticles(level, ally.x, ally.y, 7, '#55efc4', 30, 100, 2, 5, 'diamond');
        }
      }
    } else if (e.kind === 'elite_missile_carrier') {
      const telegraphWindow = 0.75;
      if (distPlayer < 640 && !player.eaten) {
        e.fireTimer -= eDt;
        if (e.fireTimer <= telegraphWindow) {
          e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
          e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
        } else {
          e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
        }
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval;
          e.chargeProgress = 0;
          const baseAim = Math.atan2(player.y - e.y, player.x - e.x);
          // 4 homing missiles + 2 flank spread orbs (super satisfying to melee parry!)
          for (const offset of [-0.55, -0.2, 0.2, 0.55]) {
            const a = baseAim + offset;
            spawnEnemyProjectile(level, {
              kind: 'missile',
              x: e.x + Math.cos(a) * 16,
              y: e.y + Math.sin(a) * 16,
              vx: Math.cos(a) * 155,
              vy: Math.sin(a) * 155,
              radius: 7,
              damage: diff.mediumDmg,
              life: 3.8,
              maxLife: 3.8,
              gravityFactor: 0,
              homing: 1.5,
              color: ENEMY_HAZARD_ORANGE,
              parryable: true,
            });
          }
          for (const offset of [-0.78, 0.78]) {
            const a = baseAim + offset;
            spawnEnemyProjectile(level, {
              kind: 'spread_orb',
              x: e.x + Math.cos(a) * 14,
              y: e.y + Math.sin(a) * 14,
              vx: Math.cos(a) * 185,
              vy: Math.sin(a) * 185,
              radius: 6.5,
              damage: diff.lightDmg,
              life: 2.8,
              maxLife: 2.8,
              gravityFactor: 0,
              homing: 0,
              color: ENEMY_HAZARD_ORANGE,
              parryable: true,
            });
          }
          sfx.enemySpread();
        }
      }
    }
    return;
  }

  // Planet-bound enemies
  const host = findPlanetById(level, e.planetId);
  if (!host || !isPlanetSolid(host)) {
    if (e.kind === 'laser_tower' || e.kind === 'elite_frost_tower') {
      cancelBeamsFromSource(level, e.id);
    }
    e.chargeProgress = 0;
    return;
  }

  if (e.kind === 'crawler') {
    const onSamePlanet =
      !player.eaten && (player.planetId === e.planetId || player.gravityPlanetId === e.planetId);
    const surging = onSamePlanet && distPlayer <= 120;
    e.chargeProgress = surging
      ? Math.min(1, e.chargeProgress + dt * 4.5)
      : Math.max(0, e.chargeProgress - dt * 3.5);
    e.angle += e.dir * e.speed * (surging ? 1.35 : 1) * eDt;
  } else if (e.kind === 'ice_beetle') {
    if (e.aiState === 'recover') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) e.aiState = 'idle';
    } else {
      e.angle += e.dir * e.speed * eDt;
    }
  } else if (e.kind === 'spitter') {
    const telegraphWindow = 0.65;
    if (distPlayer < 500 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= telegraphWindow) {
        e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const baseAim = Math.atan2(player.y - sy, player.x - sx);
        e.aimAngle = baseAim;
        for (const offset of [-0.28, 0, 0.28]) {
          const a = baseAim + offset;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 175,
            vy: Math.sin(a) * 175,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 2.8,
            maxLife: 2.8,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
          });
        }
        sfx.enemySpread();
        spawnParticles(level, sx, sy, 7, ENEMY_HAZARD_ORANGE, 35, 110, 2, 5);
      }
    } else {
      e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
      e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
    }
  } else if (e.kind === 'frost_cannon') {
    const telegraphWindow = 0.62;
    if (distPlayer < 520 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= telegraphWindow) {
        e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const baseAim = Math.atan2(player.y - sy, player.x - sx);
        for (let k = 0; k < 4; k++) {
          const a = baseAim + (k * Math.PI) / 2;
          spawnEnemyProjectile(level, {
            kind: 'frost_shard',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 175,
            vy: Math.sin(a) * 175,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 2.7,
            maxLife: 2.7,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
            chill: true,
          });
        }
        sfx.enemySpread();
      }
    } else {
      e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
    }
  } else if (e.kind === 'turret') {
    const telegraphWindow = 0.7;
    if (distPlayer < 540 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= telegraphWindow) {
        e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const aim = normalize(player.x - sx, player.y - sy);
        e.aimAngle = Math.atan2(aim.y, aim.x);
        spawnEnemyProjectile(level, {
          kind: 'missile',
          x: sx,
          y: sy,
          vx: aim.x * 152,
          vy: aim.y * 152,
          radius: 7,
          damage: diff.mediumDmg,
          life: 3.6,
          maxLife: 3.6,
          gravityFactor: 0,
          homing: 1.55,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
        spawnParticles(level, sx, sy, 6, ENEMY_HAZARD_ORANGE, 35, 100, 2, 4);
      }
    } else {
      e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
      e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
    }
  } else if (e.kind === 'laser_tower') {
    const activeBeam = level.beams.find((b) => !b.dead && b.sourceId === e.id);
    if (activeBeam) {
      e.fireTimer = e.fireInterval;
      e.aimAngle = activeBeam.angle;
      e.chargeProgress =
        activeBeam.phase === 'firing'
          ? 1
          : clamp(1 - activeBeam.timer / Math.max(0.01, activeBeam.maxTimer), 0, 1);
    } else {
      const telegraphWindow = 0.5;
      if (distPlayer < 560 && !player.eaten) {
        e.fireTimer -= eDt;
        if (e.fireTimer <= telegraphWindow) {
          e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
          e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
        } else {
          e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
        }
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval;
          const sx = e.x + e.nx * 16;
          const sy = e.y + e.ny * 16;
          const aim = Math.atan2(player.y - sy, player.x - sx);
          e.aimAngle = aim;
          const initHit = raycastPlanets(
            level.planets,
            sx,
            sy,
            Math.cos(aim),
            Math.sin(aim),
            580,
            null
          );
          level.beams.push({
            id: nextCombatId(),
            sourceId: e.id,
            x: sx,
            y: sy,
            angle: aim,
            sweepSpeed: 0,
            length: 580,
            actualLength: initHit ? Math.max(2, initHit.distance) : 580,
            width: 14,
            phase: 'telegraph',
            timer: 0.95,
            maxTimer: 0.95,
            damage: diff.mediumDmg,
            hitCooldown: 0,
            color: ENEMY_DANGER_RED,
            dead: false,
          });
        }
      } else {
        e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
    }
  } else if (e.kind === 'bomber') {
    const telegraphWindow = 0.65;
    if (distPlayer < 540 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= telegraphWindow) {
        e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 14;
        const sy = e.y + e.ny * 14;
        const toPlayer = normalize(player.x - sx, player.y - sy);
        const outDot = toPlayer.x * e.nx + toPlayer.y * e.ny;
        const lift = outDot < 0.15 ? 0.55 - outDot : 0.42;
        const lobDir = normalize(toPlayer.x + e.nx * lift, toPlayer.y + e.ny * lift);
        e.aimAngle = Math.atan2(lobDir.y, lobDir.x);
        spawnEnemyProjectile(level, {
          kind: 'mortar',
          x: sx,
          y: sy,
          vx: lobDir.x * 235,
          vy: lobDir.y * 235,
          radius: 8,
          damage: diff.mediumDmg,
          life: 2.6,
          maxLife: 2.6,
          gravityFactor: 0.72,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
        spawnParticles(level, sx, sy, 6, ENEMY_HAZARD_ORANGE, 35, 110, 2, 5);
      }
    } else {
      e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
      e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
    }
  } else if (e.kind === 'spark_bug') {
    if (e.aiState === 'dash') {
      e.x += e.vx * eDt;
      e.y += e.vy * eDt;
      e.aiTimer -= eDt;
      if (e.aiTimer <= 0 || (!player.eaten && Math.hypot(player.x - e.x, player.y - e.y) < 36)) {
        e.dead = true;
        detonateMortar(level, player, run, e.x, e.y, diff.mediumDmg, onAegisPop, onShieldBreak);
      }
      return; // Skip planet re-projection while flying in self-destruct lunge!
    } else if (e.aiState === 'charge') {
      e.aiTimer -= eDt;
      e.chargeProgress = clamp(1 - e.aiTimer / 0.7, 0, 1);
      if (e.aiTimer <= 0) {
        e.aiState = 'dash';
        e.aiTimer = 0.65;
        const dir = normalize(player.x - e.x, player.y - e.y);
        e.vx = dir.x * 340;
        e.vy = dir.y * 340;
        sfx.shoot('heavy');
      }
    } else {
      e.angle += e.dir * e.speed * eDt;
      e.chargeProgress = 0;
      if (!player.eaten && distPlayer < 175) {
        e.aiState = 'charge';
        e.aiTimer = 0.7;
      }
    }
  } else if (e.kind === 'phase_worm') {
    e.angle += e.dir * e.speed * eDt;
    e.fireTimer -= eDt;
    if (e.aiState === 'phased') {
      e.aiTimer -= eDt;
      if (e.aiTimer <= 0) {
        e.aiState = 'idle';
        // Burst 4-way orbs on unphasing!
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + level.timeElapsed;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 165,
            vy: Math.sin(a) * 165,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 2.5,
            maxLife: 2.5,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
          });
        }
        sfx.enemySpread();
      }
    } else if (e.fireTimer <= 0 && distPlayer < 520 && !player.eaten) {
      e.fireTimer = e.fireInterval;
      e.aiState = 'phased';
      e.aiTimer = 1.35;
      spawnParticles(level, e.x, e.y, 8, '#c77dff', 30, 110, 2, 5, 'diamond');
    }
  } else if (e.kind === 'shadow_blink') {
    e.angle += e.dir * e.speed * 0.7 * eDt;
    if (e.aiTimer > 0) e.aiTimer = Math.max(0, e.aiTimer - dt);
    if (distPlayer < 520 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= 0.55) {
        e.chargeProgress = clamp(1 - e.fireTimer / 0.55, 0, 1);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const baseAim = Math.atan2(player.y - sy, player.x - sx);
        for (const offset of [-0.18, 0.18]) {
          const a = baseAim + offset;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 200,
            vy: Math.sin(a) * 200,
            radius: 6,
            damage: diff.lightDmg,
            life: 2.5,
            maxLife: 2.5,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
          });
        }
        sfx.enemySpread();
        if (e.aiTimer <= 0) {
          e.aiTimer = 2.6;
          e.angle += Math.PI;
        }
      }
    }
  } else if (e.kind === 'elite_slime') {
    e.angle += e.dir * e.speed * eDt;
    if (distPlayer < 560 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= 0.6) e.chargeProgress = clamp(1 - e.fireTimer / 0.6, 0, 1);
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 14;
        const sy = e.y + e.ny * 14;
        const baseA = Math.atan2(e.ny, e.nx);
        for (let i = 0; i < 6; i++) {
          const spread = (i - 2.5) * 0.42;
          const a = baseA + spread;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 200,
            vy: Math.sin(a) * 200,
            radius: 7,
            damage: diff.lightDmg,
            life: 2.6,
            maxLife: 2.6,
            gravityFactor: 0.65,
            homing: 0,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
          });
        }
        sfx.enemySpread();
        spawnParticles(level, sx, sy, 10, ENEMY_HAZARD_ORANGE, 45, 145, 3, 6);
      }
    }
  } else if (e.kind === 'elite_frost_tower') {
    const activeBeam = level.beams.find((b) => !b.dead && b.sourceId === e.id);
    if (activeBeam) {
      e.fireTimer = e.fireInterval;
      e.chargeProgress = activeBeam.phase === 'firing' ? 1 : 0.7;
    } else if (distPlayer < 600 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= 0.6) e.chargeProgress = clamp(1 - e.fireTimer / 0.6, 0, 1);
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        const sx = e.x + e.nx * 16;
        const sy = e.y + e.ny * 16;
        const baseAim = Math.atan2(player.y - sy, player.x - sx) + 0.5;
        for (const offset of [0, Math.PI]) {
          const beamAngle = baseAim + offset;
          const initHit = raycastPlanets(
            level.planets,
            sx,
            sy,
            Math.cos(beamAngle),
            Math.sin(beamAngle),
            560,
            null
          );
          level.beams.push({
            id: nextCombatId(),
            sourceId: e.id,
            x: sx,
            y: sy,
            angle: beamAngle,
            sweepSpeed: 0.85,
            length: 560,
            actualLength: initHit ? Math.max(2, initHit.distance) : 560,
            width: 15,
            phase: 'telegraph',
            timer: 1.0,
            maxTimer: 1.0,
            damage: diff.heavyDmg,
            hitCooldown: 0,
            color: ENEMY_DANGER_RED,
            dead: false,
          });
        }
      }
    }
  } else if (e.kind === 'elite_shield_captain') {
    if (e.aiState === 'recover') {
      e.aiTimer -= dt;
      e.chargeProgress = 0;
      if (e.aiTimer <= 0) e.aiState = 'idle';
    } else if (e.aiState === 'dash') {
      e.angle += e.dir * e.speed * 2.5 * eDt;
      e.aiTimer -= eDt;
      if (e.aiTimer <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 1.9;
      }
    } else {
      e.angle += e.dir * e.speed * eDt;
      if (distPlayer < 520 && !player.eaten) {
        e.fireTimer -= eDt;
        if (e.fireTimer <= 0.65) e.chargeProgress = clamp(1 - e.fireTimer / 0.65, 0, 1);
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval;
          e.chargeProgress = 0;
          spawnSurfaceWaves(level, e.planetId, e.angle, diff.heavyDmg, 1.45, ENEMY_DANGER_RED, false, 2.3);
          e.aiState = 'dash';
          e.aiTimer = 0.7;
          sfx.shoot('heavy');
        }
      }
    }
  } else if (e.kind === 'elite_roller_mech') {
    if (e.aiState === 'rolling') {
      e.angle += e.dir * e.speed * 3.1 * eDt;
      e.aiTimer -= eDt;
      if (Math.random() < eDt * 18) {
        spawnParticles(level, e.x, e.y, 1, '#ff6348', 40, 120, 2, 5);
      }
      if (e.aiTimer <= 0) {
        e.aiState = 'recover';
        e.aiTimer = 2.0;
        addFloatingText(level, e.x, e.y - 24, '过热露核!', '#ffd166', 0.95);
      }
    } else if (e.aiState === 'recover') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) e.aiState = 'idle';
    } else {
      e.angle += e.dir * e.speed * eDt;
      e.fireTimer -= eDt;
      if (e.fireTimer <= 0.6) e.chargeProgress = clamp(1 - e.fireTimer / 0.6, 0, 1);
      if (e.fireTimer <= 0 && !player.eaten) {
        e.fireTimer = e.fireInterval;
        e.chargeProgress = 0;
        e.aiState = 'rolling';
        e.aiTimer = 2.2;
        sfx.shoot('heavy');
      }
    }
  } else if (e.kind === 'elite_twin_oracle') {
    e.angle += e.dir * e.speed * eDt;
    // Check paired twin for deadly oracle laser link!
    if (e.pairId > 0) {
      const twin = level.enemies.find(
        (other) => !other.dead && other.id !== e.id && other.pairId === e.pairId
      );
      if (twin && e.id < twin.id) {
        const pulseOn = Math.sin(level.timeElapsed * 2.1) > 0.15;
        if (pulseOn) {
          const dx = twin.x - e.x;
          const dy = twin.y - e.y;
          const segDist = Math.hypot(dx, dy);
          if (segDist > 4) {
            const dirX = dx / segDist;
            const dirY = dy / segDist;
            const hitA = raycastPlanets(level.planets, e.x, e.y, dirX, dirY, segDist, null);
            if (!hitA) {
              level.tethers.push({
                x1: e.x,
                y1: e.y,
                x2: twin.x,
                y2: twin.y,
                color: ENEMY_DANGER_RED,
                width: 8,
                kind: 'oracle',
              });
              if (
                !player.eaten &&
                (e.contactCooldown ?? 0) <= 0 &&
                pointToSegmentDist(player.x, player.y, e.x, e.y, twin.x, twin.y) < player.radius + 5
              ) {
                damagePlayer(
                  level,
                  player,
                  run,
                  (e.x + twin.x) * 0.5,
                  (e.y + twin.y) * 0.5,
                  diff.heavyDmg,
                  onAegisPop,
                  onShieldBreak
                );
                e.contactCooldown = 0.45;
              }
            } else {
              // Blocked by a solid planet/moon: clip tether cleanly from each oracle to the planet silhouette!
              level.tethers.push({
                x1: e.x,
                y1: e.y,
                x2: hitA.point.x,
                y2: hitA.point.y,
                color: ENEMY_DANGER_RED,
                width: 8,
                kind: 'oracle',
              });
              if (Math.random() < dt * 14) {
                spawnParticles(level, hitA.point.x, hitA.point.y, 1, ENEMY_DANGER_RED, 30, 100, 2, 4, 'diamond');
              }
              if (
                !player.eaten &&
                (e.contactCooldown ?? 0) <= 0 &&
                pointToSegmentDist(player.x, player.y, e.x, e.y, hitA.point.x, hitA.point.y) < player.radius + 5
              ) {
                damagePlayer(
                  level,
                  player,
                  run,
                  hitA.point.x,
                  hitA.point.y,
                  diff.heavyDmg,
                  onAegisPop,
                  onShieldBreak
                );
                e.contactCooldown = 0.45;
              }

              const hitB = raycastPlanets(level.planets, twin.x, twin.y, -dirX, -dirY, segDist, null);
              if (hitB) {
                level.tethers.push({
                  x1: twin.x,
                  y1: twin.y,
                  x2: hitB.point.x,
                  y2: hitB.point.y,
                  color: ENEMY_DANGER_RED,
                  width: 8,
                  kind: 'oracle',
                });
                if (Math.random() < dt * 14) {
                  spawnParticles(level, hitB.point.x, hitB.point.y, 1, ENEMY_DANGER_RED, 30, 100, 2, 4, 'diamond');
                }
                if (
                  !player.eaten &&
                  (twin.contactCooldown ?? 0) <= 0 &&
                  pointToSegmentDist(player.x, player.y, twin.x, twin.y, hitB.point.x, hitB.point.y) < player.radius + 5
                ) {
                  damagePlayer(
                    level,
                    player,
                    run,
                    hitB.point.x,
                    hitB.point.y,
                    diff.heavyDmg,
                    onAegisPop,
                    onShieldBreak
                  );
                  twin.contactCooldown = 0.45;
                }
              }
            }
          }
        }
      }
    }
    if (distPlayer < 560 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval;
        const aim = normalize(player.x - e.x, player.y - e.y);
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: e.x + e.nx * 10,
          y: e.y + e.ny * 10,
          vx: aim.x * 195,
          vy: aim.y * 195,
          radius: 7,
          damage: diff.lightDmg,
          life: 2.8,
          maxLife: 2.8,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
        sfx.enemySpread();
      }
    }
  } else {
    e.chargeProgress = 0;
  }

  // Re-project planet-bound enemies onto host planet surface
  const pt = pointOnPlanetAtAngle(host, e.angle, e.radius - 1);
  e.x = pt.x;
  e.y = pt.y;
  e.nx = pt.nx;
  e.ny = pt.ny;
}

function fireBossPattern(level: LevelState, player: PlayerState): void {
  const m = level.monster;
  const monsterPlanet = findPlanetById(level, m.planetId);
  if (!monsterPlanet) return;

  const diff = getSectorDifficulty(level.sectorIndex);
  const isP2 = m.bossPhase === 2;
  const pattern = ((m.bossPatternIndex % 3) + 3) % 3;
  const aimToPlayer = Math.atan2(player.y - monsterPlanet.y, player.x - monsterPlanet.x);
  const spawnR = planetOuterRadius(monsterPlanet) + 20;
  const bossRim = (monsterPlanet.shape === 'circle' ? monsterPlanet.radius : planetOuterRadius(monsterPlanet)) + 4;
  const bossId = m.bossId ?? 'glutton_prime';

  const spawnBossBeam = (
    angle: number,
    sweepSpeed: number,
    length: number,
    width: number,
    telegraphDur: number,
    color: string
  ): void => {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const bx = monsterPlanet.x + cosA * bossRim;
    const by = monsterPlanet.y + sinA * bossRim;
    const initHit = raycastPlanets(level.planets, bx, by, cosA, sinA, length, null);
    level.beams.push({
      id: nextCombatId(),
      sourceId: -1,
      x: bx,
      y: by,
      angle,
      sweepSpeed,
      length,
      actualLength: initHit ? Math.max(2, initHit.distance) : length,
      width,
      phase: 'telegraph',
      timer: telegraphDur,
      maxTimer: telegraphDur,
      damage: diff.heavyDmg,
      hitCooldown: 0,
      color,
      dead: false,
    });
  };

  if (bossId === 'glutton_prime') {
    if (pattern === 0) {
      // Spiral candy volley (P2: double counter-rotating spiral!)
      const orbCount = isP2 ? 8 : 6;
      for (let i = 0; i < orbCount; i++) {
        const oa = m.bossPhaseAngle + (i / orbCount) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * (isP2 ? 168 : 148),
          vy: Math.sin(oa) * (isP2 ? 168 : 148),
          radius: 8,
          damage: diff.heavyDmg,
          life: 3.6,
          maxLife: 3.6,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_DANGER_RED,
          parryable: true,
        });
      }
      if (isP2 && level.enemies.filter((e) => !e.dead).length < 4) {
        const outer = level.planets.find((p) => p.id !== m.planetId && isPlanetSolid(p));
        if (outer) {
          spawnMiniSlimeForBoss(level, outer.id, Math.random() * Math.PI * 2);
          spawnMiniSlimeForBoss(level, outer.id, Math.random() * Math.PI * 2);
        }
      }
      m.bossFireTimer = isP2 ? 1.85 : 2.4;
    } else if (pattern === 1) {
      // 5-orb (P2: 7-orb) aimed fan
      const fanCount = isP2 ? 7 : 5;
      for (let i = 0; i < fanCount; i++) {
        const offset = ((i - (fanCount - 1) / 2) / ((fanCount - 1) / 2)) * 0.58;
        const oa = aimToPlayer + offset;
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 190,
          vy: Math.sin(oa) * 190,
          radius: 7,
          damage: diff.heavyDmg,
          life: 3.2,
          maxLife: 3.2,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.8 : 2.35;
    } else {
      // Twin Telegraphed V-Beams
      for (const offset of [-0.36, 0.36]) {
        spawnBossBeam(aimToPlayer + offset, 0, 620, 16, 1.0, ENEMY_DANGER_RED);
      }
      m.bossFireTimer = isP2 ? 2.2 : 2.85;
    }
  } else if (bossId === 'frost_whale') {
    if (pattern === 0) {
      // Expanding planet surface ice waves on nearby planets + central planet
      spawnSurfaceWaves(level, monsterPlanet.id, m.angle, diff.heavyDmg, 1.8, ENEMY_DANGER_RED, false, 2.4);
      for (const p of level.planets) {
        if (p.id !== monsterPlanet.id && isPlanetSolid(p)) {
          if (isP2) p.frozenOverlayTimer = 4.5;
          spawnSurfaceWaves(
            level,
            p.id,
            Math.atan2(player.y - p.y, player.x - p.x) + Math.PI,
            diff.heavyDmg,
            1.2,
            ENEMY_DANGER_RED,
            false,
            2.0
          );
        }
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 1.8 : 2.3;
    } else if (pattern === 1) {
      // Rotating Cross (P1: 4 beams) / Hex Wheel (P2: 6 beams)
      const beamCount = isP2 ? 6 : 4;
      for (let i = 0; i < beamCount; i++) {
        spawnBossBeam(
          m.bossPhaseAngle + (i / beamCount) * Math.PI * 2,
          isP2 ? 0.55 : 0.42,
          620,
          15,
          1.05,
          ENEMY_DANGER_RED
        );
      }
      m.bossFireTimer = isP2 ? 2.5 : 3.0;
    } else {
      // Homing frost shard salvo
      const count = isP2 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 0.24;
        const oa = aimToPlayer + offset;
        spawnEnemyProjectile(level, {
          kind: 'frost_shard',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 185,
          vy: Math.sin(oa) * 185,
          radius: 7,
          damage: diff.lightDmg,
          life: 3.3,
          maxLife: 3.3,
          gravityFactor: 0,
          homing: 0.75,
          color: ENEMY_DANGER_RED,
          parryable: true,
          chill: true,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.75 : 2.35;
    }
  } else if (bossId === 'forge_tyrant') {
    if (pattern === 0) {
      // 6-missile rain (P2: 8 missiles!)
      const count = isP2 ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const oa = m.bossPhaseAngle + (i / count) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'missile',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 155,
          vy: Math.sin(oa) * 155,
          radius: 7.5,
          damage: diff.mediumDmg,
          life: 3.8,
          maxLife: 3.8,
          gravityFactor: 0,
          homing: 1.45,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
      }
      if (isP2 && level.enemies.filter((e) => !e.dead && e.kind === 'repair_bee').length < 1) {
        spawnRepairBeeForBoss(level, monsterPlanet.x + 150, monsterPlanet.y - 120);
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 2.1 : 2.6;
    } else if (pattern === 1) {
      // Flaming gear shots + surface waves
      const count = isP2 ? 8 : 6;
      for (let i = 0; i < count; i++) {
        const oa = aimToPlayer + (i - (count - 1) / 2) * 0.25;
        spawnEnemyProjectile(level, {
          kind: 'gear_shot',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 205,
          vy: Math.sin(oa) * 205,
          radius: 8,
          damage: diff.mediumDmg,
          life: 3.0,
          maxLife: 3.0,
          gravityFactor: 0.45,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
      }
      spawnSurfaceWaves(level, monsterPlanet.id, m.angle, diff.heavyDmg, 1.8, ENEMY_DANGER_RED, false, 2.7);
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 1.85 : 2.35;
    } else {
      // Heavy Forge Laser(s) — P2 fires twin sweeping beams!
      const offsets = isP2 ? [-0.4, 0.4] : [0];
      for (const offset of offsets) {
        spawnBossBeam(aimToPlayer + offset, isP2 ? 0.55 : 0, 660, 22, 1.05, ENEMY_DANGER_RED);
      }
      m.bossFireTimer = isP2 ? 2.3 : 2.8;
    }
  } else {
    // Sector 4 True Boss: Void God
    if (pattern === 0) {
      // Launch an enemy Void Black Hole that pulls & pops!
      const dir = normalize(player.x - monsterPlanet.x, player.y - monsterPlanet.y);
      level.blackHoles.push({
        id: nextCombatId(),
        fromPlayer: false,
        x: monsterPlanet.x + dir.x * spawnR,
        y: monsterPlanet.y + dir.y * spawnR,
        vx: dir.x * 115,
        vy: dir.y * 115,
        radius: 22,
        pullRadius: 185,
        timer: 2.2,
        maxTimer: 2.2,
        damage: diff.heavyDmg,
        overloaded: false,
        dead: false,
      });
      if (isP2) {
        m.bossTideSign = m.bossTideSign === 0 ? 1 : -m.bossTideSign;
      }
      sfx.shoot('blackhole');
      m.bossFireTimer = isP2 ? 1.9 : 2.4;
    } else if (pattern === 1) {
      // Beat-timed telegraphed Void Laser Grid (with safe lanes!)
      const count = isP2 ? 5 : 4;
      for (let i = 0; i < count; i++) {
        spawnBossBeam(
          aimToPlayer + (i / count) * Math.PI * 2 + 0.32,
          isP2 ? 0.35 * (m.bossTideSign || 1) : 0,
          680,
          15,
          1.05,
          ENEMY_DANGER_RED
        );
      }
      m.bossFireTimer = isP2 ? 2.15 : 2.75;
    } else {
      // Void Chorus: alternating orbs & missiles
      const orbCount = isP2 ? 10 : 8;
      for (let i = 0; i < orbCount; i++) {
        const oa = m.bossPhaseAngle + (i / orbCount) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: i % 3 === 0 ? 'missile' : 'boss_orb',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 165,
          vy: Math.sin(oa) * 165,
          radius: 7.5,
          damage: i % 3 === 0 ? diff.mediumDmg : diff.heavyDmg,
          life: 3.6,
          maxLife: 3.6,
          gravityFactor: 0,
          homing: i % 3 === 0 ? 1.35 : 0,
          color: i % 3 === 0 ? ENEMY_HAZARD_ORANGE : ENEMY_DANGER_RED,
          parryable: true,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.8 : 2.35;
    }
  }

  m.bossPatternIndex = (pattern + 1) % 3;
  m.bossTelegraph = 0;
}

export function updateCombatAndWorld(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number,
  worldScale: number
): void {
  const diff = getSectorDifficulty(level.sectorIndex);
  const onAegisPop = () => triggerAegisEmp(level, player, run);
  const onShieldBreak = () => triggerChronoFold(level, player, run);

  // ===== 1. HP / SHIELD / MP RESOURCE LOOP =====
  if (level.mpFlashTimer > 0) {
    level.mpFlashTimer = Math.max(0, level.mpFlashTimer - dt);
  }

  // Shield auto-regen (damagePlayer in physics.ts already sets Volt/Frost-Mint delay)
  if (run.shieldRegenDelay > 0) {
    run.shieldRegenDelay = Math.max(0, run.shieldRegenDelay - dt);
  }
  if (run.shieldRegenDelay <= 0 && run.shield < run.maxShield && !player.eaten) {
    run.shieldRegenAccum += dt;
    const regenInterval = 0.65 / Math.max(0.25, run.mods.shieldRegenSpeedMult);
    if (run.shieldRegenAccum >= regenInterval) {
      run.shieldRegenAccum -= regenInterval;
      run.shield = Math.min(run.maxShield, run.shield + 1);
      sfx.shieldRegen();
      spawnParticles(level, player.x, player.y, 6, '#74f2ff', 30, 95, 2, 4, 'diamond');
      if (run.characterId === 'volt') {
        player.voltChargeBonus = true;
        addFloatingText(level, player.x, player.y - 24, '静电蓄能!', '#a29bfe', 0.9);
      }
    }
  } else if (run.shield >= run.maxShield) {
    run.shieldRegenAccum = 0;
  }

  // MP natural regen (Flare passive 3.5 MP/s + relic mpRegenBonus)
  const mpRegenRate = (run.characterId === 'flare' ? 3.5 : 0) + run.mods.mpRegenBonus;
  if (mpRegenRate > 0 && run.mp < run.maxMp && !player.eaten) {
    run.mp = Math.min(run.maxMp, run.mp + mpRegenRate * dt);
  }

  // ===== 2. CHARACTER PASSIVES & PLAYER SUMMONS =====
  updateCharacterPassives(level, player, run, dt);
  level.lockTarget = findLockTarget(level, player, run);
  updatePlayerSummons(level, player, run, dt);

  // Clear non-player tethers (preserve player magnet/plasma tethers from fireWeapon!)
  for (let i = level.tethers.length - 1; i >= 0; i--) {
    const k = level.tethers[i].kind;
    if (k === 'repair' || k === 'oracle') {
      level.tethers.splice(i, 1);
    }
  }

  // ===== 3. UPDATE ENEMIES =====
  for (const e of level.enemies) {
    if (e.dead) continue;

    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.vulnTimer > 0) e.vulnTimer = Math.max(0, e.vulnTimer - dt);
    if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
    e.contactCooldown = Math.max(0, (e.contactCooldown ?? 0) - dt);

    // Burn DoT (from ember_burn mod, spicy seasoning, or flamethrower; 2-stack spicy doubles burn DPS!)
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      const burnMult = countSeasoning(level, 'spicy') >= 2 ? 2 : 1;
      const burnTick = e.burnDps * burnMult * dt;
      e.hp -= burnTick;
      if (Math.random() < dt * 9) {
        spawnParticles(level, e.x, e.y, 1, '#ff6348', 20, 70, 2, 4);
      }
      if (e.hp <= 0) {
        // Trigger clean death handling & drops via applyDamageToEnemy
        e.hp = 1;
        applyDamageToEnemy(level, player, run, e.id, 1, { ignoreShield: true });
        continue;
      }
    }

    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.chargeProgress = 0;
      if (e.kind === 'laser_tower' || e.kind === 'elite_frost_tower') {
        cancelBeamsFromSource(level, e.id);
      }
      // Still keep planet-bound stunned enemy pinned to moving/rotating planet
      if (e.planetId >= 0) {
        const host = findPlanetById(level, e.planetId);
        if (host && isPlanetSolid(host)) {
          const pt = pointOnPlanetAtAngle(host, e.angle, e.radius - 1);
          e.x = pt.x;
          e.y = pt.y;
          e.nx = pt.nx;
          e.ny = pt.ny;
        }
      }
    } else {
      const slowScale = e.slowTimer > 0 ? 0.55 : 1;
      updateEnemyAI(e, level, player, run, dt, dt * worldScale * slowScale, onAegisPop, onShieldBreak);
    }

    if (e.dead) continue;

    // Contact damage with player (crystals & phased enemies don't hurt)
    if (e.kind !== 'crystal' && e.aiState !== 'phased' && !player.eaten && (e.contactCooldown ?? 0) <= 0) {
      const dist = Math.hypot(player.x - e.x, player.y - e.y);
      if (dist < player.radius + e.radius - 3) {
        const contactDmg = e.tier === 'elite' ? diff.heavyDmg : diff.lightDmg;
        damagePlayer(level, player, run, e.x, e.y, contactDmg, onAegisPop, onShieldBreak);
        e.contactCooldown = 0.48;
      }
    }
  }

  // ===== 3b. UPDATE EXPLOSIVE PLASMA BARRELS =====
  for (const b of level.barrels) {
    if (b.dead) continue;
    if (b.hitFlash > 0) {
      b.hitFlash = Math.max(0, b.hitFlash - dt);
    }
  }

  // ===== 4. UPDATE SPIKES =====
  if (!player.eaten && player.hazardTickTimer <= 0) {
    let hitSpike = false;
    for (const s of level.spikes) {
      if (s.dead) continue;
      const host = findPlanetById(level, s.planetId);
      if (!host || !isPlanetSolid(host)) continue;

      for (let i = 0; i < s.count; i++) {
        const offset = (i - (s.count - 1) / 2) * (s.widthAngle / Math.max(1, s.count - 1));
        const pt = pointOnPlanetAtAngle(host, s.angle + offset, 9);
        if (Math.hypot(player.x - pt.x, player.y - pt.y) < player.radius + 7) {
          damagePlayer(level, player, run, pt.x, pt.y, diff.lightDmg, onAegisPop, onShieldBreak);
          player.hazardTickTimer = 0.48;
          hitSpike = true;
          break;
        }
      }
      if (hitSpike) break;
    }
  }

  // ===== 5. UPDATE MONSTER & 4 BOSSES =====
  const monsterPlanet = findPlanetById(level, level.monster.planetId);
  if (monsterPlanet) {
    const m = level.monster;
    const mPt = pointOnPlanetAtAngle(monsterPlanet, m.angle, m.isBoss ? 24 : 16);
    m.x = mPt.x;
    m.y = mPt.y;
    m.nx = mPt.nx;
    m.ny = mPt.ny;

    if (m.isBoss && !m.fed) {
      const phaseSpeed = m.bossPhase === 2 ? 1.05 : 0.72;
      m.bossPhaseAngle += dt * phaseSpeed * worldScale;

      for (const c of m.cores) {
        if (c.dead) continue;
        if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
        const a = c.orbitAngle + m.bossPhaseAngle;
        c.x = monsterPlanet.x + Math.cos(a) * c.orbitDist;
        c.y = monsterPlanet.y + Math.sin(a) * c.orbitDist;

        if (
          !player.eaten &&
          player.hazardTickTimer <= 0 &&
          Math.hypot(player.x - c.x, player.y - c.y) < player.radius + c.radius - 2
        ) {
          damagePlayer(level, player, run, c.x, c.y, diff.heavyDmg, onAegisPop, onShieldBreak);
          player.hazardTickTimer = 0.48;
        }
      }

      if (!m.vulnerable) {
        const bossTelegraphWindow = 0.7;
        m.bossFireTimer -= dt * worldScale;
        if (!player.eaten && m.bossFireTimer <= bossTelegraphWindow) {
          m.bossTelegraph = clamp(1 - m.bossFireTimer / bossTelegraphWindow, 0, 1);
        } else {
          m.bossTelegraph = Math.max(0, m.bossTelegraph - dt * 4);
        }

        // Sector 4 Boss P2 gentle gravity tide wave
        if (m.bossId === 'void_god' && m.bossPhase === 2 && m.bossTideSign !== 0 && !player.grounded && !player.eaten) {
          const toCenter = normalize(monsterPlanet.x - player.x, monsterPlanet.y - player.y);
          player.vx += toCenter.x * 110 * m.bossTideSign * dt * worldScale;
          player.vy += toCenter.y * 110 * m.bossTideSign * dt * worldScale;
        }

        if (m.bossFireTimer <= 0 && !player.eaten) {
          fireBossPattern(level, player);
        }
      } else {
        m.bossTelegraph = 0;
      }
    }

    // Mouth opens excitedly as player approaches
    const distToMonster = Math.hypot(player.x - m.x, player.y - m.y);
    const targetOpen = m.fed
      ? 0
      : !m.vulnerable
        ? 0.08
        : distToMonster < 250
          ? clamp(1 - (distToMonster - 40) / 210, 0.2, 1)
          : 0.16;
    m.mouthOpen += (targetOpen - m.mouthOpen) * Math.min(1, dt * 8);

    // Check feeding completion & Feeding Alchemy reaction!
    if (!m.fed && m.vulnerable && !player.eaten && distToMonster < m.radius + player.radius * 0.78) {
      m.fed = true;
      m.chompAnim = 1;
      player.eaten = true;
      level.stageCompleteTimer = 1.05;
      for (const b of level.beams) b.dead = true;
      for (const p of level.projectiles) {
        if (!p.fromPlayer) p.dead = true;
      }

      const alchemy = evaluateFeedingAlchemy(level.seasonings, run.mods.flavorBonusMult);
      m.feedReaction = alchemy.reaction;

      sfx.chomp();
      addScreenShake(level, 10, 0.28);
      spawnParticles(level, m.x, m.y, 28, '#ffd166', 70, 260, 4, 8, 'diamond');
      const bonusMsg =
        alchemy.recipes.length > 0
          ? `${alchemy.recipes[0].icon} ${alchemy.recipes[0].name}!`
          : level.seasonings.length > 0
            ? `美味评级 ${alchemy.grade}! 调味 x${level.seasonings.length}`
            : '啊呜! 喂食成功!';
      addFloatingText(level, m.x, m.y - 46, bonusMsg, '#ffd166', 1.35);
    }

    if (m.chompAnim > 0) {
      m.chompAnim = Math.max(0, m.chompAnim - dt * 2.2);
    }
  }

  // ===== 6. UPDATE BEAMS WITH PLANET & MOON COVER (100% Consistent raycastPlanets!) =====
  let playedLaserSfxThisFrame = false;
  for (let i = level.beams.length - 1; i >= 0; i--) {
    const beam = level.beams[i];
    if (beam.dead) {
      level.beams.splice(i, 1);
      continue;
    }

    let srcEnemy: Enemy | undefined;
    if (beam.sourceId >= 0) {
      srcEnemy = level.enemies.find((en) => en.id === beam.sourceId);
      const srcHost = srcEnemy ? findPlanetById(level, srcEnemy.planetId) : undefined;
      if (!srcEnemy || srcEnemy.dead || srcEnemy.stunTimer > 0 || !srcHost || !isPlanetSolid(srcHost)) {
        beam.dead = true;
        level.beams.splice(i, 1);
        continue;
      }
    } else if (beam.sourceId === -1) {
      if (level.monster.vulnerable || level.monster.fed) {
        beam.dead = true;
        level.beams.splice(i, 1);
        continue;
      }
    }

    beam.timer -= dt * worldScale;
    beam.hitCooldown = Math.max(0, (beam.hitCooldown ?? 0) - dt);

    if (beam.phase === 'telegraph') {
      if (beam.timer <= 0) {
        const isSweep = Math.abs(beam.sweepSpeed) > 0.01;
        const fireDur = isSweep ? 2.8 : beam.sourceId === -1 ? 0.5 : 0.46;
        beam.phase = 'firing';
        beam.timer = fireDur;
        beam.maxTimer = fireDur;
        if (!playedLaserSfxThisFrame) {
          sfx.laserFire();
          playedLaserSfxThisFrame = true;
        }
        addScreenShake(level, 3.5, 0.12);
      }
    } else {
      if (beam.sweepSpeed !== 0) {
        beam.angle += beam.sweepSpeed * dt * worldScale;
      }
    }

    const cosA = Math.cos(beam.angle);
    const sinA = Math.sin(beam.angle);

    // Anchor beam origin cleanly outside its emitter/planet rim
    if (srcEnemy) {
      beam.x = srcEnemy.x + srcEnemy.nx * 16;
      beam.y = srcEnemy.y + srcEnemy.ny * 16;
    } else if (beam.sourceId === -1 && monsterPlanet) {
      const bossRim =
        (monsterPlanet.shape === 'circle' ? monsterPlanet.radius : planetOuterRadius(monsterPlanet)) + 4;
      beam.x = monsterPlanet.x + cosA * bossRim;
      beam.y = monsterPlanet.y + sinA * bossRim;
    }

    // Raycast against ALL solid planets & orbiting moons (ignorePlanetId = null ALWAYS!)
    const coverHit = raycastPlanets(
      level.planets,
      beam.x,
      beam.y,
      cosA,
      sinA,
      beam.length,
      null
    );
    beam.actualLength = coverHit ? Math.max(2, coverHit.distance) : beam.length;

    if (beam.phase === 'firing') {
      if (coverHit && Math.random() < dt * 20) {
        spawnParticles(level, coverHit.point.x, coverHit.point.y, 1, beam.color, 35, 115, 2, 4, 'diamond');
      }
      if (!player.eaten && (beam.hitCooldown ?? 0) <= 0) {
        const endX = beam.x + cosA * beam.actualLength;
        const endY = beam.y + sinA * beam.actualLength;
        const hit = closestPointOnSegment(player.x, player.y, beam.x, beam.y, endX, endY);
        if (hit.dist < beam.width * 0.5 + player.radius - 3) {
          const knockX = hit.dist > 1e-3 ? hit.x : beam.x;
          const knockY = hit.dist > 1e-3 ? hit.y : beam.y;
          damagePlayer(level, player, run, knockX, knockY, beam.damage, onAegisPop, onShieldBreak);
          beam.hitCooldown = 0.42;
        }
      }
      if (beam.timer <= 0) {
        beam.dead = true;
        level.beams.splice(i, 1);
      }
    }
  }

  // ===== 7. UPDATE SURFACE WAVES =====
  for (let i = level.surfaceWaves.length - 1; i >= 0; i--) {
    const w = level.surfaceWaves[i];
    if (w.dead) {
      level.surfaceWaves.splice(i, 1);
      continue;
    }
    const host = findPlanetById(level, w.planetId);
    if (!host || !isPlanetSolid(host)) {
      w.dead = true;
      level.surfaceWaves.splice(i, 1);
      continue;
    }
    const wDt = w.fromPlayer ? dt : dt * worldScale;
    w.life -= wDt;
    w.angle += w.dir * w.speed * wDt;
    if (w.life <= 0) {
      w.dead = true;
      level.surfaceWaves.splice(i, 1);
      continue;
    }

    const pt = pointOnPlanetAtAngle(host, w.angle, 10);
    if (Math.random() < wDt * 18) {
      spawnParticles(level, pt.x, pt.y, 1, w.color, 20, 80, 2, 4);
    }

    if (w.fromPlayer) {
      for (const e of level.enemies) {
        if (e.dead || w.hitIds.has(e.id)) continue;
        if (Math.hypot(e.x - pt.x, e.y - pt.y) <= w.radius + e.radius) {
          w.hitIds.add(e.id);
          applyDamageToEnemy(level, player, run, e.id, w.damage, {
            stunDur: 0.45,
            breakFrontShield: true,
            sourceX: pt.x,
            sourceY: pt.y,
            knockback: 140,
          });
        }
      }
      if (level.monster.isBoss && !level.monster.vulnerable) {
        for (const c of level.monster.cores) {
          if (c.dead || w.hitIds.has(c.id)) continue;
          if (Math.hypot(c.x - pt.x, c.y - pt.y) <= w.radius + c.radius) {
            w.hitIds.add(c.id);
            applyDamageToCore(level, player, run, c.id, w.damage);
          }
        }
        if (
          level.monster.bossHp > 0 &&
          !w.hitIds.has(-1) &&
          Math.hypot(level.monster.x - pt.x, level.monster.y - pt.y) <= w.radius + level.monster.radius + 8
        ) {
          w.hitIds.add(-1);
          applyDamageToBossBody(level, player, run, w.damage);
        }
      }
      for (const b of level.barrels) {
        const hitKey = -100000 - b.id;
        if (b.dead || w.hitIds.has(hitKey)) continue;
        if (Math.hypot(b.x - pt.x, b.y - pt.y) <= w.radius + b.radius) {
          w.hitIds.add(hitKey);
          damageBarrel(level, player, run, b.id, w.damage);
        }
      }
      destroyEnemyProjectilesInRadius(level, player, run, pt.x, pt.y, w.radius + 6, w.color, true);
    } else if (!player.eaten && !w.hitIds.has(-999)) {
      if (Math.hypot(player.x - pt.x, player.y - pt.y) <= w.radius + player.radius - 4) {
        w.hitIds.add(-999);
        damagePlayer(level, player, run, pt.x, pt.y, w.damage, onAegisPop, onShieldBreak);
      }
    }
  }

  // ===== 8. UPDATE ORBIT SATELLITES =====
  for (let i = level.orbitSatellites.length - 1; i >= 0; i--) {
    const sat = level.orbitSatellites[i];
    if (sat.dead) {
      level.orbitSatellites.splice(i, 1);
      continue;
    }
    const host = findPlanetById(level, sat.planetId);
    if (!host || !isPlanetSolid(host)) {
      const fallback = selectGravityPlanet(level, sat.x, sat.y, null);
      if (fallback) {
        sat.planetId = fallback.id;
        sat.orbitDist = planetOuterRadius(fallback) + 40;
        sat.migrating = true;
      } else {
        sat.dead = true;
        level.orbitSatellites.splice(i, 1);
        continue;
      }
    }
    const orbitHost = findPlanetById(level, sat.planetId);
    if (!orbitHost) continue;

    sat.orbitAngle += dt * 2.85;
    const tx = orbitHost.x + Math.cos(sat.orbitAngle) * sat.orbitDist;
    const ty = orbitHost.y + Math.sin(sat.orbitAngle) * sat.orbitDist;
    if (sat.migrating) {
      const toT = normalize(tx - sat.x, ty - sat.y);
      const dist = Math.hypot(tx - sat.x, ty - sat.y);
      const step = 680 * dt;
      if (dist <= step + 8) {
        sat.x = tx;
        sat.y = ty;
        sat.migrating = false;
      } else {
        sat.x += toT.x * step;
        sat.y += toT.y * step;
      }
    } else {
      sat.x = tx;
      sat.y = ty;
    }

    // Block enemy projectiles
    let popped = false;
    for (const p of level.projectiles) {
      if (p.dead || p.fromPlayer || !p.parryable) continue;
      if (Math.hypot(p.x - sat.x, p.y - sat.y) <= p.radius + 13) {
        p.dead = true;
        popped = true;
        sfx.shieldBlock();
        spawnParticles(level, sat.x, sat.y, 10, sat.color, 45, 150, 2, 5, 'diamond');
        break;
      }
    }
    // Or smash enemies/cores/boss on contact
    if (!popped) {
      for (const e of level.enemies) {
        if (e.dead || e.aiState === 'phased') continue;
        if (Math.hypot(e.x - sat.x, e.y - sat.y) <= e.radius + 13) {
          applyDamageToEnemy(level, player, run, e.id, sat.damage, {
            sourceX: sat.x,
            sourceY: sat.y,
            allowSplitStardust: true,
          });
          popped = true;
          spawnParticles(level, sat.x, sat.y, 12, sat.color, 50, 170, 3, 6, 'diamond');
          break;
        }
      }
    }
    if (!popped && level.monster.isBoss && !level.monster.vulnerable) {
      for (const c of level.monster.cores) {
        if (c.dead) continue;
        if (Math.hypot(c.x - sat.x, c.y - sat.y) <= c.radius + 13) {
          applyDamageToCore(level, player, run, c.id, sat.damage);
          popped = true;
          break;
        }
      }
      if (!popped && level.monster.bossHp > 0 && Math.hypot(level.monster.x - sat.x, level.monster.y - sat.y) <= level.monster.radius + 14) {
        applyDamageToBossBody(level, player, run, sat.damage);
        popped = true;
      }
    }
    if (!popped) {
      for (const b of level.barrels) {
        if (b.dead) continue;
        if (Math.hypot(b.x - sat.x, b.y - sat.y) <= b.radius + 13) {
          damageBarrel(level, player, run, b.id, sat.damage);
          popped = true;
          break;
        }
      }
    }
    if (popped) {
      sat.dead = true;
      level.orbitSatellites.splice(i, 1);
      continue;
    }

    // Periodic auto-zap bolt (~1.15s) at any enemy/boss target within 260px!
    let zapCd = satFireCooldowns.get(sat);
    if (zapCd === undefined) {
      zapCd = 0.35 + (sat.id % 5) * 0.12;
    } else {
      zapCd -= dt;
    }
    if (zapCd <= 0) {
      let bestX: number | null = null;
      let bestY: number | null = null;
      let bestD = 260;
      for (const e of level.enemies) {
        if (e.dead || e.aiState === 'phased') continue;
        const d = Math.hypot(e.x - sat.x, e.y - sat.y);
        if (d < bestD) {
          bestD = d;
          bestX = e.x;
          bestY = e.y;
        }
      }
      if (level.monster.isBoss && !level.monster.vulnerable) {
        for (const c of level.monster.cores) {
          if (c.dead) continue;
          const d = Math.hypot(c.x - sat.x, c.y - sat.y);
          if (d < bestD) {
            bestD = d;
            bestX = c.x;
            bestY = c.y;
          }
        }
        if (level.monster.bossHp > 0) {
          const d = Math.hypot(level.monster.x - sat.x, level.monster.y - sat.y);
          if (d < bestD) {
            bestD = d;
            bestX = level.monster.x;
            bestY = level.monster.y;
          }
        }
      }
      if (bestX !== null && bestY !== null) {
        const aim = normalize(bestX - sat.x, bestY - sat.y);
        level.projectiles.push({
          id: nextCombatId(),
          fromPlayer: true,
          kind: 'bolt',
          x: sat.x + aim.x * 10,
          y: sat.y + aim.y * 10,
          vx: aim.x * 480,
          vy: aim.y * 480,
          radius: 4.5,
          damage: Math.max(4, Math.round(sat.damage * 0.45)),
          life: 0.55,
          maxLife: 0.55,
          gravityFactor: 0.08,
          homing: 3.6 + run.mods.homingBonus * 1.5,
          pierce: 0,
          hitIds: new Set<number>(),
          spin: 0,
          color: '#48f5ff',
          trail: [],
          parryable: false,
          dead: false,
        });
        spawnParticles(level, sat.x, sat.y, 4, '#48f5ff', 30, 95, 2, 4, 'diamond');
        zapCd = 1.15;
      } else {
        zapCd = 0.15;
      }
    }
    satFireCooldowns.set(sat, zapCd);
  }

  // ===== 9. UPDATE BLACK HOLES =====
  for (let i = level.blackHoles.length - 1; i >= 0; i--) {
    const bh = level.blackHoles[i];
    if (bh.dead) {
      level.blackHoles.splice(i, 1);
      continue;
    }

    const bhDt = bh.fromPlayer ? dt : dt * worldScale;
    bh.timer -= bhDt;
    bh.x += bh.vx * bhDt;
    bh.y += bh.vy * bhDt;
    const bhDrag = bh.fromPlayer ? Math.pow(0.52, bhDt) : Math.pow(0.28, bhDt);
    bh.vx *= bhDrag;
    bh.vy *= bhDrag;

    if (bh.fromPlayer) {
      // Pull enemies & absorb parryable enemy projectiles!
      for (const e of level.enemies) {
        if (e.dead || e.kind === 'crystal' || e.aiState === 'phased') continue;
        const d = Math.hypot(e.x - bh.x, e.y - bh.y);
        if (d <= bh.pullRadius) {
          if (e.planetId === -1) {
            const pull = normalize(bh.x - e.x, bh.y - e.y);
            e.vx += pull.x * 320 * dt;
            e.vy += pull.y * 320 * dt;
          } else {
            const host = findPlanetById(level, e.planetId);
            if (host) {
              const targetA = Math.atan2(bh.y - host.y, bh.x - host.x) - host.rotation;
              let diff = (targetA - e.angle) % (Math.PI * 2);
              if (diff > Math.PI) diff -= Math.PI * 2;
              if (diff < -Math.PI) diff += Math.PI * 2;
              e.angle += clamp(diff, -3.0 * dt, 3.0 * dt);
            }
          }
          // Stronger singularity crush tick (~damage * 0.42+/s)!
          if (Math.random() < dt * 3.5) {
            applyDamageToEnemy(level, player, run, e.id, Math.max(6, Math.round(bh.damage * 0.16)), {
              ignoreShield: true,
              sourceX: bh.x,
              sourceY: bh.y,
            });
          }
        }
      }
      // Also crush Boss cores & Boss body inside singularity pull radius!
      if (level.monster.isBoss && !level.monster.vulnerable) {
        for (const c of level.monster.cores) {
          if (c.dead) continue;
          if (Math.hypot(c.x - bh.x, c.y - bh.y) <= bh.pullRadius && Math.random() < dt * 3.5) {
            applyDamageToCore(level, player, run, c.id, Math.max(6, Math.round(bh.damage * 0.16)), {
              ignoreShield: true,
            });
          }
        }
        if (
          level.monster.bossHp > 0 &&
          Math.hypot(level.monster.x - bh.x, level.monster.y - bh.y) <= bh.pullRadius + level.monster.radius * 0.5 &&
          Math.random() < dt * 3.5
        ) {
          applyDamageToBossBody(level, player, run, Math.max(6, Math.round(bh.damage * 0.16)), {
            ignoreShield: true,
          });
        }
      }
      for (const p of level.projectiles) {
        if (p.dead || p.fromPlayer || !p.parryable) continue;
        const d = Math.hypot(p.x - bh.x, p.y - bh.y);
        if (d <= bh.pullRadius) {
          if (d <= bh.radius + p.radius + 6) {
            p.dead = true;
            spawnParticles(level, p.x, p.y, 5, '#48f5ff', 30, 100, 2, 4, 'diamond');
          } else {
            const pull = normalize(bh.x - p.x, bh.y - p.y);
            p.vx += pull.x * 640 * dt;
            p.vy += pull.y * 640 * dt;
          }
        }
      }
      if (bh.timer <= 0) {
        detonateBlackHole(level, player, run, bh, false);
        level.blackHoles.splice(i, 1);
      }
    } else {
      // Enemy Void Black Hole (Boss 4): danger-red warning sparks, pulls airborne player & pops!
      if (Math.random() < bhDt * 12) {
        const a = Math.random() * Math.PI * 2;
        spawnParticles(
          level,
          bh.x + Math.cos(a) * bh.radius,
          bh.y + Math.sin(a) * bh.radius,
          1,
          ENEMY_DANGER_RED,
          25,
          85,
          2,
          4,
          'diamond'
        );
      }
      if (!player.eaten && !player.grounded) {
        const d = Math.hypot(player.x - bh.x, player.y - bh.y);
        if (d < bh.pullRadius && d > 18) {
          const pull = normalize(bh.x - player.x, bh.y - player.y);
          player.vx += pull.x * 230 * bhDt;
          player.vy += pull.y * 230 * bhDt;
        }
      }
      if (bh.timer <= 0) {
        bh.dead = true;
        detonateMortar(level, player, run, bh.x, bh.y, bh.damage, onAegisPop, onShieldBreak);
        level.blackHoles.splice(i, 1);
      }
    }
  }

  // ===== 10. UPDATE PROJECTILES =====
  for (let i = level.projectiles.length - 1; i >= 0; i--) {
    const p = level.projectiles[i];
    if (p.dead) {
      level.projectiles.splice(i, 1);
      continue;
    }

    const pDt = p.fromPlayer ? dt : dt * worldScale;
    p.life -= pDt;

    // Star Core Mod: orbit_wrap converts near-expiry player projectile into 2s planet orbit!
    if (
      p.fromPlayer &&
      p.orbitWrap &&
      !p.orbitingPlanetId &&
      p.life <= 0.14 &&
      p.kind !== 'firework' &&
      p.kind !== 'rocket' &&
      p.kind !== 'meteor'
    ) {
      const host = selectGravityPlanet(level, p.x, p.y, null);
      if (host && isPlanetSolid(host)) {
        p.orbitingPlanetId = host.id;
        p.orbitRemaining = 2.0;
        p.life = 2.0;
        p.hitIds.clear();
        spawnParticles(level, p.x, p.y, 5, '#48dbfb', 30, 95, 2, 4, 'diamond');
      }
    }

    if (p.life <= 0) {
      if (p.kind === 'mortar') {
        detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak);
      } else if (p.kind === 'firework') {
        detonateFirework(level, p);
      } else if (p.kind === 'rocket' || p.kind === 'meteor') {
        detonatePlayerBlast(level, player, run, p.x, p.y, p.blastRadius ?? 80, p.damage, p.color, p.kind === 'rocket');
      } else if (p.fromPlayer && p.splitStardust) {
        spawnSplitStardust(level, p.x, p.y, p.damage, p.color);
      }
      p.dead = true;
      level.projectiles.splice(i, 1);
      continue;
    }

    p.spin += pDt * 14;
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 7) p.trail.length = 7;

    // Orbit-wrap motion
    if (p.orbitingPlanetId) {
      const host = findPlanetById(level, p.orbitingPlanetId);
      if (host && isPlanetSolid(host)) {
        p.orbitRemaining = (p.orbitRemaining ?? 0) - pDt;
        const r = Math.max(planetOuterRadius(host) + 22, Math.hypot(p.x - host.x, p.y - host.y));
        const ang = Math.atan2(p.y - host.y, p.x - host.x) + pDt * 3.4;
        p.x = host.x + Math.cos(ang) * r;
        p.y = host.y + Math.sin(ang) * r;
        if (p.orbitRemaining <= 0) {
          p.dead = true;
          continue;
        }
      } else {
        p.orbitingPlanetId = null;
      }
    } else {
      // Planetary gravity bending (decoupled from heavy player gravity so gravity weapons curve gracefully!)
      if (p.gravityFactor > 0) {
        const gPlanet = selectGravityPlanet(level, p.x, p.y, null);
        if (gPlanet) {
          const s = samplePlanetSurface(gPlanet, p.x, p.y);
          if (s.distance < gPlanet.gravityRadius * 0.95) {
            const projGravity = gPlanet.kind === 'singularity' ? 1050 : 720;
            p.vx -= s.normal.x * projGravity * p.gravityFactor * pDt;
            p.vy -= s.normal.y * projGravity * p.gravityFactor * pDt;
          }
        }
      }

      // Strong centripetal hug for glaive / rivet / staff_orb close to the planet hosting lockTarget
      // (or blocking LOS to lockTarget) so Gravity weapons wrap 180° around planets and slice enemies behind them!
      const isGravitySkimmer = p.kind === 'glaive' || p.kind === 'rivet' || p.kind === 'staff_orb';
      if (p.fromPlayer && isGravitySkimmer && level.lockTarget) {
        let hugPlanet: Planet | undefined;
        let forceHug = false;
        const distToTarget = Math.hypot(level.lockTarget.x - p.x, level.lockTarget.y - p.y);
        const losBlock =
          distToTarget > 12
            ? raycastPlanets(
                level.planets,
                p.x,
                p.y,
                level.lockTarget.x - p.x,
                level.lockTarget.y - p.y,
                distToTarget - 8,
                null
              )
            : null;

        if (level.lockTarget.kind === 'enemy') {
          const hostEnemy = level.enemies.find((en) => en.id === level.lockTarget!.id && !en.dead);
          if (hostEnemy && hostEnemy.planetId >= 0) {
            const candidate = findPlanetById(level, hostEnemy.planetId);
            if (candidate && isPlanetSolid(candidate) && samplePlanetSurface(candidate, p.x, p.y).distance < 48) {
              hugPlanet = candidate;
              forceHug = samplePlanetSurface(candidate, level.lockTarget.x, level.lockTarget.y).distance < 32 || losBlock !== null;
            }
          }
        } else if (level.lockTarget.kind === 'boss_core' || level.lockTarget.kind === 'boss_body') {
          const candidate = findPlanetById(level, level.monster.planetId);
          if (candidate && isPlanetSolid(candidate) && samplePlanetSurface(candidate, p.x, p.y).distance < 48) {
            hugPlanet = candidate;
            forceHug = samplePlanetSurface(candidate, level.lockTarget.x, level.lockTarget.y).distance < 32 || losBlock !== null;
          }
        }

        // Also hug an intervening solid planet while it actively blocks LOS to lockTarget
        if ((!hugPlanet || !forceHug) && losBlock) {
          const blocker = findPlanetById(level, losBlock.planetId);
          if (blocker && isPlanetSolid(blocker) && samplePlanetSurface(blocker, p.x, p.y).distance < 48) {
            hugPlanet = blocker;
            forceHug = true;
          }
        }

        if (hugPlanet && forceHug) {
          const hs = samplePlanetSurface(hugPlanet, p.x, p.y);
          const spd = Math.hypot(p.vx, p.vy) || 560;
          const rEff = Math.max(36, planetOuterRadius(hugPlanet) + Math.max(8, hs.distance));
          const hugMult = p.kind === 'staff_orb' ? 1.2 : 1.45;
          const aCentripetal = ((spd * spd) / rEff) * hugMult;
          const aProj = Math.atan2(p.y - hugPlanet.y, p.x - hugPlanet.x);
          const aTgt = Math.atan2(level.lockTarget.y - hugPlanet.y, level.lockTarget.x - hugPlanet.x);
          const hugSign = angleDiff(aProj, aTgt) >= 0 ? 1 : -1;
          p.vx += (-hs.normal.x * aCentripetal + hs.tangentCW.x * hugSign * spd * 2.6) * pDt;
          p.vy += (-hs.normal.y * aCentripetal + hs.tangentCW.y * hugSign * spd * 2.6) * pDt;
          const newSpd = Math.hypot(p.vx, p.vy);
          if (newSpd > 1e-3) {
            p.vx = (p.vx / newSpd) * spd;
            p.vy = (p.vy / newSpd) * spd;
          }
        }
      }

      // Homing steering
      if (p.homing > 0) {
        let tx: number | null = null;
        let ty: number | null = null;
        if (p.fromPlayer) {
          if (level.lockTarget) {
            tx = level.lockTarget.x;
            ty = level.lockTarget.y;
          } else {
            // Fallback nearest live target within 580px so satellite bolts & gravity weapons always home!
            let bestD = 580;
            for (const e of level.enemies) {
              if (e.dead || e.aiState === 'phased' || p.hitIds.has(e.id)) continue;
              const d = Math.hypot(e.x - p.x, e.y - p.y);
              if (d < bestD) {
                bestD = d;
                tx = e.x;
                ty = e.y;
              }
            }
            if (level.monster.isBoss && !level.monster.vulnerable) {
              for (const c of level.monster.cores) {
                if (c.dead || p.hitIds.has(c.id)) continue;
                const d = Math.hypot(c.x - p.x, c.y - p.y);
                if (d < bestD) {
                  bestD = d;
                  tx = c.x;
                  ty = c.y;
                }
              }
              if (level.monster.bossHp > 0 && !p.hitIds.has(-1)) {
                const d = Math.hypot(level.monster.x - p.x, level.monster.y - p.y);
                if (d < bestD) {
                  bestD = d;
                  tx = level.monster.x;
                  ty = level.monster.y;
                }
              }
            }
          }
        } else if (!p.fromPlayer && (p.kind === 'missile' || p.kind === 'frost_shard') && !player.eaten) {
          tx = player.x;
          ty = player.y;
        }
        if (tx !== null && ty !== null) {
          const spd = Math.hypot(p.vx, p.vy) || 200;
          const distToT = Math.hypot(tx - p.x, ty - p.y);
          const desired = normalize(tx - p.x, ty - p.y);
          const cur = normalize(p.vx, p.vy);
          // Crisp post-horizon snap for gravity skimmers once clear LOS to a nearby target!
          let effHoming = p.homing;
          if (p.fromPlayer && isGravitySkimmer && distToT < 220 && distToT > 12) {
            const blocked = raycastPlanets(level.planets, p.x, p.y, tx - p.x, ty - p.y, distToT - 8, null);
            if (!blocked) {
              effHoming = p.homing * 2.4;
            }
          }
          const steered = normalize(
            cur.x + desired.x * effHoming * pDt,
            cur.y + desired.y * effHoming * pDt
          );
          p.vx = steered.x * spd;
          p.vy = steered.y * spd;
        }
      }

      p.x += p.vx * pDt;
      p.y += p.vy * pDt;

      // Collide with solid planets
      let hitPlanet = false;
      for (const pl of level.planets) {
        if (!isPlanetSolid(pl)) continue;
        const s = samplePlanetSurface(pl, p.x, p.y);
        const touchThreshold = isGravitySkimmer ? p.radius + 3 : p.radius * 0.7;
        if (s.distance < touchThreshold) {
          if (isGravitySkimmer) {
            // True backside orbital skimming: preserve full speed & glide around planet toward lockTarget!
            const origSpd = Math.hypot(p.vx, p.vy) || 560;
            p.x = s.closest.x + s.normal.x * (p.radius + 5);
            p.y = s.closest.y + s.normal.y * (p.radius + 5);
            let sign: number;
            if (level.lockTarget) {
              const aProj = Math.atan2(p.y - pl.y, p.x - pl.x);
              const aTgt = Math.atan2(level.lockTarget.y - pl.y, level.lockTarget.x - pl.x);
              sign = angleDiff(aProj, aTgt) >= 0 ? 1 : -1;
            } else {
              sign = dot(p.vx, p.vy, s.tangentCW.x, s.tangentCW.y) >= 0 ? 1 : -1;
            }
            p.vx = s.tangentCW.x * sign * origSpd;
            p.vy = s.tangentCW.y * sign * origSpd;
          } else if (p.kind === 'flame') {
            // Skim smoothly along planet surfaces!
            p.x = s.closest.x + s.normal.x * (p.radius + 2);
            p.y = s.closest.y + s.normal.y * (p.radius + 2);
            const vDotN = p.vx * s.normal.x + p.vy * s.normal.y;
            if (vDotN < 0) {
              p.vx -= s.normal.x * vDotN * 1.1;
              p.vy -= s.normal.y * vDotN * 1.1;
            }
          } else if (p.kind === 'katana_wave' || p.kind === 'meteor') {
            // Katana wave & Sky meteor pass over planets cleanly unless meteor hits target
            if (p.kind === 'meteor') {
              hitPlanet = true;
            }
          } else {
            hitPlanet = true;
            if (p.kind !== 'mortar' && p.kind !== 'firework' && p.kind !== 'rocket') {
              spawnParticles(level, p.x, p.y, 4, p.color, 30, 100, 2, 4);
            }
          }
          break;
        }
      }
      if (hitPlanet) {
        if (p.kind === 'mortar') {
          detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak);
        } else if (p.kind === 'firework') {
          detonateFirework(level, p);
        } else if (p.kind === 'rocket' || p.kind === 'meteor' || p.kind === 'firework_sub') {
          detonatePlayerBlast(
            level,
            player,
            run,
            p.x,
            p.y,
            p.blastRadius ?? 42,
            p.damage,
            p.color,
            p.kind === 'rocket'
          );
        } else if (p.fromPlayer && p.splitStardust) {
          spawnSplitStardust(level, p.x, p.y, p.damage, p.color);
        }
        p.dead = true;
        continue;
      }
    }

    if (p.fromPlayer) {
      const activeWeapon = getActiveWeapon(run);
      const twinAirCrit =
        p.kind === 'bolt' &&
        !player.grounded &&
        activeWeapon.weaponId === 'twin_pulse_rifle'
          ? getWeaponCritChance(activeWeapon, run)
          : 0;

      // Katana Wave cleaves enemy parryable projectiles along its flight!
      if (p.cleaveProjectiles) {
        const cleaved = destroyEnemyProjectilesInRadius(level, player, run, p.x, p.y, p.radius + 8, p.color, true);
        if (cleaved > 0) sfx.parry();
      }

      // Hit enemies
      for (const e of level.enemies) {
        if (e.dead || p.hitIds.has(e.id)) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) <= p.radius + e.radius) {
          p.hitIds.add(e.id);
          if (p.kind === 'firework') {
            detonateFirework(level, p);
            applyDamageToEnemy(level, player, run, e.id, p.damage, { ignoreShield: true });
            p.dead = true;
            break;
          }
          if (p.kind === 'rocket' || p.kind === 'meteor') {
            detonatePlayerBlast(
              level,
              player,
              run,
              p.x,
              p.y,
              p.blastRadius ?? 82,
              p.damage,
              p.color,
              p.kind === 'rocket'
            );
            p.dead = true;
            break;
          }

          const landed = applyDamageToEnemy(level, player, run, e.id, p.damage, {
            sourceX: p.x - p.vx * 0.02,
            sourceY: p.y - p.vy * 0.02,
            applyBurn: p.burn,
            allowSplitStardust: p.splitStardust,
            bonusCrit: twinAirCrit,
          });
          if (!landed) {
            // Blocked by frontal ice shield!
            p.dead = true;
            break;
          }
          if (p.pierce > 0) {
            p.pierce -= 1;
          } else {
            p.dead = true;
            break;
          }
        }
      }
      if (p.dead) continue;

      // Hit Boss cores & Boss body
      if (level.monster.isBoss && !level.monster.vulnerable) {
        for (const c of level.monster.cores) {
          if (c.dead || p.hitIds.has(c.id)) continue;
          if (Math.hypot(p.x - c.x, p.y - c.y) <= p.radius + c.radius) {
            p.hitIds.add(c.id);
            if (p.kind === 'firework') {
              detonateFirework(level, p);
              applyDamageToCore(level, player, run, c.id, p.damage);
              p.dead = true;
              break;
            }
            if (p.kind === 'rocket' || p.kind === 'meteor') {
              detonatePlayerBlast(
                level,
                player,
                run,
                p.x,
                p.y,
                p.blastRadius ?? 82,
                p.damage,
                p.color,
                p.kind === 'rocket'
              );
              p.dead = true;
              break;
            }
            applyDamageToCore(level, player, run, c.id, p.damage, {
              allowSplitStardust: p.splitStardust,
              bonusCrit: twinAirCrit,
            });
            if (p.pierce > 0) {
              p.pierce -= 1;
            } else {
              p.dead = true;
              break;
            }
          }
        }
        if (
          !p.dead &&
          level.monster.bossHp > 0 &&
          !p.hitIds.has(-1) &&
          Math.hypot(p.x - level.monster.x, p.y - level.monster.y) <= p.radius + level.monster.radius + 8
        ) {
          p.hitIds.add(-1);
          if (p.kind === 'firework') {
            detonateFirework(level, p);
            applyDamageToBossBody(level, player, run, p.damage);
            p.dead = true;
          } else if (p.kind === 'rocket' || p.kind === 'meteor') {
            detonatePlayerBlast(
              level,
              player,
              run,
              p.x,
              p.y,
              p.blastRadius ?? 82,
              p.damage,
              p.color,
              p.kind === 'rocket'
            );
            p.dead = true;
          } else {
            applyDamageToBossBody(level, player, run, p.damage, {
              allowSplitStardust: p.splitStardust,
              bonusCrit: twinAirCrit,
            });
            if (p.pierce > 0) {
              p.pierce -= 1;
            } else {
              p.dead = true;
            }
          }
        }
      }
      if (p.dead) continue;

      // Hit Explosive Plasma Barrels
      for (const b of level.barrels) {
        const hitKey = -100000 - b.id;
        if (b.dead || p.hitIds.has(hitKey)) continue;
        if (Math.hypot(p.x - b.x, p.y - b.y) <= p.radius + b.radius + 3) {
          p.hitIds.add(hitKey);
          if (p.kind === 'firework') {
            detonateFirework(level, p);
            damageBarrel(level, player, run, b.id, p.damage);
            p.dead = true;
            break;
          }
          if (p.kind === 'rocket' || p.kind === 'meteor') {
            detonatePlayerBlast(
              level,
              player,
              run,
              p.x,
              p.y,
              p.blastRadius ?? 82,
              p.damage,
              p.color,
              p.kind === 'rocket'
            );
            p.dead = true;
            break;
          }
          damageBarrel(level, player, run, b.id, p.damage);
          if (p.pierce > 0) {
            p.pierce -= 1;
          } else {
            p.dead = true;
            break;
          }
        }
      }
      if (p.dead) continue;

      // Shoot down enemy missiles & mortars (+ parry_mana mod!)
      for (const other of level.projectiles) {
        if (other.dead || other.fromPlayer || (other.kind !== 'missile' && other.kind !== 'mortar')) continue;
        if (Math.hypot(p.x - other.x, p.y - other.y) <= p.radius + other.radius + 4) {
          other.dead = true;
          sfx.hit(false);
          spawnParticles(level, other.x, other.y, 9, '#ffbe76', 50, 180, 3, 6, 'diamond');
          grantParryManaIfEquipped(level, player, run, 1);
          if (p.pierce > 0) {
            p.pierce -= 1;
          } else {
            p.dead = true;
            break;
          }
        }
      }
    } else if (!player.eaten) {
      // Enemy projectile hits player
      if (Math.hypot(p.x - player.x, p.y - player.y) <= p.radius + player.radius - 2) {
        p.dead = true;
        if (p.chill) {
          player.chillTimer = Math.max(player.chillTimer, 1.6);
        }
        if (p.kind === 'mortar') {
          detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak);
        } else {
          damagePlayer(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak);
        }
      }
    }
  }

  // ===== 11. UPDATE PICKUPS (Diamonds, MP Orbs, Seasonings, Hearts) =====
  for (const pk of level.pickups) {
    if (pk.collected) continue;
    pk.bobPhase += dt * 4.2;

    if (pk.freeFlying) {
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= Math.pow(0.25, dt);
      pk.vy *= Math.pow(0.25, dt);
    } else {
      const host = findPlanetById(level, pk.planetId);
      if (host) {
        const bob = Math.sin(pk.bobPhase) * 4;
        const pt = pointOnPlanetAtAngle(host, pk.angle, pk.altitude + bob);
        pk.x = pt.x;
        pk.y = pt.y;
      }
    }

    const d = Math.hypot(player.x - pk.x, player.y - pk.y);
    if (!player.eaten && d < run.mods.magnetRadius) {
      pk.freeFlying = true;
      const pull = normalize(player.x - pk.x, player.y - pk.y);
      const speed = 420 * (1 - d / (run.mods.magnetRadius * 1.25));
      pk.vx = pull.x * Math.max(195, speed);
      pk.vy = pull.y * Math.max(195, speed);
    }

    if (!player.eaten && d < player.radius + 14) {
      pk.collected = true;
      if (pk.kind === 'diamond') {
        run.diamonds += pk.value;
        level.diamondsCollected += pk.value;
        sfx.diamond();
        spawnParticles(level, pk.x, pk.y, 7, '#5cf2ff', 40, 140, 2, 5, 'diamond');
      } else if (pk.kind === 'mp_orb') {
        const gain = pk.value > 0 ? pk.value : 12;
        run.mp = Math.min(run.maxMp, run.mp + gain);
        sfx.mpOrb();
        spawnParticles(level, pk.x, pk.y, 8, '#54a0ff', 40, 140, 2, 5, 'diamond');
        addFloatingText(level, pk.x, pk.y - 16, `+${gain} MP`, '#54a0ff', 0.95);
      } else if (pk.kind === 'seasoning' && pk.seasoningKind) {
        const prevRecipeIds = evaluateFeedingAlchemy(
          level.seasonings,
          run.mods.flavorBonusMult
        ).recipes.map((r) => r.id);
        level.seasonings.push(pk.seasoningKind);
        const sDef = SEASONINGS[pk.seasoningKind];
        const stackCount = countSeasoning(level, pk.seasoningKind);
        sfx.flavor();
        spawnParticles(level, pk.x, pk.y, 12, sDef.color, 60, 180, 3, 6, 'diamond');

        let effectMsg = `${sDef.icon} ${sDef.name}!`;
        if (pk.seasoningKind === 'spicy') {
          effectMsg = stackCount >= 2 ? '🔥 炽辣粉 x2: 灼烧伤害翻倍!' : '🔥 炽辣粉: 攻击灼烧!';
        } else if (pk.seasoningKind === 'volt_pop') {
          effectMsg = stackCount >= 2 ? '⚡ 跳跳电 x2: 射速 +15%!' : '⚡ 跳跳电: 移速跳跃↑!';
        } else if (pk.seasoningKind === 'frost_mint') {
          effectMsg = stackCount >= 2 ? '❄️ 极寒薄荷 x2: 击杀回盾!' : '❄️ 极寒薄荷: 极速回盾!';
        } else if (pk.seasoningKind === 'star_gold') {
          effectMsg = '✨ 星尘金粉: 掉宝翻倍!';
        }
        addFloatingText(level, pk.x, pk.y - 18, effectMsg, sDef.color, 1.15);

        const afterAlchemy = evaluateFeedingAlchemy(level.seasonings, run.mods.flavorBonusMult);
        if (afterAlchemy.recipes.some((r) => !prevRecipeIds.includes(r.id))) {
          spawnParticles(level, pk.x, pk.y, 14, '#ffd166', 70, 200, 3, 7, 'diamond');
          addFloatingText(level, pk.x, pk.y - 42, '✨ 食谱已凑齐! 喂巨兽生效!', '#ffd166', 1.22);
        }
      } else if (pk.kind === 'heart') {
        run.hp = Math.min(run.maxHp, run.hp + 1);
        sfx.flavor();
        spawnParticles(level, pk.x, pk.y, 12, '#ff4d6d', 60, 180, 3, 6, 'diamond');
        addFloatingText(level, pk.x, pk.y - 16, '+1 ♥', '#ff4d6d', 1.2);
      }
    }
  }

  // ===== 12. UPDATE VISUAL EFFECTS =====
  for (let i = level.laserRays.length - 1; i >= 0; i--) {
    level.laserRays[i].timer -= dt;
    if (level.laserRays[i].timer <= 0) level.laserRays.splice(i, 1);
  }

  for (let i = level.meleeSwings.length - 1; i >= 0; i--) {
    const sw = level.meleeSwings[i];
    sw.timer -= dt;
    if (sw.followPlayer) {
      sw.x = player.x;
      sw.y = player.y;
    }
    if (sw.timer <= 0) level.meleeSwings.splice(i, 1);
  }

  for (let i = level.slashes.length - 1; i >= 0; i--) {
    const s = level.slashes[i];
    s.timer -= dt;
    const progress = 1 - Math.max(0, s.timer / s.duration);
    s.radius = s.maxRadius * (0.2 + 0.8 * Math.sin((progress * Math.PI) / 2));
    if (s.timer <= 0) level.slashes.splice(i, 1);
  }

  for (let i = level.lightnings.length - 1; i >= 0; i--) {
    level.lightnings[i].timer -= dt;
    if (level.lightnings[i].timer <= 0) level.lightnings.splice(i, 1);
  }

  for (let i = level.particles.length - 1; i >= 0; i--) {
    const pt = level.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.pow(0.18, dt);
    pt.vy *= Math.pow(0.18, dt);
    pt.rotation += pt.vRot * dt;
    if (pt.life <= 0) level.particles.splice(i, 1);
  }

  for (let i = level.floatingTexts.length - 1; i >= 0; i--) {
    const ft = level.floatingTexts[i];
    ft.life -= dt;
    ft.y += ft.vy * dt;
    if (ft.life <= 0) level.floatingTexts.splice(i, 1);
  }
}
