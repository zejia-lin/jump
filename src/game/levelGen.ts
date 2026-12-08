import { getBiomeId, getSectorDifficulty, SEASONING_LIST } from './data/biomes';
import { rollWeaponInstance } from './data/weapons';
import {
  angleDiff,
  createRng,
  planetOuterRadius,
  pointOnPlanetAtAngle,
} from './math';
import type {
  BoostRing,
  BossId,
  DroppedWeapon,
  Enemy,
  EnemyKind,
  EnemyTier,
  ExplosiveBarrel,
  LevelState,
  MapNodeKind,
  Monster,
  MonsterCore,
  Pickup,
  Planet,
  PlanetKind,
  RunState,
  SeasoningKind,
  SpikeHazard,
  WeaponInstance,
  WormholePortal,
} from './types';

interface BossConfig {
  id: BossId;
  name: string;
  hp: number;
  coreCount: number;
  coreHp: number;
}

const BOSS_CONFIGS: BossConfig[] = [
  { id: 'glutton_prime', name: '贪食原初巨兽', hp: 520, coreCount: 3, coreHp: 140 },
  { id: 'frost_whale', name: '冰冠巨鲸', hp: 820, coreCount: 4, coreHp: 210 },
  { id: 'forge_tyrant', name: '锻炉暴君', hp: 1220, coreCount: 4, coreHp: 290 },
  { id: 'void_god', name: '噬星古神', hp: 1700, coreCount: 5, coreHp: 380 },
];

interface SafeZones {
  angles: number[];
}

export function generateLevel(
  sectorIndex: number,
  nodeKind: MapNodeKind,
  seed: number,
  run: RunState
): LevelState {
  const clampedSector = Math.max(0, Math.min(3, sectorIndex));
  const biomeId = getBiomeId(clampedSector);
  const diff = getSectorDifficulty(clampedSector);
  const rng = createRng(seed);
  let nextId = 1;

  const planets: Planet[] = [];
  const spikes: SpikeHazard[] = [];
  const portals: WormholePortal[] = [];
  const boostRings: BoostRing[] = [];
  const barrels: ExplosiveBarrel[] = [];
  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  const droppedWeapons: DroppedWeapon[] = [];
  const safeZones = new Map<number, SafeZones>();

  const hpCutMult = run.nextStageEnemyHpCut ? 0.75 : 1;

  const markSafe = (planetId: number, angle: number): void => {
    let z = safeZones.get(planetId);
    if (!z) {
      z = { angles: [] };
      safeZones.set(planetId, z);
    }
    z.angles.push(angle);
  };

  const isAngleSafeFrom = (planetId: number, angle: number, minGap = 0.65): boolean => {
    const z = safeZones.get(planetId);
    if (!z) return true;
    for (const a of z.angles) {
      if (Math.abs(angleDiff(angle, a)) < minGap) return false;
    }
    return true;
  };

  const pickSeasoning = (): SeasoningKind =>
    SEASONING_LIST[Math.floor(rng() * SEASONING_LIST.length)];

  const rollStageWeapon = (bonusRarity = 0): WeaponInstance => {
    const ownedIds = run.weapons.map((w) => w.weaponId);
    const totalRarityBoost = run.nextStageBonusRarity + bonusRarity;
    return rollWeaponInstance(run.nextWeaponUid++, clampedSector, totalRarityBoost, ownedIds, rng);
  };

  const spawnDroppedWeapon = (p: Planet, ang: number, bonusRarity = 0): void => {
    const pt = pointOnPlanetAtAngle(p, ang, 24);
    droppedWeapons.push({
      id: nextId++,
      weapon: rollStageWeapon(bonusRarity),
      planetId: p.id,
      angle: ang,
      altitude: 24,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
      bobPhase: rng() * Math.PI * 2,
    });
  };

  // Returns the maximum radius swept around a planet's center (accounting for any moons orbiting it)
  const sweptRadiusForPlanet = (p: Planet): number => {
    let maxR = planetOuterRadius(p) + Math.hypot(p.moveAmpX, p.moveAmpY);
    for (const other of planets) {
      if (other.orbitParentId === p.id) {
        maxR = Math.max(maxR, other.orbitRadius + planetOuterRadius(other));
      }
    }
    return maxR;
  };

  const overlapsExisting = (
    x: number,
    y: number,
    outerR: number,
    minClearance = 66
  ): boolean => {
    for (const p of planets) {
      if (p.orbitParentId !== null) continue; // accounted for via parent's sweptRadiusForPlanet
      const d = Math.hypot(x - p.baseX, y - p.baseY);
      const minD = outerR + sweptRadiusForPlanet(p) + minClearance;
      if (d < minD) return true;
    }
    return false;
  };

  const canPlaceOrbitingMoon = (
    host: Planet,
    orbitRadius: number,
    moonRadius: number,
    minClearance = 24
  ): boolean => {
    if (orbitRadius < planetOuterRadius(host) + moonRadius + 24) return false;
    const moonSweptR = orbitRadius + moonRadius;
    for (const q of planets) {
      if (q.id === host.id || q.orbitParentId === host.id) continue;
      if (q.orbitParentId !== null) {
        const qp = planets.find((p) => p.id === q.orbitParentId);
        if (!qp) continue;
        const d = Math.hypot(host.baseX - qp.baseX, host.baseY - qp.baseY);
        if (d < moonSweptR + q.orbitRadius + planetOuterRadius(q) + minClearance) return false;
      } else {
        const d = Math.hypot(host.baseX - q.baseX, host.baseY - q.baseY);
        const qOuter = planetOuterRadius(q) + Math.hypot(q.moveAmpX, q.moveAmpY);
        if (d < moonSweptR + qOuter + minClearance) return false;
      }
    }
    return true;
  };

  const makePlanet = (
    x: number,
    y: number,
    kind: PlanetKind,
    forceCircle = false,
    sizeScale = 1
  ): Planet => {
    const canBeBox =
      !forceCircle &&
      kind !== 'monster' &&
      kind !== 'start' &&
      kind !== 'orbiting' &&
      kind !== 'singularity' &&
      kind !== 'rotating' &&
      kind !== 'conveyor';
    const useBox = canBeBox && rng() < (clampedSector === 0 ? 0.36 : 0.28);
    const radius = Math.round((47 + rng() * 20) * sizeScale);
    const halfW = Math.round((44 + rng() * 22) * sizeScale);
    const halfH = Math.round((34 + rng() * 16) * sizeScale);
    const cornerR = Math.min(20, Math.floor(Math.min(halfW, halfH) * 0.45));

    const rot = useBox ? (rng() - 0.5) * 0.7 : 0;
    let spinSpeed = 0;
    if (kind === 'rotating') {
      spinSpeed = (rng() < 0.5 ? 1 : -1) * (0.68 + rng() * 0.44);
    } else if (kind === 'normal' && useBox && rng() < 0.22) {
      spinSpeed = (rng() < 0.5 ? 1 : -1) * (0.28 + rng() * 0.2);
    }

    const isSingularity = kind === 'singularity';

    return {
      id: nextId++,
      x,
      y,
      baseX: x,
      baseY: y,
      prevX: x,
      prevY: y,
      shape: useBox ? 'rounded_box' : 'circle',
      radius,
      halfW,
      halfH,
      cornerR,
      rotation: rot,
      prevRotation: rot,
      spinSpeed,
      gravityRadius: isSingularity ? 395 : 310,
      gravityStrength: 1260,
      kind,

      orbitParentId: null,
      orbitRadius: 0,
      orbitSpeed: 0,
      orbitAngle: 0,
      moveAmpX: 0,
      moveAmpY: 0,
      moveFreq: 0,
      movePhase: rng() * Math.PI * 2,

      crumbleState: 'solid',
      crumbleTimer: 0,
      crumbleDuration: 1.45 + run.mods.crumbleDelayBonus,
      respawnDuration: 3.4,
      respawnFlash: 0,

      moltenState: 'cool',
      moltenTimer: kind === 'molten' ? rng() * 2.4 : 0,

      phaseState: 'solid',
      phaseTimer: kind === 'phase' ? rng() * 2.2 : 0,

      frozenOverlayTimer: 0,
      ...(kind === 'conveyor' ? { conveyorDir: (rng() < 0.5 ? 1 : -1) as 1 | -1 } : {}),
      seed: Math.floor(rng() * 10000),
    };
  };

  const isPointClearOfOtherPlanets = (
    x: number,
    y: number,
    radius: number,
    ignorePlanetId: number | null,
    margin = 6
  ): boolean => {
    for (const q of planets) {
      if (ignorePlanetId !== null && q.id === ignorePlanetId) continue;
      if (q.orbitParentId !== null) {
        const qp = planets.find((p) => p.id === q.orbitParentId);
        if (!qp) continue;
        const dParent = Math.hypot(x - qp.baseX, y - qp.baseY);
        if (Math.abs(dParent - q.orbitRadius) < planetOuterRadius(q) + radius + margin) {
          return false;
        }
      } else {
        const d = Math.hypot(x - q.baseX, y - q.baseY);
        const qOuter = planetOuterRadius(q) + Math.hypot(q.moveAmpX, q.moveAmpY);
        if (d < qOuter + radius + margin) return false;
      }
    }
    return true;
  };

  const pickPortalAngle = (p: Planet, forbiddenAngles: number[] = []): number => {
    const portalRadius = 22;
    const portalAlt = 28;
    const existingOnPlanet = portals.filter((pt) => pt.planetId === p.id).map((pt) => pt.angle);
    const allForbidden = [...forbiddenAngles, ...existingOnPlanet];

    const isClear = (ang: number, requireSafe: boolean): boolean => {
      if (requireSafe && !isAngleSafeFrom(p.id, ang, 0.55)) return false;
      for (const fa of allForbidden) {
        if (Math.abs(angleDiff(ang, fa)) < 0.75) return false;
      }
      const pt = pointOnPlanetAtAngle(p, ang, portalAlt);
      return isPointClearOfOtherPlanets(pt.x, pt.y, portalRadius, p.id, 6);
    };

    for (let tries = 0; tries < 24; tries++) {
      const ang = rng() * Math.PI * 2 - Math.PI;
      if (isClear(ang, true)) return ang;
    }
    for (let tries = 0; tries < 24; tries++) {
      const ang = rng() * Math.PI * 2 - Math.PI;
      if (isClear(ang, false)) return ang;
    }
    // Fallback: deterministic sweep for any open angle
    for (let step = 0; step < 24; step++) {
      const ang = (step / 24) * Math.PI * 2 - Math.PI;
      if (isClear(ang, false)) return ang;
    }
    return -Math.PI / 2;
  };

  const addPortalPair = (
    pA: Planet,
    pB: Planet,
    pairId: number,
    color: string,
    forbiddenA: number[] = [],
    forbiddenB: number[] = []
  ): boolean => {
    if (pA.id === pB.id) return false;
    const angA = pickPortalAngle(pA, forbiddenA);
    const angB = pickPortalAngle(pB, forbiddenB);
    const ptA = pointOnPlanetAtAngle(pA, angA, 28);
    const ptB = pointOnPlanetAtAngle(pB, angB, 28);
    portals.push(
      {
        id: nextId++,
        pairId,
        x: ptA.x,
        y: ptA.y,
        radius: 22,
        color,
        planetId: pA.id,
        angle: angA,
        altitude: 28,
      },
      {
        id: nextId++,
        pairId,
        x: ptB.x,
        y: ptB.y,
        radius: 22,
        color,
        planetId: pB.id,
        angle: angB,
        altitude: 28,
      }
    );
    markSafe(pA.id, angA);
    markSafe(pB.id, angB);
    return true;
  };

  const isBoostRingClear = (x: number, y: number, ringRadius: number): boolean => {
    if (!isPointClearOfOtherPlanets(x, y, ringRadius, null, 4)) return false;
    for (const r of boostRings) {
      if (Math.hypot(x - r.x, y - r.y) < r.radius + ringRadius + 24) return false;
    }
    for (const pt of portals) {
      if (Math.hypot(x - pt.x, y - pt.y) < pt.radius + ringRadius + 10) return false;
    }
    return true;
  };

  const tryAddBoostRingBetween = (fromP: Planet, toP: Planet): boolean => {
    const dx = toP.baseX - fromP.baseX;
    const dy = toP.baseY - fromP.baseY;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return false;
    const ux = dx / dist;
    const uy = dy / dist;
    const rFrom = sweptRadiusForPlanet(fromP);
    const rTo = sweptRadiusForPlanet(toP);
    const gap = dist - rFrom - rTo;
    const midDist = rFrom + gap * 0.5;
    const baseRx = fromP.baseX + ux * midDist;
    const baseRy = fromP.baseY + uy * midDist;
    const px = -uy;
    const py = ux;
    const ringRadius = 24;

    const offsets = [0, 18, -18, 34, -34];
    for (const off of offsets) {
      const cx = baseRx + px * off;
      const cy = baseRy + py * off;
      if (isBoostRingClear(cx, cy, ringRadius)) {
        boostRings.push({
          id: nextId++,
          x: cx,
          y: cy,
          angle: Math.atan2(toP.baseY - cy, toP.baseX - cx),
          radius: ringRadius,
          boostSpeed: 560,
          color: '#ffd166',
          cooldown: 0,
        });
        return true;
      }
    }
    return false;
  };

  const tryAddBarrelOnPlanet = (p: Planet, forbiddenAngles: number[] = []): boolean => {
    const barrelRadius = 13;
    const barrelHp = Math.max(1, Math.round(20 * diff.enemyHpMult));
    const surfaceEnemyAngles = enemies
      .filter((e) => e.planetId === p.id)
      .map((e) => e.angle);
    const blockedAngles = [
      ...forbiddenAngles,
      ...portals.filter((pt) => pt.planetId === p.id).map((pt) => pt.angle),
      ...spikes.filter((s) => s.planetId === p.id).map((s) => s.angle),
      ...barrels.filter((b) => b.planetId === p.id).map((b) => b.angle),
    ];

    const isGoodAngle = (ang: number): boolean => {
      for (const ba of blockedAngles) {
        if (Math.abs(angleDiff(ang, ba)) < 0.58) return false;
      }
      for (const ea of surfaceEnemyAngles) {
        if (Math.abs(angleDiff(ang, ea)) < 0.36) return false;
      }
      const pt = pointOnPlanetAtAngle(p, ang, barrelRadius - 1);
      return isPointClearOfOtherPlanets(pt.x, pt.y, barrelRadius, p.id, 6);
    };

    let chosenAng: number | null = null;
    for (let tries = 0; tries < 24; tries++) {
      let cand: number;
      if (tries < 12 && surfaceEnemyAngles.length > 0) {
        const ref = surfaceEnemyAngles[tries % surfaceEnemyAngles.length];
        const side = rng() < 0.5 ? 1 : -1;
        cand = ref + side * (0.45 + rng() * 0.65);
      } else {
        cand = rng() * Math.PI * 2 - Math.PI;
      }
      if (isGoodAngle(cand)) {
        chosenAng = cand;
        break;
      }
    }

    if (chosenAng === null) {
      for (let step = 0; step < 24; step++) {
        const cand = (step / 24) * Math.PI * 2 - Math.PI;
        if (isGoodAngle(cand)) {
          chosenAng = cand;
          break;
        }
      }
    }

    if (chosenAng === null) return false;
    const pt = pointOnPlanetAtAngle(p, chosenAng, barrelRadius - 1);
    barrels.push({
      id: nextId++,
      planetId: p.id,
      angle: chosenAng,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
      radius: barrelRadius,
      hp: barrelHp,
      maxHp: barrelHp,
      hitFlash: 0,
      dead: false,
    });
    return true;
  };

  const makeOrbitingMoon = (
    parent: Planet,
    orbitRadius: number,
    moonRadius: number,
    orbitSpeed: number,
    startAngle: number,
    kind: PlanetKind = 'orbiting'
  ): Planet => {
    const mx = parent.x + Math.cos(startAngle) * orbitRadius;
    const my = parent.y + Math.sin(startAngle) * orbitRadius;
    const moon = makePlanet(mx, my, kind, true, 1);
    moon.radius = moonRadius;
    moon.baseX = parent.baseX;
    moon.baseY = parent.baseY;
    moon.x = mx;
    moon.y = my;
    moon.prevX = mx;
    moon.prevY = my;
    moon.orbitParentId = parent.id;
    moon.orbitRadius = orbitRadius;
    moon.orbitSpeed = orbitSpeed;
    moon.orbitAngle = startAngle;
    moon.gravityRadius = 240;
    moon.gravityStrength = 1180;
    return moon;
  };

  const scaleHp = (base: number, isCrystal = false): number =>
    Math.max(1, Math.round(base * (isCrystal ? 1 : hpCutMult)));

  const isHoverEnemyKind = (kind: EnemyKind): boolean =>
    kind === 'sniper_bee' ||
    kind === 'gravity_jelly' ||
    kind === 'repair_bee' ||
    kind === 'elite_missile_carrier';

  const isEliteEnemyKind = (kind: EnemyKind): boolean =>
    kind === 'elite_slime' ||
    kind === 'elite_frost_tower' ||
    kind === 'elite_shield_captain' ||
    kind === 'elite_roller_mech' ||
    kind === 'elite_missile_carrier' ||
    kind === 'elite_twin_oracle';

  const scaleFireInterval = (base: number): number =>
    Math.max(1.55, base / diff.enemyFireRateMult);

  const createEnemy = (
    p: Planet,
    kind: EnemyKind,
    ang: number,
    eliteNodeMult = 1,
    pairId = 0
  ): Enemy => {
    const tier: EnemyTier = isEliteEnemyKind(kind) ? 'elite' : 'normal';
    const isHover = isHoverEnemyKind(kind);

    let radius = 14;
    let altitude = 14;
    let speed = 0;
    let dir = 0;
    let baseHp = 58 * diff.enemyHpMult * eliteNodeMult;
    let shieldHp = 0;
    let fireTimer = 1.4 + rng() * 1.4;
    let fireInterval = scaleFireInterval(3.0);
    let rewardDiamonds = 1;

    switch (kind) {
      case 'crystal': {
        radius = 16;
        altitude = 15;
        baseHp = 68 * diff.enemyHpMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 2;
        break;
      }
      case 'crawler':
        radius = 13;
        altitude = 13;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.85 + rng() * 0.3 + clampedSector * 0.1;
        baseHp = 58 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 1;
        break;
      case 'spitter':
        radius = 14;
        altitude = 14;
        baseHp = 64 * diff.enemyHpMult * eliteNodeMult;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 1;
        break;
      case 'laser_tower':
        radius = 15;
        altitude = 15;
        baseHp = 78 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.7 + rng() * 1.4;
        fireInterval = scaleFireInterval(3.9);
        rewardDiamonds = 1;
        break;
      case 'sniper_bee':
        radius = 13;
        altitude = 76;
        baseHp = 52 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.6 + rng() * 1.2;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 1;
        break;
      case 'ice_beetle':
        radius = 15;
        altitude = 15;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.65 + clampedSector * 0.08;
        baseHp = 82 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 1;
        break;
      case 'frost_cannon':
        radius = 15;
        altitude = 15;
        baseHp = 72 * diff.enemyHpMult * eliteNodeMult;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 1;
        break;
      case 'bomber':
        radius = 15;
        altitude = 15;
        baseHp = 74 * diff.enemyHpMult * eliteNodeMult;
        fireInterval = scaleFireInterval(3.3);
        rewardDiamonds = 1;
        break;
      case 'gravity_jelly':
        radius = 16;
        altitude = 82;
        baseHp = 70 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.8 + rng() * 1.2;
        fireInterval = scaleFireInterval(3.4);
        rewardDiamonds = 1;
        break;
      case 'spark_bug':
        radius = 13;
        altitude = 13;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 1.05 + clampedSector * 0.1;
        baseHp = 48 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 1;
        break;
      case 'turret':
        radius = 15;
        altitude = 15;
        baseHp = 76 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.5 + rng() * 1.3;
        fireInterval = scaleFireInterval(3.5);
        rewardDiamonds = 1;
        break;
      case 'repair_bee':
        radius = 13;
        altitude = 78;
        baseHp = 56 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.5 + rng() * 1.0;
        fireInterval = scaleFireInterval(2.6);
        rewardDiamonds = 1;
        break;
      case 'phase_worm':
        radius = 15;
        altitude = 15;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.78;
        baseHp = 80 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.8 + rng() * 1.2;
        fireInterval = scaleFireInterval(3.0);
        rewardDiamonds = 1;
        break;
      case 'shadow_blink':
        radius = 14;
        altitude = 14;
        baseHp = 72 * diff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.6 + rng() * 1.2;
        fireInterval = scaleFireInterval(2.7);
        rewardDiamonds = 1;
        break;
      // ===== 6 ELITE ARCHETYPES (1.4x radius, high HP & lean diamond rewards) =====
      case 'elite_slime':
        radius = 21;
        altitude = 21;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.92;
        baseHp = 205 * diff.enemyHpMult;
        fireTimer = 1.6;
        fireInterval = scaleFireInterval(2.7);
        rewardDiamonds = 3;
        break;
      case 'elite_frost_tower':
        radius = 22;
        altitude = 22;
        baseHp = 225 * diff.enemyHpMult;
        fireTimer = 1.9;
        fireInterval = scaleFireInterval(4.2);
        rewardDiamonds = 3;
        break;
      case 'elite_shield_captain':
        radius = 22;
        altitude = 22;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.76;
        baseHp = 235 * diff.enemyHpMult;
        shieldHp = Math.round(55 * diff.enemyHpMult);
        fireTimer = 1.8;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 4;
        break;
      case 'elite_roller_mech':
        radius = 22;
        altitude = 22;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 1.1;
        baseHp = 245 * diff.enemyHpMult;
        fireTimer = 2.0;
        fireInterval = scaleFireInterval(3.4);
        rewardDiamonds = 4;
        break;
      case 'elite_missile_carrier':
        radius = 23;
        altitude = 88;
        baseHp = 240 * diff.enemyHpMult;
        shieldHp = Math.round(55 * diff.enemyHpMult);
        fireTimer = 1.8;
        fireInterval = scaleFireInterval(3.2);
        rewardDiamonds = 4;
        break;
      case 'elite_twin_oracle':
        radius = 20;
        altitude = 20;
        dir = 1;
        speed = 0.78;
        baseHp = 200 * diff.enemyHpMult;
        fireTimer = 2.0;
        fireInterval = scaleFireInterval(3.2);
        rewardDiamonds = 3;
        break;
    }

    if (fireInterval < 90) {
      fireTimer = Math.min(fireTimer, fireInterval);
    }

    const pt = pointOnPlanetAtAngle(p, ang, altitude);
    const hp = scaleHp(baseHp, kind === 'crystal');

    return {
      id: nextId++,
      kind,
      tier,
      planetId: isHover ? -1 : p.id,
      angle: ang,
      dir,
      speed,
      x: pt.x,
      y: pt.y,
      homeX: pt.x,
      homeY: pt.y,
      vx: 0,
      vy: 0,
      nx: pt.nx,
      ny: pt.ny,
      radius,
      hp,
      maxHp: hp,
      shieldHp,
      fireTimer,
      fireInterval,
      chargeProgress: 0,
      aimAngle: 0,
      aiState: 'idle',
      aiTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      vulnTimer: 0,
      slowTimer: 0,
      pairId,
      hitFlash: 0,
      stunTimer: 0,
      contactCooldown: 0,
      dead: false,
      rewardDiamonds,
    };
  };

  let monster: Monster;

  if (nodeKind === 'boss') {
    // ===== 4 GRAND BESPOKE BOSS ARENAS (with 2 wide-orbit ferry/shield moons on ALL 4!) =====
    const cfg = BOSS_CONFIGS[clampedSector];
    const bossPlanet = makePlanet(0, 0, 'monster', true, 1);
    bossPlanet.radius = 96;
    bossPlanet.gravityRadius = 350;
    planets.push(bossPlanet);

    const ringPlanets: Planet[] = [];
    const outerDist = 345;

    if (clampedSector === 0) {
      // Sector 1: Glutton Prime — Center Boss + 5 outer ring planets (start + 4 normal/bounce) + 2 wide-orbit bounce moons
      const spec: Array<{ kind: PlanetKind; r: number }> = [
        { kind: 'start', r: 54 },
        { kind: 'normal', r: 55 },
        { kind: 'bounce', r: 52 },
        { kind: 'normal', r: 55 },
        { kind: 'bounce', r: 52 },
      ];
      for (let i = 0; i < spec.length; i++) {
        const a = (i / spec.length) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, spec[i].kind, true, 1);
        p.radius = spec[i].r;
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
      // 2 grand wide-orbit bounce moons (inner gap 80px, outer gap 54..57px — zero overlap, 100% jumpable!)
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.48, 0, 'bounce'));
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.48, Math.PI, 'bounce'));
    } else if (clampedSector === 1) {
      // Sector 2: Frost Whale — Center Boss + 6 outer ring planets (start + 3 ice + 2 crumble) + 2 wide-orbit ice-shield moons
      const spec: Array<{ kind: PlanetKind; r: number }> = [
        { kind: 'start', r: 54 },
        { kind: 'ice', r: 54 },
        { kind: 'crumble', r: 52 },
        { kind: 'ice', r: 54 },
        { kind: 'crumble', r: 52 },
        { kind: 'ice', r: 54 },
      ];
      for (let i = 0; i < spec.length; i++) {
        const a = (i / spec.length) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, spec[i].kind, true, 1);
        p.radius = spec[i].r;
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
      // 2 grand wide-orbit ice-shield moons (inner gap 80px, outer gap 55..57px — zero overlap!)
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.5, 0, 'orbiting'));
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.5, Math.PI, 'orbiting'));
    } else if (clampedSector === 2) {
      // Sector 3: Forge Tyrant — Center Boss + 6 outer ring planets (start + 3 rotating gear + 2 molten) + 2 wide-orbit shield moons
      const spec: Array<{ kind: PlanetKind; spin: number; r: number; moltenOffset?: number }> = [
        { kind: 'start', spin: 0, r: 54 },
        { kind: 'rotating', spin: 0.82, r: 54 },
        { kind: 'molten', spin: 0, r: 52, moltenOffset: 0 },
        { kind: 'rotating', spin: -0.82, r: 54 },
        { kind: 'molten', spin: 0, r: 52, moltenOffset: 2.5 },
        { kind: 'rotating', spin: 0.82, r: 54 },
      ];
      for (let i = 0; i < spec.length; i++) {
        const a = (i / spec.length) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, spec[i].kind, true, 1);
        p.radius = spec[i].r;
        p.spinSpeed = spec[i].spin;
        if (spec[i].moltenOffset !== undefined) p.moltenTimer = spec[i].moltenOffset;
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
      // 2 grand wide-orbit shield moons (inner gap 80px, outer gap 55..57px — dynamic laser/missile cover!)
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.54, 0, 'orbiting'));
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.54, Math.PI, 'orbiting'));
    } else {
      // Sector 4: Void God — Center Boss + 6 outer ring planets (start + 3 staggered phase + 2 singularity) + 2 wide-orbit moons
      const spec: Array<{ kind: PlanetKind; r: number; phaseOffset?: number }> = [
        { kind: 'start', r: 54 },
        { kind: 'phase', r: 52, phaseOffset: 0 },
        { kind: 'singularity', r: 55 },
        { kind: 'phase', r: 52, phaseOffset: 2.0 },
        { kind: 'singularity', r: 55 },
        { kind: 'phase', r: 52, phaseOffset: 4.0 },
      ];
      for (let i = 0; i < spec.length; i++) {
        const a = (i / spec.length) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, spec[i].kind, true, 1);
        p.radius = spec[i].r;
        if (spec[i].phaseOffset !== undefined) p.phaseTimer = spec[i].phaseOffset;
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
      // 2 grand wide-orbit moons (inner gap 80px, outer gap 54..57px — zero overlap!)
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.56, 0, 'orbiting'));
      planets.push(makeOrbitingMoon(bossPlanet, 206, 30, 0.56, Math.PI, 'orbiting'));
    }

    // 1 pair of opposite flanking wormhole portals across the Boss arena
    const oppIdx = Math.floor(ringPlanets.length / 2) + 1;
    if (ringPlanets[1] && ringPlanets[oppIdx]) {
      addPortalPair(ringPlanets[1], ringPlanets[oppIdx], 1, '#00f5d4');
    }

    // 2 tangential Star Boost Rings around the outer ring to slingshot between outer planets
    const bossRingPairs: Array<[number, number]> = [
      [0, 1],
      [Math.floor(ringPlanets.length / 2), (Math.floor(ringPlanets.length / 2) + 1) % ringPlanets.length],
    ];
    for (const [idxA, idxB] of bossRingPairs) {
      const pA = ringPlanets[idxA];
      const pB = ringPlanets[idxB];
      if (!pA || !pB) continue;
      const a0 = Math.atan2(pA.baseY, pA.baseX);
      const a1 = Math.atan2(pB.baseY, pB.baseX);
      const midA = a0 + angleDiff(a1, a0) * 0.5;
      const rx = Math.cos(midA) * outerDist;
      const ry = Math.sin(midA) * outerDist;
      const aimAngle = Math.atan2(pB.baseY - ry, pB.baseX - rx);
      boostRings.push({
        id: nextId++,
        x: rx,
        y: ry,
        angle: aimAngle,
        radius: 24,
        boostSpeed: 560,
        color: '#ffd166',
        cooldown: 0,
      });
    }

    // Spawn 2-3 biome support enemies across outer ring planets (never on ringPlanets[0] start planet!)
    const supportCandidates = ringPlanets.slice(1);
    for (let k = supportCandidates.length - 1; k > 0; k--) {
      const swapIdx = Math.floor(rng() * (k + 1));
      const tmp = supportCandidates[k];
      supportCandidates[k] = supportCandidates[swapIdx];
      supportCandidates[swapIdx] = tmp;
    }
    const supportCount = Math.min(
      supportCandidates.length,
      clampedSector >= 2 ? 3 : rng() < 0.5 ? 3 : 2
    );
    for (let s = 0; s < supportCount; s++) {
      const rp = supportCandidates[s];
      let sKind = pickBiomeNormalEnemy(clampedSector, true, rng);
      if (rp.kind === 'crumble' || rp.kind === 'phase') {
        sKind = clampedSector === 3 ? 'phase_worm' : 'crawler';
      }
      const outwardAng = Math.atan2(rp.baseY, rp.baseX) + (rng() - 0.5) * 0.9;
      enemies.push(createEnemy(rp, sKind, outwardAng, 1));
    }

    // Place 2 Explosive Plasma Barrels on outer ring planets (never on ringPlanets[0] start planet!)
    const bossBarrelHosts = ringPlanets.slice(1).sort((a, b) => {
      const aPortal = portals.some((pt) => pt.planetId === a.id) ? 1 : 0;
      const bPortal = portals.some((pt) => pt.planetId === b.id) ? 1 : 0;
      return aPortal - bPortal;
    });
    let bossBarrelsPlaced = 0;
    for (const bp of bossBarrelHosts) {
      if (bossBarrelsPlaced >= 2) break;
      const bossFacingAng = Math.atan2(-bp.baseY, -bp.baseX);
      if (tryAddBarrelOnPlanet(bp, [bossFacingAng])) {
        bossBarrelsPlaced++;
      }
    }

    // Add 1 seasoning and 2 MP orbs (value 8) across outer ring planets (0 ambient diamonds on Boss!)
    for (let i = 1; i < ringPlanets.length; i++) {
      const p = ringPlanets[i];
      if (i === 1) {
        const ptS = pointOnPlanetAtAngle(p, 0.7, 24);
        pickups.push({
          id: nextId++,
          kind: 'seasoning',
          seasoningKind: pickSeasoning(),
          x: ptS.x,
          y: ptS.y,
          planetId: p.id,
          angle: 0.7,
          altitude: 24,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 1,
        });
      }

      if (i === 1 || i === 3) {
        const ptB = pointOnPlanetAtAngle(p, -2.1, 24);
        pickups.push({
          id: nextId++,
          kind: 'mp_orb',
          x: ptB.x,
          y: ptB.y,
          planetId: p.id,
          angle: -2.1,
          altitude: 24,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 8,
        });
      }
    }

    // Boss Parasitic Cores
    const cores: MonsterCore[] = [];
    for (let c = 0; c < cfg.coreCount; c++) {
      const ca = (c / cfg.coreCount) * Math.PI * 2;
      const dist = bossPlanet.radius + 48;
      const cHp = scaleHp(cfg.coreHp);
      cores.push({
        id: nextId++,
        orbitAngle: ca,
        orbitDist: dist,
        x: Math.cos(ca) * dist,
        y: Math.sin(ca) * dist,
        radius: 17,
        hp: cHp,
        maxHp: cHp,
        hitFlash: 0,
        dead: false,
      });
    }

    const bossMaxHp = scaleHp(cfg.hp);
    const bossPt = pointOnPlanetAtAngle(bossPlanet, -Math.PI / 2, 22);
    monster = {
      planetId: bossPlanet.id,
      angle: -Math.PI / 2,
      x: bossPt.x,
      y: bossPt.y,
      nx: bossPt.nx,
      ny: bossPt.ny,
      radius: 42,
      mouthOpen: 0,
      chompAnim: 0,
      isBoss: true,
      bossId: cfg.id,
      bossName: cfg.name,
      bossHp: bossMaxHp,
      bossMaxHp,
      bossPhase: 1,
      cores,
      bossFireTimer: 2.1,
      bossPhaseAngle: 0,
      bossPatternIndex: 0,
      bossTelegraph: 0,
      bossTideSign: 1,
      vulnerable: false,
      fed: false,
      feedReaction: 'none',
    };
  } else {
    // ===== LARGE BIOME-AUTHENTIC STAR-CLUSTER WITH WIDE-ORBIT HUBS =====
    const mainCount =
      nodeKind === 'treasure'
        ? 6
        : nodeKind === 'elite'
          ? 10 + Math.min(2, clampedSector)
          : 9 + Math.min(2, clampedSector);

    const startPlanet = makePlanet(0, 0, 'start', true, 1);
    startPlanet.radius = 56;
    planets.push(startPlanet);
    markSafe(startPlanet.id, -Math.PI / 2);

    const mainChain: Planet[] = [startPlanet];
    const wideHubIndices = new Set<number>(
      nodeKind === 'treasure' ? [3] : mainCount >= 12 ? [3, 8] : [3, 7]
    );
    const orbitingMoons: Planet[] = [];

    const baseHeading = -0.15 + (rng() - 0.5) * 0.45;
    let heading = baseHeading;

    const pickBiomeMainKind = (idx: number): PlanetKind => {
      if (idx === mainCount - 1) return 'monster';
      if (nodeKind === 'treasure') {
        if (idx === 1) return 'bounce';
        if (idx === 2) return 'conveyor';
        if (idx === 4) return 'rotating';
        return 'normal';
      }
      if (wideHubIndices.has(idx)) {
        // Wide-Orbit Hubs stay solid & non-crumbling so orbital ferrying feels crisp
        if (clampedSector === 1) return 'ice';
        if (clampedSector === 2) return 'rotating';
        if (clampedSector === 3) return 'singularity';
        return 'normal';
      }

      const roll = rng();
      if (clampedSector === 0) {
        // Candy Nebula: bounce (22%), crumble (18%), rotating (16%), conveyor (18%), normal (26%)
        if (roll < 0.22) return 'bounce';
        if (roll < 0.4) return 'crumble';
        if (roll < 0.56) return 'rotating';
        if (roll < 0.74) return 'conveyor';
        return 'normal';
      }
      if (clampedSector === 1) {
        // Cryo Core: ice (28%), crumble (22%), conveyor (16%), rotating (12%), bounce (10%), normal (12%)
        if (roll < 0.28) return 'ice';
        if (roll < 0.5) return 'crumble';
        if (roll < 0.66) return 'conveyor';
        if (roll < 0.78) return 'rotating';
        if (roll < 0.88) return 'bounce';
        return 'normal';
      }
      if (clampedSector === 2) {
        // Molten Forge: rotating (26%), molten (24%), conveyor (18%), crumble (14%), bounce (8%), normal (10%)
        if (roll < 0.26) return 'rotating';
        if (roll < 0.5) return 'molten';
        if (roll < 0.68) return 'conveyor';
        if (roll < 0.82) return 'crumble';
        if (roll < 0.9) return 'bounce';
        return 'normal';
      }
      // Void Abyss: phase (26%), singularity (22%), conveyor (16%), rotating (14%), crumble (12%), normal (10%)
      if (roll < 0.26) return 'phase';
      if (roll < 0.48) return 'singularity';
      if (roll < 0.64) return 'conveyor';
      if (roll < 0.78) return 'rotating';
      if (roll < 0.9) return 'crumble';
      return 'normal';
    };

    for (let i = 1; i < mainCount; i++) {
      const prev = mainChain[mainChain.length - 1];
      const isLast = i === mainCount - 1;
      const isWideHub = wideHubIndices.has(i);
      const prevIsWideHub = wideHubIndices.has(i - 1);
      const kind = pickBiomeMainKind(i);

      // Pre-roll grand wide-orbit hub specs so placement guarantees 0 overlap & exact ferry spacing!
      const hubR = isWideHub ? 54 + Math.round(rng() * 8) : 0;
      const moonR = isWideHub ? 28 + Math.round(rng() * 4) : 0;
      const orbitR = isWideHub ? hubR + 115 + Math.round(rng() * 28) : 0;
      const hubSweptR = orbitR + moonR;
      const prevSweptR = prevIsWideHub ? sweptRadiusForPlanet(prev) : planetOuterRadius(prev);

      let placed: Planet | null = null;
      for (let attempt = 0; attempt < 36; attempt++) {
        const turn = (rng() - 0.5) * 1.05;
        const candAngle = Math.max(
          baseHeading - 1.12,
          Math.min(baseHeading + 1.12, heading + turn)
        );
        const candidate = makePlanet(0, 0, kind, isLast || isWideHub, isLast ? 1.1 : 1);
        if (isWideHub) candidate.radius = hubR;

        const candOuterR = isWideHub ? hubSweptR : planetOuterRadius(candidate);
        const surfaceGap =
          isWideHub || prevIsWideHub ? 56 + rng() * 18 : 68 + rng() * 34;
        const minClear = isWideHub || prevIsWideHub ? 48 : 54;
        const dist = prevSweptR + candOuterR + surfaceGap;
        const cx = prev.baseX + Math.cos(candAngle) * dist;
        const cy = prev.baseY + Math.sin(candAngle) * dist;

        if (!overlapsExisting(cx, cy, candOuterR, minClear)) {
          candidate.x = cx;
          candidate.y = cy;
          candidate.baseX = cx;
          candidate.baseY = cy;
          candidate.prevX = cx;
          candidate.prevY = cy;
          placed = candidate;
          heading = candAngle * 0.65 + baseHeading * 0.35;
          break;
        }
      }

      // Guaranteed non-overlapping fallback sweep around baseHeading
      if (!placed) {
        const candidate = makePlanet(0, 0, kind, true, isLast ? 1.1 : 1);
        if (isWideHub) candidate.radius = hubR;
        const candOuterR = isWideHub ? hubSweptR : planetOuterRadius(candidate);
        const surfaceGap = isWideHub || prevIsWideHub ? 62 : 84;
        const dist = prevSweptR + candOuterR + surfaceGap;
        let chosenAngle = baseHeading;
        for (let step = 0; step < 36; step++) {
          const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 18);
          const a = baseHeading + offset;
          const cx = prev.baseX + Math.cos(a) * dist;
          const cy = prev.baseY + Math.sin(a) * dist;
          if (!overlapsExisting(cx, cy, candOuterR, 48)) {
            chosenAngle = a;
            break;
          }
        }
        candidate.x = prev.baseX + Math.cos(chosenAngle) * dist;
        candidate.y = prev.baseY + Math.sin(chosenAngle) * dist;
        candidate.baseX = candidate.x;
        candidate.baseY = candidate.y;
        candidate.prevX = candidate.x;
        candidate.prevY = candidate.y;
        placed = candidate;
        heading = chosenAngle;
      }

      planets.push(placed);
      mainChain.push(placed);

      // Immediately attach 2 opposite grand wide-orbit moons to Wide-Orbit Hub so all later planets respect its swept orbit!
      if (isWideHub && canPlaceOrbitingMoon(placed, orbitR, moonR, 40)) {
        const speed = (rng() < 0.5 ? 1 : -1) * (0.42 + rng() * 0.14);
        const startAngle = rng() * Math.PI * 2;
        const moonA = makeOrbitingMoon(placed, orbitR, moonR, speed, startAngle, 'orbiting');
        const moonB = makeOrbitingMoon(
          placed,
          orbitR,
          moonR,
          speed,
          startAngle + Math.PI,
          'orbiting'
        );
        planets.push(moonA, moonB);
        orbitingMoons.push(moonA, moonB);
      }

      const dirToNext = Math.atan2(placed.baseY - prev.baseY, placed.baseX - prev.baseX);
      const dirToPrev = dirToNext + Math.PI;
      markSafe(prev.id, dirToNext - prev.rotation);
      markSafe(placed.id, dirToPrev - placed.rotation);
    }

    // Add 3-5 Risk/Reward Branch Planets spread across non-hub middle planets
    const targetBranches =
      nodeKind === 'treasure'
        ? 3
        : nodeKind === 'elite'
          ? 4 + (rng() < 0.5 ? 1 : 0)
          : 3 + (rng() < 0.5 ? 1 : 0);

    const eligibleBranchHosts = mainChain
      .slice(1, mainChain.length - 1)
      .filter((p) => !orbitingMoons.some((m) => m.orbitParentId === p.id));

    for (let k = eligibleBranchHosts.length - 1; k > 0; k--) {
      const swapIdx = Math.floor(rng() * (k + 1));
      const tmp = eligibleBranchHosts[k];
      eligibleBranchHosts[k] = eligibleBranchHosts[swapIdx];
      eligibleBranchHosts[swapIdx] = tmp;
    }

    const branchPlanets: Planet[] = [];
    const branchPairs: Array<{ host: Planet; branch: Planet }> = [];
    for (let pass = 0; pass < 2 && branchPlanets.length < targetBranches; pass++) {
      for (const host of eligibleBranchHosts) {
        if (branchPlanets.length >= targetBranches) break;

        for (let attempt = 0; attempt < 36; attempt++) {
          const sideAngle = rng() * Math.PI * 2;
          const bRoll = rng();
          let bKind: PlanetKind;
          if (clampedSector === 0) {
            bKind =
              bRoll < 0.28
                ? 'conveyor'
                : bRoll < 0.54
                  ? 'crumble'
                  : bRoll < 0.74
                    ? 'bounce'
                    : 'normal';
          } else if (clampedSector === 1) {
            bKind =
              bRoll < 0.3
                ? 'crumble'
                : bRoll < 0.56
                  ? 'conveyor'
                  : bRoll < 0.78
                    ? 'ice'
                    : 'normal';
          } else if (clampedSector === 2) {
            bKind =
              bRoll < 0.28
                ? 'rotating'
                : bRoll < 0.54
                  ? 'conveyor'
                  : bRoll < 0.74
                    ? 'crumble'
                    : 'normal';
          } else {
            bKind =
              bRoll < 0.28
                ? 'phase'
                : bRoll < 0.54
                  ? 'conveyor'
                  : bRoll < 0.74
                    ? 'crumble'
                    : 'normal';
          }
          const bp = makePlanet(0, 0, bKind, false, 0.88);
          bp.isBranch = true;
          const dist = planetOuterRadius(host) + planetOuterRadius(bp) + (68 + rng() * 32);
          const bx = host.baseX + Math.cos(sideAngle) * dist;
          const by = host.baseY + Math.sin(sideAngle) * dist;
          if (!overlapsExisting(bx, by, planetOuterRadius(bp), 52)) {
            bp.x = bx;
            bp.y = by;
            bp.baseX = bx;
            bp.baseY = by;
            bp.prevX = bx;
            bp.prevY = by;
            planets.push(bp);
            branchPlanets.push(bp);
            branchPairs.push({ host, branch: bp });
            markSafe(host.id, sideAngle - host.rotation);
            markSafe(bp.id, sideAngle + Math.PI - bp.rotation);
            break;
          }
        }
      }
    }

    // Place Monster on the final planet (opposite arrival direction)
    const endPlanet = mainChain[mainChain.length - 1];
    const prevToEnd = mainChain[mainChain.length - 2];
    const arrivalAngle = Math.atan2(
      prevToEnd.baseY - endPlanet.baseY,
      prevToEnd.baseX - endPlanet.baseX
    );
    const monsterLocalAngle = arrivalAngle + Math.PI - endPlanet.rotation;
    markSafe(endPlanet.id, monsterLocalAngle);
    const mPt = pointOnPlanetAtAngle(endPlanet, monsterLocalAngle, 16);

    monster = {
      planetId: endPlanet.id,
      angle: monsterLocalAngle,
      x: mPt.x,
      y: mPt.y,
      nx: mPt.nx,
      ny: mPt.ny,
      radius: 28,
      mouthOpen: 0,
      chompAnim: 0,
      isBoss: false,
      bossId: null,
      bossName: '',
      bossHp: 0,
      bossMaxHp: 0,
      bossPhase: 1,
      cores: [],
      bossFireTimer: 0,
      bossPhaseAngle: 0,
      bossPatternIndex: 0,
      bossTelegraph: 0,
      bossTideSign: 1,
      vulnerable: true,
      fed: false,
      feedReaction: 'none',
    };

    // ===== PAIRED WORMHOLE PORTALS (1-2 linked pairs) =====
    const p1A = mainChain[Math.min(2, mainChain.length - 2)];
    let p1B: Planet | undefined;
    if (branchPlanets.length > 0) {
      let bestDist = -1;
      for (const bp of branchPlanets) {
        const d = Math.hypot(bp.baseX - p1A.baseX, bp.baseY - p1A.baseY);
        if (d > bestDist) {
          bestDist = d;
          p1B = bp;
        }
      }
    } else {
      const laterIdx = Math.max(3, mainCount - 3);
      p1B = mainChain[Math.min(laterIdx, mainChain.length - 2)];
      if (p1B && p1B.id === p1A.id) {
        p1B = mainChain[mainChain.length - 2];
      }
    }
    if (p1A && p1B && p1A.id !== p1B.id) {
      addPortalPair(p1A, p1B, 1, '#00f5d4');
    }

    if ((nodeKind === 'normal' || nodeKind === 'elite') && branchPlanets.length >= 2) {
      const midIdx = Math.min(mainChain.length - 2, Math.max(4, Math.floor(mainCount * 0.6)));
      const p2A =
        mainChain[midIdx] && mainChain[midIdx].id !== p1A.id
          ? mainChain[midIdx]
          : mainChain.find(
              (p) => p.id !== startPlanet.id && p.id !== endPlanet.id && p.id !== p1A.id
            );
      const remainingBranches = branchPlanets.filter((bp) => bp.id !== p1B?.id);
      let p2B: Planet | undefined;
      if (p2A && remainingBranches.length > 0) {
        let bestDist = -1;
        for (const bp of remainingBranches) {
          const d = Math.hypot(bp.baseX - p2A.baseX, bp.baseY - p2A.baseY);
          if (d > bestDist) {
            bestDist = d;
            p2B = bp;
          }
        }
      }
      if (p2A && p2B && p2A.id !== p2B.id) {
        addPortalPair(p2A, p2B, 2, '#ff9ff3');
      }
    }

    // ===== DIRECTIONAL STAR BOOST RINGS (2-3 rings suspended in open gaps) =====
    const targetRings = nodeKind === 'treasure' ? 2 : rng() < 0.55 ? 3 : 2;
    const ringCandidates: Array<[Planet, Planet]> = [];

    // 1. Early main-chain gap
    if (mainChain.length >= 3) {
      ringCandidates.push([mainChain[1], mainChain[2]]);
    }
    // 2. Main -> Branch slingshot
    if (branchPairs.length > 0) {
      const pickedBranch = branchPairs[Math.floor(rng() * branchPairs.length)];
      ringCandidates.push([pickedBranch.host, pickedBranch.branch]);
    }
    // 3. Mid-late main-chain gap
    if (mainChain.length >= 6) {
      const midRingIdx = Math.max(3, Math.floor(mainChain.length * 0.6));
      if (midRingIdx + 1 < mainChain.length) {
        ringCandidates.push([mainChain[midRingIdx], mainChain[midRingIdx + 1]]);
      }
    }
    // Fallback pool: all consecutive main-chain gaps & remaining branch gaps
    const fallbackPairs: Array<[Planet, Planet]> = [];
    for (let i = 0; i < mainChain.length - 1; i++) {
      fallbackPairs.push([mainChain[i], mainChain[i + 1]]);
    }
    for (const bp of branchPairs) {
      fallbackPairs.push([bp.host, bp.branch]);
    }
    for (let k = fallbackPairs.length - 1; k > 0; k--) {
      const swapIdx = Math.floor(rng() * (k + 1));
      const tmp = fallbackPairs[k];
      fallbackPairs[k] = fallbackPairs[swapIdx];
      fallbackPairs[swapIdx] = tmp;
    }

    for (const [fromP, toP] of [...ringCandidates, ...fallbackPairs]) {
      if (boostRings.length >= targetRings) break;
      tryAddBoostRingBetween(fromP, toP);
    }

    // ===== DROPPED WEAPONS (Rare & Special: strict stage-level cap of at most 1) =====
    const weaponDropChance =
      nodeKind === 'treasure' ? 1 : nodeKind === 'elite' ? 0.32 : 0.28;
    const weaponRarityBoost =
      nodeKind === 'treasure' ? 0.15 : nodeKind === 'elite' ? 0.12 : 0.05;
    if (nodeKind === 'treasure' || rng() < weaponDropChance) {
      const targetP =
        branchPlanets.length > 0
          ? branchPlanets[Math.floor(rng() * branchPlanets.length)]
          : mainChain[Math.min(2, mainChain.length - 2)];
      if (targetP) {
        const wAng = rng() * Math.PI * 2;
        spawnDroppedWeapon(targetP, wAng, weaponRarityBoost);
      }
    }

    const isHoverClearOfStart = (p: Planet, ang: number): boolean => {
      const pt = pointOnPlanetAtAngle(p, ang, 88);
      return (
        Math.hypot(pt.x - startPlanet.baseX, pt.y - startPlanet.baseY) >=
        planetOuterRadius(startPlanet) + 115
      );
    };

    // ===== ELITE ENEMIES (2-3 on elite stages, 65% chance for 1 mini-boss on normal stages!) =====
    const eliteHostIds = new Set<number>();
    const eliteAnglesByPlanetId = new Map<number, number[]>();
    if (nodeKind === 'elite' || (nodeKind === 'normal' && rng() < 0.65)) {
      const elitePool: EnemyKind[] =
        clampedSector === 0
          ? ['elite_slime']
          : clampedSector === 1
            ? ['elite_frost_tower', 'elite_shield_captain']
            : clampedSector === 2
              ? ['elite_roller_mech', 'elite_missile_carrier']
              : ['elite_twin_oracle', 'elite_roller_mech'];

      const candidateHosts =
        nodeKind === 'elite'
          ? mainChain.slice(1, mainChain.length - 1)
          : mainChain.slice(2, Math.max(3, mainChain.length - 2));
      const desiredElites =
        nodeKind === 'elite'
          ? Math.min(candidateHosts.length, rng() < 0.5 ? 3 : 2)
          : Math.min(candidateHosts.length, 1);

      for (let e = 0; e < desiredElites && candidateHosts.length > 0; e++) {
        const pickIdx = Math.floor(rng() * candidateHosts.length);
        const host = candidateHosts.splice(pickIdx, 1)[0];
        if (!host) break;
        eliteHostIds.add(host.id);

        const eliteKind = elitePool[e % elitePool.length];
        if (eliteKind === 'elite_twin_oracle') {
          const sharedPairId = nextId++;
          const baseAng = rng() * Math.PI * 2;
          enemies.push(createEnemy(host, 'elite_twin_oracle', baseAng, 1, sharedPairId));
          enemies.push(
            createEnemy(host, 'elite_twin_oracle', baseAng + Math.PI, 1, sharedPairId)
          );
          eliteAnglesByPlanetId.set(host.id, [baseAng, baseAng + Math.PI]);
        } else {
          let ang = Math.atan2(host.baseY - startPlanet.baseY, host.baseX - startPlanet.baseX);
          if (!isHoverEnemyKind(eliteKind)) {
            ang = rng() * Math.PI * 2;
          } else {
            for (let tries = 0; tries < 16; tries++) {
              const cand = rng() * Math.PI * 2 - Math.PI;
              if (isHoverClearOfStart(host, cand)) {
                ang = cand;
                break;
              }
            }
          }
          enemies.push(createEnemy(host, eliteKind, ang, 1));
          eliteAnglesByPlanetId.set(host.id, [ang]);
        }
      }
    }

    const isMobileOrHoverEnemy = (kind: EnemyKind): boolean =>
      kind === 'crawler' ||
      kind === 'crystal' ||
      kind === 'ice_beetle' ||
      kind === 'spark_bug' ||
      kind === 'phase_worm' ||
      isHoverEnemyKind(kind);

    const pickSeparatedAngle = (
      p: Planet,
      requireSafeCorridor: boolean,
      avoidAngles: number[],
      minSep: number,
      extraCheck?: (ang: number) => boolean
    ): number | null => {
      for (let tries = 0; tries < 24; tries++) {
        const ang = rng() * Math.PI * 2 - Math.PI;
        if (requireSafeCorridor && !isAngleSafeFrom(p.id, ang, 0.55)) continue;
        if (extraCheck && !extraCheck(ang)) continue;
        let ok = true;
        for (const a of avoidAngles) {
          if (Math.abs(angleDiff(ang, a)) < minSep) {
            ok = false;
            break;
          }
        }
        if (ok) return ang;
      }
      return null;
    };

    const spawnBiomeEnemyOnPlanet = (
      p: Planet,
      kind: EnemyKind,
      eliteNodeMult: number,
      avoidAngles: number[],
      minSep = 1.4,
      extraCheck?: (ang: number) => boolean
    ): number | null => {
      const mobile = isMobileOrHoverEnemy(kind);
      const hover = isHoverEnemyKind(kind);
      const combinedCheck = hover
        ? (ang: number): boolean =>
            isHoverClearOfStart(p, ang) && (!extraCheck || extraCheck(ang))
        : extraCheck;
      const ang = pickSeparatedAngle(p, !mobile, avoidAngles, minSep, combinedCheck);
      if (ang !== null) {
        enemies.push(createEnemy(p, kind, ang, eliteNodeMult));
        if (!mobile) markSafe(p.id, ang);
        return ang;
      }
      // Fallback to a mobile unit away from avoidAngles
      const fallbackKind: EnemyKind =
        clampedSector === 3
          ? 'phase_worm'
          : clampedSector === 2
            ? 'spark_bug'
            : clampedSector === 1
              ? 'ice_beetle'
              : 'crawler';
      const fallbackAng = pickSeparatedAngle(p, false, avoidAngles, minSep, extraCheck);
      if (fallbackAng !== null) {
        enemies.push(createEnemy(p, fallbackKind, fallbackAng, eliteNodeMult));
        return fallbackAng;
      }
      return null;
    };

    // ===== POPULATE PICKUPS, SEASONINGS, SPARSE SPIKES & HIGH-DENSITY BIOME ENEMIES =====
    let seasoningCursor = Math.floor(rng() * SEASONING_LIST.length);
    const nextDistinctSeasoning = (): SeasoningKind => {
      const s = SEASONING_LIST[seasoningCursor % SEASONING_LIST.length];
      seasoningCursor += 1;
      return s;
    };

    for (let i = 1; i < planets.length; i++) {
      const p = planets[i];
      if (p.kind === 'start') continue;
      const isEnd = p.id === endPlanet.id;
      const isMoon = p.orbitParentId !== null;

      // Tight ambient diamonds: ZERO on plain main-chain planets!
      const diamondCount = isMoon
        ? rng() < 0.35
          ? 1
          : 0
        : p.isBranch
          ? nodeKind === 'treasure'
            ? 2
            : 1
          : 0;
      for (let d = 0; d < diamondCount; d++) {
        const ang = (d / diamondCount) * Math.PI * 2 + rng() * 0.5;
        if (isEnd && Math.abs(angleDiff(ang, monsterLocalAngle)) < 0.78) continue;
        const pt = pointOnPlanetAtAngle(p, ang, 24);
        pickups.push({
          id: nextId++,
          kind: 'diamond',
          x: pt.x,
          y: pt.y,
          planetId: p.id,
          angle: ang,
          altitude: 24,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 1,
        });
      }

      // 4 distinct Seasonings on branch planets, orbiting moons & select main planets
      if (p.isBranch || isMoon || (!isEnd && rng() < 0.34)) {
        const fang = rng() * Math.PI * 2;
        const pt = pointOnPlanetAtAngle(p, fang, 27);
        pickups.push({
          id: nextId++,
          kind: 'seasoning',
          seasoningKind: nextDistinctSeasoning(),
          x: pt.x,
          y: pt.y,
          planetId: p.id,
          angle: fang,
          altitude: 27,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 1,
        });
      }

      // Occasional MP orb on main/branch planets
      if (!isEnd && !isMoon && rng() < 0.2) {
        const mang = rng() * Math.PI * 2;
        const pt = pointOnPlanetAtAngle(p, mang, 25);
        pickups.push({
          id: nextId++,
          kind: 'mp_orb',
          x: pt.x,
          y: pt.y,
          planetId: p.id,
          angle: mang,
          altitude: 25,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 8,
        });
      }

      // Heart pickup on treasure branch planets
      if (nodeKind === 'treasure' && p.isBranch && rng() < 0.75) {
        const hang = rng() * Math.PI * 2;
        const pt = pointOnPlanetAtAngle(p, hang, 26);
        pickups.push({
          id: nextId++,
          kind: 'heart',
          x: pt.x,
          y: pt.y,
          planetId: p.id,
          angle: hang,
          altitude: 26,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 1,
        });
      }

      if (isMoon) continue;

      // End Planet (Monster Planet): 0 spikes, but 1-2 guardians away from the friendly monster!
      if (isEnd) {
        if (nodeKind !== 'treasure') {
          const eliteNodeMult = nodeKind === 'elite' ? 1.15 : 1;
          const guardianCount = nodeKind === 'elite' ? 2 : rng() < 0.55 ? 2 : 1;
          const placedAngles: number[] = [];
          let firstKind: EnemyKind | null = null;
          for (let g = 0; g < guardianCount; g++) {
            const gKind =
              g === 0 || !firstKind
                ? pickBiomeNormalEnemy(clampedSector, true, rng)
                : pickComplementaryEnemy(clampedSector, firstKind, false, rng);
            const placedAng = spawnBiomeEnemyOnPlanet(
              p,
              gKind,
              eliteNodeMult,
              placedAngles,
              1.4,
              (ang) => Math.abs(angleDiff(ang, monsterLocalAngle)) > 1.2
            );
            if (placedAng !== null) {
              placedAngles.push(placedAng);
              if (g === 0) firstKind = gKind;
            }
          }
        }
        continue;
      }

      // Spikes: ZERO on start/end/boss/treasure/crumble/bounce/molten/phase/rotating/orbiting.
      // Very rare compact 2-spike patch ONLY on plain 'normal' planets.
      if (nodeKind !== 'treasure' && p.kind === 'normal') {
        const spikeChance = 0.08 + clampedSector * 0.04;
        if (rng() < spikeChance) {
          for (let tries = 0; tries < 10; tries++) {
            const sAng = rng() * Math.PI * 2 - Math.PI;
            if (isAngleSafeFrom(p.id, sAng, 0.85)) {
              spikes.push({
                id: nextId++,
                planetId: p.id,
                angle: sAng,
                widthAngle: 0.24,
                count: 2,
                destructible: false,
                hp: 999,
                dead: false,
              });
              markSafe(p.id, sAng);
              break;
            }
          }
        }
      }

      // Enemies
      if (nodeKind === 'treasure') {
        if (p.isBranch && rng() < 0.72) {
          enemies.push(createEnemy(p, 'crystal', rng() * Math.PI * 2, 1));
        }
        continue;
      }

      const eliteNodeMult = nodeKind === 'elite' ? 1.15 : 1;

      if (eliteHostIds.has(p.id)) {
        // Already hosts an elite enemy; optionally add 1 light support or crystal separated by >= 1.4 rad
        if (rng() < (nodeKind === 'elite' ? 0.55 : 0.45)) {
          const avoid = eliteAnglesByPlanetId.get(p.id) ?? [];
          const supportKind: EnemyKind =
            rng() < 0.45 ? 'crystal' : pickBiomeNormalEnemy(clampedSector, true, rng);
          spawnBiomeEnemyOnPlanet(p, supportKind, eliteNodeMult, avoid, 1.4);
        }
        continue;
      }

      const primaryChance = nodeKind === 'elite' ? 0.96 : 0.9;
      if (rng() < primaryChance) {
        const mainIdx = mainChain.indexOf(p);
        const isLatePlanet = mainIdx >= Math.max(3, mainChain.length - 3) || !!p.isBranch;
        const unstableSurface = p.kind === 'crumble' || p.kind === 'phase';

        let primaryKind: EnemyKind;
        if (p.isBranch && rng() < 0.28) {
          primaryKind = 'crystal';
        } else if (unstableSurface) {
          primaryKind = clampedSector === 3 ? 'phase_worm' : 'crawler';
        } else {
          primaryKind = pickBiomeNormalEnemy(clampedSector, isLatePlanet, rng);
        }

        const primaryAng = spawnBiomeEnemyOnPlanet(p, primaryKind, eliteNodeMult, [], 1.4);

        // High chance to spawn a 2nd complementary enemy at >= 1.4 rad separation!
        const secondaryChance = nodeKind === 'elite' ? 0.72 : 0.55;
        if (primaryAng !== null && rng() < secondaryChance) {
          const secondKind = pickComplementaryEnemy(
            clampedSector,
            primaryKind,
            unstableSurface,
            rng
          );
          spawnBiomeEnemyOnPlanet(p, secondKind, eliteNodeMult, [primaryAng], 1.4);
        }
      }
    }

    // ===== EXPLOSIVE PLASMA BARRELS (3-5 on normal/elite perched on enemy planets, 2 on treasure) =====
    const targetBarrels =
      nodeKind === 'treasure' ? 2 : 3 + Math.floor(rng() * 3); // 3..5 on normal & elite
    const hasEnemyOnOrNearPlanet = (p: Planet): boolean => {
      for (const e of enemies) {
        if (e.planetId === p.id) return true;
        if (
          e.planetId === -1 &&
          Math.hypot(e.homeX - p.baseX, e.homeY - p.baseY) <= planetOuterRadius(p) + 110
        ) {
          return true;
        }
      }
      return false;
    };

    const nonStartEndPlanets = planets.filter(
      (p) => p.id !== startPlanet.id && p.id !== endPlanet.id && p.orbitParentId === null
    );
    const enemyPopulatedPlanets = nonStartEndPlanets.filter((p) => hasEnemyOnOrNearPlanet(p));
    const fallbackBarrelPlanets = nonStartEndPlanets.filter((p) => !hasEnemyOnOrNearPlanet(p));

    const shuffleInPlace = <T,>(arr: T[]): void => {
      for (let k = arr.length - 1; k > 0; k--) {
        const swapIdx = Math.floor(rng() * (k + 1));
        const tmp = arr[k];
        arr[k] = arr[swapIdx];
        arr[swapIdx] = tmp;
      }
    };
    shuffleInPlace(enemyPopulatedPlanets);
    shuffleInPlace(fallbackBarrelPlanets);

    for (const bp of [...enemyPopulatedPlanets, ...fallbackBarrelPlanets]) {
      if (barrels.length >= targetBarrels) break;
      tryAddBarrelOnPlanet(bp);
    }
  }

  // Compute world bounds for deep-space out-of-bounds rescue
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of planets) {
    const r =
      p.orbitParentId !== null
        ? p.orbitRadius + planetOuterRadius(p) + 460
        : planetOuterRadius(p) + 460;
    minX = Math.min(minX, p.baseX - r);
    maxX = Math.max(maxX, p.baseX + r);
    minY = Math.min(minY, p.baseY - r);
    maxY = Math.max(maxY, p.baseY + r);
  }

  const stageTitles: Record<MapNodeKind, string> = {
    normal: '星群探索 · 喂饱饥饿巨兽',
    elite: '高危星域 · 精英悬赏',
    treasure: '补给星群 · 丰收时刻',
    shop: '星际商店',
    boss: `星域巨兽 · ${monster.bossName}`,
  };

  return {
    sectorIndex: clampedSector,
    biomeId,
    nodeKind,
    planets,
    spikes,
    portals,
    boostRings,
    barrels,
    enemies,
    monster,
    pickups,
    droppedWeapons,
    nearbyWeapon: null,
    projectiles: [],
    beams: [],
    surfaceWaves: [],
    summons: [],
    blackHoles: [],
    orbitSatellites: [],
    tethers: [],
    laserRays: [],
    meleeSwings: [],
    slashes: [],
    lightnings: [],
    particles: [],
    floatingTexts: [],
    boundsMinX: minX,
    boundsMaxX: maxX,
    boundsMinY: minY,
    boundsMaxY: maxY,
    chronoTimer: 0,
    timeElapsed: 0,
    seasonings: [...run.carriedSeasonings],
    diamondsCollected: 0,
    killsInStage: 0,
    stageCompleteTimer: 0,
    stageBannerTimer: 2.3,
    stageTitle: stageTitles[nodeKind],
    lockTarget: null,
    shakeTime: 0,
    shakeIntensity: 0,
    hitstopTimer: 0,
    mpFlashTimer: 0,
  };
}

function pickBiomeNormalEnemy(
  sectorIndex: number,
  isLatePlanet: boolean,
  rng: () => number
): EnemyKind {
  const r = rng();
  if (sectorIndex === 0) {
    // Candy Nebula: crawler, spitter, laser_tower, sniper_bee (late)
    if (!isLatePlanet) {
      if (r < 0.34) return 'crawler';
      if (r < 0.68) return 'spitter';
      if (r < 0.88) return 'laser_tower';
      return 'sniper_bee';
    }
    if (r < 0.26) return 'spitter';
    if (r < 0.5) return 'laser_tower';
    if (r < 0.74) return 'sniper_bee';
    return 'crawler';
  }
  if (sectorIndex === 1) {
    // Cryo Core: ice_beetle, frost_cannon, bomber, gravity_jelly
    if (r < 0.28) return 'ice_beetle';
    if (r < 0.56) return 'frost_cannon';
    if (r < 0.8) return 'bomber';
    return 'gravity_jelly';
  }
  if (sectorIndex === 2) {
    // Molten Forge: spark_bug, turret, repair_bee, laser_tower
    if (r < 0.28) return 'spark_bug';
    if (r < 0.56) return 'turret';
    if (r < 0.8) return 'repair_bee';
    return 'laser_tower';
  }
  // Void Abyss: phase_worm, shadow_blink, gravity_jelly, sniper_bee, turret
  if (r < 0.28) return 'phase_worm';
  if (r < 0.56) return 'shadow_blink';
  if (r < 0.74) return 'gravity_jelly';
  if (r < 0.88) return 'sniper_bee';
  return 'turret';
}

function pickComplementaryEnemy(
  sectorIndex: number,
  primaryKind: EnemyKind,
  unstableSurface: boolean,
  rng: () => number
): EnemyKind {
  const isPrimarySurface =
    primaryKind === 'crawler' ||
    primaryKind === 'ice_beetle' ||
    primaryKind === 'spark_bug' ||
    primaryKind === 'phase_worm' ||
    primaryKind === 'crystal';

  const r = rng();

  if (unstableSurface) {
    // On crumble/phase planets, pair surface crawlers with hovering aerial units!
    if (sectorIndex === 0) return 'sniper_bee';
    if (sectorIndex === 1) return 'gravity_jelly';
    if (sectorIndex === 2) return 'repair_bee';
    return r < 0.5 ? 'gravity_jelly' : 'sniper_bee';
  }

  if (isPrimarySurface) {
    // Pair surface/melee unit with a ranged or hovering unit
    if (sectorIndex === 0) {
      if (r < 0.42) return 'spitter';
      if (r < 0.74) return 'laser_tower';
      return 'sniper_bee';
    }
    if (sectorIndex === 1) {
      if (r < 0.36) return 'frost_cannon';
      if (r < 0.68) return 'bomber';
      return 'gravity_jelly';
    }
    if (sectorIndex === 2) {
      if (r < 0.38) return 'turret';
      if (r < 0.72) return 'repair_bee';
      return 'laser_tower';
    }
    if (r < 0.35) return 'shadow_blink';
    if (r < 0.62) return 'gravity_jelly';
    if (r < 0.82) return 'sniper_bee';
    return 'turret';
  }

  // Primary is ranged/hover -> pair with a biome surface unit (or hover support if non-duplicate)
  if (sectorIndex === 0) {
    return primaryKind !== 'sniper_bee' && r < 0.32 ? 'sniper_bee' : 'crawler';
  }
  if (sectorIndex === 1) {
    return primaryKind !== 'gravity_jelly' && r < 0.32 ? 'gravity_jelly' : 'ice_beetle';
  }
  if (sectorIndex === 2) {
    return primaryKind !== 'repair_bee' && r < 0.35 ? 'repair_bee' : 'spark_bug';
  }
  return primaryKind !== 'shadow_blink' && r < 0.35 ? 'shadow_blink' : 'phase_worm';
}
