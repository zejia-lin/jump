import { sfx } from './audio';
import { getStageDifficulty } from './data/biomes';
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
  findClearSurfaceAngle,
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

function scaleBulletCount(
  baseCount: number,
  densityScale: number,
  minCount = 2,
  maxCount = 24
): number {
  return clamp(Math.round(baseCount * densityScale), minCount, maxCount);
}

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
  if (
    !player.eaten &&
    player.dashTimer <= 0 &&
    player.invulnTimer <= 0 &&
    Math.hypot(player.x - x, player.y - y) <= blastRadius
  ) {
    damagePlayer(level, player, run, x, y, damage, onAegisPop, onShieldBreak);
  }
}

function detonateFirework(level: LevelState, proj: Projectile, run: RunState): void {
  const subCount = proj.subCount ?? 6;
  const subDmg = Math.max(8, Math.round(proj.damage * 0.45 * (run.mods.gravityCurve ? 1.12 : 1)));
  const subGrav = run.mods.gravityCurve ? Math.max(0.85 * 1.65, 1.35) : 0.85;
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
      gravityFactor: subGrav,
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

export function handleMeteorSlam(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  peakAltitude: number
): void {
  if (!run.mods.meteorSlam || peakAltitude < 85) return;

  const radius = clamp(95 + (peakAltitude - 85) * 0.65, 110, 215);
  const baseDmg = Math.round(22 + Math.min(peakAltitude, 260) * 0.14);

  level.slashes.push({
    x: player.x,
    y: player.y,
    radius: 16,
    maxRadius: radius,
    timer: 0.34,
    duration: 0.34,
    color: '#ff9f43',
    kind: 'nova',
  });
  level.slashes.push({
    x: player.x,
    y: player.y,
    radius: 12,
    maxRadius: radius * 0.78,
    timer: 0.26,
    duration: 0.26,
    color: '#5cf2ff',
    kind: 'jump_pulse',
  });

  sfx.hit(true);
  addScreenShake(level, clamp(6 + (peakAltitude - 85) * 0.035, 6.5, 11), 0.24);
  spawnParticles(level, player.x, player.y, 18, '#ff9f43', 65, 240, 3, 7, 'diamond');
  spawnParticles(level, player.x, player.y, 12, '#5cf2ff', 50, 195, 2, 6, 'diamond');
  addFloatingText(level, player.x, player.y - 36, '陨星震落!', '#ff9f43', 1.25);

  // Destroy all parryable enemy projectiles inside radius (and reflect if parryReflect is active!)
  const cleared = destroyEnemyProjectilesInRadius(
    level,
    player,
    run,
    player.x,
    player.y,
    radius,
    '#ff9f43',
    true,
    true
  );
  if (cleared > 0) {
    sfx.parry();
  }

  // Damage & knock back enemies inside radius
  for (const e of level.enemies) {
    if (e.dead || e.aiState === 'phased') continue;
    if (Math.hypot(e.x - player.x, e.y - player.y) <= radius + e.radius) {
      applyDamageToEnemy(level, player, run, e.id, baseDmg, {
        ignoreShield: true,
        breakFrontShield: true,
        stunDur: 0.45,
        sourceX: player.x,
        sourceY: player.y,
        knockback: 220,
      });
    }
  }

  // Damage boss cores & active boss body
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      if (Math.hypot(c.x - player.x, c.y - player.y) <= radius + c.radius) {
        applyDamageToCore(level, player, run, c.id, baseDmg, { ignoreShield: true });
      }
    }
    if (
      level.monster.bossHp > 0 &&
      Math.hypot(level.monster.x - player.x, level.monster.y - player.y) <=
        radius + level.monster.radius + 10
    ) {
      applyDamageToBossBody(level, player, run, baseDmg, { ignoreShield: true });
    }
  }

  // Detonate barrels inside radius
  for (const b of level.barrels) {
    if (b.dead) continue;
    if (Math.hypot(b.x - player.x, b.y - player.y) <= radius + b.radius) {
      damageBarrel(level, player, run, b.id, Math.round(baseDmg * run.mods.damageMult));
    }
  }
}

export function selectActiveWeapon(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  targetIdx: number
): boolean {
  if (targetIdx < 0 || targetIdx >= run.weapons.length || run.activeWeaponIdx === targetIdx) {
    return false;
  }
  run.activeWeaponIdx = targetIdx;
  player.railChargeTimer = 0;
  player.cycloneActive = false;
  sfx.weaponSwap();

  const inst = getActiveWeapon(run);
  const def = getWeaponDef(inst.weaponId);
  addFloatingText(level, player.x, player.y - 26, def.name, RARITY_META[inst.rarity].color, 1.0);

  if (run.mods.quickSwap && run.weapons.length >= 2) {
    player.quickSwapTimer = 2.2;
    spawnParticles(level, player.x, player.y, 10, '#ff6b81', 45, 160, 2, 5, 'diamond');
    addFloatingText(level, player.x, player.y - 42, '快切蓄能!', '#ff6b81', 1.05);
  }
  return true;
}

export function swapActiveWeapon(level: LevelState, player: PlayerState, run: RunState): void {
  if (run.weapons.length <= 1) return;
  const nextIdx = (run.activeWeaponIdx + 1) % run.weapons.length;
  selectActiveWeapon(level, player, run, nextIdx);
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

    // Leave old weapon (with intact mods!) on the planet at the existing spot when clear,
    // or nudge to the nearest obstacle-free angle if near a portal/POI/spring/hazard/drop.
    const host = findPlanetById(level, drop.planetId);
    const altitude = drop.altitude;
    const clearAngle = host
      ? findClearSurfaceAngle(level, host, drop.angle, altitude, 56)
      : drop.angle;
    const pt = host
      ? pointOnPlanetAtAngle(host, clearAngle, altitude)
      : { x: drop.x, y: drop.y, nx: drop.nx, ny: drop.ny };

    level.droppedWeapons.push({
      id: nextCombatId(),
      weapon: oldWeapon,
      planetId: drop.planetId,
      angle: clearAngle,
      altitude,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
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

export function confirmFeedMonster(level: LevelState, player: PlayerState): boolean {
  const m = level.monster;
  if (!level.nearbyMonsterFeed || m.fed || !m.vulnerable || player.eaten) {
    return false;
  }

  m.fed = true;
  m.chompAnim = 1;
  player.eaten = true;
  level.nearbyMonsterFeed = false;
  level.stageCompleteTimer = 1.05;
  for (const b of level.beams) b.dead = true;
  for (const p of level.projectiles) {
    if (!p.fromPlayer) p.dead = true;
  }

  sfx.chomp();
  addScreenShake(level, 10, 0.28);
  spawnParticles(level, m.x, m.y, 28, '#ffd166', 70, 260, 4, 8, 'diamond');
  const bonusMsg = m.isBoss ? '处决成功! 巨兽饱餐!' : '啊呜! 喂食成功!';
  addFloatingText(level, m.x, m.y - 46, bonusMsg, '#ffd166', 1.35);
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

      if (run.mods.focusedLock) {
        const isPriorityThreat =
          e.chargeProgress > 0.05 ||
          e.tier === 'elite' ||
          e.kind === 'laser_tower' ||
          e.kind === 'elite_frost_tower' ||
          e.kind === 'elite_missile_carrier' ||
          e.kind === 'frost_cannon' ||
          e.kind === 'turret';
        if (isPriorityThreat) {
          priorityMult *= 0.68;
        }
      }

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
  const stageDiff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const speedMult = level.isTutorial
    ? Math.min(stageDiff.enemyProjSpeedMult, 0.68)
    : stageDiff.enemyProjSpeedMult;
  const scaledVx = base.vx * speedMult;
  const scaledVy = base.vy * speedMult;
  const rawSpd = Math.hypot(scaledVx, scaledVy);
  level.projectiles.push({
    ...base,
    vx: scaledVx,
    vy: scaledVy,
    baseAngle: base.baseAngle ?? Math.atan2(scaledVy, scaledVx),
    baseSpeed: base.baseSpeed !== undefined ? base.baseSpeed * speedMult : rawSpd,
    patternTime: base.patternTime ?? 0,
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
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const miniHp = Math.max(1, Math.round(35 * diff.enemyHpMult));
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
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const beeHp = Math.max(1, Math.round(46 * diff.enemyHpMult));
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
    fireInterval: clamp(2.8 / diff.enemyFireRateMult, 1.6, 4.5),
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
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const densityScale = level.isTutorial
    ? Math.min(diff.bulletDensityScale, 0.52)
    : diff.bulletDensityScale;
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
          e.fireTimer = e.fireInterval * 0.88;
          e.chargeProgress = 0;
          const baseAim = Math.atan2(player.y - e.y, player.x - e.x);
          e.aimAngle = baseAim;
          // Staggered accelerating lance shots scaled by bulletDensityScale!
          const shotCount = scaleBulletCount(3, densityScale, 2, 5);
          for (let i = 0; i < shotCount; i++) {
            const offset = shotCount === 1 ? 0 : (i - (shotCount - 1) / 2) * 0.14;
            const a = baseAim + offset;
            spawnEnemyProjectile(level, {
              kind: 'sniper_shot',
              x: e.x + Math.cos(a) * 14,
              y: e.y + Math.sin(a) * 14,
              vx: Math.cos(a) * 245,
              vy: Math.sin(a) * 245,
              radius: 5.5,
              damage: diff.mediumDmg,
              life: 2.5,
              maxLife: 2.5,
              gravityFactor: 0,
              homing: 0,
              color: ENEMY_DANGER_RED,
              parryable: true,
              pattern: 'accel',
              patternFreq: 1.05,
              patternPhase: i * 0.18,
              baseAngle: a,
              baseSpeed: 245,
            });
          }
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
        e.fireTimer = e.fireInterval * 0.88;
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
          color: pushSign > 0 ? ENEMY_HAZARD_ORANGE : '#c77dff',
          kind: 'nova',
        });
        if (!player.grounded && player.dashTimer <= 0 && distPlayer < 240) {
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
        // Rotating spiral pinwheel around the jelly scaled by bulletDensityScale!
        const baseA = Math.atan2(player.y - e.y, player.x - e.x);
        const petals = scaleBulletCount(4, densityScale, 3, 6);
        for (let k = 0; k < petals; k++) {
          const a = baseA + (k / petals) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: e.x + Math.cos(a) * 16,
            y: e.y + Math.sin(a) * 16,
            vx: Math.cos(a) * 145,
            vy: Math.sin(a) * 145,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 3.1,
            maxLife: 3.1,
            gravityFactor: 0,
            homing: 0,
            color: '#c77dff',
            parryable: true,
            pattern: 'spiral',
            patternFreq: pushSign * 0.82,
            patternAmp: 0.9,
            patternPhase: 0,
            baseAngle: a,
            baseSpeed: 145,
          });
        }
        sfx.enemySpread();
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
          // Homing missiles + flank spread orbs scaled by bulletDensityScale!
          const missileCount = scaleBulletCount(4, densityScale, 3, 6);
          for (let i = 0; i < missileCount; i++) {
            const offset = (i - (missileCount - 1) / 2) * (1.1 / Math.max(1, missileCount - 1));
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
    if (distPlayer < 520 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= telegraphWindow) {
        e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval * 0.88;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const baseAim = Math.atan2(player.y - sy, player.x - sx);
        e.aimAngle = baseAim;
        const useDnaWave = e.dir >= 0;
        e.dir = useDnaWave ? -1 : 1;
        if (useDnaWave) {
          // Anti-phase DNA sine wave (2 strands early, 3 strands in late sectors)!
          const strandCount = densityScale >= 1.18 ? 3 : 2;
          const waveAmp = densityScale < 0.6 ? 105 : 135;
          for (let idx = 0; idx < strandCount; idx++) {
            const ph = (idx / strandCount) * Math.PI * 2;
            spawnEnemyProjectile(level, {
              kind: 'spread_orb',
              x: sx,
              y: sy,
              vx: Math.cos(baseAim) * 182,
              vy: Math.sin(baseAim) * 182,
              radius: 6.5,
              damage: diff.lightDmg,
              life: 3.0,
              maxLife: 3.0,
              gravityFactor: 0,
              homing: 0,
              color: idx === 0 ? ENEMY_HAZARD_ORANGE : ENEMY_DANGER_RED,
              parryable: true,
              pattern: 'sine',
              patternFreq: 6.5,
              patternAmp: waveAmp,
              patternPhase: ph,
              baseAngle: baseAim,
              baseSpeed: 182,
            });
          }
        } else {
          // Curved arc volley scaled cleanly by bulletDensityScale (2 orbs on 1-1/1-2 -> 3..4 later)!
          const arcCount = scaleBulletCount(3, densityScale, 2, 5);
          for (let i = 0; i < arcCount; i++) {
            const offset =
              arcCount === 1
                ? 0
                : (i - (arcCount - 1) / 2) * (arcCount === 2 ? 0.34 : 0.32);
            const a = baseAim + offset;
            spawnEnemyProjectile(level, {
              kind: 'spread_orb',
              x: sx,
              y: sy,
              vx: Math.cos(a) * 180,
              vy: Math.sin(a) * 180,
              radius: 6.5,
              damage: diff.lightDmg,
              life: 2.9,
              maxLife: 2.9,
              gravityFactor: 0,
              homing: 0,
              color: ENEMY_HAZARD_ORANGE,
              parryable: true,
              pattern: Math.abs(offset) < 0.01 ? undefined : 'curve',
              patternAmp: Math.abs(offset) < 0.01 ? 0 : offset > 0 ? -1.05 : 1.05,
              patternFreq: 1.35,
              patternPhase: 0,
              baseAngle: a,
              baseSpeed: 180,
            });
          }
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
    if (distPlayer < 540 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= telegraphWindow) {
        e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval * 0.88;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const baseAim = Math.atan2(player.y - sy, player.x - sx);
        e.aimAngle = baseAim;
        // Breathing cosine fan scaled by bulletDensityScale!
        const shardCount = scaleBulletCount(5, densityScale, 3, 7);
        for (let k = 0; k < shardCount; k++) {
          const offset =
            shardCount === 1
              ? 0
              : (k - (shardCount - 1) / 2) * (1.08 / Math.max(1, shardCount - 1));
          const a = baseAim + offset;
          spawnEnemyProjectile(level, {
            kind: 'frost_shard',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 185,
            vy: Math.sin(a) * 185,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 2.9,
            maxLife: 2.9,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
            chill: true,
            pattern: 'pulse',
            patternFreq: 4.8,
            patternPhase: k * 0.45,
            baseAngle: a,
            baseSpeed: 185,
          });
        }
        sfx.enemySpread();
      }
    } else {
      e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
    }
  } else if (e.kind === 'turret') {
    const telegraphWindow = 0.7;
    if (distPlayer < 560 && !player.eaten) {
      e.fireTimer -= eDt;
      if (e.fireTimer <= telegraphWindow) {
        e.chargeProgress = clamp(1 - e.fireTimer / telegraphWindow, 0, 1);
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
      if (e.fireTimer <= 0) {
        e.fireTimer = e.fireInterval * 0.88;
        e.chargeProgress = 0;
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const baseAim = Math.atan2(player.y - sy, player.x - sx);
        e.aimAngle = baseAim;
        const useScythes = e.dir >= 0;
        e.dir = useScythes ? -1 : 1;
        if (useScythes) {
          // Left + right curving pincer scythe pair + center bolt!
          for (const side of [-1, 1]) {
            const a = baseAim + side * 0.46;
            spawnEnemyProjectile(level, {
              kind: 'gear_shot',
              x: sx,
              y: sy,
              vx: Math.cos(a) * 195,
              vy: Math.sin(a) * 195,
              radius: 7,
              damage: diff.mediumDmg,
              life: 3.1,
              maxLife: 3.1,
              gravityFactor: 0,
              homing: 0,
              color: ENEMY_HAZARD_ORANGE,
              parryable: true,
              pattern: 'curve',
              patternAmp: -side * 1.28,
              patternFreq: 1.3,
              patternPhase: 0,
              baseAngle: a,
              baseSpeed: 195,
            });
          }
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: sx,
            y: sy,
            vx: Math.cos(baseAim) * 170,
            vy: Math.sin(baseAim) * 170,
            radius: 6,
            damage: diff.lightDmg,
            life: 2.8,
            maxLife: 2.8,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
          });
        } else {
          // Staggered sine stream scaled by bulletDensityScale!
          const streamCount = scaleBulletCount(3, densityScale, 2, 5);
          for (let k = 0; k < streamCount; k++) {
            const spd = 165 + k * 24;
            spawnEnemyProjectile(level, {
              kind: 'spread_orb',
              x: sx,
              y: sy,
              vx: Math.cos(baseAim) * spd,
              vy: Math.sin(baseAim) * spd,
              radius: 6.5,
              damage: diff.lightDmg,
              life: 3.0,
              maxLife: 3.0,
              gravityFactor: 0,
              homing: 0,
              color: ENEMY_DANGER_RED,
              parryable: true,
              pattern: 'sine',
              patternFreq: 6.0,
              patternAmp: 112,
              patternPhase: (k * Math.PI * 2) / streamCount,
              baseAngle: baseAim,
              baseSpeed: spd,
            });
          }
        }
        sfx.enemySpread();
        spawnParticles(level, sx, sy, 6, ENEMY_HAZARD_ORANGE, 35, 100, 2, 4);
      }
    } else {
      e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
      e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
    }
  } else if (e.kind === 'laser_tower') {
    const activeBeam = level.beams.find((b) => !b.dead && b.sourceId === e.id);
    if (activeBeam) {
      e.fireTimer = e.fireInterval * 0.88;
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
          e.fireTimer = e.fireInterval * 0.88;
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
        e.fireTimer = e.fireInterval * 0.88;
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
    const emitRoseBurst = (bx: number, by: number): void => {
      const phaseOffset = level.timeElapsed * 0.9;
      const petals = scaleBulletCount(5, densityScale, 3, 7);
      for (let k = 0; k < petals; k++) {
        const a = phaseOffset + (k / petals) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: bx + Math.cos(a) * 10,
          y: by + Math.sin(a) * 10,
          vx: Math.cos(a) * 155,
          vy: Math.sin(a) * 155,
          radius: 6,
          damage: diff.lightDmg,
          life: 2.75,
          maxLife: 2.75,
          gravityFactor: 0,
          homing: 0,
          color: k % 2 === 0 ? ENEMY_HAZARD_ORANGE : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'flower',
          patternFreq: petals,
          patternAmp: 0.42,
          patternPhase: phaseOffset,
          baseAngle: a,
          baseSpeed: 155,
        });
      }
      sfx.enemySpread();
    };

    if (e.fireInterval > 20) {
      e.fireInterval = clamp(3.2 / diff.enemyFireRateMult, 1.6, 5.0);
      e.fireTimer = 1.4 + (e.id % 5) * 0.3;
    }

    if (e.aiState === 'dash') {
      e.x += e.vx * eDt;
      e.y += e.vy * eDt;
      e.aiTimer -= eDt;
      if (e.aiTimer <= 0 || (!player.eaten && Math.hypot(player.x - e.x, player.y - e.y) < 36)) {
        e.dead = true;
        emitRoseBurst(e.x, e.y);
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
      if (!player.eaten && distPlayer < 175) {
        e.aiState = 'charge';
        e.aiTimer = 0.7;
      } else if (!player.eaten && distPlayer < 480) {
        e.fireTimer -= eDt;
        if (e.fireTimer <= 0.55) {
          e.chargeProgress = clamp(1 - e.fireTimer / 0.55, 0, 1);
        } else {
          e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
        }
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval * 0.88;
          e.chargeProgress = 0;
          emitRoseBurst(e.x + e.nx * 10, e.y + e.ny * 10);
        }
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
    }
  } else if (e.kind === 'phase_worm') {
    e.angle += e.dir * e.speed * eDt;
    e.fireTimer -= eDt;
    if (e.aiState === 'phased') {
      e.aiTimer -= eDt;
      if (e.aiTimer <= 0) {
        e.aiState = 'idle';
        // Twin homing-curve orbs upon unphasing!
        const sx = e.x + e.nx * 10;
        const sy = e.y + e.ny * 10;
        const baseAim = Math.atan2(player.y - sy, player.x - sx);
        for (const side of [-1, 1]) {
          const a = baseAim + side * 0.48;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 185,
            vy: Math.sin(a) * 185,
            radius: 7,
            damage: diff.lightDmg,
            life: 3.1,
            maxLife: 3.1,
            gravityFactor: 0,
            homing: 0.88,
            color: '#c77dff',
            parryable: true,
            pattern: 'curve',
            patternAmp: -side * 1.15,
            patternFreq: 1.4,
            patternPhase: 0,
            baseAngle: a,
            baseSpeed: 185,
          });
        }
        sfx.enemySpread();
      }
    } else if (e.fireTimer <= 0 && distPlayer < 520 && !player.eaten) {
      e.fireTimer = e.fireInterval * 0.88;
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
        e.fireTimer = e.fireInterval * 0.88;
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
        const orbCount = scaleBulletCount(6, densityScale, 4, 8);
        for (let i = 0; i < orbCount; i++) {
          const spread = (i - (orbCount - 1) / 2) * (2.1 / Math.max(1, orbCount - 1));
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
                player.dashTimer <= 0 &&
                player.invulnTimer <= 0 &&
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
                player.dashTimer <= 0 &&
                player.invulnTimer <= 0 &&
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
                  player.dashTimer <= 0 &&
                  player.invulnTimer <= 0 &&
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

  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const densityScale = diff.bulletDensityScale;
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
    color: string,
    sourceId = -1,
    originX?: number,
    originY?: number
  ): void => {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const bx = originX ?? monsterPlanet.x + cosA * bossRim;
    const by = originY ?? monsterPlanet.y + sinA * bossRim;
    const initHit = raycastPlanets(level.planets, bx, by, cosA, sinA, length, null);
    level.beams.push({
      id: nextCombatId(),
      sourceId,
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
    // Boss 1: Glutton Prime (重力吞噬领主)
    if (pattern === 0) {
      // Pattern 0: Gravity Inhale Vortex (P2: alternates Inhale Pull & Repel Belch + twin-spiral homing orbs!)
      m.bossSubAngle = isP2 ? 2.45 : 2.1; // stores active vortex timer
      m.bossTideSign = isP2 ? (m.bossTideSign >= 0 ? -1 : 1) : 1;
      const isInhale = m.bossTideSign >= 0;
      const vortexColor = isInhale ? '#c77dff' : '#ff9f43';
      level.slashes.push({
        x: monsterPlanet.x,
        y: monsterPlanet.y,
        radius: 26,
        maxRadius: 340,
        timer: 0.45,
        duration: 0.45,
        color: vortexColor,
        kind: 'nova',
      });
      addFloatingText(level, m.x, m.y - 46, isInhale ? '引力吞噬!' : '重力反吐!', vortexColor, 1.25);

      const orbCount = scaleBulletCount(isP2 ? 8 : 6, densityScale, 4, 12);
      for (let i = 0; i < orbCount; i++) {
        const oa = m.bossPhaseAngle + (i / orbCount) * Math.PI * 2;
        const spinSign = isP2 ? (i % 2 === 0 ? 1 : -1) : 1;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * (isP2 ? 150 : 138),
          vy: Math.sin(oa) * (isP2 ? 150 : 138),
          radius: 8,
          damage: diff.heavyDmg,
          life: 3.6,
          maxLife: 3.6,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#c77dff' : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'spiral',
          patternFreq: spinSign * (isP2 ? 0.72 : 0.56),
          patternAmp: 0.85,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: isP2 ? 150 : 138,
        });
      }
      if (isP2) {
        // Extra twin curved homing orbs in P2!
        for (const side of [-1, 1]) {
          const oa = aimToPlayer + side * 0.55;
          spawnEnemyProjectile(level, {
            kind: 'boss_orb',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 165,
            vy: Math.sin(oa) * 165,
            radius: 7.5,
            damage: diff.mediumDmg,
            life: 3.4,
            maxLife: 3.4,
            gravityFactor: 0,
            homing: 1.05,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
            pattern: 'curve',
            patternAmp: -side * 1.15,
            patternFreq: 1.3,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 165,
          });
        }
        if (level.enemies.filter((e) => !e.dead).length < 3) {
          const outer = level.planets.find((p) => p.id !== m.planetId && isPlanetSolid(p));
          if (outer) {
            spawnMiniSlimeForBoss(level, outer.id, Math.random() * Math.PI * 2);
          }
        }
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 2.05 : 2.55;
    } else if (pattern === 1) {
      // Pattern 1: Double-Helix DNA Sine Barrage (scaled cleanly by bulletDensityScale!)
      const pairCount = scaleBulletCount(isP2 ? 4 : 3, densityScale, 2, 6);
      for (let i = 0; i < pairCount; i++) {
        const offset = (i - (pairCount - 1) / 2) * 0.42;
        const oa = aimToPlayer + offset;
        for (const [idx, ph] of [0, Math.PI].entries()) {
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 182,
            vy: Math.sin(oa) * 182,
            radius: 7,
            damage: diff.heavyDmg,
            life: 3.3,
            maxLife: 3.3,
            gravityFactor: 0,
            homing: 0,
            color: idx === 0 ? ENEMY_DANGER_RED : ENEMY_HAZARD_ORANGE,
            parryable: true,
            pattern: 'sine',
            patternFreq: 6.2,
            patternAmp: 128,
            patternPhase: ph,
            baseAngle: oa,
            baseSpeed: 182,
          });
        }
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.85 : 2.35;
    } else {
      // Pattern 2: Acid Mortar Volleys (P2: Acid Rain!)
      const count = scaleBulletCount(isP2 ? 6 : 4, densityScale, 3, 8);
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * (isP2 ? 0.36 : 0.44);
        const oa = aimToPlayer + offset;
        const spd = 240 + (i % 2) * 42;
        spawnEnemyProjectile(level, {
          kind: 'mortar',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * spd,
          vy: Math.sin(oa) * spd,
          radius: 8.5,
          damage: diff.heavyDmg,
          life: 2.9,
          maxLife: 2.9,
          gravityFactor: 0.66,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 1.95 : 2.45;
    }
  } else if (bossId === 'frost_whale') {
    // Boss 2: Frost Whale (极寒扫射巨兽)
    if (pattern === 0) {
      // Pattern 0: Twin Opposite Sweeping Frost Lasers (P2: 4-way Cross Laser Sweep!)
      const beamCount = isP2 ? 4 : 2;
      m.bossTideSign = m.bossTideSign >= 0 ? -1 : 1;
      const sweepSpeed = (isP2 ? 0.56 : 0.46) * m.bossTideSign;
      const baseA = aimToPlayer + 0.52;
      for (let i = 0; i < beamCount; i++) {
        spawnBossBeam(
          baseA + (i / beamCount) * Math.PI * 2,
          sweepSpeed,
          640,
          16,
          1.0,
          ENEMY_DANGER_RED
        );
      }
      m.bossFireTimer = isP2 ? 2.55 : 2.9;
    } else if (pattern === 1) {
      // Pattern 1: Cosine Petal Ice Ring (P2: Dense Counter-Rotating Spiral Ice Petals!)
      if (!isP2) {
        const count = scaleBulletCount(10, densityScale, 7, 14);
        for (let i = 0; i < count; i++) {
          const oa = m.bossPhaseAngle + (i / count) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'frost_shard',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 176,
            vy: Math.sin(oa) * 176,
            radius: 7,
            damage: diff.lightDmg,
            life: 3.4,
            maxLife: 3.4,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
            chill: true,
            pattern: 'pulse',
            patternFreq: 4.5,
            patternPhase: (i % 2) * Math.PI * 0.5,
            baseAngle: oa,
            baseSpeed: 176,
          });
        }
      } else {
        const count = scaleBulletCount(12, densityScale, 8, 16);
        for (let i = 0; i < count; i++) {
          const oa = m.bossPhaseAngle + (i / count) * Math.PI * 2;
          const spinSign = i % 2 === 0 ? 1 : -1;
          spawnEnemyProjectile(level, {
            kind: 'frost_shard',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 168,
            vy: Math.sin(oa) * 168,
            radius: 7,
            damage: diff.lightDmg,
            life: 3.5,
            maxLife: 3.5,
            gravityFactor: 0,
            homing: 0,
            color: i % 2 === 0 ? ENEMY_DANGER_RED : '#c77dff',
            parryable: true,
            chill: true,
            pattern: 'spiral',
            patternFreq: spinSign * 0.68,
            patternAmp: 0.85,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 168,
          });
        }
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.85 : 2.3;
    } else {
      // Pattern 2: Permafrost Wave (freezes 2-3 outer planets + curved ice crescents!)
      const outerSolid = level.planets.filter((p) => p.id !== monsterPlanet.id && isPlanetSolid(p));
      const freezeCount = Math.min(outerSolid.length, isP2 ? 3 : 2);
      const startIdx = Math.floor(Math.abs(m.bossPhaseAngle) * 3) % Math.max(1, outerSolid.length);
      for (let i = 0; i < freezeCount; i++) {
        const targetPl = outerSolid[(startIdx + i) % outerSolid.length];
        targetPl.frozenOverlayTimer = Math.max(targetPl.frozenOverlayTimer, isP2 ? 5.5 : 4.2);
        spawnParticles(level, targetPl.x, targetPl.y, 12, '#74f2ff', 50, 175, 3, 6, 'diamond');
      }
      const crescentCount = scaleBulletCount(isP2 ? 8 : 6, densityScale, 4, 11);
      for (let i = 0; i < crescentCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const spread = (i - (crescentCount - 1) / 2) * 0.28;
        const oa = aimToPlayer + spread;
        spawnEnemyProjectile(level, {
          kind: 'frost_shard',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 190,
          vy: Math.sin(oa) * 190,
          radius: 7,
          damage: diff.mediumDmg,
          life: 3.3,
          maxLife: 3.3,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_DANGER_RED,
          parryable: true,
          chill: true,
          pattern: 'curve',
          patternAmp: side * 1.18,
          patternFreq: 1.35,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: 190,
        });
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 1.9 : 2.4;
    }
  } else if (bossId === 'forge_tyrant') {
    // Boss 3: Forge Tyrant (熔核炮台领主)
    if (pattern === 0) {
      // Pattern 0: P1 Solar Pinwheel (3-arm spiral fire wheel, 9 orbs) / P2 4-arm Rotating Fire Laser Pinwheel!
      if (!isP2) {
        const tierCount = scaleBulletCount(3, densityScale, 2, 4);
        for (let arm = 0; arm < 3; arm++) {
          const armAngle = m.bossPhaseAngle + (arm / 3) * Math.PI * 2;
          for (let tier = 0; tier < tierCount; tier++) {
            const oa = armAngle + tier * 0.14;
            const spd = 138 + tier * 30;
            spawnEnemyProjectile(level, {
              kind: 'gear_shot',
              x: monsterPlanet.x + Math.cos(oa) * spawnR,
              y: monsterPlanet.y + Math.sin(oa) * spawnR,
              vx: Math.cos(oa) * spd,
              vy: Math.sin(oa) * spd,
              radius: 8,
              damage: diff.mediumDmg,
              life: 3.6,
              maxLife: 3.6,
              gravityFactor: 0,
              homing: 0,
              color: tier % 2 === 0 ? ENEMY_HAZARD_ORANGE : ENEMY_DANGER_RED,
              parryable: true,
              pattern: 'spiral',
              patternFreq: 0.72,
              patternAmp: 0.9,
              patternPhase: 0,
              baseAngle: oa,
              baseSpeed: spd,
            });
          }
        }
        sfx.enemySpread();
        m.bossFireTimer = 2.25;
      } else {
        for (let i = 0; i < 4; i++) {
          const ba = m.bossPhaseAngle + (i / 4) * Math.PI * 2;
          spawnBossBeam(ba, 0.54, 650, 17, 1.0, ENEMY_DANGER_RED);
          const oa = ba + Math.PI / 4;
          spawnEnemyProjectile(level, {
            kind: 'gear_shot',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 168,
            vy: Math.sin(oa) * 168,
            radius: 8,
            damage: diff.mediumDmg,
            life: 3.5,
            maxLife: 3.5,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
            pattern: 'spiral',
            patternFreq: 0.72,
            patternAmp: 0.9,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 168,
          });
        }
        m.bossFireTimer = 2.55;
      }
    } else if (pattern === 1) {
      // Pattern 1: Planetary Eruption (molten warning on 2 outer planets + accel ember lances!)
      const candidates = level.planets.filter(
        (p) => p.id !== monsterPlanet.id && p.orbitParentId === null && isPlanetSolid(p)
      );
      const eruptCount = Math.min(candidates.length, isP2 ? 3 : 2);
      const startIdx = Math.floor(Math.abs(m.bossPhaseAngle) * 2) % Math.max(1, candidates.length);
      for (let i = 0; i < eruptCount; i++) {
        const pl = candidates[(startIdx + i) % candidates.length];
        pl.moltenState = 'warning';
        pl.moltenTimer = 0;
        spawnParticles(level, pl.x, pl.y, 14, '#ff6348', 55, 195, 3, 7, 'diamond');
      }
      addFloatingText(level, m.x, m.y - 44, '地核喷发!', '#ff6348', 1.2);

      const lanceCount = scaleBulletCount(isP2 ? 8 : 6, densityScale, 5, 11);
      for (let i = 0; i < lanceCount; i++) {
        const spread = (i - (lanceCount - 1) / 2) * 0.28;
        const oa = aimToPlayer + spread;
        spawnEnemyProjectile(level, {
          kind: 'gear_shot',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 215,
          vy: Math.sin(oa) * 215,
          radius: 7.5,
          damage: diff.mediumDmg,
          life: 3.0,
          maxLife: 3.0,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
          pattern: 'accel',
          patternFreq: 1.0,
          patternPhase: (i % 3) * 0.16,
          baseAngle: oa,
          baseSpeed: 215,
        });
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 1.95 : 2.4;
    } else {
      // Pattern 2: Twin Converging Scythes (curve) + spawn 1 repair_bee (cap 2) + P2 cluster mortars!
      const pairCount = isP2 ? 3 : 2;
      for (let pIdx = 0; pIdx < pairCount; pIdx++) {
        const spreadAngle = 0.45 + pIdx * 0.26;
        const spd = 205 - pIdx * 16;
        for (const side of [-1, 1]) {
          const oa = aimToPlayer + side * spreadAngle;
          spawnEnemyProjectile(level, {
            kind: 'gear_shot',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * spd,
            vy: Math.sin(oa) * spd,
            radius: 8,
            damage: diff.mediumDmg,
            life: 3.2,
            maxLife: 3.2,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
            pattern: 'curve',
            patternAmp: -side * 1.32,
            patternFreq: 1.25,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: spd,
          });
        }
      }
      if (isP2) {
        // High-arc cluster mortars in P2!
        for (const offset of [-0.55, -0.18, 0.18, 0.55]) {
          const oa = aimToPlayer + offset;
          spawnEnemyProjectile(level, {
            kind: 'mortar',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 265,
            vy: Math.sin(oa) * 265,
            radius: 8,
            damage: diff.heavyDmg,
            life: 2.8,
            maxLife: 2.8,
            gravityFactor: 0.68,
            homing: 0,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
          });
        }
      }
      const activeBees = level.enemies.filter((e) => !e.dead && e.kind === 'repair_bee').length;
      if (activeBees < 2) {
        const beeAngle = m.bossPhaseAngle + (activeBees === 0 ? 0.6 : -2.2);
        spawnRepairBeeForBoss(
          level,
          monsterPlanet.x + Math.cos(beeAngle) * 165,
          monsterPlanet.y + Math.sin(beeAngle) * 165
        );
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 2.05 : 2.45;
    }
  } else if (bossId === 'twin_seraphs') {
    // Boss 4: Twin Seraphs (双子星灵 — 双生共振 Boss)
    const sub = m.bossSubAngle ?? 0;
    const twinOrbitR = 125;
    const solarX = monsterPlanet.x + Math.cos(sub) * twinOrbitR;
    const solarY = monsterPlanet.y + Math.sin(sub) * twinOrbitR;
    const lunarX = monsterPlanet.x + Math.cos(sub + Math.PI) * twinOrbitR;
    const lunarY = monsterPlanet.y + Math.sin(sub + Math.PI) * twinOrbitR;

    const emitTwinFlowers = (petals: number): void => {
      const scaledPetals = scaleBulletCount(petals, densityScale, 4, 8);
      for (const [tIdx, em] of [
        { x: solarX, y: solarY, col: '#ff9f43' },
        { x: lunarX, y: lunarY, col: '#c77dff' },
      ].entries()) {
        for (let i = 0; i < scaledPetals; i++) {
          const oa = sub + tIdx * 0.5 + (i / scaledPetals) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'boss_orb',
            x: em.x + Math.cos(oa) * 14,
            y: em.y + Math.sin(oa) * 14,
            vx: Math.cos(oa) * 155,
            vy: Math.sin(oa) * 155,
            radius: 7,
            damage: diff.mediumDmg,
            life: 3.2,
            maxLife: 3.2,
            gravityFactor: 0,
            homing: 0,
            color: em.col,
            parryable: true,
            pattern: 'flower',
            patternFreq: scaledPetals,
            patternAmp: 0.42,
            patternPhase: sub + tIdx * 0.5,
            baseAngle: oa,
            baseSpeed: 155,
          });
        }
      }
    };

    if (pattern === 0) {
      // Pattern 0: Twin Resonance Tether Beam (rotating plasma jump-rope from BOTH twin emitters!)
      const rotRate = isP2 ? 1.35 : 0.85;
      spawnBossBeam(sub, rotRate, 640, isP2 ? 17 : 15, 1.0, '#ff9f43', -2, solarX, solarY);
      spawnBossBeam(sub + Math.PI, rotRate, 640, isP2 ? 17 : 15, 1.0, ENEMY_DANGER_RED, -3, lunarX, lunarY);
      if (isP2) {
        emitTwinFlowers(5);
      }
      m.bossFireTimer = isP2 ? 2.55 : 2.85;
    } else if (pattern === 1) {
      // Pattern 1: Counter-Spiral Twin Barrage (Solar CW amber + Lunar CCW cyan-violet!)
      const count = scaleBulletCount(isP2 ? 6 : 5, densityScale, 4, 9);
      for (let i = 0; i < count; i++) {
        const oaS = sub + (i / count) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: solarX + Math.cos(oaS) * 14,
          y: solarY + Math.sin(oaS) * 14,
          vx: Math.cos(oaS) * 158,
          vy: Math.sin(oaS) * 158,
          radius: 7.5,
          damage: diff.heavyDmg,
          life: 3.5,
          maxLife: 3.5,
          gravityFactor: 0,
          homing: 0,
          color: '#ff9f43',
          parryable: true,
          pattern: 'spiral',
          patternFreq: 0.78,
          patternAmp: 0.9,
          patternPhase: 0,
          baseAngle: oaS,
          baseSpeed: 158,
        });
        const oaL = sub + Math.PI + (i / count) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: lunarX + Math.cos(oaL) * 14,
          y: lunarY + Math.sin(oaL) * 14,
          vx: Math.cos(oaL) * 158,
          vy: Math.sin(oaL) * 158,
          radius: 7.5,
          damage: diff.heavyDmg,
          life: 3.5,
          maxLife: 3.5,
          gravityFactor: 0,
          homing: 0,
          color: '#c77dff',
          parryable: true,
          pattern: 'spiral',
          patternFreq: -0.78,
          patternAmp: 0.9,
          patternPhase: 0,
          baseAngle: oaL,
          baseSpeed: 158,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.85 : 2.35;
    } else {
      // Pattern 2: Crossed Sine Ribbons (+ P2 simultaneous flower bursts from both twins!)
      const solarAim = Math.atan2(player.y - solarY, player.x - solarX);
      const lunarAim = Math.atan2(player.y - lunarY, player.x - lunarX);
      for (const [idx, ph] of [0, Math.PI].entries()) {
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: solarX,
          y: solarY,
          vx: Math.cos(solarAim) * 190,
          vy: Math.sin(solarAim) * 190,
          radius: 7,
          damage: diff.mediumDmg,
          life: 3.3,
          maxLife: 3.3,
          gravityFactor: 0,
          homing: 0,
          color: idx === 0 ? '#ff9f43' : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'sine',
          patternFreq: 6.4,
          patternAmp: 130,
          patternPhase: ph,
          baseAngle: solarAim,
          baseSpeed: 190,
        });
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: lunarX,
          y: lunarY,
          vx: Math.cos(lunarAim) * 190,
          vy: Math.sin(lunarAim) * 190,
          radius: 7,
          damage: diff.mediumDmg,
          life: 3.3,
          maxLife: 3.3,
          gravityFactor: 0,
          homing: 0,
          color: idx === 0 ? '#c77dff' : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'sine',
          patternFreq: 6.4,
          patternAmp: 130,
          patternPhase: ph + Math.PI * 0.5,
          baseAngle: lunarAim,
          baseSpeed: 190,
        });
      }
      if (isP2) {
        emitTwinFlowers(6);
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.9 : 2.35;
    }
  } else if (bossId === 'prism_weaver') {
    // Boss 5: Prism Weaver (棱镜织网者 — 几何弹幕魔方)
    const sub = m.bossSubAngle ?? 0;
    if (pattern === 0) {
      // Pattern 0: Rose-Curve Geometric Bloom (P1: cos(3θ)/cos(4θ); P2: cos(5θ)!)
      m.bossTideSign = m.bossTideSign >= 0 ? -1 : 1;
      const petals = isP2 ? 5 : m.bossTideSign > 0 ? 3 : 4;
      const count = scaleBulletCount(isP2 ? 18 : 15, densityScale, 10, 24);
      for (let i = 0; i < count; i++) {
        const oa = sub + (i / count) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 168,
          vy: Math.sin(oa) * 168,
          radius: 7,
          damage: diff.heavyDmg,
          life: 3.6,
          maxLife: 3.6,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#c77dff' : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'flower',
          patternFreq: petals,
          patternAmp: 0.44,
          patternPhase: sub,
          baseAngle: oa,
          baseSpeed: 168,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.75 : 2.25;
    } else if (pattern === 1) {
      // Pattern 1: Geometric Laser Lattice (3 beams P1, 4 beams P2, rotated by bossSubAngle!)
      const beamCount = isP2 ? 4 : 3;
      const sweep = isP2 ? 0.46 : 0.24;
      for (let i = 0; i < beamCount; i++) {
        spawnBossBeam(sub + (i / beamCount) * Math.PI * 2, sweep, 660, 15, 1.0, ENEMY_DANGER_RED);
      }
      if (isP2) {
        // Breathing pulse curtain woven through the lattice!
        const curtainCount = scaleBulletCount(8, densityScale, 6, 12);
        for (let i = 0; i < curtainCount; i++) {
          const oa = sub + ((i + 0.5) / curtainCount) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 165,
            vy: Math.sin(oa) * 165,
            radius: 6.5,
            damage: diff.mediumDmg,
            life: 3.4,
            maxLife: 3.4,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_HAZARD_ORANGE,
            parryable: true,
            pattern: 'pulse',
            patternFreq: 4.8,
            patternPhase: i * 0.4,
            baseAngle: oa,
            baseSpeed: 165,
          });
        }
      }
      m.bossFireTimer = isP2 ? 2.45 : 2.8;
    } else {
      // Pattern 2: Staggered Accel Starburst (octagon of hovering prism spikes that pause then lance!)
      const count = scaleBulletCount(isP2 ? 10 : 8, densityScale, 6, 14);
      const ringR = spawnR + 54;
      for (let i = 0; i < count; i++) {
        const vertexAngle = sub + (i / count) * Math.PI * 2;
        const sx = monsterPlanet.x + Math.cos(vertexAngle) * ringR;
        const sy = monsterPlanet.y + Math.sin(vertexAngle) * ringR;
        // Even vertices lance outward radially; odd vertices lance toward player!
        const launchAngle = i % 2 === 0 ? vertexAngle : Math.atan2(player.y - sy, player.x - sx);
        spawnEnemyProjectile(level, {
          kind: 'sniper_shot',
          x: sx,
          y: sy,
          vx: Math.cos(launchAngle) * 208,
          vy: Math.sin(launchAngle) * 208,
          radius: 7,
          damage: diff.mediumDmg,
          life: 3.1,
          maxLife: 3.1,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#c77dff' : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'accel',
          patternFreq: 1.0,
          patternPhase: (i % 2) * 0.28,
          baseAngle: launchAngle,
          baseSpeed: 208,
        });
      }
      if (isP2) {
        const pulseCount = scaleBulletCount(10, densityScale, 7, 14);
        for (let i = 0; i < pulseCount; i++) {
          const oa = sub + (i / pulseCount) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 168,
            vy: Math.sin(oa) * 168,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 3.3,
            maxLife: 3.3,
            gravityFactor: 0,
            homing: 0,
            color: '#ff9f43',
            parryable: true,
            pattern: 'pulse',
            patternFreq: 4.8,
            patternPhase: i * 0.35,
            baseAngle: oa,
            baseSpeed: 168,
          });
        }
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 1.85 : 2.35;
    }
  } else {
    // Boss 6: Void God (噬星古神 — 引力潮汐主宰)
    if (pattern === 0) {
      // Pattern 0: Archimedean Void Spiral (P1: 2-arm galactic spiral; P2: dual spiral + Rose-Curve Void Bloom!)
      if (!isP2) {
        const stepCount = scaleBulletCount(4, densityScale, 3, 6);
        for (let arm = 0; arm < 2; arm++) {
          const armA = m.bossPhaseAngle + arm * Math.PI;
          for (let step = 0; step < stepCount; step++) {
            const oa = armA + step * 0.16;
            const spd = 132 + step * 24;
            spawnEnemyProjectile(level, {
              kind: 'boss_orb',
              x: monsterPlanet.x + Math.cos(oa) * spawnR,
              y: monsterPlanet.y + Math.sin(oa) * spawnR,
              vx: Math.cos(oa) * spd,
              vy: Math.sin(oa) * spd,
              radius: 7.5,
              damage: diff.heavyDmg,
              life: 3.7,
              maxLife: 3.7,
              gravityFactor: 0,
              homing: 0,
              color: step % 2 === 0 ? ENEMY_DANGER_RED : '#c77dff',
              parryable: true,
              pattern: 'spiral',
              patternFreq: 0.72,
              patternAmp: 0.9,
              patternPhase: 0,
              baseAngle: oa,
              baseSpeed: spd,
            });
          }
        }
      } else {
        // Dual counter-rotating spiral + Rose-Curve Void Bloom!
        const spiralCount = scaleBulletCount(8, densityScale, 6, 12);
        for (let i = 0; i < spiralCount; i++) {
          const oa = m.bossPhaseAngle + (i / spiralCount) * Math.PI * 2;
          const spinSign = i % 2 === 0 ? 1 : -1;
          spawnEnemyProjectile(level, {
            kind: 'boss_orb',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 165,
            vy: Math.sin(oa) * 165,
            radius: 7.5,
            damage: diff.heavyDmg,
            life: 3.6,
            maxLife: 3.6,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
            pattern: 'spiral',
            patternFreq: spinSign * 0.75,
            patternAmp: 0.9,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 165,
          });
        }
        const flowerCount = scaleBulletCount(10, densityScale, 8, 16);
        for (let i = 0; i < flowerCount; i++) {
          const oa = m.bossPhaseAngle + (i / flowerCount) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 155,
            vy: Math.sin(oa) * 155,
            radius: 7,
            damage: diff.mediumDmg,
            life: 3.5,
            maxLife: 3.5,
            gravityFactor: 0,
            homing: 0,
            color: '#c77dff',
            parryable: true,
            pattern: 'flower',
            patternFreq: 5,
            patternAmp: 0.44,
            patternPhase: m.bossPhaseAngle,
            baseAngle: oa,
            baseSpeed: 155,
          });
        }
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.95 : 2.35;
    } else if (pattern === 1) {
      // Pattern 1: Mini Void Black Hole + Curved Scythe Orbs!
      const dir = normalize(player.x - monsterPlanet.x, player.y - monsterPlanet.y);
      level.blackHoles.push({
        id: nextCombatId(),
        fromPlayer: false,
        x: monsterPlanet.x + dir.x * spawnR,
        y: monsterPlanet.y + dir.y * spawnR,
        vx: dir.x * 115,
        vy: dir.y * 115,
        radius: 22,
        pullRadius: 190,
        timer: 2.3,
        maxTimer: 2.3,
        damage: diff.heavyDmg,
        overloaded: false,
        dead: false,
      });
      const scytheCount = scaleBulletCount(isP2 ? 6 : 4, densityScale, 4, 9);
      for (let i = 0; i < scytheCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const spread = (i - (scytheCount - 1) / 2) * 0.34;
        const oa = aimToPlayer + spread;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: monsterPlanet.x + Math.cos(oa) * spawnR,
          y: monsterPlanet.y + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 188,
          vy: Math.sin(oa) * 188,
          radius: 7.5,
          damage: diff.mediumDmg,
          life: 3.4,
          maxLife: 3.4,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
          pattern: 'curve',
          patternAmp: side * 1.28,
          patternFreq: 1.3,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: 188,
        });
      }
      sfx.shoot('blackhole');
      m.bossFireTimer = isP2 ? 1.95 : 2.45;
    } else {
      // Pattern 2: 3-Way Void Telegraph Lasers (P2: 4-Way Sweeping + Void Spiral Halo!)
      const count = isP2 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        spawnBossBeam(
          aimToPlayer + (i / count) * Math.PI * 2 + 0.3,
          isP2 ? 0.36 * (m.bossTideSign || 1) : 0,
          680,
          16,
          1.05,
          ENEMY_DANGER_RED
        );
      }
      if (isP2) {
        const haloCount = scaleBulletCount(6, densityScale, 5, 10);
        for (let i = 0; i < haloCount; i++) {
          const oa = m.bossPhaseAngle + (i / haloCount) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'boss_orb',
            x: monsterPlanet.x + Math.cos(oa) * spawnR,
            y: monsterPlanet.y + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 155,
            vy: Math.sin(oa) * 155,
            radius: 7,
            damage: diff.mediumDmg,
            life: 3.4,
            maxLife: 3.4,
            gravityFactor: 0,
            homing: 0,
            color: '#c77dff',
            parryable: true,
            pattern: 'spiral',
            patternFreq: 0.65 * (m.bossTideSign || 1),
            patternAmp: 0.85,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 155,
          });
        }
      }
      m.bossFireTimer = isP2 ? 2.25 : 2.75;
    }
  }

  // Scale boss attack cadence smoothly by stageDiff.enemyFireRateMult
  // (Sector 1 Boss gives fair breathing room; Sector 3/4 Bosses escalate sharply!)
  m.bossFireTimer = (m.bossFireTimer * 1.12) / clamp(diff.enemyFireRateMult, 0.72, 1.32);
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
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const onAegisPop = () => triggerAegisEmp(level, player, run);
  const onShieldBreak = () => triggerChronoFold(level, player, run);

  // Talent: allTerrain (全地形抓地: immune to frost chill slow!)
  if (run.mods.allTerrain && player.chillTimer > 0) {
    player.chillTimer = 0;
  }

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
    const regenInterval = 0.55 / Math.max(0.25, run.mods.shieldRegenSpeedMult);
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

  // MP natural regen (gentle baseline 1.2 MP/s for all heroes; Flare 3.0 MP/s + relic mpRegenBonus)
  const mpRegenRate = (run.characterId === 'flare' ? 3.0 : 1.2) + run.mods.mpRegenBonus;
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

    // Burn DoT (from ember_burn mod or flamethrower)
    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      const burnTick = e.burnDps * dt;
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

    // Contact damage with player (crystals & phased enemies don't hurt; strictly respects dash/invuln)
    if (
      e.kind !== 'crystal' &&
      e.aiState !== 'phased' &&
      !player.eaten &&
      player.dashTimer <= 0 &&
      player.invulnTimer <= 0 &&
      (e.contactCooldown ?? 0) <= 0
    ) {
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
  if (!player.eaten && player.hazardTickTimer <= 0 && player.dashTimer <= 0 && player.invulnTimer <= 0) {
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
          player.dashTimer <= 0 &&
          player.invulnTimer <= 0 &&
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

        // Boss-specific continuous mechanics
        if (m.bossId === 'glutton_prime' && (m.bossSubAngle ?? 0) > 0) {
          m.bossSubAngle = Math.max(0, (m.bossSubAngle ?? 0) - dt * worldScale);
          const tideDir = m.bossTideSign >= 0 ? 1 : -1;
          if (!player.grounded && !player.eaten && player.dashTimer <= 0) {
            const toBoss = normalize(monsterPlanet.x - player.x, monsterPlanet.y - player.y);
            const pullStrength = m.bossPhase === 2 ? 175 : 145;
            player.vx += toBoss.x * pullStrength * tideDir * dt * worldScale;
            player.vy += toBoss.y * pullStrength * tideDir * dt * worldScale;
          }
          if (Math.random() < dt * worldScale * 22) {
            const pa = Math.random() * Math.PI * 2;
            const pr = tideDir > 0 ? 190 + Math.random() * 140 : 120 + Math.random() * 60;
            spawnParticles(
              level,
              monsterPlanet.x + Math.cos(pa) * pr,
              monsterPlanet.y + Math.sin(pa) * pr,
              1,
              tideDir > 0 ? '#c77dff' : '#ff9f43',
              30,
              90,
              2,
              5,
              'diamond'
            );
          }
        } else if (m.bossId === 'twin_seraphs') {
          m.bossSubAngle = (m.bossSubAngle ?? 0) + dt * worldScale * (m.bossPhase === 2 ? 1.35 : 0.85);
          if (Math.random() < dt * worldScale * 14) {
            const sub = m.bossSubAngle;
            spawnParticles(
              level,
              monsterPlanet.x + Math.cos(sub) * 125,
              monsterPlanet.y + Math.sin(sub) * 125,
              1,
              '#ff9f43',
              20,
              75,
              2,
              4,
              'diamond'
            );
            spawnParticles(
              level,
              monsterPlanet.x + Math.cos(sub + Math.PI) * 125,
              monsterPlanet.y + Math.sin(sub + Math.PI) * 125,
              1,
              '#c77dff',
              20,
              75,
              2,
              4,
              'diamond'
            );
          }
        } else if (m.bossId === 'prism_weaver') {
          m.bossSubAngle = (m.bossSubAngle ?? 0) + dt * worldScale * (m.bossPhase === 2 ? 0.75 : 0.45);
        } else if (m.bossId === 'void_god' && m.bossPhase === 2) {
          m.bossSubAngle = (m.bossSubAngle ?? 0) + dt * worldScale;
          if (m.bossTideSign === 0) m.bossTideSign = 1;
          if (m.bossSubAngle >= 3.5) {
            m.bossSubAngle = 0;
            m.bossTideSign = -m.bossTideSign;
            addFloatingText(
              level,
              m.x,
              m.y - 44,
              m.bossTideSign > 0 ? '引力潮汐 · 吸!' : '引力潮汐 · 斥!',
              m.bossTideSign > 0 ? '#c77dff' : '#ff4d6d',
              1.15
            );
          }
          if (!player.grounded && !player.eaten && player.dashTimer <= 0) {
            const toCenter = normalize(monsterPlanet.x - player.x, monsterPlanet.y - player.y);
            player.vx += toCenter.x * 115 * m.bossTideSign * dt * worldScale;
            player.vy += toCenter.y * 115 * m.bossTideSign * dt * worldScale;
          }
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

    // Update confirm-to-feed proximity flag (manual confirm via confirmFeedMonster!)
    level.nearbyMonsterFeed =
      !m.fed && m.vulnerable && !player.eaten && distToMonster < m.radius + 66;

    if (m.chompAnim > 0) {
      m.chompAnim = Math.max(0, m.chompAnim - dt * 2.2);
    }
  } else {
    level.nearbyMonsterFeed = false;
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
    } else if (beam.sourceId < 0) {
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
        const fireDur = isSweep ? 2.8 : beam.sourceId < 0 ? 0.5 : 0.46;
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
      if (beam.sweepSpeed !== 0 && beam.sourceId !== -2 && beam.sourceId !== -3) {
        beam.angle += beam.sweepSpeed * dt * worldScale;
      }
    }

    // Twin Seraphs orbiting phantom emitters (-2 Solar, -3 Lunar) track bossSubAngle cleanly!
    if ((beam.sourceId === -2 || beam.sourceId === -3) && monsterPlanet) {
      const sub = level.monster.bossSubAngle ?? 0;
      const twinAng = beam.sourceId === -2 ? sub : sub + Math.PI;
      beam.angle = twinAng;
      beam.x = monsterPlanet.x + Math.cos(twinAng) * 125;
      beam.y = monsterPlanet.y + Math.sin(twinAng) * 125;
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
      if (
        !player.eaten &&
        player.dashTimer <= 0 &&
        player.invulnTimer <= 0 &&
        (beam.hitCooldown ?? 0) <= 0
      ) {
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
      destroyEnemyProjectilesInRadius(level, player, run, pt.x, pt.y, w.radius + 6, w.color, true, true);
    } else if (
      !player.eaten &&
      player.dashTimer <= 0 &&
      player.invulnTimer <= 0 &&
      !w.hitIds.has(-999)
    ) {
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
          damage: Math.max(4, Math.round(sat.damage * 0.45 * (run.mods.gravityCurve ? 1.12 : 1))),
          life: 0.55,
          maxLife: 0.55,
          gravityFactor: run.mods.gravityCurve ? 1.35 : 0.08,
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
            p.pattern = undefined;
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
      // Enemy Void Black Hole (Void God): danger-red warning sparks, pulls airborne player, curves bullets & pops!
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
      if (!player.eaten && !player.grounded && player.dashTimer <= 0) {
        const d = Math.hypot(player.x - bh.x, player.y - bh.y);
        if (d < bh.pullRadius && d > 18) {
          const pull = normalize(bh.x - player.x, bh.y - player.y);
          player.vx += pull.x * 230 * bhDt;
          player.vy += pull.y * 230 * bhDt;
        }
      }
      // Gently curve nearby bullets passing through the void well!
      for (const p of level.projectiles) {
        if (p.dead) continue;
        const dp = Math.hypot(p.x - bh.x, p.y - bh.y);
        if (dp < bh.pullRadius && dp > 22) {
          const pull = normalize(bh.x - p.x, bh.y - p.y);
          p.vx += pull.x * 260 * bhDt;
          p.vy += pull.y * 260 * bhDt;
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
        detonateFirework(level, p, run);
      } else if (p.kind === 'rocket' || p.kind === 'meteor') {
        detonatePlayerBlast(level, player, run, p.x, p.y, p.blastRadius ?? 80, p.damage, p.color, p.kind === 'rocket');
      } else {
        if (p.fromPlayer && p.splitStardust) {
          spawnSplitStardust(level, p.x, p.y, p.damage, p.color);
        }
        // Range-expiry dissipation VFX for all non-explosive player & enemy projectiles
        const puffCount = p.radius >= 7 ? 7 : p.fromPlayer ? 6 : 5;
        spawnParticles(level, p.x, p.y, puffCount, p.color, 25, 115, 2, 4.8, 'circle');
        spawnParticles(level, p.x, p.y, 2, '#ffffff', 30, 105, 1.8, 3.8, 'diamond');
        if (p.radius >= 6 || p.fromPlayer) {
          level.slashes.push({
            x: p.x,
            y: p.y,
            radius: Math.max(3, p.radius * 0.6),
            maxRadius: Math.max(12, p.radius * 2.4),
            timer: 0.14,
            duration: 0.14,
            color: p.color,
            kind: 'jump_pulse',
          });
        }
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
      // Parametric math-function bullet-hell trajectories!
      if (p.pattern) {
        const t = (p.patternTime ?? 0) + pDt;
        p.patternTime = t;
        const baseA = p.baseAngle ?? Math.atan2(p.vy, p.vx);
        const baseSpd = p.baseSpeed ?? (Math.hypot(p.vx, p.vy) || 160);
        const amp = p.patternAmp ?? 1;
        const freq = p.patternFreq ?? 4;
        const phase = p.patternPhase ?? 0;

        if (p.pattern === 'sine') {
          // 正弦蛇形波: base velocity along baseAngle + perpendicular cosine wave
          const fx = Math.cos(baseA);
          const fy = Math.sin(baseA);
          const perpVel = Math.cos(t * freq + phase) * amp;
          p.vx = fx * baseSpd - fy * perpVel;
          p.vy = fy * baseSpd + fx * perpVel;
        } else if (p.pattern === 'spiral') {
          // 阿基米德螺线: smooth angular rotation while gently expanding speed
          const ang = baseA + freq * t + phase;
          const spd = baseSpd * (0.78 + Math.min(0.72, t * 0.28 * Math.max(0.4, Math.abs(amp))));
          p.vx = Math.cos(ang) * spd;
          p.vy = Math.sin(ang) * spd;
        } else if (p.pattern === 'accel') {
          // 二次加速突刺: hover slowly so geometry is readable, then zip sharply
          const u = clamp(Math.max(0, t - Math.max(0, phase)) * freq, 0, 1.4);
          const spd = baseSpd * (0.35 + 1.45 * u * u);
          p.vx = Math.cos(baseA) * spd;
          p.vy = Math.sin(baseA) * spd;
        } else if (p.pattern === 'curve') {
          // 弧线镰刀 / 回旋弧: continuously bend velocity heading
          const omega = amp * Math.cos(t * freq * 0.6 + phase);
          const dAng = omega * pDt;
          const c = Math.cos(dAng);
          const s = Math.sin(dAng);
          const nvx = p.vx * c - p.vy * s;
          const nvy = p.vx * s + p.vy * c;
          p.vx = nvx;
          p.vy = nvy;
        } else if (p.pattern === 'pulse') {
          // 余弦呼吸变速波: rhythmic breathing curtains with navigable gaps
          const spd = baseSpd * (0.55 + 0.65 * Math.abs(Math.sin(t * freq + phase)));
          p.vx = Math.cos(baseA) * spd;
          p.vy = Math.sin(baseA) * spd;
        } else if (p.pattern === 'flower') {
          // 玫瑰曲线花瓣弹: blooming geometric petals modulated by rose-curve harmonics
          const theta = freq * (baseA - phase);
          const petalSpd =
            baseSpd * (0.85 + clamp(amp, 0.15, 0.45) * Math.cos(theta)) * (0.88 + 0.18 * Math.cos(t * 3.2));
          const swirlAng = baseA + 0.22 * Math.sin(theta) * Math.min(1, t * 0.85);
          p.vx = Math.cos(swirlAng) * petalSpd;
          p.vy = Math.sin(swirlAng) * petalSpd;
        }
      }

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
        } else if (!p.fromPlayer && !player.eaten) {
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
          detonateFirework(level, p, run);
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
        const cleaved = destroyEnemyProjectilesInRadius(
          level,
          player,
          run,
          p.x,
          p.y,
          p.radius + 8,
          p.color,
          true,
          true
        );
        if (cleaved > 0) sfx.parry();
      }

      // Hit enemies
      for (const e of level.enemies) {
        if (e.dead || p.hitIds.has(e.id)) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) <= p.radius + e.radius) {
          p.hitIds.add(e.id);
          if (p.kind === 'firework') {
            detonateFirework(level, p, run);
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
              detonateFirework(level, p, run);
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
            detonateFirework(level, p, run);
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
            detonateFirework(level, p, run);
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
      // Enemy projectile hits player (strictly respects dash/invuln so dashing slices cleanly through bullets!)
      const distToPlayer = Math.hypot(p.x - player.x, p.y - player.y);
      if (
        player.dashTimer <= 0 &&
        player.invulnTimer <= 0 &&
        distToPlayer <= p.radius + player.radius - 2
      ) {
        p.dead = true;
        if (p.chill) {
          if (run.mods.allTerrain) {
            player.chillTimer = 0;
          } else {
            player.chillTimer = Math.max(player.chillTimer, 1.6);
          }
        }
        if (p.kind === 'mortar') {
          detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak);
        } else {
          damagePlayer(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak);
        }
      } else if (
        run.mods.grazeCharge &&
        player.grazeCooldown <= 0 &&
        !p.hitIds.has(-999) &&
        distToPlayer < player.radius + p.radius + 28 &&
        distToPlayer > player.radius + p.radius
      ) {
        p.hitIds.add(-999);
        player.grazeCooldown = 0.28;
        run.mp = Math.min(run.maxMp, run.mp + 4);
        player.tacticalCooldown = Math.max(0, player.tacticalCooldown - 0.45);
        spawnParticles(
          level,
          (player.x + p.x) * 0.5,
          (player.y + p.y) * 0.5,
          8,
          '#ffeaa7',
          45,
          155,
          2,
          5,
          'diamond'
        );
        addFloatingText(level, player.x, player.y - 24, '擦弹 +4蓝', '#ffeaa7', 0.9);
      }
    }
  }

  // ===== 11. UPDATE PICKUPS (Diamonds, MP Orbs, Hearts) =====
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
        spawnParticles(level, pk.x, pk.y, 7, '#ffd166', 40, 140, 2, 5, 'diamond');
      } else if (pk.kind === 'mp_orb') {
        const gain = pk.value > 0 ? pk.value : 12;
        run.mp = Math.min(run.maxMp, run.mp + gain);
        sfx.mpOrb();
        spawnParticles(level, pk.x, pk.y, 8, '#54a0ff', 40, 140, 2, 5, 'diamond');
        addFloatingText(level, pk.x, pk.y - 16, `+${gain} MP`, '#54a0ff', 0.95);
      } else if (pk.kind === 'heart') {
        run.hp = Math.min(run.maxHp, run.hp + 1);
        sfx.weaponPickup();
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
