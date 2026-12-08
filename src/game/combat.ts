import { sfx } from './audio';
import { getCharacter, SHARED_DASH_COOLDOWN } from './data/characters';
import { normalize, pointOnPlanetAtAngle, samplePlanetSurface } from './math';
import {
  addFloatingText,
  addScreenShake,
  damagePlayer,
  findPlanetById,
  selectGravityPlanet,
  spawnParticles,
} from './physics';
import type { LevelState, LockTarget, PlayerState, RunState, Vec2 } from './types';

let projIdSeq = 10000;

function cancelBeamsFromSource(level: LevelState, sourceId: number): void {
  for (const b of level.beams) {
    if (b.sourceId === sourceId) {
      b.dead = true;
    }
  }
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
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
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
  onAegisPop: () => void
): void {
  const blastRadius = 48;
  level.slashes.push({
    x,
    y,
    radius: 10,
    maxRadius: blastRadius,
    timer: 0.28,
    duration: 0.28,
    color: '#ff9f43',
    kind: 'mortar_blast',
  });
  sfx.mortarPop();
  spawnParticles(level, x, y, 12, '#ff9f43', 45, 165, 3, 6, 'circle');
  if (!player.eaten && Math.hypot(player.x - x, player.y - y) <= blastRadius) {
    damagePlayer(level, player, run, x, y, onAegisPop);
  }
}

export function findLockTarget(level: LevelState, player: PlayerState, run: RunState): LockTarget | null {
  const maxRange = 375 + run.mods.lockRangeBonus;
  let best: LockTarget | null = null;
  let bestScore = Infinity;

  // 1. Boss parasitic cores (high priority!)
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      const d = Math.hypot(c.x - player.x, c.y - player.y);
      if (d <= maxRange * 1.15) {
        const score = d * 0.85;
        if (score < bestScore) {
          bestScore = score;
          best = { kind: 'boss_core', id: c.id, x: c.x, y: c.y, radius: c.radius, dist: d };
        }
      }
    }
  }

  // 2. Enemies (all kinds; ranged/laser threats get smart priority)
  for (const e of level.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d <= maxRange) {
      const priorityMult =
        e.kind === 'laser_tower'
          ? 0.9
          : e.kind === 'spitter' || e.kind === 'bomber'
            ? 0.91
            : e.kind === 'turret'
              ? 0.92
              : 1;
      const score = d * priorityMult;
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
      const score = d * 0.82;
      if (score < bestScore) {
        bestScore = score;
        best = { kind: 'missile', id: p.id, x: p.x, y: p.y, radius: p.radius + 4, dist: d };
      }
    }
  }

  return best;
}

function rollDamage(base: number, run: RunState): { amount: number; crit: boolean } {
  const crit = Math.random() < run.mods.critChance;
  const amount = Math.round(base * run.mods.damageMult * (crit ? 1.75 : 1));
  return { amount: Math.max(1, amount), crit };
}

function registerKill(level: LevelState, player: PlayerState, run: RunState, x: number, y: number, rewardDiamonds: number): void {
  level.killsInStage += 1;
  run.totalKills += 1;

  // Drop collectible diamonds
  for (let i = 0; i < rewardDiamonds; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 65 + Math.random() * 85;
    level.pickups.push({
      id: ++projIdSeq,
      kind: 'diamond',
      x,
      y,
      planetId: -1,
      angle: 0,
      altitude: 0,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      freeFlying: true,
      collected: false,
      bobPhase: Math.random() * Math.PI * 2,
      value: 1,
    });
  }

  // Kill CD refund relic
  if (run.mods.killCdRefund > 0) {
    player.dashCooldown = Math.max(0, player.dashCooldown - run.mods.killCdRefund);
    player.tacticalCooldown = Math.max(0, player.tacticalCooldown - run.mods.killCdRefund);
  }

  // Vampire kills heal relic
  if (run.mods.vampireKills > 0) {
    run.vampireCounter += 1;
    if (run.vampireCounter >= run.mods.vampireKills) {
      run.vampireCounter = 0;
      if (run.hp < run.maxHp) {
        run.hp += 1;
        addFloatingText(level, player.x, player.y - 26, '+1 ♥ 嗜血回复', '#ff5e7e', 1.05);
        spawnParticles(level, player.x, player.y, 10, '#ff5e7e', 50, 140, 3, 6, 'diamond');
      }
    }
  }
}

function applyDamageToEnemy(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  enemyId: number,
  baseDmg: number,
  stunDur = 0
): void {
  const e = level.enemies.find((en) => en.id === enemyId && !en.dead);
  if (!e) return;
  const { amount, crit } = rollDamage(baseDmg, run);
  e.hp -= amount;
  e.hitFlash = 0.14;
  if (stunDur > 0) {
    e.stunTimer = Math.max(e.stunTimer, stunDur);
    if (e.kind === 'laser_tower') {
      cancelBeamsFromSource(level, e.id);
      e.chargeProgress = 0;
    }
  }
  sfx.hit(crit);
  addFloatingText(level, e.x, e.y - 16, crit ? `${amount}!` : `${amount}`, crit ? '#ffd166' : '#ffffff', crit ? 1.25 : 0.95);
  spawnParticles(level, e.x, e.y, crit ? 9 : 5, crit ? '#ffd166' : '#ffffff', 50, 170, 2, 5);

  if (e.hp <= 0) {
    e.dead = true;
    if (e.kind === 'laser_tower') {
      cancelBeamsFromSource(level, e.id);
    }
    sfx.enemyDie();
    addScreenShake(level, 4.5, 0.14);
    spawnParticles(
      level,
      e.x,
      e.y,
      16,
      e.kind === 'crystal' ? '#5cf2ff' : '#ff5e7e',
      70,
      230,
      3,
      7,
      'diamond'
    );
    registerKill(level, player, run, e.x, e.y, e.rewardDiamonds);
  }
}

function applyDamageToCore(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  coreId: number,
  baseDmg: number
): void {
  const core = level.monster.cores.find((c) => c.id === coreId && !c.dead);
  if (!core) return;
  const { amount, crit } = rollDamage(baseDmg, run);
  core.hp -= amount;
  core.hitFlash = 0.15;
  sfx.hit(crit);
  addFloatingText(level, core.x, core.y - 18, crit ? `${amount}!` : `${amount}`, crit ? '#ffd166' : '#ff9ff3', crit ? 1.25 : 1);
  spawnParticles(level, core.x, core.y, 7, '#ff9ff3', 60, 180, 3, 6, 'diamond');

  if (core.hp <= 0) {
    core.dead = true;
    sfx.enemyDie();
    addScreenShake(level, 8, 0.24);
    spawnParticles(level, core.x, core.y, 22, '#ff6b81', 80, 280, 4, 9, 'diamond');
    registerKill(level, player, run, core.x, core.y, 5);

    // Check if all Boss parasitic cores are destroyed!
    if (level.monster.cores.every((c) => c.dead)) {
      level.monster.vulnerable = true;
      level.monster.bossTelegraph = 0;
      addScreenShake(level, 12, 0.35);
      addFloatingText(level, level.monster.x, level.monster.y - 54, '护盾破碎! 跳进嘴里喂食!', '#ffd166', 1.4);
      // Clear enemy projectiles & active beams cleanly
      for (const p of level.projectiles) {
        if (!p.fromPlayer) p.dead = true;
      }
      for (const b of level.beams) {
        b.dead = true;
      }
    }
  }
}

export function fireWeapon(level: LevelState, player: PlayerState, run: RunState): void {
  if (player.eaten || player.fireCooldown > 0) return;

  const chronoBoost = level.chronoTimer > 0 ? 1.35 : 1;
  const rateMult = run.mods.fireRateMult * chronoBoost;

  // Aim at auto-lock target, or facing tangent if none locked
  const target = level.lockTarget;
  const tangentCW = { x: -player.ny, y: player.nx };
  let dir: Vec2;
  if (target) {
    dir = normalize(target.x - player.x, target.y - player.y);
  } else {
    dir = normalize(tangentCW.x * player.facing + player.nx * 0.14, tangentCW.y * player.facing + player.ny * 0.14);
  }

  const baseAngle = Math.atan2(dir.y, dir.x);
  const extra = run.mods.extraProjectiles;

  if (player.weaponId === 'arc_zapper') {
    // Instant Chain Lightning!
    player.fireCooldown = 0.36 / rateMult;
    sfx.shoot('arc');
    fireChainLightning(level, player, run, target, 2 + extra);
    return;
  }

  if (player.weaponId === 'pulse_blaster') {
    player.fireCooldown = 0.21 / rateMult;
    sfx.shoot('pulse');
    const count = 1 + extra;
    for (let i = 0; i < count; i++) {
      const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.14;
      const a = baseAngle + spread;
      const speed = 560;
      level.projectiles.push({
        id: ++projIdSeq,
        fromPlayer: true,
        kind: 'pulse',
        x: player.x + Math.cos(a) * 14,
        y: player.y + Math.sin(a) * 14,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5.5,
        damage: 14,
        life: 0.95,
        maxLife: 0.95,
        gravityFactor: 0.26,
        homing: 1.6 + run.mods.homingBonus * 3.0,
        pierce: run.mods.pierceBonus,
        hitIds: new Set<number>(),
        spin: 0,
        color: '#5cf2ff',
        trail: [],
        dead: false,
      });
    }
  } else if (player.weaponId === 'orbit_glaive') {
    player.fireCooldown = 0.39 / rateMult;
    sfx.shoot('glaive');
    const count = 1 + extra;
    for (let i = 0; i < count; i++) {
      const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.22;
      const a = baseAngle + spread;
      const speed = 440;
      level.projectiles.push({
        id: ++projIdSeq,
        fromPlayer: true,
        kind: 'glaive',
        x: player.x + Math.cos(a) * 14,
        y: player.y + Math.sin(a) * 14,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 9,
        damage: 20,
        life: 1.55,
        maxLife: 1.55,
        gravityFactor: 0.85, // Curves dramatically around planets!
        homing: 2.2 + run.mods.homingBonus * 3.2,
        pierce: 2 + run.mods.pierceBonus,
        hitIds: new Set<number>(),
        spin: 0,
        color: '#ff5e7e',
        trail: [],
        dead: false,
      });
    }
  } else if (player.weaponId === 'starburst_scatter') {
    player.fireCooldown = 0.45 / rateMult;
    sfx.shoot('scatter');
    const count = 3 + extra;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.19;
      const a = baseAngle + spread;
      const speed = 510 + (Math.random() - 0.5) * 40;
      level.projectiles.push({
        id: ++projIdSeq,
        fromPlayer: true,
        kind: 'scatter',
        x: player.x + Math.cos(a) * 14,
        y: player.y + Math.sin(a) * 14,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 5,
        damage: 11,
        life: 0.62,
        maxLife: 0.62,
        gravityFactor: 0.2,
        homing: 0.8 + run.mods.homingBonus * 2.5,
        pierce: run.mods.pierceBonus,
        hitIds: new Set<number>(),
        spin: 0,
        color: '#ffd166',
        trail: [],
        dead: false,
      });
    }
  }
}

function fireChainLightning(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  initialTarget: LockTarget | null,
  maxChains: number
): void {
  const points: Vec2[] = [{ x: player.x, y: player.y }];
  const visited = new Set<string>();

  if (!initialTarget) {
    // Visual spark forward along tangent when no enemy is locked
    const tangentCW = { x: -player.ny, y: player.nx };
    points.push({
      x: player.x + tangentCW.x * player.facing * 115,
      y: player.y + tangentCW.y * player.facing * 115,
    });
    level.lightnings.push({ points, timer: 0.16, duration: 0.16, color: '#a29bfe' });
    return;
  }

  let currX = player.x;
  let currY = player.y;
  let nextTarget: LockTarget | null = initialTarget;

  for (let hop = 0; hop < maxChains && nextTarget; hop++) {
    points.push({ x: nextTarget.x, y: nextTarget.y });
    visited.add(`${nextTarget.kind}:${nextTarget.id}`);

    const dmg = hop === 0 ? 19 : 14;
    if (nextTarget.kind === 'enemy') {
      applyDamageToEnemy(level, player, run, nextTarget.id, dmg, 0.25);
    } else if (nextTarget.kind === 'boss_core') {
      applyDamageToCore(level, player, run, nextTarget.id, dmg);
    } else if (nextTarget.kind === 'missile') {
      const m = level.projectiles.find((p) => p.id === nextTarget!.id && !p.dead);
      if (m) {
        m.dead = true;
        spawnParticles(level, m.x, m.y, 10, '#a29bfe', 50, 170, 3, 6, 'diamond');
      }
    }

    currX = nextTarget.x;
    currY = nextTarget.y;

    // Find next nearby unvisited target within 195px
    let candidate: LockTarget | null = null;
    let bestD = 195;
    for (const e of level.enemies) {
      if (e.dead || visited.has(`enemy:${e.id}`)) continue;
      const d = Math.hypot(e.x - currX, e.y - currY);
      if (d < bestD) {
        bestD = d;
        candidate = { kind: 'enemy', id: e.id, x: e.x, y: e.y, radius: e.radius, dist: d };
      }
    }
    if (level.monster.isBoss && !level.monster.vulnerable) {
      for (const c of level.monster.cores) {
        if (c.dead || visited.has(`boss_core:${c.id}`)) continue;
        const d = Math.hypot(c.x - currX, c.y - currY);
        if (d < bestD) {
          bestD = d;
          candidate = { kind: 'boss_core', id: c.id, x: c.x, y: c.y, radius: c.radius, dist: d };
        }
      }
    }
    nextTarget = candidate;
  }

  level.lightnings.push({ points, timer: 0.2, duration: 0.2, color: '#a29bfe' });
}

/**
 * Shared Mobility Skill: Phase Dash (共有位移技能)
 */
export function triggerDash(level: LevelState, player: PlayerState, run: RunState, moveDir: number): void {
  if (player.eaten || player.dashCooldown > 0 || player.dashTimer > 0) return;

  const dirSign = moveDir !== 0 ? moveDir : player.facing;
  const tangentCW = { x: -player.ny, y: player.nx };
  // Slight upward lift so dashing along a planet launches cleanly over hazards/gaps
  const dashDir = normalize(
    tangentCW.x * dirSign + player.nx * (player.grounded ? 0.28 : 0.14),
    tangentCW.y * dirSign + player.ny * (player.grounded ? 0.28 : 0.14)
  );

  player.dashDirX = dashDir.x;
  player.dashDirY = dashDir.y;
  player.dashTimer = 0.16;
  player.invulnTimer = Math.max(player.invulnTimer, 0.24);
  player.dashMaxCooldown = SHARED_DASH_COOLDOWN * run.mods.cooldownMult;
  player.dashCooldown = player.dashMaxCooldown;
  player.squashX = 1.45;
  player.squashY = 0.65;

  sfx.dash();
  spawnParticles(level, player.x, player.y, 12, '#ffffff', 50, 180, 3, 6, 'diamond');

  if (run.mods.dashExplosion) {
    triggerRadialBlast(level, player, run, player.x, player.y, 130, 26, '#ff5e7e', 'dash_blast', 0.4);
  }
}

/**
 * Character-Unique Tactical Skill (角色专属 CD 战术技能)
 */
export function triggerTacticalSkill(level: LevelState, player: PlayerState, run: RunState): void {
  if (player.eaten || player.tacticalCooldown > 0) return;

  const char = getCharacter(run.characterId);
  player.tacticalMaxCooldown = char.tacticalSkillCooldown * run.mods.cooldownMult;
  player.tacticalCooldown = player.tacticalMaxCooldown;

  switch (char.tacticalSkillId) {
    case 'gravity_nova': {
      sfx.skill('nova');
      addScreenShake(level, 8, 0.22);
      triggerRadialBlast(level, player, run, player.x, player.y, 180, 38, '#5cf2ff', 'nova', 0.8);
      addFloatingText(level, player.x, player.y - 26, '重力震荡!', '#5cf2ff', 1.15);
      break;
    }
    case 'phantom_slash': {
      sfx.skill('slash');
      addScreenShake(level, 7, 0.2);
      triggerRadialBlast(level, player, run, player.x, player.y, 155, 52, '#ff5e7e', 'slash', 0.3);
      addFloatingText(level, player.x, player.y - 26, '幻影环斩!', '#ff5e7e', 1.15);
      break;
    }
    case 'chrono_field': {
      sfx.skill('chrono');
      level.chronoTimer = 3.6;
      level.slashes.push({
        x: player.x,
        y: player.y,
        radius: 16,
        maxRadius: 280,
        timer: 0.42,
        duration: 0.42,
        color: '#ffd166',
        kind: 'chrono',
      });
      addFloatingText(level, player.x, player.y - 28, '时空缓滞!', '#ffd166', 1.2);
      break;
    }
    case 'aegis_overdrive': {
      sfx.skill('aegis');
      player.shieldActive = true;
      player.aegisActive = true;
      player.shieldTimer = 5.0;
      spawnParticles(level, player.x, player.y, 14, '#a29bfe', 50, 170, 3, 6, 'diamond');
      addFloatingText(level, player.x, player.y - 28, '过载护盾!', '#a29bfe', 1.15);
      break;
    }
  }
}

export function triggerAegisEmp(level: LevelState, player: PlayerState, run: RunState): void {
  sfx.skill('nova');
  addScreenShake(level, 7, 0.2);
  triggerRadialBlast(level, player, run, player.x, player.y, 175, 34, '#a29bfe', 'emp', 1.6);
  addFloatingText(level, player.x, player.y - 28, 'EMP 震荡!', '#a29bfe', 1.15);
}

function triggerRadialBlast(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  x: number,
  y: number,
  radius: number,
  damage: number,
  color: string,
  kind: 'nova' | 'slash' | 'emp' | 'dash_blast',
  stunDur: number
): void {
  level.slashes.push({
    x,
    y,
    radius: 14,
    maxRadius: radius,
    timer: 0.3,
    duration: 0.3,
    color,
    kind,
  });

  // Damage enemies
  for (const e of level.enemies) {
    if (e.dead) continue;
    if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
      applyDamageToEnemy(level, player, run, e.id, damage, stunDur);
    }
  }

  // Damage Boss cores
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      if (Math.hypot(c.x - x, c.y - y) <= radius + c.radius) {
        applyDamageToCore(level, player, run, c.id, damage);
      }
    }
  }

  // Destroy all enemy projectiles (missile, boss_orb, spread_orb, mortar) inside blast!
  for (const p of level.projectiles) {
    if (p.dead || p.fromPlayer) continue;
    if (Math.hypot(p.x - x, p.y - y) <= radius + p.radius) {
      p.dead = true;
      spawnParticles(level, p.x, p.y, 7, color, 40, 150, 2, 5, 'diamond');
    }
  }
}

export function updateCombatAndWorld(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number,
  worldScale: number
): void {
  const onAegisPop = () => triggerAegisEmp(level, player, run);

  // Update lock-on target
  level.lockTarget = findLockTarget(level, player, run);

  // ===== UPDATE ENEMIES =====
  for (const e of level.enemies) {
    if (e.dead) continue;
    const host = findPlanetById(level, e.planetId);
    if (!host || host.crumbleState === 'collapsed') {
      if (e.kind === 'laser_tower') {
        cancelBeamsFromSource(level, e.id);
      }
      e.chargeProgress = 0;
      continue;
    }

    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.chargeProgress = 0;
      if (e.kind === 'laser_tower') {
        cancelBeamsFromSource(level, e.id);
      }
    } else if (e.kind === 'crawler') {
      const distPlayer = Math.hypot(player.x - e.x, player.y - e.y);
      const onSamePlanet =
        !player.eaten && (player.planetId === e.planetId || player.gravityPlanetId === e.planetId);
      const surging = onSamePlanet && distPlayer <= 115;
      if (surging) {
        e.chargeProgress = Math.min(1, e.chargeProgress + dt * 4.5);
      } else {
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 3.5);
      }
      const speedMult = surging ? 1.35 : 1;
      e.angle += e.dir * e.speed * speedMult * dt * worldScale;
    } else if (e.kind === 'turret') {
      const distPlayer = Math.hypot(player.x - e.x, player.y - e.y);
      const telegraphWindow = 0.7;
      if (distPlayer < 520 && !player.eaten) {
        e.fireTimer -= dt * worldScale;
        if (e.fireTimer <= telegraphWindow) {
          e.chargeProgress = Math.min(1, Math.max(0, 1 - e.fireTimer / telegraphWindow));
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
          level.projectiles.push({
            id: ++projIdSeq,
            fromPlayer: false,
            kind: 'missile',
            x: sx,
            y: sy,
            vx: aim.x * 152,
            vy: aim.y * 152,
            radius: 7,
            damage: 1,
            life: 3.6,
            maxLife: 3.6,
            gravityFactor: 0,
            homing: 1.55,
            pierce: 0,
            hitIds: new Set<number>(),
            spin: 0,
            color: '#ff4d6d',
            trail: [],
            dead: false,
          });
          spawnParticles(level, sx, sy, 6, '#ffbe76', 35, 100, 2, 4);
        }
      } else {
        e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
    } else if (e.kind === 'spitter') {
      const distPlayer = Math.hypot(player.x - e.x, player.y - e.y);
      const telegraphWindow = 0.65;
      if (distPlayer < 490 && !player.eaten) {
        e.fireTimer -= dt * worldScale;
        if (e.fireTimer <= telegraphWindow) {
          e.chargeProgress = Math.min(1, Math.max(0, 1 - e.fireTimer / telegraphWindow));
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
            level.projectiles.push({
              id: ++projIdSeq,
              fromPlayer: false,
              kind: 'spread_orb',
              x: sx,
              y: sy,
              vx: Math.cos(a) * 175,
              vy: Math.sin(a) * 175,
              radius: 6.5,
              damage: 1,
              life: 2.8,
              maxLife: 2.8,
              gravityFactor: 0,
              homing: 0,
              pierce: 0,
              hitIds: new Set<number>(),
              spin: 0,
              color: '#ff9f43',
              trail: [],
              dead: false,
            });
          }
          sfx.enemySpread();
          spawnParticles(level, sx, sy, 7, '#ff9f43', 35, 110, 2, 5);
        }
      } else {
        e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
    } else if (e.kind === 'laser_tower') {
      const activeBeam = level.beams.find((b) => !b.dead && b.sourceId === e.id);
      if (activeBeam) {
        // Pause fireTimer cleanly while this tower's beam is telegraphing or firing
        e.fireTimer = e.fireInterval;
        e.aimAngle = activeBeam.angle;
        e.chargeProgress =
          activeBeam.phase === 'firing'
            ? 1
            : Math.min(1, Math.max(0, 1 - activeBeam.timer / Math.max(0.01, activeBeam.maxTimer)));
      } else {
        const distPlayer = Math.hypot(player.x - e.x, player.y - e.y);
        const telegraphWindow = 0.5;
        if (distPlayer < 540 && !player.eaten) {
          e.fireTimer -= dt * worldScale;
          if (e.fireTimer <= telegraphWindow) {
            e.chargeProgress = Math.min(1, Math.max(0, 1 - e.fireTimer / telegraphWindow));
            e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
          } else {
            e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
          }
          if (e.fireTimer <= 0) {
            e.fireTimer = e.fireInterval;
            const sx = e.x + e.nx * 12;
            const sy = e.y + e.ny * 12;
            const aim = Math.atan2(player.y - sy, player.x - sx);
            e.aimAngle = aim;
            level.beams.push({
              id: ++projIdSeq,
              sourceId: e.id,
              x: sx,
              y: sy,
              angle: aim,
              length: 560,
              width: 14,
              phase: 'telegraph',
              timer: 0.95,
              maxTimer: 0.95,
              color: '#ff4d6d',
              dead: false,
            });
          }
        } else {
          e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
          e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
        }
      }
    } else if (e.kind === 'bomber') {
      const distPlayer = Math.hypot(player.x - e.x, player.y - e.y);
      const telegraphWindow = 0.65;
      if (distPlayer < 520 && !player.eaten) {
        e.fireTimer -= dt * worldScale;
        if (e.fireTimer <= telegraphWindow) {
          e.chargeProgress = Math.min(1, Math.max(0, 1 - e.fireTimer / telegraphWindow));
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
          level.projectiles.push({
            id: ++projIdSeq,
            fromPlayer: false,
            kind: 'mortar',
            x: sx,
            y: sy,
            vx: lobDir.x * 235,
            vy: lobDir.y * 235,
            radius: 8,
            damage: 1,
            life: 2.6,
            maxLife: 2.6,
            gravityFactor: 0.72,
            homing: 0,
            pierce: 0,
            hitIds: new Set<number>(),
            spin: 0,
            color: '#ffbe76',
            trail: [],
            dead: false,
          });
          spawnParticles(level, sx, sy, 6, '#ffbe76', 35, 110, 2, 5);
        }
      } else {
        e.fireTimer = Math.max(e.fireTimer, telegraphWindow);
        e.chargeProgress = Math.max(0, e.chargeProgress - dt * 4);
      }
    } else {
      e.chargeProgress = 0;
    }

    const pt = pointOnPlanetAtAngle(host, e.angle, e.radius - 1);
    e.x = pt.x;
    e.y = pt.y;
    e.nx = pt.nx;
    e.ny = pt.ny;

    // Contact damage with player (crystals don't hurt)
    if (e.kind !== 'crystal' && !player.eaten) {
      const dist = Math.hypot(player.x - e.x, player.y - e.y);
      if (dist < player.radius + e.radius - 3) {
        damagePlayer(level, player, run, e.x, e.y, onAegisPop);
      }
    }
  }

  // ===== UPDATE SPIKES =====
  if (!player.eaten) {
    for (const s of level.spikes) {
      if (s.dead) continue;
      const host = findPlanetById(level, s.planetId);
      if (!host || host.crumbleState === 'collapsed') continue;

      for (let i = 0; i < s.count; i++) {
        const offset = (i - (s.count - 1) / 2) * (s.widthAngle / Math.max(1, s.count - 1));
        const pt = pointOnPlanetAtAngle(host, s.angle + offset, 9);
        if (Math.hypot(player.x - pt.x, player.y - pt.y) < player.radius + 7) {
          damagePlayer(level, player, run, pt.x, pt.y, onAegisPop);
          break;
        }
      }
    }
  }

  // ===== UPDATE MONSTER & BOSS =====
  const monsterPlanet = findPlanetById(level, level.monster.planetId);
  if (monsterPlanet) {
    const m = level.monster;
    const mPt = pointOnPlanetAtAngle(monsterPlanet, m.angle, m.isBoss ? 24 : 16);
    m.x = mPt.x;
    m.y = mPt.y;
    m.nx = mPt.nx;
    m.ny = mPt.ny;

    // Boss cores orbit & Boss cycles 3 telegraphed attack patterns while shielded
    if (m.isBoss && !m.fed) {
      m.bossPhaseAngle += dt * 0.72 * worldScale;
      for (const c of m.cores) {
        if (c.dead) continue;
        if (c.hitFlash > 0) c.hitFlash = Math.max(0, c.hitFlash - dt);
        const a = c.orbitAngle + m.bossPhaseAngle;
        c.x = monsterPlanet.x + Math.cos(a) * c.orbitDist;
        c.y = monsterPlanet.y + Math.sin(a) * c.orbitDist;

        if (!player.eaten && Math.hypot(player.x - c.x, player.y - c.y) < player.radius + c.radius - 2) {
          damagePlayer(level, player, run, c.x, c.y, onAegisPop);
        }
      }

      if (!m.vulnerable) {
        const bossTelegraphWindow = 0.7;
        m.bossFireTimer -= dt * worldScale;
        if (!player.eaten && m.bossFireTimer <= bossTelegraphWindow) {
          m.bossTelegraph = Math.min(1, Math.max(0, 1 - m.bossFireTimer / bossTelegraphWindow));
        } else {
          m.bossTelegraph = Math.max(0, m.bossTelegraph - dt * 4);
        }

        if (m.bossFireTimer <= 0 && !player.eaten) {
          const pattern = ((m.bossPatternIndex % 3) + 3) % 3;
          const aimToPlayer = Math.atan2(player.y - monsterPlanet.y, player.x - monsterPlanet.x);

          if (pattern === 0) {
            // Pattern 0: Spiral Volley (evenly spaced rotating ring with clear dodgeable gaps)
            const orbCount = 6 + level.sectorIndex;
            for (let i = 0; i < orbCount; i++) {
              const oa = m.bossPhaseAngle + (i / orbCount) * Math.PI * 2;
              level.projectiles.push({
                id: ++projIdSeq,
                fromPlayer: false,
                kind: 'boss_orb',
                x: monsterPlanet.x + Math.cos(oa) * (monsterPlanet.radius + 18),
                y: monsterPlanet.y + Math.sin(oa) * (monsterPlanet.radius + 18),
                vx: Math.cos(oa) * 148,
                vy: Math.sin(oa) * 148,
                radius: 8,
                damage: 1,
                life: 3.6,
                maxLife: 3.6,
                gravityFactor: 0,
                homing: 0,
                pierce: 0,
                hitIds: new Set<number>(),
                spin: 0,
                color: '#ff6b81',
                trail: [],
                dead: false,
              });
            }
            m.bossFireTimer = Math.max(1.7, 2.6 - level.sectorIndex * 0.28);
          } else if (pattern === 1) {
            // Pattern 1: 5-orb Aimed Fan (±0.52 rad spread)
            const fanCount = 5;
            for (let i = 0; i < fanCount; i++) {
              const offset = ((i - (fanCount - 1) / 2) / ((fanCount - 1) / 2)) * 0.52;
              const oa = aimToPlayer + offset;
              level.projectiles.push({
                id: ++projIdSeq,
                fromPlayer: false,
                kind: 'spread_orb',
                x: monsterPlanet.x + Math.cos(oa) * (monsterPlanet.radius + 18),
                y: monsterPlanet.y + Math.sin(oa) * (monsterPlanet.radius + 18),
                vx: Math.cos(oa) * 185,
                vy: Math.sin(oa) * 185,
                radius: 7,
                damage: 1,
                life: 3.2,
                maxLife: 3.2,
                gravityFactor: 0,
                homing: 0,
                pierce: 0,
                hitIds: new Set<number>(),
                spin: 0,
                color: '#ff6b81',
                trail: [],
                dead: false,
              });
            }
            sfx.enemySpread();
            m.bossFireTimer = Math.max(1.7, 2.6 - level.sectorIndex * 0.28);
          } else {
            // Pattern 2: Twin Telegraphed V-Beams (center gap & outer flanks are safe!)
            for (const offset of [-0.36, 0.36]) {
              level.beams.push({
                id: ++projIdSeq,
                sourceId: -1,
                x: monsterPlanet.x,
                y: monsterPlanet.y,
                angle: aimToPlayer + offset,
                length: 580,
                width: 16,
                phase: 'telegraph',
                timer: 1.05,
                maxTimer: 1.05,
                color: '#ff4d6d',
                dead: false,
              });
            }
            m.bossFireTimer = Math.max(2.4, 3.1 - level.sectorIndex * 0.25);
          }

          m.bossPatternIndex = (pattern + 1) % 3;
          m.bossTelegraph = 0;
        }
      } else {
        m.bossTelegraph = 0;
      }
    }

    // Mouth opens excitedly as player approaches (iconic They Need to Be Fed detail!)
    const distToMonster = Math.hypot(player.x - m.x, player.y - m.y);
    const targetOpen = m.fed
      ? 0
      : !m.vulnerable
        ? 0.08
        : distToMonster < 240
          ? Math.min(1, 1 - (distToMonster - 40) / 200)
          : 0.15;
    m.mouthOpen += (targetOpen - m.mouthOpen) * Math.min(1, dt * 8);

    // Check feeding completion!
    if (!m.fed && m.vulnerable && !player.eaten && distToMonster < m.radius + player.radius * 0.7) {
      m.fed = true;
      m.chompAnim = 1;
      player.eaten = true;
      level.stageCompleteTimer = 1.05;
      for (const b of level.beams) {
        b.dead = true;
      }
      sfx.chomp();
      addScreenShake(level, 10, 0.28);
      spawnParticles(level, m.x, m.y, 26, '#ffd166', 70, 260, 4, 8, 'diamond');
      const bonusMsg = level.flavorCollected > 0 ? `真香! 调味 +${level.flavorCollected}` : '啊呜! 喂食成功!';
      addFloatingText(level, m.x, m.y - 44, bonusMsg, '#ffd166', 1.35);
    }

    if (m.chompAnim > 0) {
      m.chompAnim = Math.max(0, m.chompAnim - dt * 2.2);
    }
  }

  // ===== UPDATE BEAMS =====
  let playedLaserSfxThisFrame = false;
  for (let i = level.beams.length - 1; i >= 0; i--) {
    const beam = level.beams[i];
    if (beam.dead) {
      level.beams.splice(i, 1);
      continue;
    }

    // Keep origin attached to source & cancel immediately if source dies/stuns/collapses
    if (beam.sourceId >= 0) {
      const src = level.enemies.find((en) => en.id === beam.sourceId);
      const srcHost = src ? findPlanetById(level, src.planetId) : undefined;
      if (!src || src.dead || src.stunTimer > 0 || !srcHost || srcHost.crumbleState === 'collapsed') {
        beam.dead = true;
        level.beams.splice(i, 1);
        continue;
      }
      beam.x = src.x + src.nx * 12;
      beam.y = src.y + src.ny * 12;
    } else if (beam.sourceId === -1) {
      if (level.monster.vulnerable || level.monster.fed) {
        beam.dead = true;
        level.beams.splice(i, 1);
        continue;
      }
      if (monsterPlanet) {
        beam.x = monsterPlanet.x;
        beam.y = monsterPlanet.y;
      }
    }

    beam.timer -= dt * worldScale;

    if (beam.phase === 'telegraph') {
      if (beam.timer <= 0) {
        const fireDur = beam.sourceId === -1 ? 0.46 : 0.44;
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
      if (!player.eaten) {
        const endX = beam.x + Math.cos(beam.angle) * beam.length;
        const endY = beam.y + Math.sin(beam.angle) * beam.length;
        const hit = closestPointOnSegment(player.x, player.y, beam.x, beam.y, endX, endY);
        if (hit.dist < beam.width * 0.5 + player.radius - 3) {
          const knockX = hit.dist > 1e-3 ? hit.x : beam.x;
          const knockY = hit.dist > 1e-3 ? hit.y : beam.y;
          damagePlayer(level, player, run, knockX, knockY, onAegisPop);
        }
      }
      if (beam.timer <= 0) {
        beam.dead = true;
        level.beams.splice(i, 1);
      }
    }
  }

  // ===== UPDATE PROJECTILES =====
  for (let i = level.projectiles.length - 1; i >= 0; i--) {
    const p = level.projectiles[i];
    if (p.dead) {
      level.projectiles.splice(i, 1);
      continue;
    }

    const pDt = p.fromPlayer ? dt : dt * worldScale;
    p.life -= pDt;
    if (p.life <= 0) {
      if (p.kind === 'mortar') {
        detonateMortar(level, player, run, p.x, p.y, onAegisPop);
      }
      p.dead = true;
      continue;
    }

    p.spin += pDt * 14;
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > 7) p.trail.length = 7;

    // Planetary gravity bending on gravity-affected projectiles (player orbs & bomber mortars)!
    if (p.gravityFactor > 0) {
      const gPlanet = selectGravityPlanet(level, p.x, p.y, null);
      if (gPlanet) {
        const s = samplePlanetSurface(gPlanet, p.x, p.y);
        if (s.distance < gPlanet.gravityRadius * 0.9) {
          p.vx -= s.normal.x * gPlanet.gravityStrength * p.gravityFactor * pDt;
          p.vy -= s.normal.y * gPlanet.gravityStrength * p.gravityFactor * pDt;
        }
      }
    }

    // Homing steering
    if (p.homing > 0) {
      let tx: number | null = null;
      let ty: number | null = null;
      if (p.fromPlayer && level.lockTarget) {
        tx = level.lockTarget.x;
        ty = level.lockTarget.y;
      } else if (!p.fromPlayer && p.kind === 'missile' && !player.eaten) {
        tx = player.x;
        ty = player.y;
      }
      if (tx !== null && ty !== null) {
        const spd = Math.hypot(p.vx, p.vy) || 200;
        const desired = normalize(tx - p.x, ty - p.y);
        const cur = normalize(p.vx, p.vy);
        const steered = normalize(
          cur.x + desired.x * p.homing * pDt,
          cur.y + desired.y * p.homing * pDt
        );
        p.vx = steered.x * spd;
        p.vy = steered.y * spd;
      }
    }

    p.x += p.vx * pDt;
    p.y += p.vy * pDt;

    // Collide with planets (glaives skim/bounce lightly off planets instead of dying immediately!)
    let hitPlanet = false;
    for (const pl of level.planets) {
      if (pl.crumbleState === 'collapsed') continue;
      const s = samplePlanetSurface(pl, p.x, p.y);
      if (s.distance < p.radius * 0.7) {
        if (p.kind === 'glaive') {
          // Orbit glaive skims around planet surfaces!
          p.x = s.closest.x + s.normal.x * (p.radius + 2);
          p.y = s.closest.y + s.normal.y * (p.radius + 2);
          const vDotN = p.vx * s.normal.x + p.vy * s.normal.y;
          if (vDotN < 0) {
            p.vx -= s.normal.x * vDotN * 1.4;
            p.vy -= s.normal.y * vDotN * 1.4;
          }
        } else {
          hitPlanet = true;
          if (p.kind !== 'mortar') {
            spawnParticles(level, p.x, p.y, 4, p.color, 30, 100, 2, 4);
          }
        }
        break;
      }
    }
    if (hitPlanet) {
      if (p.kind === 'mortar') {
        detonateMortar(level, player, run, p.x, p.y, onAegisPop);
      }
      p.dead = true;
      continue;
    }

    if (p.fromPlayer) {
      // Hit enemies
      for (const e of level.enemies) {
        if (e.dead || p.hitIds.has(e.id)) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) <= p.radius + e.radius) {
          p.hitIds.add(e.id);
          applyDamageToEnemy(level, player, run, e.id, p.damage);
          if (p.pierce > 0) {
            p.pierce -= 1;
          } else {
            p.dead = true;
            break;
          }
        }
      }
      if (p.dead) continue;

      // Hit Boss cores
      if (level.monster.isBoss && !level.monster.vulnerable) {
        for (const c of level.monster.cores) {
          if (c.dead || p.hitIds.has(c.id)) continue;
          if (Math.hypot(p.x - c.x, p.y - c.y) <= p.radius + c.radius) {
            p.hitIds.add(c.id);
            applyDamageToCore(level, player, run, c.id, p.damage);
            if (p.pierce > 0) {
              p.pierce -= 1;
            } else {
              p.dead = true;
              break;
            }
          }
        }
      }
      if (p.dead) continue;

      // Shoot down enemy missiles & mortars!
      for (const other of level.projectiles) {
        if (other.dead || other.fromPlayer || (other.kind !== 'missile' && other.kind !== 'mortar')) continue;
        if (Math.hypot(p.x - other.x, p.y - other.y) <= p.radius + other.radius + 4) {
          other.dead = true;
          sfx.hit(false);
          spawnParticles(level, other.x, other.y, 9, '#ffbe76', 50, 180, 3, 6, 'diamond');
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
        if (p.kind === 'mortar') {
          detonateMortar(level, player, run, p.x, p.y, onAegisPop);
        } else {
          damagePlayer(level, player, run, p.x, p.y, onAegisPop);
        }
      }
    }
  }

  // ===== UPDATE PICKUPS (Diamonds, Flavor Orbs, Hearts) =====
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

    // Magnet pull toward player
    const d = Math.hypot(player.x - pk.x, player.y - pk.y);
    if (!player.eaten && d < run.mods.magnetRadius) {
      pk.freeFlying = true;
      const pull = normalize(player.x - pk.x, player.y - pk.y);
      const speed = 420 * (1 - d / (run.mods.magnetRadius * 1.25));
      pk.vx = pull.x * Math.max(190, speed);
      pk.vy = pull.y * Math.max(190, speed);
    }

    if (!player.eaten && d < player.radius + 14) {
      pk.collected = true;
      if (pk.kind === 'diamond') {
        run.diamonds += pk.value;
        level.diamondsCollected += pk.value;
        sfx.diamond();
        spawnParticles(level, pk.x, pk.y, 7, '#5cf2ff', 40, 140, 2, 5, 'diamond');
      } else if (pk.kind === 'flavor') {
        level.flavorCollected += pk.value;
        sfx.flavor();
        spawnParticles(level, pk.x, pk.y, 12, '#ffd166', 60, 180, 3, 6, 'diamond');
        addFloatingText(level, pk.x, pk.y - 16, '美味调味 +1!', '#ffd166', 1.1);
      } else if (pk.kind === 'heart') {
        run.hp = Math.min(run.maxHp, run.hp + 1);
        sfx.flavor();
        spawnParticles(level, pk.x, pk.y, 12, '#ff4d6d', 60, 180, 3, 6, 'diamond');
        addFloatingText(level, pk.x, pk.y - 16, '+1 ♥', '#ff4d6d', 1.2);
      }
    }
  }

  // ===== UPDATE EFFECTS =====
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
