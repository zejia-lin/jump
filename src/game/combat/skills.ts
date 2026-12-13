import { sfx } from '../audio';
import { getCharacter } from '../data/characters';
import { getWeaponDef } from '../data/weapons';
import {
  clamp,
  isPlanetSolid,
  lerp,
  normalize,
  planetOuterRadius,
  pointOnPlanetAtAngle,
  samplePlanetSurface,
} from '../math';
import {
  addFloatingText,
  addScreenShake,
  findPlanetById,
  selectGravityPlanet,
  spawnParticles,
} from '../physics';
import type { LevelState, Planet, PlayerState, RunState } from '../types';
import {
  applyDamageToBossBody,
  applyDamageToCore,
  applyDamageToEnemy,
  damageBarrel,
  destroyEnemyProjectilesInRadius,
  detonateBlackHole,
  fireWingmanMirroredShot,
  getActiveWeapon,
  hasMod,
  nextCombatId,
  reflectEnemyProjectile,
  spawnSurfaceWaves,
  triggerRadialBlast,
} from './weapons';

const lastShieldBurstTimeByLevel = new WeakMap<LevelState, number>();

function spawnSingularityDefenseOrb(level: LevelState, player: PlayerState): void {
  const existing = level.summons.filter((s) => !s.dead && s.kind === 'defense_orb');
  if (existing.length >= 3) {
    // At max 3 drones: refresh all drone durations & trigger an immediate synchronized zap burst!
    for (const orb of existing) {
      orb.timer = orb.maxTimer;
      orb.fireTimer = Math.min(orb.fireTimer, 0.06);
    }
    sfx.orbitFlow();
    spawnParticles(level, player.x, player.y, 10, '#ff9f43', 40, 145, 2.2, 5, 'diamond');
    addFloatingText(level, player.x, player.y - 26, '工坊过载!', '#ffd166', 0.94);
    return;
  }

  const baseAngle = existing.length > 0 ? existing[0].orbitAngle : 0;
  const orbitRadius = 44;
  const newCount = existing.length + 1;
  const orbitAngle = baseAngle + ((Math.PI * 2) / newCount) * existing.length;
  const x = player.x + Math.cos(orbitAngle) * orbitRadius;
  const y = player.y + Math.sin(orbitAngle) * orbitRadius;

  level.summons.push({
    id: nextCombatId(),
    kind: 'defense_orb',
    x,
    y,
    planetId: -1,
    orbitAngle,
    orbitRadius,
    timer: 22,
    maxTimer: 22,
    fireTimer: 0.28 + existing.length * 0.16,
    radius: 13,
    damage: 28,
    color: '#ff9f43',
    dead: false,
  });

  // Re-space active drones evenly around the player
  const updated = level.summons.filter((s) => !s.dead && s.kind === 'defense_orb');
  for (let i = 0; i < updated.length; i++) {
    updated[i].orbitAngle = baseAngle + (i / updated.length) * Math.PI * 2;
  }

  sfx.orbitFlow();
  spawnParticles(level, x, y, 8, '#ff9f43', 35, 115, 2, 5, 'diamond');
  addFloatingText(level, player.x, player.y - 26, `随身浮游球 (${updated.length}/3)`, '#ff9f43', 0.92);
}

/**
 * Character-Unique Active Tactical Skills (All 7 Heroes)
 */
export function triggerTacticalSkill(level: LevelState, player: PlayerState, run: RunState): void {
  if (player.eaten || player.tacticalCooldown > 0) return;

  const char = getCharacter(run.characterId);
  player.tacticalMaxCooldown = char.tacticalSkillCooldown * run.mods.cooldownMult;
  player.tacticalCooldown = player.tacticalMaxCooldown;

  switch (char.tacticalSkillId) {
    case 'phase_evade': {
      const host =
        player.grounded && player.planetId !== null ? findPlanetById(level, player.planetId) : undefined;
      player.evadeDodgedThisDash = false;
      player.dashTimer = 0.26;
      player.invulnTimer = Math.max(player.invulnTimer, 0.28);
      player.squashX = 1.35;
      player.squashY = 0.72;

      if (player.grounded && host && isPlanetSolid(host)) {
        const dirSign: 1 | -1 = player.facing >= 0 ? 1 : -1;
        player.dashMode = 'ground';
        player.dashGroundDir = dirSign;
        const startSample = samplePlanetSurface(host, player.x, player.y);
        player.nx = startSample.normal.x;
        player.ny = startSample.normal.y;
        player.dashDirX = startSample.tangentCW.x * dirSign;
        player.dashDirY = startSample.tangentCW.y * dirSign;
      } else {
        player.dashMode = 'air';
        player.grounded = false;
        player.planetId = null;
        player.springFlightTimer = 0;

        const spd = Math.hypot(player.vx, player.vy);
        let dirX: number;
        let dirY: number;
        if (spd > 35) {
          dirX = player.vx / spd;
          dirY = player.vy / spd;
        } else {
          const faceSign = player.facing >= 0 ? 1 : -1;
          const fallbackTan = normalize(-player.ny * faceSign, player.nx * faceSign);
          dirX = fallbackTan.x;
          dirY = fallbackTan.y;
        }
        player.dashDirX = dirX;
        player.dashDirY = dirY;
        player.vx = dirX * 760;
        player.vy = dirY * 760;
      }

      player.dashGhosts.unshift({
        x: player.x,
        y: player.y,
        nx: player.nx,
        ny: player.ny,
        facing: player.facing,
        alpha: 0.8,
      });
      if (player.dashGhosts.length > 6) {
        player.dashGhosts.length = 6;
      }

      sfx.playDash();
      addScreenShake(level, 2.4, 0.08);
      spawnParticles(level, player.x, player.y, 10, '#48f5ff', 85, 245, 2.4, 5.8, 'diamond');
      spawnParticles(level, player.x, player.y, 6, '#fff8d6', 65, 210, 2.0, 4.8, 'diamond');
      addFloatingText(level, player.x, player.y - 24, '星闪突袭!', '#48f5ff', 0.96);
      break;
    }

    case 'phantom_slash': {
      sfx.skill('slash');
      addScreenShake(level, 7, 0.2);
      triggerRadialBlast(level, player, run, player.x, player.y, 168, 58, '#ff5e7e', 'slash', 0.35, 0, true, true);
      addFloatingText(level, player.x, player.y - 26, '幻影环斩!', '#ff5e7e', 1.15);
      break;
    }

    case 'chrono_field': {
      sfx.skill('chrono');
      level.chronoTimer = Math.max(level.chronoTimer, 3.6);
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
      player.aegisShieldHp = 3;
      player.aegisTimer = 5.0;
      spawnParticles(level, player.x, player.y, 16, '#a29bfe', 50, 175, 3, 6, 'diamond');
      addFloatingText(level, player.x, player.y - 28, '过载护盾 +3!', '#a29bfe', 1.15);
      break;
    }

    case 'singularity_beacon': {
      sfx.skill('beacon');
      const host =
        findPlanetById(level, player.planetId ?? player.gravityPlanetId) ??
        selectGravityPlanet(level, player.x, player.y, null);
      const bx = player.x + player.nx * 24;
      const by = player.y + player.ny * 24;
      const orbitAngle = host ? Math.atan2(by - host.y, bx - host.x) - host.rotation : 0;
      const orbitRadius = host ? Math.hypot(bx - host.x, by - host.y) : 0;

      // Replace previous beacon if one exists
      for (const s of level.summons) {
        if (s.kind === 'beacon') s.dead = true;
      }

      level.summons.push({
        id: nextCombatId(),
        kind: 'beacon',
        x: bx,
        y: by,
        planetId: host ? host.id : -1,
        orbitAngle,
        orbitRadius,
        timer: 6.0,
        maxTimer: 6.0,
        fireTimer: 0.25,
        radius: 178,
        damage: 24,
        color: '#ff9f43',
        dead: false,
      });

      // Singularity passive also spawns a defense orb on skill cast!
      spawnSingularityDefenseOrb(level, player);
      spawnParticles(level, bx, by, 14, '#ff9f43', 45, 160, 3, 6, 'diamond');
      addFloatingText(level, bx, by - 26, '奇点信标!', '#ff9f43', 1.15);
      break;
    }

    case 'wingman_salvo': {
      sfx.skill('wingman');
      player.wingmanTimer = 4.0;
      for (const s of level.summons) {
        if (s.kind === 'wingman') s.dead = true;
      }
      for (const side of [-1, 1]) {
        level.summons.push({
          id: nextCombatId(),
          kind: 'wingman',
          x: player.x + side * 28,
          y: player.y,
          planetId: -1,
          orbitAngle: side, // stores left/right flank sign
          orbitRadius: 34,
          timer: 4.0,
          maxTimer: 4.0,
          fireTimer: 0.12,
          radius: 10,
          damage: 14,
          color: '#00f5d4',
          dead: false,
        });
      }
      spawnParticles(level, player.x, player.y, 14, '#00f5d4', 50, 165, 3, 6, 'diamond');
      addFloatingText(level, player.x, player.y - 28, '僚机齐射!', '#00f5d4', 1.15);
      break;
    }

    case 'supernova_blast': {
      sfx.skill('supernova');
      const target = level.lockTarget;
      const tanCW = { x: -player.ny, y: player.nx };
      const tx = target ? target.x : player.x + tanCW.x * player.facing * 165;
      const ty = target ? target.y : player.y + tanCW.y * player.facing * 165;

      level.summons.push({
        id: nextCombatId(),
        kind: 'supernova_zone',
        x: tx,
        y: ty,
        planetId: -1,
        orbitAngle: 0,
        orbitRadius: 0,
        timer: 0.5,
        maxTimer: 0.5,
        fireTimer: 0,
        radius: 170,
        damage: 76,
        color: '#c77dff',
        dead: false,
      });

      spawnParticles(level, tx, ty, 12, '#c77dff', 35, 130, 3, 6, 'diamond');
      addFloatingText(level, tx, ty - 28, '超新星蓄能!', '#c77dff', 1.15);
      break;
    }
  }

  // Talent: skillVault (战技弹射: immediately start shield recharge + 2.5s next jump +25% height!)
  if (run.mods.skillVault) {
    run.shieldRegenDelay = 0;
    player.skillVaultTimer = 2.5;
    spawnParticles(level, player.x, player.y, 10, '#a29bfe', 40, 150, 2, 5, 'diamond');
    addFloatingText(level, player.x, player.y - 44, '战技弹射!', '#a29bfe', 1.0);
  }
}

export function triggerAegisEmp(level: LevelState, player: PlayerState, run: RunState): void {
  sfx.skill('nova');
  addScreenShake(level, 7.5, 0.22);
  triggerRadialBlast(level, player, run, player.x, player.y, 185, 38, '#a29bfe', 'emp', 1.6, 0, true, true);
  addFloatingText(level, player.x, player.y - 28, 'EMP 震荡!', '#a29bfe', 1.15);
}

export function triggerShieldBurst(level: LevelState, player: PlayerState, run: RunState): void {
  if (!run.mods.shieldBurst) return;
  const lastT = lastShieldBurstTimeByLevel.get(level) ?? -1;
  if (Math.abs(level.timeElapsed - lastT) < 0.05) return;
  lastShieldBurstTimeByLevel.set(level, level.timeElapsed);

  const radius = 185;
  const baseDmg = 18;
  sfx.skill('nova');
  addScreenShake(level, 7.5, 0.2);
  level.slashes.push({
    x: player.x,
    y: player.y,
    radius: 16,
    maxRadius: radius,
    timer: 0.34,
    duration: 0.34,
    color: '#74b9ff',
    kind: 'emp',
  });
  spawnParticles(level, player.x, player.y, 20, '#74b9ff', 65, 240, 3, 7, 'diamond');
  addFloatingText(
    level,
    player.x,
    player.y - (run.characterId === 'chrono' ? 46 : 30),
    '破盾震波!',
    '#74b9ff',
    1.2
  );

  destroyEnemyProjectilesInRadius(level, player, run, player.x, player.y, radius, '#74b9ff', false, false);

  for (const e of level.enemies) {
    if (e.dead || e.aiState === 'phased') continue;
    if (Math.hypot(e.x - player.x, e.y - player.y) <= radius + e.radius) {
      applyDamageToEnemy(level, player, run, e.id, baseDmg, {
        ignoreShield: true,
        sourceX: player.x,
        sourceY: player.y,
        knockback: 230,
      });
    }
  }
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
  for (const b of level.barrels) {
    if (b.dead) continue;
    if (Math.hypot(b.x - player.x, b.y - player.y) <= radius + b.radius) {
      damageBarrel(level, player, run, b.id, Math.round(baseDmg * run.mods.damageMult));
    }
  }
}

export function triggerChronoFold(level: LevelState, player: PlayerState, run: RunState): void {
  if (run.characterId === 'chrono') {
    sfx.skill('chrono');
    level.chronoTimer = Math.max(level.chronoTimer, 1.2);
    level.slashes.push({
      x: player.x,
      y: player.y,
      radius: 16,
      maxRadius: 215,
      timer: 0.34,
      duration: 0.34,
      color: '#ffd166',
      kind: 'chrono',
    });
    addFloatingText(level, player.x, player.y - 28, '时间褶皱!', '#ffd166', 1.15);
  }
  triggerShieldBurst(level, player, run);
}

/**
 * Jump triggers for weapons & Star Core Mods (Orbit Flow)
 */
export function handlePlayerJump(level: LevelState, player: PlayerState, run: RunState): void {
  player.stayOnPlanetTimer = 0;

  const active = getActiveWeapon(run);

  // Orbit Rivet Jump Synergy: drop a slowing magnetic mine at player's feet!
  if (active.weaponId === 'orbit_rivet') {
    const mines = level.summons.filter((s) => !s.dead && s.kind === 'mine');
    if (mines.length >= 3) {
      mines[0].dead = true;
    }
    const host =
      findPlanetById(level, player.planetId ?? player.gravityPlanetId) ??
      selectGravityPlanet(level, player.x, player.y, null);
    const localAngle = host ? Math.atan2(player.y - host.y, player.x - host.x) - host.rotation : 0;
    const pt = host ? pointOnPlanetAtAngle(host, localAngle, 9) : { x: player.x, y: player.y };
    level.summons.push({
      id: nextCombatId(),
      kind: 'mine',
      x: pt.x,
      y: pt.y,
      planetId: host ? host.id : -1,
      orbitAngle: localAngle,
      orbitRadius: 9,
      timer: 8.0,
      maxTimer: 8.0,
      fireTimer: 0,
      radius: 48,
      damage: 24,
      color: '#ff9f43',
      dead: false,
    });
    spawnParticles(level, pt.x, pt.y, 7, '#ff9f43', 30, 100, 2, 4, 'diamond');
  }

  // Cyclone Ring jump burst
  if (active.weaponId === 'cyclone_ring') {
    spawnParticles(level, player.x, player.y, 10, '#00f5d4', 50, 150, 2, 5, 'diamond');
  }

  // Star Core Mod: jump_pulse (mini bullet-clearing pulse ring on every jump!)
  if (hasMod(active, 'jump_pulse')) {
    level.slashes.push({
      x: player.x,
      y: player.y,
      radius: 12,
      maxRadius: 96,
      timer: 0.24,
      duration: 0.24,
      color: '#00f5d4',
      kind: 'jump_pulse',
    });
    const cleared = destroyEnemyProjectilesInRadius(
      level,
      player,
      run,
      player.x,
      player.y,
      96,
      '#00f5d4',
      true,
      true
    );
    if (cleared > 0) {
      sfx.parry();
    }
  }
}

/**
 * Landing on a new planet triggers Character Passives & Weapon Jump Synergies!
 */
export function handlePlayerLandNewPlanet(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  planet: Planet,
  peakAltitude: number
): void {
  player.landedNewPlanetTimer = 1.6;
  player.landedFirstHitReady = true;
  player.lastLandedPlanetId = planet.id;
  player.peakAltitude = peakAltitude;

  const active = getActiveWeapon(run);

  // Zephyr passive: landing on a new planet trims phase_evade cooldown by 0.45s!
  let zephyrTrimmed = false;
  if (run.characterId === 'zephyr') {
    if (player.tacticalCooldown > 0) {
      player.tacticalCooldown = Math.max(0, player.tacticalCooldown - 0.45);
      zephyrTrimmed = true;
      sfx.orbitFlow();
      addFloatingText(level, player.x, player.y - 26, '星风迅步 -0.45s', '#48f5ff', 0.94);
      spawnParticles(level, player.x, player.y, 7, '#48f5ff', 40, 130, 2, 4.5, 'diamond');
    } else {
      player.tacticalCooldown = Math.max(0, player.tacticalCooldown - 0.45);
    }
  }

  // Talent: planetHopper (跨星余韵: +5 MP & 1.5s move speed boost on new planet landing!)
  if (run.mods.planetHopper) {
    run.mp = Math.min(run.maxMp, run.mp + 5);
    player.pulseBoostTimer = Math.max(player.pulseBoostTimer, 1.5);
    sfx.orbitFlow();
    addFloatingText(
      level,
      player.x,
      player.y - (zephyrTrimmed ? 42 : 26),
      '跨星余韵 +5蓝',
      '#38ef7d',
      0.98
    );
    spawnParticles(level, player.x, player.y, 8, '#38ef7d', 40, 130, 2, 5, 'diamond');
  }

  // Stareye passive: 2s fire rate boost after landing on a new planet!
  if (run.characterId === 'stareye') {
    player.stareyeBoostTimer = 2.0;
    sfx.orbitFlow();
    spawnParticles(level, player.x, player.y, 7, '#00f5d4', 40, 120, 2, 4, 'diamond');
  }

  // Singularity passive (跃星工坊): landing on a new planet deploys a player-following workshop drone (max 3)!
  if (run.characterId === 'singularity') {
    spawnSingularityDefenseOrb(level, player);
  }

  // Quake Hammer Jump Synergy: landing from high altitude slams dual surface shockwaves!
  if (active.weaponId === 'quake_hammer' && peakAltitude >= 48) {
    const altScale = clamp(peakAltitude / 130, 0.35, 1.85);
    const localAngle = Math.atan2(player.y - planet.y, player.x - planet.x) - planet.rotation;
    const def = getWeaponDef('quake_hammer');
    spawnSurfaceWaves(
      level,
      planet.id,
      localAngle,
      Math.round(def.damage * (0.7 + altScale * 0.45)),
      0.5 + altScale * 0.45,
      '#ff9f43',
      true,
      3.0
    );
    sfx.mortarPop();
    addScreenShake(level, 5.5, 0.16);
    addFloatingText(level, player.x, player.y - 30, '震星坠击!', '#ff9f43', 1.1);
  }

  // Plasma Beam Jump Synergy: landing on a new planet preserves ramp stack & bumps +1!
  if (active.weaponId === 'plasma_beam') {
    player.plasmaRampStack = Math.min(5, player.plasmaRampStack + 1);
    spawnParticles(level, player.x, player.y, 8, '#ff9ff3', 40, 130, 2, 5, 'diamond');
    addFloatingText(
      level,
      player.x,
      player.y - 28,
      `电浆提档 Lv.${Math.floor(player.plasmaRampStack)}`,
      '#ff9ff3',
      0.95
    );
  }

  // Satellite Gun Jump Synergy: migrate ALL satellites across space to orbit the new planet!
  if (level.orbitSatellites.length > 0) {
    const newDist = planetOuterRadius(planet) + 40;
    for (const sat of level.orbitSatellites) {
      if (sat.dead) continue;
      sat.planetId = planet.id;
      sat.orbitDist = newDist;
      sat.migrating = true;
    }
    sfx.orbitFlow();
  }

  // Micro Black Hole Jump Synergy: immediately overload & detonate any active player black holes for 1.5x damage!
  for (const bh of level.blackHoles) {
    if (!bh.dead && bh.fromPlayer) {
      detonateBlackHole(level, player, run, bh, true);
    }
  }
}

export function updateCharacterPassives(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number
): void {
  if (player.wingmanTimer > 0) {
    player.wingmanTimer = Math.max(0, player.wingmanTimer - dt);
  }

  // Zephyr empowered attack window countdown & dash dodge-flag cleanup
  if ((player.evadeEmpoweredTimer ?? 0) > 0) {
    player.evadeEmpoweredTimer = Math.max(0, (player.evadeEmpoweredTimer ?? 0) - dt);
    if (player.evadeEmpoweredTimer <= 0) {
      player.evadeEmpoweredShots = 0;
    }
  }
  if (player.dashTimer <= 0 && player.evadeDodgedThisDash) {
    player.evadeDodgedThisDash = false;
  }
}

export function updatePlayerSummons(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number
): void {
  for (let i = level.summons.length - 1; i >= 0; i--) {
    const s = level.summons[i];
    if (s.dead) {
      level.summons.splice(i, 1);
      continue;
    }

    s.timer -= dt;

    if (s.kind === 'beacon') {
      const host = findPlanetById(level, s.planetId);
      if (host && isPlanetSolid(host)) {
        const worldAng = s.orbitAngle + host.rotation;
        s.x = host.x + Math.cos(worldAng) * s.orbitRadius;
        s.y = host.y + Math.sin(worldAng) * s.orbitRadius;
      }

      // Absorb / deflect nearby enemy projectiles!
      for (const p of level.projectiles) {
        if (p.dead || p.fromPlayer || !p.parryable) continue;
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        if (d <= s.radius) {
          if (d <= 44) {
            if (run.mods.parryReflect) {
              reflectEnemyProjectile(level, p, run, 24, 1.45, 1.6);
              run.mp = Math.min(run.maxMp, run.mp + 4);
              sfx.parry();
              addFloatingText(level, s.x, s.y - 22, '+4蓝 反弹', '#00f5d4', 0.9);
            } else {
              p.dead = true;
              spawnParticles(level, p.x, p.y, 6, s.color, 35, 120, 2, 5, 'diamond');
            }
          } else {
            // Pull & damp tangential velocity so bullets spiral straight into the beacon core instead of orbiting forever!
            p.pattern = undefined;
            const pull = normalize(s.x - p.x, s.y - p.y);
            const damp = Math.pow(0.18, dt);
            p.vx = p.vx * damp + pull.x * 640 * dt;
            p.vy = p.vy * damp + pull.y * 640 * dt;
          }
        }
      }

      // Periodically zap nearby enemies with wide-range chain arc!
      s.fireTimer -= dt;
      if (s.fireTimer <= 0) {
        s.fireTimer = 0.62;
        const hits: { x: number; y: number }[] = [{ x: s.x, y: s.y }];
        let remaining = 4;
        for (const e of level.enemies) {
          if (e.dead || e.aiState === 'phased' || remaining <= 0) continue;
          if (Math.hypot(e.x - s.x, e.y - s.y) <= 395) {
            applyDamageToEnemy(level, player, run, e.id, s.damage, { stunDur: 0.22, sourceX: s.x, sourceY: s.y });
            hits.push({ x: e.x, y: e.y });
            remaining -= 1;
          }
        }
        if (remaining > 0 && level.monster.isBoss && !level.monster.vulnerable) {
          for (const c of level.monster.cores) {
            if (c.dead || remaining <= 0) continue;
            if (Math.hypot(c.x - s.x, c.y - s.y) <= 410) {
              applyDamageToCore(level, player, run, c.id, s.damage);
              hits.push({ x: c.x, y: c.y });
              remaining -= 1;
            }
          }
          if (
            remaining > 0 &&
            level.monster.bossHp > 0 &&
            Math.hypot(level.monster.x - s.x, level.monster.y - s.y) <= 410 + level.monster.radius
          ) {
            applyDamageToBossBody(level, player, run, s.damage);
            hits.push({ x: level.monster.x, y: level.monster.y });
            remaining -= 1;
          }
        }
        if (hits.length > 1) {
          level.lightnings.push({ points: hits, timer: 0.2, duration: 0.2, color: s.color });
          sfx.shoot('arc');
        }
      }

      if (s.timer <= 0) {
        s.dead = true;
        spawnParticles(level, s.x, s.y, 10, s.color, 40, 140, 2, 5, 'diamond');
      }
    } else if (s.kind === 'defense_orb') {
      // Smoothly orbit & follow the player across all jumps and planets (never left behind!)
      s.orbitAngle += dt * 2.8;
      const orbR = s.orbitRadius > 0 ? s.orbitRadius : 44;
      const tx = player.x + Math.cos(s.orbitAngle) * orbR;
      const ty = player.y + Math.sin(s.orbitAngle) * orbR;
      s.x = lerp(s.x, tx, Math.min(1, dt * 15));
      s.y = lerp(s.y, ty, Math.min(1, dt * 15));

      // Periodically auto-zap the nearest enemy/boss target within 265px with a crisp workshop arc!
      s.fireTimer -= dt;
      if (s.fireTimer <= 0 && !player.eaten) {
        const zapRange = 265;
        const zapDmg = Math.round((14 + level.sectorIndex * 3) * run.mods.damageMult);
        let bestKind: 'enemy' | 'core' | 'boss' | null = null;
        let bestId = -1;
        let bestX = 0;
        let bestY = 0;
        let bestD = zapRange;

        for (const e of level.enemies) {
          if (e.dead || e.aiState === 'phased') continue;
          const d = Math.hypot(e.x - s.x, e.y - s.y);
          if (d < bestD) {
            bestD = d;
            bestKind = 'enemy';
            bestId = e.id;
            bestX = e.x;
            bestY = e.y;
          }
        }
        if (level.monster.isBoss && !level.monster.vulnerable) {
          for (const c of level.monster.cores) {
            if (c.dead) continue;
            const d = Math.hypot(c.x - s.x, c.y - s.y);
            if (d < bestD) {
              bestD = d;
              bestKind = 'core';
              bestId = c.id;
              bestX = c.x;
              bestY = c.y;
            }
          }
          if (level.monster.bossHp > 0) {
            const d = Math.hypot(level.monster.x - s.x, level.monster.y - s.y) - level.monster.radius * 0.4;
            if (d < bestD) {
              bestD = d;
              bestKind = 'boss';
              bestId = -1;
              bestX = level.monster.x;
              bestY = level.monster.y;
            }
          }
        }

        if (bestKind !== null) {
          if (bestKind === 'enemy') {
            applyDamageToEnemy(level, player, run, bestId, zapDmg, { sourceX: s.x, sourceY: s.y });
          } else if (bestKind === 'core') {
            applyDamageToCore(level, player, run, bestId, zapDmg);
          } else {
            applyDamageToBossBody(level, player, run, zapDmg);
          }
          level.lightnings.push({
            points: [
              { x: s.x, y: s.y },
              { x: bestX, y: bestY },
            ],
            timer: 0.16,
            duration: 0.16,
            color: '#ffd166',
          });
          spawnParticles(level, bestX, bestY, 5, '#ffd166', 35, 115, 2, 4.5, 'diamond');
          sfx.shoot('arc');
          s.fireTimer = 0.92;
        } else {
          s.fireTimer = 0.18;
        }
      }

      // Block (or reflect with parryReflect) 1 incoming enemy projectile
      let consumed = false;
      for (const p of level.projectiles) {
        if (p.dead || p.fromPlayer || !p.parryable) continue;
        if (Math.hypot(p.x - s.x, p.y - s.y) <= s.radius + p.radius + 7) {
          if (run.mods.parryReflect) {
            reflectEnemyProjectile(level, p, run, 24, 1.45, 1.6);
            run.mp = Math.min(run.maxMp, run.mp + 4);
            sfx.parry();
            addFloatingText(level, s.x, s.y - 20, '浮游反弹!', '#00f5d4', 0.88);
          } else {
            p.dead = true;
            sfx.shieldBlock();
          }
          consumed = true;
          spawnParticles(level, s.x, s.y, 10, s.color, 45, 160, 2, 5, 'diamond');
          break;
        }
      }
      // Or ram a close-range enemy on direct contact
      if (!consumed) {
        for (const e of level.enemies) {
          if (e.dead || e.aiState === 'phased') continue;
          if (Math.hypot(e.x - s.x, e.y - s.y) <= s.radius + e.radius + 4) {
            applyDamageToEnemy(level, player, run, e.id, s.damage, { stunDur: 0.35, sourceX: s.x, sourceY: s.y });
            consumed = true;
            spawnParticles(level, s.x, s.y, 10, s.color, 50, 170, 3, 6, 'diamond');
            break;
          }
        }
      }
      if (consumed || s.timer <= 0) {
        s.dead = true;
      }
    } else if (s.kind === 'wingman') {
      const side = s.orbitAngle; // -1 or +1
      const tanCW = { x: -player.ny, y: player.nx };
      const targetX = player.x + tanCW.x * side * 34 + player.nx * 18;
      const targetY = player.y + tanCW.y * side * 34 + player.ny * 18;
      s.x = lerp(s.x, targetX, Math.min(1, dt * 14));
      s.y = lerp(s.y, targetY, Math.min(1, dt * 14));

      s.fireTimer -= dt;
      if (s.fireTimer <= 0 && !player.eaten && level.lockTarget) {
        const active = getActiveWeapon(run);
        const def = getWeaponDef(active.weaponId);
        s.fireTimer = clamp(def.fireInterval * 1.15, 0.2, 0.55);
        fireWingmanMirroredShot(level, player, run, s.x, s.y);
      }

      if (s.timer <= 0 || player.wingmanTimer <= 0) {
        s.dead = true;
        spawnParticles(level, s.x, s.y, 6, s.color, 35, 110, 2, 4, 'diamond');
      }
    } else if (s.kind === 'mine') {
      const host = findPlanetById(level, s.planetId);
      if (host && isPlanetSolid(host)) {
        const pt = pointOnPlanetAtAngle(host, s.orbitAngle, s.orbitRadius);
        s.x = pt.x;
        s.y = pt.y;
      }

      let triggered = false;
      for (const e of level.enemies) {
        if (e.dead || e.kind === 'crystal' || e.aiState === 'phased') continue;
        if (Math.hypot(e.x - s.x, e.y - s.y) <= s.radius + e.radius) {
          triggered = true;
          break;
        }
      }
      if (!triggered && level.monster.isBoss && !level.monster.vulnerable) {
        for (const c of level.monster.cores) {
          if (!c.dead && Math.hypot(c.x - s.x, c.y - s.y) <= s.radius + c.radius) {
            triggered = true;
            break;
          }
        }
      }

      if (triggered) {
        s.dead = true;
        sfx.mortarPop();
        level.slashes.push({
          x: s.x,
          y: s.y,
          radius: 10,
          maxRadius: 72,
          timer: 0.25,
          duration: 0.25,
          color: '#ff9f43',
          kind: 'mortar_blast',
        });
        spawnParticles(level, s.x, s.y, 12, '#ff9f43', 45, 165, 2, 5, 'diamond');
        for (const e of level.enemies) {
          if (e.dead) continue;
          if (Math.hypot(e.x - s.x, e.y - s.y) <= 76 + e.radius) {
            e.slowTimer = Math.max(e.slowTimer, 3.2);
            applyDamageToEnemy(level, player, run, e.id, s.damage, { sourceX: s.x, sourceY: s.y, ignoreShield: true });
          }
        }
        if (level.monster.isBoss && !level.monster.vulnerable && level.monster.bossHp > 0) {
          if (Math.hypot(level.monster.x - s.x, level.monster.y - s.y) <= 76 + level.monster.radius) {
            applyDamageToBossBody(level, player, run, s.damage);
          }
        }
      } else if (s.timer <= 0) {
        s.dead = true;
      }
    } else if (s.kind === 'supernova_zone') {
      if (Math.random() < dt * 24) {
        const a = Math.random() * Math.PI * 2;
        const r = s.radius * (s.timer / s.maxTimer);
        spawnParticles(level, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1, '#c77dff', 20, 70, 2, 5, 'diamond');
      }
      if (s.timer <= 0) {
        s.dead = true;
        sfx.skill('supernova');
        addScreenShake(level, 10, 0.28);
        spawnParticles(level, s.x, s.y, 26, '#c77dff', 80, 290, 3, 8, 'diamond');
        addFloatingText(level, s.x, s.y - 32, '超新星引爆! 易伤', '#c77dff', 1.25);
        triggerRadialBlast(
          level,
          player,
          run,
          s.x,
          s.y,
          s.radius,
          s.damage,
          '#c77dff',
          'supernova',
          0.6,
          4.0,
          true,
          true
        );
      }
    }
  }
}
