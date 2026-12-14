import { sfx } from './audio';
import { getStageDifficulty } from './data/biomes';
import {
  ALL_STAR_CORE_MOD_IDS,
  getWeaponCritChance,
  getWeaponDef,
  RARITY_META,
  rollHighRarityWeaponInstance,
  rollWeaponInstance,
} from './data/weapons';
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
import {
  awardStylePoints,
  getStyleBuffs,
  registerStyleBurstCombatHandler,
  updateStyleRank,
} from './styleRank';
import type {
  Enemy,
  GameDifficulty,
  LevelState,
  LockTarget,
  Monster,
  OrbitSatellite,
  Planet,
  PlayerState,
  Projectile,
  RunState,
  WeaponInstance,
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
  findWeaponDropHostPlanet,
  fireWeapon,
  getActiveWeapon,
  grantParryManaIfEquipped,
  isPlayerTether,
  isProjectileForceCrit,
  nextCombatId,
  spawnSplitStardust,
  spawnSurfaceWaves,
  triggerCrossSwapStrike,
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

// Register S-Rank Supernova Clear-Bullet Shockwave handler ONCE at module load
registerStyleBurstCombatHandler((level, player, run, radius) => {
  // 1. Destroy ALL enemy projectiles inside radius (including non-parryable bullets!)
  for (const p of level.projectiles) {
    if (p.dead || p.fromPlayer) continue;
    if (Math.hypot(p.x - player.x, p.y - player.y) <= radius + p.radius) {
      p.dead = true;
      spawnParticles(level, p.x, p.y, 6, '#ffd166', 45, 165, 2.5, 5.5, 'diamond');
    }
  }

  // 2. Shockwave damage + radial knockback + brief stun on all living enemies inside radius
  const baseDmg = 24 + run.sectorIndex * 10;
  for (const e of level.enemies) {
    if (e.dead || e.aiState === 'phased') continue;
    if (Math.hypot(e.x - player.x, e.y - player.y) <= radius + e.radius) {
      applyDamageToEnemy(level, player, run, e.id, baseDmg, {
        ignoreShield: true,
        breakFrontShield: true,
        stunDur: 0.35,
        sourceX: player.x,
        sourceY: player.y,
        knockback: 240,
      });
    }
  }

  // 3. Damage active Boss cores & Boss body inside radius
  const m = level.monster;
  if (m && m.isBoss && !m.vulnerable && !m.fed) {
    for (const c of m.cores) {
      if (c.dead) continue;
      if (Math.hypot(c.x - player.x, c.y - player.y) <= radius + c.radius) {
        applyDamageToCore(level, player, run, c.id, baseDmg, { ignoreShield: true });
      }
    }
    if (m.bossHp > 0 && Math.hypot(m.x - player.x, m.y - player.y) <= radius + m.radius + 10) {
      applyDamageToBossBody(level, player, run, baseDmg, { ignoreShield: true });
    }
  }
});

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

function triggerZephyrEvadeSuccess(level: LevelState, player: PlayerState, run: RunState): void {
  if (run.characterId !== 'zephyr' || player.dashTimer <= 0 || player.evadeDodgedThisDash) {
    return;
  }
  player.evadeDodgedThisDash = true;
  player.evadeEmpoweredShots = 3;
  player.evadeEmpoweredTimer = 5.5;
  player.tacticalCooldown = Math.max(0, player.tacticalCooldown - 1.0);

  sfx.parry();
  addScreenShake(level, 4, 0.1);
  level.slashes.push({
    x: player.x,
    y: player.y,
    radius: 14,
    maxRadius: 68,
    timer: 0.24,
    duration: 0.24,
    color: '#48f5ff',
    kind: 'nova',
  });
  spawnParticles(level, player.x, player.y, 9, '#48f5ff', 60, 210, 2.6, 6.0, 'diamond');
  spawnParticles(level, player.x, player.y, 7, '#ffd166', 65, 220, 2.6, 6.0, 'diamond');
  addFloatingText(level, player.x, player.y - 30, '闪避成功! 强化攻击 x3', '#ffd166', 1.22);
}

export function getNearestLivingPlayer(
  level: LevelState,
  x: number,
  y: number,
  primary: PlayerState
): PlayerState {
  const partner = level.coopPartner;
  if (partner && !partner.downed && !partner.player.downed && !partner.player.eaten) {
    if (primary.downed || primary.eaten) {
      return partner.player;
    }
    const d1Sq = (primary.x - x) * (primary.x - x) + (primary.y - y) * (primary.y - y);
    const d2Sq =
      (partner.player.x - x) * (partner.player.x - x) +
      (partner.player.y - y) * (partner.player.y - y);
    return d2Sq < d1Sq ? partner.player : primary;
  }
  return primary;
}

function damageCoopGuestPlayer(
  level: LevelState,
  hostPlayer: PlayerState,
  hostRun: RunState,
  coopGuest: { player: PlayerState; run: RunState },
  sourceX: number,
  sourceY: number,
  amount: number
): boolean {
  const gp = coopGuest.player;
  const gr = coopGuest.run;
  if (gp.eaten || gp.downed) return false;
  const savedPartner = level.coopPartner;
  level.coopPartner = {
    slot: 1,
    label: 'P1 房主',
    characterId: hostRun.characterId,
    chromaticSkin: hostRun.chromaticSkin,
    player: hostPlayer,
    hp: hostRun.hp,
    maxHp: hostRun.maxHp,
    shield: hostRun.shield,
    maxShield: hostRun.maxShield,
    mp: hostRun.mp,
    maxMp: hostRun.maxMp,
    downed: Boolean(hostPlayer.downed),
    reviveProgress: hostPlayer.reviveProgress ?? 0,
    weapons: hostRun.weapons,
    activeWeaponIdx: hostRun.activeWeaponIdx,
  };
  try {
    return damagePlayer(
      level,
      gp,
      gr,
      sourceX,
      sourceY,
      amount,
      () => triggerAegisEmp(level, gp, gr),
      () => triggerChronoFold(level, gp, gr)
    );
  } finally {
    level.coopPartner = savedPartner;
  }
}

function detonateMortar(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  x: number,
  y: number,
  damage: number,
  onAegisPop: () => void,
  onShieldBreak: () => void,
  coopGuest: { player: PlayerState; run: RunState } | null = null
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
  if (!player.eaten && !player.downed) {
    const dist = Math.hypot(player.x - x, player.y - y);
    if (player.dashTimer > 0 && !player.evadeDodgedThisDash && dist <= blastRadius + 16) {
      triggerZephyrEvadeSuccess(level, player, run);
    } else if (player.dashTimer <= 0 && player.invulnTimer <= 0 && dist <= blastRadius) {
      damagePlayer(level, player, run, x, y, damage, onAegisPop, onShieldBreak);
    }
  }
  if (coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
    const gp = coopGuest.player;
    const distG = Math.hypot(gp.x - x, gp.y - y);
    if (gp.dashTimer > 0 && !gp.evadeDodgedThisDash && distG <= blastRadius + 16) {
      triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
    } else if (gp.dashTimer <= 0 && gp.invulnTimer <= 0 && distG <= blastRadius) {
      damageCoopGuestPlayer(level, player, run, coopGuest, x, y, damage);
    }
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
  clearEnemyBullets: boolean,
  forceCrit = false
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
        forceCrit,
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
        applyDamageToCore(level, player, run, c.id, damage, { ignoreShield: true, forceCrit });
      }
    }
    if (
      level.monster.bossHp > 0 &&
      Math.hypot(level.monster.x - x, level.monster.y - y) <= radius + level.monster.radius + 10
    ) {
      applyDamageToBossBody(level, player, run, damage, { ignoreShield: true, forceCrit });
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

  triggerCrossSwapStrike(level, player, run);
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
  // Planetary-wrapping & penetrating weapons lock freely behind solid planets;
  // other ranged weapons apply only a mild preference for clear LOS so backside enemies on the same planet still lock cleanly!
  const checkLos =
    activeDef.category !== 'gravity' &&
    activeDef.id !== 'orbital_railgun' &&
    activeDef.id !== 'arc_zapper' &&
    activeDef.id !== 'prism_cannon' &&
    activeDef.id !== 'plasma_beam' &&
    activeDef.id !== 'gravity_starbow' &&
    activeDef.id !== 'core_flamethrower' &&
    activeDef.id !== 'thunder_kaleidoscope' &&
    activeDef.id !== 'starbane_railbow' &&
    activeDef.id !== 'astral_orrery';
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
    return blocked ? 1.25 : 1.0;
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

const enemyProjRangeByProj = new WeakMap<
  Projectile,
  { originX: number; originY: number; maxRange: number }
>();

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

  // Enforce clean, finite enemy projectile lifetimes AND travel-range caps so stray shots ALWAYS dissipate promptly
  const rawLife = Number.isFinite(base.life) && base.life > 0 ? base.life : 1.9;
  const isBossStage = level.nodeKind === 'boss';
  const maxLifeCap =
    base.kind === 'missile'
      ? 2.85
      : isBossStage
        ? 2.75
        : level.isTutorial
          ? 1.7
          : level.sectorIndex === 0
            ? 1.85
            : 2.25;
  const sectorLifeTrim = !isBossStage && level.sectorIndex === 0 ? 0.82 : 0.94;
  const clampedLife = clamp(rawLife * sectorLifeTrim, 0.4, maxLifeCap);
  const maxRange =
    level.isTutorial
      ? 460
      : isBossStage
        ? 820
        : base.kind === 'missile'
          ? 680
          : level.sectorIndex === 0
            ? 520
            : 620;

  const proj: Projectile = {
    ...base,
    vx: scaledVx,
    vy: scaledVy,
    life: clampedLife,
    maxLife: clampedLife,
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
  };
  enemyProjRangeByProj.set(proj, { originX: base.x, originY: base.y, maxRange });
  level.projectiles.push(proj);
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
    fireInterval: clamp(2.8 / diff.enemyFireRateMult, 1.25, 4.5),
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
  onShieldBreak: () => void,
  hostPlayer: PlayerState = player,
  hostRun: RunState = run,
  coopGuest: { player: PlayerState; run: RunState } | null = null
): void {
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const isHell = !level.isTutorial && level.difficulty === 'hell';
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
          const shotCount = scaleBulletCount(3, densityScale, 2, isHell ? 7 : 5);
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
          if (isHell) {
            // Secondary staggered aimed follow-up lance on Hell!
            spawnEnemyProjectile(level, {
              kind: 'sniper_shot',
              x: e.x + Math.cos(baseAim) * 12,
              y: e.y + Math.sin(baseAim) * 12,
              vx: Math.cos(baseAim) * 195,
              vy: Math.sin(baseAim) * 195,
              radius: 6,
              damage: diff.mediumDmg,
              life: 2.7,
              maxLife: 2.7,
              gravityFactor: 0,
              homing: 0,
              color: ENEMY_HAZARD_ORANGE,
              parryable: true,
              pattern: 'accel',
              patternFreq: 1.25,
              patternPhase: 0.36,
              baseAngle: baseAim,
              baseSpeed: 195,
            });
          }
          sfx.shoot('pulse');
        }
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
    } else if (e.kind === 'gravity_jelly') {
      if (distPlayer < 620 && !player.eaten) {
        e.fireTimer -= eDt;
        if (e.fireTimer <= 0.65) {
          e.chargeProgress = clamp(1 - e.fireTimer / 0.65, 0, 1);
        } else {
          e.chargeProgress = Math.max(0, e.chargeProgress - dt * 3);
        }
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval * 0.92;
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
          const petals = scaleBulletCount(4, densityScale, 3, isHell ? 7 : 5);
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
              life: 2.35,
              maxLife: 2.35,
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
          if (isHell) {
            // Counter-rotating inner spiral arms on Hell!
            const innerArms = Math.min(4, Math.max(2, Math.round(petals * 0.5)));
            for (let k = 0; k < innerArms; k++) {
              const a = baseA + ((k + 0.5) / innerArms) * Math.PI * 2;
              spawnEnemyProjectile(level, {
                kind: 'spread_orb',
                x: e.x + Math.cos(a) * 14,
                y: e.y + Math.sin(a) * 14,
                vx: Math.cos(a) * 120,
                vy: Math.sin(a) * 120,
                radius: 6,
                damage: diff.lightDmg,
                life: 2.45,
                maxLife: 2.45,
                gravityFactor: 0,
                homing: 0,
                color: ENEMY_HAZARD_ORANGE,
                parryable: true,
                pattern: 'spiral',
                patternFreq: -pushSign * 0.92,
                patternAmp: 0.9,
                patternPhase: 0,
                baseAngle: a,
                baseSpeed: 120,
              });
            }
          }
          sfx.enemySpread();
        }
      } else {
        e.fireTimer = Math.max(e.fireTimer, 0.75);
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 3);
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
        const shardCount = scaleBulletCount(4, densityScale, 2, 6);
        for (let k = 0; k < shardCount; k++) {
          const offset =
            shardCount === 1
              ? 0
              : (k - (shardCount - 1) / 2) * (1.02 / Math.max(1, shardCount - 1));
          const a = baseAim + offset;
          spawnEnemyProjectile(level, {
            kind: 'frost_shard',
            x: sx,
            y: sy,
            vx: Math.cos(a) * 185,
            vy: Math.sin(a) * 185,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 2.45,
            maxLife: 2.45,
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
      const petals = scaleBulletCount(4, densityScale, 3, 6);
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
          life: 2.35,
          maxLife: 2.35,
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
        detonateMortar(
          level,
          hostPlayer,
          hostRun,
          e.x,
          e.y,
          diff.mediumDmg,
          onAegisPop,
          onShieldBreak,
          coopGuest
        );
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
      e.fireTimer = Math.max(2.6, e.fireInterval * 1.15);
      e.aiState = 'phased';
      e.aiTimer = 0.55;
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
      if (distPlayer < 580 && !player.eaten) {
        e.fireTimer -= eDt;
        if (e.fireTimer <= 0.6) e.chargeProgress = clamp(1 - e.fireTimer / 0.6, 0, 1);
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireInterval;
          e.chargeProgress = 0;
          e.aiState = 'rolling';
          e.aiTimer = 2.2;
          sfx.shoot('heavy');
        }
      } else {
        e.fireTimer = Math.max(e.fireTimer, 0.7);
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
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

const GOLDEN_ANGLE_RAD = Math.PI * (3 - Math.sqrt(5)); // ~137.508° Fibonacci spiral angle

function isBossFreeFloat(m: Monster): boolean {
  if (!m.isBoss) return false;
  if (m.bossId === 'forge_tyrant') return true;
  if (m.bossFreeFloat !== undefined) return m.bossFreeFloat;
  return m.planetId < 0;
}

interface BossAuxState {
  antiCampTimer: number;
  antiCampCycle: number;
  postBlinkGrace: number;
  swoopTotalDur: number;
  swoopStartX: number;
  swoopStartY: number;
  swoopElapsed: number;
  swoopSparksEmitted: number;
  telegraphTotalDur: number;
  hoverSeed: number;
  initialized: boolean;
}

const bossAuxStates = new WeakMap<Monster, BossAuxState>();

function getBossAuxState(m: Monster): BossAuxState {
  let st = bossAuxStates.get(m);
  if (!st) {
    st = {
      antiCampTimer: 3.6,
      antiCampCycle: 0,
      postBlinkGrace: 0,
      swoopTotalDur: 0.9,
      swoopStartX: m.x,
      swoopStartY: m.y,
      swoopElapsed: 0,
      swoopSparksEmitted: 0,
      telegraphTotalDur: 0.95,
      hoverSeed: ((Math.abs(Math.round(m.x * 7 + m.y * 13)) % 100) / 100) * Math.PI * 2,
      initialized: false,
    };
    bossAuxStates.set(m, st);
  }
  return st;
}

interface BossDifficultyScaling {
  diff: ReturnType<typeof getStageDifficulty>;
  diffLevel: GameDifficulty;
  diffAggro: number;
  bossTempo: number;
  moveSpeedScale: number;
  densityScale: number;
  telegraphScale: number;
}

function getBossDifficultyScaling(level: LevelState, m: Monster): BossDifficultyScaling {
  const diffLevel: GameDifficulty = level.difficulty ?? 'normal';
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, diffLevel);
  const diffAggro =
    diffLevel === 'easy'
      ? 0.66
      : diffLevel === 'normal'
        ? 0.8
        : diffLevel === 'hell'
          ? 1.22
          : 1.0;
  const bossTempo = clamp(diff.enemyFireRateMult * (m.bossPhase === 2 ? 1.14 : 1.0), 0.48, 1.72);
  // Sensibly capped movement speed scaling:
  // easy ~0.65, normal (former easy) ~0.78, hard (former normal) ~0.95-1.05, hell (former hard) ~1.18-1.28
  const baseMoveScale =
    diffLevel === 'easy'
      ? 0.62 + diff.progress * 0.07
      : diffLevel === 'normal'
        ? 0.74 + diff.progress * 0.08
        : diffLevel === 'hell'
          ? 1.16 + diff.progress * 0.12
          : 0.94 + diff.progress * 0.11;
  const moveSpeedScale = clamp(
    baseMoveScale * (m.bossPhase === 2 ? 1.06 : 1.0),
    0.6,
    1.32
  );
  const telegraphScale =
    diffLevel === 'easy'
      ? 1.36
      : diffLevel === 'normal'
        ? 1.2
        : diffLevel === 'hell'
          ? 0.86
          : 1.0;
  return {
    diff,
    diffLevel,
    diffAggro,
    bossTempo,
    moveSpeedScale,
    densityScale: diff.bulletDensityScale,
    telegraphScale,
  };
}

function pickFreshRepositionPerch(
  level: LevelState,
  m: Monster,
  player: PlayerState,
  minDist: number,
  maxDist: number,
  minClearance = 70
): { x: number; y: number } {
  const curX = m.x;
  const curY = m.y;
  const desiredDist = (minDist + maxDist) * 0.5;
  const angFromPlayer = Math.atan2(curY - player.y, curX - player.x);
  const dirSign = m.bossTideSign >= 0 ? 1 : -1;
  // Prefer swinging ~105°-145° around the arena / player flank into a fresh quadrant
  const baseAng = angFromPlayer + dirSign * 2.05;

  let bestPt = pickClearFlankPoint(level, curX, curY, baseAng, desiredDist, minClearance);
  let bestScore = -Infinity;

  const candidateCount = 12;
  for (let i = 0; i < candidateCount; i++) {
    const a = baseAng + (i / candidateCount) * Math.PI * 2;
    const stepD = i % 2 === 0 ? desiredDist : minDist + (maxDist - minDist) * 0.78;
    const cand = clampBossToArena(
      level,
      curX + Math.cos(a) * stepD,
      curY + Math.sin(a) * stepD
    );
    const travelDist = Math.hypot(cand.x - curX, cand.y - curY);
    const distToPlayer = Math.hypot(cand.x - player.x, cand.y - player.y);
    const clearance = minDistanceToSolidPlanets(level, cand.x, cand.y);

    const travelPenalty =
      travelDist < minDist
        ? (minDist - travelDist) * 1.4
        : travelDist > maxDist
          ? (travelDist - maxDist) * 1.1
          : 0;
    // Keep engaging standoff from player (avoid telefragging too close or running offscreen too far)
    const playerRangePenalty =
      distToPlayer < 195
        ? (195 - distToPlayer) * 2.2
        : distToPlayer > 440
          ? (distToPlayer - 440) * 0.9
          : 0;
    const clearScore = clearance >= minClearance ? 340 : clearance * 3.5;
    // Slight preference for crossing into a fresh quadrant around arena center
    const arenaMidX = (level.boundsMinX + level.boundsMaxX) * 0.5;
    const arenaMidY = (level.boundsMinY + level.boundsMaxY) * 0.5;
    const quadBonus =
      (cand.x - arenaMidX) * (curX - arenaMidX) < 0 || (cand.y - arenaMidY) * (curY - arenaMidY) < 0
        ? 45
        : 0;

    const score = clearScore + quadBonus - travelPenalty - playerRangePenalty;
    if (score > bestScore) {
      bestScore = score;
      bestPt = cand;
    }
  }
  return bestPt;
}

function spawnBossBeamHelper(
  level: LevelState,
  originX: number,
  originY: number,
  bossRim: number,
  scaling: BossDifficultyScaling,
  angle: number,
  sweepSpeed: number,
  length: number,
  width: number,
  telegraphDur: number,
  color: string,
  sourceId = -1,
  beamOriginX?: number,
  beamOriginY?: number
): void {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const bx = beamOriginX ?? originX + cosA * bossRim;
  const by = beamOriginY ?? originY + sinA * bossRim;
  const scaledTelegraph = clamp(telegraphDur * scaling.telegraphScale, 0.72, 1.48);
  const scaledSweep = sweepSpeed * clamp(0.86 + (scaling.bossTempo - 0.8) * 0.35, 0.76, 1.28);
  const initHit = raycastPlanets(level.planets, bx, by, cosA, sinA, length, null);
  level.beams.push({
    id: nextCombatId(),
    sourceId,
    x: bx,
    y: by,
    angle,
    sweepSpeed: scaledSweep,
    length,
    actualLength: initHit ? Math.max(2, initHit.distance) : length,
    width,
    phase: 'telegraph',
    timer: scaledTelegraph,
    maxTimer: scaledTelegraph,
    damage: scaling.diff.heavyDmg,
    hitCooldown: 0,
    color,
    dead: false,
  });
}

function triggerStationaryAntiCampStrike(
  level: LevelState,
  player: PlayerState,
  monsterPlanet: Planet
): void {
  const m = level.monster;
  const aux = getBossAuxState(m);
  const scaling = getBossDifficultyScaling(level, m);
  const { diff, diffLevel } = scaling;
  const isP2 = m.bossPhase === 2;
  const originX = monsterPlanet.x;
  const originY = monsterPlanet.y;
  const aimToPlayer = Math.atan2(player.y - originY, player.x - originX);
  const spawnR = planetOuterRadius(monsterPlanet) + 20;
  const bossRim =
    (monsterPlanet.shape === 'circle' ? monsterPlanet.radius : planetOuterRadius(monsterPlanet)) + 4;

  // Target lock visual ring at player's perch so camping is clearly telegraphed!
  level.slashes.push({
    x: player.x,
    y: player.y,
    radius: 14,
    maxRadius: 58,
    timer: 0.42,
    duration: 0.42,
    color: m.bossId === 'prism_weaver' ? '#00f5d4' : ENEMY_HAZARD_ORANGE,
    kind: 'jump_pulse',
  });

  if (m.bossId === 'glutton_prime') {
    // Periodic Anti-Camp Strike: 2 out of 3 cycles fire a 2-3 shell player-locked mortar barrage;
    // every 3rd cycle locks an aimed devour-beam directly onto the player's perch!
    const useDevourBeam = aux.antiCampCycle % 3 === 2;
    if (useDevourBeam) {
      spawnBossBeamHelper(
        level,
        originX,
        originY,
        bossRim,
        scaling,
        aimToPlayer,
        0,
        760,
        isP2 ? 22 : 18,
        1.04,
        '#ff3ea5'
      );
      addFloatingText(level, m.x, m.y - 48, '噬魂锁光!', '#ff3ea5', 1.22);
      sfx.shoot('heavy');
    } else {
      const distToPlayer = Math.hypot(player.x - originX, player.y - originY);
      const shellCount = isP2 || diffLevel === 'hell' ? 3 : 2;
      const baseSpeed = clamp(distToPlayer * 0.78, 225, 330);
      for (let i = 0; i < shellCount; i++) {
        const offset = shellCount === 1 ? 0 : (i - (shellCount - 1) / 2) * 0.14;
        const oa = aimToPlayer + offset;
        const spd = baseSpeed + (i - (shellCount - 1) / 2) * 16;
        spawnEnemyProjectile(level, {
          kind: 'mortar',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * spd,
          vy: Math.sin(oa) * spd,
          radius: 8.5,
          damage: diff.heavyDmg,
          life: 2.95,
          maxLife: 2.95,
          gravityFactor: 0.42,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
      }
      addFloatingText(level, m.x, m.y - 48, '锁点酸液炮!', ENEMY_HAZARD_ORANGE, 1.2);
      sfx.shoot('heavy');
    }
    spawnParticles(level, m.x, m.y, 12, ENEMY_HAZARD_ORANGE, 45, 160, 2.5, 5.5, 'diamond');
  } else if (m.bossId === 'prism_weaver') {
    // Periodic Anti-Camp Strike: 2 out of 3 cycles fire a clean converging 3-orb lock;
    // every 3rd cycle (ONLY if no boss beams are currently active) locks 1 crisp non-sweeping sniper beam!
    const hasActiveBossBeam = level.beams.some((b) => !b.dead && b.sourceId < 0);
    const useSniperBeam = aux.antiCampCycle % 3 === 2 && !hasActiveBossBeam;
    if (useSniperBeam) {
      spawnBossBeamHelper(
        level,
        originX,
        originY,
        bossRim,
        scaling,
        aimToPlayer,
        0,
        740,
        isP2 ? 17 : 15,
        1.16,
        '#00f5d4'
      );
      if (isP2 && diffLevel === 'hell') {
        // Hell Phase 2 only: narrow static flanking rails (0.5s fire, NEVER 2.8s sweeping lasers!)
        for (const side of [-1, 1]) {
          spawnBossBeamHelper(
            level,
            originX,
            originY,
            bossRim,
            scaling,
            aimToPlayer + side * 0.24,
            0,
            720,
            11,
            1.22,
            '#ff3ea5'
          );
        }
      }
      addFloatingText(level, m.x, m.y - 48, '棱镜锁狙!', '#00f5d4', 1.2);
    } else {
      const boltCount = isP2 || diffLevel === 'hell' ? 3 : 2;
      for (let i = 0; i < boltCount; i++) {
        const offset = boltCount === 1 ? 0 : (i - (boltCount - 1) / 2) * 0.22;
        const oa = aimToPlayer + offset;
        spawnEnemyProjectile(level, {
          kind: 'sniper_shot',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 195,
          vy: Math.sin(oa) * 195,
          radius: 6.5,
          damage: diff.mediumDmg,
          life: 2.35,
          maxLife: 2.35,
          gravityFactor: 0,
          homing: 0,
          color: i === Math.floor(boltCount / 2) ? '#00f5d4' : '#c77dff',
          parryable: true,
          pattern: Math.abs(offset) < 0.01 ? 'accel' : 'curve',
          patternAmp: Math.abs(offset) < 0.01 ? 0.8 : offset > 0 ? -0.95 : 0.95,
          patternFreq: 1.05,
          patternPhase: 0.14,
          baseAngle: oa,
          baseSpeed: 195,
        });
      }
      addFloatingText(level, m.x, m.y - 48, '棱镜锁弹!', '#00f5d4', 1.15);
    }
    spawnParticles(level, m.x, m.y, 10, '#00f5d4', 45, 150, 2.5, 5.0, 'diamond');
    sfx.shoot('heavy');
  }

  aux.antiCampCycle += 1;
}

function clampBossToArena(level: LevelState, x: number, y: number): { x: number; y: number } {
  const minX = level.boundsMinX + 160;
  const maxX = level.boundsMaxX - 160;
  const minY = level.boundsMinY + 140;
  const maxY = level.boundsMaxY - 140;
  const midX = (level.boundsMinX + level.boundsMaxX) * 0.5;
  const midY = (level.boundsMinY + level.boundsMaxY) * 0.5;
  return {
    x: minX <= maxX ? clamp(x, minX, maxX) : midX,
    y: minY <= maxY ? clamp(y, minY, maxY) : midY,
  };
}

function minDistanceToSolidPlanets(level: LevelState, x: number, y: number): number {
  let best = Infinity;
  for (const pl of level.planets) {
    if (!isPlanetSolid(pl)) continue;
    const d = samplePlanetSurface(pl, x, y).distance;
    if (d < best) best = d;
  }
  return best;
}

function pickClearFlankPoint(
  level: LevelState,
  refX: number,
  refY: number,
  preferredAngle: number,
  desiredDist: number,
  minClearance = 66
): { x: number; y: number } {
  const offsets = [0, 0.35, -0.35, 0.72, -0.72, 1.15, -1.15, 1.65, -1.65, 2.2, -2.2, Math.PI];
  let bestPt = clampBossToArena(
    level,
    refX + Math.cos(preferredAngle) * desiredDist,
    refY + Math.sin(preferredAngle) * desiredDist
  );
  let bestScore = -Infinity;

  for (const off of offsets) {
    const a = preferredAngle + off;
    const cand = clampBossToArena(
      level,
      refX + Math.cos(a) * desiredDist,
      refY + Math.sin(a) * desiredDist
    );
    const clearance = minDistanceToSolidPlanets(level, cand.x, cand.y);
    const actualDist = Math.hypot(cand.x - refX, cand.y - refY);
    const distError = Math.abs(actualDist - desiredDist);
    const clearBonus = clearance >= minClearance ? 320 : clearance * 3.2;
    const score = clearBonus - distError * 0.65 - Math.abs(off) * 24;
    if (score > bestScore) {
      bestScore = score;
      bestPt = cand;
    }
  }
  return bestPt;
}

function findDefeatedBossSettlePoint(
  level: LevelState,
  player: PlayerState,
  m: Monster
): { x: number; y: number } {
  const preferredId = player.planetId ?? player.lastSafePlanetId;
  let safePlanet: Planet | undefined =
    preferredId !== null && preferredId >= 0 ? findPlanetById(level, preferredId) : undefined;
  if (!safePlanet || !isPlanetSolid(safePlanet)) {
    let bestD = Infinity;
    for (const pl of level.planets) {
      if (!isPlanetSolid(pl)) continue;
      const d = Math.hypot(player.x - pl.x, player.y - pl.y);
      if (d < bestD) {
        bestD = d;
        safePlanet = pl;
      }
    }
  }
  if (safePlanet) {
    const playerAngle = Math.atan2(player.y - safePlanet.y, player.x - safePlanet.x) - safePlanet.rotation;
    const pt = pointOnPlanetAtAngle(safePlanet, playerAngle, 96);
    return clampBossToArena(level, pt.x, pt.y);
  }
  return clampBossToArena(level, m.bossHomeX ?? 0, m.bossHomeY ?? 0);
}

function cancelAllBossBeams(level: LevelState): void {
  for (const b of level.beams) {
    if (b.sourceId < 0) {
      b.dead = true;
    }
  }
}

function updateBossOrientation(
  m: Monster,
  desiredNx: number,
  desiredNy: number,
  dt: number,
  turnRate = 6.5
): void {
  const n = normalize(desiredNx, desiredNy);
  const t = Math.min(1, dt * turnRate);
  const blended = normalize(m.nx + (n.x - m.nx) * t, m.ny + (n.y - m.ny) * t);
  m.nx = blended.x;
  m.ny = blended.y;
}

function updateFreeFloatBossMovement(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number,
  bDt: number,
  onAegisPop: () => void,
  onShieldBreak: () => void
): void {
  const m = level.monster;
  const aux = getBossAuxState(m);
  const scaling = getBossDifficultyScaling(level, m);
  const { diff, diffLevel, diffAggro, bossTempo, moveSpeedScale, telegraphScale } = scaling;
  const isP2 = m.bossPhase === 2;
  const bossId = m.bossId ?? 'frost_whale';

  // Ensure home anchor & velocity fields are initialized
  if (m.bossHomeX === undefined) m.bossHomeX = m.x;
  if (m.bossHomeY === undefined) m.bossHomeY = m.y;
  if (m.bossVx === undefined) m.bossVx = 0;
  if (m.bossVy === undefined) m.bossVy = 0;

  // Defeated settlement: smoothly glide to a super-accessible hover point above player's safe planet!
  if (m.vulnerable) {
    const settle = findDefeatedBossSettlePoint(level, player, m);
    const ease = 1 - Math.exp(-3.5 * dt);
    m.x += (settle.x - m.x) * ease;
    m.y += (settle.y - m.y) * ease;
    const clamped = clampBossToArena(level, m.x, m.y);
    m.x = clamped.x;
    m.y = clamped.y;
    m.bossVx = 0;
    m.bossVy = 0;
    m.bossMoveState = 'orbit';
    m.bossTelegraph = 0;
    aux.postBlinkGrace = 0;
    updateBossOrientation(m, 0, -1, dt, 7);
    return;
  }

  const homeX = m.bossHomeX;
  const homeY = m.bossHomeY;

  if (bossId === 'forge_tyrant') {
    // ===== FORGE TYRANT (熔核暴君): Slow Heavy Floating Dreadnought — Imposing Perimeter Cruise, NO Blink! =====
    const cruiseR = 175;
    const cruiseSpeed = 65 * moveSpeedScale;
    const omega = cruiseSpeed / cruiseR;
    if (!aux.initialized) {
      aux.initialized = true;
      const curDx = m.x - homeX;
      const curDy = m.y - homeY;
      m.bossSubAngle = Math.hypot(curDx, curDy) > 10 ? Math.atan2(curDy, curDx) : -Math.PI * 0.5;
    }
    m.bossMoveState = 'orbit';
    m.bossSubAngle = (m.bossSubAngle ?? -Math.PI * 0.5) + omega * bDt;

    const goal = clampBossToArena(
      level,
      homeX + Math.cos(m.bossSubAngle) * cruiseR,
      homeY + Math.sin(m.bossSubAngle) * cruiseR
    );
    const dx = goal.x - m.x;
    const dy = goal.y - m.y;
    const rawVx = dx * 2.5;
    const rawVy = dy * 2.5;
    const rawSpd = Math.hypot(rawVx, rawVy);
    const maxSpd = 68 * moveSpeedScale;
    const desiredVx = rawSpd > maxSpd ? (rawVx / rawSpd) * maxSpd : rawVx;
    const desiredVy = rawSpd > maxSpd ? (rawVy / rawSpd) * maxSpd : rawVy;
    const steer = Math.min(1, bDt * 3.8);
    m.bossVx += (desiredVx - m.bossVx) * steer;
    m.bossVy += (desiredVy - m.bossVy) * steer;
    const curSpd = Math.hypot(m.bossVx, m.bossVy);
    if (curSpd > maxSpd && curSpd > 1e-4) {
      m.bossVx = (m.bossVx / curSpd) * maxSpd;
      m.bossVy = (m.bossVy / curSpd) * maxSpd;
    }
    m.x += m.bossVx * bDt;
    m.y += m.bossVy * bDt;

    if (Math.random() < bDt * 10) {
      spawnParticles(level, m.x, m.y + 10, 1, '#ff6348', 14, 52, 2.5, 5, 'diamond');
    }
    const bankX = clamp(m.bossVx / 260, -0.25, 0.25);
    updateBossOrientation(m, bankX, -1, dt, 4.5);
  } else if (bossId === 'frost_whale') {
    // ===== FROST WHALE (冰冠巨鲸): 2-Beat Perched Attack (3.2-4.2s) -> Telegraphed Reposition Glide! NO Blink! =====
    const perchedDur = clamp((isP2 ? 3.3 : 3.9) / clamp(diffAggro, 0.88, 1.16), 3.0, 4.35);
    if (!aux.initialized || !m.bossMoveState || m.bossMoveState === 'blink_telegraph' || m.bossMoveState === 'stalk') {
      aux.initialized = true;
      m.bossMoveState = 'orbit';
      m.bossMoveTimer = perchedDur;
      if (m.bossTideSign === 0) m.bossTideSign = 1;
    }
    m.bossMoveTimer = (m.bossMoveTimer ?? perchedDur) - bDt;

    if (m.bossMoveState === 'orbit') {
      // Hold steady at current perch with gentle idle hover bob (<= 20 px/s!)
      const bobT = level.timeElapsed * 1.15 + aux.hoverSeed;
      const goal = clampBossToArena(
        level,
        homeX + Math.cos(bobT) * 10,
        homeY + Math.sin(bobT * 1.3) * 8
      );
      const rawVx = (goal.x - m.x) * 2.2;
      const rawVy = (goal.y - m.y) * 2.2;
      const rawSpd = Math.hypot(rawVx, rawVy);
      const maxHoverSpd = 18;
      const desiredVx = rawSpd > maxHoverSpd ? (rawVx / rawSpd) * maxHoverSpd : rawVx;
      const desiredVy = rawSpd > maxHoverSpd ? (rawVy / rawSpd) * maxHoverSpd : rawVy;
      const steer = Math.min(1, bDt * 5.0);
      m.bossVx += (desiredVx - m.bossVx) * steer;
      m.bossVy += (desiredVy - m.bossVy) * steer;
      m.x += m.bossVx * bDt;
      m.y += m.bossVy * bDt;

      if (Math.random() < bDt * 7) {
        spawnParticles(level, m.x, m.y + 8, 1, '#74f2ff', 12, 48, 2, 4.2, 'diamond');
      }
      updateBossOrientation(m, clamp((player.x - m.x) * 0.0005, -0.32, 0.32), -1, dt, 5.2);

      if (m.bossMoveTimer <= 0 && !player.eaten) {
        const nextPerch = pickFreshRepositionPerch(level, m, player, 300, 400, 72);
        m.bossTargetX = nextPerch.x;
        m.bossTargetY = nextPerch.y;
        m.bossMoveState = 'swoop_telegraph';
        const teleDur = clamp(0.95 * telegraphScale, 0.78, 1.18);
        m.bossMoveTimer = teleDur;
        aux.telegraphTotalDur = teleDur;
        m.bossTelegraph = 0.25;
        addFloatingText(level, m.x, m.y - 46, '冰鲸换位!', '#74f2ff', 1.18);
        spawnParticles(level, m.x, m.y, 12, '#74f2ff', 45, 155, 2.5, 5.5, 'diamond');
        cancelAllBossBeams(level);
      }
    } else if (m.bossMoveState === 'swoop_telegraph') {
      const drag = Math.pow(0.04, bDt);
      m.bossVx *= drag;
      m.bossVy *= drag;
      m.x += m.bossVx * bDt;
      m.y += m.bossVy * bDt;

      const totalTele = Math.max(0.25, aux.telegraphTotalDur || 0.95);
      m.bossTelegraph = clamp(1 - Math.max(0, m.bossMoveTimer) / totalTele, 0.2, 1);

      const tx = m.bossTargetX ?? homeX;
      const ty = m.bossTargetY ?? homeY;
      const glideDir = normalize(tx - m.x, ty - m.y);
      updateBossOrientation(m, glideDir.x * 0.6, glideDir.y * 0.55 - 0.55, dt, 8.0);

      if (Math.random() < bDt * 20) {
        const pa = Math.random() * Math.PI * 2;
        spawnParticles(
          level,
          m.x + Math.cos(pa) * 42,
          m.y + Math.sin(pa) * 42,
          1,
          '#c8f6ff',
          30,
          95,
          2.5,
          5.0,
          'diamond'
        );
      }

      if (m.bossMoveTimer <= 0) {
        const dist = Math.hypot(tx - m.x, ty - m.y);
        const glideSpeed = 270 * moveSpeedScale;
        const glideDur = clamp(dist / Math.max(120, glideSpeed), 0.85, 1.55);
        aux.swoopStartX = m.x;
        aux.swoopStartY = m.y;
        aux.swoopElapsed = 0;
        aux.swoopTotalDur = glideDur;
        aux.swoopSparksEmitted = 0;
        m.bossMoveState = 'swoop';
        m.bossMoveTimer = glideDur;
        m.bossTelegraph = 0;
        sfx.shoot('heavy');
        addScreenShake(level, 4.0, 0.14);
        spawnParticles(level, m.x, m.y, 14, '#74f2ff', 55, 190, 3, 6.5, 'diamond');
      }
    } else {
      // Controlled Reposition Glide: smooth ease-in-out to new perch, leaving ONLY light sparse frost shards!
      const tx = m.bossTargetX ?? homeX;
      const ty = m.bossTargetY ?? homeY;
      const prevX = m.x;
      const prevY = m.y;
      aux.swoopElapsed += bDt;
      const u = clamp(aux.swoopElapsed / Math.max(0.05, aux.swoopTotalDur), 0, 1);
      const eased = u * u * (3 - 2 * u);
      const nextPt = clampBossToArena(
        level,
        aux.swoopStartX + (tx - aux.swoopStartX) * eased,
        aux.swoopStartY + (ty - aux.swoopStartY) * eased
      );
      m.x = nextPt.x;
      m.y = nextPt.y;
      if (bDt > 1e-5) {
        m.bossVx = (m.x - prevX) / bDt;
        m.bossVy = (m.y - prevY) / bDt;
      }

      const velDir = normalize(m.bossVx, m.bossVy);
      updateBossOrientation(m, velDir.x * 0.68, velDir.y * 0.65 - 0.45, dt, 9.5);

      // Strictly light sparse frost shards during glide (1-2 on Easy, 2/3 on Normal/Hard, +1 on Hell)
      const shardCap = Math.max(
        1,
        (isP2 ? 3 : 2) + (diffLevel === 'hell' ? 1 : diffLevel === 'easy' ? -1 : 0)
      );
      const nextThreshold = (aux.swoopSparksEmitted + 1) / (shardCap + 1);
      if (aux.swoopSparksEmitted < shardCap && u >= nextThreshold) {
        aux.swoopSparksEmitted += 1;
        const glideAng = Math.atan2(ty - aux.swoopStartY, tx - aux.swoopStartX);
        const side = aux.swoopSparksEmitted % 2 === 0 ? 1 : -1;
        const outAng = glideAng + side * (Math.PI * 0.56);
        const spd = 112;
        spawnEnemyProjectile(level, {
          kind: 'frost_shard',
          x: m.x - velDir.x * 16,
          y: m.y - velDir.y * 16,
          vx: Math.cos(outAng) * spd,
          vy: Math.sin(outAng) * spd,
          radius: 6.5,
          damage: diff.lightDmg,
          life: 2.7,
          maxLife: 2.7,
          gravityFactor: 0,
          homing: 0,
          color: '#74f2ff',
          parryable: true,
          chill: true,
          pattern: 'pulse',
          patternFreq: 4.0,
          patternAmp: 0.75,
          patternPhase: 0,
          baseAngle: outAng,
          baseSpeed: spd,
        });
        spawnParticles(level, m.x, m.y, 4, '#c8f6ff', 28, 100, 2, 4.5, 'diamond');
      }

      if (u >= 1 || m.bossMoveTimer <= 0) {
        m.x = tx;
        m.y = ty;
        m.bossHomeX = tx;
        m.bossHomeY = ty;
        m.bossVx = 0;
        m.bossVy = 0;
        m.bossTideSign = m.bossTideSign >= 0 ? -1 : 1;
        m.bossMoveState = 'orbit';
        m.bossMoveTimer = perchedDur;
        m.bossFireTimer = Math.max(m.bossFireTimer, 0.45);
      }
    }
  } else if (bossId === 'twin_seraphs') {
    // ===== TWIN SERAPHS (双子星灵): 2-Beat Perched Skirmish (2.8-3.6s) -> Swift Reposition Dash! NO Blink! =====
    const subSpeed = (isP2 ? 1.42 : 0.96) * clamp(bossTempo, 0.75, 1.38);
    m.bossSubAngle = (m.bossSubAngle ?? 0) + bDt * subSpeed;
    const sub = m.bossSubAngle;
    const twinOrbitR = 78;
    const solarX = m.x + Math.cos(sub) * twinOrbitR;
    const solarY = m.y + Math.sin(sub) * twinOrbitR;
    const lunarX = m.x + Math.cos(sub + Math.PI) * twinOrbitR;
    const lunarY = m.y + Math.sin(sub + Math.PI) * twinOrbitR;

    if (Math.random() < bDt * 14) {
      spawnParticles(level, solarX, solarY, 1, '#ff9f43', 16, 60, 2, 4, 'diamond');
      spawnParticles(level, lunarX, lunarY, 1, '#c77dff', 16, 60, 2, 4, 'diamond');
    }

    // Dual-core luminous laser tether active while perched (pauses cleanly during reposition dash!)
    const tetherActive =
      m.bossMoveState === 'orbit' &&
      (isP2 || Math.sin(level.timeElapsed * 2.15) > -0.2);
    if (tetherActive) {
      const dxT = lunarX - solarX;
      const dyT = lunarY - solarY;
      const segLen = Math.hypot(dxT, dyT);
      if (segLen > 4) {
        const hit = raycastPlanets(level.planets, solarX, solarY, dxT / segLen, dyT / segLen, segLen, null);
        const endX = hit ? hit.point.x : lunarX;
        const endY = hit ? hit.point.y : lunarY;
        level.tethers.push({
          x1: solarX,
          y1: solarY,
          x2: endX,
          y2: endY,
          color: isP2 ? '#ffd166' : '#ff9f43',
          width: isP2 ? 6.5 : 5.5,
          kind: 'oracle',
        });
        if (
          !player.eaten &&
          player.dashTimer <= 0 &&
          player.invulnTimer <= 0 &&
          player.hazardTickTimer <= 0 &&
          pointToSegmentDist(player.x, player.y, solarX, solarY, endX, endY) < player.radius + 5
        ) {
          damagePlayer(level, player, run, m.x, m.y, diff.mediumDmg, onAegisPop, onShieldBreak);
          player.hazardTickTimer = 0.48;
        }
      }
    }

    const perchedDur = clamp((isP2 ? 2.85 : 3.35) / clamp(diffAggro, 0.88, 1.16), 2.55, 3.85);
    if (!aux.initialized || !m.bossMoveState || m.bossMoveState === 'blink_telegraph' || m.bossMoveState === 'stalk') {
      aux.initialized = true;
      m.bossMoveState = 'orbit';
      m.bossMoveTimer = perchedDur;
      if (m.bossTideSign === 0) m.bossTideSign = 1;
    }
    m.bossMoveTimer = (m.bossMoveTimer ?? perchedDur) - bDt;

    if (m.bossMoveState === 'orbit') {
      // Steady perched skirmish hover at current flank perch (<= 18 px/s!)
      const bobT = level.timeElapsed * 1.3 + aux.hoverSeed;
      const goal = clampBossToArena(
        level,
        homeX + Math.cos(bobT) * 9,
        homeY + Math.sin(bobT * 1.4) * 7
      );
      const rawVx = (goal.x - m.x) * 2.4;
      const rawVy = (goal.y - m.y) * 2.4;
      const rawSpd = Math.hypot(rawVx, rawVy);
      const maxHoverSpd = 16;
      const desiredVx = rawSpd > maxHoverSpd ? (rawVx / rawSpd) * maxHoverSpd : rawVx;
      const desiredVy = rawSpd > maxHoverSpd ? (rawVy / rawSpd) * maxHoverSpd : rawVy;
      const steer = Math.min(1, bDt * 5.2);
      m.bossVx += (desiredVx - m.bossVx) * steer;
      m.bossVy += (desiredVy - m.bossVy) * steer;
      m.x += m.bossVx * bDt;
      m.y += m.bossVy * bDt;

      updateBossOrientation(m, clamp((player.x - m.x) * 0.0005, -0.34, 0.34), -1, dt, 6.2);

      if (m.bossMoveTimer <= 0 && !player.eaten) {
        const nextPerch = pickFreshRepositionPerch(level, m, player, 270, 360, 70);
        m.bossTargetX = nextPerch.x;
        m.bossTargetY = nextPerch.y;
        m.bossMoveState = 'swoop_telegraph';
        const teleDur = clamp(0.78 * telegraphScale, 0.64, 0.98);
        m.bossMoveTimer = teleDur;
        aux.telegraphTotalDur = teleDur;
        m.bossTelegraph = 0.25;
        addFloatingText(level, m.x, m.y - 46, '双星掠位!', '#ffd166', 1.15);
        spawnParticles(level, nextPerch.x, nextPerch.y, 10, '#ffd166', 30, 115, 2.2, 5, 'diamond');
        cancelAllBossBeams(level);
      }
    } else if (m.bossMoveState === 'swoop_telegraph') {
      const drag = Math.pow(0.04, bDt);
      m.bossVx *= drag;
      m.bossVy *= drag;
      m.x += m.bossVx * bDt;
      m.y += m.bossVy * bDt;

      const totalTele = Math.max(0.25, aux.telegraphTotalDur || 0.78);
      m.bossTelegraph = clamp(1 - Math.max(0, m.bossMoveTimer) / totalTele, 0.22, 1);

      const tx = m.bossTargetX ?? homeX;
      const ty = m.bossTargetY ?? homeY;
      if (Math.random() < bDt * 18) {
        spawnParticles(level, m.x, m.y, 1, '#ff9f43', 22, 85, 2, 4.5, 'diamond');
        spawnParticles(level, tx, ty, 1, '#ffd166', 22, 85, 2, 4.5, 'diamond');
      }
      updateBossOrientation(m, clamp((tx - m.x) * 0.0014, -0.42, 0.42), -1, dt, 7.5);

      if (m.bossMoveTimer <= 0) {
        const dist = Math.hypot(tx - m.x, ty - m.y);
        const dashSpeed = 305 * moveSpeedScale;
        const dashDur = clamp(dist / Math.max(140, dashSpeed), 0.7, 1.38);
        aux.swoopStartX = m.x;
        aux.swoopStartY = m.y;
        aux.swoopElapsed = 0;
        aux.swoopTotalDur = dashDur;
        aux.swoopSparksEmitted = 0;
        m.bossMoveState = 'swoop';
        m.bossMoveTimer = dashDur;
        m.bossTelegraph = 0;
        sfx.shoot('pulse');
        spawnParticles(level, m.x, m.y, 14, '#ffd166', 50, 175, 2.5, 6, 'diamond');
      }
    } else {
      // Swift Reposition Dash: smooth glide to new perch with ONLY 2 light trailing star sparks (zero dense spam!)
      const tx = m.bossTargetX ?? homeX;
      const ty = m.bossTargetY ?? homeY;
      const prevX = m.x;
      const prevY = m.y;
      aux.swoopElapsed += bDt;
      const u = clamp(aux.swoopElapsed / Math.max(0.05, aux.swoopTotalDur), 0, 1);
      const eased = u * u * (3 - 2 * u);
      const nextPt = clampBossToArena(
        level,
        aux.swoopStartX + (tx - aux.swoopStartX) * eased,
        aux.swoopStartY + (ty - aux.swoopStartY) * eased
      );
      m.x = nextPt.x;
      m.y = nextPt.y;
      if (bDt > 1e-5) {
        m.bossVx = (m.x - prevX) / bDt;
        m.bossVy = (m.y - prevY) / bDt;
      }

      const velDir = normalize(m.bossVx, m.bossVy);
      updateBossOrientation(m, velDir.x * 0.65, velDir.y * 0.55 - 0.5, dt, 10);

      // Strictly 2 light trailing star sparks (at 35% and 70% dash progress)
      const sparkThresholds = [0.35, 0.7];
      if (aux.swoopSparksEmitted < 2 && u >= sparkThresholds[aux.swoopSparksEmitted]) {
        const sparkIdx = aux.swoopSparksEmitted;
        aux.swoopSparksEmitted += 1;
        const aimP = Math.atan2(player.y - m.y, player.x - m.x) + (sparkIdx === 0 ? -0.18 : 0.18);
        const spd = 152;
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: m.x,
          y: m.y,
          vx: Math.cos(aimP) * spd,
          vy: Math.sin(aimP) * spd,
          radius: 6,
          damage: diff.lightDmg,
          life: 2.5,
          maxLife: 2.5,
          gravityFactor: 0,
          homing: 0,
          color: sparkIdx === 0 ? '#ff9f43' : '#c77dff',
          parryable: true,
        });
        spawnParticles(level, m.x, m.y, 5, '#ffd166', 30, 105, 2, 4.5, 'diamond');
      }

      if (u >= 1 || m.bossMoveTimer <= 0) {
        m.x = tx;
        m.y = ty;
        m.bossHomeX = tx;
        m.bossHomeY = ty;
        m.bossVx = 0;
        m.bossVy = 0;
        m.bossTideSign = m.bossTideSign >= 0 ? -1 : 1;
        m.bossMoveState = 'orbit';
        m.bossMoveTimer = perchedDur;
        m.bossFireTimer = Math.max(m.bossFireTimer, 0.45);
      }
    }
  } else {
    // ===== VOID GOD (噬星古神): Slow Ominous Drift (~50 * moveSpeedScale px/s) + ONLY Boss With Telegraphed Blink! =====
    const blinkCadence = clamp((isP2 ? 5.1 : 6.0) / clamp(diffAggro, 0.85, 1.2), 4.2, 6.8);
    if (m.bossTideSign === 0) m.bossTideSign = 1;
    if (!aux.initialized || !m.bossMoveState || m.bossMoveState === 'orbit' || m.bossMoveState === 'swoop' || m.bossMoveState === 'swoop_telegraph') {
      aux.initialized = true;
      m.bossMoveState = 'stalk';
      m.bossMoveTimer = clamp(blinkCadence * 0.82, 3.6, 5.6);
    }
    m.bossMoveTimer = (m.bossMoveTimer ?? blinkCadence) - bDt;

    // Measured Void Gravity-Tide Pull / Push Waves
    const tidePeriod = clamp((isP2 ? 3.3 : 4.25) / clamp(bossTempo, 0.78, 1.38), 2.4, 5.2);
    m.bossSubAngle = (m.bossSubAngle ?? 0) + bDt;
    if (m.bossSubAngle >= tidePeriod) {
      m.bossSubAngle = 0;
      m.bossTideSign = -m.bossTideSign;
      const tideColor = m.bossTideSign > 0 ? '#c77dff' : '#ff4d6d';
      level.slashes.push({
        x: m.x,
        y: m.y,
        radius: 22,
        maxRadius: 250,
        timer: 0.42,
        duration: 0.42,
        color: tideColor,
        kind: 'nova',
      });
      addFloatingText(
        level,
        m.x,
        m.y - 46,
        m.bossTideSign > 0 ? '引力潮汐 · 吸!' : '引力潮汐 · 斥!',
        tideColor,
        1.15
      );
      if (isP2 && aux.postBlinkGrace <= 0) {
        const rippleCount = scaleBulletCount(4, scaling.densityScale * 0.84, 3, 6);
        for (let i = 0; i < rippleCount; i++) {
          const oa = m.bossPhaseAngle + (i / rippleCount) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: m.x + Math.cos(oa) * (m.radius + 12),
            y: m.y + Math.sin(oa) * (m.radius + 12),
            vx: Math.cos(oa) * 142,
            vy: Math.sin(oa) * 142,
            radius: 6.5,
            damage: diff.lightDmg,
            life: 3.0,
            maxLife: 3.0,
            gravityFactor: 0,
            homing: 0,
            color: tideColor,
            parryable: true,
            pattern: 'spiral',
            patternFreq: 0.65 * m.bossTideSign,
            patternAmp: 0.82,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 142,
          });
        }
      }
    }

    if (!player.grounded && !player.eaten && player.dashTimer <= 0) {
      const toVoid = normalize(m.x - player.x, m.y - player.y);
      const tidePull = (isP2 ? 105 : 80) * diffAggro;
      player.vx += toVoid.x * tidePull * m.bossTideSign * bDt;
      player.vy += toVoid.y * tidePull * m.bossTideSign * bDt;
    }

    if (m.bossMoveState === 'stalk') {
      // Strictly slow, ominous drift (~50 * moveSpeedScale px/s) gradually stalking player!
      const toPlayer = normalize(player.x - m.x, player.y - m.y);
      const perpX = -toPlayer.y;
      const perpY = toPlayer.x;
      const sway = Math.sin(m.bossPhaseAngle * 0.85) * 65;
      const goal = clampBossToArena(
        level,
        player.x - toPlayer.x * 235 + perpX * sway,
        player.y - toPlayer.y * 235 + perpY * sway
      );
      const rawVx = (goal.x - m.x) * 1.6;
      const rawVy = (goal.y - m.y) * 1.6;
      const rawSpd = Math.hypot(rawVx, rawVy);
      const maxSpd = 52 * moveSpeedScale;
      const desiredVx = rawSpd > maxSpd ? (rawVx / rawSpd) * maxSpd : rawVx;
      const desiredVy = rawSpd > maxSpd ? (rawVy / rawSpd) * maxSpd : rawVy;
      const steer = Math.min(1, bDt * 3.0);
      m.bossVx += (desiredVx - m.bossVx) * steer;
      m.bossVy += (desiredVy - m.bossVy) * steer;
      const curSpd = Math.hypot(m.bossVx, m.bossVy);
      if (curSpd > maxSpd && curSpd > 1e-4) {
        m.bossVx = (m.bossVx / curSpd) * maxSpd;
        m.bossVy = (m.bossVy / curSpd) * maxSpd;
      }
      m.x += m.bossVx * bDt;
      m.y += m.bossVy * bDt;

      if (Math.random() < bDt * 9) {
        spawnParticles(level, m.x, m.y, 1, '#c77dff', 16, 62, 2, 4.5, 'diamond');
      }
      updateBossOrientation(m, clamp(m.bossVx / 260 + toPlayer.x * 0.18, -0.35, 0.35), -1, dt, 4.8);

      if (m.bossMoveTimer <= 0 && !player.eaten) {
        const curAng = Math.atan2(m.y - player.y, m.x - player.x);
        const ambushAng = curAng + (m.bossTideSign >= 0 ? 1.85 : -1.85);
        const ambushPt = pickClearFlankPoint(level, player.x, player.y, ambushAng, 255, 74);
        m.bossTargetX = ambushPt.x;
        m.bossTargetY = ambushPt.y;
        m.bossMoveState = 'blink_telegraph';
        const teleDur = clamp((isP2 ? 0.95 : 1.12) * telegraphScale, 0.82, 1.38);
        m.bossMoveTimer = teleDur;
        aux.telegraphTotalDur = teleDur;
        m.bossTelegraph = 0.25;
        addFloatingText(level, m.x, m.y - 46, '虚空相移!', '#c77dff', 1.2);
        spawnParticles(level, ambushPt.x, ambushPt.y, 12, '#ff3ea5', 35, 130, 2.5, 5.5, 'diamond');
        cancelAllBossBeams(level);
      }
    } else {
      // 'blink_telegraph': clear warp reticle warning (~0.95-1.15s), clean blink + 0.55s post-blink grace!
      const drag = Math.pow(0.06, bDt);
      m.bossVx *= drag;
      m.bossVy *= drag;
      m.x += m.bossVx * bDt;
      m.y += m.bossVy * bDt;
      const totalTele = Math.max(0.25, aux.telegraphTotalDur || 1.05);
      m.bossTelegraph = clamp(1 - Math.max(0, m.bossMoveTimer) / totalTele, 0.25, 1);

      const tx = m.bossTargetX ?? homeX;
      const ty = m.bossTargetY ?? homeY;
      if (Math.random() < bDt * 20) {
        spawnParticles(level, m.x, m.y, 1, '#c77dff', 25, 90, 2, 5, 'diamond');
        spawnParticles(level, tx, ty, 1, '#ff3ea5', 25, 90, 2, 5, 'diamond');
      }

      if (m.bossMoveTimer <= 0) {
        const oldX = m.x;
        const oldY = m.y;

        // Departure micro-blackhole vortex safely at old departure spot!
        const bhClamped = clampBossToArena(level, oldX, oldY);
        level.blackHoles.push({
          id: nextCombatId(),
          fromPlayer: false,
          x: bhClamped.x,
          y: bhClamped.y,
          vx: 0,
          vy: 0,
          radius: 19,
          pullRadius: isP2 ? 180 : 155,
          timer: isP2 ? 2.15 : 1.85,
          maxTimer: isP2 ? 2.15 : 1.85,
          damage: diff.heavyDmg,
          overloaded: false,
          dead: false,
        });

        // Clean telegraphed blink to target vantage point
        m.x = tx;
        m.y = ty;
        m.bossVx = 0;
        m.bossVy = 0;
        m.bossTelegraph = 0;
        m.bossMoveState = 'stalk';
        m.bossMoveTimer = blinkCadence;
        // 0.55s post-blink firing grace window so player is NEVER insta-hit on arrival!
        aux.postBlinkGrace = 0.55;
        m.bossFireTimer = Math.max(m.bossFireTimer, 0.55);

        level.slashes.push({
          x: m.x,
          y: m.y,
          radius: 20,
          maxRadius: 145,
          timer: 0.36,
          duration: 0.36,
          color: '#ff3ea5',
          kind: 'nova',
        });
        spawnParticles(level, m.x, m.y, 20, '#c77dff', 65, 220, 3, 6.5, 'diamond');
        sfx.shoot('blackhole');
      }
    }
  }

  // Softly clamp final roaming coordinates inside arena bounds so boss NEVER drifts off-map!
  const finalPos = clampBossToArena(level, m.x, m.y);
  m.x = finalPos.x;
  m.y = finalPos.y;
}

function fireBossPattern(level: LevelState, player: PlayerState): void {
  const m = level.monster;
  const freeFloat = isBossFreeFloat(m);
  const monsterPlanet = m.planetId >= 0 ? findPlanetById(level, m.planetId) : undefined;
  if (!freeFloat && !monsterPlanet) return;

  const scaling = getBossDifficultyScaling(level, m);
  const { diff, bossTempo, densityScale } = scaling;
  const isP2 = m.bossPhase === 2;
  const pattern = ((m.bossPatternIndex % 3) + 3) % 3;
  const originX = freeFloat ? m.x : monsterPlanet!.x;
  const originY = freeFloat ? m.y : monsterPlanet!.y;
  const aimToPlayer = Math.atan2(player.y - originY, player.x - originX);
  const spawnR = freeFloat ? m.radius + 16 : planetOuterRadius(monsterPlanet!) + 20;
  const bossRim = freeFloat
    ? m.radius + 6
    : (monsterPlanet!.shape === 'circle' ? monsterPlanet!.radius : planetOuterRadius(monsterPlanet!)) + 4;
  const bossId = m.bossId ?? 'glutton_prime';

  const spawnBossBeam = (
    angle: number,
    sweepSpeed: number,
    length: number,
    width: number,
    telegraphDur: number,
    color: string,
    sourceId = -1,
    beamOriginX?: number,
    beamOriginY?: number
  ): void => {
    spawnBossBeamHelper(
      level,
      originX,
      originY,
      bossRim,
      scaling,
      angle,
      sweepSpeed,
      length,
      width,
      telegraphDur,
      color,
      sourceId,
      beamOriginX,
      beamOriginY
    );
  };

  if (bossId === 'glutton_prime') {
    // Stationary High-Threat Fortress 1: Glutton Prime (~1.22x density + radial spiral candy fans + inhale/spit + mini-slimes)
    const gluttonDensity = densityScale * 1.22;
    if (pattern === 0) {
      // Pattern 0: Unmistakable Inhale Gravity Suction <-> Explosive Spit Shockwave Cycle + Dense Spiral Candy Ring!
      m.bossSubAngle = isP2 ? 2.55 : 2.15;
      m.bossTideSign = m.bossTideSign >= 0 ? -1 : 1;
      const isInhale = m.bossTideSign >= 0;
      const vortexColor = isInhale ? '#c77dff' : '#ff9f43';
      level.slashes.push({
        x: originX,
        y: originY,
        radius: 26,
        maxRadius: isInhale ? 340 : 380,
        timer: 0.45,
        duration: 0.45,
        color: vortexColor,
        kind: 'nova',
      });
      addFloatingText(level, m.x, m.y - 46, isInhale ? '引力吞吸!' : '暴食爆吐!', vortexColor, 1.28);

      const orbCount = scaleBulletCount(isP2 ? 12 : 9, gluttonDensity, 7, 26);
      for (let i = 0; i < orbCount; i++) {
        const oa = m.bossPhaseAngle + (i / orbCount) * Math.PI * 2;
        const spinSign = isP2 ? (i % 2 === 0 ? 1 : -1) : isInhale ? 1 : -1;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * (isInhale ? 142 : 176),
          vy: Math.sin(oa) * (isInhale ? 142 : 176),
          radius: 8,
          damage: diff.heavyDmg,
          life: 3.6,
          maxLife: 3.6,
          gravityFactor: 0,
          homing: 0,
          color: i % 3 === 0 ? '#ff6b81' : i % 3 === 1 ? '#ff9f43' : '#c77dff',
          parryable: true,
          pattern: isInhale ? 'spiral' : 'pulse',
          patternFreq: isInhale ? spinSign * (isP2 ? 0.72 : 0.56) : 4.6,
          patternAmp: 0.85,
          patternPhase: i * 0.4,
          baseAngle: oa,
          baseSpeed: isInhale ? 142 : 176,
        });
      }

      // On Explosive Spit (or in P2), spit bouncy mini-slimes onto outer planets!
      const slimeCap = isP2 ? 4 : 3;
      if ((!isInhale || isP2) && level.enemies.filter((e) => !e.dead).length < slimeCap) {
        const outerPlanets = level.planets.filter((p) => p.id !== m.planetId && isPlanetSolid(p));
        if (outerPlanets.length > 0) {
          const picked = outerPlanets[Math.floor(Math.abs(m.bossPhaseAngle * 7)) % outerPlanets.length];
          spawnMiniSlimeForBoss(level, picked.id, Math.random() * Math.PI * 2);
          spawnParticles(level, picked.x, picked.y, 10, '#ff6b81', 40, 140, 2.5, 5.5);
        }
      }
      if (isP2) {
        for (const side of [-1, 1]) {
          const oa = aimToPlayer + side * 0.55;
          spawnEnemyProjectile(level, {
            kind: 'boss_orb',
            x: originX + Math.cos(oa) * spawnR,
            y: originY + Math.sin(oa) * spawnR,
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
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.9 : 2.35;
    } else if (pattern === 1) {
      // Pattern 1: Dense Radial Spiral Candy Fan + Double-Helix Sugar Ribbons!
      const candyRing = scaleBulletCount(isP2 ? 14 : 10, gluttonDensity, 8, 28);
      for (let i = 0; i < candyRing; i++) {
        const oa = m.bossPhaseAngle + (i / candyRing) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 158,
          vy: Math.sin(oa) * 158,
          radius: 7,
          damage: diff.lightDmg,
          life: 3.25,
          maxLife: 3.25,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#ff6b81' : '#ffd166',
          parryable: true,
          pattern: 'spiral',
          patternFreq: (i % 2 === 0 ? 1 : -1) * 0.52,
          patternAmp: 0.85,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: 158,
        });
      }
      const pairCount = scaleBulletCount(isP2 ? 3 : 2, gluttonDensity, 2, 6);
      for (let i = 0; i < pairCount; i++) {
        const offset = (i - (pairCount - 1) / 2) * 0.42;
        const oa = aimToPlayer + offset;
        for (const [idx, ph] of [0, Math.PI].entries()) {
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: originX + Math.cos(oa) * spawnR,
            y: originY + Math.sin(oa) * spawnR,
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
            patternAmp: 122,
            patternPhase: ph,
            baseAngle: oa,
            baseSpeed: 182,
          });
        }
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.8 : 2.25;
    } else {
      // Pattern 2: Bouncy Candy-Acid Mortar Volleys + Spiral Candy Fan + Mini-Slime Toss!
      const count = scaleBulletCount(isP2 ? 6 : 5, gluttonDensity, 4, 12);
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * (isP2 ? 0.34 : 0.4);
        const oa = aimToPlayer + offset;
        const spd = 238 + (i % 2) * 38;
        spawnEnemyProjectile(level, {
          kind: 'mortar',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * spd,
          vy: Math.sin(oa) * spd,
          radius: 8.5,
          damage: diff.heavyDmg,
          life: 2.9,
          maxLife: 2.9,
          gravityFactor: 0.62,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
      }
      const fanCount = scaleBulletCount(isP2 ? 8 : 6, gluttonDensity, 5, 16);
      for (let i = 0; i < fanCount; i++) {
        const oa = m.bossPhaseAngle + (i / fanCount) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 150,
          vy: Math.sin(oa) * 150,
          radius: 6.8,
          damage: diff.lightDmg,
          life: 3.1,
          maxLife: 3.1,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#ff6b81' : '#c77dff',
          parryable: true,
          pattern: 'pulse',
          patternFreq: 4.5,
          patternPhase: i * 0.45,
          baseAngle: oa,
          baseSpeed: 150,
        });
      }
      if (level.enemies.filter((e) => !e.dead).length < (isP2 ? 4 : 2)) {
        const outer = level.planets.find((p) => p.id !== m.planetId && isPlanetSolid(p));
        if (outer) {
          spawnMiniSlimeForBoss(level, outer.id, Math.random() * Math.PI * 2);
        }
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 1.85 : 2.3;
    }
  } else if (bossId === 'frost_whale') {
    // Pause-Then-Reposition Mover 1: Frost Whale (~0.74x stationary density — clean, focused frost patterns!)
    const whaleDensity = densityScale * 0.74;
    if (pattern === 0) {
      // Pattern 0: Clean Sine-Wave Icicle Fan aimed toward player!
      const icicleCount = scaleBulletCount(isP2 ? 6 : 5, whaleDensity, 2, 10);
      for (let i = 0; i < icicleCount; i++) {
        const spread =
          icicleCount === 1 ? 0 : (i - (icicleCount - 1) / 2) * (isP2 ? 0.24 : 0.28);
        const oa = aimToPlayer + spread;
        spawnEnemyProjectile(level, {
          kind: 'frost_shard',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 184,
          vy: Math.sin(oa) * 184,
          radius: 7,
          damage: diff.lightDmg,
          life: 3.2,
          maxLife: 3.2,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#74f2ff' : ENEMY_DANGER_RED,
          parryable: true,
          chill: true,
          pattern: 'sine',
          patternFreq: 5.4,
          patternAmp: 102,
          patternPhase: i * 0.7,
          baseAngle: oa,
          baseSpeed: 184,
        });
      }
      const petalCount = scaleBulletCount(isP2 ? 6 : 4, whaleDensity, 2, 9);
      for (let i = 0; i < petalCount; i++) {
        const oa = m.bossPhaseAngle + (i / petalCount) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'frost_shard',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 150,
          vy: Math.sin(oa) * 150,
          radius: 6.5,
          damage: diff.lightDmg,
          life: 3.1,
          maxLife: 3.1,
          gravityFactor: 0,
          homing: 0,
          color: '#c8f6ff',
          parryable: true,
          chill: true,
          pattern: 'pulse',
          patternFreq: 4.2,
          patternPhase: (i % 2) * Math.PI * 0.5,
          baseAngle: oa,
          baseSpeed: 150,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.95 : 2.35;
    } else if (pattern === 1) {
      // Pattern 1: Clean Sweeping Frost Beam (P1: 2 opposite beams; P2: 3-way sweep!)
      const beamCount = isP2 ? 3 : 2;
      m.bossTideSign = m.bossTideSign >= 0 ? -1 : 1;
      const sweepSpeed = (isP2 ? 0.5 : 0.4) * m.bossTideSign;
      const baseA = aimToPlayer + 0.54;
      for (let i = 0; i < beamCount; i++) {
        spawnBossBeam(
          baseA + (i / beamCount) * Math.PI * 2,
          sweepSpeed,
          640,
          15,
          1.02,
          ENEMY_DANGER_RED
        );
      }
      m.bossFireTimer = isP2 ? 2.45 : 2.85;
    } else {
      // Pattern 2: Permafrost Planet Freeze + Moderate Cryo-Spiral Ring!
      const outerSolid = level.planets.filter((p) => p.id !== m.planetId && isPlanetSolid(p));
      const freezeCount = Math.min(outerSolid.length, isP2 ? 2 : 1);
      const startIdx = Math.floor(Math.abs(m.bossPhaseAngle) * 3) % Math.max(1, outerSolid.length);
      for (let i = 0; i < freezeCount; i++) {
        const targetPl = outerSolid[(startIdx + i) % outerSolid.length];
        targetPl.frozenOverlayTimer = Math.max(targetPl.frozenOverlayTimer, isP2 ? 5.0 : 3.8);
        spawnParticles(level, targetPl.x, targetPl.y, 12, '#74f2ff', 50, 175, 3, 6, 'diamond');
      }
      const spiralCount = scaleBulletCount(isP2 ? 8 : 6, whaleDensity, 3, 12);
      for (let i = 0; i < spiralCount; i++) {
        const oa = m.bossPhaseAngle + (i / spiralCount) * Math.PI * 2;
        const spinSign = i % 2 === 0 ? 1 : -1;
        spawnEnemyProjectile(level, {
          kind: 'frost_shard',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 164,
          vy: Math.sin(oa) * 164,
          radius: 7,
          damage: diff.mediumDmg,
          life: 3.25,
          maxLife: 3.25,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? ENEMY_DANGER_RED : '#74f2ff',
          parryable: true,
          chill: true,
          pattern: 'spiral',
          patternFreq: spinSign * (isP2 ? 0.66 : 0.5),
          patternAmp: 0.82,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: 164,
        });
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 2.0 : 2.4;
    }
  } else if (bossId === 'forge_tyrant') {
    // Slow Heavy Floating Dreadnought: Forge Tyrant (~0.92x density — live-originating furnace beams + mortars + scythes)
    const forgeDensity = densityScale * 0.92;
    if (pattern === 0) {
      // Pattern 0: Rhythmic Rotating Furnace Laser Beams originating live from (m.x, m.y) + gap gear-shots!
      const beamCount = isP2 ? 4 : 3;
      const sweepRate = isP2 ? 0.52 : 0.36;
      const totalGears = scaleBulletCount(isP2 ? 6 : 4, forgeDensity, 3, 12);
      for (let i = 0; i < beamCount; i++) {
        const ba = m.bossPhaseAngle + (i / beamCount) * Math.PI * 2;
        spawnBossBeam(ba, sweepRate, 660, isP2 ? 17 : 15, 1.04, ENEMY_DANGER_RED);
      }
      for (let g = 0; g < totalGears; g++) {
        const oa = m.bossPhaseAngle + ((g + 0.5) / totalGears) * Math.PI * 2;
        const spd = 152 + (g % 2) * 22;
        spawnEnemyProjectile(level, {
          kind: 'gear_shot',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * spd,
          vy: Math.sin(oa) * spd,
          radius: 8,
          damage: diff.mediumDmg,
          life: 3.4,
          maxLife: 3.4,
          gravityFactor: 0,
          homing: 0,
          color: g % 2 === 0 ? ENEMY_HAZARD_ORANGE : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'spiral',
          patternFreq: 0.62,
          patternAmp: 0.88,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: spd,
        });
      }
      addFloatingText(level, m.x, m.y - 46, '熔炉光轮!', '#ff9f43', 1.2);
      m.bossFireTimer = isP2 ? 2.4 : 2.75;
    } else if (pattern === 1) {
      // Pattern 1: Player-Targeted Molten Mortar Volleys + Molten Warning + Surface Shockwave!
      const candidates = level.planets.filter(
        (p) => p.id !== m.planetId && p.orbitParentId === null && isPlanetSolid(p)
      );
      const eruptCount = Math.min(candidates.length, isP2 ? 2 : 1);
      const startIdx = Math.floor(Math.abs(m.bossPhaseAngle) * 2) % Math.max(1, candidates.length);
      for (let i = 0; i < eruptCount; i++) {
        const pl = candidates[(startIdx + i) % candidates.length];
        pl.moltenState = 'warning';
        pl.moltenTimer = 0;
        spawnParticles(level, pl.x, pl.y, 12, '#ff6348', 50, 180, 3, 6.5, 'diamond');
      }

      const playerPl =
        player.planetId !== null && player.planetId !== m.planetId
          ? findPlanetById(level, player.planetId)
          : undefined;
      if (playerPl && isPlanetSolid(playerPl)) {
        const impactAngle = Math.atan2(originY - playerPl.y, originX - playerPl.x) - playerPl.rotation;
        spawnSurfaceWaves(
          level,
          playerPl.id,
          impactAngle,
          diff.heavyDmg,
          isP2 ? 2.4 : 2.0,
          ENEMY_DANGER_RED,
          false,
          (isP2 ? 2.35 : 1.95) * clamp(bossTempo, 0.78, 1.32)
        );
      }

      const mortarCount = scaleBulletCount(isP2 ? 5 : 4, forgeDensity, 3, 9);
      const distP = Math.hypot(player.x - originX, player.y - originY);
      const baseSpd = clamp(distP * 0.74, 225, 315);
      for (let i = 0; i < mortarCount; i++) {
        const offset = mortarCount === 1 ? 0 : (i - (mortarCount - 1) / 2) * (isP2 ? 0.26 : 0.32);
        const oa = aimToPlayer + offset;
        const spd = baseSpd + (i % 2) * 26;
        spawnEnemyProjectile(level, {
          kind: 'mortar',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * spd,
          vy: Math.sin(oa) * spd,
          radius: 8.5,
          damage: diff.heavyDmg,
          life: 2.9,
          maxLife: 2.9,
          gravityFactor: 0.56,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
        });
      }
      addFloatingText(level, m.x, m.y - 44, '熔核齐射!', '#ff6348', 1.2);
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 2.0 : 2.45;
    } else {
      // Pattern 2: Medium-Density Converging Forge Scythe Waves + Accelerating Ember Bolts + Repair Bee!
      const pairCount = scaleBulletCount(isP2 ? 3 : 2, forgeDensity, 1, 5);
      for (let pIdx = 0; pIdx < pairCount; pIdx++) {
        const spreadAngle = 0.42 + pIdx * 0.24;
        const spd = 200 - pIdx * 14;
        for (const side of [-1, 1]) {
          const oa = aimToPlayer + side * spreadAngle;
          spawnEnemyProjectile(level, {
            kind: 'gear_shot',
            x: originX + Math.cos(oa) * spawnR,
            y: originY + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * spd,
            vy: Math.sin(oa) * spd,
            radius: 8,
            damage: diff.mediumDmg,
            life: 3.15,
            maxLife: 3.15,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
            pattern: 'curve',
            patternAmp: -side * 1.26,
            patternFreq: 1.25,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: spd,
          });
        }
      }
      const lanceCount = scaleBulletCount(isP2 ? 5 : 3, forgeDensity, 2, 8);
      for (let i = 0; i < lanceCount; i++) {
        const spread = lanceCount === 1 ? 0 : (i - (lanceCount - 1) / 2) * 0.26;
        const oa = aimToPlayer + spread;
        spawnEnemyProjectile(level, {
          kind: 'gear_shot',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 206,
          vy: Math.sin(oa) * 206,
          radius: 7.2,
          damage: diff.mediumDmg,
          life: 2.95,
          maxLife: 2.95,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
          pattern: 'accel',
          patternFreq: 1.0,
          patternPhase: (i % 3) * 0.16,
          baseAngle: oa,
          baseSpeed: 206,
        });
      }
      const activeBees = level.enemies.filter((e) => !e.dead && e.kind === 'repair_bee').length;
      if (activeBees < 2) {
        const beeAngle = m.bossPhaseAngle + (activeBees === 0 ? 0.6 : -2.2);
        spawnRepairBeeForBoss(
          level,
          originX + Math.cos(beeAngle) * 165,
          originY + Math.sin(beeAngle) * 165
        );
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 2.0 : 2.45;
    }
  } else if (bossId === 'twin_seraphs') {
    // Pause-Then-Reposition Mover 2: Twin Seraphs (~0.66x stationary density — lightest, precision-focused!)
    const seraphDensity = densityScale * 0.66;
    const sub = m.bossSubAngle ?? 0;
    const twinOrbitR = freeFloat ? 78 : 125;
    const solarX = originX + Math.cos(sub) * twinOrbitR;
    const solarY = originY + Math.sin(sub) * twinOrbitR;
    const lunarX = originX + Math.cos(sub + Math.PI) * twinOrbitR;
    const lunarY = originY + Math.sin(sub + Math.PI) * twinOrbitR;

    if (pattern === 0) {
      // Pattern 0: Clean Twin Rotating Seraphic Beams (+ 2 precision star-lances in P2, NO dense flower spam!)
      const rotRate = isP2 ? 1.15 : 0.8;
      spawnBossBeam(sub, rotRate, 620, isP2 ? 15 : 13, 1.0, '#ff9f43', -2, solarX, solarY);
      spawnBossBeam(sub + Math.PI, rotRate, 620, isP2 ? 15 : 13, 1.0, ENEMY_DANGER_RED, -3, lunarX, lunarY);
      if (isP2) {
        for (const em of [
          { x: solarX, y: solarY, col: '#ffd166' },
          { x: lunarX, y: lunarY, col: '#c77dff' },
        ]) {
          const oa = Math.atan2(player.y - em.y, player.x - em.x);
          spawnEnemyProjectile(level, {
            kind: 'sniper_shot',
            x: em.x + Math.cos(oa) * 12,
            y: em.y + Math.sin(oa) * 12,
            vx: Math.cos(oa) * 208,
            vy: Math.sin(oa) * 208,
            radius: 6.5,
            damage: diff.mediumDmg,
            life: 2.8,
            maxLife: 2.8,
            gravityFactor: 0,
            homing: 0,
            color: em.col,
            parryable: true,
            pattern: 'accel',
            patternFreq: 1.05,
            patternPhase: 0.2,
            baseAngle: oa,
            baseSpeed: 208,
          });
        }
      }
      m.bossFireTimer = isP2 ? 2.45 : 2.85;
    } else if (pattern === 1) {
      // Pattern 1: Light Precision Twin-Helix Starlight Ribbons!
      const solarAim = Math.atan2(player.y - solarY, player.x - solarX);
      const lunarAim = Math.atan2(player.y - lunarY, player.x - lunarX);
      const strands = scaleBulletCount(isP2 ? 3 : 2, seraphDensity, 1, 4);
      for (let idx = 0; idx < strands; idx++) {
        const ph = (idx / Math.max(1, strands)) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: solarX,
          y: solarY,
          vx: Math.cos(solarAim) * 190,
          vy: Math.sin(solarAim) * 190,
          radius: 6.8,
          damage: diff.mediumDmg,
          life: 3.1,
          maxLife: 3.1,
          gravityFactor: 0,
          homing: 0,
          color: idx % 2 === 0 ? '#ff9f43' : '#ffd166',
          parryable: true,
          pattern: 'sine',
          patternFreq: 6.0,
          patternAmp: 108,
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
          radius: 6.8,
          damage: diff.mediumDmg,
          life: 3.1,
          maxLife: 3.1,
          gravityFactor: 0,
          homing: 0,
          color: idx % 2 === 0 ? '#c77dff' : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'sine',
          patternFreq: 6.0,
          patternAmp: 108,
          patternPhase: ph + Math.PI * 0.5,
          baseAngle: lunarAim,
          baseSpeed: 190,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.95 : 2.35;
    } else {
      // Pattern 2: Precision Converging Light Lances from Solar & Lunar Cores!
      const lancePerCore = scaleBulletCount(isP2 ? 4 : 3, seraphDensity, 1, 5);
      const solarAim = Math.atan2(player.y - solarY, player.x - solarX);
      const lunarAim = Math.atan2(player.y - lunarY, player.x - lunarX);
      for (let i = 0; i < lancePerCore; i++) {
        const offset = lancePerCore === 1 ? 0 : (i - (lancePerCore - 1) / 2) * 0.24;
        const oaS = solarAim + offset;
        spawnEnemyProjectile(level, {
          kind: 'sniper_shot',
          x: solarX + Math.cos(oaS) * 12,
          y: solarY + Math.sin(oaS) * 12,
          vx: Math.cos(oaS) * 196,
          vy: Math.sin(oaS) * 196,
          radius: 6.5,
          damage: diff.mediumDmg,
          life: 2.95,
          maxLife: 2.95,
          gravityFactor: 0,
          homing: 0,
          color: '#ff9f43',
          parryable: true,
          pattern: 'accel',
          patternFreq: 0.95,
          patternPhase: i * 0.14,
          baseAngle: oaS,
          baseSpeed: 196,
        });
        const oaL = lunarAim + offset;
        spawnEnemyProjectile(level, {
          kind: 'sniper_shot',
          x: lunarX + Math.cos(oaL) * 12,
          y: lunarY + Math.sin(oaL) * 12,
          vx: Math.cos(oaL) * 196,
          vy: Math.sin(oaL) * 196,
          radius: 6.5,
          damage: diff.mediumDmg,
          life: 2.95,
          maxLife: 2.95,
          gravityFactor: 0,
          homing: 0,
          color: '#c77dff',
          parryable: true,
          pattern: 'accel',
          patternFreq: 0.95,
          patternPhase: i * 0.14,
          baseAngle: oaL,
          baseSpeed: 196,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 1.95 : 2.35;
    }
  } else if (bossId === 'prism_weaver') {
    // Stationary Geometric Fortress: rhythmic rose/spiral patterns + spaced, readable prism lasers (NO constant laser spam!)
    const prismDensity = densityScale * 1.0;
    const sub = m.bossSubAngle ?? 0;
    if (pattern === 0) {
      // Pattern 0: Mathematical Rose-Curve Bloom (r = cos(kθ): P1 k=3/4; P2 k=5/6!)
      m.bossTideSign = m.bossTideSign >= 0 ? -1 : 1;
      const petals = isP2 ? (m.bossTideSign > 0 ? 5 : 6) : m.bossTideSign > 0 ? 3 : 4;
      const count = scaleBulletCount(isP2 ? 16 : 12, prismDensity, 8, 24);
      for (let i = 0; i < count; i++) {
        const oa = sub + (i / count) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 164,
          vy: Math.sin(oa) * 164,
          radius: 7,
          damage: diff.heavyDmg,
          life: 2.95,
          maxLife: 2.95,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#00f5d4' : '#c77dff',
          parryable: true,
          pattern: 'flower',
          patternFreq: petals,
          patternAmp: 0.42,
          patternPhase: sub,
          baseAngle: oa,
          baseSpeed: 164,
        });
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 2.15 : 2.6;
    } else if (pattern === 1) {
      // Pattern 1: Spaced Rotating Prism-Lattice Lasers (2 in P1, 3 in P2) + Light Breathing Curtain!
      const hasActiveBossBeam = level.beams.some((b) => !b.dead && b.sourceId < 0);
      if (!hasActiveBossBeam) {
        const beamCount = isP2 ? 3 : 2;
        const sweep = (isP2 ? 0.32 : 0.22) * (m.bossTideSign >= 0 ? 1 : -1);
        for (let i = 0; i < beamCount; i++) {
          spawnBossBeam(sub + (i / beamCount) * Math.PI * 2, sweep, 660, 14, 1.18, ENEMY_DANGER_RED);
        }
      }
      const curtainCount = scaleBulletCount(isP2 ? 9 : 6, prismDensity, 4, 16);
      for (let i = 0; i < curtainCount; i++) {
        const oa = sub + ((i + 0.5) / curtainCount) * Math.PI * 2;
        spawnEnemyProjectile(level, {
          kind: 'spread_orb',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 158,
          vy: Math.sin(oa) * 158,
          radius: 6.5,
          damage: diff.mediumDmg,
          life: 2.8,
          maxLife: 2.8,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#00f5d4' : ENEMY_HAZARD_ORANGE,
          parryable: true,
          pattern: 'pulse',
          patternFreq: 4.5,
          patternPhase: i * 0.4,
          baseAngle: oa,
          baseSpeed: 158,
        });
      }
      // Generous cooldown so sweeping beams finish cleanly with a clear laser-free breather!
      m.bossFireTimer = isP2 ? 3.1 : 3.55;
    } else {
      // Pattern 2: Golden-Angle (137.508°) Fibonacci Spiral Fan + Geometric Prism Spikes!
      const goldenCount = scaleBulletCount(isP2 ? 12 : 9, prismDensity, 6, 20);
      for (let i = 0; i < goldenCount; i++) {
        const oa = sub + i * GOLDEN_ANGLE_RAD;
        const spd = 136 + (i / Math.max(1, goldenCount - 1)) * 62;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * spd,
          vy: Math.sin(oa) * spd,
          radius: 6.8,
          damage: diff.mediumDmg,
          life: 2.85,
          maxLife: 2.85,
          gravityFactor: 0,
          homing: 0,
          color: i % 3 === 0 ? '#00f5d4' : i % 3 === 1 ? '#c77dff' : '#ffd166',
          parryable: true,
          pattern: 'spiral',
          patternFreq: (isP2 ? 0.56 : 0.42) * (i % 2 === 0 ? 1 : -1),
          patternAmp: 0.82,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: spd,
        });
      }
      const spikeCount = scaleBulletCount(isP2 ? 6 : 5, prismDensity, 4, 12);
      const ringR = spawnR + 48;
      for (let i = 0; i < spikeCount; i++) {
        const vertexAngle = sub + (i / spikeCount) * Math.PI * 2;
        const sx = originX + Math.cos(vertexAngle) * ringR;
        const sy = originY + Math.sin(vertexAngle) * ringR;
        const launchAngle = i % 2 === 0 ? vertexAngle : Math.atan2(player.y - sy, player.x - sx);
        spawnEnemyProjectile(level, {
          kind: 'sniper_shot',
          x: sx,
          y: sy,
          vx: Math.cos(launchAngle) * 194,
          vy: Math.sin(launchAngle) * 194,
          radius: 7,
          damage: diff.mediumDmg,
          life: 2.6,
          maxLife: 2.6,
          gravityFactor: 0,
          homing: 0,
          color: i % 2 === 0 ? '#c77dff' : ENEMY_DANGER_RED,
          parryable: true,
          pattern: 'accel',
          patternFreq: 0.95,
          patternPhase: (i % 2) * 0.24,
          baseAngle: launchAngle,
          baseSpeed: 194,
        });
      }
      sfx.shoot('heavy');
      m.bossFireTimer = isP2 ? 2.2 : 2.65;
    }
  } else {
    // Slow Drifter + Telegraphed Blink Sovereign: Void God (~0.84x stationary density — measured void-tide & spiral rings)
    const voidDensity = densityScale * 0.84;
    if (pattern === 0) {
      // Pattern 0: Measured Galactic Spiral Rings (+ Rose-Petal Void Bloom in P2!)
      if (!isP2) {
        const stepCount = scaleBulletCount(4, voidDensity, 2, 6);
        for (let arm = 0; arm < 2; arm++) {
          const armA = m.bossPhaseAngle + arm * Math.PI;
          for (let step = 0; step < stepCount; step++) {
            const oa = armA + step * 0.16;
            const spd = 132 + step * 24;
            spawnEnemyProjectile(level, {
              kind: 'boss_orb',
              x: originX + Math.cos(oa) * spawnR,
              y: originY + Math.sin(oa) * spawnR,
              vx: Math.cos(oa) * spd,
              vy: Math.sin(oa) * spd,
              radius: 7.5,
              damage: diff.heavyDmg,
              life: 3.6,
              maxLife: 3.6,
              gravityFactor: 0,
              homing: 0,
              color: step % 2 === 0 ? ENEMY_DANGER_RED : '#c77dff',
              parryable: true,
              pattern: 'spiral',
              patternFreq: 0.68,
              patternAmp: 0.88,
              patternPhase: 0,
              baseAngle: oa,
              baseSpeed: spd,
            });
          }
        }
      } else {
        const spiralCount = scaleBulletCount(8, voidDensity, 5, 12);
        for (let i = 0; i < spiralCount; i++) {
          const oa = m.bossPhaseAngle + (i / spiralCount) * Math.PI * 2;
          const spinSign = i % 2 === 0 ? 1 : -1;
          spawnEnemyProjectile(level, {
            kind: 'boss_orb',
            x: originX + Math.cos(oa) * spawnR,
            y: originY + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 162,
            vy: Math.sin(oa) * 162,
            radius: 7.5,
            damage: diff.heavyDmg,
            life: 3.5,
            maxLife: 3.5,
            gravityFactor: 0,
            homing: 0,
            color: ENEMY_DANGER_RED,
            parryable: true,
            pattern: 'spiral',
            patternFreq: spinSign * 0.72,
            patternAmp: 0.88,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 162,
          });
        }
        const flowerCount = scaleBulletCount(8, voidDensity, 5, 13);
        for (let i = 0; i < flowerCount; i++) {
          const oa = m.bossPhaseAngle + (i / flowerCount) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'spread_orb',
            x: originX + Math.cos(oa) * spawnR,
            y: originY + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 150,
            vy: Math.sin(oa) * 150,
            radius: 7,
            damage: diff.mediumDmg,
            life: 3.4,
            maxLife: 3.4,
            gravityFactor: 0,
            homing: 0,
            color: '#c77dff',
            parryable: true,
            pattern: 'flower',
            patternFreq: 5,
            patternAmp: 0.42,
            patternPhase: m.bossPhaseAngle,
            baseAngle: oa,
            baseSpeed: 150,
          });
        }
      }
      sfx.enemySpread();
      m.bossFireTimer = isP2 ? 2.0 : 2.45;
    } else if (pattern === 1) {
      // Pattern 1: Drifting Micro-Blackhole Vortex + Measured Curved Void Scythes!
      const dir = normalize(player.x - originX, player.y - originY);
      level.blackHoles.push({
        id: nextCombatId(),
        fromPlayer: false,
        x: originX + dir.x * spawnR,
        y: originY + dir.y * spawnR,
        vx: dir.x * 110,
        vy: dir.y * 110,
        radius: 21,
        pullRadius: 185,
        timer: 2.25,
        maxTimer: 2.25,
        damage: diff.heavyDmg,
        overloaded: false,
        dead: false,
      });
      const scytheCount = scaleBulletCount(isP2 ? 6 : 4, voidDensity, 3, 9);
      for (let i = 0; i < scytheCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const spread = scytheCount === 1 ? 0 : (i - (scytheCount - 1) / 2) * 0.34;
        const oa = aimToPlayer + spread;
        spawnEnemyProjectile(level, {
          kind: 'boss_orb',
          x: originX + Math.cos(oa) * spawnR,
          y: originY + Math.sin(oa) * spawnR,
          vx: Math.cos(oa) * 184,
          vy: Math.sin(oa) * 184,
          radius: 7.5,
          damage: diff.mediumDmg,
          life: 3.3,
          maxLife: 3.3,
          gravityFactor: 0,
          homing: 0,
          color: ENEMY_HAZARD_ORANGE,
          parryable: true,
          pattern: 'curve',
          patternAmp: side * 1.24,
          patternFreq: 1.28,
          patternPhase: 0,
          baseAngle: oa,
          baseSpeed: 184,
        });
      }
      sfx.shoot('blackhole');
      m.bossFireTimer = isP2 ? 2.05 : 2.5;
    } else {
      // Pattern 2: Void Sovereign Cross-Beams (3-way P1, 4-way sweeping P2 + Void Halo!)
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
        const haloCount = scaleBulletCount(5, voidDensity, 4, 8);
        for (let i = 0; i < haloCount; i++) {
          const oa = m.bossPhaseAngle + (i / haloCount) * Math.PI * 2;
          spawnEnemyProjectile(level, {
            kind: 'boss_orb',
            x: originX + Math.cos(oa) * spawnR,
            y: originY + Math.sin(oa) * spawnR,
            vx: Math.cos(oa) * 152,
            vy: Math.sin(oa) * 152,
            radius: 7,
            damage: diff.mediumDmg,
            life: 3.3,
            maxLife: 3.3,
            gravityFactor: 0,
            homing: 0,
            color: '#c77dff',
            parryable: true,
            pattern: 'spiral',
            patternFreq: 0.62 * (m.bossTideSign || 1),
            patternAmp: 0.84,
            patternPhase: 0,
            baseAngle: oa,
            baseSpeed: 152,
          });
        }
      }
      m.bossFireTimer = isP2 ? 2.25 : 2.75;
    }
  }

  // Scale boss attack cadence cleanly by stage progression, selected difficulty, and Phase 2 tempo!
  m.bossFireTimer = (m.bossFireTimer * 1.06) / clamp(bossTempo, 0.48, 1.72);
  m.bossPatternIndex = (pattern + 1) % 3;
  m.bossTelegraph = 0;
}

function showEventBanner(
  level: LevelState,
  title: string,
  sub: string,
  color: string,
  duration = 3.2
): void {
  level.eventBannerText = title;
  level.eventBannerSub = sub;
  level.eventBannerColor = color;
  level.eventBannerTimer = duration;
}

function dropGuaranteedClusterWeapon(
  level: LevelState,
  run: RunState,
  hostPlanetId: number,
  fallbackX: number,
  fallbackY: number,
  forcePreinstalledMod: boolean
): WeaponInstance {
  const exclude = run.weapons.map((w) => w.weaponId);
  let weapon = rollWeaponInstance(
    run.nextWeaponUid++,
    Math.max(1, level.sectorIndex),
    0.85,
    exclude
  );
  if (weapon.rarity === 'common' || weapon.rarity === 'uncommon') {
    weapon = rollHighRarityWeaponInstance(run.nextWeaponUid++, level.sectorIndex, exclude);
  }
  if (forcePreinstalledMod && weapon.mods.length === 0) {
    const modId = ALL_STAR_CORE_MOD_IDS[Math.floor(Math.random() * ALL_STAR_CORE_MOD_IDS.length)];
    weapon.mods.push(modId);
  }

  const host =
    findPlanetById(level, hostPlanetId) ??
    findWeaponDropHostPlanet(level, fallbackX, fallbackY, hostPlanetId);
  if (host) {
    const altitude = 20;
    const preferredAngle = Math.atan2(fallbackY - host.y, fallbackX - host.x) - host.rotation;
    const clearAngle = findClearSurfaceAngle(level, host, preferredAngle, altitude, 56);
    const pt = pointOnPlanetAtAngle(host, clearAngle, altitude);
    level.droppedWeapons.push({
      id: nextCombatId(),
      weapon,
      planetId: host.id,
      angle: clearAngle,
      altitude,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
      bobPhase: 0,
    });
    spawnParticles(level, pt.x, pt.y, 18, RARITY_META[weapon.rarity].color, 55, 200, 3, 7, 'diamond');
  }
  return weapon;
}

function spawnBountyArenaWave(
  level: LevelState,
  ev: NonNullable<LevelState['clusterEvents']>[number],
  centerX: number,
  centerY: number,
  arenaRadius: number
): number[] {
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const hpMult = diff.enemyHpMult * (level.coopPartner ? 1.35 : 1);
  const sector = level.sectorIndex;

  // Gather planets inside the arena barrier (always include core planet)
  const arenaPlanets: Planet[] = [];
  const corePlanet = findPlanetById(level, ev.corePlanetId);
  if (corePlanet) arenaPlanets.push(corePlanet);
  for (const p of level.planets) {
    if (p.id === ev.corePlanetId || !isPlanetSolid(p)) continue;
    if (Math.hypot(p.x - centerX, p.y - centerY) <= arenaRadius - 24) {
      arenaPlanets.push(p);
    }
  }

  const surfacePool: Enemy['kind'][] =
    sector === 0
      ? ['crawler', 'spitter', 'crawler', 'turret']
      : sector === 1
        ? ['ice_beetle', 'frost_cannon', 'spitter', 'crawler']
        : sector === 2
          ? ['spark_bug', 'bomber', 'laser_tower', 'spitter']
          : ['phase_worm', 'shadow_blink', 'laser_tower', 'spark_bug'];

  const airPool: Enemy['kind'][] =
    sector >= 2 ? ['sniper_bee', 'gravity_jelly'] : ['sniper_bee'];

  const elitePool: Enemy['kind'][] =
    sector === 0
      ? ['elite_slime']
      : sector === 1
        ? ['elite_frost_tower', 'elite_shield_captain']
        : sector === 2
          ? ['elite_roller_mech', 'elite_missile_carrier']
          : ['elite_twin_oracle', 'elite_shield_captain'];

  const totalWave = 7 + sector * 2; // 7 / 9 / 11 / 13 enemies
  const eliteCount = sector >= 2 ? 2 : 1;
  const airCount = Math.max(2, Math.floor(totalWave * 0.35));
  const surfaceCount = Math.max(2, totalWave - eliteCount - airCount);

  const spawnedIds: number[] = [];

  const pushEnemy = (
    kind: Enemy['kind'],
    tier: Enemy['tier'],
    host: Planet | null,
    angle: number,
    worldX: number,
    worldY: number
  ) => {
    const isElite = tier === 'elite';
    const baseHp = isElite
      ? 145 + sector * 48
      : kind === 'sniper_bee' || kind === 'gravity_jelly'
        ? 44 + sector * 18
        : 52 + sector * 20;
    const maxHp = Math.max(20, Math.round(baseHp * hpMult));
    const radius = isElite ? 22 : kind === 'crawler' || kind === 'spark_bug' ? 14 : 16;
    const pt = host ? pointOnPlanetAtAngle(host, angle, radius) : null;
    const ex = pt ? pt.x : worldX;
    const ey = pt ? pt.y : worldY;
    const enx = pt ? pt.nx : 0;
    const eny = pt ? pt.ny : -1;
    const id = nextCombatId();

    level.enemies.push({
      id,
      kind,
      tier,
      planetId: host ? host.id : -1,
      angle,
      dir: Math.random() < 0.5 ? 1 : -1,
      speed: isElite ? 0.95 : kind === 'crawler' || kind === 'spark_bug' ? 1.55 : 1.05,
      x: ex,
      y: ey,
      homeX: ex,
      homeY: ey,
      vx: 0,
      vy: 0,
      nx: enx,
      ny: eny,
      radius,
      hp: maxHp,
      maxHp,
      shieldHp: isElite && kind === 'elite_shield_captain' ? Math.round(maxHp * 0.45) : 0,
      fireTimer: 0.7 + Math.random() * 1.1,
      fireInterval: isElite ? 1.85 : 2.15,
      chargeProgress: 0,
      aimAngle: 0,
      aiState: 'idle',
      aiTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      vulnTimer: 0,
      slowTimer: 0,
      pairId: 0,
      hitFlash: 0.22,
      stunTimer: 0.35,
      contactCooldown: 0.45,
      dead: false,
      rewardDiamonds: isElite ? 3 : 1,
    });
    spawnedIds.push(id);
    spawnParticles(
      level,
      ex,
      ey,
      isElite ? 18 : 10,
      isElite ? '#ff9f43' : '#ffd166',
      45,
      175,
      2.5,
      6,
      'diamond'
    );
  };

  // 1. Surface enemies distributed across arena planets
  for (let i = 0; i < surfaceCount; i++) {
    const host = arenaPlanets.length > 0 ? arenaPlanets[i % arenaPlanets.length] : null;
    const ang = (i / Math.max(1, surfaceCount)) * Math.PI * 2 + Math.random() * 0.5;
    const kind = surfacePool[i % surfacePool.length];
    pushEnemy(kind, 'normal', host, ang, centerX + Math.cos(ang) * 160, centerY + Math.sin(ang) * 160);
  }

  // 2. Hovering air enemies inside the barrier ring
  for (let i = 0; i < airCount; i++) {
    const ang = (i / Math.max(1, airCount)) * Math.PI * 2 + 0.4 + Math.random() * 0.4;
    const dist = Math.min(arenaRadius - 75, (corePlanet ? planetOuterRadius(corePlanet) + 95 : 170) + (i % 2) * 65);
    const kind = airPool[i % airPool.length];
    pushEnemy(kind, 'normal', null, ang, centerX + Math.cos(ang) * dist, centerY + Math.sin(ang) * dist);
  }

  // 3. Elite trial champions inside the barrier
  for (let i = 0; i < eliteCount; i++) {
    const kind = elitePool[i % elitePool.length];
    const isAirElite = kind === 'elite_missile_carrier' || kind === 'elite_twin_oracle';
    const host = isAirElite ? null : arenaPlanets[i % Math.max(1, arenaPlanets.length)] ?? null;
    const ang = Math.PI * (0.45 + i * 1.05);
    const dist = Math.min(arenaRadius - 85, 220);
    pushEnemy(kind, 'elite', host, ang, centerX + Math.cos(ang) * dist, centerY + Math.sin(ang) * dist);
  }

  return spawnedIds;
}

function enforceBountyBarrierOnPlayer(
  level: LevelState,
  target: PlayerState,
  cx: number,
  cy: number,
  arenaRadius: number
): void {
  if (target.eaten || target.downed) return;
  const maxR = Math.max(120, arenaRadius - target.radius - 6);
  const dx = target.x - cx;
  const dy = target.y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist <= maxR || dist < 1e-4) return;

  const rx = dx / dist;
  const ry = dy / dist;
  target.x = cx + rx * maxR;
  target.y = cy + ry * maxR;
  target.springFlightTimer = 0;

  const outwardDot = target.vx * rx + target.vy * ry;
  if (outwardDot > 0) {
    target.vx -= rx * outwardDot * 1.45;
    target.vy -= ry * outwardDot * 1.45;
  }
  // Nudge gently inward when pushing against the barrier
  target.vx -= rx * 38;
  target.vy -= ry * 38;

  if (Math.random() < 0.35) {
    spawnParticles(level, target.x + rx * 8, target.y + ry * 8, 4, '#ffd166', 40, 120, 2, 4.5, 'diamond');
  }
}

export function startBountyTrial(level: LevelState, poiId: number): boolean {
  const poi = level.pois.find((p) => p.id === poiId && p.kind === 'bounty' && !p.used);
  if (!poi) return false;
  const events = level.clusterEvents;
  if (!events || events.length === 0) return false;

  const ev =
    events.find((e) => e.kind === 'bounty' && e.corePlanetId === poi.planetId && e.state === 'idle') ??
    events.find(
      (e) => e.kind === 'bounty' && e.state === 'idle' && Math.hypot(e.x - poi.x, e.y - poi.y) < 140
    );
  if (!ev) return false;

  const corePlanet = findPlanetById(level, ev.corePlanetId);
  const centerX = ev.arenaCenterX ?? corePlanet?.x ?? poi.x;
  const centerY = ev.arenaCenterY ?? corePlanet?.y ?? poi.y;
  const arenaRadius = ev.arenaRadius ?? 420;

  ev.state = 'active';
  ev.bountyMode = 'arena';
  ev.arenaCenterX = centerX;
  ev.arenaCenterY = centerY;
  ev.arenaRadius = arenaRadius;
  ev.playerDamaged = false;
  poi.used = true;

  const existingTargets = (ev.targetEnemyIds ?? []).filter((tid) =>
    level.enemies.some((en) => en.id === tid && !en.dead)
  );
  const spawnedIds = spawnBountyArenaWave(level, ev, centerX, centerY, arenaRadius);
  ev.targetEnemyIds = [...existingTargets, ...spawnedIds];

  sfx.orbitFlow();
  addScreenShake(level, 6, 0.22);
  spawnParticles(level, poi.x, poi.y, 24, '#ffd166', 65, 230, 3, 7, 'diamond');
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    spawnParticles(
      level,
      centerX + Math.cos(a) * arenaRadius,
      centerY + Math.sin(a) * arenaRadius,
      2,
      '#ffd166',
      20,
      70,
      2.5,
      5,
      'diamond'
    );
  }
  showEventBanner(
    level,
    '⚔ 悬赏结界开启',
    `击杀结界内全部 ${ev.targetEnemyIds.length} 名敌人`,
    '#ffd166',
    3.0
  );
  addFloatingText(level, poi.x, poi.y - 32, '结界展开!', '#ffd166', 1.25);
  return true;
}

function updateClusterEvents(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number
): void {
  const events = level.clusterEvents;
  if (!events || events.length === 0) return;

  for (const ev of events) {
    if (ev.kind === 'vault') {
      const vaultPoi = level.pois.find(
        (poi) => poi.kind === 'vault' && poi.planetId === ev.corePlanetId
      );
      if (vaultPoi) {
        ev.x = vaultPoi.x;
        ev.y = vaultPoi.y;
      }

      if (ev.state !== 'completed') {
        const pylonIds = ev.pylonEnemyIds ?? [];
        let alivePylons = 0;
        for (const pid of pylonIds) {
          const pylon = level.enemies.find((en) => en.id === pid && !en.dead);
          if (pylon) {
            alivePylons += 1;
            level.tethers.push({
              x1: pylon.x,
              y1: pylon.y,
              x2: ev.x,
              y2: ev.y,
              color: '#48dbfb',
              width: 3.6,
              kind: 'plasma',
            });
          }
        }

        if (pylonIds.length > 0 && alivePylons === 0) {
          ev.state = 'completed';
          if (vaultPoi) {
            vaultPoi.used = true;
          }

          const dropped = dropGuaranteedClusterWeapon(
            level,
            run,
            ev.corePlanetId,
            ev.x,
            ev.y,
            false
          );
          const host = findPlanetById(level, ev.corePlanetId);
          const baseAng = host ? Math.atan2(ev.y - host.y, ev.x - host.x) - host.rotation : 0;

          // Drop 5 gold coins + 1 MP orb on the core planet!
          for (let i = 0; i < 5; i++) {
            const angOff = (i - 2) * 0.24;
            if (host) {
              const pt = pointOnPlanetAtAngle(host, baseAng + angOff, 18);
              level.pickups.push({
                id: nextCombatId(),
                kind: 'diamond',
                x: pt.x,
                y: pt.y,
                planetId: host.id,
                angle: baseAng + angOff,
                altitude: 18,
                vx: 0,
                vy: 0,
                freeFlying: false,
                collected: false,
                bobPhase: i * 0.9,
                value: 1,
              });
            } else {
              const a = (i / 5) * Math.PI * 2;
              level.pickups.push({
                id: nextCombatId(),
                kind: 'diamond',
                x: ev.x,
                y: ev.y,
                planetId: -1,
                angle: 0,
                altitude: 0,
                vx: Math.cos(a) * 90,
                vy: Math.sin(a) * 90,
                freeFlying: true,
                collected: false,
                bobPhase: i * 0.9,
                value: 1,
              });
            }
          }

          if (host) {
            const mpAngle = baseAng + 0.72;
            const mpPt = pointOnPlanetAtAngle(host, mpAngle, 20);
            level.pickups.push({
              id: nextCombatId(),
              kind: 'mp_orb',
              x: mpPt.x,
              y: mpPt.y,
              planetId: host.id,
              angle: mpAngle,
              altitude: 20,
              vx: 0,
              vy: 0,
              freeFlying: false,
              collected: false,
              bobPhase: 0.4,
              value: 20,
            });
          } else {
            level.pickups.push({
              id: nextCombatId(),
              kind: 'mp_orb',
              x: ev.x,
              y: ev.y,
              planetId: -1,
              angle: 0,
              altitude: 0,
              vx: 0,
              vy: -80,
              freeFlying: true,
              collected: false,
              bobPhase: 0.4,
              value: 20,
            });
          }

          const wDef = getWeaponDef(dropped.weaponId);
          sfx.weaponPickup();
          addScreenShake(level, 6, 0.2);
          spawnParticles(level, ev.x, ev.y, 26, '#48dbfb', 70, 250, 3, 7, 'diamond');
          spawnParticles(level, ev.x, ev.y, 16, '#ffd166', 60, 210, 3, 6, 'diamond');
          addFloatingText(level, ev.x, ev.y - 34, '✦ 宝库护盾解除!', '#48dbfb', 1.3);
          showEventBanner(
            level,
            '✦ 宝库护盾已解除!',
            `核心星掉落【${wDef.name}】· +5金币 · +1蓝球`,
            '#48dbfb',
            3.5
          );
        }
      }
    } else if (ev.kind === 'bounty') {
      const bountyPoi = level.pois.find(
        (poi) => poi.kind === 'bounty' && poi.planetId === ev.corePlanetId
      );
      if (bountyPoi) {
        ev.x = bountyPoi.x;
        ev.y = bountyPoi.y;
      }

      if (ev.state === 'active') {
        const corePlanet = findPlanetById(level, ev.corePlanetId);
        const cx = ev.arenaCenterX ?? corePlanet?.x ?? ev.x;
        const cy = ev.arenaCenterY ?? corePlanet?.y ?? ev.y;
        const arenaR = ev.arenaRadius ?? 420;
        ev.arenaCenterX = cx;
        ev.arenaCenterY = cy;
        ev.arenaRadius = arenaR;

        // Keep player (and co-op partner if inside) locked inside the active bounty barrier!
        enforceBountyBarrierOnPlayer(level, player, cx, cy, arenaR);
        if (level.coopPartner && !level.coopPartner.downed) {
          const p2 = level.coopPartner.player;
          if (Math.hypot(p2.x - cx, p2.y - cy) <= arenaR + 120) {
            enforceBountyBarrierOnPlayer(level, p2, cx, cy, arenaR);
          }
        }

        const targetIds = ev.targetEnemyIds ?? [];
        const allDead =
          targetIds.length > 0 &&
          targetIds.every((tid) => {
            const en = level.enemies.find((e) => e.id === tid);
            return !en || en.dead;
          });
        if (allDead) {
          ev.state = 'completed';
          run.diamonds += 10;
          level.diamondsCollected += 10;
          run.shield = run.maxShield;
          run.shieldRegenDelay = 0;
          run.shieldRegenAccum = 0;

          const dropped = dropGuaranteedClusterWeapon(
            level,
            run,
            ev.corePlanetId,
            ev.x,
            ev.y,
            true
          );
          const wDef = getWeaponDef(dropped.weaponId);

          sfx.weaponPickup();
          sfx.shieldRegen();
          addScreenShake(level, 7, 0.22);
          spawnParticles(level, player.x, player.y, 22, '#ffd166', 65, 230, 3, 7, 'diamond');
          spawnParticles(level, ev.x, ev.y, 24, '#ffd166', 70, 240, 3, 7, 'diamond');
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            spawnParticles(
              level,
              cx + Math.cos(a) * arenaR,
              cy + Math.sin(a) * arenaR,
              2,
              '#ffeaa7',
              40,
              130,
              2.5,
              5.5,
              'diamond'
            );
          }
          addFloatingText(level, player.x, player.y - 42, '★ 悬赏完成 +10金币 满盾!', '#ffd166', 1.3);
          showEventBanner(
            level,
            '★ 悬赏试炼完成!',
            `结界解除 · +10 金币 · 掉落【${wDef.name}】`,
            '#ffd166',
            3.5
          );
        }
      }
    } else if (ev.kind === 'anomaly_pulse') {
      const host = findPlanetById(level, ev.corePlanetId);
      if (host) {
        ev.x = host.x;
        ev.y = host.y;
      }
      ev.pulsePhase = ((ev.pulsePhase ?? 0) + dt) % 6;
    }
  }
}

function updateCosmicWeather(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number,
  worldScale: number,
  onAegisPop: () => void,
  onShieldBreak: () => void,
  coopGuest: { player: PlayerState; run: RunState } | null = null
): void {
  const w = level.weather;
  if (!w) return;

  if (w.id === 'solar_wind') {
    w.cycleTimer = (w.cycleTimer + dt) % 7;
    w.activePhase = w.cycleTimer < 3.5;
  } else if (w.id === 'gravity_tide') {
    w.cycleTimer = (w.cycleTimer + dt) % 6;
    w.activePhase = w.cycleTimer < 3.0;
  } else if (w.id === 'mana_storm') {
    w.cycleTimer = (w.cycleTimer + dt) % 6;
    w.activePhase = true;
    if (!player.grounded && !player.eaten && run.mp < run.maxMp) {
      run.mp = Math.min(run.maxMp, run.mp + 14 * dt);
      if (Math.random() < dt * 14) {
        spawnParticles(level, player.x, player.y, 1, '#5cf2ff', 25, 85, 2, 4.5, 'diamond');
      }
    }
  } else if (w.id === 'meteor_shower') {
    const wDt = dt * worldScale;
    w.cycleTimer += wDt;
    if (w.cycleTimer >= 2.4) {
      w.cycleTimer -= 2.4;
      const liveEnemies = level.enemies.filter((e) => !e.dead && e.aiState !== 'phased');
      let targetX = player.x;
      let targetY = player.y;
      let chosenHost: Planet | undefined;

      if (liveEnemies.length > 0 && Math.random() < 0.65) {
        const nearby = liveEnemies.filter((e) => Math.hypot(e.x - player.x, e.y - player.y) < 680);
        const pool = nearby.length > 0 ? nearby : liveEnemies;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        targetX = picked.x + (Math.random() - 0.5) * 44;
        targetY = picked.y + (Math.random() - 0.5) * 44;
        chosenHost = picked.planetId >= 0 ? findPlanetById(level, picked.planetId) : undefined;
      } else {
        targetX = player.x + (Math.random() - 0.5) * 85;
        targetY = player.y + (Math.random() - 0.5) * 85;
        chosenHost =
          player.planetId !== null
            ? findPlanetById(level, player.planetId)
            : (selectGravityPlanet(level, player.x, player.y, null) ?? undefined);
      }

      if (!chosenHost) {
        chosenHost = selectGravityPlanet(level, targetX, targetY, null) ?? undefined;
      }
      if (chosenHost && isPlanetSolid(chosenHost)) {
        const ang = Math.atan2(targetY - chosenHost.y, targetX - chosenHost.x) - chosenHost.rotation;
        const pt = pointOnPlanetAtAngle(chosenHost, ang, 10);
        targetX = pt.x;
        targetY = pt.y;
      }

      w.meteors.push({
        x: targetX,
        y: targetY,
        timer: 1.35,
        maxTimer: 1.35,
        radius: 56,
      });
    }

    for (let i = w.meteors.length - 1; i >= 0; i--) {
      const mt = w.meteors[i];
      mt.timer -= wDt;
      if (mt.timer <= 0) {
        level.slashes.push({
          x: mt.x,
          y: mt.y,
          radius: 12,
          maxRadius: mt.radius,
          timer: 0.32,
          duration: 0.32,
          color: '#ff9f43',
          kind: 'mortar_blast',
        });
        sfx.mortarPop();
        addScreenShake(level, 5.5, 0.16);
        spawnParticles(level, mt.x, mt.y, 18, '#ff9f43', 60, 220, 3, 7, 'diamond');
        spawnParticles(level, mt.x, mt.y, 10, '#ffd166', 45, 175, 2, 5, 'circle');

        // Heavy damage (65 + 1.0s stun) to ANY enemy inside meteor radius!
        for (const e of level.enemies) {
          if (e.dead || e.aiState === 'phased') continue;
          if (Math.hypot(e.x - mt.x, e.y - mt.y) <= mt.radius + e.radius) {
            applyDamageToEnemy(level, player, run, e.id, 65, {
              ignoreShield: true,
              breakFrontShield: true,
              stunDur: 1.0,
              sourceX: mt.x,
              sourceY: mt.y,
              knockback: 160,
            });
          }
        }

        // Also detonate barrels inside meteor radius
        for (const b of level.barrels) {
          if (b.dead) continue;
          if (Math.hypot(b.x - mt.x, b.y - mt.y) <= mt.radius + b.radius) {
            damageBarrel(level, player, run, b.id, 65);
          }
        }

        // 1 damage to player(s) if inside radius & not invuln/dashing
        if (!player.eaten && !player.downed) {
          const distP = Math.hypot(player.x - mt.x, player.y - mt.y);
          if (player.dashTimer > 0 && !player.evadeDodgedThisDash && distP <= mt.radius + 16) {
            triggerZephyrEvadeSuccess(level, player, run);
          } else if (player.dashTimer <= 0 && player.invulnTimer <= 0 && distP <= mt.radius) {
            damagePlayer(level, player, run, mt.x, mt.y, 1, onAegisPop, onShieldBreak);
          }
        }
        if (coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
          const gp = coopGuest.player;
          const distG = Math.hypot(gp.x - mt.x, gp.y - mt.y);
          if (gp.dashTimer > 0 && !gp.evadeDodgedThisDash && distG <= mt.radius + 16) {
            triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
          } else if (gp.dashTimer <= 0 && gp.invulnTimer <= 0 && distG <= mt.radius) {
            damageCoopGuestPlayer(level, player, run, coopGuest, mt.x, mt.y, 1);
          }
        }

        w.meteors.splice(i, 1);
      }
    }
  }
}

export function updateCombatAndWorld(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number,
  worldScale: number,
  coopGuest: { player: PlayerState; run: RunState } | null = null
): void {
  const diff = getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal');
  const onAegisPop = () => triggerAegisEmp(level, player, run);
  const onShieldBreak = () => triggerChronoFold(level, player, run);

  if ((player.swapStrikeCooldown ?? 0) > 0) {
    player.swapStrikeCooldown = Math.max(0, (player.swapStrikeCooldown ?? 0) - dt);
  }

  // Star Orbit Style Rank tick (decay / cruise floor lock / cooldowns / S-rank time tracking)
  updateStyleRank(level, player, run, dt);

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
  if (run.shieldRegenDelay <= 0 && run.shield < run.maxShield && !player.eaten && !player.downed) {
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

  // MP natural regen (gentle baseline 1.2 MP/s for all heroes + relic mpRegenBonus, boosted by Style Rank)
  const mpRegenRate = (1.2 + run.mods.mpRegenBonus) * getStyleBuffs(player.styleEnergy).mpRegenMult;
  if (mpRegenRate > 0 && run.mp < run.maxMp && !player.eaten && !player.downed) {
    run.mp = Math.min(run.maxMp, run.mp + mpRegenRate * dt);
  }

  // ===== 2. CHARACTER PASSIVES & PLAYER SUMMONS =====
  if (!player.downed) {
    updateCharacterPassives(level, player, run, dt);
  }
  level.lockTarget = player.downed ? null : findLockTarget(level, player, run);
  updatePlayerSummons(level, player, run, dt);

  // Clear non-player tethers (preserve player magnet/plasma tethers from fireWeapon!)
  for (let i = level.tethers.length - 1; i >= 0; i--) {
    if (!isPlayerTether(level.tethers[i])) {
      level.tethers.splice(i, 1);
    }
  }

  // ===== 2b. STAR CLUSTER THEME EVENTS & COSMIC WEATHER =====
  updateClusterEvents(level, player, run, dt);
  updateCosmicWeather(level, player, run, dt, worldScale, onAegisPop, onShieldBreak, coopGuest);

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
      const targetPlayer = getNearestLivingPlayer(level, e.x, e.y, player);
      const targetRun = coopGuest && targetPlayer === coopGuest.player ? coopGuest.run : run;
      updateEnemyAI(
        e,
        level,
        targetPlayer,
        targetRun,
        dt,
        dt * worldScale * slowScale,
        onAegisPop,
        onShieldBreak,
        player,
        run,
        coopGuest
      );
    }

    if (e.dead) continue;

    // Contact damage with player & Zephyr dodge-through detection (crystals & phased enemies don't hurt)
    if (e.kind !== 'crystal' && e.aiState !== 'phased' && !player.eaten && !player.downed) {
      const dist = Math.hypot(player.x - e.x, player.y - e.y);
      if (
        player.dashTimer > 0 &&
        !player.evadeDodgedThisDash &&
        dist < player.radius + e.radius + 16
      ) {
        triggerZephyrEvadeSuccess(level, player, run);
      } else if (
        player.dashTimer <= 0 &&
        player.invulnTimer <= 0 &&
        (e.contactCooldown ?? 0) <= 0 &&
        dist < player.radius + e.radius - 3
      ) {
        const contactDmg = e.tier === 'elite' ? diff.heavyDmg : diff.lightDmg;
        damagePlayer(level, player, run, e.x, e.y, contactDmg, onAegisPop, onShieldBreak);
        e.contactCooldown = 0.48;
      }
    }
    if (
      coopGuest &&
      e.kind !== 'crystal' &&
      e.aiState !== 'phased' &&
      !coopGuest.player.eaten &&
      !coopGuest.player.downed
    ) {
      const gp = coopGuest.player;
      const distG = Math.hypot(gp.x - e.x, gp.y - e.y);
      if (gp.dashTimer > 0 && !gp.evadeDodgedThisDash && distG < gp.radius + e.radius + 16) {
        triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
      } else if (
        gp.dashTimer <= 0 &&
        gp.invulnTimer <= 0 &&
        (e.contactCooldown ?? 0) <= 0 &&
        distG < gp.radius + e.radius - 3
      ) {
        const contactDmg = e.tier === 'elite' ? diff.heavyDmg : diff.lightDmg;
        damageCoopGuestPlayer(level, player, run, coopGuest, e.x, e.y, contactDmg);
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
  if (!player.eaten && !player.downed) {
    if (player.dashTimer > 0 && !player.evadeDodgedThisDash) {
      for (const s of level.spikes) {
        if (s.dead) continue;
        const host = findPlanetById(level, s.planetId);
        if (!host || !isPlanetSolid(host)) continue;

        for (let i = 0; i < s.count; i++) {
          const offset = (i - (s.count - 1) / 2) * (s.widthAngle / Math.max(1, s.count - 1));
          const pt = pointOnPlanetAtAngle(host, s.angle + offset, 9);
          if (Math.hypot(player.x - pt.x, player.y - pt.y) < player.radius + 18) {
            triggerZephyrEvadeSuccess(level, player, run);
            break;
          }
        }
        if (player.evadeDodgedThisDash) break;
      }
    } else if (player.hazardTickTimer <= 0 && player.dashTimer <= 0 && player.invulnTimer <= 0) {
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
  }
  if (coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
    const gp = coopGuest.player;
    if (gp.dashTimer > 0 && !gp.evadeDodgedThisDash) {
      for (const s of level.spikes) {
        if (s.dead) continue;
        const host = findPlanetById(level, s.planetId);
        if (!host || !isPlanetSolid(host)) continue;
        for (let i = 0; i < s.count; i++) {
          const offset = (i - (s.count - 1) / 2) * (s.widthAngle / Math.max(1, s.count - 1));
          const pt = pointOnPlanetAtAngle(host, s.angle + offset, 9);
          if (Math.hypot(gp.x - pt.x, gp.y - pt.y) < gp.radius + 18) {
            triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
            break;
          }
        }
        if (gp.evadeDodgedThisDash) break;
      }
    } else if (gp.hazardTickTimer <= 0 && gp.dashTimer <= 0 && gp.invulnTimer <= 0) {
      let hitSpike = false;
      for (const s of level.spikes) {
        if (s.dead) continue;
        const host = findPlanetById(level, s.planetId);
        if (!host || !isPlanetSolid(host)) continue;
        for (let i = 0; i < s.count; i++) {
          const offset = (i - (s.count - 1) / 2) * (s.widthAngle / Math.max(1, s.count - 1));
          const pt = pointOnPlanetAtAngle(host, s.angle + offset, 9);
          if (Math.hypot(gp.x - pt.x, gp.y - pt.y) < gp.radius + 7) {
            damageCoopGuestPlayer(level, player, run, coopGuest, pt.x, pt.y, diff.lightDmg);
            gp.hazardTickTimer = 0.48;
            hitSpike = true;
            break;
          }
        }
        if (hitSpike) break;
      }
    }
  }

  // ===== 5. UPDATE MONSTER & 6 BOSSES (2 Stationary Fortress + 1 Slow Dreadnought + 2 Repositioners + 1 Slow Blinker) =====
  const m = level.monster;
  if (m.isBoss && m.bossId === 'forge_tyrant' && !m.bossFreeFloat) {
    // Promote Forge Tyrant to free-floating heavy cruiser cleanly even if spawned anchored
    const hostPl = m.planetId >= 0 ? findPlanetById(level, m.planetId) : undefined;
    const centerX = hostPl ? hostPl.x : (m.bossHomeX ?? m.x);
    const centerY = hostPl ? hostPl.y : (m.bossHomeY ?? m.y);
    m.bossFreeFloat = true;
    m.bossHomeX = centerX;
    m.bossHomeY = centerY;
    m.planetId = -1;
    m.bossMoveState = 'orbit';
    const curDx = m.x - centerX;
    const curDy = m.y - centerY;
    m.bossSubAngle = Math.hypot(curDx, curDy) > 10 ? Math.atan2(curDy, curDx) : -Math.PI * 0.5;
    for (const c of m.cores) {
      c.orbitDist = Math.min(c.orbitDist, 84);
    }
  }
  const freeFloat = isBossFreeFloat(m);
  const monsterPlanet = m.planetId >= 0 ? findPlanetById(level, m.planetId) : undefined;
  if (freeFloat || monsterPlanet) {
    if (!freeFloat && monsterPlanet) {
      const mPt = pointOnPlanetAtAngle(monsterPlanet, m.angle, m.isBoss ? 24 : 16);
      m.x = mPt.x;
      m.y = mPt.y;
      m.nx = mPt.nx;
      m.ny = mPt.ny;
    }

    if (m.isBoss && !m.fed) {
      const bossTarget = getNearestLivingPlayer(level, m.x, m.y, player);
      const bossTargetRun = coopGuest && bossTarget === coopGuest.player ? coopGuest.run : run;
      const aux = getBossAuxState(m);
      const { diffAggro, bossTempo, telegraphScale } = getBossDifficultyScaling(level, m);
      const bDt = dt * worldScale;
      const phaseSpeed = (m.bossPhase === 2 ? 1.05 : 0.72) * clamp(bossTempo, 0.75, 1.38);
      m.bossPhaseAngle += bDt * phaseSpeed;

      if (aux.postBlinkGrace > 0) {
        aux.postBlinkGrace = Math.max(0, aux.postBlinkGrace - bDt);
      }

      if (freeFloat) {
        updateFreeFloatBossMovement(level, bossTarget, bossTargetRun, dt, bDt, onAegisPop, onShieldBreak);
      }

      const coreOriginX = freeFloat ? m.x : monsterPlanet!.x;
      const coreOriginY = freeFloat ? m.y : monsterPlanet!.y;
      for (const c of m.cores) {
        if (c.dead) continue;
        if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
        const a = c.orbitAngle + m.bossPhaseAngle;
        c.x = coreOriginX + Math.cos(a) * c.orbitDist;
        c.y = coreOriginY + Math.sin(a) * c.orbitDist;

        if (!player.eaten && !player.downed) {
          const coreDist = Math.hypot(player.x - c.x, player.y - c.y);
          if (
            player.dashTimer > 0 &&
            !player.evadeDodgedThisDash &&
            coreDist < player.radius + c.radius + 16
          ) {
            triggerZephyrEvadeSuccess(level, player, run);
          } else if (
            player.hazardTickTimer <= 0 &&
            player.dashTimer <= 0 &&
            player.invulnTimer <= 0 &&
            coreDist < player.radius + c.radius - 2
          ) {
            damagePlayer(level, player, run, c.x, c.y, diff.heavyDmg, onAegisPop, onShieldBreak);
            player.hazardTickTimer = 0.48;
          }
        }
        if (coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
          const gp = coopGuest.player;
          const coreDistG = Math.hypot(gp.x - c.x, gp.y - c.y);
          if (gp.dashTimer > 0 && !gp.evadeDodgedThisDash && coreDistG < gp.radius + c.radius + 16) {
            triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
          } else if (
            gp.hazardTickTimer <= 0 &&
            gp.dashTimer <= 0 &&
            gp.invulnTimer <= 0 &&
            coreDistG < gp.radius + c.radius - 2
          ) {
            damageCoopGuestPlayer(level, player, run, coopGuest, c.x, c.y, diff.heavyDmg);
            gp.hazardTickTimer = 0.48;
          }
        }
      }

      // Free-floating boss body contact damage & Zephyr dodge-through detection
      if (freeFloat && !m.vulnerable && !player.eaten && !player.downed) {
        const bodyDist = Math.hypot(player.x - m.x, player.y - m.y);
        if (
          player.dashTimer > 0 &&
          !player.evadeDodgedThisDash &&
          bodyDist < m.radius + player.radius + 16
        ) {
          triggerZephyrEvadeSuccess(level, player, run);
        } else if (
          player.hazardTickTimer <= 0 &&
          player.dashTimer <= 0 &&
          player.invulnTimer <= 0 &&
          bodyDist < m.radius + player.radius - 4
        ) {
          const contactDmg = m.bossMoveState === 'swoop' ? diff.heavyDmg : diff.mediumDmg;
          damagePlayer(level, player, run, m.x, m.y, contactDmg, onAegisPop, onShieldBreak);
          player.hazardTickTimer = 0.52;
        }
      }
      if (freeFloat && !m.vulnerable && coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
        const gp = coopGuest.player;
        const bodyDistG = Math.hypot(gp.x - m.x, gp.y - m.y);
        if (gp.dashTimer > 0 && !gp.evadeDodgedThisDash && bodyDistG < m.radius + gp.radius + 16) {
          triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
        } else if (
          gp.hazardTickTimer <= 0 &&
          gp.dashTimer <= 0 &&
          gp.invulnTimer <= 0 &&
          bodyDistG < m.radius + gp.radius - 4
        ) {
          const contactDmg = m.bossMoveState === 'swoop' ? diff.heavyDmg : diff.mediumDmg;
          damageCoopGuestPlayer(level, player, run, coopGuest, m.x, m.y, contactDmg);
          gp.hazardTickTimer = 0.52;
        }
      }

      if (!m.vulnerable) {
        const inChoreoMove =
          freeFloat &&
          (m.bossMoveState === 'swoop_telegraph' ||
            m.bossMoveState === 'swoop' ||
            m.bossMoveState === 'blink_telegraph');
        const inPostBlinkGrace = aux.postBlinkGrace > 0;
        if (inChoreoMove) {
          m.bossFireTimer = Math.max(m.bossFireTimer, 0.35);
        } else if (inPostBlinkGrace) {
          // Post-blink arrival grace window: never fire immediately upon blinking!
          m.bossFireTimer = Math.max(m.bossFireTimer, 0.15);
          m.bossTelegraph = Math.max(0, m.bossTelegraph - dt * 5);
        } else {
          const bossTelegraphWindow = 0.7 * telegraphScale;
          m.bossFireTimer -= bDt;
          if (!player.eaten && m.bossFireTimer <= bossTelegraphWindow) {
            m.bossTelegraph = clamp(1 - m.bossFireTimer / Math.max(0.1, bossTelegraphWindow), 0, 1);
          } else {
            m.bossTelegraph = Math.max(0, m.bossTelegraph - dt * 4);
          }
        }

        // Boss-specific continuous mechanics (stationary fortress anti-camp strikes + continuous effects)
        const fxOriginX = freeFloat ? m.x : monsterPlanet!.x;
        const fxOriginY = freeFloat ? m.y : monsterPlanet!.y;
        if (m.bossId === 'glutton_prime' && (m.bossSubAngle ?? 0) > 0) {
          m.bossSubAngle = Math.max(0, (m.bossSubAngle ?? 0) - bDt);
          const tideDir = m.bossTideSign >= 0 ? 1 : -1;
          if (!player.grounded && !player.eaten && player.dashTimer <= 0) {
            const toBoss = normalize(fxOriginX - player.x, fxOriginY - player.y);
            const pullStrength = (m.bossPhase === 2 ? 195 : 155) * diffAggro;
            player.vx += toBoss.x * pullStrength * tideDir * bDt;
            player.vy += toBoss.y * pullStrength * tideDir * bDt;
          }
          if (Math.random() < bDt * 24) {
            const pa = Math.random() * Math.PI * 2;
            const pr = tideDir > 0 ? 190 + Math.random() * 140 : 120 + Math.random() * 60;
            spawnParticles(
              level,
              fxOriginX + Math.cos(pa) * pr,
              fxOriginY + Math.sin(pa) * pr,
              1,
              tideDir > 0 ? '#c77dff' : '#ff9f43',
              30,
              95,
              2,
              5,
              'diamond'
            );
          }
        } else if (m.bossId === 'twin_seraphs' && !freeFloat) {
          m.bossSubAngle = (m.bossSubAngle ?? 0) + bDt * (m.bossPhase === 2 ? 1.35 : 0.85) * clamp(bossTempo, 0.75, 1.38);
          if (Math.random() < bDt * 14) {
            const sub = m.bossSubAngle;
            spawnParticles(
              level,
              fxOriginX + Math.cos(sub) * 125,
              fxOriginY + Math.sin(sub) * 125,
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
              fxOriginX + Math.cos(sub + Math.PI) * 125,
              fxOriginY + Math.sin(sub + Math.PI) * 125,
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
          m.bossSubAngle =
            (m.bossSubAngle ?? 0) + bDt * (m.bossPhase === 2 ? 0.78 : 0.48) * clamp(bossTempo, 0.75, 1.38);
        } else if (m.bossId === 'void_god' && !freeFloat && m.bossPhase === 2) {
          m.bossSubAngle = (m.bossSubAngle ?? 0) + bDt;
          if (m.bossTideSign === 0) m.bossTideSign = 1;
          if (m.bossSubAngle >= 3.5 / clamp(bossTempo, 0.75, 1.35)) {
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
            const toCenter = normalize(fxOriginX - player.x, fxOriginY - player.y);
            player.vx += toCenter.x * 115 * diffAggro * m.bossTideSign * bDt;
            player.vy += toCenter.y * 115 * diffAggro * m.bossTideSign * bDt;
          }
        }

        // Periodic Anti-Camp Targeted Strikes for Stationary Fortress Bosses (glutton_prime & prism_weaver)
        if (!freeFloat && monsterPlanet && (m.bossId === 'glutton_prime' || m.bossId === 'prism_weaver')) {
          const baseAntiCamp =
            m.bossId === 'prism_weaver'
              ? m.bossPhase === 2
                ? 5.6
                : 6.4
              : m.bossPhase === 2
                ? 4.4
                : 5.1;
          const antiCampCadence = clamp(
            baseAntiCamp / clamp(bossTempo, 0.78, 1.38),
            m.bossId === 'prism_weaver' ? 4.2 : 3.1,
            7.2
          );
          if (!aux.initialized) {
            aux.initialized = true;
            aux.antiCampTimer = clamp(antiCampCadence * 0.85, 3.0, 5.4);
          }
          aux.antiCampTimer -= bDt;
          if (aux.antiCampTimer <= 0 && !bossTarget.eaten && !bossTarget.downed) {
            triggerStationaryAntiCampStrike(level, bossTarget, monsterPlanet);
            aux.antiCampTimer = antiCampCadence;
          }
        }

        if (!inChoreoMove && !inPostBlinkGrace && m.bossFireTimer <= 0 && !bossTarget.eaten && !bossTarget.downed) {
          fireBossPattern(level, bossTarget);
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
    const feedRadius =
      m.isBoss && freeFloat
        ? Math.max(m.radius + 66, m.radius + player.radius + 54)
        : m.radius + 66;
    level.nearbyMonsterFeed =
      !m.fed && m.vulnerable && !player.eaten && distToMonster < feedRadius;

    if (m.chompAnim > 0) {
      m.chompAnim = Math.max(0, m.chompAnim - dt * 2.2);
    }
  } else {
    level.nearbyMonsterFeed = false;
  }

  // ===== 6. UPDATE BEAMS WITH PLANET & MOON COVER (100% Consistent raycastPlanets!) =====
  const bossBeamAnchorX = freeFloat ? m.x : (monsterPlanet?.x ?? m.x);
  const bossBeamAnchorY = freeFloat ? m.y : (monsterPlanet?.y ?? m.y);
  const bossBeamAnchorRim = freeFloat
    ? m.radius + 6
    : monsterPlanet
      ? (monsterPlanet.shape === 'circle' ? monsterPlanet.radius : planetOuterRadius(monsterPlanet)) + 4
      : m.radius + 6;
  const twinBeamOrbitR = freeFloat ? 78 : 125;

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

    const isTwinEmitterBeam =
      beam.sourceId === -2 || beam.sourceId === -3 || beam.sourceId === -4 || beam.sourceId === -5;

    if (beam.phase === 'telegraph') {
      if (beam.timer <= 0) {
        const isSweep = Math.abs(beam.sweepSpeed) > 0.01;
        const fireDur = isSweep ? (beam.sourceId < 0 ? 1.95 : 2.2) : beam.sourceId < 0 ? 0.48 : 0.46;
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
      if (beam.sweepSpeed !== 0 && !isTwinEmitterBeam) {
        beam.angle += beam.sweepSpeed * dt * worldScale;
      }
    }

    // Twin Seraphs orbiting phantom emitters (-2/-4 Solar, -3/-5 Lunar) track bossSubAngle cleanly!
    if (isTwinEmitterBeam && (freeFloat || monsterPlanet)) {
      const sub = level.monster.bossSubAngle ?? 0;
      const isSolar = beam.sourceId === -2 || beam.sourceId === -4;
      const emitterAng = isSolar ? sub : sub + Math.PI;
      beam.angle =
        beam.sourceId === -2
          ? sub
          : beam.sourceId === -3
            ? sub + Math.PI
            : beam.sourceId === -4
              ? sub + Math.PI * 0.5
              : sub - Math.PI * 0.5;
      beam.x = bossBeamAnchorX + Math.cos(emitterAng) * twinBeamOrbitR;
      beam.y = bossBeamAnchorY + Math.sin(emitterAng) * twinBeamOrbitR;
    }

    const cosA = Math.cos(beam.angle);
    const sinA = Math.sin(beam.angle);

    // Anchor beam origin cleanly outside its emitter/planet rim
    if (srcEnemy) {
      beam.x = srcEnemy.x + srcEnemy.nx * 16;
      beam.y = srcEnemy.y + srcEnemy.ny * 16;
    } else if (beam.sourceId === -1 && (freeFloat || monsterPlanet)) {
      beam.x = bossBeamAnchorX + cosA * bossBeamAnchorRim;
      beam.y = bossBeamAnchorY + sinA * bossBeamAnchorRim;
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
      if (!player.eaten && !player.downed) {
        const endX = beam.x + cosA * beam.actualLength;
        const endY = beam.y + sinA * beam.actualLength;
        const hit = closestPointOnSegment(player.x, player.y, beam.x, beam.y, endX, endY);
        if (
          player.dashTimer > 0 &&
          !player.evadeDodgedThisDash &&
          hit.dist < beam.width * 0.5 + player.radius + 16
        ) {
          triggerZephyrEvadeSuccess(level, player, run);
        } else if (
          player.dashTimer <= 0 &&
          player.invulnTimer <= 0 &&
          (beam.hitCooldown ?? 0) <= 0 &&
          hit.dist < beam.width * 0.5 + player.radius - 3
        ) {
          const knockX = hit.dist > 1e-3 ? hit.x : beam.x;
          const knockY = hit.dist > 1e-3 ? hit.y : beam.y;
          damagePlayer(level, player, run, knockX, knockY, beam.damage, onAegisPop, onShieldBreak);
          beam.hitCooldown = 0.42;
        }
      }
      if (coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
        const gp = coopGuest.player;
        const endX = beam.x + cosA * beam.actualLength;
        const endY = beam.y + sinA * beam.actualLength;
        const hitG = closestPointOnSegment(gp.x, gp.y, beam.x, beam.y, endX, endY);
        if (
          gp.dashTimer > 0 &&
          !gp.evadeDodgedThisDash &&
          hitG.dist < beam.width * 0.5 + gp.radius + 16
        ) {
          triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
        } else if (
          gp.dashTimer <= 0 &&
          gp.invulnTimer <= 0 &&
          (beam.hitCooldown ?? 0) <= 0 &&
          hitG.dist < beam.width * 0.5 + gp.radius - 3
        ) {
          const knockX = hitG.dist > 1e-3 ? hitG.x : beam.x;
          const knockY = hitG.dist > 1e-3 ? hitG.y : beam.y;
          damageCoopGuestPlayer(level, player, run, coopGuest, knockX, knockY, beam.damage);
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
    } else {
      if (!player.eaten && !player.downed) {
        const waveDist = Math.hypot(player.x - pt.x, player.y - pt.y);
        if (
          player.dashTimer > 0 &&
          !player.evadeDodgedThisDash &&
          waveDist <= w.radius + player.radius + 18
        ) {
          triggerZephyrEvadeSuccess(level, player, run);
        } else if (
          player.dashTimer <= 0 &&
          player.invulnTimer <= 0 &&
          !w.hitIds.has(-999) &&
          waveDist <= w.radius + player.radius - 4
        ) {
          w.hitIds.add(-999);
          damagePlayer(level, player, run, pt.x, pt.y, w.damage, onAegisPop, onShieldBreak);
        }
      }
      if (coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
        const gp = coopGuest.player;
        const waveDistG = Math.hypot(gp.x - pt.x, gp.y - pt.y);
        if (
          gp.dashTimer > 0 &&
          !gp.evadeDodgedThisDash &&
          waveDistG <= w.radius + gp.radius + 18
        ) {
          triggerZephyrEvadeSuccess(level, gp, coopGuest.run);
        } else if (
          gp.dashTimer <= 0 &&
          gp.invulnTimer <= 0 &&
          !w.hitIds.has(-997) &&
          waveDistG <= w.radius + gp.radius - 4
        ) {
          w.hitIds.add(-997);
          damageCoopGuestPlayer(level, player, run, coopGuest, pt.x, pt.y, w.damage);
        }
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
        awardStylePoints(level, player, run, 'defensive_block');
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
            awardStylePoints(level, player, run, 'defensive_block');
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
      if (!player.eaten && !player.downed && !player.grounded && player.dashTimer <= 0) {
        const d = Math.hypot(player.x - bh.x, player.y - bh.y);
        if (d < bh.pullRadius && d > 18) {
          const pull = normalize(bh.x - player.x, bh.y - player.y);
          player.vx += pull.x * 230 * bhDt;
          player.vy += pull.y * 230 * bhDt;
        }
      }
      if (coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed && !coopGuest.player.grounded && coopGuest.player.dashTimer <= 0) {
        const gp = coopGuest.player;
        const d = Math.hypot(gp.x - bh.x, gp.y - bh.y);
        if (d < bh.pullRadius && d > 18) {
          const pull = normalize(bh.x - gp.x, bh.y - gp.y);
          gp.vx += pull.x * 230 * bhDt;
          gp.vy += pull.y * 230 * bhDt;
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
        detonateMortar(level, player, run, bh.x, bh.y, bh.damage, onAegisPop, onShieldBreak, coopGuest);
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
    // Enemy bullets always lose lifetime at >= 45% real-time speed so Chrono Field never leaves bullets hanging for 10+s
    p.life -= p.fromPlayer ? pDt : Math.max(pDt, dt * 0.45);

    const rangeInfo = !p.fromPlayer ? enemyProjRangeByProj.get(p) : undefined;
    const exceededRange =
      rangeInfo !== undefined &&
      Math.hypot(p.x - rangeInfo.originX, p.y - rangeInfo.originY) > rangeInfo.maxRange;
    const farFromAllPlayers =
      Math.hypot(p.x - player.x, p.y - player.y) > 780 &&
      (!coopGuest || Math.hypot(p.x - coopGuest.player.x, p.y - coopGuest.player.y) > 780);
    const outOfBounds =
      !p.fromPlayer &&
      (p.x < level.boundsMinX - 220 ||
        p.x > level.boundsMaxX + 220 ||
        p.y < level.boundsMinY - 220 ||
        p.y > level.boundsMaxY + 220 ||
        (level.nodeKind !== 'boss' && farFromAllPlayers));
    const invalidState =
      !Number.isFinite(p.life) || !Number.isFinite(p.x) || !Number.isFinite(p.y);
    if (invalidState || outOfBounds || exceededRange) {
      if (exceededRange && !invalidState) {
        spawnParticles(level, p.x, p.y, 4, p.color, 25, 95, 2, 4.2, 'circle');
      }
      p.dead = true;
      level.projectiles.splice(i, 1);
      continue;
    }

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
        detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak, coopGuest);
      } else if (p.kind === 'firework') {
        detonateFirework(level, p, run);
      } else if (p.kind === 'rocket' || p.kind === 'meteor') {
        detonatePlayerBlast(
          level,
          player,
          run,
          p.x,
          p.y,
          p.blastRadius ?? 80,
          p.damage,
          p.color,
          p.kind === 'rocket',
          isProjectileForceCrit(p)
        );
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
          const u = clamp(Math.max(0, t - Math.max(0, phase)) * freq, 0, 1.15);
          const spd = baseSpd * (0.35 + 1.35 * u * u);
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

      // Planetary orbital curve & backside wrap assist:
      // - Full skimmers (glaive / rivet / staff_orb / arrow): tight 180°+ surface-hugging wrap
      // - Curving ranged shots (pulse / bolt / scatter / firework / rocket / flame): smooth orbital arc around blocking planets!
      const isGravitySkimmer =
        p.kind === 'glaive' || p.kind === 'rivet' || p.kind === 'staff_orb' || p.kind === 'arrow';
      const isPlanetaryCurver =
        p.kind === 'pulse' ||
        p.kind === 'bolt' ||
        p.kind === 'scatter' ||
        p.kind === 'firework' ||
        p.kind === 'rocket' ||
        p.kind === 'flame';
      if (p.fromPlayer && (isGravitySkimmer || isPlanetaryCurver) && level.lockTarget) {
        let hugPlanet: Planet | undefined;
        let forceHug = false;
        const maxHugAlt = isGravitySkimmer ? 92 : 124;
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
            if (candidate && isPlanetSolid(candidate) && samplePlanetSurface(candidate, p.x, p.y).distance < maxHugAlt) {
              hugPlanet = candidate;
              forceHug =
                losBlock !== null ||
                samplePlanetSurface(candidate, level.lockTarget.x, level.lockTarget.y).distance < 38;
            }
          }
        } else if (
          (level.lockTarget.kind === 'boss_core' || level.lockTarget.kind === 'boss_body') &&
          !isBossFreeFloat(level.monster) &&
          level.monster.planetId >= 0
        ) {
          const candidate = findPlanetById(level, level.monster.planetId);
          if (candidate && isPlanetSolid(candidate) && samplePlanetSurface(candidate, p.x, p.y).distance < maxHugAlt) {
            hugPlanet = candidate;
            forceHug =
              losBlock !== null ||
              samplePlanetSurface(candidate, level.lockTarget.x, level.lockTarget.y).distance < 38;
          }
        }

        // Also hug an intervening solid planet while it actively blocks LOS to lockTarget
        if ((!hugPlanet || !forceHug) && losBlock) {
          const blocker = findPlanetById(level, losBlock.planetId);
          if (blocker && isPlanetSolid(blocker) && samplePlanetSurface(blocker, p.x, p.y).distance < maxHugAlt) {
            hugPlanet = blocker;
            forceHug = true;
          }
        }

        if (hugPlanet && forceHug) {
          const hs = samplePlanetSurface(hugPlanet, p.x, p.y);
          const spd = Math.hypot(p.vx, p.vy) || 560;
          const rEff = Math.max(36, planetOuterRadius(hugPlanet) + Math.max(8, hs.distance));
          const hugMult = isGravitySkimmer
            ? p.kind === 'staff_orb'
              ? 1.25
              : 1.45
            : p.kind === 'flame'
              ? 1.45
              : run.mods.gravityCurve
                ? 1.52
                : 1.38;
          const aCentripetal = ((spd * spd) / rEff) * hugMult;
          const aProj = Math.atan2(p.y - hugPlanet.y, p.x - hugPlanet.x);
          const aTgt = Math.atan2(level.lockTarget.y - hugPlanet.y, level.lockTarget.x - hugPlanet.x);
          const hugSign = angleDiff(aProj, aTgt) >= 0 ? 1 : -1;
          const tanAlign = isGravitySkimmer || p.kind === 'flame' ? 2.6 : 2.35;
          p.vx += (-hs.normal.x * aCentripetal + hs.tangentCW.x * hugSign * spd * tanAlign) * pDt;
          p.vy += (-hs.normal.y * aCentripetal + hs.tangentCW.y * hugSign * spd * tanAlign) * pDt;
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
        } else if (!p.fromPlayer) {
          const homingTarget = getNearestLivingPlayer(level, p.x, p.y, player);
          if (!homingTarget.eaten && !homingTarget.downed) {
            tx = homingTarget.x;
            ty = homingTarget.y;
          }
        }
        if (tx !== null && ty !== null) {
          const spd = Math.hypot(p.vx, p.vy) || 200;
          const distToT = Math.hypot(tx - p.x, ty - p.y);
          const desired = normalize(tx - p.x, ty - p.y);
          const cur = normalize(p.vx, p.vy);
          // Crisp post-horizon snap once a wrapping projectile clears the planet and sees the target!
          let effHoming = p.homing;
          if (p.fromPlayer && (isGravitySkimmer || isPlanetaryCurver) && distToT < 280 && distToT > 12) {
            const blocked = raycastPlanets(level.planets, p.x, p.y, tx - p.x, ty - p.y, distToT - 8, null);
            if (!blocked) {
              const spdScale = Math.max(1, spd / 420);
              effHoming = p.homing * (isGravitySkimmer ? 2.5 : 2.6) * spdScale;
            } else if (isPlanetaryCurver) {
              // While a planet blocks LOS, don't pull the projectile straight down into rock;
              // let the orbital centripetal steering wrap it cleanly over the horizon!
              effHoming = p.homing * 0.12;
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

      // Cosmic Weather: solar_wind tailwind boost for player projectiles while gusting!
      let windSpeedMult = 1;
      if (p.fromPlayer && level.weather?.id === 'solar_wind' && level.weather.activePhase) {
        const wx = Math.cos(level.weather.windAngle);
        const wy = Math.sin(level.weather.windAngle);
        const curSpd = Math.hypot(p.vx, p.vy);
        if (curSpd > 10) {
          const align = (p.vx * wx + p.vy * wy) / curSpd;
          if (align > 0.1) {
            p.vx += wx * 165 * align * pDt;
            p.vy += wy * 165 * align * pDt;
            windSpeedMult = 1 + 0.15 * align;
          }
        }
      }

      const prevX = p.x;
      const prevY = p.y;
      p.x += p.vx * pDt * windSpeedMult;
      p.y += p.vy * pDt * windSpeedMult;

      // Collide with solid planets (point check + swept segment anti-tunnel guard for fast/enemy shots)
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
            // Skim smoothly along planet surfaces toward lockTarget!
            const origSpd = Math.hypot(p.vx, p.vy) || 340;
            p.x = s.closest.x + s.normal.x * (p.radius + 2);
            p.y = s.closest.y + s.normal.y * (p.radius + 2);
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
          } else if (p.fromPlayer && (p.planetSkims ?? 0) > 0) {
            // Orbital planet-surface glance/skim: instead of dying on the rock, curved shots
            // glide around the planet rim toward the backside target!
            // Rockets/fireworks only skim while this planet still blocks LOS to target;
            // once on the target's side, they detonate normally for full splash!
            const isBlast = p.kind === 'rocket' || p.kind === 'firework';
            let shouldSkim = !isBlast;
            if (isBlast && level.lockTarget) {
              const dT = Math.hypot(level.lockTarget.x - p.x, level.lockTarget.y - p.y);
              if (dT > 75) {
                const blk = raycastPlanets(
                  level.planets,
                  p.x,
                  p.y,
                  level.lockTarget.x - p.x,
                  level.lockTarget.y - p.y,
                  dT - 8,
                  null
                );
                shouldSkim = blk !== null && blk.planetId === pl.id;
              }
            }
            if (shouldSkim) {
              p.planetSkims = (p.planetSkims ?? 1) - 1;
              const origSpd = (Math.hypot(p.vx, p.vy) || 520) * 0.96;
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
              p.vx = (s.tangentCW.x * sign * 0.99 + s.normal.x * 0.12) * origSpd;
              p.vy = (s.tangentCW.y * sign * 0.99 + s.normal.y * 0.12) * origSpd;
              spawnParticles(level, p.x, p.y, 3, p.color, 35, 115, 1.5, 3.2);
            } else {
              hitPlanet = true;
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
      if (
        !hitPlanet &&
        !isGravitySkimmer &&
        p.kind !== 'flame' &&
        p.kind !== 'katana_wave' &&
        (!p.fromPlayer || p.kind === 'meteor')
      ) {
        const stepDx = p.x - prevX;
        const stepDy = p.y - prevY;
        const stepDist = Math.hypot(stepDx, stepDy);
        if (stepDist > 1.5) {
          const swept = raycastPlanets(
            level.planets,
            prevX,
            prevY,
            stepDx,
            stepDy,
            stepDist + p.radius * 0.5,
            null
          );
          if (swept) {
            p.x = swept.point.x;
            p.y = swept.point.y;
            hitPlanet = true;
            if (p.kind !== 'mortar' && p.kind !== 'firework' && p.kind !== 'rocket') {
              spawnParticles(level, p.x, p.y, 4, p.color, 30, 100, 2, 4);
            }
          }
        }
      }
      if (hitPlanet) {
        if (p.kind === 'mortar') {
          detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak, coopGuest);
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
            p.kind === 'rocket',
            isProjectileForceCrit(p)
          );
        } else if (p.fromPlayer && p.splitStardust) {
          spawnSplitStardust(level, p.x, p.y, p.damage, p.color);
        }
        p.dead = true;
        level.projectiles.splice(i, 1);
        continue;
      }
    }

    if (p.fromPlayer) {
      const projForceCrit = isProjectileForceCrit(p);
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
            applyDamageToEnemy(level, player, run, e.id, p.damage, {
              ignoreShield: true,
              forceCrit: projForceCrit,
            });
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
              p.kind === 'rocket',
              projForceCrit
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
            forceCrit: projForceCrit,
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
              applyDamageToCore(level, player, run, c.id, p.damage, { forceCrit: projForceCrit });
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
                p.kind === 'rocket',
                projForceCrit
              );
              p.dead = true;
              break;
            }
            applyDamageToCore(level, player, run, c.id, p.damage, {
              allowSplitStardust: p.splitStardust,
              bonusCrit: twinAirCrit,
              forceCrit: projForceCrit,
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
            applyDamageToBossBody(level, player, run, p.damage, { forceCrit: projForceCrit });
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
              p.kind === 'rocket',
              projForceCrit
            );
            p.dead = true;
          } else {
            applyDamageToBossBody(level, player, run, p.damage, {
              allowSplitStardust: p.splitStardust,
              bonusCrit: twinAirCrit,
              forceCrit: projForceCrit,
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
    } else {
      let consumedByPlayer = false;
      if (!player.eaten && !player.downed) {
        // Enemy projectile hits player & Zephyr dodge-through detection (dashing slices cleanly through bullets!)
        const distToPlayer = Math.hypot(p.x - player.x, p.y - player.y);
        if (
          player.dashTimer > 0 &&
          !player.evadeDodgedThisDash &&
          distToPlayer <= p.radius + player.radius + 18
        ) {
          triggerZephyrEvadeSuccess(level, player, run);
        }
        if (
          player.dashTimer <= 0 &&
          distToPlayer <= p.radius + player.radius - 2
        ) {
          p.dead = true;
          level.projectiles.splice(i, 1);
          consumedByPlayer = true;
          if (player.invulnTimer <= 0) {
            if (p.chill) {
              if (run.mods.allTerrain) {
                player.chillTimer = 0;
              } else {
                player.chillTimer = Math.max(player.chillTimer, 1.6);
              }
            }
            if (p.kind === 'mortar') {
              detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak, coopGuest);
            } else {
              damagePlayer(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak);
            }
          } else {
            // Harmlessly dissipate bullets contacting the player during invulnerability frames
            spawnParticles(level, p.x, p.y, 5, '#74f2ff', 30, 105, 2, 4.2, 'diamond');
          }
          continue;
        } else {
          if (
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
          // Unconditional Star Orbit Style Rank graze detection (works with or without grazeCharge relic)
          if (
            (player.styleGrazeCd ?? 0) <= 0 &&
            !p.hitIds.has(-998) &&
            distToPlayer <= player.radius + p.radius + 26
          ) {
            p.hitIds.add(-998);
            awardStylePoints(level, player, run, 'graze');
          }
        }
      }

      if (!consumedByPlayer && coopGuest && !coopGuest.player.eaten && !coopGuest.player.downed) {
        const gp = coopGuest.player;
        const gr = coopGuest.run;
        const distToGuest = Math.hypot(p.x - gp.x, p.y - gp.y);
        if (
          gp.dashTimer > 0 &&
          !gp.evadeDodgedThisDash &&
          distToGuest <= p.radius + gp.radius + 18
        ) {
          triggerZephyrEvadeSuccess(level, gp, gr);
        }
        if (gp.dashTimer <= 0 && distToGuest <= p.radius + gp.radius - 2) {
          p.dead = true;
          level.projectiles.splice(i, 1);
          if (gp.invulnTimer <= 0) {
            if (p.chill) {
              if (gr.mods.allTerrain) {
                gp.chillTimer = 0;
              } else {
                gp.chillTimer = Math.max(gp.chillTimer, 1.6);
              }
            }
            if (p.kind === 'mortar') {
              detonateMortar(level, player, run, p.x, p.y, p.damage, onAegisPop, onShieldBreak, coopGuest);
            } else {
              damageCoopGuestPlayer(level, player, run, coopGuest, p.x, p.y, p.damage);
            }
          } else {
            spawnParticles(level, p.x, p.y, 5, '#74f2ff', 30, 105, 2, 4.2, 'diamond');
          }
          continue;
        } else {
          if (
            gr.mods.grazeCharge &&
            gp.grazeCooldown <= 0 &&
            !p.hitIds.has(-996) &&
            distToGuest < gp.radius + p.radius + 28 &&
            distToGuest > gp.radius + p.radius
          ) {
            p.hitIds.add(-996);
            gp.grazeCooldown = 0.28;
            gr.mp = Math.min(gr.maxMp, gr.mp + 4);
            gp.tacticalCooldown = Math.max(0, gp.tacticalCooldown - 0.45);
            spawnParticles(
              level,
              (gp.x + p.x) * 0.5,
              (gp.y + p.y) * 0.5,
              8,
              '#ffeaa7',
              45,
              155,
              2,
              5,
              'diamond'
            );
            addFloatingText(level, gp.x, gp.y - 24, '擦弹 +4蓝', '#ffeaa7', 0.9);
          }
          if (
            (gp.styleGrazeCd ?? 0) <= 0 &&
            !p.hitIds.has(-995) &&
            distToGuest <= gp.radius + p.radius + 26
          ) {
            p.hitIds.add(-995);
            awardStylePoints(level, gp, gr, 'graze');
          }
        }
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
    if (!player.eaten && !player.downed && d < run.mods.magnetRadius) {
      pk.freeFlying = true;
      const pull = normalize(player.x - pk.x, player.y - pk.y);
      const speed = 420 * (1 - d / (run.mods.magnetRadius * 1.25));
      pk.vx = pull.x * Math.max(195, speed);
      pk.vy = pull.y * Math.max(195, speed);
    }

    if (!player.eaten && !player.downed && d < player.radius + 14) {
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
