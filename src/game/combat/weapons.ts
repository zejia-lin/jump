import { sfx } from '../audio';
import { getSectorDifficulty } from '../data/biomes';
import {
  ALL_STAR_CORE_MOD_IDS,
  getActiveWeaponSynergy,
  getEffectiveMpCost,
  getWeaponCritChance,
  getWeaponDamage,
  getWeaponDef,
  RARITY_META,
  rollWeaponInstance,
  STAR_CORE_MODS,
} from '../data/weapons';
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
} from '../math';
import {
  addFloatingText,
  addScreenShake,
  findClearSurfaceAngle,
  findPlanetById,
  selectGravityPlanet,
  spawnParticles,
} from '../physics';
import { awardStylePoints, getStyleBuffs } from '../styleRank';
import type {
  BlackHole,
  EnemyKind,
  EnemyTier,
  ExplosiveBarrel,
  LevelState,
  LockTarget,
  Planet,
  PlayerState,
  Projectile,
  RunState,
  SlashEffect,
  StarCoreModId,
  TetherBeam,
  Vec2,
  WeaponInstance,
} from '../types';

let combatIdSeq = 20000;
const forceCritProjectiles = new WeakSet<Projectile>();
const playerTethers = new WeakSet<TetherBeam>();

export function isPlayerTether(tether: TetherBeam): boolean {
  return playerTethers.has(tether);
}

export function isProjectileForceCrit(proj: Projectile): boolean {
  return forceCritProjectiles.has(proj);
}

export function nextCombatId(): number {
  return ++combatIdSeq;
}

export function getActiveWeapon(run: RunState): WeaponInstance {
  if (run.weapons.length === 0) {
    return { uid: 0, weaponId: 'pulse_blaster', rarity: 'common', mods: [] };
  }
  const idx = clamp(run.activeWeaponIdx, 0, run.weapons.length - 1);
  return run.weapons[idx];
}

export function hasMod(inst: WeaponInstance | null | undefined, mod: StarCoreModId): boolean {
  return !!inst && inst.mods.includes(mod);
}

export function countMod(inst: WeaponInstance | null | undefined, mod: StarCoreModId): number {
  if (!inst) return 0;
  let c = 0;
  for (const m of inst.mods) {
    if (m === mod) c += 1;
  }
  return c;
}

export function cancelBeamsFromSource(level: LevelState, sourceId: number): void {
  for (const b of level.beams) {
    if (b.sourceId === sourceId) {
      b.dead = true;
    }
  }
}

export interface DamageOpts {
  stunDur?: number;
  vulnDur?: number;
  bonusCrit?: number;
  forceCrit?: boolean;
  ignoreShield?: boolean;
  breakFrontShield?: boolean;
  sourceX?: number;
  sourceY?: number;
  knockback?: number;
  applyBurn?: boolean;
  burnDps?: number;
  allowSplitStardust?: boolean;
  isSecondaryReaction?: boolean; // prevents infinite recursion on resonance / elemental detonation
}

const reactionCooldownByEnemy = new WeakMap<object, number>();
const rapidResonanceShotCount = new WeakMap<PlayerState, number>();
const coronaTickCount = new WeakMap<PlayerState, number>();

export function rollDamage(
  base: number,
  run: RunState,
  bonusCritChance = 0,
  forceCrit = false,
  inst?: WeaponInstance,
  player?: PlayerState
): { amount: number; crit: boolean } {
  const weaponCrit = getWeaponCritChance(inst ?? getActiveWeapon(run), run);
  const airCritBonus = run.mods.airOverdrive && player && !player.grounded ? 0.2 : 0;
  const styleBuffs = getStyleBuffs(player?.styleEnergy);
  const crit =
    forceCrit ||
    Math.random() < clamp(weaponCrit + bonusCritChance + airCritBonus + styleBuffs.critBonus, 0, 0.95);
  const amount = Math.round(base * run.mods.damageMult * styleBuffs.damageMult * (crit ? 1.75 : 1));
  return { amount: Math.max(1, amount), crit };
}

export function spendMp(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  cost: number
): boolean {
  if (cost <= 0) return true;
  if (run.mp < cost) {
    if (level.mpFlashTimer < 0.2) {
      sfx.mpEmpty();
    }
    level.mpFlashTimer = 0.45;
    return false;
  }
  run.mp = Math.max(0, run.mp - cost);

  // Flare passive: every 25 MP spent drops a homing Sky Meteor onto locked target!
  if (run.characterId === 'flare') {
    player.mpSpentAccum += cost;
    while (player.mpSpentAccum >= 25) {
      player.mpSpentAccum -= 25;
      spawnSkyMeteor(level, player, run);
    }
  }
  return true;
}

export function spawnSkyMeteor(level: LevelState, player: PlayerState, run: RunState): void {
  const target = level.lockTarget;
  const tx = target ? target.x : player.x + (-player.ny * player.facing) * 180;
  const ty = target ? target.y : player.y + (player.nx * player.facing) * 180;
  const startX = tx + player.nx * 290 + (Math.random() - 0.5) * 80;
  const startY = ty + player.ny * 290 + (Math.random() - 0.5) * 80;
  const dir = normalize(tx - startX, ty - startY);
  const dmg = Math.round(38 * (1 + level.sectorIndex * 0.12));

  level.projectiles.push({
    id: nextCombatId(),
    fromPlayer: true,
    kind: 'meteor',
    x: startX,
    y: startY,
    vx: dir.x * 520,
    vy: dir.y * 520,
    radius: 13,
    damage: dmg,
    life: 1.5,
    maxLife: 1.5,
    gravityFactor: 0.15,
    homing: 6.5 + run.mods.homingBonus * 2.0,
    pierce: 0,
    hitIds: new Set<number>(),
    spin: 0,
    color: '#74b9ff',
    trail: [],
    parryable: false,
    burn: true,
    blastRadius: 72,
    dead: false,
  });

  sfx.shoot('heavy');
  spawnParticles(level, startX, startY, 10, '#74b9ff', 40, 150, 3, 7, 'diamond');
  addFloatingText(level, player.x, player.y - 30, '天降陨星!', '#74b9ff', 1.0);
}

export function spawnSplitStardust(
  level: LevelState,
  x: number,
  y: number,
  baseDmg: number,
  color: string
): void {
  const dmg = Math.max(5, Math.round(baseDmg * 0.36));
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 310 + Math.random() * 80;
    level.projectiles.push({
      id: nextCombatId(),
      fromPlayer: true,
      kind: 'stardust',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      radius: 4.5,
      damage: dmg,
      life: 0.95,
      maxLife: 0.95,
      gravityFactor: 0.12,
      homing: 5.2,
      pierce: 0,
      hitIds: new Set<number>(),
      spin: 0,
      color: color || '#81ecec',
      trail: [],
      parryable: false,
      splitStardust: false,
      dead: false,
    });
  }
}

export function spawnSurfaceWaves(
  level: LevelState,
  planetId: number,
  angle: number,
  damage: number,
  life: number,
  color: string,
  fromPlayer: boolean,
  speed = 2.6
): void {
  for (const dir of [-1, 1]) {
    level.surfaceWaves.push({
      id: nextCombatId(),
      fromPlayer,
      planetId,
      angle,
      dir,
      speed,
      life,
      maxLife: life,
      damage,
      radius: fromPlayer ? 22 : 16,
      color,
      hitIds: new Set<number>(),
      dead: false,
    });
  }
}

function pickRandomUnownedMod(run: RunState, targetWeapon: WeaponInstance): StarCoreModId | null {
  const allOwned = new Set<StarCoreModId>();
  for (const w of run.weapons) {
    for (const m of w.mods) allOwned.add(m);
  }
  let pool = ALL_STAR_CORE_MOD_IDS.filter((id) => !allOwned.has(id));
  if (pool.length === 0) {
    pool = ALL_STAR_CORE_MOD_IDS.filter((id) => !targetWeapon.mods.includes(id));
  }
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function awardRareStarCoreMod(
  level: LevelState,
  run: RunState,
  fxX: number,
  fxY: number,
  source: 'elite' | 'boss'
): void {
  const active = run.weapons.length > 0 ? getActiveWeapon(run) : null;
  let targetWeapon: WeaponInstance | null = null;
  if (source === 'elite') {
    if (active && active.mods.length < 2) {
      targetWeapon = active;
    }
  } else {
    if (active && active.mods.length < 2) {
      targetWeapon = active;
    } else {
      targetWeapon = run.weapons.find((w) => w.mods.length < 2) ?? null;
    }
  }

  if (targetWeapon) {
    const modId = pickRandomUnownedMod(run, targetWeapon);
    if (modId) {
      targetWeapon.mods.push(modId);
      const modDef = STAR_CORE_MODS[modId];
      sfx.weaponPickup();
      if (source === 'boss') {
        spawnParticles(level, fxX, fxY, 24, '#ffd166', 70, 260, 4, 8, 'diamond');
        spawnParticles(level, fxX, fxY, 14, modDef.color, 50, 200, 3, 7, 'diamond');
        addFloatingText(level, fxX, fxY - 82, `Boss 掉落星核: ${modDef.name}!`, '#ffd166', 1.45);
      } else {
        spawnParticles(level, fxX, fxY, 18, modDef.color, 55, 210, 3, 7, 'diamond');
        addFloatingText(level, fxX, fxY - 62, `稀有星核: ${modDef.name}!`, modDef.color, 1.3);
      }
      return;
    }
  }

  // Fallback when weapon mod slots are already full: award bonus diamonds!
  const bonusCoins = source === 'boss' ? 4 : 3;
  run.diamonds += bonusCoins;
  level.diamondsCollected += bonusCoins;
  sfx.weaponPickup();
  spawnParticles(level, fxX, fxY, 16, '#ffd166', 55, 200, 3, 7, 'diamond');
  addFloatingText(
    level,
    fxX,
    fxY - (source === 'boss' ? 82 : 62),
    source === 'boss' ? `Boss 稀有星核! +${bonusCoins}💎` : `稀有星核! +${bonusCoins}💎`,
    '#ffd166',
    1.3
  );
}

export function checkBossVulnerable(
  level: LevelState,
  player?: PlayerState,
  run?: RunState
): void {
  const m = level.monster;
  if (!m.isBoss || m.vulnerable || m.fed) return;
  if (m.bossHp <= 0 && m.cores.every((c) => c.dead)) {
    m.bossHp = 0;
    m.vulnerable = true;
    m.bossTelegraph = 0;
    m.bossTideSign = 0;
    m.bossSubAngle = 0;
    addScreenShake(level, 13, 0.38);
    sfx.enemyDie();
    spawnParticles(level, m.x, m.y, 28, '#ffd166', 80, 290, 4, 9, 'diamond');
    addFloatingText(level, m.x, m.y - 54, '破防! 跳进嘴里喂食!', '#ffd166', 1.45);
    if (player && run) {
      awardStylePoints(level, player, run, 'boss_phase', '★ 破盾压制');
    }
    // Clear ALL enemy projectiles, beams, enemy surface waves & enemy black holes cleanly!
    for (const p of level.projectiles) {
      if (!p.fromPlayer) p.dead = true;
    }
    for (const b of level.beams) {
      b.dead = true;
    }
    for (const w of level.surfaceWaves) {
      if (!w.fromPlayer) w.dead = true;
    }
    for (const bh of level.blackHoles) {
      if (!bh.fromPlayer) bh.dead = true;
    }
    // 65% chance on Boss defeat to award & socket 1 random Star Core Mod!
    if (run && Math.random() < 0.65) {
      awardRareStarCoreMod(level, run, m.x, m.y, 'boss');
    }
  }
}

function isMovingPlanet(p: Planet): boolean {
  return (
    p.kind === 'orbiting' ||
    p.orbitParentId !== null ||
    (p.trackPoints !== undefined && p.trackPoints.length >= 2) ||
    (p.orbitRadius > 0 && p.orbitSpeed !== 0) ||
    p.moveAmpX !== 0 ||
    p.moveAmpY !== 0
  );
}

function isMonsterPlanet(level: LevelState, p: Planet): boolean {
  return p.kind === 'monster' || (level.monster !== undefined && p.id === level.monster.planetId);
}

function isSafeStationaryDropPlanet(level: LevelState, p: Planet): boolean {
  if (!isPlanetSolid(p)) return false;
  if (isMonsterPlanet(level, p)) return false;
  if (isMovingPlanet(p)) return false;
  if (p.kind === 'crumble' || p.kind === 'phase' || p.kind === 'molten') return false;
  return true;
}

export function findWeaponDropHostPlanet(
  level: LevelState,
  x: number,
  y: number,
  preferredPlanetId?: number
): Planet | null {
  if (preferredPlanetId !== undefined && preferredPlanetId >= 0) {
    const preferred = findPlanetById(level, preferredPlanetId);
    if (preferred && isSafeStationaryDropPlanet(level, preferred)) {
      return preferred;
    }
  }

  const findNearestMatching = (predicate: (p: Planet) => boolean): Planet | null => {
    let best: Planet | null = null;
    let bestDist = Infinity;
    for (const p of level.planets) {
      if (!predicate(p)) continue;
      const dist = samplePlanetSurface(p, x, y).distance;
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    return best;
  };

  return (
    findNearestMatching((p) => isSafeStationaryDropPlanet(level, p)) ??
    findNearestMatching(
      (p) => isPlanetSolid(p) && !isMonsterPlanet(level, p) && !isMovingPlanet(p)
    ) ??
    findNearestMatching((p) => isPlanetSolid(p) && !isMonsterPlanet(level, p)) ??
    findNearestMatching((p) => isPlanetSolid(p)) ??
    selectGravityPlanet(level, x, y, null)
  );
}

export function registerKill(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  x: number,
  y: number,
  _rewardDiamonds: number,
  tier: EnemyTier = 'normal',
  kind?: EnemyKind,
  isBossCore = false,
  planetId?: number
): void {
  level.killsInStage += 1;
  run.totalKills += 1;

  let totalDiamonds = 0;
  if (isBossCore) {
    totalDiamonds = 1;
  } else if (tier === 'elite') {
    totalDiamonds = 2;
  } else if (kind === 'crystal') {
    totalDiamonds = 1;
  } else if (Math.random() < 0.12) {
    totalDiamonds = 1;
  }

  // Star Orbit Style Rank gold drop bonus (A: +15%, S: +25% chance for +1 extra gold coin!)
  const styleGoldBonus = Math.max(0, getStyleBuffs(player.styleEnergy).goldDropMult - 1);
  if (styleGoldBonus > 0 && Math.random() < styleGoldBonus) {
    totalDiamonds += 1;
  }

  // Drop collectible diamonds
  for (let i = 0; i < totalDiamonds; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 65 + Math.random() * 85;
    level.pickups.push({
      id: nextCombatId(),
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

  // Generous combat MP orb economy + anti-panic low-MP safety net (< 35% MP)
  const lowMpSafetyNet = run.mp / Math.max(1, run.maxMp) < 0.35;
  let mpDropCount = 0;
  let mpOrbValue = 10;
  if (isBossCore) {
    mpDropCount = 2;
    mpOrbValue = 12;
  } else if (tier === 'elite') {
    mpDropCount = lowMpSafetyNet ? 4 : 3;
    mpOrbValue = 12;
  } else if (kind === 'crystal') {
    mpDropCount = 2;
    mpOrbValue = 10;
  } else {
    const normalMpChance = lowMpSafetyNet ? 0.76 : 0.46;
    if (Math.random() < normalMpChance) {
      mpDropCount = 1;
      mpOrbValue = 10;
    }
  }
  for (let i = 0; i < mpDropCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 55 + Math.random() * 75;
    level.pickups.push({
      id: nextCombatId(),
      kind: 'mp_orb',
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
      value: mpOrbValue,
    });
  }

  // Conditional heart drop when player is injured (reduces attrition frustration)
  if (run.hp < run.maxHp) {
    const heartChance = isBossCore ? 0.5 : tier === 'elite' ? 0.35 : 0.06;
    if (Math.random() < heartChance) {
      const a = Math.random() * Math.PI * 2;
      const spd = 48 + Math.random() * 60;
      level.pickups.push({
        id: nextCombatId(),
        kind: 'heart',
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
  }

  // Elite special loot: rare weapon drop (10%) & Elite POI clear bonus
  if (tier === 'elite') {
    const host = findWeaponDropHostPlanet(level, x, y, planetId);
    if (host && Math.random() < 0.1) {
      const altitude = 18;
      const preferredAngle = Math.atan2(y - host.y, x - host.x) - host.rotation;
      const clearAngle = findClearSurfaceAngle(level, host, preferredAngle, altitude, 56);
      const pt = pointOnPlanetAtAngle(host, clearAngle, altitude);
      const exclude = run.weapons.map((w) => w.weaponId);
      const weapon = rollWeaponInstance(
        run.nextWeaponUid++,
        level.sectorIndex,
        0.35,
        exclude
      );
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
      addFloatingText(level, pt.x, pt.y - 30, '精英掉落武器!', RARITY_META[weapon.rarity].color, 1.15);
    }

    // Check unused elite POI on the same planet; clear it if no other alive elites remain there
    if (planetId !== undefined && planetId >= 0) {
      const elitePoi = level.pois.find(
        (poi) => poi.kind === 'elite' && !poi.used && poi.planetId === planetId
      );
      if (elitePoi) {
        const hasOtherAliveElite = level.enemies.some(
          (other) => !other.dead && other.tier === 'elite' && other.planetId === planetId
        );
        if (!hasOtherAliveElite) {
          elitePoi.used = true;
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 75 + Math.random() * 85;
            level.pickups.push({
              id: nextCombatId(),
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
          if (run.hp < run.maxHp) {
            const a = Math.random() * Math.PI * 2;
            const spd = 55 + Math.random() * 65;
            level.pickups.push({
              id: nextCombatId(),
              kind: 'heart',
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
          sfx.orbitFlow();
          spawnParticles(level, elitePoi.x, elitePoi.y, 20, '#ffd166', 65, 220, 3, 7, 'diamond');
          addFloatingText(level, x, y - 42, '精英据点肃清!', '#ffd166', 1.25);

          // 40% chance to award & socket 1 random unowned Star Core Mod onto active weapon!
          if (Math.random() < 0.4) {
            awardRareStarCoreMod(level, run, x, y, 'elite');
          }
        }
      }
    }
  }

  // Blade passive: +1 shield & -1.2s tactical CD on every kill!
  if (run.characterId === 'blade') {
    if (run.shield < run.maxShield) {
      run.shield = Math.min(run.maxShield, run.shield + 1);
      sfx.shieldRegen();
    }
    player.tacticalCooldown = Math.max(0, player.tacticalCooldown - 1.2);
  }

  // Star Core Mod: rapid_shield (kill halves shieldRegenDelay!)
  const activeWeapon = getActiveWeapon(run);
  if (hasMod(activeWeapon, 'rapid_shield')) {
    run.shieldRegenDelay *= 0.5;
  }

  // Kill CD refund relic (+5 MP per relic spec)
  if (run.mods.killCdRefund > 0) {
    player.tacticalCooldown = Math.max(0, player.tacticalCooldown - run.mods.killCdRefund);
    run.mp = Math.min(run.maxMp, run.mp + 5);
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

export function applyDamageToEnemy(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  enemyId: number,
  baseDmg: number,
  opts: DamageOpts = {}
): boolean {
  const e = level.enemies.find((en) => en.id === enemyId && !en.dead);
  if (!e) return false;

  // Phase worm phased immunity
  if (e.kind === 'phase_worm' && e.aiState === 'phased') {
    addFloatingText(level, e.x, e.y - 16, '虚化', '#c77dff', 0.85);
    return false;
  }

  // Frontal ice shield on ice_beetle & elite_shield_captain
  if (
    (e.kind === 'ice_beetle' || e.kind === 'elite_shield_captain') &&
    e.aiState !== 'recover' &&
    e.stunTimer <= 0 &&
    !opts.ignoreShield
  ) {
    if (opts.breakFrontShield) {
      e.stunTimer = Math.max(e.stunTimer, 1.0);
      e.aiState = 'recover';
      e.aiTimer = 1.8;
      sfx.shieldBreak();
      addFloatingText(level, e.x, e.y - 24, '破盾!', '#ff9f43', 1.15);
      spawnParticles(level, e.x, e.y, 12, '#74f2ff', 60, 190, 3, 6, 'diamond');
    } else if (opts.sourceX !== undefined && opts.sourceY !== undefined) {
      const toSrc = normalize(opts.sourceX - e.x, opts.sourceY - e.y);
      const tanCW = { x: -e.ny, y: e.nx };
      const frontX = tanCW.x * e.dir;
      const frontY = tanCW.y * e.dir;
      const frontDot = dot(toSrc.x, toSrc.y, frontX, frontY);
      const upDot = dot(toSrc.x, toSrc.y, e.nx, e.ny);
      if (frontDot > 0.35 && upDot < 0.68) {
        sfx.shieldBlock();
        spawnParticles(level, e.x + frontX * e.radius, e.y + frontY * e.radius, 7, '#74f2ff', 40, 120, 2, 5, 'diamond');
        addFloatingText(level, e.x, e.y - 18, '冰盾格挡', '#74f2ff', 0.85);
        return false;
      }
    }
  }

  const activeInst = getActiveWeapon(run);
  let effectiveBase = baseDmg;
  if (e.vulnTimer > 0 || (e.kind === 'elite_roller_mech' && e.aiState === 'recover')) {
    effectiveBase *= 1.35;
  }

  const { amount, crit } = rollDamage(
    effectiveBase,
    run,
    opts.bonusCrit ?? 0,
    opts.forceCrit ?? false,
    activeInst,
    player
  );

  let remaining = amount;
  if (e.shieldHp > 0 && !opts.ignoreShield) {
    const absorbed = Math.min(e.shieldHp, remaining);
    e.shieldHp -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0) {
      spawnParticles(level, e.x, e.y, 5, '#74f2ff', 40, 120, 2, 4, 'diamond');
    }
  }

  e.hp -= remaining;
  e.hitFlash = 0.14;

  if (opts.stunDur && opts.stunDur > 0) {
    e.stunTimer = Math.max(e.stunTimer, opts.stunDur);
    if (e.kind === 'laser_tower' || e.kind === 'elite_frost_tower') {
      cancelBeamsFromSource(level, e.id);
      e.chargeProgress = 0;
    }
  }
  if (opts.vulnDur && opts.vulnDur > 0) {
    e.vulnTimer = Math.max(e.vulnTimer, opts.vulnDur);
  }

  // Burn DoT from ember_burn mod or flame weapon
  const hasBurnMod = hasMod(activeInst, 'ember_burn');
  if (opts.applyBurn || hasBurnMod) {
    let dps = opts.burnDps ?? 7;
    if (hasBurnMod) {
      dps = Math.max(dps, 8);
    }
    e.burnTimer = Math.max(e.burnTimer, 3.0);
    e.burnDps = Math.max(e.burnDps, dps);
  }

  // Knockback along planet angle or velocity for hover enemies
  if (opts.knockback && opts.knockback > 0 && opts.sourceX !== undefined && opts.sourceY !== undefined) {
    const away = normalize(e.x - opts.sourceX, e.y - opts.sourceY);
    if (e.planetId === -1) {
      e.vx += away.x * opts.knockback;
      e.vy += away.y * opts.knockback;
    } else {
      const tanCW = { x: -e.ny, y: e.nx };
      const tanSign = dot(away.x, away.y, tanCW.x, tanCW.y) >= 0 ? 1 : -1;
      e.angle += tanSign * (opts.knockback * 0.0014);
    }
  }

  sfx.hit(crit);
  const styleRankForCrit = getStyleBuffs(player.styleEnergy).rank;
  addFloatingText(
    level,
    e.x,
    e.y - 16,
    crit ? `${amount}!` : `${amount}`,
    crit ? '#ffd166' : e.vulnTimer > 0 ? '#ff9ff3' : '#ffffff',
    crit ? 1.25 : 0.95,
    crit && styleRankForCrit !== 'NONE'
  );
  spawnParticles(level, e.x, e.y, crit ? 9 : 5, crit ? '#ffd166' : '#ffffff', 50, 170, 2, 5);

  if (opts.allowSplitStardust && hasMod(activeInst, 'split_stardust')) {
    spawnSplitStardust(level, e.x, e.y, baseDmg, '#81ecec');
  }

  // Shadow blink reactive teleport when damaged (if off cooldown)
  if (e.hp > 0 && e.kind === 'shadow_blink' && e.aiTimer <= 0 && e.planetId >= 0) {
    e.aiTimer = 2.8;
    spawnParticles(level, e.x, e.y, 10, '#c77dff', 40, 150, 3, 6, 'diamond');
    e.angle += Math.PI;
    const host = findPlanetById(level, e.planetId);
    if (host) {
      const pt = pointOnPlanetAtAngle(host, e.angle, e.radius - 1);
      e.x = pt.x;
      e.y = pt.y;
      e.nx = pt.nx;
      e.ny = pt.ny;
      spawnParticles(level, e.x, e.y, 10, '#ff3ea5', 40, 150, 3, 6, 'diamond');
    }
  }

  // ===== Dual-Weapon Resonance & Elemental Status Detonations (guarded by !isSecondaryReaction) =====
  if (!opts.isSecondaryReaction) {
    const activeDef = getWeaponDef(activeInst.weaponId);
    const synergy = getActiveWeaponSynergy(run.weapons);

    // 1. Elemental Combo A: 热能引爆 (Burning enemy struck by Melee or Laser!)
    if (
      e.burnTimer > 0.12 &&
      (activeDef.category === 'melee' || activeDef.category === 'laser')
    ) {
      const remBurnBonus = Math.round(e.burnDps * Math.min(3, e.burnTimer) * 0.65);
      const detDmg = Math.max(18, 24 + remBurnBonus);
      e.burnTimer = 0;
      addFloatingText(level, e.x, e.y - 30, '✦ 热能引爆!', '#ff9f43', 1.18);
      spawnParticles(level, e.x, e.y, 14, '#ff9f43', 65, 210, 3, 6, 'diamond');
      level.slashes.push({
        x: e.x,
        y: e.y,
        radius: 16,
        maxRadius: 82,
        timer: 0.24,
        duration: 0.24,
        color: '#ff9f43',
        kind: 'nova',
      });
      destroyEnemyProjectilesInRadius(level, player, run, e.x, e.y, 82, '#ff9f43', false, false);
      for (const other of level.enemies) {
        if (other.dead || other.aiState === 'phased') continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= 82 + other.radius) {
          applyDamageToEnemy(level, player, run, other.id, detDmg, {
            isSecondaryReaction: true,
            sourceX: e.x,
            sourceY: e.y,
          });
        }
      }
    }

    // 2. Elemental Combo B: 超导跳链 (Stunned enemy struck by Rapid or Blast!)
    if (
      e.stunTimer > 0.05 &&
      (activeDef.category === 'rapid' || activeDef.category === 'blast')
    ) {
      const lastReact = reactionCooldownByEnemy.get(e) ?? -99;
      if (level.timeElapsed - lastReact >= 0.75) {
        reactionCooldownByEnemy.set(e, level.timeElapsed);
        let nextTarget: { id: number; x: number; y: number } | null = null;
        let bestD = 210;
        for (const other of level.enemies) {
          if (other.dead || other.id === e.id || other.aiState === 'phased') continue;
          const d = Math.hypot(other.x - e.x, other.y - e.y);
          if (d < bestD) {
            bestD = d;
            nextTarget = { id: other.id, x: other.x, y: other.y };
          }
        }
        const arcDmg = Math.max(16, Math.round(amount * 0.55));
        addFloatingText(level, e.x, e.y - 30, '✦ 超导跳链!', '#5cf2ff', 1.12);
        if (nextTarget) {
          level.lightnings.push({
            points: [
              { x: e.x, y: e.y },
              { x: nextTarget.x, y: nextTarget.y },
            ],
            timer: 0.2,
            duration: 0.2,
            color: '#5cf2ff',
          });
          applyDamageToEnemy(level, player, run, nextTarget.id, arcDmg, {
            isSecondaryReaction: true,
            stunDur: 0.35,
            sourceX: e.x,
            sourceY: e.y,
          });
        } else {
          applyDamageToEnemy(level, player, run, e.id, Math.round(arcDmg * 0.65), {
            isSecondaryReaction: true,
          });
        }
      }
    }

    // 3. Same-Category Resonance (Double Laser · 棱镜谐振): refract bonus mini-ray to 1 nearby enemy!
    if (synergy.kind === 'resonance' && synergy.category === 'laser') {
      let bounceTarget: { id: number; x: number; y: number } | null = null;
      let bestD = 225;
      for (const other of level.enemies) {
        if (other.dead || other.id === e.id || other.aiState === 'phased') continue;
        const d = Math.hypot(other.x - e.x, other.y - e.y);
        if (d < bestD) {
          bestD = d;
          bounceTarget = { id: other.id, x: other.x, y: other.y };
        }
      }
      if (bounceTarget) {
        level.laserRays.push({
          points: [
            { x: e.x, y: e.y },
            { x: bounceTarget.x, y: bounceTarget.y },
          ],
          timer: 0.16,
          duration: 0.16,
          width: 4,
          color: '#74b9ff',
          piercing: false,
        });
        applyDamageToEnemy(level, player, run, bounceTarget.id, Math.max(6, Math.round(amount * 0.38)), {
          isSecondaryReaction: true,
          ignoreShield: true,
          sourceX: e.x,
          sourceY: e.y,
        });
      }
    }

    // 4. Same-Category Resonance (Double Blast · 连锁殉爆): enemy death triggers secondary bullet-clearing blast!
    if (e.hp <= 0 && synergy.kind === 'resonance' && synergy.category === 'blast') {
      level.slashes.push({
        x: e.x,
        y: e.y,
        radius: 14,
        maxRadius: 78,
        timer: 0.24,
        duration: 0.24,
        color: '#ff9f43',
        kind: 'nova',
      });
      spawnParticles(level, e.x, e.y, 12, '#ff9f43', 55, 190, 2.5, 5.5, 'diamond');
      destroyEnemyProjectilesInRadius(level, player, run, e.x, e.y, 78, '#ff9f43', false, false);
      const chainDmg = Math.max(16, Math.round(amount * 0.55));
      for (const other of level.enemies) {
        if (other.dead || other.id === e.id || other.aiState === 'phased') continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= 78 + other.radius) {
          applyDamageToEnemy(level, player, run, other.id, chainDmg, {
            isSecondaryReaction: true,
            sourceX: e.x,
            sourceY: e.y,
          });
        }
      }
    }
  }

  if (e.hp <= 0) {
    e.dead = true;
    if (e.kind === 'laser_tower' || e.kind === 'elite_frost_tower' || e.kind === 'elite_twin_oracle') {
      cancelBeamsFromSource(level, e.id);
    }
    sfx.enemyDie();
    addScreenShake(level, e.tier === 'elite' ? 8 : 4.5, e.tier === 'elite' ? 0.24 : 0.14);
    spawnParticles(
      level,
      e.x,
      e.y,
      e.tier === 'elite' ? 24 : 16,
      e.kind === 'crystal' ? '#5cf2ff' : e.tier === 'elite' ? '#ffd166' : '#ff5e7e',
      70,
      240,
      3,
      7,
      'diamond'
    );

    // Star Orbit Style Rank kill action scoring (highest priority wins)
    if (e.tier === 'elite') {
      awardStylePoints(level, player, run, 'elite_kill');
    } else if (!player.grounded || player.slingshotTimer > 0) {
      awardStylePoints(level, player, run, 'air_kill');
    } else if ((player.stylePlanetLandTimer ?? 0) > 0 || player.landedNewPlanetTimer > 0) {
      awardStylePoints(level, player, run, 'cross_planet_kill');
    } else if (player.quickSwapTimer > 0) {
      awardStylePoints(level, player, run, 'swap_kill');
    } else {
      awardStylePoints(level, player, run, 'normal_kill');
    }

    // Spark bug killed mid-charge/dash explodes and damages nearby enemies!
    if (e.kind === 'spark_bug' && (e.aiState === 'charge' || e.aiState === 'dash')) {
      level.slashes.push({
        x: e.x,
        y: e.y,
        radius: 12,
        maxRadius: 92,
        timer: 0.26,
        duration: 0.26,
        color: '#ff6348',
        kind: 'mortar_blast',
      });
      for (const other of level.enemies) {
        if (other.dead || other.id === e.id) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= 95 + other.radius) {
          applyDamageToEnemy(level, player, run, other.id, 30, { ignoreShield: true });
        }
      }
    }

    // Elite Slime splits into 3 mini fast slimes on death!
    if (e.kind === 'elite_slime' && e.planetId >= 0) {
      const host = findPlanetById(level, e.planetId);
      if (host) {
        const diff = getSectorDifficulty(level.sectorIndex);
        const miniHp = Math.round(35 * diff.enemyHpMult);
        for (const offset of [-0.36, 0, 0.36]) {
          const ang = e.angle + offset;
          const pt = pointOnPlanetAtAngle(host, ang, 10);
          level.enemies.push({
            id: nextCombatId(),
            kind: 'crawler',
            tier: 'normal',
            planetId: e.planetId,
            angle: ang,
            dir: offset >= 0 ? 1 : -1,
            speed: 1.55,
            x: pt.x,
            y: pt.y,
            homeX: pt.x,
            homeY: pt.y,
            vx: 0,
            vy: 0,
            nx: pt.nx,
            ny: pt.ny,
            radius: 10,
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
            hitFlash: 0.12,
            stunTimer: 0.2,
            contactCooldown: 0.25,
            dead: false,
            rewardDiamonds: 1,
          });
        }
        addFloatingText(level, e.x, e.y - 26, '史莱姆分裂!', '#38ef7d', 1.1);
      }
    }

    registerKill(level, player, run, e.x, e.y, e.rewardDiamonds, e.tier, e.kind, false, e.planetId);
  }

  return true;
}

export function applyDamageToCore(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  coreId: number,
  baseDmg: number,
  opts: DamageOpts = {}
): void {
  const core = level.monster.cores.find((c) => c.id === coreId && !c.dead);
  if (!core) return;

  const activeInst = getActiveWeapon(run);
  const { amount, crit } = rollDamage(
    baseDmg,
    run,
    opts.bonusCrit ?? 0,
    opts.forceCrit ?? false,
    activeInst,
    player
  );
  core.hp -= amount;
  core.hitFlash = 0.15;
  // Spillover damage gently chips Boss HP without skipping Phase 2!
  if (level.monster.isBoss && level.monster.bossHp > 0) {
    level.monster.bossHp = Math.max(0, level.monster.bossHp - Math.round(amount * 0.2));
    checkBossPhaseTransition(level, player, run);
  }

  sfx.hit(crit);
  const styleRankForCrit = getStyleBuffs(player.styleEnergy).rank;
  addFloatingText(
    level,
    core.x,
    core.y - 18,
    crit ? `${amount}!` : `${amount}`,
    crit ? '#ffd166' : '#ff9ff3',
    crit ? 1.25 : 1,
    crit && styleRankForCrit !== 'NONE'
  );
  spawnParticles(level, core.x, core.y, 7, '#ff9ff3', 60, 180, 3, 6, 'diamond');

  if (opts.allowSplitStardust && hasMod(activeInst, 'split_stardust')) {
    spawnSplitStardust(level, core.x, core.y, baseDmg, '#81ecec');
  }

  if (core.hp <= 0) {
    core.dead = true;
    sfx.enemyDie();
    addScreenShake(level, 8, 0.24);
    spawnParticles(level, core.x, core.y, 22, '#ff6b81', 80, 280, 4, 9, 'diamond');
    registerKill(level, player, run, core.x, core.y, 1, 'normal', undefined, true);

    // Core break deals rewarding chunk damage to Boss HP (6% per core so Phase 2 stays substantial)
    if (level.monster.isBoss && level.monster.bossHp > 0) {
      const chunk = Math.round(level.monster.bossMaxHp * 0.06);
      level.monster.bossHp = Math.max(0, level.monster.bossHp - chunk);
      addFloatingText(level, level.monster.x, level.monster.y - 36, `炉心击碎 -${chunk}`, '#ffd166', 1.2);
      checkBossPhaseTransition(level, player, run);
    }

    checkBossVulnerable(level, player, run);
  }
}

function checkBossPhaseTransition(
  level: LevelState,
  player?: PlayerState,
  run?: RunState
): void {
  const m = level.monster;
  if (!m.isBoss || m.bossPhase !== 1) return;
  if (m.bossHp <= m.bossMaxHp * 0.55) {
    m.bossPhase = 2;
    m.bossFireTimer = Math.min(m.bossFireTimer, 0.85);
    addScreenShake(level, 12, 0.36);
    sfx.skill('supernova');
    spawnParticles(level, m.x, m.y, 30, '#ff4d6d', 90, 290, 4, 9, 'diamond');
    if (player && run) {
      awardStylePoints(level, player, run, 'boss_phase', '★ 破盾压制');
    }

    if (m.bossId === 'glutton_prime') {
      m.bossTideSign = 1;
      addFloatingText(level, m.x, m.y - 52, '暴食潮汐 · 阶段 II!', '#c77dff', 1.4);
    } else if (m.bossId === 'frost_whale') {
      for (const p of level.planets) {
        if (p.id !== m.planetId) {
          p.frozenOverlayTimer = 6.0;
        }
      }
      addFloatingText(level, m.x, m.y - 52, '极寒暴走 · 阶段 II!', '#74f2ff', 1.4);
    } else if (m.bossId === 'forge_tyrant') {
      for (const p of level.planets) {
        if (p.spinSpeed !== 0) {
          p.spinSpeed = -p.spinSpeed * 1.45;
        }
      }
      addFloatingText(level, m.x, m.y - 52, '熔核过载 · 阶段 II!', '#ff9f43', 1.4);
    } else if (m.bossId === 'twin_seraphs') {
      spawnParticles(level, m.x, m.y, 18, '#ff9f43', 70, 240, 3, 7, 'diamond');
      spawnParticles(level, m.x, m.y, 18, '#c77dff', 70, 240, 3, 7, 'diamond');
      addFloatingText(level, m.x, m.y - 52, '双星共鸣 · 阶段 II!', '#ffd166', 1.4);
    } else if (m.bossId === 'prism_weaver') {
      spawnParticles(level, m.x, m.y, 24, '#c77dff', 80, 270, 3, 8, 'diamond');
      addFloatingText(level, m.x, m.y - 52, '棱镜超维 · 阶段 II!', '#c77dff', 1.4);
    } else if (m.bossId === 'void_god') {
      m.bossTideSign = 1;
      m.bossSubAngle = 0;
      addFloatingText(level, m.x, m.y - 52, '引力潮汐 · 阶段 II!', '#ff4d6d', 1.4);
    } else {
      addFloatingText(level, m.x, m.y - 52, '狂暴阶段 II!', '#ff4d6d', 1.4);
    }
  }
}

export function applyDamageToBossBody(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  baseDmg: number,
  opts: DamageOpts = {}
): void {
  const m = level.monster;
  if (!m.isBoss || m.vulnerable || m.fed || m.bossHp <= 0) return;

  // While cores are still alive, body armor reduces direct hits to 55% (rewards breaking cores!)
  const aliveCores = m.cores.some((c) => !c.dead);
  const mult = aliveCores ? 0.55 : 1.0;
  const activeInst = getActiveWeapon(run);
  const { amount, crit } = rollDamage(
    baseDmg * mult,
    run,
    opts.bonusCrit ?? 0,
    opts.forceCrit ?? false,
    activeInst,
    player
  );

  m.bossHp = Math.max(0, m.bossHp - amount);
  sfx.hit(crit);
  const styleRankForCrit = getStyleBuffs(player.styleEnergy).rank;
  addFloatingText(
    level,
    m.x + (Math.random() - 0.5) * 28,
    m.y - 26,
    crit ? `${amount}!` : `${amount}`,
    crit ? '#ffd166' : '#ff6b81',
    crit ? 1.25 : 1.0,
    crit && styleRankForCrit !== 'NONE'
  );
  spawnParticles(level, m.x, m.y, crit ? 8 : 4, crit ? '#ffd166' : '#ff6b81', 50, 160, 2, 5);

  if (opts.allowSplitStardust && hasMod(activeInst, 'split_stardust')) {
    spawnSplitStardust(level, m.x, m.y, baseDmg, '#81ecec');
  }

  checkBossPhaseTransition(level, player, run);
  checkBossVulnerable(level, player, run);
}

export function applyDamageToTarget(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  target: LockTarget,
  baseDmg: number,
  opts: DamageOpts = {}
): void {
  if (target.kind === 'enemy') {
    applyDamageToEnemy(level, player, run, target.id, baseDmg, opts);
  } else if (target.kind === 'boss_core') {
    applyDamageToCore(level, player, run, target.id, baseDmg, opts);
  } else if (target.kind === 'boss_body') {
    applyDamageToBossBody(level, player, run, baseDmg, opts);
  } else if (target.kind === 'missile') {
    const m = level.projectiles.find((p) => p.id === target.id && !p.dead);
    if (m) {
      m.dead = true;
      sfx.parry();
      spawnParticles(level, m.x, m.y, 10, '#ffbe76', 50, 170, 3, 6, 'diamond');
      grantParryManaIfEquipped(level, player, run, 1);
      awardStylePoints(level, player, run, 'parry');
    }
  }
}

export function grantParryManaIfEquipped(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  parriedCount: number
): void {
  if (parriedCount <= 0) return;
  const active = getActiveWeapon(run);
  const stacks = countMod(active, 'parry_mana');
  if (stacks <= 0) return;
  const synergy = getActiveWeaponSynergy(run.weapons);
  const perBullet = synergy.kind === 'resonance' && synergy.category === 'melee' ? 8 : 4;
  const gain = parriedCount * perBullet * stacks;
  run.mp = Math.min(run.maxMp, run.mp + gain);
  addFloatingText(level, player.x, player.y - 26, `+${gain} MP`, '#54a0ff', 0.95);
  spawnParticles(level, player.x, player.y, 6, '#54a0ff', 35, 110, 2, 4, 'diamond');
}

function findNearestReflectTarget(
  level: LevelState,
  x: number,
  y: number
): { x: number; y: number } | null {
  let bestX: number | null = null;
  let bestY: number | null = null;
  let bestD = 720;
  for (const e of level.enemies) {
    if (e.dead || e.aiState === 'phased') continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestD) {
      bestD = d;
      bestX = e.x;
      bestY = e.y;
    }
  }
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) {
        bestD = d;
        bestX = c.x;
        bestY = c.y;
      }
    }
    if (level.monster.bossHp > 0) {
      const d = Math.hypot(level.monster.x - x, level.monster.y - y);
      if (d < bestD) {
        bestD = d;
        bestX = level.monster.x;
        bestY = level.monster.y;
      }
    }
  }
  return bestX !== null && bestY !== null ? { x: bestX, y: bestY } : null;
}

export function reflectEnemyProjectile(
  level: LevelState,
  p: Projectile,
  run: RunState,
  baseDamage = 24,
  speedMult = 1.45,
  life = 1.6
): void {
  const origSpd = Math.max(180, Math.hypot(p.vx, p.vy));
  const newSpd = origSpd * speedMult;
  const target = findNearestReflectTarget(level, p.x, p.y);
  if (target) {
    const dir = normalize(target.x - p.x, target.y - p.y);
    p.vx = dir.x * newSpd;
    p.vy = dir.y * newSpd;
  } else {
    p.vx = -p.vx * speedMult;
    p.vy = -p.vy * speedMult;
  }
  p.fromPlayer = true;
  p.parryable = false;
  p.pattern = undefined;
  p.damage = Math.max(1, Math.round(baseDamage));
  p.life = life;
  p.maxLife = life;
  p.color = '#00f5d4';
  p.homing = Math.max(p.homing, 2.2 + run.mods.homingBonus * 2);
  p.hitIds.clear();
  p.trail.length = 0;
  spawnParticles(level, p.x, p.y, 10, '#00f5d4', 60, 180, 3, 6, 'diamond');
}

export function destroyEnemyProjectilesInRadius(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  x: number,
  y: number,
  radius: number,
  color: string,
  grantParryMana = false,
  allowReflect = false,
  styleAward: 'parry' | 'defensive_block' | 'none' = 'parry'
): number {
  let cleared = 0;
  let reflected = 0;
  for (const p of level.projectiles) {
    if (p.dead || p.fromPlayer || !p.parryable) continue;
    if (Math.hypot(p.x - x, p.y - y) <= radius + p.radius) {
      cleared += 1;
      if (allowReflect && run.mods.parryReflect) {
        reflectEnemyProjectile(level, p, run, 24, 1.45, 1.6);
        reflected += 1;
      } else {
        p.dead = true;
        spawnParticles(level, p.x, p.y, 6, color, 40, 150, 2, 5, 'diamond');
      }
    }
  }
  if (reflected > 0) {
    const mpGain = reflected * 4;
    run.mp = Math.min(run.maxMp, run.mp + mpGain);
    addFloatingText(
      level,
      x,
      y - 24,
      reflected > 1 ? `+${mpGain}蓝 反弹` : '+4蓝 反弹',
      '#00f5d4',
      0.92
    );
  }
  if (grantParryMana && cleared > 0) {
    grantParryManaIfEquipped(level, player, run, cleared);
  }
  if (cleared > 0 && styleAward !== 'none') {
    awardStylePoints(level, player, run, styleAward);
  }
  return cleared;
}

export function damageBarrel(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  barrelId: number,
  dmg: number
): boolean {
  const barrel = level.barrels.find((b) => b.id === barrelId && !b.dead);
  if (!barrel) return false;

  barrel.hp -= Math.max(1, dmg);
  barrel.hitFlash = 0.14;
  sfx.hit(false);
  spawnParticles(level, barrel.x, barrel.y, 4, '#ffd166', 35, 115, 2, 4, 'diamond');

  if (barrel.hp <= 0) {
    barrel.dead = true;
    const blastRadius = 135;
    const blastDmg = Math.round(75 * getSectorDifficulty(level.sectorIndex).enemyHpMult);

    level.slashes.push({
      x: barrel.x,
      y: barrel.y,
      radius: 16,
      maxRadius: blastRadius,
      timer: 0.34,
      duration: 0.34,
      color: '#ffd166',
      kind: 'mortar_blast',
    });
    sfx.mortarPop();
    addScreenShake(level, 9, 0.24);
    spawnParticles(level, barrel.x, barrel.y, 26, '#ffd166', 75, 290, 4, 8, 'diamond');
    spawnParticles(level, barrel.x, barrel.y, 14, '#ff6348', 50, 210, 3, 7, 'circle');
    addFloatingText(level, barrel.x, barrel.y - 26, 'BOOM!', '#ffd166', 1.45);

    // Damage ALL enemies within 135px (ignoreShield: true)
    for (const e of level.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - barrel.x, e.y - barrel.y) <= blastRadius + e.radius) {
        applyDamageToEnemy(level, player, run, e.id, blastDmg, {
          ignoreShield: true,
          breakFrontShield: true,
          sourceX: barrel.x,
          sourceY: barrel.y,
          knockback: 180,
        });
      }
    }

    // Damage Boss cores & Boss body within 135px
    if (level.monster.isBoss && !level.monster.vulnerable) {
      for (const c of level.monster.cores) {
        if (c.dead) continue;
        if (Math.hypot(c.x - barrel.x, c.y - barrel.y) <= blastRadius + c.radius) {
          applyDamageToCore(level, player, run, c.id, blastDmg, { ignoreShield: true });
        }
      }
      if (
        level.monster.bossHp > 0 &&
        Math.hypot(level.monster.x - barrel.x, level.monster.y - barrel.y) <=
          blastRadius + level.monster.radius + 10
      ) {
        applyDamageToBossBody(level, player, run, blastDmg, { ignoreShield: true });
      }
    }

    // Destroy all enemy parryable projectiles within 135px
    destroyEnemyProjectilesInRadius(level, player, run, barrel.x, barrel.y, blastRadius, '#ffd166', false);

    // Chain-detonate any other alive ExplosiveBarrel within 135px
    for (const other of level.barrels) {
      if (other.dead || other.id === barrel.id) continue;
      if (Math.hypot(other.x - barrel.x, other.y - barrel.y) <= blastRadius + other.radius) {
        damageBarrel(level, player, run, other.id, Math.max(1, other.hp) + 999);
      }
    }
  }

  return true;
}

export function triggerRadialBlast(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  x: number,
  y: number,
  radius: number,
  damage: number,
  color: string,
  kind: SlashEffect['kind'],
  stunDur = 0,
  vulnDur = 0,
  ignoreShield = true,
  allowReflect = false
): { hitCount: number; clearedBullets: number } {
  level.slashes.push({
    x,
    y,
    radius: 14,
    maxRadius: radius,
    timer: 0.32,
    duration: 0.32,
    color,
    kind,
  });

  let hitCount = 0;
  if (damage > 0) {
    for (const e of level.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        if (
          applyDamageToEnemy(level, player, run, e.id, damage, {
            stunDur,
            vulnDur,
            ignoreShield,
            sourceX: x,
            sourceY: y,
            knockback: 110,
          })
        ) {
          hitCount += 1;
        }
      }
    }

    if (level.monster.isBoss && !level.monster.vulnerable) {
      for (const c of level.monster.cores) {
        if (c.dead) continue;
        if (Math.hypot(c.x - x, c.y - y) <= radius + c.radius) {
          applyDamageToCore(level, player, run, c.id, damage, { ignoreShield });
          hitCount += 1;
        }
      }
      if (
        level.monster.bossHp > 0 &&
        Math.hypot(level.monster.x - x, level.monster.y - y) <= radius + level.monster.radius + 10
      ) {
        applyDamageToBossBody(level, player, run, damage, { ignoreShield });
        hitCount += 1;
      }
    }

    for (const b of level.barrels) {
      if (b.dead) continue;
      if (Math.hypot(b.x - x, b.y - y) <= radius + b.radius) {
        damageBarrel(level, player, run, b.id, damage);
      }
    }
  }

  const clearedBullets = destroyEnemyProjectilesInRadius(
    level,
    player,
    run,
    x,
    y,
    radius,
    color,
    kind === 'slash' || kind === 'jump_pulse',
    allowReflect,
    kind === 'emp' ? 'defensive_block' : 'parry'
  );
  return { hitCount, clearedBullets };
}

export function detonateBlackHole(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  bh: BlackHole,
  overload = false
): void {
  if (bh.dead) return;
  bh.dead = true;
  bh.overloaded = overload;
  const mult = overload ? 1.5 : 1.0;
  const blastR = overload ? 215 : 165;
  sfx.skill('supernova');
  addScreenShake(level, overload ? 12 : 9, 0.3);
  spawnParticles(level, bh.x, bh.y, 28, '#48f5ff', 85, 310, 3, 8, 'diamond');
  if (overload) {
    addFloatingText(level, bh.x, bh.y - 30, '黑洞超载引爆!', '#48f5ff', 1.35);
  }
  triggerRadialBlast(
    level,
    player,
    run,
    bh.x,
    bh.y,
    blastR,
    Math.round(bh.damage * mult),
    '#48f5ff',
    'blackhole_boom',
    0.9,
    0,
    true
  );
}

function getEffectiveFireRateMult(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  inst: WeaponInstance
): number {
  let mult = run.mods.fireRateMult;
  if (level.chronoTimer > 0) mult *= 1.35;
  if ((player.evadeEmpoweredShots ?? 0) > 0 && (player.evadeEmpoweredTimer ?? 0) > 0) {
    mult *= 1.25;
  }
  if (run.characterId === 'stareye' && (!player.grounded || player.stareyeBoostTimer > 0)) {
    mult *= 1.25;
  }
  if (run.mods.airOverdrive && !player.grounded) {
    mult *= 1.25;
  }
  const lwStacks = countMod(inst, 'lightweight');
  if (lwStacks > 0) mult *= 1 + lwStacks * 0.15;
  if (run.activeMutators?.includes('turbo_mana')) {
    mult *= 2;
  }
  return mult;
}

function findBestBarrelInRange(
  level: LevelState,
  player: PlayerState,
  maxRange: number
): ExplosiveBarrel | null {
  let best: ExplosiveBarrel | null = null;
  let bestScore = Infinity;
  for (const b of level.barrels) {
    if (b.dead) continue;
    const d = Math.hypot(b.x - player.x, b.y - player.y);
    if (d > maxRange) continue;
    // Prefer barrels with at least 1 alive enemy within 130px
    let hasNearbyEnemy = false;
    for (const e of level.enemies) {
      if (e.dead || e.aiState === 'phased') continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) <= 130) {
        hasNearbyEnemy = true;
        break;
      }
    }
    const score = hasNearbyEnemy ? d * 0.55 : d;
    if (score < bestScore) {
      bestScore = score;
      best = b;
    }
  }
  return best;
}

function getAimDir(player: PlayerState, target: LockTarget | null): Vec2 {
  if (target) {
    return normalize(target.x - player.x, target.y - player.y);
  }
  const tangentCW = { x: -player.ny, y: player.nx };
  return normalize(
    tangentCW.x * player.facing + player.nx * 0.12,
    tangentCW.y * player.facing + player.ny * 0.12
  );
}

/**
 * Computes a smart launch direction so ranged & gravity projectiles sweep
 * smoothly around a blocking planet's horizon (shorter CW vs CCW arc) instead
 * of slamming head-first into the rock under the player's feet!
 * - 'skim': low orbital tangent wrap (Rapid / Bow / Scatter / Flame / Gravity)
 * - 'lob':  elevated orbital lob arc over the horizon (Firework / Rocket)
 */
export function computeGravityLaunchDir(
  level: LevelState,
  ox: number,
  oy: number,
  target: LockTarget | null,
  fallbackDir: Vec2,
  mode: 'skim' | 'lob' = 'skim',
  preferSign = 1
): Vec2 {
  if (!target) return fallbackDir;
  const dx = target.x - ox;
  const dy = target.y - oy;
  const dist = Math.hypot(dx, dy);
  if (dist <= 10) return normalize(dx, dy);

  const hit = raycastPlanets(level.planets, ox, oy, dx, dy, dist - 8, null);
  if (!hit) {
    return normalize(dx, dy);
  }

  const blockingPlanet = findPlanetById(level, hit.planetId);
  if (!blockingPlanet) {
    return normalize(dx, dy);
  }

  const aOrigin = Math.atan2(oy - blockingPlanet.y, ox - blockingPlanet.x);
  const aTarget = Math.atan2(target.y - blockingPlanet.y, target.x - blockingPlanet.x);
  const delta = angleDiff(aOrigin, aTarget);
  // Break near-180° antipodal ties cleanly with player facing direction
  const sign =
    Math.abs(Math.abs(delta) - Math.PI) < 0.08
      ? preferSign >= 0
        ? 1
        : -1
      : delta >= 0
        ? 1
        : -1;

  const s = samplePlanetSurface(blockingPlanet, ox, oy);
  const distToCenter = Math.hypot(ox - blockingPlanet.x, oy - blockingPlanet.y);
  const clearanceR = planetOuterRadius(blockingPlanet) + (mode === 'lob' ? 42 : 28);

  // On or near the blocking planet: launch along its surface tangent tilted outward
  if (distToCenter <= clearanceR + 32) {
    const outBias = mode === 'lob' ? 0.56 : 0.36;
    const tanBias = mode === 'lob' ? 0.83 : 0.93;
    return normalize(
      s.normal.x * outBias + s.tangentCW.x * sign * tanBias,
      s.normal.y * outBias + s.tangentCW.y * sign * tanBias
    );
  }

  // Blocking planet is further away in space: aim along exact clearance tangent on the shorter side
  const toPlanet = normalize(blockingPlanet.x - ox, blockingPlanet.y - oy);
  const sinTheta = clamp(clearanceR / distToCenter, 0, 0.98);
  const cosTheta = Math.sqrt(Math.max(0, 1 - sinTheta * sinTheta));
  return normalize(
    toPlanet.x * cosTheta + s.tangentCW.x * sign * sinTheta,
    toPlanet.y * cosTheta + s.tangentCW.y * sign * sinTheta
  );
}

/**
 * Computes a quadratic Bezier control point so Plasma Beam bends cleanly
 * around a blocking planet via gravitational lensing instead of fizzling on rock!
 */
function computeGravitationalLensArc(
  level: LevelState,
  ox: number,
  oy: number,
  tx: number,
  ty: number,
  preferSign = 1
): { blocked: boolean; cx?: number; cy?: number } {
  const dx = tx - ox;
  const dy = ty - oy;
  const dist = Math.hypot(dx, dy);
  if (dist <= 10) return { blocked: false };

  const hit = raycastPlanets(level.planets, ox, oy, dx, dy, dist - 8, null);
  if (!hit) return { blocked: false };

  const pl = findPlanetById(level, hit.planetId);
  if (!pl) return { blocked: false };

  const aOrigin = Math.atan2(oy - pl.y, ox - pl.x);
  const aTarget = Math.atan2(ty - pl.y, tx - pl.x);
  const delta = angleDiff(aOrigin, aTarget);
  const sign =
    Math.abs(Math.abs(delta) - Math.PI) < 0.08
      ? preferSign >= 0
        ? 1
        : -1
      : delta >= 0
        ? 1
        : -1;
  const aMid =
    Math.abs(Math.abs(delta) - Math.PI) < 0.08
      ? aOrigin + sign * (Math.PI * 0.5)
      : aOrigin + delta * 0.5;
  const outerR = planetOuterRadius(pl);
  // Place Bezier control point far enough outside so the curve apex clears the planet rim cleanly
  const desiredApexR = outerR + 30;
  const midChordX = (ox + tx) * 0.5;
  const midChordY = (oy + ty) * 0.5;
  const apexX = pl.x + Math.cos(aMid) * desiredApexR;
  const apexY = pl.y + Math.sin(aMid) * desiredApexR;
  // For quadratic Bezier Q(0.5) = 0.5*midChord + 0.5*C  =>  C = 2*apex - midChord
  const cx = apexX * 2 - midChordX;
  const cy = apexY * 2 - midChordY;
  return { blocked: true, cx, cy };
}

function applyAirRecoil(player: PlayerState, dir: Vec2, impulse: number, level: LevelState, color: string): void {
  if (player.grounded) return;
  const scaled = impulse * 0.82;
  player.vx -= dir.x * scaled;
  player.vy -= dir.y * scaled;
  const spd = Math.hypot(player.vx, player.vy);
  if (spd > 740) {
    player.vx = (player.vx / spd) * 740;
    player.vy = (player.vy / spd) * 740;
  }
  spawnParticles(level, player.x + dir.x * 10, player.y + dir.y * 10, 6, color, 40, 140, 2, 5);
}

function getMeleeCenterAngle(
  level: LevelState,
  player: PlayerState,
  radius: number
): number {
  const searchRange = radius * 1.45;
  let bestDist = searchRange;
  let bestX: number | null = null;
  let bestY: number | null = null;

  const considerThreat = (tx: number, ty: number, tr: number): void => {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const rawDist = Math.hypot(dx, dy);
    const edgeDist = rawDist - tr;
    if (edgeDist > bestDist) return;
    // Never aim straight down into the planet beneath the player's feet
    if (player.grounded && rawDist > 1e-3) {
      const upDot = (dx * player.nx + dy * player.ny) / rawDist;
      if (upDot < -0.6) return;
    }
    bestDist = edgeDist;
    bestX = tx;
    bestY = ty;
  };

  for (const e of level.enemies) {
    if (e.dead || e.aiState === 'phased') continue;
    considerThreat(e.x, e.y, e.radius);
  }

  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      considerThreat(c.x, c.y, c.radius);
    }
    if (level.monster.bossHp > 0) {
      considerThreat(level.monster.x, level.monster.y, level.monster.radius);
    }
  }

  for (const p of level.projectiles) {
    if (p.dead || p.fromPlayer || !p.parryable) continue;
    considerThreat(p.x, p.y, p.radius);
  }

  for (const b of level.barrels) {
    if (b.dead) continue;
    considerThreat(b.x, b.y, b.radius - 12);
  }

  if (bestX !== null && bestY !== null) {
    return Math.atan2(bestY - player.y, bestX - player.x);
  }

  const tangentCW = { x: -player.ny, y: player.nx };
  const dir = normalize(
    tangentCW.x * player.facing + player.nx * 0.35,
    tangentCW.y * player.facing + player.ny * 0.35
  );
  return Math.atan2(dir.y, dir.x);
}

function applyGentleAirGlide(level: LevelState, player: PlayerState, dt: number, dampingPower = 0.18): void {
  if (player.grounded) return;
  const gPlanet = selectGravityPlanet(level, player.x, player.y, player.gravityPlanetId);
  if (!gPlanet) return;
  const s = samplePlanetSurface(gPlanet, player.x, player.y);
  const vRad = dot(player.vx, player.vy, s.normal.x, s.normal.y);
  if (vRad < -40) {
    const reduced = vRad * Math.pow(dampingPower, dt);
    const delta = reduced - vRad;
    player.vx += s.normal.x * delta;
    player.vy += s.normal.y * delta;
  }
}

function performMeleeArc(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  inst: WeaponInstance,
  originX: number,
  originY: number,
  aimAngle: number,
  arc: number,
  radius: number,
  damage: number,
  color: string,
  kind: 'blade' | 'hammer' | 'ring' | 'shield' | 'katana',
  opts: {
    reflect?: boolean;
    knockback?: number;
    breakFrontShield?: boolean;
    forceCrit?: boolean;
    bonusCrit?: number;
    allowAirBounce?: boolean;
    isEmergency?: boolean;
  } = {}
): number {
  const isFullCircle = arc >= Math.PI * 1.99;
  level.meleeSwings.push({
    x: originX,
    y: originY,
    angle: aimAngle,
    arc,
    radius,
    timer: kind === 'ring' ? 0.14 : 0.19,
    duration: kind === 'ring' ? 0.14 : 0.19,
    color,
    kind,
    followPlayer: true,
  });

  const inArc = (tx: number, ty: number, tr: number): boolean => {
    const d = Math.hypot(tx - originX, ty - originY);
    if (d > radius + tr) return false;
    if (isFullCircle) return true;
    const a = Math.atan2(ty - originY, tx - originX);
    return Math.abs(angleDiff(aimAngle, a)) <= arc * 0.55 + 0.15;
  };

  // Hit enemies
  for (const e of level.enemies) {
    if (e.dead) continue;
    if (inArc(e.x, e.y, e.radius)) {
      applyDamageToEnemy(level, player, run, e.id, damage, {
        sourceX: originX,
        sourceY: originY,
        knockback: opts.knockback ?? 95,
        breakFrontShield: opts.breakFrontShield,
        forceCrit: opts.forceCrit,
        bonusCrit: opts.bonusCrit,
        allowSplitStardust: !opts.isEmergency,
      });
    }
  }

  // Hit Boss cores & body
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      if (inArc(c.x, c.y, c.radius)) {
        applyDamageToCore(level, player, run, c.id, damage, {
          forceCrit: opts.forceCrit,
          bonusCrit: opts.bonusCrit,
          allowSplitStardust: !opts.isEmergency,
        });
      }
    }
    if (level.monster.bossHp > 0 && inArc(level.monster.x, level.monster.y, level.monster.radius + 10)) {
      applyDamageToBossBody(level, player, run, damage, {
        forceCrit: opts.forceCrit,
        bonusCrit: opts.bonusCrit,
        allowSplitStardust: !opts.isEmergency,
      });
    }
  }

  // Hit Explosive Plasma Barrels
  for (const b of level.barrels) {
    if (b.dead) continue;
    if (inArc(b.x, b.y, b.radius + 4)) {
      damageBarrel(level, player, run, b.id, damage);
    }
  }

  // Cleave or reflect parryable enemy projectiles!
  let parried = 0;
  const doReflect = !!opts.reflect || run.mods.parryReflect;
  for (const p of level.projectiles) {
    if (p.dead || p.fromPlayer || !p.parryable) continue;
    if (inArc(p.x, p.y, p.radius + 8)) {
      parried += 1;
      if (doReflect) {
        const reflectDmg = opts.reflect ? Math.max(damage, 24) : 24;
        const speedMult = opts.reflect ? 1.5 : 1.45;
        const reflectLife = opts.reflect ? 2.0 : 1.6;
        reflectEnemyProjectile(level, p, run, reflectDmg, speedMult, reflectLife);
      } else {
        p.dead = true;
        spawnParticles(level, p.x, p.y, 8, color, 50, 170, 2, 5, 'diamond');
      }
    }
  }

  if (parried > 0) {
    sfx.parry();
    grantParryManaIfEquipped(level, player, run, parried);
    awardStylePoints(level, player, run, 'parry');
    if (run.mods.parryReflect) {
      const mpGain = parried * 4;
      run.mp = Math.min(run.maxMp, run.mp + mpGain);
      addFloatingText(
        level,
        originX,
        originY - 26,
        parried > 1 ? `+${mpGain}蓝 反弹` : '+4蓝 反弹',
        '#00f5d4',
        1.0
      );
    } else if (opts.reflect) {
      addFloatingText(level, originX, originY - 26, parried > 1 ? `反弹 x${parried}!` : '反弹!', '#00f5d4', 1.05);
    }
    if (opts.allowAirBounce && !player.grounded) {
      player.vx = player.vx * 0.7 + player.nx * 300;
      player.vy = player.vy * 0.7 + player.ny * 300;
      sfx.bounce();
      addFloatingText(level, player.x, player.y - 30, '踩弹连跳!', '#00f5d4', 1.05);
      spawnParticles(level, player.x, player.y, 10, '#00f5d4', 50, 160, 3, 6, 'diamond');
    }
  }

  if (!opts.isEmergency && hasMod(inst, 'jet_recoil') && !player.grounded && !isFullCircle) {
    applyAirRecoil(player, { x: Math.cos(aimAngle), y: Math.sin(aimAngle) }, 135, level, '#81ecec');
  }

  return parried;
}

function performEmergencySwipe(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  inst: WeaponInstance
): void {
  if (player.fireCooldown > 0) return;
  player.fireCooldown = 0.42;
  sfx.shoot('melee');
  const swipeRadius = 56;
  const swipeAngle = getMeleeCenterAngle(level, player, swipeRadius);
  performMeleeArc(
    level,
    player,
    run,
    inst,
    player.x,
    player.y,
    swipeAngle,
    Math.PI * 1.35,
    swipeRadius,
    10,
    '#bfe8ff',
    'blade',
    { knockback: 75, isEmergency: true }
  );
}

type ChainNode =
  | LockTarget
  | { kind: 'barrel'; id: number; x: number; y: number; radius: number; dist: number };

function fireChainLightning(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  originX: number,
  originY: number,
  initialTarget: LockTarget | null,
  maxHops: number,
  baseDmg: number,
  stunDur: number,
  forceCrit: boolean,
  color = '#74b9ff'
): void {
  const points: Vec2[] = [{ x: originX, y: originY }];
  const visited = new Set<string>();

  let nextTarget: ChainNode | null = initialTarget;
  if (!nextTarget) {
    const barrel = findBestBarrelInRange(
      level,
      player,
      getWeaponDef('arc_zapper').range + run.mods.lockRangeBonus
    );
    if (barrel) {
      nextTarget = {
        kind: 'barrel',
        id: barrel.id,
        x: barrel.x,
        y: barrel.y,
        radius: barrel.radius,
        dist: Math.hypot(barrel.x - originX, barrel.y - originY),
      };
    }
  }

  if (!nextTarget) {
    const dir = getAimDir(player, null);
    points.push({ x: originX + dir.x * 125, y: originY + dir.y * 125 });
    level.lightnings.push({ points, timer: 0.16, duration: 0.16, color });
    return;
  }

  let currX = originX;
  let currY = originY;

  for (let hop = 0; hop < maxHops && nextTarget; hop++) {
    points.push({ x: nextTarget.x, y: nextTarget.y });
    visited.add(`${nextTarget.kind}:${nextTarget.id}`);

    const falloff = hop === 0 ? 1.0 : hop === 1 ? 0.75 : 0.55;
    const dmg = Math.max(3, Math.round(baseDmg * falloff));
    if (nextTarget.kind === 'barrel') {
      damageBarrel(level, player, run, nextTarget.id, dmg);
    } else {
      applyDamageToTarget(level, player, run, nextTarget, dmg, {
        stunDur,
        forceCrit: forceCrit && hop === 0,
        sourceX: currX,
        sourceY: currY,
        allowSplitStardust: hop === 0,
      });
    }

    currX = nextTarget.x;
    currY = nextTarget.y;

    // Tight hop radius (145px): only chains between closely clustered targets!
    let candidate: ChainNode | null = null;
    let bestD = 145;
    for (const e of level.enemies) {
      if (e.dead || e.aiState === 'phased' || visited.has(`enemy:${e.id}`)) continue;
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
      if (level.monster.bossHp > 0 && !visited.has('boss_body:-1')) {
        const d = Math.hypot(level.monster.x - currX, level.monster.y - currY);
        if (d < bestD) {
          bestD = d;
          candidate = {
            kind: 'boss_body',
            id: -1,
            x: level.monster.x,
            y: level.monster.y,
            radius: level.monster.radius + 8,
            dist: d,
          };
        }
      }
    }
    for (const b of level.barrels) {
      if (b.dead || visited.has(`barrel:${b.id}`)) continue;
      const d = Math.hypot(b.x - currX, b.y - currY);
      if (d < bestD) {
        bestD = d;
        candidate = { kind: 'barrel', id: b.id, x: b.x, y: b.y, radius: b.radius, dist: d };
      }
    }
    nextTarget = candidate;
  }

  level.lightnings.push({ points, timer: 0.22, duration: 0.22, color });
}

function firePrismLaser(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  originX: number,
  originY: number,
  dir: Vec2,
  maxBounces: number,
  baseDmg: number,
  forceCrit: boolean,
  color: string,
  maxHits = 2,
  target: LockTarget | null = null
): void {
  const points: Vec2[] = [{ x: originX, y: originY }];
  let ox = originX;
  let oy = originY;
  let dx = dir.x;
  let dy = dir.y;
  let ignoreId: number | null = null;
  let remDist = 520 + maxBounces * 190;

  const hitEnemyIds = new Set<number>();
  const hitCoreIds = new Set<number>();
  const hitBarrelIds = new Set<number>();
  let hitBoss = false;
  let hitsUsed = 0;

  // Helper to apply damage along a laser segment [sx,sy] -> [ex,ey]
  const sweepSegment = (
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    segDirX: number,
    segDirY: number,
    segLen: number,
    bounceIdx: number
  ): { endX: number; endY: number; stoppedByCap: boolean } => {
    let fx = ex;
    let fy = ey;
    const segDmg = Math.max(1, Math.round(baseDmg * Math.pow(0.86, bounceIdx)));

    const segTargets: { kind: 'enemy' | 'boss_core' | 'boss_body'; id: number; along: number }[] = [];
    for (const e of level.enemies) {
      if (e.dead || e.aiState === 'phased' || hitEnemyIds.has(e.id)) continue;
      if (pointToSegmentDist(e.x, e.y, sx, sy, fx, fy) <= e.radius + 10) {
        segTargets.push({ kind: 'enemy', id: e.id, along: (e.x - sx) * segDirX + (e.y - sy) * segDirY });
      }
    }
    if (level.monster.isBoss && !level.monster.vulnerable) {
      for (const c of level.monster.cores) {
        if (c.dead || hitCoreIds.has(c.id)) continue;
        if (pointToSegmentDist(c.x, c.y, sx, sy, fx, fy) <= c.radius + 10) {
          segTargets.push({ kind: 'boss_core', id: c.id, along: (c.x - sx) * segDirX + (c.y - sy) * segDirY });
        }
      }
      if (
        !hitBoss &&
        level.monster.bossHp > 0 &&
        pointToSegmentDist(level.monster.x, level.monster.y, sx, sy, fx, fy) <= level.monster.radius + 12
      ) {
        segTargets.push({
          kind: 'boss_body',
          id: -1,
          along: (level.monster.x - sx) * segDirX + (level.monster.y - sy) * segDirY,
        });
      }
    }
    segTargets.sort((a, c) => a.along - c.along);

    let stoppedByCap = false;
    for (const t of segTargets) {
      if (hitsUsed >= maxHits) break;
      if (t.kind === 'enemy') {
        hitEnemyIds.add(t.id);
        applyDamageToEnemy(level, player, run, t.id, segDmg, {
          forceCrit,
          ignoreShield: bounceIdx > 0, // Refracted prism ray bypasses frontal shields!
          sourceX: sx,
          sourceY: sy,
          allowSplitStardust: true,
        });
      } else if (t.kind === 'boss_core') {
        hitCoreIds.add(t.id);
        applyDamageToCore(level, player, run, t.id, segDmg, { forceCrit, allowSplitStardust: true });
      } else {
        hitBoss = true;
        applyDamageToBossBody(level, player, run, segDmg, { forceCrit, allowSplitStardust: true });
      }
      hitsUsed += 1;
      if (hitsUsed >= maxHits) {
        const stopT = clamp(t.along, 0, segLen);
        fx = sx + segDirX * stopT;
        fy = sy + segDirY * stopT;
        stoppedByCap = true;
        break;
      }
    }

    for (const b of level.barrels) {
      if (b.dead || hitBarrelIds.has(b.id)) continue;
      if (pointToSegmentDist(b.x, b.y, sx, sy, fx, fy) <= b.radius + 10) {
        hitBarrelIds.add(b.id);
        damageBarrel(level, player, run, b.id, segDmg);
      }
    }

    return { endX: fx, endY: fy, stoppedByCap };
  };

  // Smart Orbital Prism Refraction when a solid planet blocks LOS to locked target!
  if (target) {
    const tdx = target.x - ox;
    const tdy = target.y - oy;
    const tDist = Math.hypot(tdx, tdy);
    const blockHit =
      tDist > 12
        ? raycastPlanets(level.planets, ox, oy, tdx, tdy, tDist - 8, null)
        : null;
    if (blockHit) {
      const pl = findPlanetById(level, blockHit.planetId);
      if (pl) {
        const aOrigin = Math.atan2(oy - pl.y, ox - pl.x);
        const aTarget = Math.atan2(target.y - pl.y, target.x - pl.x);
        const rawDelta = angleDiff(aOrigin, aTarget);
        const sign =
          Math.abs(Math.abs(rawDelta) - Math.PI) < 0.08
            ? player.facing >= 0
              ? 1
              : -1
            : rawDelta >= 0
              ? 1
              : -1;
        const signedSpan =
          Math.abs(Math.abs(rawDelta) - Math.PI) < 0.08 ? sign * Math.PI : rawDelta;
        const outerR = planetOuterRadius(pl);
        // Use 2 prism refraction nodes for deep backside (>125°) or 1 node for medium wrap
        const nodeCount = Math.abs(signedSpan) > 2.15 && maxBounces >= 2 ? 2 : 1;
        const mirrorR = outerR + Math.max(26, outerR * (nodeCount === 2 ? 0.34 : 0.42));
        const waypoints: Vec2[] = [];
        for (let k = 1; k <= nodeCount; k++) {
          const ang = aOrigin + (signedSpan * k) / (nodeCount + 1);
          waypoints.push({
            x: pl.x + Math.cos(ang) * mirrorR,
            y: pl.y + Math.sin(ang) * mirrorR,
          });
        }
        waypoints.push({ x: target.x, y: target.y });

        let curX = ox;
        let curY = oy;
        let stopped = false;
        let lastDir = dir;
        for (let w = 0; w < waypoints.length && !stopped && hitsUsed < maxHits; w++) {
          const wp = waypoints[w];
          const sdx = wp.x - curX;
          const sdy = wp.y - curY;
          const sLen = Math.hypot(sdx, sdy);
          if (sLen < 2) continue;
          const sDir = { x: sdx / sLen, y: sdy / sLen };
          lastDir = sDir;
          const res = sweepSegment(curX, curY, wp.x, wp.y, sDir.x, sDir.y, sLen, w);
          points.push({ x: res.endX, y: res.endY });
          if (w < waypoints.length - 1 && !res.stoppedByCap) {
            spawnParticles(level, wp.x, wp.y, 6, color, 40, 140, 2, 5, 'diamond');
          }
          curX = res.endX;
          curY = res.endY;
          stopped = res.stoppedByCap;
          remDist -= sLen;
        }

        // If we still have hits left after hitting the backside target, extend slightly past it!
        if (!stopped && hitsUsed < maxHits && remDist > 40) {
          const extLen = Math.min(remDist, 220);
          const extHit = raycastPlanets(level.planets, curX, curY, lastDir.x, lastDir.y, extLen, null);
          const ex = extHit ? extHit.point.x : curX + lastDir.x * extLen;
          const ey = extHit ? extHit.point.y : curY + lastDir.y * extLen;
          const actualLen = extHit ? extHit.distance : extLen;
          const res = sweepSegment(curX, curY, ex, ey, lastDir.x, lastDir.y, actualLen, waypoints.length);
          points.push({ x: res.endX, y: res.endY });
        }

        level.laserRays.push({
          points,
          timer: 0.26,
          duration: 0.26,
          width: 6.5,
          color,
          piercing: false,
        });
        return;
      }
    }
  }

  for (let b = 0; b <= maxBounces && remDist > 20 && hitsUsed < maxHits; b++) {
    const segMax = Math.min(remDist, 420);
    const hit = raycastPlanets(level.planets, ox, oy, dx, dy, segMax, ignoreId);
    let ex = hit ? hit.point.x : ox + dx * segMax;
    let ey = hit ? hit.point.y : oy + dy * segMax;
    const segLen = hit ? hit.distance : segMax;

    const res = sweepSegment(ox, oy, ex, ey, dx, dy, segLen, b);
    ex = res.endX;
    ey = res.endY;
    points.push({ x: ex, y: ey });

    if (res.stoppedByCap || !hit) break;

    spawnParticles(level, hit.point.x, hit.point.y, 6, color, 40, 140, 2, 5, 'diamond');
    // Reflect direction across planet normal, with smart aim-assist toward nearest unhit enemy in reflected hemisphere!
    const vn = dx * hit.normal.x + dy * hit.normal.y;
    let r = normalize(dx - 2 * vn * hit.normal.x, dy - 2 * vn * hit.normal.y);
    const rx = hit.point.x + hit.normal.x * 2;
    const ry = hit.point.y + hit.normal.y * 2;
    let bestReflectDir: Vec2 | null = null;
    let bestReflectScore = 400;
    for (const e of level.enemies) {
      if (e.dead || e.aiState === 'phased' || hitEnemyIds.has(e.id)) continue;
      const toE = normalize(e.x - rx, e.y - ry);
      if (toE.x * hit.normal.x + toE.y * hit.normal.y <= 0.05) continue;
      const ed = Math.hypot(e.x - rx, e.y - ry);
      if (ed < bestReflectScore) {
        bestReflectScore = ed;
        bestReflectDir = toE;
      }
    }
    if (bestReflectDir) {
      r = bestReflectDir;
    }
    ox = rx;
    oy = ry;
    dx = r.x;
    dy = r.y;
    ignoreId = hit.planetId;
    remDist -= segLen;
  }

  level.laserRays.push({
    points,
    timer: 0.24,
    duration: 0.24,
    width: 6,
    color,
    piercing: false,
  });
}

function fireRailgunBeam(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  originX: number,
  originY: number,
  dir: Vec2,
  baseDmg: number,
  forceCrit: boolean,
  color: string,
  maxTargets = 2
): void {
  const range = 760;
  // Max 1 planet pierce: trace 1st planet hit, then stop at 2nd solid planet's surface!
  const hit1 = raycastPlanets(level.planets, originX, originY, dir.x, dir.y, range, null);
  let beamDist = range;
  if (hit1) {
    spawnParticles(level, hit1.point.x, hit1.point.y, 7, color, 45, 160, 2, 5, 'diamond');
    const rem = range - hit1.distance;
    if (rem > 4) {
      const hit2 = raycastPlanets(
        level.planets,
        hit1.point.x,
        hit1.point.y,
        dir.x,
        dir.y,
        rem,
        hit1.planetId
      );
      if (hit2) {
        beamDist = hit1.distance + hit2.distance;
        spawnParticles(level, hit2.point.x, hit2.point.y, 12, color, 55, 190, 3, 6, 'diamond');
      }
    }
  }

  const ex = originX + dir.x * beamDist;
  const ey = originY + dir.y * beamDist;

  level.laserRays.push({
    points: [
      { x: originX, y: originY },
      { x: ex, y: ey },
    ],
    timer: 0.34,
    duration: 0.34,
    width: 14,
    color,
    piercing: true,
  });

  // Collect intersecting targets sorted closest-first, capped at maxTargets!
  const candidates: { kind: 'enemy' | 'boss_core' | 'boss_body'; id: number; along: number }[] = [];
  for (const e of level.enemies) {
    if (e.dead) continue;
    if (pointToSegmentDist(e.x, e.y, originX, originY, ex, ey) <= e.radius + 14) {
      candidates.push({ kind: 'enemy', id: e.id, along: (e.x - originX) * dir.x + (e.y - originY) * dir.y });
    }
  }
  if (level.monster.isBoss && !level.monster.vulnerable) {
    for (const c of level.monster.cores) {
      if (c.dead) continue;
      if (pointToSegmentDist(c.x, c.y, originX, originY, ex, ey) <= c.radius + 14) {
        candidates.push({
          kind: 'boss_core',
          id: c.id,
          along: (c.x - originX) * dir.x + (c.y - originY) * dir.y,
        });
      }
    }
    if (
      level.monster.bossHp > 0 &&
      pointToSegmentDist(level.monster.x, level.monster.y, originX, originY, ex, ey) <= level.monster.radius + 16
    ) {
      candidates.push({
        kind: 'boss_body',
        id: -1,
        along: (level.monster.x - originX) * dir.x + (level.monster.y - originY) * dir.y,
      });
    }
  }

  candidates.sort((a, b) => a.along - b.along);
  const hitLimit = Math.min(candidates.length, maxTargets);
  for (let i = 0; i < hitLimit; i++) {
    const cand = candidates[i];
    const piercedPlanet = hit1 !== null && cand.along > hit1.distance;
    const dmg = piercedPlanet ? Math.max(1, Math.round(baseDmg * 0.7)) : baseDmg;
    if (cand.kind === 'enemy') {
      applyDamageToEnemy(level, player, run, cand.id, dmg, {
        forceCrit,
        ignoreShield: true,
        breakFrontShield: true,
        stunDur: 0.45,
        sourceX: originX,
        sourceY: originY,
        allowSplitStardust: true,
      });
    } else if (cand.kind === 'boss_core') {
      applyDamageToCore(level, player, run, cand.id, dmg, { forceCrit, ignoreShield: true });
    } else {
      applyDamageToBossBody(level, player, run, dmg, { forceCrit, ignoreShield: true });
    }
  }

  // Also hit any explosive barrels along the railgun beam
  for (const b of level.barrels) {
    if (b.dead) continue;
    if (pointToSegmentDist(b.x, b.y, originX, originY, ex, ey) <= b.radius + 14) {
      const along = (b.x - originX) * dir.x + (b.y - originY) * dir.y;
      const piercedPlanet = hit1 !== null && along > hit1.distance;
      const dmg = piercedPlanet ? Math.max(1, Math.round(baseDmg * 0.7)) : baseDmg;
      damageBarrel(level, player, run, b.id, dmg);
    }
  }

  addScreenShake(level, 9, 0.22);
  level.hitstopTimer = Math.max(level.hitstopTimer, 0.035);
}

function makePlayerProj(
  level: LevelState,
  inst: WeaponInstance,
  run: RunState,
  base: Omit<Projectile, 'id' | 'fromPlayer' | 'hitIds' | 'spin' | 'trail' | 'parryable' | 'dead'>
): Projectile {
  const weaponDef = getWeaponDef(inst.weaponId);
  const hasOrbitWrap =
    Boolean(base.orbitWrap) ||
    hasMod(inst, 'orbit_wrap') ||
    (!weaponDef.melee && (run.activeMutators?.includes('auto_orbit_wrap') ?? false));
  const hasSplit = hasMod(inst, 'split_stardust');
  const hasBurnMod = hasMod(inst, 'ember_burn');
  const modPierce = countMod(inst, 'pierce_prism');

  let gravityFactor = base.gravityFactor;
  let damage = base.damage;
  let bonusHoming = 0;
  let planetSkims = base.planetSkims ?? 0;
  if (run.mods.gravityCurve) {
    if (
      base.kind === 'pulse' ||
      base.kind === 'bolt' ||
      base.kind === 'arrow' ||
      base.kind === 'scatter' ||
      base.kind === 'rocket' ||
      base.kind === 'firework' ||
      base.kind === 'flame'
    ) {
      gravityFactor = Math.max(base.gravityFactor * 1.45, 1.35);
      planetSkims += 1;
    } else if (base.gravityFactor > 0) {
      gravityFactor = Math.max(base.gravityFactor * 1.45, 0.8);
    } else {
      gravityFactor = 0.6;
    }
    bonusHoming = 1.4;
    damage = Math.round(base.damage * 1.15);
  }

  const synergy = getActiveWeaponSynergy(run.weapons);
  if (synergy.kind === 'resonance' && synergy.category === 'gravity' && getWeaponDef(inst.weaponId).category === 'gravity') {
    damage = Math.round(damage * 1.22);
    bonusHoming += 1.2;
  }

  const proj: Projectile = {
    ...base,
    damage,
    gravityFactor,
    planetSkims,
    id: nextCombatId(),
    fromPlayer: true,
    pierce: base.pierce + run.mods.pierceBonus + modPierce,
    homing: base.homing + bonusHoming + run.mods.homingBonus * 2.8,
    hitIds: new Set<number>(),
    spin: 0,
    trail: [],
    parryable: false,
    burn: base.burn || hasBurnMod,
    orbitWrap: hasOrbitWrap,
    orbitingPlanetId: null,
    orbitRemaining: 0,
    splitStardust: hasSplit,
    dead: false,
  };
  level.projectiles.push(proj);
  return proj;
}

function clearPlayerTethers(level: LevelState): void {
  for (let i = level.tethers.length - 1; i >= 0; i--) {
    if (playerTethers.has(level.tethers[i])) {
      level.tethers.splice(i, 1);
    }
  }
}

export function fireWeapon(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number,
  holdingFire: boolean
): void {
  clearPlayerTethers(level);

  const inst = getActiveWeapon(run);
  const def = getWeaponDef(inst.weaponId);

  if (player.eaten || !holdingFire) {
    player.cycloneActive = false;
    player.railChargeTimer = Math.max(0, player.railChargeTimer - dt * 3);
    // Gatling keeps heat in air (jump synergy!)
    player.gatlingHeat = Math.max(0, player.gatlingHeat - dt * (player.grounded ? 0.55 : 0.1));
    if (player.landedNewPlanetTimer <= 0) {
      player.plasmaRampStack = Math.max(0, player.plasmaRampStack - dt * 1.4);
    }
    return;
  }

  const rateMult = getEffectiveFireRateMult(level, player, run, inst);
  const target = level.lockTarget;
  const smartBarrel =
    !target && !def.melee
      ? findBestBarrelInRange(level, player, def.range + run.mods.lockRangeBonus)
      : null;
  const dir = smartBarrel
    ? normalize(smartBarrel.x - player.x, smartBarrel.y - player.y)
    : getAimDir(player, target);
  const baseAngle = Math.atan2(dir.y, dir.x);
  let rawCost = getEffectiveMpCost(inst);
  if (run.activeMutators?.includes('turbo_mana')) {
    rawCost = rawCost * 2;
  }
  if (level.weather?.id === 'mana_storm') {
    rawCost = Math.ceil(rawCost * 0.5);
  }
  const mpCost = rawCost;
  const continuousTickCost = mpCost > 0 ? Math.max(0.9, mpCost * def.fireInterval * 3.2) : 0;
  const quickSwapReady = run.mods.quickSwap && player.quickSwapTimer > 0;
  const extra = run.mods.extraProjectiles;

  // Continuous movement/heat/visual updates while holding fire
  if (inst.weaponId === 'stardust_gatling') {
    player.gatlingHeat = Math.min(1, player.gatlingHeat + dt * 0.72);
    if (!player.grounded) {
      applyGentleAirGlide(level, player, dt, 0.35);
    }
  } else {
    player.gatlingHeat = Math.max(0, player.gatlingHeat - dt * 0.6);
  }

  if (inst.weaponId === 'cyclone_ring') {
    if (quickSwapReady || continuousTickCost === 0 || run.mp >= continuousTickCost) {
      player.cycloneActive = true;
      if (!player.grounded) {
        applyGentleAirGlide(level, player, dt, 0.22);
      }
    } else {
      player.cycloneActive = false;
    }
  } else {
    player.cycloneActive = false;
  }

  if (
    (inst.weaponId === 'core_flamethrower' || inst.weaponId === 'corona_inferno') &&
    !player.grounded &&
    (quickSwapReady || continuousTickCost === 0 || run.mp >= continuousTickCost)
  ) {
    const airThrust = 540 * 0.82;
    player.vx -= dir.x * airThrust * dt;
    player.vy -= dir.y * airThrust * dt;
    const spd = Math.hypot(player.vx, player.vy);
    if (spd > 680) {
      player.vx = (player.vx / spd) * 680;
      player.vy = (player.vy / spd) * 680;
    }
    if (Math.random() < dt * 22) {
      spawnParticles(level, player.x + dir.x * 12, player.y + dir.y * 12, 1, def.color, 50, 140, 2, 5);
    }
  }

  // Plasma beam & Magnet chain continuous tether beams
  if (inst.weaponId === 'plasma_beam' && (quickSwapReady || continuousTickCost === 0 || run.mp >= continuousTickCost)) {
    const rawEndX = target ? target.x : smartBarrel ? smartBarrel.x : player.x + dir.x * 240;
    const rawEndY = target ? target.y : smartBarrel ? smartBarrel.y : player.y + dir.y * 240;
    const lensArc =
      target || smartBarrel
        ? computeGravitationalLensArc(level, player.x, player.y, rawEndX, rawEndY, player.facing)
        : { blocked: false };
    const plasmaTether: TetherBeam = {
      x1: player.x,
      y1: player.y,
      x2: rawEndX,
      y2: rawEndY,
      cx: lensArc.cx,
      cy: lensArc.cy,
      color: def.color,
      width: 4.5 + player.plasmaRampStack * 1.4,
      kind: 'plasma',
    };
    playerTethers.add(plasmaTether);
    level.tethers.push(plasmaTether);
  }

  if (inst.weaponId === 'magnet_chain' && (quickSwapReady || continuousTickCost === 0 || run.mp >= continuousTickCost)) {
    const magnetMaxRange = def.range + run.mods.lockRangeBonus;
    const lockedInRange = target && target.dist <= magnetMaxRange ? target : null;
    const endX = lockedInRange ? lockedInRange.x : smartBarrel ? smartBarrel.x : player.x + dir.x * 320;
    const endY = lockedInRange ? lockedInRange.y : smartBarrel ? smartBarrel.y : player.y + dir.y * 320;
    const magnetTether: TetherBeam = {
      x1: player.x,
      y1: player.y,
      x2: endX,
      y2: endY,
      color: def.color,
      width: 4.5,
      kind: 'magnet',
    };
    playerTethers.add(magnetTether);
    level.tethers.push(magnetTether);
    // Airborne magnetic pull toward distant enemy out to full 620px range (借怪跨星)!
    if (!player.grounded && lockedInRange && lockedInRange.dist > 85) {
      player.vx += dir.x * 520 * dt;
      player.vy += dir.y * 520 * dt;
      const spd = Math.hypot(player.vx, player.vy);
      if (spd > 700) {
        player.vx = (player.vx / spd) * 700;
        player.vy = (player.vy / spd) * 700;
      }
    }
  }

  // Orbital railgun charging (ground 0.45s, airborne 0.20s — no instant zero-charge spam!)
  if (inst.weaponId === 'orbital_railgun') {
    if (player.fireCooldown > 0) return;
    if (!quickSwapReady && mpCost > 0 && run.mp < mpCost) {
      spendMp(level, player, run, mpCost);
      performEmergencySwipe(level, player, run, inst);
      return;
    }
    const requiredCharge = player.grounded ? 0.45 : 0.2;
    player.railChargeTimer += dt * rateMult;
    if (Math.random() < dt * 28) {
      spawnParticles(level, player.x + dir.x * 16, player.y + dir.y * 16, 1, '#5cf2ff', 25, 95, 2, 4, 'diamond');
    }
    if (player.railChargeTimer < requiredCharge) return;
    player.railChargeTimer = 0;
  } else {
    player.railChargeTimer = 0;
    if (player.fireCooldown > 0) return;
  }

  // Compute MP cost for this trigger (quickSwap grants 0 MP cost!)
  const quickSwapTriggered = quickSwapReady;
  const shotMpCost = quickSwapTriggered ? 0 : def.continuous ? continuousTickCost : mpCost;
  if (!spendMp(level, player, run, shotMpCost)) {
    performEmergencySwipe(level, player, run, inst);
    return;
  }
  if (!def.melee && !run.isTutorial) {
    run.usedNonMeleeThisRun = true;
  }
  if (quickSwapTriggered) {
    player.quickSwapTimer = 0;
  }

  // Consume new-planet first-hit & planet_overload mod!
  const firstHit = player.landedFirstHitReady && player.landedNewPlanetTimer > 0;
  if (firstHit) {
    player.landedFirstHitReady = false;
  }

  let baseDmg = getWeaponDamage(inst);
  let forceCrit = false;
  let bonusCrit = 0;

  // Orbit Flow (星跃节奏): first hit after landing on a new planet deals +25% bonus damage across all weapons!
  if (firstHit) {
    baseDmg = Math.round(baseDmg * 1.25);
    if (!hasMod(inst, 'planet_overload')) {
      spawnParticles(level, player.x, player.y, 7, '#5cf2ff', 40, 130, 2, 5, 'diamond');
      addFloatingText(level, player.x, player.y - 28, '星跃首击 +25%', '#5cf2ff', 0.95);
    }
  }

  if (firstHit && hasMod(inst, 'planet_overload')) {
    baseDmg = Math.round(baseDmg * 1.8);
    forceCrit = true;
    addFloatingText(level, player.x, player.y - 32, '跨星超载!', '#ffd166', 1.15);
    spawnParticles(level, player.x, player.y, 10, '#ffd166', 50, 170, 3, 6, 'diamond');
  }

  // Talent: quickSwap (快切连击: 0 MP & +40% damage on next attack after swapping!)
  if (quickSwapTriggered) {
    baseDmg = Math.round(baseDmg * 1.4);
    spawnParticles(level, player.x, player.y, 10, '#ff6b81', 50, 175, 3, 6, 'diamond');
    addFloatingText(level, player.x, player.y - 36, '快切连击!', '#ff6b81', 1.1);
  }

  // Talent: slingshotAce (引力弹弓手: airborne first shot after slingshot becomes empowered Star-Piercer!)
  const slingshotEmpowered = run.mods.slingshotAce && player.slingshotShotReady && !player.grounded;
  if (slingshotEmpowered) {
    player.slingshotShotReady = false;
    const isBeamMeleeArc = def.melee || def.category === 'laser' || inst.weaponId === 'magnet_chain';
    baseDmg = Math.round(baseDmg * (isBeamMeleeArc ? 1.45 : 1.5));
    addScreenShake(level, 4, 0.1);
    spawnParticles(level, player.x, player.y, 14, '#5cf2ff', 65, 220, 3, 7, 'diamond');
    addFloatingText(level, player.x, player.y - 40, '弹弓穿星!', '#5cf2ff', 1.2);
  }

  // Volt passive: shield regen empowers next attack!
  if (player.voltChargeBonus) {
    player.voltChargeBonus = false;
    baseDmg += 16;
    spawnParticles(level, player.x, player.y, 8, '#a29bfe', 50, 160, 2, 5, 'diamond');
    addFloatingText(level, player.x, player.y - 26, '静电增幅 +16', '#a29bfe', 0.95);
  }

  // Stareye passive: every 4th shot becomes piercing crit star bolt!
  let stareyeFourth = false;
  if (run.characterId === 'stareye') {
    player.shotsFiredCount += 1;
    if (player.shotsFiredCount % 4 === 0) {
      stareyeFourth = true;
      forceCrit = true;
      baseDmg = Math.round(baseDmg * 1.25);
      spawnParticles(level, player.x, player.y, 8, '#00f5d4', 50, 150, 2, 5, 'diamond');
    }
  }

  // Zephyr passive (猎风追影): empowered attacks after successful dodge (+85% dmg, guaranteed crit!)
  const evadeEmpowered =
    (player.evadeEmpoweredShots ?? 0) > 0 && (player.evadeEmpoweredTimer ?? 0) > 0;
  if (evadeEmpowered) {
    const prevShots = player.evadeEmpoweredShots ?? 0;
    player.evadeEmpoweredShots = Math.max(0, prevShots - 1);
    if (player.evadeEmpoweredShots <= 0) {
      player.evadeEmpoweredTimer = 0;
    }
    baseDmg = Math.round(baseDmg * 1.85);
    forceCrit = true;
    const mx = player.x + dir.x * 14;
    const my = player.y + dir.y * 14;
    spawnParticles(level, mx, my, 9, '#ffd166', 65, 215, 2.5, 5.8, 'diamond');
    spawnParticles(level, mx, my, 7, '#48f5ff', 55, 195, 2.2, 5.0, 'diamond');
    if (prevShots >= 3) {
      addFloatingText(level, player.x, player.y - 34, '猎风强击!', '#ffd166', 1.16);
    }
  }

  // Mutator: glass_cannon (boost weapon damage by 1.7x!)
  if (run.activeMutators?.includes('glass_cannon')) {
    baseDmg = Math.round(baseDmg * 1.7);
  }

  // Split Chamber relic bonus on melee (+15% per stack)
  const meleeDmgMult = def.melee ? 1 + extra * 0.15 : 1;
  const meleeRangeMult = 1 + countMod(inst, 'pierce_prism') * 0.3;
  const projStartIdx = level.projectiles.length;

  // Dispatch all 24 weapons!
  switch (inst.weaponId) {
    // ===== A. MELEE / PARRY (5) =====
    case 'phase_blade': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('melee');
      const swingR = def.range * meleeRangeMult;
      const arc = player.grounded ? Math.PI * 1.45 : Math.PI * 2;
      const meleeAngle = getMeleeCenterAngle(level, player, swingR);
      performMeleeArc(
        level,
        player,
        run,
        inst,
        player.x,
        player.y,
        meleeAngle,
        arc,
        swingR,
        Math.round(baseDmg * meleeDmgMult),
        def.color,
        'blade',
        { forceCrit, bonusCrit, knockback: 90 }
      );
      break;
    }

    case 'quake_hammer': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('heavy');
      addScreenShake(level, 5.5, 0.14);
      const dmg = Math.round(baseDmg * meleeDmgMult);
      const swingR = def.range * meleeRangeMult;
      const meleeAngle = getMeleeCenterAngle(level, player, swingR);
      performMeleeArc(
        level,
        player,
        run,
        inst,
        player.x,
        player.y,
        meleeAngle,
        Math.PI * 1.45,
        swingR,
        dmg,
        def.color,
        'hammer',
        { forceCrit, bonusCrit, knockback: 210, breakFrontShield: true }
      );
      if (firstHit && player.planetId !== null) {
        const host = findPlanetById(level, player.planetId);
        if (host) {
          const altScale = clamp(player.peakAltitude / 140, 0.3, 1.8);
          const localAngle = Math.atan2(player.y - host.y, player.x - host.x) - host.rotation;
          spawnSurfaceWaves(
            level,
            host.id,
            localAngle,
            Math.round(dmg * (0.75 + altScale * 0.45)),
            0.55 + altScale * 0.45,
            def.color,
            true,
            3.1
          );
          addFloatingText(level, player.x, player.y - 30, '震星冲击波!', def.color, 1.1);
        }
      }
      break;
    }

    case 'cyclone_ring': {
      const airSpeedBoost = player.grounded ? 1 : 0.5;
      player.fireCooldown = (def.fireInterval / rateMult) * airSpeedBoost;
      sfx.shoot('melee');
      performMeleeArc(
        level,
        player,
        run,
        inst,
        player.x,
        player.y,
        level.timeElapsed * 14,
        Math.PI * 2,
        def.range * meleeRangeMult,
        Math.round(baseDmg * meleeDmgMult),
        def.color,
        'ring',
        { forceCrit, bonusCrit, knockback: 55 }
      );
      break;
    }

    case 'recoil_shield_blade': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('melee');
      const swingR = def.range * meleeRangeMult;
      const meleeAngle = getMeleeCenterAngle(level, player, swingR);
      performMeleeArc(
        level,
        player,
        run,
        inst,
        player.x,
        player.y,
        meleeAngle,
        Math.PI * 1.45,
        swingR,
        Math.round(baseDmg * meleeDmgMult),
        def.color,
        'shield',
        {
          reflect: true,
          allowAirBounce: true,
          forceCrit,
          bonusCrit,
          knockback: 130,
        }
      );
      break;
    }

    case 'star_katana': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('melee');
      const isIai = firstHit;
      const dmg = Math.round(baseDmg * meleeDmgMult * (isIai ? 1.45 : 1));
      const waveColor = isIai ? '#00f5d4' : def.color;
      const swingR = def.range * meleeRangeMult * 0.85;
      const meleeAngle = getMeleeCenterAngle(level, player, swingR);
      performMeleeArc(
        level,
        player,
        run,
        inst,
        player.x,
        player.y,
        meleeAngle,
        Math.PI * 1.45,
        swingR,
        Math.round(dmg * 0.7),
        waveColor,
        'katana',
        { forceCrit: forceCrit || isIai, bonusCrit }
      );
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.16;
        const a = baseAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'katana_wave',
          x: player.x + Math.cos(a) * 18,
          y: player.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 620,
          vy: Math.sin(a) * 620,
          radius: isIai ? 28 : 16,
          damage: isIai ? Math.round(dmg * 1.45) : dmg,
          life: 0.72,
          maxLife: 0.72,
          gravityFactor: 0.08,
          homing: 0.5,
          pierce: 6,
          color: waveColor,
          cleaveProjectiles: true,
        });
      }
      if (isIai) {
        addFloatingText(level, player.x, player.y - 32, '苍蓝居合!', '#00f5d4', 1.2);
        addScreenShake(level, 6, 0.14);
      }
      break;
    }

    // ===== B. RAPID / BOW (5) =====
    case 'pulse_blaster': {
      const airRate = player.grounded ? 1 : 1.25;
      player.fireCooldown = def.fireInterval / (rateMult * airRate);
      sfx.shoot('pulse');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.14;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'pulse',
          x: player.x + Math.cos(a) * 14,
          y: player.y + Math.sin(a) * 14,
          vx: Math.cos(a) * 560,
          vy: Math.sin(a) * 560,
          radius: stareyeFourth ? 7.5 : 5.5,
          damage: baseDmg,
          life: 1.15,
          maxLife: 1.15,
          gravityFactor: 0.56,
          homing: 2.4,
          planetSkims: 2,
          pierce: stareyeFourth ? 2 : 0,
          color: stareyeFourth ? '#a8f9ff' : def.color,
        });
      }
      break;
    }

    case 'twin_pulse_rifle': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('pulse');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const perpX = -launchDir.y;
      const perpY = launchDir.x;
      const total = 2 + extra;
      for (let i = 0; i < total; i++) {
        const lane = i - (total - 1) / 2;
        const a = launchAngle + (total > 2 ? lane * 0.06 : 0);
        makePlayerProj(level, inst, run, {
          kind: 'bolt',
          x: player.x + launchDir.x * 14 + perpX * lane * 7.5,
          y: player.y + launchDir.y * 14 + perpY * lane * 7.5,
          vx: Math.cos(a) * 595,
          vy: Math.sin(a) * 595,
          radius: stareyeFourth ? 6.5 : 4.5,
          damage: baseDmg,
          life: 1.12,
          maxLife: 1.12,
          gravityFactor: 0.48,
          homing: 2.2,
          planetSkims: 2,
          pierce: stareyeFourth ? 2 : 0,
          color: stareyeFourth ? '#a8f9ff' : def.color,
        });
      }
      break;
    }

    case 'recoil_crossbow': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('pulse');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.12;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'bolt',
          x: player.x + Math.cos(a) * 16,
          y: player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 690,
          vy: Math.sin(a) * 690,
          radius: 5.5,
          damage: baseDmg,
          life: 1.1,
          maxLife: 1.1,
          gravityFactor: 0.46,
          homing: 2.1,
          planetSkims: 2,
          pierce: stareyeFourth ? 2 : 0,
          color: def.color,
        });
      }
      if (!player.grounded) {
        applyAirRecoil(player, launchDir, 120, level, def.color);
      }
      break;
    }

    case 'stardust_gatling': {
      const heatRate = 1 + player.gatlingHeat * 1.1; // up to 2.1x!
      player.fireCooldown = def.fireInterval / (rateMult * heatRate);
      sfx.shoot('pulse');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const jitter = (Math.random() - 0.5) * 0.14;
        const spread = count === 1 ? jitter : (i - (count - 1) / 2) * 0.1 + jitter * 0.5;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'bolt',
          x: player.x + Math.cos(a) * 15,
          y: player.y + Math.sin(a) * 15,
          vx: Math.cos(a) * 610,
          vy: Math.sin(a) * 610,
          radius: 4.5,
          damage: baseDmg,
          life: 1.05,
          maxLife: 1.05,
          gravityFactor: 0.48,
          homing: 2.0,
          planetSkims: 2,
          pierce: stareyeFourth ? 2 : 0,
          color: def.color,
        });
      }
      break;
    }

    case 'gravity_starbow': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('glaive');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const splitTriple = player.landedNewPlanetTimer > 0;
      const count = (splitTriple ? 3 : 1) + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.2;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'arrow',
          x: player.x + Math.cos(a) * 16,
          y: player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 575,
          vy: Math.sin(a) * 575,
          radius: 6.5,
          damage: splitTriple ? Math.round(baseDmg * 0.78) : baseDmg,
          life: 1.45,
          maxLife: 1.45,
          gravityFactor: 0.78,
          homing: splitTriple ? 4.6 : 2.3,
          pierce: 2 + (stareyeFourth ? 2 : 0),
          color: def.color,
        });
      }
      if (splitTriple) {
        spawnParticles(level, player.x, player.y, 8, def.color, 40, 140, 2, 5, 'diamond');
      }
      break;
    }

    // ===== C. SCATTER / BLAST (4) =====
    case 'starburst_scatter': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('scatter');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const count = 3 + extra;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.17;
        const a = launchAngle + spread;
        const speed = 520 + (Math.random() - 0.5) * 40;
        makePlayerProj(level, inst, run, {
          kind: 'scatter',
          x: player.x + Math.cos(a) * 14,
          y: player.y + Math.sin(a) * 14,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          radius: 5,
          damage: baseDmg,
          life: 0.92,
          maxLife: 0.92,
          gravityFactor: 0.56,
          homing: 1.9,
          planetSkims: 2,
          pierce: stareyeFourth ? 2 : 0,
          color: def.color,
        });
      }
      if (!player.grounded) {
        applyAirRecoil(player, launchDir, 235, level, def.color);
      }
      break;
    }

    case 'firework_cannon': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('heavy');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'lob', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const bonusSubs = Math.min(4, Math.floor(player.peakAltitude / 45));
      const subCount = 6 + bonusSubs;
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.18;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'firework',
          x: player.x + Math.cos(a) * 16,
          y: player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 440,
          vy: Math.sin(a) * 440,
          radius: 8.5,
          damage: baseDmg,
          life: 0.95,
          maxLife: 0.95,
          gravityFactor: 0.68,
          homing: 2.2,
          planetSkims: 1,
          pierce: 0,
          color: def.color,
          subCount,
        });
      }
      break;
    }

    case 'core_flamethrower': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('scatter');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const count = 1 + (extra > 0 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 0.24;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'flame',
          x: player.x + Math.cos(a) * 16,
          y: player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 345,
          vy: Math.sin(a) * 345,
          radius: 11,
          damage: baseDmg,
          life: 0.78,
          maxLife: 0.78,
          gravityFactor: 0.76,
          homing: 1.4,
          pierce: 3,
          color: def.color,
          burn: true,
        });
      }
      break;
    }

    case 'pulse_rocket': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('heavy');
      addScreenShake(level, 4.5, 0.12);
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'lob', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.18;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'rocket',
          x: player.x + Math.cos(a) * 18,
          y: player.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 455,
          vy: Math.sin(a) * 455,
          radius: 9,
          damage: baseDmg,
          life: 1.65,
          maxLife: 1.65,
          gravityFactor: 0.52,
          homing: 2.6,
          planetSkims: 1,
          pierce: 0,
          color: def.color,
          blastRadius: 96,
        });
      }
      if (!player.grounded) {
        applyAirRecoil(player, launchDir, 335, level, def.color);
        addFloatingText(level, player.x, player.y - 26, '火箭跳!', def.color, 1.0);
      }
      break;
    }

    // ===== D. LASER / ARC / RAIL (4) =====
    case 'arc_zapper': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('arc');
      const hops = 2 + extra + (firstHit ? 1 : 0);
      const stun = firstHit ? 0.95 : 0.22;
      fireChainLightning(level, player, run, player.x, player.y, target, hops, baseDmg, stun, forceCrit, def.color);
      if (firstHit) {
        addFloatingText(level, player.x, player.y - 28, '超导连锁!', def.color, 1.0);
      }
      break;
    }

    case 'prism_cannon': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('laser');
      const bounces = 2 + (!player.grounded ? 1 : 0);
      const maxHits = 2 + countMod(inst, 'pierce_prism');
      firePrismLaser(level, player, run, player.x, player.y, dir, bounces, baseDmg, forceCrit, def.color, maxHits, target);
      break;
    }

    case 'plasma_beam': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('laser');
      const targetKey = target ? (target.kind === 'boss_body' ? -1 : target.id) : null;
      if (target && targetKey !== null) {
        for (const b of level.barrels) {
          if (b.dead) continue;
          if (pointToSegmentDist(b.x, b.y, player.x, player.y, target.x, target.y) <= b.radius + 9) {
            damageBarrel(level, player, run, b.id, baseDmg);
          }
        }
        if (player.plasmaTargetId === targetKey || player.landedNewPlanetTimer > 0) {
          player.plasmaRampStack = Math.min(4, player.plasmaRampStack + 0.5);
        } else {
          player.plasmaRampStack = 0;
        }
        player.plasmaTargetId = targetKey;
        const rampMult = 1 + player.plasmaRampStack * 0.15; // up to 1.6x!
        applyDamageToTarget(level, player, run, target, Math.round(baseDmg * rampMult), {
          forceCrit,
          sourceX: player.x,
          sourceY: player.y,
          allowSplitStardust: true,
        });
      } else if (smartBarrel) {
        damageBarrel(level, player, run, smartBarrel.id, baseDmg);
      }
      break;
    }

    case 'orbital_railgun': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('laser');
      const maxTargets = 2 + countMod(inst, 'pierce_prism');
      fireRailgunBeam(level, player, run, player.x, player.y, dir, baseDmg, forceCrit, def.color, maxTargets);
      if (!player.grounded) {
        addFloatingText(level, player.x, player.y - 30, '速蓄轨炮!', '#5cf2ff', 1.15);
      }
      break;
    }

    // ===== E. GRAVITY / ORBIT SPECIAL (6) =====
    case 'orbit_glaive': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('glaive');
      const gDir = computeGravityLaunchDir(level, player.x, player.y, target, dir);
      const gAngle = Math.atan2(gDir.y, gDir.x);
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.22;
        const a = gAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'glaive',
          x: player.x + Math.cos(a) * 14,
          y: player.y + Math.sin(a) * 14,
          vx: Math.cos(a) * 450,
          vy: Math.sin(a) * 450,
          radius: 9,
          damage: baseDmg,
          life: 0.88,
          maxLife: 0.88,
          gravityFactor: 0.36,
          homing: 2.0,
          pierce: stareyeFourth ? 1 : 0,
          color: def.color,
        });
      }
      // Airborne spawns +1 mini companion glaive!
      if (!player.grounded) {
        const a = gAngle + 0.22 * player.facing;
        makePlayerProj(level, inst, run, {
          kind: 'glaive',
          x: player.x + Math.cos(a) * 12,
          y: player.y + Math.sin(a) * 12,
          vx: Math.cos(a) * 460,
          vy: Math.sin(a) * 460,
          radius: 6,
          damage: Math.round(baseDmg * 0.6),
          life: 0.72,
          maxLife: 0.72,
          gravityFactor: 0.38,
          homing: 2.2,
          pierce: 0,
          color: '#a8f9ff',
        });
      }
      break;
    }

    case 'orbit_rivet': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('pulse');
      const gDir = computeGravityLaunchDir(level, player.x, player.y, target, dir);
      const gAngle = Math.atan2(gDir.y, gDir.x);
      const count = 1 + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.16;
        const a = gAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'rivet',
          x: player.x + Math.cos(a) * 14,
          y: player.y + Math.sin(a) * 14,
          vx: Math.cos(a) * 455,
          vy: Math.sin(a) * 455,
          radius: 6,
          damage: baseDmg,
          life: 0.84,
          maxLife: 0.84,
          gravityFactor: 0.42,
          homing: 1.9,
          pierce: stareyeFourth ? 1 : 0,
          color: def.color,
        });
      }
      break;
    }

    case 'stardust_staff': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('pulse');
      const gDir = computeGravityLaunchDir(level, player.x, player.y, target, dir);
      const gAngle = Math.atan2(gDir.y, gDir.x);
      const count = (firstHit ? 3 : 1) + extra;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.3;
        const a = gAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'staff_orb',
          x: player.x + Math.cos(a) * 15,
          y: player.y + Math.sin(a) * 15,
          vx: Math.cos(a) * 440,
          vy: Math.sin(a) * 440,
          radius: 7.5,
          damage: firstHit ? Math.round(baseDmg * 0.8) : baseDmg,
          life: 0.9,
          maxLife: 0.9,
          gravityFactor: 0.16,
          homing: 2.8,
          pierce: stareyeFourth ? 1 : 0,
          color: def.color,
        });
      }
      break;
    }

    case 'satellite_gun': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('glaive');
      const host =
        findPlanetById(level, player.planetId ?? player.gravityPlanetId) ??
        selectGravityPlanet(level, player.x, player.y, null);
      if (host && isPlanetSolid(host)) {
        const count = 1 + (extra > 0 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          if (level.orbitSatellites.length >= 6) {
            level.orbitSatellites.shift();
          }
          const orbitAngle = Math.atan2(player.y - host.y, player.x - host.x) + i * 0.55;
          const orbitDist = planetOuterRadius(host) + 40;
          level.orbitSatellites.push({
            id: nextCombatId(),
            planetId: host.id,
            orbitAngle,
            orbitDist,
            x: host.x + Math.cos(orbitAngle) * orbitDist,
            y: host.y + Math.sin(orbitAngle) * orbitDist,
            migrating: false,
            damage: baseDmg,
            color: def.color,
            dead: false,
          });
        }
        spawnParticles(level, player.x, player.y, 7, def.color, 40, 120, 2, 5, 'diamond');
      }
      break;
    }

    case 'magnet_chain': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('arc');
      const magnetMaxRange = def.range + run.mods.lockRangeBonus;
      if (target && target.dist <= magnetMaxRange) {
        applyDamageToTarget(level, player, run, target, baseDmg, {
          forceCrit,
          sourceX: player.x,
          sourceY: player.y,
          allowSplitStardust: true,
        });
        // Jump a secondary arc (50% damage) to 1 nearby enemy/boss/barrel target within 130px!
        const primaryKey = `${target.kind}:${target.id}`;
        let secTarget: ChainNode | null = null;
        let bestD = 130;
        for (const e of level.enemies) {
          if (e.dead || e.aiState === 'phased' || `enemy:${e.id}` === primaryKey) continue;
          const d = Math.hypot(e.x - target.x, e.y - target.y);
          if (d <= bestD) {
            bestD = d;
            secTarget = { kind: 'enemy', id: e.id, x: e.x, y: e.y, radius: e.radius, dist: d };
          }
        }
        if (level.monster.isBoss && !level.monster.vulnerable) {
          for (const c of level.monster.cores) {
            if (c.dead || `boss_core:${c.id}` === primaryKey) continue;
            const d = Math.hypot(c.x - target.x, c.y - target.y);
            if (d <= bestD) {
              bestD = d;
              secTarget = { kind: 'boss_core', id: c.id, x: c.x, y: c.y, radius: c.radius, dist: d };
            }
          }
          if (level.monster.bossHp > 0 && 'boss_body:-1' !== primaryKey) {
            const d = Math.hypot(level.monster.x - target.x, level.monster.y - target.y);
            if (d <= bestD) {
              bestD = d;
              secTarget = {
                kind: 'boss_body',
                id: -1,
                x: level.monster.x,
                y: level.monster.y,
                radius: level.monster.radius + 8,
                dist: d,
              };
            }
          }
        }
        for (const b of level.barrels) {
          if (b.dead) continue;
          const d = Math.hypot(b.x - target.x, b.y - target.y);
          if (d <= bestD) {
            bestD = d;
            secTarget = { kind: 'barrel', id: b.id, x: b.x, y: b.y, radius: b.radius, dist: d };
          }
        }
        if (secTarget) {
          const secDmg = Math.max(4, Math.round(baseDmg * 0.5));
          if (secTarget.kind === 'barrel') {
            damageBarrel(level, player, run, secTarget.id, secDmg);
          } else {
            applyDamageToTarget(level, player, run, secTarget, secDmg, {
              sourceX: target.x,
              sourceY: target.y,
            });
          }
          level.lightnings.push({
            points: [
              { x: target.x, y: target.y },
              { x: secTarget.x, y: secTarget.y },
            ],
            timer: 0.16,
            duration: 0.16,
            color: def.color,
          });
        }
      } else if (smartBarrel) {
        damageBarrel(level, player, run, smartBarrel.id, baseDmg);
      }
      break;
    }

    case 'micro_blackhole': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('blackhole');
      // Limit active player black holes to 2 cleanly
      const activePlayerBh = level.blackHoles.filter((b) => b.fromPlayer && !b.dead);
      if (activePlayerBh.length >= 2) {
        detonateBlackHole(level, player, run, activePlayerBh[0], false);
      }
      level.blackHoles.push({
        id: nextCombatId(),
        fromPlayer: true,
        x: player.x + dir.x * 26,
        y: player.y + dir.y * 26,
        vx: dir.x * 320,
        vy: dir.y * 320,
        radius: 22,
        pullRadius: 150,
        timer: 2.5,
        maxTimer: 2.5,
        damage: baseDmg,
        overloaded: false,
        dead: false,
      });
      break;
    }

    // ===== F. HIDDEN LEGENDARY FUSION WEAPONS (5) =====
    case 'star_ring_blade': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('katana');
      const isIai = player.landedNewPlanetTimer > 0;
      const swingR = (isIai ? def.range * 1.3 : def.range) * (1 + countMod(inst, 'pierce_prism') * 0.25);
      const ringMeleeAngle = getMeleeCenterAngle(level, player, swingR);
      performMeleeArc(
        level,
        player,
        run,
        inst,
        player.x,
        player.y,
        ringMeleeAngle,
        Math.PI * 1.85,
        swingR,
        Math.round(baseDmg * 0.9),
        '#ffd166',
        'katana',
        { forceCrit: forceCrit || isIai }
      );
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const gAngle = Math.atan2(launchDir.y, launchDir.x);
      const ringCount = (isIai ? 3 : 2) + extra;
      for (let i = 0; i < ringCount; i++) {
        const spread = (i - (ringCount - 1) / 2) * 0.28;
        const a = gAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'glaive',
          x: player.x + Math.cos(a) * 18,
          y: player.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 560,
          vy: Math.sin(a) * 560,
          radius: 15,
          damage: Math.round(baseDmg * 0.88),
          life: 1.15,
          maxLife: 1.15,
          gravityFactor: 0.55,
          homing: 2.8,
          pierce: 4,
          color: i % 2 === 0 ? '#ffd166' : '#48f5ff',
          cleaveProjectiles: true,
        });
      }
      if (isIai) {
        addFloatingText(level, player.x, player.y - 32, '星环断界!', '#ffd166', 1.24);
      }
      break;
    }

    case 'corona_inferno': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('scatter');
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const launchAngle = Math.atan2(launchDir.y, launchDir.x);
      const count = 2 + (extra > 0 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.22 + (Math.random() - 0.5) * 0.14;
        const a = launchAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'flame',
          x: player.x + Math.cos(a) * 16,
          y: player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 380,
          vy: Math.sin(a) * 380,
          radius: 13,
          damage: baseDmg,
          life: 0.86,
          maxLife: 0.86,
          gravityFactor: 0.78,
          homing: 1.8,
          pierce: 4,
          color: '#ff9f43',
          burn: true,
        });
      }
      // Every 4th tick launches a homing solar corona rocket!
      const cTick = (coronaTickCount.get(player) ?? 0) + 1;
      coronaTickCount.set(player, cTick);
      if (cTick % 4 === 0) {
        const lobDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'lob', player.facing);
        const la = Math.atan2(lobDir.y, lobDir.x);
        sfx.shoot('heavy');
        makePlayerProj(level, inst, run, {
          kind: 'rocket',
          x: player.x + Math.cos(la) * 18,
          y: player.y + Math.sin(la) * 18,
          vx: Math.cos(la) * 480,
          vy: Math.sin(la) * 480,
          radius: 9.5,
          damage: Math.round(baseDmg * 2.4),
          life: 1.5,
          maxLife: 1.5,
          gravityFactor: 0.54,
          homing: 3.1,
          planetSkims: 1,
          pierce: 0,
          color: '#ffd166',
          blastRadius: 96,
          burn: true,
        });
      }
      break;
    }

    case 'thunder_kaleidoscope': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('laser');
      const bounces = 3 + (!player.grounded ? 1 : 0);
      const maxHits = 3 + countMod(inst, 'pierce_prism');
      firePrismLaser(level, player, run, player.x, player.y, dir, bounces, baseDmg, forceCrit, '#5cf2ff', maxHits, target);
      const hops = 3 + (!player.grounded ? 1 : 0) + extra;
      fireChainLightning(level, player, run, player.x, player.y, target, hops, Math.round(baseDmg * 0.78), 0.45, forceCrit, '#ffd166');
      break;
    }

    case 'astral_orrery': {
      player.fireCooldown = def.fireInterval / rateMult;
      sfx.shoot('pulse');
      const gDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const gAngle = Math.atan2(gDir.y, gDir.x);
      const count = (firstHit ? 4 : 2) + extra;
      for (let i = 0; i < count; i++) {
        const spread = (i - (count - 1) / 2) * 0.24;
        const a = gAngle + spread;
        makePlayerProj(level, inst, run, {
          kind: 'staff_orb',
          x: player.x + Math.cos(a) * 16,
          y: player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 485,
          vy: Math.sin(a) * 485,
          radius: 8.5,
          damage: firstHit ? Math.round(baseDmg * 0.82) : baseDmg,
          life: 1.05,
          maxLife: 1.05,
          gravityFactor: 0.22,
          homing: 3.4,
          pierce: 1 + (stareyeFourth ? 1 : 0),
          color: i % 2 === 0 ? '#c77dff' : '#5cf2ff',
        });
      }
      // Maintain up to 4 celestial orrery satellites automatically on host planet!
      const host =
        findPlanetById(level, player.planetId ?? player.gravityPlanetId) ??
        selectGravityPlanet(level, player.x, player.y, null);
      if (host && isPlanetSolid(host) && level.orbitSatellites.length < 4) {
        const orbitAngle = Math.atan2(player.y - host.y, player.x - host.x) + level.orbitSatellites.length * 1.5;
        const orbitDist = planetOuterRadius(host) + 42;
        level.orbitSatellites.push({
          id: nextCombatId(),
          planetId: host.id,
          orbitAngle,
          orbitDist,
          x: host.x + Math.cos(orbitAngle) * orbitDist,
          y: host.y + Math.sin(orbitAngle) * orbitDist,
          migrating: false,
          damage: Math.round(baseDmg * 0.95),
          color: '#c77dff',
          dead: false,
        });
      }
      break;
    }

    case 'starbane_railbow': {
      const airRate = player.grounded ? 1 : 1.35;
      player.fireCooldown = def.fireInterval / (rateMult * airRate);
      sfx.shoot('laser');
      const maxTargets = 4 + countMod(inst, 'pierce_prism');
      fireRailgunBeam(level, player, run, player.x, player.y, dir, baseDmg, forceCrit || !player.grounded, '#ff70e0', maxTargets);
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const la = Math.atan2(launchDir.y, launchDir.x);
      const arrowCount = 3 + extra;
      for (let i = 0; i < arrowCount; i++) {
        const spread = (i - (arrowCount - 1) / 2) * 0.22;
        const a = la + spread;
        makePlayerProj(level, inst, run, {
          kind: 'arrow',
          x: player.x + Math.cos(a) * 16,
          y: player.y + Math.sin(a) * 16,
          vx: Math.cos(a) * 610,
          vy: Math.sin(a) * 610,
          radius: 7,
          damage: Math.round(baseDmg * 0.58),
          life: 1.45,
          maxLife: 1.45,
          gravityFactor: 0.78,
          homing: 3.4,
          pierce: 3,
          color: '#5cf2ff',
        });
      }
      break;
    }
  }

  // ===== Same-Category Weapon Resonance Active Triggers (剑意共振 & 弹幕交响) =====
  const activeSynergy = getActiveWeaponSynergy(run.weapons);
  if (activeSynergy.kind === 'resonance') {
    if (activeSynergy.category === 'melee' && def.category === 'melee' && inst.weaponId !== 'cyclone_ring') {
      const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
      const wa = Math.atan2(launchDir.y, launchDir.x);
      makePlayerProj(level, inst, run, {
        kind: 'katana_wave',
        x: player.x + Math.cos(wa) * 16,
        y: player.y + Math.sin(wa) * 16,
        vx: Math.cos(wa) * 560,
        vy: Math.sin(wa) * 560,
        radius: 13,
        damage: Math.max(10, Math.round(baseDmg * 0.5)),
        life: 0.62,
        maxLife: 0.62,
        gravityFactor: 0.14,
        homing: 1.6,
        pierce: 3,
        color: '#48f5ff',
        cleaveProjectiles: true,
      });
    } else if (
      activeSynergy.category === 'rapid' &&
      def.category === 'rapid'
    ) {
      const rCnt = (rapidResonanceShotCount.get(player) ?? 0) + 1;
      rapidResonanceShotCount.set(player, rCnt);
      if (rCnt % 4 === 0) {
        const offInst = run.weapons[run.activeWeaponIdx === 0 ? 1 : 0];
        const offDmg = offInst ? Math.max(10, Math.round(getWeaponDamage(offInst) * 0.9)) : Math.round(baseDmg * 0.8);
        const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
        const ba = Math.atan2(launchDir.y, launchDir.x);
        makePlayerProj(level, inst, run, {
          kind: 'bolt',
          x: player.x + Math.cos(ba) * 16,
          y: player.y + Math.sin(ba) * 16,
          vx: Math.cos(ba) * 650,
          vy: Math.sin(ba) * 650,
          radius: 6.5,
          damage: offDmg,
          life: 1.12,
          maxLife: 1.12,
          gravityFactor: 0.52,
          homing: 2.8,
          planetSkims: 2,
          pierce: 1,
          color: '#2ed573',
        });
      }
    }
  }

  // Zephyr empowered shots & guaranteed-crit projectiles
  if (evadeEmpowered) {
    for (let i = projStartIdx; i < level.projectiles.length; i++) {
      const p = level.projectiles[i];
      if (!p.fromPlayer) continue;
      forceCritProjectiles.add(p);
      p.color = '#ffd166';
      p.radius += 1.2;
      p.trail.unshift({ x: player.x, y: player.y });
    }
  } else if (forceCrit) {
    for (let i = projStartIdx; i < level.projectiles.length; i++) {
      const p = level.projectiles[i];
      if (!p.fromPlayer) continue;
      forceCritProjectiles.add(p);
    }
  }

  // Talent: slingshotAce (+1 pierce, cyan tint & bright trail burst on all spawned projectiles!)
  if (slingshotEmpowered) {
    for (let i = projStartIdx; i < level.projectiles.length; i++) {
      const p = level.projectiles[i];
      if (!p.fromPlayer) continue;
      p.pierce += 1;
      p.color = '#5cf2ff';
      p.radius += 1.5;
      p.trail.unshift({ x: player.x, y: player.y });
    }
  }

  // Star Core Mod: jet_recoil (airborne recoil on ANY non-melee weapon!)
  if (!def.melee && !player.grounded && hasMod(inst, 'jet_recoil')) {
    applyAirRecoil(player, dir, 145, level, '#81ecec');
  }
}

/**
 * Cross-category Dual-Weapon Swap Strike (切武拔刀技):
 * Switching between 2 weapons of DIFFERENT categories triggers a free instant signature burst (3.5s CD)!
 */
export function triggerCrossSwapStrike(
  level: LevelState,
  player: PlayerState,
  run: RunState
): boolean {
  if (run.weapons.length < 2) return false;
  if ((player.swapStrikeCooldown ?? 0) > 0) return false;
  const synergy = getActiveWeaponSynergy(run.weapons);
  if (synergy.kind !== 'cross') return false;

  const inst = getActiveWeapon(run);
  const def = getWeaponDef(inst.weaponId);
  const target = level.lockTarget;
  const dir = getAimDir(player, target);
  const baseDmg = Math.max(16, Math.round(getWeaponDamage(inst) * 0.95));

  player.swapStrikeCooldown = 3.5;

  if (def.category === 'melee') {
    performMeleeArc(
      level,
      player,
      run,
      inst,
      player.x,
      player.y,
      Math.atan2(dir.y, dir.x),
      Math.PI * 2,
      112,
      Math.round(baseDmg * 1.15),
      '#48f5ff',
      'katana',
      { forceCrit: true }
    );
    addFloatingText(level, player.x, player.y - 44, '✦ 拔刀环斩!', '#48f5ff', 1.16);
  } else if (def.category === 'blast') {
    triggerRadialBlast(
      level,
      player,
      run,
      player.x,
      player.y,
      118,
      Math.round(baseDmg * 1.25),
      '#ff9f43',
      'nova',
      0.3,
      0,
      true
    );
    addFloatingText(level, player.x, player.y - 44, '✦ 爆裂登场!', '#ff9f43', 1.16);
  } else if (def.category === 'laser') {
    firePrismLaser(level, player, run, player.x, player.y, dir, 2, Math.round(baseDmg * 1.1), true, '#5cf2ff', 3, target);
    addFloatingText(level, player.x, player.y - 44, '✦ 折光瞬狙!', '#5cf2ff', 1.16);
  } else if (def.category === 'rapid') {
    const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
    const la = Math.atan2(launchDir.y, launchDir.x);
    for (let i = 0; i < 5; i++) {
      const a = la + (i - 2) * 0.16;
      makePlayerProj(level, inst, run, {
        kind: 'bolt',
        x: player.x + Math.cos(a) * 14,
        y: player.y + Math.sin(a) * 14,
        vx: Math.cos(a) * 620,
        vy: Math.sin(a) * 620,
        radius: 5.5,
        damage: Math.max(10, Math.round(baseDmg * 0.65)),
        life: 1.05,
        maxLife: 1.05,
        gravityFactor: 0.5,
        homing: 2.5,
        planetSkims: 2,
        pierce: 0,
        color: '#ffd166',
      });
    }
    addFloatingText(level, player.x, player.y - 44, '✦ 弧弹齐射!', '#ffd166', 1.16);
  } else {
    // gravity
    const launchDir = computeGravityLaunchDir(level, player.x, player.y, target, dir, 'skim', player.facing);
    const la = Math.atan2(launchDir.y, launchDir.x);
    for (const side of [-1, 1]) {
      const a = la + side * 0.35;
      makePlayerProj(level, inst, run, {
        kind: 'staff_orb',
        x: player.x + Math.cos(a) * 16,
        y: player.y + Math.sin(a) * 16,
        vx: Math.cos(a) * 480,
        vy: Math.sin(a) * 480,
        radius: 8,
        damage: Math.round(baseDmg * 0.9),
        life: 1.05,
        maxLife: 1.05,
        gravityFactor: 0.25,
        homing: 3.2,
        pierce: 1,
        color: '#c77dff',
      });
    }
    addFloatingText(level, player.x, player.y - 44, '✦ 星轨共鸣!', '#c77dff', 1.16);
  }
  return true;
}

/**
 * Called by Stareye's floating wingmen to mirror the player's active weapon attacks!
 */
export function fireWingmanMirroredShot(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  originX: number,
  originY: number
): void {
  const target = level.lockTarget;
  if (!target) return;

  const inst = getActiveWeapon(run);
  const def = getWeaponDef(inst.weaponId);
  const rawDir = normalize(target.x - originX, target.y - originY);
  const dir = computeGravityLaunchDir(level, originX, originY, target, rawDir, 'skim', player.facing);
  const baseAngle = Math.atan2(dir.y, dir.x);
  const dmg = Math.max(6, Math.round(getWeaponDamage(inst) * 0.55));

  if (inst.weaponId === 'arc_zapper' || inst.weaponId === 'magnet_chain') {
    fireChainLightning(level, player, run, originX, originY, target, 2, dmg, 0.1, false, '#00f5d4');
    return;
  }
  if (
    inst.weaponId === 'prism_cannon' ||
    inst.weaponId === 'orbital_railgun' ||
    inst.weaponId === 'plasma_beam' ||
    inst.weaponId === 'thunder_kaleidoscope'
  ) {
    firePrismLaser(level, player, run, originX, originY, dir, 1, dmg, false, def.color, 2, target);
    return;
  }

  const kind: Projectile['kind'] =
    inst.weaponId === 'star_ring_blade'
      ? 'glaive'
      : def.melee
        ? 'katana_wave'
        : inst.weaponId === 'orbit_glaive'
          ? 'glaive'
          : inst.weaponId === 'orbit_rivet'
            ? 'rivet'
            : inst.weaponId === 'pulse_rocket' || inst.weaponId === 'corona_inferno'
              ? 'rocket'
              : inst.weaponId === 'gravity_starbow' || inst.weaponId === 'starbane_railbow'
                ? 'arrow'
                : inst.weaponId === 'stardust_staff' || inst.weaponId === 'astral_orrery'
                  ? 'staff_orb'
                  : 'bolt';

  makePlayerProj(level, inst, run, {
    kind,
    x: originX,
    y: originY,
    vx: Math.cos(baseAngle) * 560,
    vy: Math.sin(baseAngle) * 560,
    radius: kind === 'katana_wave' || inst.weaponId === 'star_ring_blade' ? 11 : 5,
    damage: dmg,
    life: 1.05,
    maxLife: 1.05,
    gravityFactor: def.category === 'gravity' ? 0.52 : 0.48,
    homing: 2.5,
    planetSkims: 2,
    pierce: def.melee ? 2 : 0,
    color: '#00f5d4',
    cleaveProjectiles: def.melee || inst.weaponId === 'star_ring_blade',
    blastRadius: kind === 'rocket' ? 54 : undefined,
  });
}
