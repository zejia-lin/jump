import { getBiomeId, getBiomePalette, getStageDifficulty } from './data/biomes';
import { rollWeaponInstance } from './data/weapons';
import { formatStageCode, getStageNodeKind } from './mapGen';
import {
  angleDiff,
  clamp,
  createRng,
  dot,
  normalize,
  planetOuterRadius,
  pointOnPlanetAtAngle,
  pointToSegmentDist,
} from './math';
import type {
  BossId,
  DroppedWeapon,
  Enemy,
  EnemyKind,
  EnemyTier,
  ExplosiveBarrel,
  LevelState,
  Monster,
  MonsterCore,
  Pickup,
  Planet,
  PlanetKind,
  RunState,
  SpikeHazard,
  SpringPad,
  StagePoi,
  TutorialBeacon,
  WeaponInstance,
  WormholePortal,
} from './types';

interface BossConfig {
  id: BossId;
  name: string;
  baseHp: number;
  coreCount: number;
  baseCoreHp: number;
}

const BOSS_CONFIGS: BossConfig[] = [
  { id: 'glutton_prime', name: '贪食原初巨兽', baseHp: 450, coreCount: 3, baseCoreHp: 115 },
  { id: 'frost_whale', name: '冰冠巨鲸', baseHp: 465, coreCount: 4, baseCoreHp: 115 },
  { id: 'forge_tyrant', name: '锻炉暴君', baseHp: 480, coreCount: 4, baseCoreHp: 115 },
  { id: 'twin_seraphs', name: '双子星灵', baseHp: 430, coreCount: 4, baseCoreHp: 110 },
  { id: 'prism_weaver', name: '棱镜织网者', baseHp: 445, coreCount: 4, baseCoreHp: 112 },
  { id: 'void_god', name: '噬星古神', baseHp: 475, coreCount: 5, baseCoreHp: 108 },
];

function selectBossConfig(
  clampedSector: number,
  rng: () => number,
  forcedBossId?: BossId
): BossConfig {
  if (forcedBossId) {
    const found = BOSS_CONFIGS.find((b) => b.id === forcedBossId);
    if (found) return found;
  }
  const pools: BossId[][] = [
    ['glutton_prime', 'twin_seraphs', 'prism_weaver'],
    ['frost_whale', 'prism_weaver', 'twin_seraphs'],
    ['forge_tyrant', 'twin_seraphs', 'prism_weaver', 'frost_whale'],
    ['void_god'],
  ];
  const pool = pools[clampedSector] ?? ['void_god'];
  const pickedId = pool[Math.floor(rng() * pool.length)];
  return BOSS_CONFIGS.find((b) => b.id === pickedId) ?? BOSS_CONFIGS[0];
}

type LayoutTemplateId =
  | 'cross_nebula'
  | 'slingshot_corridor'
  | 'orbital_hub_ring'
  | 'vertical_star_well'
  | 'zero_g_corridor';

const LAYOUT_TEMPLATE_IDS: LayoutTemplateId[] = [
  'cross_nebula',
  'slingshot_corridor',
  'orbital_hub_ring',
  'vertical_star_well',
  'zero_g_corridor',
];

const LAYOUT_NAMES: Record<LayoutTemplateId, string> = {
  cross_nebula: '巨星十字星团',
  slingshot_corridor: '引力弹弓长廊',
  orbital_hub_ring: '星环公转枢纽',
  vertical_star_well: '立体星井',
  zero_g_corridor: '失重深空长廊',
};

interface SafeZones {
  angles: number[];
}

interface WingRecord {
  direction: number;
  anchor: Planet;
  planets: Planet[];
}

export function generateLevel(
  sectorIndex: number,
  stageIndex: number,
  seed: number,
  run: RunState,
  forcedBossId?: BossId
): LevelState {
  const clampedSector = Math.max(0, Math.min(3, sectorIndex));
  const clampedStage = Math.max(0, Math.min(4, stageIndex));
  const nodeKind = getStageNodeKind(clampedStage);
  const stageCode = formatStageCode(clampedSector, clampedStage);
  const biomeId = getBiomeId(clampedSector);
  const biomeName = getBiomePalette(clampedSector).name;
  const stageDiff = getStageDifficulty(clampedSector, clampedStage);
  const rng = createRng(seed);
  let nextId = 1;

  const planets: Planet[] = [];
  const spikes: SpikeHazard[] = [];
  const portals: WormholePortal[] = [];
  const barrels: ExplosiveBarrel[] = [];
  const springs: SpringPad[] = [];
  const pois: StagePoi[] = [];
  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  const droppedWeapons: DroppedWeapon[] = [];
  const safeZones = new Map<number, SafeZones>();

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

  const shuffleInPlace = <T,>(arr: T[]): void => {
    for (let k = arr.length - 1; k > 0; k--) {
      const swapIdx = Math.floor(rng() * (k + 1));
      const tmp = arr[k];
      arr[k] = arr[swapIdx];
      arr[swapIdx] = tmp;
    }
  };

  const rollStageWeapon = (bonusRarity = 0): WeaponInstance => {
    const ownedIds = run.weapons.map((w) => w.weaponId);
    return rollWeaponInstance(run.nextWeaponUid++, clampedSector, bonusRarity, ownedIds, rng);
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
    minClearance = 145,
    ignorePlanetId: number | null = null
  ): boolean => {
    for (const p of planets) {
      if (p.orbitParentId !== null) continue; // accounted for via parent's sweptRadiusForPlanet
      if (ignorePlanetId !== null && p.id === ignorePlanetId) continue;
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
    minClearance = 60
  ): boolean => {
    if (orbitRadius < planetOuterRadius(host) + moonRadius + 58) return false;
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

  const computeGravityRadius = (p: Pick<Planet, 'kind' | 'shape' | 'radius' | 'halfW' | 'halfH'>): number => {
    const outerR = p.shape === 'circle' ? p.radius : Math.hypot(p.halfW, p.halfH);
    if (p.kind === 'singularity') {
      return Math.min(430, Math.max(370, Math.round(outerR + 265)));
    }
    if (p.kind === 'orbiting') {
      return Math.round(p.radius + 195);
    }
    return Math.min(390, Math.max(295, Math.round(outerR + 235)));
  };

  const makePlanet = (
    x: number,
    y: number,
    kind: PlanetKind,
    forceCircle = false,
    sizeTier: 'small' | 'medium' | 'macro' = 'medium'
  ): Planet => {
    const canBeBox =
      !forceCircle &&
      sizeTier !== 'small' &&
      kind !== 'monster' &&
      kind !== 'start' &&
      kind !== 'orbiting' &&
      kind !== 'singularity' &&
      kind !== 'rotating' &&
      kind !== 'conveyor';

    const boxProb = sizeTier === 'macro' ? 0.22 : clampedSector === 0 ? 0.32 : 0.26;
    const useBox = canBeBox && rng() < boxProb;

    let radius: number;
    let halfW: number;
    let halfH: number;
    let cornerR: number;

    if (sizeTier === 'macro') {
      radius = Math.round(96 + rng() * 32); // 96..128px
      halfW = Math.round(radius * (0.86 + rng() * 0.08));
      halfH = Math.round(radius * (0.76 + rng() * 0.08));
      cornerR = Math.min(34, Math.floor(Math.min(halfW, halfH) * 0.44));
    } else if (sizeTier === 'small') {
      radius = Math.round(30 + rng() * 12); // 30..42px
      halfW = radius;
      halfH = radius;
      cornerR = Math.floor(radius * 0.4);
    } else {
      radius = Math.round(54 + rng() * 20); // 54..74px
      halfW = Math.round(radius * (0.88 + rng() * 0.1));
      halfH = Math.round(radius * (0.76 + rng() * 0.1));
      cornerR = Math.min(22, Math.floor(Math.min(halfW, halfH) * 0.45));
    }

    const rot = useBox ? (rng() - 0.5) * 0.7 : 0;
    let spinSpeed = 0;
    if (kind === 'rotating') {
      const mag = sizeTier === 'macro' ? 0.56 + rng() * 0.24 : 0.72 + rng() * 0.42;
      spinSpeed = (rng() < 0.5 ? 1 : -1) * mag;
    } else if (kind === 'normal' && useBox && sizeTier === 'medium' && rng() < 0.16) {
      spinSpeed = (rng() < 0.5 ? 1 : -1) * (0.28 + rng() * 0.18);
    }

    const shape = useBox ? 'rounded_box' : 'circle';
    const gravityRadius = computeGravityRadius({ kind, shape, radius, halfW, halfH });

    return {
      id: nextId++,
      x,
      y,
      baseX: x,
      baseY: y,
      prevX: x,
      prevY: y,
      shape,
      radius,
      halfW,
      halfH,
      cornerR,
      rotation: rot,
      prevRotation: rot,
      spinSpeed,
      gravityRadius,
      gravityStrength: sizeTier === 'macro' ? 1290 : 1260,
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
    const moon = makePlanet(mx, my, kind, true, 'small');
    moon.radius = moonRadius;
    moon.halfW = moonRadius;
    moon.halfH = moonRadius;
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
    moon.gravityRadius = Math.round(moonRadius + 195);
    moon.gravityStrength = 1180;
    return moon;
  };

  const isPointClearOfOtherPlanets = (
    x: number,
    y: number,
    radius: number,
    ignorePlanetId: number | null,
    margin = 8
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

  // Strict Wormhole Portal eligibility invariant:
  // NEVER on small (<62), orbiting, rotating, crumble, molten, or phase planets!
  const isPortalEligiblePlanet = (p: Planet): boolean => {
    if (p.orbitParentId !== null) return false;
    if (p.radius < 62 || planetOuterRadius(p) < 62) return false;
    if (p.kind === 'rotating' || Math.abs(p.spinSpeed) > 0.001) return false;
    if (
      p.kind === 'crumble' ||
      p.kind === 'molten' ||
      p.kind === 'phase' ||
      p.kind === 'orbiting'
    ) {
      return false;
    }
    return true;
  };

  const pickSurfaceSpotAngle = (
    p: Planet,
    spotRadius: number,
    altitude: number,
    forbiddenAngles: number[] = [],
    minForbiddenGap = 0.78
  ): number => {
    const existingPortals = portals.filter((pt) => pt.planetId === p.id).map((pt) => pt.angle);
    const existingPois = pois.filter((poi) => poi.planetId === p.id).map((poi) => poi.angle);
    const existingSprings = springs.filter((sp) => sp.planetId === p.id).map((sp) => sp.angle);
    const allForbidden = [...forbiddenAngles, ...existingPortals, ...existingPois, ...existingSprings];

    const isClear = (ang: number, requireSafe: boolean): boolean => {
      if (requireSafe && !isAngleSafeFrom(p.id, ang, 0.58)) return false;
      for (const fa of allForbidden) {
        if (Math.abs(angleDiff(ang, fa)) < minForbiddenGap) return false;
      }
      const pt = pointOnPlanetAtAngle(p, ang, altitude);
      return isPointClearOfOtherPlanets(pt.x, pt.y, spotRadius, p.id, 8);
    };

    for (let tries = 0; tries < 28; tries++) {
      const ang = rng() * Math.PI * 2 - Math.PI;
      if (isClear(ang, true)) return ang;
    }
    for (let tries = 0; tries < 24; tries++) {
      const ang = rng() * Math.PI * 2 - Math.PI;
      if (isClear(ang, false)) return ang;
    }
    for (let step = 0; step < 36; step++) {
      const ang = (step / 36) * Math.PI * 2 - Math.PI;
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
    if (!isPortalEligiblePlanet(pA) || !isPortalEligiblePlanet(pB)) return false;
    const angA = pickSurfaceSpotAngle(pA, 22, 28, forbiddenA, 0.8);
    const angB = pickSurfaceSpotAngle(pB, 22, 28, forbiddenB, 0.8);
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

  const tryAddBarrelOnPlanet = (p: Planet, forbiddenAngles: number[] = []): boolean => {
    const barrelRadius = 13;
    const barrelHp = Math.max(1, Math.round(20 * stageDiff.enemyHpMult));
    const surfaceEnemyAngles = enemies.filter((e) => e.planetId === p.id).map((e) => e.angle);
    const blockedAngles = [
      ...forbiddenAngles,
      ...portals.filter((pt) => pt.planetId === p.id).map((pt) => pt.angle),
      ...pois.filter((poi) => poi.planetId === p.id).map((poi) => poi.angle),
      ...springs.filter((sp) => sp.planetId === p.id).map((sp) => sp.angle),
      ...spikes.filter((s) => s.planetId === p.id).map((s) => s.angle),
      ...barrels.filter((b) => b.planetId === p.id).map((b) => b.angle),
    ];

    const isGoodAngle = (ang: number): boolean => {
      for (const ba of blockedAngles) {
        if (Math.abs(angleDiff(ang, ba)) < 0.62) return false;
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

  // Directional SpringPads require a stationary, solid surface so launch vectors stay stable
  const isSpringEligiblePlanet = (p: Planet): boolean => {
    if (p.orbitParentId !== null) return false;
    if (Math.abs(p.spinSpeed) > 0.001) return false;
    if (
      p.kind === 'crumble' ||
      p.kind === 'molten' ||
      p.kind === 'phase' ||
      p.kind === 'orbiting' ||
      p.kind === 'rotating' ||
      p.kind === 'bounce'
    ) {
      return false;
    }
    return true;
  };

  const tryAddSpringPad = (
    host: Planet,
    target: Planet,
    color: string,
    minDist = 155,
    maxDist = 760
  ): boolean => {
    if (host.id === target.id) return false;
    if (!isSpringEligiblePlanet(host) || target.orbitParentId !== null) return false;
    // Limit to 1 SpringPad per planet for clean UX
    if (springs.some((sp) => sp.planetId === host.id)) return false;

    const dirToTarget = Math.atan2(target.baseY - host.baseY, target.baseX - host.baseX);
    const forbidden = [
      ...portals.filter((pt) => pt.planetId === host.id).map((pt) => pt.angle),
      ...pois.filter((poi) => poi.planetId === host.id).map((poi) => poi.angle),
      ...spikes.filter((s) => s.planetId === host.id).map((s) => s.angle),
    ];

    const offsets = [0, 0.28, -0.28, 0.5, -0.5];
    for (const off of offsets) {
      const padAngle = dirToTarget - host.rotation + off;
      let tooClose = false;
      for (const fa of forbidden) {
        if (Math.abs(angleDiff(padAngle, fa)) < 0.72) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const padPt = pointOnPlanetAtAngle(host, padAngle, 6);
      if (!isPointClearOfOtherPlanets(padPt.x, padPt.y, 18, host.id, 8)) continue;

      const dist = Math.hypot(target.baseX - padPt.x, target.baseY - padPt.y);
      if (dist < minDist || dist > maxDist) continue;

      const rawDir = normalize(target.baseX - padPt.x, target.baseY - padPt.y);
      let launchDir = rawDir;
      const nDot = dot(rawDir.x, rawDir.y, padPt.nx, padPt.ny);
      if (nDot < 0.58) {
        launchDir = normalize(rawDir.x + padPt.nx * 0.45, rawDir.y + padPt.ny * 0.45);
        if (dot(launchDir.x, launchDir.y, padPt.nx, padPt.ny) < 0.58) continue;
      }

      // Check clear flight corridor against all other static planets (26px margin; spring flight gently guides)
      let blocked = false;
      for (const q of planets) {
        if (q.id === host.id || q.id === target.id || q.orbitParentId !== null) continue;
        const segDist = pointToSegmentDist(
          q.baseX,
          q.baseY,
          padPt.x,
          padPt.y,
          target.baseX,
          target.baseY
        );
        if (segDist < planetOuterRadius(q) + 26) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const launchSpeed = clamp(500 + dist * 0.92, 680, 1220);
      springs.push({
        id: nextId++,
        planetId: host.id,
        angle: padAngle,
        x: padPt.x,
        y: padPt.y,
        nx: padPt.nx,
        ny: padPt.ny,
        targetX: target.baseX,
        targetY: target.baseY,
        launchDirX: launchDir.x,
        launchDirY: launchDir.y,
        launchSpeed,
        color,
        compressAnim: 0,
      });
      markSafe(host.id, padAngle);
      return true;
    }

    return false;
  };

  const scaleHp = (base: number): number => Math.max(1, Math.round(base));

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
    clamp(base / stageDiff.enemyFireRateMult, 1.55, 5.2);

  const earlyMoveMult =
    clampedSector === 0 && clampedStage === 0
      ? 0.78
      : clampedSector === 0 && clampedStage === 1
        ? 0.88
        : 1.0;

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
    let baseHp = 58 * stageDiff.enemyHpMult * eliteNodeMult;
    let shieldHp = 0;
    let fireTimer = 1.4 + rng() * 1.4;
    let fireInterval = scaleFireInterval(3.0);
    let rewardDiamonds = 1;

    switch (kind) {
      case 'crystal':
        radius = 16;
        altitude = 15;
        baseHp = 68 * stageDiff.enemyHpMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 2;
        break;
      case 'crawler':
        radius = 13;
        altitude = 13;
        dir = rng() < 0.5 ? 1 : -1;
        speed = (0.85 + rng() * 0.3 + clampedSector * 0.1) * earlyMoveMult;
        baseHp = 58 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 1;
        break;
      case 'spitter':
        radius = 14;
        altitude = 14;
        baseHp = 64 * stageDiff.enemyHpMult * eliteNodeMult;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 1;
        break;
      case 'laser_tower':
        radius = 15;
        altitude = 15;
        baseHp = 78 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.7 + rng() * 1.4;
        fireInterval = scaleFireInterval(3.9);
        rewardDiamonds = 1;
        break;
      case 'sniper_bee':
        radius = 13;
        altitude = 76;
        baseHp = 52 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.6 + rng() * 1.2;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 1;
        break;
      case 'ice_beetle':
        radius = 15;
        altitude = 15;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.65 + clampedSector * 0.08;
        baseHp = 82 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 1;
        break;
      case 'frost_cannon':
        radius = 15;
        altitude = 15;
        baseHp = 72 * stageDiff.enemyHpMult * eliteNodeMult;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 1;
        break;
      case 'bomber':
        radius = 15;
        altitude = 15;
        baseHp = 74 * stageDiff.enemyHpMult * eliteNodeMult;
        fireInterval = scaleFireInterval(3.3);
        rewardDiamonds = 1;
        break;
      case 'gravity_jelly':
        radius = 16;
        altitude = 82;
        baseHp = 70 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.8 + rng() * 1.2;
        fireInterval = scaleFireInterval(3.4);
        rewardDiamonds = 1;
        break;
      case 'spark_bug':
        radius = 13;
        altitude = 13;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 1.05 + clampedSector * 0.1;
        baseHp = 48 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 1;
        break;
      case 'turret':
        radius = 15;
        altitude = 15;
        baseHp = 76 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.5 + rng() * 1.3;
        fireInterval = scaleFireInterval(3.5);
        rewardDiamonds = 1;
        break;
      case 'repair_bee':
        radius = 13;
        altitude = 78;
        baseHp = 56 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.5 + rng() * 1.0;
        fireInterval = scaleFireInterval(2.6);
        rewardDiamonds = 1;
        break;
      case 'phase_worm':
        radius = 15;
        altitude = 15;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.78;
        baseHp = 80 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.8 + rng() * 1.2;
        fireInterval = scaleFireInterval(3.0);
        rewardDiamonds = 1;
        break;
      case 'shadow_blink':
        radius = 14;
        altitude = 14;
        baseHp = 72 * stageDiff.enemyHpMult * eliteNodeMult;
        fireTimer = 1.6 + rng() * 1.2;
        fireInterval = scaleFireInterval(2.7);
        rewardDiamonds = 1;
        break;
      case 'elite_slime':
        radius = 21;
        altitude = 21;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.92;
        baseHp = 205 * stageDiff.enemyHpMult;
        fireTimer = 1.6;
        fireInterval = scaleFireInterval(2.7);
        rewardDiamonds = 3;
        break;
      case 'elite_frost_tower':
        radius = 22;
        altitude = 22;
        baseHp = 225 * stageDiff.enemyHpMult;
        fireTimer = 1.9;
        fireInterval = scaleFireInterval(4.2);
        rewardDiamonds = 3;
        break;
      case 'elite_shield_captain':
        radius = 22;
        altitude = 22;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.76;
        baseHp = 235 * stageDiff.enemyHpMult;
        shieldHp = Math.round(55 * stageDiff.enemyHpMult);
        fireTimer = 1.8;
        fireInterval = scaleFireInterval(3.1);
        rewardDiamonds = 4;
        break;
      case 'elite_roller_mech':
        radius = 22;
        altitude = 22;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 1.1;
        baseHp = 245 * stageDiff.enemyHpMult;
        fireTimer = 2.0;
        fireInterval = scaleFireInterval(3.4);
        rewardDiamonds = 4;
        break;
      case 'elite_missile_carrier':
        radius = 23;
        altitude = 88;
        baseHp = 240 * stageDiff.enemyHpMult;
        shieldHp = Math.round(55 * stageDiff.enemyHpMult);
        fireTimer = 1.8;
        fireInterval = scaleFireInterval(3.2);
        rewardDiamonds = 4;
        break;
      case 'elite_twin_oracle':
        radius = 20;
        altitude = 20;
        dir = 1;
        speed = 0.78;
        baseHp = 200 * stageDiff.enemyHpMult;
        fireTimer = 2.0;
        fireInterval = scaleFireInterval(3.2);
        rewardDiamonds = 3;
        break;
    }

    if (fireInterval < 90) {
      fireTimer = Math.min(fireTimer, fireInterval);
    }

    const pt = pointOnPlanetAtAngle(p, ang, altitude);
    const hp = scaleHp(baseHp);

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
  let layoutName = '星域首领竞技场';
  let stageTitle: string;

  if (nodeKind === 'boss') {
    // ===== 6 GRAND BESPOKE BOSS ARENAS (with Macro cover planets + 2 wide-orbit moons) =====
    const cfg = selectBossConfig(clampedSector, rng, forcedBossId);
    const bossHpMult = stageDiff.bossHpMult;
    const bossPlanet = makePlanet(0, 0, 'monster', true, 'macro');
    bossPlanet.radius = 100;
    bossPlanet.halfW = 100;
    bossPlanet.halfH = 100;
    bossPlanet.gravityRadius = 360;
    planets.push(bossPlanet);

    const ringPlanets: Planet[] = [];
    const outerDist = cfg.id === 'prism_weaver' ? 435 : 425;

    type RingSpec = {
      kind: PlanetKind;
      r: number;
      spin?: number;
      moltenOffset?: number;
      phaseOffset?: number;
    };

    let spec: RingSpec[];
    let moonKind: PlanetKind = 'orbiting';
    let moonSpeed = 0.5;

    if (cfg.id === 'glutton_prime') {
      // Glutton Prime: sturdy macro anchors & bounce pads + 2 bounce moons to escape gravity suction
      spec = [
        { kind: 'start', r: 60 },
        { kind: 'normal', r: 96 },
        { kind: 'bounce', r: 58 },
        { kind: 'normal', r: 96 },
        { kind: 'bounce', r: 58 },
      ];
      moonKind = 'bounce';
      moonSpeed = 0.48;
    } else if (cfg.id === 'frost_whale') {
      // Frost Whale: icy macro cover + crumble platforms + 2 orbiting moons
      spec = [
        { kind: 'start', r: 60 },
        { kind: 'crumble', r: 56 },
        { kind: 'ice', r: 96 },
        { kind: 'ice', r: 60 },
        { kind: 'crumble', r: 56 },
        { kind: 'ice', r: 96 },
      ];
      moonKind = 'orbiting';
      moonSpeed = 0.5;
    } else if (cfg.id === 'forge_tyrant') {
      // Forge Tyrant: rotating slingshot planets, molten pulse, macro stationary cover + 2 shield moons
      spec = [
        { kind: 'start', r: 60 },
        { kind: 'rotating', spin: 0.82, r: 60 },
        { kind: 'normal', r: 96 },
        { kind: 'molten', r: 58, moltenOffset: 1.2 },
        { kind: 'rotating', spin: -0.82, r: 60 },
        { kind: 'normal', r: 96 },
      ];
      moonKind = 'orbiting';
      moonSpeed = 0.54;
    } else if (cfg.id === 'twin_seraphs') {
      // Twin Seraphs: rotating & bounce outer ring planets + 2 bounce moons for vaulting over the rotating tether beam
      spec = [
        { kind: 'start', r: 60 },
        { kind: 'rotating', spin: 0.85, r: 60 },
        { kind: 'bounce', r: 62 },
        { kind: 'normal', r: 96 },
        { kind: 'bounce', r: 62 },
        { kind: 'rotating', spin: -0.85, r: 60 },
      ];
      moonKind = 'bounce';
      moonSpeed = 0.52;
    } else if (cfg.id === 'prism_weaver') {
      // Prism Weaver: 3 stationary mirror/macro cover planets + bounce flanks to weave through rose-curve & laser lattice
      spec = [
        { kind: 'start', r: 60 },
        { kind: 'normal', r: 96 },
        { kind: 'bounce', r: 58 },
        { kind: 'normal', r: 98 },
        { kind: 'bounce', r: 58 },
        { kind: 'normal', r: 96 },
      ];
      moonKind = 'orbiting';
      moonSpeed = 0.44;
    } else {
      // Void God: phase-blinking outer platforms + dual macro singularity anchors + 2 fast moons
      spec = [
        { kind: 'start', r: 60 },
        { kind: 'phase', r: 56, phaseOffset: 0 },
        { kind: 'singularity', r: 98 },
        { kind: 'phase', r: 56, phaseOffset: 2.0 },
        { kind: 'phase', r: 56, phaseOffset: 4.0 },
        { kind: 'singularity', r: 98 },
      ];
      moonKind = 'orbiting';
      moonSpeed = 0.56;
    }

    for (let i = 0; i < spec.length; i++) {
      const a = (i / spec.length) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * outerDist;
      const py = Math.sin(a) * outerDist;
      const p = makePlanet(px, py, spec[i].kind, true, spec[i].r >= 95 ? 'macro' : 'medium');
      p.radius = spec[i].r;
      p.halfW = spec[i].r;
      p.halfH = spec[i].r;
      p.spinSpeed = spec[i].spin ?? 0;
      p.gravityRadius = computeGravityRadius(p);
      if (spec[i].moltenOffset !== undefined) p.moltenTimer = spec[i].moltenOffset;
      if (spec[i].phaseOffset !== undefined) p.phaseTimer = spec[i].phaseOffset;
      planets.push(p);
      ringPlanets.push(p);
      markSafe(p.id, Math.atan2(-py, -px));
      if (i === 0) markSafe(p.id, -Math.PI / 2);
    }
    planets.push(makeOrbitingMoon(bossPlanet, 232, 32, moonSpeed, 0, moonKind));
    planets.push(makeOrbitingMoon(bossPlanet, 232, 32, moonSpeed, Math.PI, moonKind));

    // Strict Boss Portal rule: 0 on Sector 0 & 1; on Sector 2 & 3, 1 pair ONLY between eligible stationary macro planets!
    if (clampedSector >= 2) {
      const eligibleRing = ringPlanets
        .slice(1)
        .filter((p) => isPortalEligiblePlanet(p) && p.radius >= 95);
      if (eligibleRing.length >= 2) {
        addPortalPair(eligibleRing[0], eligibleRing[eligibleRing.length - 1], 1, '#00f5d4');
      }
    }

    // Spawn progressive biome support enemies ONLY on outer ring planets (NEVER on start planet OR central bossPlanet!)
    const supportCandidates = ringPlanets.slice(1);
    shuffleInPlace(supportCandidates);
    const supportCount = clamp(
      Math.round((3.4 + clampedSector * 0.7) * stageDiff.enemyCountScale),
      2,
      6
    );
    const firstBossSupportAngleByPlanet = new Map<number, number>();
    const firstBossSupportKindByPlanet = new Map<number, EnemyKind>();
    for (let s = 0; s < supportCount; s++) {
      const rp = supportCandidates[s % supportCandidates.length];
      if (rp.id === bossPlanet.id) continue;
      const unstableSurface = rp.kind === 'crumble' || rp.kind === 'phase';
      const existingAng = firstBossSupportAngleByPlanet.get(rp.id);
      const existingKind = firstBossSupportKindByPlanet.get(rp.id);
      const outwardAng = Math.atan2(rp.baseY, rp.baseX);
      let sKind: EnemyKind;
      let spawnAng: number;
      if (existingAng !== undefined && existingKind !== undefined) {
        sKind = pickComplementaryEnemy(clampedSector, clampedStage, existingKind, unstableSurface, rng);
        // Keep second enemy on the outer hemisphere away from bossPlanet
        spawnAng = outwardAng + (angleDiff(outwardAng, existingAng) >= 0 ? -1 : 1) * (0.95 + rng() * 0.35);
      } else {
        sKind = unstableSurface
          ? clampedSector === 3
            ? 'phase_worm'
            : 'crawler'
          : pickBiomeNormalEnemy(clampedSector, clampedStage, true, rng);
        spawnAng = outwardAng + (rng() - 0.5) * 0.7;
        firstBossSupportAngleByPlanet.set(rp.id, spawnAng);
        firstBossSupportKindByPlanet.set(rp.id, sKind);
      }
      const created = createEnemy(rp, sKind, spawnAng, 1);
      // Double-guard: ensure no enemy is on or close to bossPlanet
      if (
        created.planetId !== bossPlanet.id &&
        Math.hypot(created.homeX - bossPlanet.baseX, created.homeY - bossPlanet.baseY) >
          planetOuterRadius(bossPlanet) + 150
      ) {
        enemies.push(created);
      }
    }

    // Place 2 Explosive Plasma Barrels on outer ring planets (never on start planet or boss planet!)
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

    // Add 2 MP orbs (value 14) across outer ring planets (0 ambient diamonds on Boss!)
    for (let i = 1; i < ringPlanets.length; i++) {
      const p = ringPlanets[i];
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
          value: 14,
        });
      }
    }

    // Boss Parasitic Cores (scaled by stageDiff.bossHpMult)
    const cores: MonsterCore[] = [];
    for (let c = 0; c < cfg.coreCount; c++) {
      const ca = (c / cfg.coreCount) * Math.PI * 2;
      const dist = bossPlanet.radius + 48;
      const cHp = scaleHp(cfg.baseCoreHp * bossHpMult);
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

    const bossMaxHp = scaleHp(cfg.baseHp * bossHpMult);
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
      bossSubAngle: 0,
      vulnerable: false,
      fed: false,
    };

    stageTitle = `${stageCode} · BOSS ${cfg.name}`;
  } else {
    // ===== BIG 360° MULTI-BRANCH EXPLORATION STAR-CLUSTER + LONG ZERO-G CORRIDOR (5 LAYOUT TEMPLATES) =====
    const layoutIdx = Math.floor(rng() * LAYOUT_TEMPLATE_IDS.length);
    const layoutId: LayoutTemplateId = LAYOUT_TEMPLATE_IDS[layoutIdx];
    layoutName = LAYOUT_NAMES[layoutId];
    stageTitle = `${stageCode} · ${biomeName}（${layoutName}）`;

    // 360° compass orientation (vertical template goes straight Up or Down)
    const compassHeading =
      layoutId === 'vertical_star_well'
        ? (rng() < 0.5 ? -Math.PI / 2 : Math.PI / 2) + (rng() - 0.5) * 0.16
        : Math.floor(rng() * 8) * (Math.PI / 4) + (rng() - 0.5) * 0.28;

    const startPlanet = makePlanet(0, 0, 'start', true, 'medium');
    startPlanet.radius = 62;
    startPlanet.halfW = 62;
    startPlanet.halfH = 62;
    startPlanet.gravityRadius = computeGravityRadius(startPlanet);
    planets.push(startPlanet);
    markSafe(startPlanet.id, -Math.PI / 2);

    const orbitingMoons: Planet[] = [];
    const mainRoute: Planet[] = [startPlanet];
    const wings: WingRecord[] = [];
    const orbitalHubIds = new Set<number>();
    const corridorPlanetIds = new Set<number>();
    const branchHopDepth = new Map<number, number>([[startPlanet.id, 0]]);
    let corridorChain: Planet[] = [];

    const countStaticPlanets = (): number => planets.filter((p) => p.orbitParentId === null).length;

    const pickBiomePlanetKind = (
      preferCalm = false,
      preferSlingshot = false,
      allowUnstable = true
    ): PlanetKind => {
      if (preferCalm) {
        if (clampedSector === 1 && rng() < 0.35) return 'ice';
        if (clampedSector === 3 && rng() < 0.35) return 'singularity';
        return 'normal';
      }
      if (preferSlingshot) {
        const sRoll = rng();
        if (sRoll < 0.42) return 'rotating';
        if (sRoll < 0.74) return 'bounce';
        return 'conveyor';
      }

      const roll = rng();
      if (clampedSector === 0) {
        // Gentle terrain ramp in Sector 1: 1-1 & 1-2 favor friendly normal/bounce/rotating planets
        if (clampedStage === 0) {
          if (roll < 0.26) return 'bounce';
          if (roll < 0.44) return 'rotating';
          if (allowUnstable && roll < 0.48) return 'crumble';
          return 'normal';
        }
        if (clampedStage === 1) {
          if (roll < 0.24) return 'bounce';
          if (roll < 0.42) return 'rotating';
          if (roll < 0.54) return 'conveyor';
          if (allowUnstable && roll < 0.62) return 'crumble';
          return 'normal';
        }
        if (roll < 0.22) return 'bounce';
        if (allowUnstable && roll < 0.36) return 'crumble';
        if (roll < 0.55) return 'rotating';
        if (roll < 0.73) return 'conveyor';
        return 'normal';
      }
      if (clampedSector === 1) {
        const crumbleCutoff = clampedStage === 0 ? 0.38 : 0.48;
        if (roll < 0.28) return 'ice';
        if (allowUnstable && roll < crumbleCutoff) return 'crumble';
        if (roll < 0.65) return 'conveyor';
        if (roll < 0.78) return 'rotating';
        if (roll < 0.88) return 'bounce';
        return 'normal';
      }
      if (clampedSector === 2) {
        const moltenCutoff = clampedStage === 0 ? 0.42 : 0.5;
        if (roll < 0.28) return 'rotating';
        if (allowUnstable && roll < moltenCutoff) return 'molten';
        if (roll < 0.68) return 'conveyor';
        if (allowUnstable && roll < 0.8) return 'crumble';
        if (roll < 0.9) return 'bounce';
        return 'normal';
      }
      // Sector 3: Void Abyss
      const phaseCutoff = clampedStage === 0 ? 0.18 : 0.24;
      if (allowUnstable && roll < phaseCutoff) return 'phase';
      if (roll < 0.48) return 'singularity';
      if (roll < 0.64) return 'conveyor';
      if (roll < 0.78) return 'rotating';
      if (allowUnstable && roll < 0.88) return 'crumble';
      return 'normal';
    };

    const getStepGapRange = (
      parent: Planet,
      parentHasMoons: boolean,
      candHasMoons: boolean
    ): [number, number] => {
      if (parentHasMoons || candHasMoons) return [88, 112];
      if (parent.kind === 'bounce' || parent.kind === 'rotating') return [110, 142];
      return [98, 132];
    };

    // Places a new planet jump-reachable from `parent` with zero overlaps & >=138px non-adjacent clearance
    const placeLinkedPlanet = (
      parent: Planet,
      desiredAngle: number,
      opts: {
        kind: PlanetKind;
        sizeTier?: 'medium' | 'macro';
        forceCircle?: boolean;
        isBranch?: boolean;
        angleJitter?: number;
        attachMoons?: boolean;
        minOtherClearance?: number;
        customGapRange?: [number, number];
        lowGravity?: boolean;
      }
    ): Planet | null => {
      const sizeTier = opts.sizeTier ?? 'medium';
      const attachMoons = !!opts.attachMoons;
      const forceCircle = !!opts.forceCircle || attachMoons;
      const jitter = opts.angleJitter ?? 0.42;
      const minOtherClearance = Math.max(138, opts.minOtherClearance ?? 142);

      const parentHasMoons = orbitingMoons.some((m) => m.orbitParentId === parent.id);
      const parentSweptR = sweptRadiusForPlanet(parent);
      const [minGap, maxGap] =
        opts.customGapRange && !parentHasMoons && !attachMoons
          ? opts.customGapRange
          : getStepGapRange(parent, parentHasMoons, attachMoons);

      const tryCandidate = (cand: Planet, ang: number, gap: number, clearance: number): boolean => {
        const baseOuter = planetOuterRadius(cand);
        const moonR = attachMoons ? 31 + Math.round(rng() * 7) : 0;
        const orbitR = attachMoons ? Math.round(baseOuter + moonR + 82 + rng() * 14) : 0;
        const candSwept = attachMoons ? orbitR + moonR : baseOuter;

        const dist = parentSweptR + candSwept + gap;
        const cx = parent.baseX + Math.cos(ang) * dist;
        const cy = parent.baseY + Math.sin(ang) * dist;

        if (!overlapsExisting(cx, cy, candSwept, clearance, parent.id)) {
          cand.x = cx;
          cand.y = cy;
          cand.baseX = cx;
          cand.baseY = cy;
          cand.prevX = cx;
          cand.prevY = cy;
          cand.isBranch = !!opts.isBranch;
          if (opts.lowGravity) {
            cand.gravityStrength = 920 + Math.round(rng() * 100);
            cand.gravityRadius = Math.round(planetOuterRadius(cand) + 178);
          }
          planets.push(cand);

          if (attachMoons && canPlaceOrbitingMoon(cand, orbitR, moonR, 58)) {
            const speed = (rng() < 0.5 ? 1 : -1) * (0.42 + rng() * 0.14);
            const startAng = rng() * Math.PI * 2;
            const moonA = makeOrbitingMoon(cand, orbitR, moonR, speed, startAng, 'orbiting');
            const moonB = makeOrbitingMoon(
              cand,
              orbitR,
              moonR,
              speed,
              startAng + Math.PI,
              'orbiting'
            );
            planets.push(moonA, moonB);
            orbitingMoons.push(moonA, moonB);
            orbitalHubIds.add(cand.id);
          }

          const dirToChild = Math.atan2(cand.baseY - parent.baseY, cand.baseX - parent.baseX);
          markSafe(parent.id, dirToChild - parent.rotation);
          markSafe(cand.id, dirToChild + Math.PI - cand.rotation);
          return true;
        }
        return false;
      };

      // Phase 1: Randomized tries near desiredAngle
      for (let attempt = 0; attempt < 36; attempt++) {
        const spread = attempt < 18 ? jitter : Math.min(1.25, jitter + 0.55);
        const ang = desiredAngle + (rng() - 0.5) * 2 * spread;
        const gap = minGap + rng() * (maxGap - minGap);
        const cand = makePlanet(0, 0, opts.kind, forceCircle, sizeTier);
        if (tryCandidate(cand, ang, gap, minOtherClearance)) return cand;
      }

      // Phase 2: Deterministic angular fan sweep around desiredAngle
      const fallbackCand = makePlanet(0, 0, opts.kind, true, sizeTier);
      const midGap = (minGap + maxGap) * 0.5;
      for (let step = 0; step < 36; step++) {
        const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 18);
        const ang = desiredAngle + offset;
        if (tryCandidate(fallbackCand, ang, midGap, Math.max(138, minOtherClearance - 4))) {
          return fallbackCand;
        }
      }

      return null;
    };

    const buildWing = (
      anchor: Planet,
      wingDir: number,
      length: number,
      config: {
        endMacro?: boolean;
        preferCalmEnd?: boolean;
        preferSlingshot?: boolean;
        curvePerStep?: number;
        attachMoonsAt?: number;
      } = {}
    ): WingRecord => {
      const created: Planet[] = [];
      let cur = anchor;
      let dir = wingDir;
      // Gentle default curve opens clean direct flight lines for Fast-Return SpringPads
      const defaultCurve = config.curvePerStep ?? (rng() < 0.5 ? 1 : -1) * (0.16 + rng() * 0.1);
      for (let i = 0; i < length; i++) {
        if (countStaticPlanets() >= 22) break;
        const isTip = i === length - 1;
        const makeMacro = !!config.endMacro && isTip;
        const calm = makeMacro || (!!config.preferCalmEnd && isTip);
        const kind = pickBiomePlanetKind(calm, !!config.preferSlingshot && !isTip, !makeMacro);
        const placed = placeLinkedPlanet(cur, dir, {
          kind,
          sizeTier: makeMacro ? 'macro' : 'medium',
          forceCircle: makeMacro,
          isBranch: true,
          angleJitter: 0.34,
          attachMoons: config.attachMoonsAt === i,
        });
        if (!placed) break;
        created.push(placed);
        cur = placed;
        dir += defaultCurve + (rng() - 0.5) * 0.18;
      }
      const record: WingRecord = { direction: wingDir, anchor, planets: created };
      if (created.length > 0) wings.push(record);
      return record;
    };

    // Dedicated Long Zero-G / Gravity Corridor (5-6 chained planets with wider airy gaps 122..156px!)
    const buildZeroGCorridor = (
      anchor: Planet,
      startDir: number,
      length: number,
      config: {
        endIsMonster?: boolean;
        endMacro?: boolean;
        midMacroIdx?: number;
        isBranch?: boolean;
        curvePerStep?: number;
      } = {}
    ): Planet[] => {
      const created: Planet[] = [];
      let cur = anchor;
      let dir = startDir;
      const curve = config.curvePerStep ?? (rng() < 0.5 ? 1 : -1) * (0.09 + rng() * 0.06);

      for (let i = 0; i < length; i++) {
        const isLast = i === length - 1;
        if (!config.endIsMonster && countStaticPlanets() >= 22) break;
        const isMacro = (!!config.endMacro && isLast) || config.midMacroIdx === i;
        let kind: PlanetKind;
        let lowGrav = false;
        if (isLast && config.endIsMonster) {
          kind = 'monster';
        } else if (isMacro) {
          kind = pickBiomePlanetKind(true, false, false);
        } else {
          // Alternate stationary low-G launchpads, rotating slingshots, bounce & conveyor planets
          const slot = i % 4;
          if (slot === 0) {
            kind = 'normal';
            lowGrav = true;
          } else if (slot === 1) {
            kind = rng() < 0.55 ? 'rotating' : 'bounce';
          } else if (slot === 2) {
            kind = rng() < 0.48 ? 'conveyor' : 'normal';
            lowGrav = true;
          } else {
            kind = rng() < 0.52 ? 'bounce' : 'rotating';
          }
        }

        const placed = placeLinkedPlanet(cur, dir, {
          kind,
          sizeTier: isMacro ? 'macro' : 'medium',
          forceCircle: isLast || isMacro || kind === 'bounce' || kind === 'rotating',
          isBranch: !!config.isBranch,
          angleJitter: 0.18,
          customGapRange: [122, 156],
          minOtherClearance: 140,
          lowGravity: lowGrav,
        });
        if (!placed) break;
        created.push(placed);
        corridorPlanetIds.add(placed.id);
        cur = placed;
        dir += curve + (rng() - 0.5) * 0.1;
      }

      if (created.length > 0) {
        const fullChain = [anchor, ...created];
        if (fullChain.length > corridorChain.length) {
          corridorChain = fullChain;
        }
        if (config.isBranch) {
          wings.push({ direction: startDir, anchor, planets: created });
        }
      }
      return created;
    };

    // ===== BUILD SELECTED LAYOUT TEMPLATE (HUGE 30-38 static planets, 6-8 deep multi-hop branches & sub-forks + Zero-G corridor!) =====
    if (layoutId === 'zero_g_corridor') {
      // 1. 失重深空长廊: Sweeping 8-planet main Zero-G Gravity Highway + 5 deep multi-hop wings & nested sub-forks!
      const curveSign = rng() < 0.5 ? 1 : -1;
      const corridorMain = buildZeroGCorridor(startPlanet, compassHeading, 8, {
        endIsMonster: true,
        midMacroIdx: 3,
        isBranch: false,
        curvePerStep: curveSign * (0.08 + rng() * 0.04),
      });
      for (const cp of corridorMain) mainRoute.push(cp);

      // Deep Branch 1 (+78° off corridor step 1): 5 planets ending Macro + 3-planet sub-fork (reaches depth 5..6!)
      const a1 = mainRoute[Math.min(1, mainRoute.length - 2)];
      const w1 = buildWing(a1, compassHeading + curveSign * 1.38, 5, { endMacro: true });
      if (w1.planets.length >= 2) {
        buildWing(w1.planets[1], compassHeading + curveSign * 2.1, 3, { preferCalmEnd: true });
      }
      if (w1.planets.length >= 4) {
        buildWing(w1.planets[3], compassHeading + curveSign * 0.65, 2, { preferCalmEnd: true });
      }

      // Deep Branch 2 (-82° off corridor macro step 3): 5 planets calm end + 3-planet sub-fork
      const a2 = mainRoute[Math.min(3, mainRoute.length - 2)];
      const w2 = buildWing(a2, compassHeading - curveSign * 1.42, 5, { preferCalmEnd: true });
      if (w2.planets.length >= 2) {
        buildWing(w2.planets[1], compassHeading - curveSign * 2.15, 3, { preferCalmEnd: true });
      }

      // Deep Branch 3 (+84° off late corridor): 4 planets + 2-planet sub-fork
      const a3 = mainRoute[Math.min(5, mainRoute.length - 2)];
      const w3 = buildWing(a3, compassHeading + curveSign * 1.45, 4, { preferSlingshot: true, preferCalmEnd: true });
      if (w3.planets.length >= 2) {
        buildWing(w3.planets[1], compassHeading + curveSign * 0.72, 2, { preferCalmEnd: true });
      }

      // Deep Branch 4 (-85° off late-mid corridor): 4 planets
      const a4 = mainRoute[Math.min(4, mainRoute.length - 2)];
      buildWing(a4, compassHeading - curveSign * 1.32, 4, { preferCalmEnd: true });

      // Deep Branch 5 (rear-diagonal off startPlanet): 4 planets
      buildWing(startPlanet, compassHeading + Math.PI - curveSign * 0.55, 4, { preferCalmEnd: true });
    } else if (layoutId === 'cross_nebula') {
      // 2. 巨星十字星团: Start -> Central Macro Hub -> Long 6-step Forward Arm + 6-planet Zero-G Corridor Wing + 4 deep wings & sub-forks!
      const centralHub = placeLinkedPlanet(startPlanet, compassHeading, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        angleJitter: 0.16,
      });
      if (centralHub) mainRoute.push(centralHub);
      const hub = centralHub ?? startPlanet;

      // Forward main arm (6 steps ending in Monster, with 2nd mid Macro hub)
      let cur = hub;
      let curDir = compassHeading;
      for (let s = 0; s < 6; s++) {
        const isLast = s === 5;
        const isMidMacro = s === 2;
        const kind: PlanetKind = isLast
          ? 'monster'
          : pickBiomePlanetKind(isMidMacro, false, !isMidMacro);
        const nextP = placeLinkedPlanet(cur, curDir, {
          kind,
          sizeTier: isMidMacro ? 'macro' : 'medium',
          forceCircle: isLast || isMidMacro,
          angleJitter: 0.25,
        });
        if (!nextP) break;
        mainRoute.push(nextP);
        cur = nextP;
        curDir += (rng() - 0.5) * 0.2;
      }

      // Deep Wing 1 (+90° off hub): 6-planet Long Zero-G Corridor ending in Macro Stronghold + 2 nested sub-forks!
      const zSide = rng() < 0.5 ? 1 : -1;
      const zWing = buildZeroGCorridor(hub, compassHeading + zSide * (Math.PI / 2), 6, {
        endMacro: true,
        isBranch: true,
        curvePerStep: zSide * 0.08,
      });
      if (zWing.length >= 3) {
        buildWing(zWing[2], compassHeading + zSide * 0.72, 3, { preferCalmEnd: true });
      }
      if (zWing.length >= 4) {
        buildWing(zWing[3], compassHeading + zSide * 2.25, 2, { preferCalmEnd: true });
      }

      // Deep Wing 2 (-90° off hub): 5 planets + 3-planet sub-fork
      const w2 = buildWing(hub, compassHeading - zSide * (Math.PI / 2), 5, { preferCalmEnd: true });
      if (w2.planets.length >= 2) {
        buildWing(w2.planets[1], compassHeading - zSide * 2.25, 3, { preferCalmEnd: true });
      }

      // Deep Wing 3 (rear-diagonal off startPlanet): 4 planets + 2-planet sub-fork
      const w3 = buildWing(startPlanet, compassHeading + Math.PI - zSide * 0.55, 4, { preferCalmEnd: true });
      if (w3.planets.length >= 2) {
        buildWing(w3.planets[1], compassHeading + Math.PI + zSide * 0.55, 2, { preferCalmEnd: true });
      }

      // Deep Wing 4 (diagonal off forward mid-Macro): 4 planets
      const midArm = mainRoute[Math.min(4, mainRoute.length - 2)];
      buildWing(midArm, compassHeading - zSide * 1.18, 4, { preferCalmEnd: true, preferSlingshot: true });
      // Deep Wing 5 (opposite side off forward mid-Macro): 3 planets
      buildWing(midArm, compassHeading + zSide * 1.15, 3, { preferCalmEnd: true });
    } else if (layoutId === 'slingshot_corridor') {
      // 3. 引力弹弓长廊: Sweeping 8-planet Zero-G Slingshot Arc + 5 deep lateral branches & sub-forks!
      const curveSign = rng() < 0.5 ? 1 : -1;
      const arcMain = buildZeroGCorridor(startPlanet, compassHeading, 8, {
        endIsMonster: true,
        midMacroIdx: 3,
        isBranch: false,
        curvePerStep: curveSign * (0.14 + rng() * 0.06),
      });
      for (const ap of arcMain) mainRoute.push(ap);

      // 5 Deep lateral exploration wings + nested sub-forks
      const anchorA = mainRoute[Math.min(2, mainRoute.length - 2)];
      const dirA = compassHeading + curveSign * Math.PI * 0.56;
      const wA = buildWing(anchorA, dirA, 5, { endMacro: true });
      if (wA.planets.length >= 2) {
        buildWing(wA.planets[1], dirA + curveSign * 0.78, 3, { preferCalmEnd: true });
      }

      const anchorB = mainRoute[Math.min(3, mainRoute.length - 2)];
      const dirB = compassHeading - curveSign * Math.PI * 0.52;
      const wB = buildWing(anchorB, dirB, 5, { preferCalmEnd: true });
      if (wB.planets.length >= 2) {
        buildWing(wB.planets[1], dirB - curveSign * 0.68, 3, { preferCalmEnd: true });
      }

      const anchorC = mainRoute[Math.min(5, mainRoute.length - 2)];
      const dirC = compassHeading + curveSign * 2.05;
      const wC = buildWing(anchorC, dirC, 4, { preferCalmEnd: true, preferSlingshot: true });
      if (wC.planets.length >= 2) {
        buildWing(wC.planets[1], dirC - curveSign * 0.72, 2, { preferCalmEnd: true });
      }

      const anchorD = mainRoute[Math.min(4, mainRoute.length - 2)];
      buildWing(anchorD, compassHeading - curveSign * 1.48, 4, { preferCalmEnd: true });

      buildWing(startPlanet, compassHeading + Math.PI - curveSign * 0.5, 4, { preferCalmEnd: true });
    } else if (layoutId === 'orbital_hub_ring') {
      // 4. 星环公转枢纽: Dual Macro Orbital Hubs + 6-planet Zero-G Corridor Spoke + 5 deep spokes & sub-forks!
      const hub1 = placeLinkedPlanet(startPlanet, compassHeading, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        attachMoons: true,
        angleJitter: 0.16,
      });
      if (hub1) mainRoute.push(hub1);
      const primaryHub = hub1 ?? startPlanet;

      const midBridge1 = placeLinkedPlanet(primaryHub, compassHeading, {
        kind: pickBiomePlanetKind(false, false, true),
        sizeTier: 'medium',
        angleJitter: 0.22,
      });
      if (midBridge1) mainRoute.push(midBridge1);

      const midBridge2 = placeLinkedPlanet(midBridge1 ?? primaryHub, compassHeading + (rng() - 0.5) * 0.24, {
        kind: pickBiomePlanetKind(false, true, true),
        sizeTier: 'medium',
        angleJitter: 0.24,
      });
      if (midBridge2) mainRoute.push(midBridge2);

      const hub2 = placeLinkedPlanet(midBridge2 ?? primaryHub, compassHeading + (rng() - 0.5) * 0.28, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        attachMoons: true,
        angleJitter: 0.22,
      });
      if (hub2) mainRoute.push(hub2);

      const preMonster1 = placeLinkedPlanet(hub2 ?? mainRoute[mainRoute.length - 1], compassHeading, {
        kind: pickBiomePlanetKind(false, false, true),
        sizeTier: 'medium',
        angleJitter: 0.28,
      });
      if (preMonster1) mainRoute.push(preMonster1);

      const preMonster2 = placeLinkedPlanet(preMonster1 ?? mainRoute[mainRoute.length - 1], compassHeading, {
        kind: pickBiomePlanetKind(false, false, true),
        sizeTier: 'medium',
        angleJitter: 0.28,
      });
      if (preMonster2) mainRoute.push(preMonster2);

      const monsterP = placeLinkedPlanet(mainRoute[mainRoute.length - 1], compassHeading, {
        kind: 'monster',
        sizeTier: 'medium',
        forceCircle: true,
        angleJitter: 0.32,
      });
      if (monsterP) mainRoute.push(monsterP);

      const zSide = rng() < 0.5 ? 1 : -1;
      // Spoke 1 (+100° off primaryHub): 6-planet Zero-G Corridor ending in Macro Stronghold + 2 sub-forks
      const zSpoke = buildZeroGCorridor(primaryHub, compassHeading + zSide * 1.75, 6, {
        endMacro: true,
        isBranch: true,
        curvePerStep: zSide * 0.07,
      });
      if (zSpoke.length >= 3) {
        buildWing(zSpoke[2], compassHeading + zSide * 0.9, 3, { preferCalmEnd: true });
      }
      if (zSpoke.length >= 4) {
        buildWing(zSpoke[3], compassHeading + zSide * 2.4, 2, { preferCalmEnd: true });
      }

      // Spoke 2 (-100° off primaryHub): 5 planets + 3-planet sub-fork
      const s2 = buildWing(primaryHub, compassHeading - zSide * 1.75, 5, { preferCalmEnd: true });
      if (s2.planets.length >= 2) {
        buildWing(s2.planets[1], compassHeading - zSide * 2.45, 3, { preferCalmEnd: true });
      }

      // Spoke 3 (off hub2, opposite side): 4 planets + 2-planet sub-fork
      const s3 = buildWing(hub2 ?? primaryHub, compassHeading - zSide * 1.4, 4, { preferCalmEnd: true });
      if (s3.planets.length >= 2) {
        buildWing(s3.planets[1], compassHeading - zSide * 0.65, 2, { preferCalmEnd: true });
      }

      // Spoke 4 (off hub2, same side): 4 planets
      buildWing(hub2 ?? primaryHub, compassHeading + zSide * 1.38, 4, { preferCalmEnd: true, preferSlingshot: true });

      // Spoke 5 (rear-diagonal off startPlanet): 4 planets
      buildWing(startPlanet, compassHeading + Math.PI + zSide * 0.55, 4, { preferCalmEnd: true });
    } else {
      // 5. 立体星井: Tall 8-tier Vertical Shaft + 6-planet Horizontal Zero-G Skyway + 4 deep shelves & sub-forks!
      let cur = startPlanet;
      const vertDir = compassHeading; // ~ -PI/2 (up) or +PI/2 (down)
      const spineSteps = 8;

      for (let s = 1; s <= spineSteps; s++) {
        const isLast = s === spineSteps;
        const isMacroTier = s === 2 || s === 5;
        const zig = (s % 2 === 0 ? 1 : -1) * (0.12 + rng() * 0.08);
        const kind: PlanetKind = isLast
          ? 'monster'
          : isMacroTier
            ? pickBiomePlanetKind(true, false, false)
            : pickBiomePlanetKind(false, s === 4 && rng() < 0.65, true);
        const nextP = placeLinkedPlanet(cur, vertDir + zig, {
          kind,
          sizeTier: isMacroTier ? 'macro' : 'medium',
          forceCircle: isLast || isMacroTier,
          angleJitter: 0.16,
        });
        if (!nextP) break;
        mainRoute.push(nextP);
        cur = nextP;
      }

      const firstSide = rng() < 0.5 ? 0 : Math.PI;
      const otherSide = firstSide === 0 ? Math.PI : 0;

      // Shelf 1 (off Tier 2 Macro): 6-planet Horizontal Zero-G Skyway Corridor + 2 sub-forks!
      const tier2 = mainRoute[Math.min(2, mainRoute.length - 2)];
      const zShelf = buildZeroGCorridor(tier2, otherSide, 6, {
        endMacro: true,
        isBranch: true,
        curvePerStep: (vertDir > 0 ? 1 : -1) * (otherSide === 0 ? 0.05 : -0.05),
      });
      if (zShelf.length >= 3) {
        buildWing(zShelf[2], vertDir, 3, { preferCalmEnd: true });
      }
      if (zShelf.length >= 4) {
        buildWing(zShelf[3], vertDir + Math.PI, 2, { preferCalmEnd: true });
      }

      // Shelf 2 (off Tier 1, opposite side): 4 planets + 2-planet sub-fork
      const tier1 = mainRoute[Math.min(1, mainRoute.length - 2)];
      const s2 = buildWing(tier1, firstSide, 4, { preferCalmEnd: true });
      if (s2.planets.length >= 2) {
        buildWing(s2.planets[1], vertDir + Math.PI + (firstSide === 0 ? 0.35 : -0.35), 2, { preferCalmEnd: true });
      }

      // Shelf 3 (off Tier 4/5, firstSide): 5 planets + 3-planet sub-fork
      const tier4 = mainRoute[Math.min(4, mainRoute.length - 2)];
      const s3 = buildWing(tier4, firstSide, 5, { preferCalmEnd: true });
      if (s3.planets.length >= 2) {
        buildWing(s3.planets[1], vertDir + (firstSide === 0 ? 0.45 : -0.45), 3, { preferCalmEnd: true });
      }

      // Shelf 4 (off Tier 5/6, otherSide): 4 planets
      const tier5 = mainRoute[Math.min(5, mainRoute.length - 2)];
      buildWing(tier5, otherSide, 4, { preferCalmEnd: true, preferSlingshot: true });

      // Shelf 5 (rear-diagonal off startPlanet): 4 planets
      buildWing(startPlanet, vertDir + Math.PI + (firstSide === 0 ? 0.5 : -0.5), 4, {
        preferCalmEnd: true,
      });
    }

    // Ensure mainRoute ends with a dedicated 'monster' planet
    if (mainRoute.length < 2 || mainRoute[mainRoute.length - 1].kind !== 'monster') {
      const last = mainRoute[mainRoute.length - 1];
      const appended = placeLinkedPlanet(last, compassHeading, {
        kind: 'monster',
        sizeTier: 'medium',
        forceCircle: true,
        angleJitter: 0.6,
      });
      if (appended) {
        mainRoute.push(appended);
      } else {
        last.kind = 'monster';
        last.spinSpeed = 0;
      }
    }

    // Top-up to guarantee HUGE rich 30..36 static planet clusters with deep multi-hop frontiers!
    const endPlanet = mainRoute[mainRoute.length - 1];
    const targetStaticCount = 30 + Math.floor(rng() * 7); // 30..36 static planets
    let topUpGuard = 0;
    while (countStaticPlanets() < targetStaticCount && topUpGuard < 96) {
      topUpGuard++;
      const hosts = planets.filter(
        (p) => p.orbitParentId === null && p.id !== endPlanet.id
      );
      // Prefer outer branch tips & distant nodes to extend deep multi-hop frontiers
      hosts.sort(
        (a, b) =>
          Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY) -
          Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY)
      );
      const poolSize = Math.min(hosts.length, 10);
      const host = hosts[Math.floor(rng() * poolSize)];
      if (!host) break;
      const outward = Math.atan2(host.baseY - startPlanet.baseY, host.baseX - startPlanet.baseX);
      const dir =
        host.id === startPlanet.id
          ? rng() * Math.PI * 2
          : outward + (rng() - 0.5) * 1.7;
      const placed = placeLinkedPlanet(host, dir, {
        kind: pickBiomePlanetKind(false, rng() < 0.35, true),
        sizeTier: 'medium',
        isBranch: true,
        angleJitter: 0.72,
        minOtherClearance: 136,
      });
      if (placed) {
        // Attach to an existing wing if extending its tip, else start a new sub-wing
        const parentWing = wings.find(
          (w) => w.planets.length > 0 && w.planets[w.planets.length - 1].id === host.id
        );
        if (parentWing) {
          parentWing.planets.push(placed);
        } else {
          wings.push({ direction: dir, anchor: host, planets: [placed] });
        }
      }
    }

    // Compute exact topological hop-depth off mainRoute for every static planet
    // (0 = mainRoute, 1..N = number of jumps off the main trunk to reach remote frontiers!)
    for (const mp of mainRoute) {
      branchHopDepth.set(mp.id, 0);
    }
    let depthChanged = true;
    let depthPasses = 0;
    while (depthChanged && depthPasses < 16) {
      depthChanged = false;
      depthPasses++;
      for (const w of wings) {
        const anchorDepth = branchHopDepth.get(w.anchor.id);
        if (anchorDepth === undefined) continue;
        for (let wi = 0; wi < w.planets.length; wi++) {
          const p = w.planets[wi];
          const candDepth = anchorDepth + wi + 1;
          const prev = branchHopDepth.get(p.id);
          if (prev === undefined || candDepth < prev) {
            branchHopDepth.set(p.id, candDepth);
            depthChanged = true;
          }
        }
      }
    }

    // Optional bonus orbiting moon on a spacious non-orbital-hub planet for extra richness
    if (orbitingMoons.length === 0) {
      const moonHosts = planets.filter(
        (p) =>
          p.orbitParentId === null &&
          p.id !== startPlanet.id &&
          p.id !== endPlanet.id &&
          p.kind !== 'crumble' &&
          p.kind !== 'phase'
      );
      shuffleInPlace(moonHosts);
      for (const mh of moonHosts) {
        const mR = 32 + Math.round(rng() * 6);
        const oR = Math.round(planetOuterRadius(mh) + mR + 82);
        if (canPlaceOrbitingMoon(mh, oR, mR, 62)) {
          const spd = (rng() < 0.5 ? 1 : -1) * (0.44 + rng() * 0.14);
          const ang = rng() * Math.PI * 2;
          const m = makeOrbitingMoon(mh, oR, mR, spd, ang, 'orbiting');
          planets.push(m);
          orbitingMoons.push(m);
          orbitalHubIds.add(mh.id);
          break;
        }
      }
    }

    const staticNonStartEnd = (): Planet[] =>
      planets.filter(
        (p) => p.orbitParentId === null && p.id !== startPlanet.id && p.id !== endPlanet.id
      );

    // Place Monster on the final planet (opposite arrival direction)
    const prevToEnd = mainRoute[Math.max(0, mainRoute.length - 2)];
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
      bossSubAngle: 0,
      vulnerable: true,
      fed: false,
    };

    // ===== STRICT IN-MAP POIS: ELITE STRONGHOLD, SHOP, RARE SACRIFICE ALTAR =====
    const makePlanetCalmStationary = (p: Planet): void => {
      p.kind = 'normal';
      p.spinSpeed = 0;
      delete p.conveyorDir;
      p.gravityRadius = computeGravityRadius(p);
    };

    const promoteToMacro = (p: Planet): void => {
      if (p.radius >= 95) return;
      // Only grow if clearance remains >= 112px to all other planets (never create an overlap!)
      const targetR = 98;
      const growth = targetR - planetOuterRadius(p);
      if (growth > 0 && !overlapsExisting(p.baseX, p.baseY, targetR, 112, p.id)) {
        p.shape = 'circle';
        p.radius = targetR;
        p.halfW = targetR;
        p.halfH = targetR;
        p.rotation = 0;
        p.prevRotation = 0;
        p.gravityRadius = computeGravityRadius(p);
      }
    };

    // Guarantee at least 3 Macro Planets (radius >= 95px) on every large non-boss stage
    const existingMacros = staticNonStartEnd().filter((p) => p.radius >= 95);
    if (existingMacros.length < 3) {
      const promoCandidates = staticNonStartEnd().filter(
        (p) => p.radius < 95 && p.kind !== 'crumble' && p.kind !== 'phase'
      );
      shuffleInPlace(promoCandidates);
      let macroCount = existingMacros.length;
      for (const pc of promoCandidates) {
        if (macroCount >= 3) break;
        promoteToMacro(pc);
        if (pc.radius >= 95) macroCount++;
      }
    }

    const poiReservedPlanetIds = new Set<number>([startPlanet.id, endPlanet.id]);
    const usedPoiWingIndices = new Set<number>();
    const shopPlanetIds = new Set<number>();
    const sacrificePlanetIds = new Set<number>();
    const elitePoiHostIds = new Set<number>();
    const eliteAnglesByPlanetId = new Map<number, number[]>();

    // Helper: pick best planet from an unused wing, strongly preferring DEEP remote frontier tips!
    const pickPoiHost = (requireMacro: boolean): Planet | null => {
      const wingOrder = wings
        .map((w, idx) => {
          const tip = w.planets[w.planets.length - 1];
          const depth = tip ? (branchHopDepth.get(tip.id) ?? w.planets.length) : 0;
          return { idx, score: depth + rng() * 0.8 };
        })
        .sort((a, b) => b.score - a.score)
        .map((e) => e.idx);
      for (const wi of wingOrder) {
        if (usedPoiWingIndices.has(wi)) continue;
        const w = wings[wi];
        for (let i = w.planets.length - 1; i >= 0; i--) {
          const cand = w.planets[i];
          if (poiReservedPlanetIds.has(cand.id) || cand.orbitParentId !== null) continue;
          if (requireMacro && cand.radius < 95) continue;
          usedPoiWingIndices.add(wi);
          return cand;
        }
      }

      const branchPool = staticNonStartEnd().filter(
        (p) => p.isBranch && !poiReservedPlanetIds.has(p.id) && (!requireMacro || p.radius >= 95)
      );
      if (branchPool.length > 0) {
        branchPool.sort(
          (a, b) =>
            Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY) -
            Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY)
        );
        return branchPool[0];
      }

      const anyPool = staticNonStartEnd().filter(
        (p) => !poiReservedPlanetIds.has(p.id) && (!requireMacro || p.radius >= 95)
      );
      if (anyPool.length > 0) {
        return anyPool[Math.floor(rng() * anyPool.length)];
      }
      return null;
    };

    const attachPoiToPlanet = (
      host: Planet,
      kind: StagePoi['kind'],
      label: string
    ): StagePoi => {
      const ang = pickSurfaceSpotAngle(host, 30, 24, [], 0.9);
      const pt = pointOnPlanetAtAngle(host, ang, 24);
      const poi: StagePoi = {
        id: nextId++,
        kind,
        planetId: host.id,
        angle: ang,
        x: pt.x,
        y: pt.y,
        nx: pt.nx,
        ny: pt.ny,
        radius: 30,
        used: false,
        label,
      };
      pois.push(poi);
      markSafe(host.id, ang);
      poiReservedPlanetIds.add(host.id);
      return poi;
    };

    // 1) Elite Stronghold POI (strictly disabled on 1-1 & 1-2 via stageDiff.allowElites; scales smoothly from 1-3 -> 4-4!)
    const elitePoiChance = !stageDiff.allowElites
      ? 0
      : clampedSector === 0
        ? clampedStage === 2
          ? 0.6
          : 0.8
        : clampedSector === 1
          ? 0.85
          : clampedSector === 2
            ? 0.9
            : 0.95;
    const spawnElitePoi = stageDiff.allowElites && rng() < elitePoiChance;
    if (spawnElitePoi) {
      let eliteHost = pickPoiHost(true);
      if (!eliteHost) {
        const cand = pickPoiHost(false);
        if (cand) {
          promoteToMacro(cand);
          if (cand.radius >= 95) eliteHost = cand;
        }
      }
      if (eliteHost) {
        if (
          eliteHost.kind === 'crumble' ||
          eliteHost.kind === 'molten' ||
          eliteHost.kind === 'phase'
        ) {
          makePlanetCalmStationary(eliteHost);
        }
        eliteHost.spinSpeed = 0;
        const elitePoi = attachPoiToPlanet(eliteHost, 'elite', '精英据点');
        elitePoiHostIds.add(eliteHost.id);

        const elitePool: EnemyKind[] =
          clampedSector === 0
            ? ['elite_slime']
            : clampedSector === 1
              ? ['elite_frost_tower', 'elite_shield_captain']
              : clampedSector === 2
                ? ['elite_roller_mech', 'elite_missile_carrier']
                : ['elite_twin_oracle', 'elite_roller_mech'];

        const desiredElites =
          clampedSector <= 1 ? 1 : clampedSector === 2 && clampedStage === 0 ? 1 : 2;
        const placedEliteAngles: number[] = [elitePoi.angle];
        let elitesSpawned = 0;
        let poolIdx = Math.floor(rng() * elitePool.length);

        while (elitesSpawned < desiredElites) {
          const eKind = elitePool[poolIdx % elitePool.length];
          poolIdx++;
          if (eKind === 'elite_twin_oracle') {
            const sharedPairId = nextId++;
            const angA = elitePoi.angle + Math.PI * 0.65;
            const angB = angA + Math.PI;
            enemies.push(createEnemy(eliteHost, 'elite_twin_oracle', angA, 1, sharedPairId));
            enemies.push(createEnemy(eliteHost, 'elite_twin_oracle', angB, 1, sharedPairId));
            placedEliteAngles.push(angA, angB);
            elitesSpawned += 2;
          } else {
            let ang =
              elitePoi.angle +
              (elitesSpawned === 0 ? Math.PI : Math.PI * 0.55) +
              (rng() - 0.5) * 0.35;
            // Keep hovering elite well away from monster planet
            if (isHoverEnemyKind(eKind)) {
              const ptTest = pointOnPlanetAtAngle(eliteHost, ang, 88);
              if (
                Math.hypot(ptTest.x - endPlanet.baseX, ptTest.y - endPlanet.baseY) <
                planetOuterRadius(endPlanet) + 145
              ) {
                ang = Math.atan2(
                  eliteHost.baseY - endPlanet.baseY,
                  eliteHost.baseX - endPlanet.baseX
                );
              }
            }
            enemies.push(createEnemy(eliteHost, eKind, ang, 1));
            placedEliteAngles.push(ang);
            elitesSpawned += 1;
          }
        }
        eliteAnglesByPlanetId.set(eliteHost.id, placedEliteAngles);
      }
    }

    // 2) Shop POI (~65% of non-boss stages; GUARANTEED on Stage X-4 i.e. stageIndex === 3!)
    const spawnShop = clampedStage === 3 || rng() < 0.65;
    if (spawnShop) {
      const shopHost = pickPoiHost(false);
      if (shopHost) {
        makePlanetCalmStationary(shopHost);
        attachPoiToPlanet(shopHost, 'shop', '星际商店');
        shopPlanetIds.add(shopHost.id);
      }
    }

    // 3) Sacrifice Altar POI (RARE random event: ~32% per non-boss stage, NOT guaranteed on X-2 / X-4!)
    const spawnSacrifice = rng() < 0.32;
    if (spawnSacrifice) {
      const sacHost = pickPoiHost(false);
      if (sacHost) {
        makePlanetCalmStationary(sacHost);
        attachPoiToPlanet(sacHost, 'sacrifice', '星穹献祭坛');
        sacrificePlanetIds.add(sacHost.id);
      }
    }

    // ===== DEEP REMOTE FRONTIER RETURN SPRINGPADS ONLY =====
    // Springs are ONLY placed on deep remote dead-end planets (branchHopDepth >= 3, preferring >= 4 & POI tips!)
    // so after jumping many hops out to a distant frontier, players can jump onto the return spring to zip back!
    const mainRouteIds = new Set(mainRoute.map((p) => p.id));
    const returnTargets = [
      ...(mainRoute.length > 1 ? [mainRoute[1]] : []),
      startPlanet,
      ...mainRoute.slice(2, Math.max(2, mainRoute.length - 1)),
    ].filter((p, idx, arr) => p.id !== endPlanet.id && arr.findIndex((q) => q.id === p.id) === idx);

    // Only consider true deep dead-end frontier tips (NOT main route, NOT shallow 1-2 hop stubs)
    const scoredDeepWings = [...wings]
      .filter((w) => {
        if (w.planets.length === 0) return false;
        const tip = w.planets[w.planets.length - 1];
        if (tip.id === startPlanet.id || tip.id === endPlanet.id || mainRouteIds.has(tip.id)) {
          return false;
        }
        // Skip tips that themselves spawn another deep wing (prefer true dead-end frontier tips!)
        const isInternalFork = wings.some((other) => other !== w && other.anchor.id === tip.id);
        if (isInternalFork) return false;

        const depth = branchHopDepth.get(tip.id) ?? w.planets.length;
        return depth >= 3;
      })
      .sort((a, b) => {
        const aTip = a.planets[a.planets.length - 1];
        const bTip = b.planets[b.planets.length - 1];
        const aDepth = branchHopDepth.get(aTip.id) ?? a.planets.length;
        const bDepth = branchHopDepth.get(bTip.id) ?? b.planets.length;
        const aPoi =
          shopPlanetIds.has(aTip.id) || sacrificePlanetIds.has(aTip.id) || elitePoiHostIds.has(aTip.id)
            ? 8
            : 0;
        const bPoi =
          shopPlanetIds.has(bTip.id) || sacrificePlanetIds.has(bTip.id) || elitePoiHostIds.has(bTip.id)
            ? 8
            : 0;
        return bDepth * 3 + bPoi - (aDepth * 3 + aPoi);
      });

    const maxReturnSprings = 4;
    for (const w of scoredDeepWings) {
      if (springs.length >= maxReturnSprings) break;
      const tip = w.planets[w.planets.length - 1];
      const tipDepth = branchHopDepth.get(tip.id) ?? w.planets.length;
      if (!isSpringEligiblePlanet(tip)) {
        // Deep frontier tips (>= 4 hops) should reliably offer a stable return pad
        if (tipDepth >= 4) {
          makePlanetCalmStationary(tip);
        } else {
          continue;
        }
      }

      // Return candidates: farthest unobstructed main-route/hub planet first, then shallow junctions (depth <= 1)
      const shallowJunctions = planets.filter(
        (p) =>
          p.orbitParentId === null &&
          p.id !== tip.id &&
          p.id !== endPlanet.id &&
          (branchHopDepth.get(p.id) ?? 99) <= 1
      );
      const candidates = [...returnTargets, w.anchor, ...shallowJunctions]
        .filter((t) => t.id !== tip.id && t.id !== endPlanet.id)
        .filter((t, idx, arr) => arr.findIndex((q) => q.id === t.id) === idx)
        .sort((a, b) => {
          const aMain = mainRouteIds.has(a.id) ? 1 : 0;
          const bMain = mainRouteIds.has(b.id) ? 1 : 0;
          if (aMain !== bMain) return bMain - aMain;
          return (
            Math.hypot(b.baseX - tip.baseX, b.baseY - tip.baseY) -
            Math.hypot(a.baseX - tip.baseX, a.baseY - tip.baseY)
          );
        });

      for (const target of candidates) {
        if (tryAddSpringPad(tip, target, '#00f5d4', 260, 1420)) {
          break;
        }
      }
    }

    // ===== STRICT RARE WORMHOLE PORTALS (max 1 pair, ~28% chance, strictly eligible planets!) =====
    if (rng() < 0.28) {
      const eligible = planets.filter(
        (p) =>
          isPortalEligiblePlanet(p) &&
          p.id !== startPlanet.id &&
          p.id !== endPlanet.id
      );
      if (eligible.length >= 2) {
        let bestPair: [Planet, Planet] | null = null;
        let bestScore = -1;
        for (let i = 0; i < eligible.length; i++) {
          for (let j = i + 1; j < eligible.length; j++) {
            const a = eligible[i];
            const b = eligible[j];
            const d = Math.hypot(a.baseX - b.baseX, a.baseY - b.baseY);
            if (d < 460) continue;
            const wingBonus = a.isBranch !== b.isBranch ? 240 : a.isBranch && b.isBranch ? 140 : 0;
            const score = d + wingBonus;
            if (score > bestScore) {
              bestScore = score;
              bestPair = [a, b];
            }
          }
        }
        if (bestPair) {
          addPortalPair(bestPair[0], bestPair[1], 1, '#00f5d4');
        }
      }
    }

    // ===== VERY RARE GROUND WEAPON DROPS (~15% chance per non-boss stage, max 1) =====
    if (rng() < 0.15) {
      const weaponHosts = staticNonStartEnd().filter(
        (p) =>
          !shopPlanetIds.has(p.id) &&
          !sacrificePlanetIds.has(p.id) &&
          (p.isBranch || elitePoiHostIds.has(p.id))
      );
      const targetP =
        weaponHosts.length > 0
          ? weaponHosts[Math.floor(rng() * weaponHosts.length)]
          : mainRoute[Math.min(2, mainRoute.length - 2)];
      if (targetP && !shopPlanetIds.has(targetP.id) && !sacrificePlanetIds.has(targetP.id)) {
        const wAng = pickSurfaceSpotAngle(targetP, 20, 24, [], 0.7);
        spawnDroppedWeapon(targetP, wAng, elitePoiHostIds.has(targetP.id) ? 0.12 : 0.05);
      }
    }

    const isHoverClearOfStartAndMonster = (p: Planet, ang: number): boolean => {
      const pt = pointOnPlanetAtAngle(p, ang, 88);
      const clearStart =
        Math.hypot(pt.x - startPlanet.baseX, pt.y - startPlanet.baseY) >=
        planetOuterRadius(startPlanet) + 115;
      const clearMonster =
        Math.hypot(pt.x - endPlanet.baseX, pt.y - endPlanet.baseY) >=
        planetOuterRadius(endPlanet) + 145;
      return clearStart && clearMonster;
    };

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
      const springAngles = springs.filter((sp) => sp.planetId === p.id).map((sp) => sp.angle);
      const isOk = (ang: number): boolean => {
        if (requireSafeCorridor && !isAngleSafeFrom(p.id, ang, 0.55)) return false;
        for (const sa of springAngles) {
          if (Math.abs(angleDiff(ang, sa)) < 0.65) return false;
        }
        if (extraCheck && !extraCheck(ang)) return false;
        for (const a of avoidAngles) {
          if (Math.abs(angleDiff(ang, a)) < minSep) return false;
        }
        return true;
      };
      for (let tries = 0; tries < 24; tries++) {
        const ang = rng() * Math.PI * 2 - Math.PI;
        if (isOk(ang)) return ang;
      }
      const offset = rng() * Math.PI * 2;
      for (let step = 0; step < 36; step++) {
        const ang = offset + (step / 36) * Math.PI * 2 - Math.PI;
        if (isOk(ang)) return ang;
      }
      return null;
    };

    const spawnBiomeEnemyOnPlanet = (
      p: Planet,
      kind: EnemyKind,
      eliteNodeMult: number,
      avoidAngles: number[],
      minSep = 1.3,
      extraCheck?: (ang: number) => boolean
    ): number | null => {
      // STRICT RULE: NEVER spawn ANY enemy on the Monster Planet!
      if (p.id === endPlanet.id) return null;

      const mobile = isMobileOrHoverEnemy(kind);
      const hover = isHoverEnemyKind(kind);
      const combinedCheck = hover
        ? (ang: number): boolean =>
            isHoverClearOfStartAndMonster(p, ang) && (!extraCheck || extraCheck(ang))
        : extraCheck;
      const ang = pickSeparatedAngle(p, !mobile, avoidAngles, minSep, combinedCheck);
      if (ang !== null) {
        enemies.push(createEnemy(p, kind, ang, eliteNodeMult));
        if (!mobile) markSafe(p.id, ang);
        return ang;
      }
      const fallbackKind: EnemyKind =
        clampedSector === 3
          ? 'phase_worm'
          : clampedSector === 2
            ? 'spark_bug'
            : clampedSector === 1
              ? 'ice_beetle'
              : 'crawler';
      const fallbackAng =
        pickSeparatedAngle(p, false, avoidAngles, minSep, extraCheck) ??
        pickSeparatedAngle(p, false, avoidAngles, Math.max(0.9, minSep - 0.3), extraCheck);
      if (fallbackAng !== null) {
        enemies.push(createEnemy(p, fallbackKind, fallbackAng, eliteNodeMult));
        return fallbackAng;
      }
      return null;
    };

    // ===== SCARCE NATURAL COINS (strictly 2-4 total across remote moons / branch tips!) =====
    const targetCoins = 2 + Math.floor(rng() * 3); // 2, 3, or 4 total natural diamonds
    const coinCandidates: Planet[] = [
      ...orbitingMoons,
      ...staticNonStartEnd()
        .filter((p) => p.isBranch || elitePoiHostIds.has(p.id))
        .sort(
          (a, b) =>
            Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY) -
            Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY)
        ),
    ];
    let coinsPlaced = 0;
    let coinIdx = 0;
    while (coinsPlaced < targetCoins && coinCandidates.length > 0 && coinIdx < coinCandidates.length * 2) {
      const host = coinCandidates[coinIdx % coinCandidates.length];
      coinIdx++;
      if (shopPlanetIds.has(host.id)) continue;
      const batch = Math.min(targetCoins - coinsPlaced, rng() < 0.35 ? 2 : 1);
      const baseAng = rng() * Math.PI * 2;
      for (let b = 0; b < batch; b++) {
        const ang = baseAng + b * 0.55;
        const pt = pointOnPlanetAtAngle(host, ang, 24);
        pickups.push({
          id: nextId++,
          kind: 'diamond',
          x: pt.x,
          y: pt.y,
          planetId: host.id,
          angle: ang,
          altitude: 24,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 1,
        });
        coinsPlaced++;
      }
    }

    // ===== POPULATE MP ORBS, SPARSE SPIKES & BIOME ENEMIES =====
    let mpOrbsPlaced = 0;
    for (let i = 1; i < planets.length; i++) {
      const p = planets[i];
      if (p.kind === 'start') continue;
      const isEnd = p.id === endPlanet.id;
      const isMoon = p.orbitParentId !== null;
      const isCalmPoiPlanet = shopPlanetIds.has(p.id) || sacrificePlanetIds.has(p.id);

      // Generous scattered MP orbs (capped at 9 across larger maps, +14 MP each)
      if (!isEnd && !isMoon && !isCalmPoiPlanet && mpOrbsPlaced < 9 && rng() < 0.28) {
        const mang = pickSurfaceSpotAngle(p, 14, 25, [], 0.6);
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
          value: 14,
        });
        mpOrbsPlaced++;
      }

      if (isMoon) continue;

      // Peaceful Shop & Sacrifice Altar planets: ZERO enemies, ZERO spikes!
      if (isCalmPoiPlanet) continue;

      // STRICT RULE: ZERO enemies and ZERO spikes on the Monster Planet!
      if (isEnd) continue;

      // Progressive spike patches scaled by stageDiff.hazardScale (very sparse on 1-1/1-2, denser in deeper sectors)
      const spikeEligiblePlanet =
        !elitePoiHostIds.has(p.id) &&
        (p.kind === 'normal' ||
          (clampedSector >= 1 && p.kind === 'ice') ||
          (clampedSector >= 2 && p.kind === 'conveyor') ||
          (clampedSector >= 3 && p.kind === 'singularity'));
      if (spikeEligiblePlanet) {
        const baseSpikeChance =
          clampedSector === 0 && clampedStage === 0
            ? 0.028
            : clampedSector === 0 && clampedStage === 1
              ? 0.055
              : 0.095 * stageDiff.hazardScale + clampedSector * 0.025;
        const spikeChance = clamp(baseSpikeChance, 0.025, 0.28);
        if (rng() < spikeChance) {
          for (let tries = 0; tries < 10; tries++) {
            const sAng = rng() * Math.PI * 2 - Math.PI;
            if (isAngleSafeFrom(p.id, sAng, 0.85)) {
              const spikeCount =
                clampedSector >= 2 && rng() < 0.35 * stageDiff.hazardScale ? 3 : 2;
              spikes.push({
                id: nextId++,
                planetId: p.id,
                angle: sAng,
                widthAngle: spikeCount === 3 ? 0.32 : 0.24,
                count: spikeCount,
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

      const unstableSurface = p.kind === 'crumble' || p.kind === 'phase';
      const isMacro = p.radius >= 95;
      const isCorridorPlanet = corridorPlanetIds.has(p.id);
      const countScale = stageDiff.enemyCountScale;

      // Elite Stronghold Macro Planet: already has 1-2 Elites; add stage-scaled biome support enemies!
      if (elitePoiHostIds.has(p.id)) {
        const avoid = [...(eliteAnglesByPlanetId.get(p.id) ?? [])];
        const supportCount = clamp(
          Math.round((1.4 + clampedSector * 0.25) * countScale),
          1,
          3
        );
        for (let s = 0; s < supportCount; s++) {
          const supKind =
            s === 0
              ? pickBiomeNormalEnemy(clampedSector, clampedStage, true, rng)
              : pickThirdEnemy(clampedSector, clampedStage, unstableSurface, rng);
          const sAng = spawnBiomeEnemyOnPlanet(p, supKind, 1, avoid, 1.05);
          if (sAng !== null) avoid.push(sAng);
        }
        continue;
      }

      // Standard, Corridor & Macro combat planets scaled smoothly by stageDiff.enemyCountScale
      const primaryChance = isMacro
        ? clamp(0.76 + (countScale - 0.5) * 0.52, 0.74, 1.0)
        : isCorridorPlanet
          ? clamp(0.56 * countScale, 0.28, 0.86)
          : clamp(0.72 * countScale, 0.36, 0.94);
      if (rng() < primaryChance) {
        const mainIdx = mainRoute.indexOf(p);
        const isFirstHop = mainIdx === 1;
        const isLatePlanet = mainIdx >= Math.max(3, mainRoute.length - 3) || !!p.isBranch;

        let primaryKind: EnemyKind;
        if (p.isBranch && !isMacro && rng() < 0.14) {
          primaryKind = 'crystal';
        } else if (unstableSurface) {
          primaryKind = clampedSector === 3 ? 'phase_worm' : 'crawler';
        } else {
          primaryKind = pickBiomeNormalEnemy(clampedSector, clampedStage, isLatePlanet, rng);
        }

        const placedAngles: number[] = [];
        const primaryAng = spawnBiomeEnemyOnPlanet(p, primaryKind, 1, placedAngles, 1.3);
        if (primaryAng !== null) placedAngles.push(primaryAng);

        // Keep the very first planet off start gentle on 1-1 (max 1 enemy)
        const skipExtraOnIntroFirstHop = clampedSector === 0 && clampedStage === 0 && isFirstHop;

        // 2nd complementary enemy (scaled cleanly by stageDiff.enemyCountScale)
        const secondaryChance = skipExtraOnIntroFirstHop
          ? 0
          : isMacro
            ? clamp(0.78 * countScale, 0.38, 0.98)
            : isCorridorPlanet
              ? clamp(0.35 * countScale, 0.12, 0.62)
              : clamp(0.5 * countScale, 0.16, 0.8);
        if (primaryAng !== null && rng() < secondaryChance) {
          const secondKind = pickComplementaryEnemy(
            clampedSector,
            clampedStage,
            primaryKind,
            unstableSurface,
            rng
          );
          const secondAng = spawnBiomeEnemyOnPlanet(p, secondKind, 1, placedAngles, 1.25);
          if (secondAng !== null) placedAngles.push(secondAng);
        }

        // 3rd enemy on spacious macro planets or deeper stages (disabled on 1-1!)
        const thirdChance =
          clampedSector === 0 && clampedStage === 0
            ? 0
            : clampedSector === 0 && clampedStage === 1
              ? isMacro
                ? 0.16
                : 0
              : isMacro
                ? clamp(0.52 * countScale, 0.25, 0.88)
                : isCorridorPlanet
                  ? clamp(0.1 * countScale, 0.04, 0.24)
                  : clamp(0.18 * countScale, 0.06, 0.38);
        if (primaryAng !== null && rng() < thirdChance) {
          const thirdKind = pickThirdEnemy(clampedSector, clampedStage, unstableSurface, rng);
          const thirdAng = spawnBiomeEnemyOnPlanet(p, thirdKind, 1, placedAngles, 1.15);
          if (thirdAng !== null) placedAngles.push(thirdAng);
        }

        // 4th enemy on spacious macro battlegrounds in deep Sectors 3-4
        if (
          primaryAng !== null &&
          isMacro &&
          countScale >= 1.15 &&
          rng() < clamp((countScale - 1.1) * 1.6, 0, 0.45)
        ) {
          const fourthKind = pickThirdEnemy(clampedSector, clampedStage, unstableSurface, rng);
          const fourthAng = spawnBiomeEnemyOnPlanet(p, fourthKind, 1, placedAngles, 1.05);
          if (fourthAng !== null) placedAngles.push(fourthAng);
        }

        // Orbital Hubs get an aerial sentinel from Stage 1-2 onward (keep 1-1 extra clean!)
        if (orbitalHubIds.has(p.id) && !(clampedSector === 0 && clampedStage === 0)) {
          const aerialKind = pickHoverThreat(clampedSector, clampedStage, rng);
          spawnBiomeEnemyOnPlanet(p, aerialKind, 1, placedAngles, 1.1);
        }
      }
    }

    // ===== EXPLOSIVE PLASMA BARRELS (5-7 on enemy-populated planets, prioritizing Macro & Elite!) =====
    const targetBarrels = 5 + Math.floor(rng() * 3); // 5..7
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

    const combatBarrelCandidates = staticNonStartEnd().filter(
      (p) => !shopPlanetIds.has(p.id) && !sacrificePlanetIds.has(p.id)
    );
    const macroCombat = combatBarrelCandidates.filter(
      (p) => p.radius >= 95 && hasEnemyOnOrNearPlanet(p)
    );
    const otherEnemyPlanets = combatBarrelCandidates.filter(
      (p) => p.radius < 95 && hasEnemyOnOrNearPlanet(p)
    );
    const fallbackBarrelPlanets = combatBarrelCandidates.filter((p) => !hasEnemyOnOrNearPlanet(p));

    shuffleInPlace(macroCombat);
    shuffleInPlace(otherEnemyPlanets);
    shuffleInPlace(fallbackBarrelPlanets);

    for (const bp of [...macroCombat, ...otherEnemyPlanets, ...fallbackBarrelPlanets]) {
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
        ? p.orbitRadius + planetOuterRadius(p) + 480
        : planetOuterRadius(p) + 480;
    minX = Math.min(minX, p.baseX - r);
    maxX = Math.max(maxX, p.baseX + r);
    minY = Math.min(minY, p.baseY - r);
    maxY = Math.max(maxY, p.baseY + r);
  }

  return {
    sectorIndex: clampedSector,
    stageIndex: clampedStage,
    biomeId,
    nodeKind,
    layoutName,
    planets,
    spikes,
    portals,
    barrels,
    springs,
    pois,
    nearbyPoi: null,
    nearbyMonsterFeed: false,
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
    diamondsCollected: 0,
    killsInStage: 0,
    stageCompleteTimer: 0,
    stageBannerTimer: 2.3,
    stageTitle,
    lockTarget: null,
    shakeTime: 0,
    shakeIntensity: 0,
    hitstopTimer: 0,
    mpFlashTimer: 0,
  };
}

function pickBiomeNormalEnemy(
  sectorIndex: number,
  stageIndex: number,
  isLatePlanet: boolean,
  rng: () => number
): EnemyKind {
  const r = rng();
  if (sectorIndex === 0) {
    // Stage 1-1: welcoming early enemies ONLY (crawler & spitter; NO laser_tower, NO sniper_bee)
    if (stageIndex === 0) {
      return r < 0.6 ? 'crawler' : 'spitter';
    }
    // Stage 1-2: gently introduce sniper_bee on late/branch planets (still NO laser_tower)
    if (stageIndex === 1) {
      if (!isLatePlanet) {
        return r < 0.5 ? 'crawler' : 'spitter';
      }
      if (r < 0.42) return 'crawler';
      if (r < 0.82) return 'spitter';
      return 'sniper_bee';
    }
    // Stage 1-3+: unlock laser_tower alongside full Sector 1 cast
    if (!isLatePlanet) {
      if (r < 0.36) return 'crawler';
      if (r < 0.7) return 'spitter';
      if (r < 0.88) return 'laser_tower';
      return 'sniper_bee';
    }
    if (r < 0.26) return 'spitter';
    if (r < 0.5) return 'laser_tower';
    if (r < 0.74) return 'sniper_bee';
    return 'crawler';
  }
  if (sectorIndex === 1) {
    // Stage 2-1: gently ease into Cryo enemies before full mortar/jelly pressure
    if (stageIndex === 0) {
      if (r < 0.36) return 'ice_beetle';
      if (r < 0.7) return 'frost_cannon';
      if (r < 0.86) return 'gravity_jelly';
      return 'bomber';
    }
    if (r < 0.28) return 'ice_beetle';
    if (r < 0.56) return 'frost_cannon';
    if (r < 0.8) return 'bomber';
    return 'gravity_jelly';
  }
  if (sectorIndex === 2) {
    if (r < 0.28) return 'spark_bug';
    if (r < 0.56) return 'turret';
    if (r < 0.8) return 'repair_bee';
    return 'laser_tower';
  }
  if (r < 0.28) return 'phase_worm';
  if (r < 0.56) return 'shadow_blink';
  if (r < 0.74) return 'gravity_jelly';
  if (r < 0.88) return 'sniper_bee';
  return 'turret';
}

function pickComplementaryEnemy(
  sectorIndex: number,
  stageIndex: number,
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
    if (sectorIndex === 0) return stageIndex === 0 ? 'crawler' : 'sniper_bee';
    if (sectorIndex === 1) return 'gravity_jelly';
    if (sectorIndex === 2) return 'repair_bee';
    return r < 0.5 ? 'gravity_jelly' : 'sniper_bee';
  }

  if (isPrimarySurface) {
    if (sectorIndex === 0) {
      if (stageIndex === 0) return 'spitter';
      if (stageIndex === 1) return r < 0.72 ? 'spitter' : 'sniper_bee';
      if (r < 0.42) return 'spitter';
      if (r < 0.74) return 'laser_tower';
      return 'sniper_bee';
    }
    if (sectorIndex === 1) {
      if (stageIndex === 0) {
        if (r < 0.48) return 'frost_cannon';
        if (r < 0.78) return 'gravity_jelly';
        return 'bomber';
      }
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

  if (sectorIndex === 0) {
    if (stageIndex === 0) return 'crawler';
    return primaryKind !== 'sniper_bee' && r < 0.28 ? 'sniper_bee' : 'crawler';
  }
  if (sectorIndex === 1) {
    return primaryKind !== 'gravity_jelly' && r < 0.32 ? 'gravity_jelly' : 'ice_beetle';
  }
  if (sectorIndex === 2) {
    return primaryKind !== 'repair_bee' && r < 0.35 ? 'repair_bee' : 'spark_bug';
  }
  return primaryKind !== 'shadow_blink' && r < 0.35 ? 'shadow_blink' : 'phase_worm';
}

function pickHoverThreat(sectorIndex: number, stageIndex: number, rng: () => number): EnemyKind {
  if (sectorIndex === 0) return stageIndex === 0 ? 'spitter' : 'sniper_bee';
  if (sectorIndex === 1) return 'gravity_jelly';
  if (sectorIndex === 2) return 'repair_bee';
  return rng() < 0.5 ? 'gravity_jelly' : 'sniper_bee';
}

function pickThirdEnemy(
  sectorIndex: number,
  stageIndex: number,
  unstableSurface: boolean,
  rng: () => number
): EnemyKind {
  if (unstableSurface || rng() < 0.56) {
    return pickHoverThreat(sectorIndex, stageIndex, rng);
  }
  if (sectorIndex === 0) return 'crawler';
  if (sectorIndex === 1) return 'ice_beetle';
  if (sectorIndex === 2) return 'spark_bug';
  return 'phase_worm';
}

export function generateTutorialLevel(run: RunState): LevelState {
  let nextId = 1;

  const makeTutorialPlanet = (opts: {
    x: number;
    y: number;
    radius: number;
    kind: PlanetKind;
    spinSpeed?: number;
    isBranch?: boolean;
    seed: number;
  }): Planet => {
    const r = opts.radius;
    const gravityRadius = Math.min(390, Math.max(295, Math.round(r + 235)));
    return {
      id: nextId++,
      x: opts.x,
      y: opts.y,
      baseX: opts.x,
      baseY: opts.y,
      prevX: opts.x,
      prevY: opts.y,
      shape: 'circle',
      radius: r,
      halfW: r,
      halfH: r,
      cornerR: Math.floor(r * 0.4),
      rotation: 0,
      prevRotation: 0,
      spinSpeed: opts.spinSpeed ?? 0,
      gravityRadius,
      gravityStrength: 1260,
      kind: opts.kind,

      orbitParentId: null,
      orbitRadius: 0,
      orbitSpeed: 0,
      orbitAngle: 0,
      moveAmpX: 0,
      moveAmpY: 0,
      moveFreq: 0,
      movePhase: 0,

      crumbleState: 'solid',
      crumbleTimer: 0,
      crumbleDuration: 1.45 + run.mods.crumbleDelayBonus,
      respawnDuration: 3.4,
      respawnFlash: 0,

      moltenState: 'cool',
      moltenTimer: 0,

      phaseState: 'solid',
      phaseTimer: 0,

      frozenOverlayTimer: 0,
      ...(opts.isBranch ? { isBranch: true } : {}),
      seed: opts.seed,
    };
  };

  // 1. Start Planet — Safe Home Star
  const p1 = makeTutorialPlanet({
    x: 0,
    y: 0,
    radius: 66,
    kind: 'start',
    seed: 101,
  });

  // 2. Combat & Explosive Barrel Planet (gap ~103px from P1)
  const p2 = makeTutorialPlanet({
    x: 245,
    y: -35,
    radius: 78,
    kind: 'normal',
    seed: 202,
  });

  // 3. Rotating Slingshot Planet (gap ~105px from P2)
  const p3 = makeTutorialPlanet({
    x: 490,
    y: -70,
    radius: 64,
    kind: 'rotating',
    spinSpeed: 0.95,
    seed: 303,
  });

  // 4. Side Branch Weapon & Return Spring Planet (gap ~126px up from P3)
  const p4 = makeTutorialPlanet({
    x: 495,
    y: -330,
    radius: 70,
    kind: 'normal',
    isBranch: true,
    seed: 404,
  });

  // 5. Calm Shop Planet (gap ~127px from P3; also reachable via P4's return spring!)
  const p5 = makeTutorialPlanet({
    x: 755,
    y: -55,
    radius: 74,
    kind: 'normal',
    seed: 505,
  });

  // 6. Monster Goal Planet (gap ~114px from P5; zero enemies)
  const p6 = makeTutorialPlanet({
    x: 1015,
    y: -45,
    radius: 72,
    kind: 'monster',
    seed: 606,
  });

  const planets: Planet[] = [p1, p2, p3, p4, p5, p6];

  // ===== GENTLE PRACTICE ENEMIES + EXPLOSIVE BARREL ON PLANET 2 =====
  const crawlerAng = -0.35;
  const crawlerPt = pointOnPlanetAtAngle(p2, crawlerAng, 13);
  const spitterAng = 0.45;
  const spitterPt = pointOnPlanetAtAngle(p2, spitterAng, 14);

  const enemies: Enemy[] = [
    {
      id: nextId++,
      kind: 'crawler',
      tier: 'normal',
      planetId: p2.id,
      angle: crawlerAng,
      dir: 1,
      speed: 0.65,
      x: crawlerPt.x,
      y: crawlerPt.y,
      homeX: crawlerPt.x,
      homeY: crawlerPt.y,
      vx: 0,
      vy: 0,
      nx: crawlerPt.nx,
      ny: crawlerPt.ny,
      radius: 13,
      hp: 26,
      maxHp: 26,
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
      stunTimer: 0,
      contactCooldown: 0,
      dead: false,
      rewardDiamonds: 1,
    },
    {
      id: nextId++,
      kind: 'spitter',
      tier: 'normal',
      planetId: p2.id,
      angle: spitterAng,
      dir: 0,
      speed: 0,
      x: spitterPt.x,
      y: spitterPt.y,
      homeX: spitterPt.x,
      homeY: spitterPt.y,
      vx: 0,
      vy: 0,
      nx: spitterPt.nx,
      ny: spitterPt.ny,
      radius: 14,
      hp: 28,
      maxHp: 28,
      shieldHp: 0,
      fireTimer: 2.2,
      fireInterval: 2.6,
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
      contactCooldown: 0,
      dead: false,
      rewardDiamonds: 1,
    },
  ];

  const barrelAng = 0.05;
  const barrelRadius = 13;
  const barrelPt = pointOnPlanetAtAngle(p2, barrelAng, barrelRadius - 1);
  const barrels: ExplosiveBarrel[] = [
    {
      id: nextId++,
      planetId: p2.id,
      angle: barrelAng,
      x: barrelPt.x,
      y: barrelPt.y,
      nx: barrelPt.nx,
      ny: barrelPt.ny,
      radius: barrelRadius,
      hp: 16,
      maxHp: 16,
      hitFlash: 0,
      dead: false,
    },
  ];

  // ===== DROPPED SECOND WEAPON ON TOP OF PLANET 4 (引力回旋刃 / uncommon) =====
  const weaponAng = -Math.PI * 0.68;
  const weaponPt = pointOnPlanetAtAngle(p4, weaponAng, 24);
  const droppedWeapons: DroppedWeapon[] = [
    {
      id: nextId++,
      weapon: {
        uid: run.nextWeaponUid++,
        weaponId: 'orbit_glaive',
        rarity: 'uncommon',
        mods: [],
      },
      planetId: p4.id,
      angle: weaponAng,
      altitude: 24,
      x: weaponPt.x,
      y: weaponPt.y,
      nx: weaponPt.nx,
      ny: weaponPt.ny,
      bobPhase: 0.4,
    },
  ];

  // ===== RETURN SPRING PAD ON PLANET 4 AIMED CLEANLY AT PLANET 5 =====
  const springPadAngle = Math.atan2(p5.baseY - p4.baseY, p5.baseX - p4.baseX);
  const springPadPt = pointOnPlanetAtAngle(p4, springPadAngle, 6);
  const springDist = Math.hypot(p5.baseX - springPadPt.x, p5.baseY - springPadPt.y);
  const springLaunchDir = normalize(p5.baseX - springPadPt.x, p5.baseY - springPadPt.y);
  const springLaunchSpeed = clamp(500 + springDist * 0.92, 680, 1220);

  const springs: SpringPad[] = [
    {
      id: nextId++,
      planetId: p4.id,
      angle: springPadAngle,
      x: springPadPt.x,
      y: springPadPt.y,
      nx: springPadPt.nx,
      ny: springPadPt.ny,
      targetX: p5.baseX,
      targetY: p5.baseY,
      launchDirX: springLaunchDir.x,
      launchDirY: springLaunchDir.y,
      launchSpeed: springLaunchSpeed,
      color: '#38ef7d',
      compressAnim: 0,
    },
  ];

  // ===== CALM SHOP POI ON PLANET 5 =====
  const shopAng = -0.52;
  const shopPt = pointOnPlanetAtAngle(p5, shopAng, 24);
  const pois: StagePoi[] = [
    {
      id: nextId++,
      kind: 'shop',
      planetId: p5.id,
      angle: shopAng,
      x: shopPt.x,
      y: shopPt.y,
      nx: shopPt.nx,
      ny: shopPt.ny,
      radius: 30,
      used: false,
      label: '星际商店',
    },
  ];

  // ===== 6 GOLD COINS ACROSS PLANETS 2-5 + 1 MP ORB ON PLANET 2 =====
  const pickups: Pickup[] = [];
  const addPickup = (
    host: Planet,
    kind: Pickup['kind'],
    angle: number,
    altitude: number,
    value: number,
    bobPhase: number
  ): void => {
    const pt = pointOnPlanetAtAngle(host, angle, altitude);
    pickups.push({
      id: nextId++,
      kind,
      x: pt.x,
      y: pt.y,
      planetId: host.id,
      angle,
      altitude,
      vx: 0,
      vy: 0,
      freeFlying: false,
      collected: false,
      bobPhase,
      value,
    });
  };

  // Planet 2: 2 gold coins + 1 MP orb
  addPickup(p2, 'diamond', -1.15, 24, 1, 0.2);
  addPickup(p2, 'diamond', 1.35, 24, 1, 1.1);
  addPickup(p2, 'mp_orb', 2.25, 25, 14, 2.0);
  // Planet 3: 1 gold coin
  addPickup(p3, 'diamond', 0.9, 24, 1, 2.8);
  // Planet 4: 1 gold coin
  addPickup(p4, 'diamond', Math.PI * 0.9, 24, 1, 3.6);
  // Planet 5: 2 gold coins (6 gold coins scattered across P2-P5 total!)
  addPickup(p5, 'diamond', Math.PI * 0.72, 24, 1, 4.4);
  addPickup(p5, 'diamond', Math.PI * 0.45, 24, 1, 5.2);

  // ===== FRIENDLY HUNGRY MONSTER ON PLANET 6 (RIGHT SIDE, ANGLE 0) =====
  const monsterAngle = 0;
  const monsterPt = pointOnPlanetAtAngle(p6, monsterAngle, 16);
  const monster: Monster = {
    planetId: p6.id,
    angle: monsterAngle,
    x: monsterPt.x,
    y: monsterPt.y,
    nx: monsterPt.nx,
    ny: monsterPt.ny,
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
    bossSubAngle: 0,
    vulnerable: true,
    fed: false,
  };

  // ===== 6 GENTLE WORLD-SPACE TUTORIAL BEACONS =====
  const tutorialBeacons: TutorialBeacon[] = [
    {
      id: nextId++,
      planetId: p1.id,
      angle: -Math.PI / 2,
      altitude: 64,
      title: '星海启程',
      desktopText: 'A / D 绕星奔跑 · 空格跳跃',
      touchText: '左下滑动绕星 · 右下起跳',
      color: '#74f2ff',
    },
    {
      id: nextId++,
      planetId: p2.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '瞄准与星爆',
      desktopText: '左键 / J 自动锁敌 · K 释放技能',
      touchText: '点武器图标自动锁敌 · 顺手引爆炸药桶',
      color: '#ff9f43',
    },
    {
      id: nextId++,
      planetId: p3.id,
      angle: -Math.PI / 2,
      altitude: 64,
      title: '引力弹弓',
      desktopText: '顺着旋转方向起跳，借力甩向远方',
      touchText: '顺着旋转方向起跳，借力甩向远方',
      color: '#c77dff',
    },
    {
      id: nextId++,
      planetId: p4.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '双武与返航弹簧',
      desktopText: 'E 拾取 · Shift/Q 切武 · 跳上弹簧飞去下一星',
      touchText: '点交互键拾取副武 · 点对应武器即可开火',
      color: '#38ef7d',
    },
    {
      id: nextId++,
      planetId: p5.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '星际商船',
      desktopText: '靠近按 E 逛店，随时可以离开',
      touchText: '靠近商船点交互键即可逛店',
      color: '#ffd166',
    },
    {
      id: nextId++,
      planetId: p6.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '喂饱巨兽',
      desktopText: '靠近巨兽按 E 确认喂食，完成启程',
      touchText: '靠近巨兽点交互键确认喂食',
      color: '#ff9ff3',
    },
  ];

  return {
    sectorIndex: 0,
    stageIndex: 0,
    biomeId: 'candy_nebula',
    nodeKind: 'normal',
    layoutName: '启程星带',
    isTutorial: true,
    tutorialBeacons,
    planets,
    spikes: [],
    portals: [],
    barrels,
    springs,
    pois,
    nearbyPoi: null,
    nearbyMonsterFeed: false,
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
    boundsMinX: -480,
    boundsMaxX: 1500,
    boundsMinY: -820,
    boundsMaxY: 480,
    chronoTimer: 0,
    timeElapsed: 0,
    diamondsCollected: 0,
    killsInStage: 0,
    stageCompleteTimer: 0,
    stageBannerTimer: 2.3,
    stageTitle: '新手引导 · 启程星带',
    lockTarget: null,
    shakeTime: 0,
    shakeIntensity: 0,
    hitstopTimer: 0,
    mpFlashTimer: 0,
  };
}
