import { getBiomeId, getBiomePalette, getStageDifficulty } from './data/biomes';
import { createWeaponInstance, rollWeaponInstance } from './data/weapons';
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
  GameDifficulty,
  LevelState,
  MapComplexity,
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
  Vec2,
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
  { id: 'glutton_prime', name: '贪食原初巨兽', baseHp: 760, coreCount: 3, baseCoreHp: 175 },
  { id: 'frost_whale', name: '冰冠巨鲸', baseHp: 790, coreCount: 4, baseCoreHp: 175 },
  { id: 'forge_tyrant', name: '锻炉暴君', baseHp: 820, coreCount: 4, baseCoreHp: 180 },
  { id: 'twin_seraphs', name: '双子星灵', baseHp: 730, coreCount: 4, baseCoreHp: 165 },
  { id: 'prism_weaver', name: '棱镜织网者', baseHp: 750, coreCount: 4, baseCoreHp: 170 },
  { id: 'void_god', name: '噬星古神', baseHp: 840, coreCount: 5, baseCoreHp: 175 },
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

type RailTrackKind = 'horizontal' | 'vertical' | 'l_shape' | 'conveyor';

interface WingRecord {
  direction: number;
  anchor: Planet;
  planets: Planet[];
  tier?: 'primary' | 'secondary' | 'tertiary';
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
  const difficulty: GameDifficulty = run.difficulty ?? 'normal';
  const mapComplexity: MapComplexity = run.mapComplexity ?? 'normal';
  const nodeKind = getStageNodeKind(clampedStage);
  const stageCode = formatStageCode(clampedSector, clampedStage);
  const biomeId = getBiomeId(clampedSector);
  const biomeName = getBiomePalette(clampedSector).name;
  const stageDiff = getStageDifficulty(clampedSector, clampedStage, difficulty);
  const rng = createRng(seed);
  let nextId = 1;

  const planets: Planet[] = [];
  const parentMoonSweptR = new Map<number, number>();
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
    markSafe(p.id, ang);
  };

  // Track-planet & orbiting-planet geometry / swept-path collision helpers
  const isTrackPlanet = (p: Planet): boolean =>
    Array.isArray(p.trackPoints) && p.trackPoints.length >= 2;

  const isStandaloneOrbiting = (p: Planet): boolean =>
    p.orbitParentId === null && p.kind === 'orbiting' && p.orbitRadius > 0;

  const getTrackSegments = (p: Planet): Array<[Vec2, Vec2]> => {
    const pts = p.trackPoints;
    if (!pts || pts.length < 2) return [];
    const segs: Array<[Vec2, Vec2]> = [];
    for (let i = 0; i < pts.length - 1; i++) {
      segs.push([pts[i], pts[i + 1]]);
    }
    if (p.trackLoop && pts.length >= 3) {
      segs.push([pts[pts.length - 1], pts[0]]);
    }
    return segs;
  };

  const trackTotalLength = (pts: Vec2[], loop: boolean): number => {
    if (pts.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    }
    if (loop && pts.length >= 3) {
      total += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
    }
    return total;
  };

  const sampleTrackPoint = (pts: Vec2[], loop: boolean, progress: number): Vec2 => {
    if (pts.length === 0) return { x: 0, y: 0 };
    if (pts.length === 1) return { x: pts[0].x, y: pts[0].y };
    const total = trackTotalLength(pts, loop);
    if (total < 1e-5) return { x: pts[0].x, y: pts[0].y };
    let rem = loop ? ((progress % total) + total) % total : clamp(progress, 0, total);
    const segCount = loop && pts.length >= 3 ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (rem <= segLen || i === segCount - 1) {
        const t = segLen > 1e-5 ? clamp(rem / segLen, 0, 1) : 0;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      }
      rem -= segLen;
    }
    return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y };
  };

  const segmentToSegmentDist = (a1: Vec2, a2: Vec2, b1: Vec2, b2: Vec2): number => {
    const cross = (ux: number, uy: number, vx: number, vy: number): number => ux * vy - uy * vx;
    const d1x = a2.x - a1.x;
    const d1y = a2.y - a1.y;
    const d2x = b2.x - b1.x;
    const d2y = b2.y - b1.y;
    const denom = cross(d1x, d1y, d2x, d2y);
    if (Math.abs(denom) > 1e-8) {
      const qpx = b1.x - a1.x;
      const qpy = b1.y - a1.y;
      const t = cross(qpx, qpy, d2x, d2y) / denom;
      const u = cross(qpx, qpy, d1x, d1y) / denom;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
    }
    return Math.min(
      pointToSegmentDist(a1.x, a1.y, b1.x, b1.y, b2.x, b2.y),
      pointToSegmentDist(a2.x, a2.y, b1.x, b1.y, b2.x, b2.y),
      pointToSegmentDist(b1.x, b1.y, a1.x, a1.y, a2.x, a2.y),
      pointToSegmentDist(b2.x, b2.y, a1.x, a1.y, a2.x, a2.y)
    );
  };

  const pointToTrackSegmentsDist = (px: number, py: number, segs: Array<[Vec2, Vec2]>): number => {
    let best = Infinity;
    for (const [a, b] of segs) {
      const d = pointToSegmentDist(px, py, a.x, a.y, b.x, b.y);
      if (d < best) best = d;
    }
    return best;
  };

  const pointToPlanetTrackDist = (px: number, py: number, q: Planet): number => {
    const segs = getTrackSegments(q);
    if (segs.length === 0) {
      return Math.hypot(px - q.baseX, py - q.baseY);
    }
    return pointToTrackSegmentsDist(px, py, segs);
  };

  // Returns the maximum radius swept around a planet's center (O(1) via parentMoonSweptR cache)
  const sweptRadiusForPlanet = (p: Planet): number => {
    const motionR =
      p.orbitParentId === null && p.orbitRadius > 0
        ? p.orbitRadius
        : Math.hypot(p.moveAmpX, p.moveAmpY);
    const baseR = planetOuterRadius(p) + motionR;
    const moonR = parentMoonSweptR.get(p.id) ?? 0;
    return Math.max(baseR, moonR);
  };

  const overlapsExisting = (
    x: number,
    y: number,
    outerR: number,
    minClearance = 224,
    ignorePlanetId: number | null = null
  ): boolean => {
    for (const p of planets) {
      if (p.orbitParentId !== null) continue; // accounted for via parent's sweptRadiusForPlanet
      if (ignorePlanetId !== null && p.id === ignorePlanetId) continue;
      if (isTrackPlanet(p)) {
        // Reserve wide sparse cosmic void (>= 245px) around every rail-track swept path!
        const d = pointToPlanetTrackDist(x, y, p);
        const railMargin = Math.max(minClearance, 245);
        if (d < outerR + planetOuterRadius(p) + railMargin) return true;
      } else {
        const d = Math.hypot(x - p.baseX, y - p.baseY);
        const minD = outerR + sweptRadiusForPlanet(p) + minClearance;
        if (d < minD) return true;
      }
    }
    return false;
  };

  const canPlaceOrbitingMoon = (
    host: Planet,
    orbitRadius: number,
    moonRadius: number,
    minClearance = 112
  ): boolean => {
    if (host.orbitParentId !== null || isTrackPlanet(host) || isStandaloneOrbiting(host)) {
      return false;
    }
    if (orbitRadius < planetOuterRadius(host) + moonRadius + 56) return false;
    const moonSweptR = orbitRadius + moonRadius;
    for (const q of planets) {
      if (q.id === host.id || q.orbitParentId === host.id) continue;
      if (isTrackPlanet(q)) {
        const d = pointToPlanetTrackDist(host.baseX, host.baseY, q);
        if (d < moonSweptR + planetOuterRadius(q) + Math.max(minClearance, 215)) return false;
      } else if (q.orbitParentId !== null) {
        const d = Math.hypot(host.baseX - q.baseX, host.baseY - q.baseY);
        if (d < moonSweptR + q.orbitRadius + planetOuterRadius(q) + minClearance) return false;
      } else {
        const d = Math.hypot(host.baseX - q.baseX, host.baseY - q.baseY);
        const qOuter = sweptRadiusForPlanet(q);
        if (d < moonSweptR + qOuter + minClearance) return false;
      }
    }
    return true;
  };

  const computeGravityRadius = (
    p: Pick<Planet, 'kind' | 'shape' | 'radius' | 'halfW' | 'halfH' | 'trackPoints'>
  ): number => {
    const outerR = p.shape === 'circle' ? p.radius : Math.hypot(p.halfW, p.halfH);
    if (p.trackPoints && p.trackPoints.length >= 2) {
      return Math.round(outerR + 178);
    }
    if (p.kind === 'singularity') {
      return Math.min(395, Math.max(335, Math.round(outerR + 235)));
    }
    if (p.kind === 'orbiting') {
      return Math.round(p.radius + 178);
    }
    return Math.min(345, Math.max(255, Math.round(outerR + 195)));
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
    const prevSwept = parentMoonSweptR.get(parent.id) ?? 0;
    parentMoonSweptR.set(parent.id, Math.max(prevSwept, orbitRadius + moonRadius));
    return moon;
  };

  const makeStandaloneOrbitingPlanet = (
    centerX: number,
    centerY: number,
    orbitRadius: number,
    planetRadius: number,
    orbitSpeed: number,
    startAngle: number,
    isBranch = true
  ): Planet => {
    const px = centerX + Math.cos(startAngle) * orbitRadius;
    const py = centerY + Math.sin(startAngle) * orbitRadius;
    const orb = makePlanet(px, py, 'orbiting', true, 'small');
    orb.radius = planetRadius;
    orb.halfW = planetRadius;
    orb.halfH = planetRadius;
    orb.cornerR = Math.floor(planetRadius * 0.4);
    orb.baseX = centerX;
    orb.baseY = centerY;
    orb.x = px;
    orb.y = py;
    orb.prevX = px;
    orb.prevY = py;
    orb.orbitParentId = null;
    orb.orbitRadius = orbitRadius;
    orb.orbitSpeed = orbitSpeed;
    orb.orbitAngle = startAngle;
    // Mirror circular orbit radius into moveAmpX/Y so renderer draws the dashed circular orbit path & minimap fits bounds
    orb.moveAmpX = orbitRadius;
    orb.moveAmpY = orbitRadius;
    orb.moveFreq = 0;
    orb.gravityRadius = Math.round(planetRadius + 190);
    orb.gravityStrength = 1200;
    orb.isBranch = isBranch;
    return orb;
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
      if (isTrackPlanet(q)) {
        const d = pointToPlanetTrackDist(x, y, q);
        if (d < planetOuterRadius(q) + radius + margin) return false;
      } else if (q.orbitParentId !== null) {
        const dParent = Math.hypot(x - q.baseX, y - q.baseY);
        if (Math.abs(dParent - q.orbitRadius) < planetOuterRadius(q) + radius + margin) {
          return false;
        }
      } else {
        const d = Math.hypot(x - q.baseX, y - q.baseY);
        const motionR =
          q.orbitParentId === null && q.orbitRadius > 0
            ? q.orbitRadius
            : Math.hypot(q.moveAmpX, q.moveAmpY);
        const qOuter = planetOuterRadius(q) + motionR;
        if (d < qOuter + radius + margin) return false;
      }
    }
    return true;
  };

  // Strict Wormhole Portal eligibility invariant:
  // NEVER on small (<62), orbiting, track-moving, rotating, crumble, molten, or phase planets!
  const isPortalEligiblePlanet = (p: Planet): boolean => {
    if (p.orbitParentId !== null || isTrackPlanet(p)) return false;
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
    const existingWeapons = droppedWeapons
      .filter((dw) => dw.planetId === p.id)
      .map((dw) => dw.angle);
    const existingSpikes = spikes.filter((s) => s.planetId === p.id).map((s) => s.angle);
    const existingBarrels = barrels.filter((b) => b.planetId === p.id).map((b) => b.angle);
    const allForbidden = [
      ...forbiddenAngles,
      ...existingPortals,
      ...existingPois,
      ...existingSprings,
      ...existingWeapons,
      ...existingSpikes,
      ...existingBarrels,
    ];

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
    // Fallback: pick the angle maximizing minimum angular clearance from all existing surface features
    let bestAng = -Math.PI / 2;
    let bestScore = -Infinity;
    for (let step = 0; step < 36; step++) {
      const ang = (step / 36) * Math.PI * 2 - Math.PI;
      let minSep = Math.PI;
      for (const fa of allForbidden) {
        minSep = Math.min(minSep, Math.abs(angleDiff(ang, fa)));
      }
      const pt = pointOnPlanetAtAngle(p, ang, altitude);
      const clearBonus = isPointClearOfOtherPlanets(pt.x, pt.y, spotRadius, p.id, 6) ? 10 : 0;
      const score = minSep + clearBonus;
      if (score > bestScore) {
        bestScore = score;
        bestAng = ang;
      }
    }
    return bestAng;
  };

  const addPortalPair = (
    pA: Planet,
    pB: Planet,
    pairId: number,
    color: string,
    forbiddenA: number[] = [],
    forbiddenB: number[] = [],
    allowGentleRotating = false
  ): boolean => {
    if (pA.id === pB.id) return false;
    const isEligible = (p: Planet): boolean => {
      if (isPortalEligiblePlanet(p)) return true;
      if (!allowGentleRotating) return false;
      if (p.orbitParentId !== null || isTrackPlanet(p)) return false;
      if (p.radius < 62 || planetOuterRadius(p) < 62) return false;
      if (Math.abs(p.spinSpeed) > 0.65) return false;
      return (
        p.kind !== 'crumble' &&
        p.kind !== 'molten' &&
        p.kind !== 'phase' &&
        p.kind !== 'orbiting'
      );
    };
    if (!isEligible(pA) || !isEligible(pB)) return false;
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
      ...droppedWeapons.filter((dw) => dw.planetId === p.id).map((dw) => dw.angle),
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
    if (p.orbitParentId !== null || isTrackPlanet(p)) return false;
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
    minDist = 880,
    maxDist = 1850,
    isBranchReturn = false
  ): boolean => {
    if (host.id === target.id) return false;
    if (
      !isSpringEligiblePlanet(host) ||
      target.orbitParentId !== null ||
      isTrackPlanet(target) ||
      isStandaloneOrbiting(target)
    ) {
      return false;
    }
    // Limit to 1 SpringPad per planet for clean UX
    if (springs.some((sp) => sp.planetId === host.id)) return false;

    const dirToTarget = Math.atan2(target.baseY - host.baseY, target.baseX - host.baseX);
    const baseAngle = dirToTarget - host.rotation;
    const forbidden = [
      ...portals.filter((pt) => pt.planetId === host.id).map((pt) => pt.angle),
      ...pois.filter((poi) => poi.planetId === host.id).map((poi) => poi.angle),
      ...spikes.filter((s) => s.planetId === host.id).map((s) => s.angle),
      ...barrels.filter((b) => b.planetId === host.id).map((b) => b.angle),
      ...droppedWeapons.filter((dw) => dw.planetId === host.id).map((dw) => dw.angle),
    ];

    // Sample all around host (including open-sky shoulders & far side) so springs NEVER sit under a neighbor's gravity pull!
    const offsets = [
      0,
      0.35,
      -0.35,
      0.7,
      -0.7,
      1.05,
      -1.05,
      1.4,
      -1.4,
      1.75,
      -1.75,
      2.1,
      -2.1,
      2.45,
      -2.45,
      2.8,
      -2.8,
      Math.PI,
    ];

    let bestCandidate: {
      padAngle: number;
      padPt: { x: number; y: number; nx: number; ny: number };
      launchDir: Vec2;
      launchSpeed: number;
      score: number;
    } | null = null;

    for (const off of offsets) {
      const padAngle = baseAngle + off;
      let tooClose = false;
      for (const fa of forbidden) {
        if (Math.abs(angleDiff(padAngle, fa)) < 0.72) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      const padPt = pointOnPlanetAtAngle(host, padAngle, 6);
      const springPt = pointOnPlanetAtAngle(host, padAngle, 10);
      const jumpApexPt = pointOnPlanetAtAngle(host, padAngle, 95);
      if (!isPointClearOfOtherPlanets(padPt.x, padPt.y, 18, host.id, 12)) continue;

      // STRICT OPEN-SKY ANTI-GRAVITY-PULL CHECK:
      // Reject if ANY other planet's gravity field can pull the player off the spring pad or off their jump apex above it!
      let openSkyClear = true;
      let minNeighborGravityClearance = Infinity;
      for (const q of planets) {
        if (q.id === host.id) continue;
        const dPadCur = Math.hypot(padPt.x - q.x, padPt.y - q.y);
        const dSpringCur = Math.hypot(springPt.x - q.x, springPt.y - q.y);
        const dApexCur = Math.hypot(jumpApexPt.x - q.x, jumpApexPt.y - q.y);

        let dSpringMin: number;
        let dApexMin: number;
        let sweptClear: number;

        if (isTrackPlanet(q)) {
          const dPadTrack = pointToPlanetTrackDist(padPt.x, padPt.y, q);
          const dSpringTrack = pointToPlanetTrackDist(springPt.x, springPt.y, q);
          const dApexTrack = pointToPlanetTrackDist(jumpApexPt.x, jumpApexPt.y, q);
          dSpringMin = Math.min(dPadCur, dSpringCur, dPadTrack, dSpringTrack);
          dApexMin = Math.min(dApexCur, dApexTrack);
          sweptClear = dSpringMin - planetOuterRadius(q);
        } else if (q.orbitParentId !== null) {
          const dPadOrb = Math.abs(Math.hypot(padPt.x - q.baseX, padPt.y - q.baseY) - q.orbitRadius);
          const dSpringOrb = Math.abs(
            Math.hypot(springPt.x - q.baseX, springPt.y - q.baseY) - q.orbitRadius
          );
          const dApexOrb = Math.abs(
            Math.hypot(jumpApexPt.x - q.baseX, jumpApexPt.y - q.baseY) - q.orbitRadius
          );
          dSpringMin = Math.min(dPadCur, dSpringCur, dPadOrb, dSpringOrb);
          dApexMin = Math.min(dApexCur, dApexOrb);
          sweptClear = dSpringMin - planetOuterRadius(q);
        } else {
          const dPadBase = Math.hypot(padPt.x - q.baseX, padPt.y - q.baseY);
          const dSpringBase = Math.hypot(springPt.x - q.baseX, springPt.y - q.baseY);
          const dApexBase = Math.hypot(jumpApexPt.x - q.baseX, jumpApexPt.y - q.baseY);
          const motionR = isStandaloneOrbiting(q)
            ? q.orbitRadius
            : Math.hypot(q.moveAmpX, q.moveAmpY);
          dSpringMin = Math.min(dPadCur, dSpringCur, dPadBase - motionR, dSpringBase - motionR);
          dApexMin = Math.min(dApexCur, dApexBase - motionR);
          sweptClear = Math.min(dPadBase, dSpringBase) - sweptRadiusForPlanet(q);
        }

        if (
          dSpringMin < q.gravityRadius + 42 ||
          dApexMin < q.gravityRadius + 28 ||
          sweptClear < 150
        ) {
          openSkyClear = false;
          break;
        }

        const margin = Math.min(dSpringMin - q.gravityRadius, dApexMin - q.gravityRadius);
        if (margin < minNeighborGravityClearance) {
          minNeighborGravityClearance = margin;
        }
      }
      if (!openSkyClear) continue;

      const dist = Math.hypot(target.baseX - padPt.x, target.baseY - padPt.y);
      if (dist < minDist || dist > maxDist) continue;

      const rawDir = normalize(target.baseX - padPt.x, target.baseY - padPt.y);
      const nDot = dot(rawDir.x, rawDir.y, padPt.nx, padPt.ny);
      let launchDir: Vec2;
      if (nDot >= 0.62) {
        launchDir = rawDir;
      } else {
        // Open-sky shoulder launch: blast cleanly outward into open sky while curving smoothly toward target
        // (springFlightTimer uses guided low-G flight so shoulder arcs glide effortlessly back to the hub!)
        const tanX = rawDir.x - padPt.nx * nDot;
        const tanY = rawDir.y - padPt.ny * nDot;
        const tanLen = Math.hypot(tanX, tanY);
        let unitTan: Vec2;
        if (tanLen > 0.08) {
          unitTan = { x: tanX / tanLen, y: tanY / tanLen };
        } else {
          // Exact antipode: pick whichever tangent side faces wider open sky
          const cw: Vec2 = { x: -padPt.ny, y: padPt.nx };
          const ccw: Vec2 = { x: padPt.ny, y: -padPt.nx };
          const probeCw = { x: jumpApexPt.x + cw.x * 110, y: jumpApexPt.y + cw.y * 110 };
          const probeCcw = { x: jumpApexPt.x + ccw.x * 110, y: jumpApexPt.y + ccw.y * 110 };
          let minCw = Infinity;
          let minCcw = Infinity;
          for (const q of planets) {
            if (q.id === host.id) continue;
            minCw = Math.min(minCw, Math.hypot(probeCw.x - q.baseX, probeCw.y - q.baseY) - q.gravityRadius);
            minCcw = Math.min(minCcw, Math.hypot(probeCcw.x - q.baseX, probeCcw.y - q.baseY) - q.gravityRadius);
          }
          unitTan = minCw >= minCcw ? cw : ccw;
        }
        launchDir = normalize(padPt.nx * 0.78 + unitTan.x * 0.62, padPt.ny * 0.78 + unitTan.y * 0.62);
      }

      // Check FULL launch path & flight corridor against ALL other planets (including orbiting moons & tracks!)
      // so spring trajectories cleanly clear intermediate planets and their gravity wells!
      let blocked = false;
      let minPathClearance = Infinity;
      const shoulderLaunch = nDot < 0.62;
      const arcApex: Vec2 = {
        x: padPt.x + launchDir.x * 230,
        y: padPt.y + launchDir.y * 230,
      };
      const flightA: Vec2 = { x: padPt.x, y: padPt.y };
      const flightB: Vec2 = { x: target.baseX, y: target.baseY };
      const flightSegments: [Vec2, Vec2][] = shoulderLaunch
        ? [
            [flightA, arcApex],
            [arcApex, flightB],
          ]
        : [[flightA, flightB]];

      for (const q of planets) {
        if (q.id === host.id || q.id === target.id) continue;
        if (isTrackPlanet(q)) {
          const segs = getTrackSegments(q);
          for (const [fa, fb] of flightSegments) {
            for (const [sa, sb] of segs) {
              const d = segmentToSegmentDist(fa, fb, sa, sb);
              const clear = d - planetOuterRadius(q);
              if (clear < 68) {
                blocked = true;
                break;
              }
              if (clear < minPathClearance) minPathClearance = clear;
            }
            if (blocked) break;
          }
          if (blocked) break;
        } else if (q.orbitParentId !== null) {
          // Orbiting moon: ensure the spring flight corridor clears its swept orbit ring unless orbiting host/target
          if (q.orbitParentId === host.id || q.orbitParentId === target.id) continue;
          const orbitSweptR = q.orbitRadius + planetOuterRadius(q);
          for (const [fa, fb] of flightSegments) {
            const d = pointToSegmentDist(q.baseX, q.baseY, fa.x, fa.y, fb.x, fb.y);
            const clear = d - orbitSweptR;
            if (clear < 44) {
              blocked = true;
              break;
            }
            if (clear < minPathClearance) minPathClearance = clear;
          }
          if (blocked) break;
        } else {
          const sweptR = sweptRadiusForPlanet(q);
          for (const [fa, fb] of flightSegments) {
            const d = pointToSegmentDist(q.baseX, q.baseY, fa.x, fa.y, fb.x, fb.y);
            const clear = d - sweptR;
            if (clear < 78) {
              blocked = true;
              break;
            }
            if (clear < minPathClearance) minPathClearance = clear;
          }
          if (blocked) break;
        }
      }
      if (blocked) continue;

      const clearanceScore = Math.min(minNeighborGravityClearance, 420) * 1.45;
      const pathScore = Math.min(minPathClearance, 360) * 1.15;
      const angleScore = nDot * 145;
      const score = clearanceScore + pathScore + angleScore;
      const launchSpeed = clamp(620 + dist * 0.96, 780, 1280);

      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          padAngle,
          padPt,
          launchDir,
          launchSpeed,
          score,
        };
      }
    }

    if (!bestCandidate) return false;

    springs.push({
      id: nextId++,
      planetId: host.id,
      angle: bestCandidate.padAngle,
      x: bestCandidate.padPt.x,
      y: bestCandidate.padPt.y,
      nx: bestCandidate.padPt.nx,
      ny: bestCandidate.padPt.ny,
      targetX: target.baseX,
      targetY: target.baseY,
      launchDirX: bestCandidate.launchDir.x,
      launchDirY: bestCandidate.launchDir.y,
      launchSpeed: bestCandidate.launchSpeed,
      color,
      compressAnim: 0,
      ...(isBranchReturn ? { isBranchReturn: true, pairedReturnSpawned: false } : {}),
    });
    markSafe(host.id, bestCandidate.padAngle);
    return true;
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

  // Free-hovering space sentinel (planetId = -1) placed at exact world coordinates (used around Rail-Track Zones!)
  const createSpaceHoverEnemy = (x: number, y: number, kind: EnemyKind): Enemy => {
    const tier: EnemyTier = isEliteEnemyKind(kind) ? 'elite' : 'normal';
    let radius = 14;
    let baseHp = 56 * stageDiff.enemyHpMult;
    let fireTimer = 1.5 + rng() * 1.2;
    let fireInterval = scaleFireInterval(3.2);
    let rewardDiamonds = 1;

    switch (kind) {
      case 'crystal':
        radius = 16;
        baseHp = 54 * stageDiff.enemyHpMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 2;
        break;
      case 'sniper_bee':
        radius = 13;
        baseHp = 50 * stageDiff.enemyHpMult;
        fireInterval = scaleFireInterval(
          clampedSector === 0 && clampedStage === 0 ? 3.8 : 3.2
        );
        fireTimer = 1.7 + rng() * 1.2;
        break;
      case 'gravity_jelly':
        radius = 16;
        baseHp = 66 * stageDiff.enemyHpMult;
        fireInterval = scaleFireInterval(3.5);
        fireTimer = 1.8 + rng() * 1.2;
        break;
      case 'repair_bee':
        radius = 13;
        baseHp = 54 * stageDiff.enemyHpMult;
        fireInterval = scaleFireInterval(2.8);
        fireTimer = 1.5 + rng() * 1.0;
        break;
      default:
        radius = 14;
        baseHp = 54 * stageDiff.enemyHpMult;
        fireInterval = scaleFireInterval(3.3);
        break;
    }

    if (fireInterval < 90) {
      fireTimer = Math.min(fireTimer, fireInterval);
    }

    const hp = scaleHp(baseHp);
    return {
      id: nextId++,
      kind,
      tier,
      planetId: -1,
      angle: 0,
      dir: rng() < 0.5 ? 1 : -1,
      speed: 0,
      x,
      y,
      homeX: x,
      homeY: y,
      vx: 0,
      vy: 0,
      nx: 0,
      ny: -1,
      radius,
      hp,
      maxHp: hp,
      shieldHp: 0,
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
      pairId: 0,
      hitFlash: 0,
      stunTimer: 0,
      contactCooldown: 0,
      dead: false,
      rewardDiamonds,
    };
  };

  const makeTrackPlanet = (spec: {
    radius: number;
    trackPoints: Vec2[];
    trackSpeed: number;
    trackProgress: number;
    trackDir: 1 | -1;
    trackLoop: boolean;
    trackPauseDuration: number;
    trackKind: RailTrackKind;
    trackGroupId?: number;
    isBranch?: boolean;
    kind?: PlanetKind;
  }): Planet => {
    const startPos = sampleTrackPoint(spec.trackPoints, spec.trackLoop, spec.trackProgress);
    const p = makePlanet(startPos.x, startPos.y, spec.kind ?? 'normal', true, 'small');
    p.radius = spec.radius;
    p.halfW = spec.radius;
    p.halfH = spec.radius;
    p.cornerR = Math.floor(spec.radius * 0.4);
    p.spinSpeed = 0;
    p.x = startPos.x;
    p.y = startPos.y;
    p.baseX = startPos.x;
    p.baseY = startPos.y;
    p.prevX = startPos.x;
    p.prevY = startPos.y;
    p.trackPoints = spec.trackPoints;
    p.trackSpeed = spec.trackSpeed;
    p.trackProgress = spec.trackProgress;
    p.trackDir = spec.trackDir;
    p.trackLoop = spec.trackLoop;
    p.trackPauseTimer = 0;
    p.trackPauseDuration = spec.trackPauseDuration;
    p.trackKind = spec.trackKind;
    if (spec.trackGroupId !== undefined) {
      p.trackGroupId = spec.trackGroupId;
    }
    p.gravityRadius = computeGravityRadius(p);
    p.gravityStrength = 1220;
    p.isBranch = !!spec.isBranch;
    return p;
  };

  let monster: Monster;
  let layoutName = '星域首领竞技场';
  let stageTitle: string;

  if (nodeKind === 'boss') {
    // ===== 6 RADICALLY DISTINCT BESPOKE KINETIC BOSS ARENAS (4 FREE-FLOATING + 2 ANCHORED!) =====
    const cfg = selectBossConfig(clampedSector, rng, forcedBossId);
    const bossHpMult = stageDiff.bossHpMult;

    let bossPlanet: Planet | null = null;
    let startPlanet!: Planet;
    const sanctuaryPlanets: Planet[] = []; // non-start, non-bossPlanet stationary/rotating islands for support enemies, barrels & MP orbs

    let bossFreeFloat = false;
    let bossHomeX = 0;
    let bossHomeY = 0;
    let bossMoveState: Monster['bossMoveState'] = 'orbit';
    let bossMoveTimer = 2.0;

    const addCircleIsland = (
      x: number,
      y: number,
      kind: PlanetKind,
      r: number,
      opts: { spin?: number; moltenOffset?: number; phaseOffset?: number; isSanctuary?: boolean } = {}
    ): Planet => {
      const p = makePlanet(x, y, kind, true, r >= 95 ? 'macro' : 'medium');
      p.radius = r;
      p.halfW = r;
      p.halfH = r;
      p.cornerR = Math.floor(r * 0.4);
      p.spinSpeed = opts.spin ?? 0;
      p.gravityRadius = computeGravityRadius(p);
      if (opts.moltenOffset !== undefined) p.moltenTimer = opts.moltenOffset;
      if (opts.phaseOffset !== undefined) p.phaseTimer = opts.phaseOffset;
      planets.push(p);
      markSafe(p.id, Math.atan2(-y, -x));
      if (kind === 'start') {
        startPlanet = p;
        markSafe(p.id, -Math.PI / 2);
      } else if (opts.isSanctuary !== false && kind !== 'monster') {
        sanctuaryPlanets.push(p);
      }
      return p;
    };

    const addBoxIsland = (
      x: number,
      y: number,
      kind: PlanetKind,
      halfW: number,
      halfH: number,
      cornerR: number,
      rotation: number,
      opts: { spin?: number; isSanctuary?: boolean } = {}
    ): Planet => {
      const p = makePlanet(x, y, kind, true, 'medium');
      p.shape = 'rounded_box';
      p.halfW = halfW;
      p.halfH = halfH;
      p.cornerR = cornerR;
      p.radius = Math.max(halfW, halfH);
      p.rotation = rotation;
      p.prevRotation = rotation;
      p.spinSpeed = opts.spin ?? 0;
      p.gravityRadius = computeGravityRadius(p);
      planets.push(p);
      markSafe(p.id, Math.atan2(-y, -x) - rotation);
      if (kind === 'start') {
        startPlanet = p;
        markSafe(p.id, -Math.PI / 2);
      } else if (opts.isSanctuary !== false && kind !== 'monster') {
        sanctuaryPlanets.push(p);
      }
      return p;
    };

    if (cfg.id === 'frost_whale') {
      // 1. 冰冠巨鲸 — PAUSE-THEN-REPOSITION FLOATING | Arena: 寒渊浮冰带 (NO center planet!)
      layoutName = '寒渊浮冰带';
      bossFreeFloat = true;
      bossHomeX = 0;
      bossHomeY = -30;
      bossMoveState = 'orbit';
      bossMoveTimer = 2.0;

      // SW gentle rotating ice sanctuary start planet
      addCircleIsland(-375, 255, 'start', 66, { spin: 0.48 });

      // 2 Horizontal Moving Ice-Rail Platforms spanning the open glacial trench + 1 East Vertical Ice Elevator Rail
      planets.push(
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: -245, y: -255 },
            { x: 245, y: -255 },
          ],
          trackSpeed: 84,
          trackProgress: 0,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.35,
          trackKind: 'horizontal',
          kind: 'ice',
        }),
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: -175, y: 255 },
            { x: 245, y: 255 },
          ],
          trackSpeed: 80,
          trackProgress: 420,
          trackDir: -1,
          trackLoop: false,
          trackPauseDuration: 0.35,
          trackKind: 'horizontal',
          kind: 'ice',
        }),
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: 415, y: -165 },
            { x: 415, y: 195 },
          ],
          trackSpeed: 78,
          trackProgress: 180,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.35,
          trackKind: 'vertical',
          kind: 'ice',
        })
      );

      // NW Rotating Ice Island + NE gentle rotating ice sanctuary
      addCircleIsland(-405, -50, 'rotating', 62, { spin: -0.68 });
      addCircleIsland(435, -345, 'ice', 56, { spin: 0.54 });

      // 1 Wide Standalone Orbiting Ice Planet on the far east flank
      planets.push(makeStandaloneOrbitingPlanet(675, 15, 130, 36, 0.45, Math.PI, false));
    } else if (cfg.id === 'twin_seraphs') {
      // 2. 双子星灵 — PAUSE-THEN-REPOSITION FLOATING | Arena: 双星协奏场
      layoutName = '双星协奏场';
      bossFreeFloat = true;
      bossHomeX = 0;
      bossHomeY = -80;
      bossMoveState = 'orbit';
      bossMoveTimer = 1.9;

      // 2 Rotating Binary Anchor Planets (west gentle rotating start & east rotating mirror)
      const westTwin = addCircleIsland(-400, 0, 'start', 68, { spin: 0.48 });
      const eastTwin = addCircleIsland(400, 0, 'rotating', 68, { spin: -0.58 });

      // Central Vertical Elevator Rail + 2 Opposing Horizontal Shuttle Rails (north & south)
      planets.push(
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: 0, y: -185 },
            { x: 0, y: 185 },
          ],
          trackSpeed: 84,
          trackProgress: 185,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'vertical',
        }),
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: -220, y: -345 },
            { x: 220, y: -345 },
          ],
          trackSpeed: 84,
          trackProgress: 0,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'horizontal',
        }),
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: -220, y: 345 },
            { x: 220, y: 345 },
          ],
          trackSpeed: 84,
          trackProgress: 440,
          trackDir: -1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'horizontal',
        })
      );

      // 2 Wide Orbiting Moons around the west & east rotating binary anchors (118+px clear of all rails!)
      planets.push(makeOrbitingMoon(westTwin, 195, 32, 0.48, Math.PI, 'orbiting'));
      planets.push(makeOrbitingMoon(eastTwin, 195, 32, -0.48, 0, 'orbiting'));
    } else if (cfg.id === 'void_god') {
      // 3. 噬星古神 — SLOW-DRIFT + TELEGRAPHED BLINK FLOATING | Arena: 裂隙深渊矩阵 (NO center ground!)
      layoutName = '裂隙深渊矩阵';
      bossFreeFloat = true;
      bossHomeX = 0;
      bossHomeY = 0;
      bossMoveState = 'stalk';
      bossMoveTimer = 1.8;

      // 4 Corner Sanctuaries (SW start gentle rotating, NE rotating, NW phase, SE phase)
      const swStart = addCircleIsland(-390, 250, 'start', 66, { spin: 0.46 });
      const neSanctuary = addCircleIsland(390, -250, 'rotating', 66, { spin: -0.52 });
      addCircleIsland(-385, -250, 'phase', 58, { phaseOffset: 0 });
      addCircleIsland(385, 250, 'phase', 58, { phaseOffset: 2.4 });

      // 2 Symmetric L-Shaped Corner Rail Planets sweeping upper-left & lower-right flanks
      planets.push(
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: -220, y: 110 },
            { x: -220, y: -110 },
            { x: -40, y: -110 },
          ],
          trackSpeed: 86,
          trackProgress: 0,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'l_shape',
        }),
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: 220, y: -110 },
            { x: 220, y: 110 },
            { x: 40, y: 110 },
          ],
          trackSpeed: 86,
          trackProgress: 0,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'l_shape',
        })
      );

      // 1 Paired Manual Wormhole Portal linking SW Start <-> NE Rotating Sanctuary
      addPortalPair(swStart, neSanctuary, 1, '#c77dff', [-Math.PI / 2], [], true);

      // 1 Wide Standalone Orbiting Void Planet on the north flank
      planets.push(makeStandaloneOrbitingPlanet(0, -395, 135, 34, 0.48, Math.PI * 0.5, false));
    } else if (cfg.id === 'glutton_prime') {
      // 4. 贪食原初巨兽 — ANCHORED MAW FORTRESS #1 | Arena: 饕餮引力井
      layoutName = '饕餮引力井';
      bossFreeFloat = false;
      bossPlanet = addCircleIsland(0, 0, 'monster', 98, { isSanctuary: false });
      bossPlanet.gravityRadius = 350;

      // Dynamic outer kinetic ring: SW gentle rotating start, NW rotating slingshot, SE open-sky anchor
      const swStart = addCircleIsland(-355, 315, 'start', 66, { spin: 0.55 });
      addCircleIsland(-395, -245, 'rotating', 62, { spin: -0.78 });
      const seAnchor = addCircleIsland(320, 420, 'normal', 62);

      // 2 Sliding Rail Platforms (north horizontal + east vertical) sweeping outside the moon ring
      planets.push(
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: -175, y: -415 },
            { x: 215, y: -415 },
          ],
          trackSpeed: 76,
          trackProgress: 195,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.35,
          trackKind: 'horizontal',
        }),
        makeTrackPlanet({
          radius: 44,
          trackPoints: [
            { x: 420, y: -215 },
            { x: 420, y: 185 },
          ],
          trackSpeed: 80,
          trackProgress: 200,
          trackDir: -1,
          trackLoop: false,
          trackPauseDuration: 0.35,
          trackKind: 'vertical',
        })
      );

      // 2 Wide Orbiting Rescue Moons around the central Maw Planet
      planets.push(makeOrbitingMoon(bossPlanet, 268, 34, 0.42, 0, 'orbiting'));
      planets.push(makeOrbitingMoon(bossPlanet, 268, 34, 0.42, Math.PI, 'orbiting'));

      // 1 Open-Sky Escape SpringPad only if it passes strict neighbor-gravity clearance
      tryAddSpringPad(seAnchor, swStart, '#00f5d4', 420, 950);
    } else if (cfg.id === 'forge_tyrant') {
      // 5. 熔核/锻炉暴君 — SLOW FLOATING DREADNOUGHT | Arena: 熔炉齿轮传送带 (NO center static planet!)
      layoutName = '熔炉齿轮传送带';
      bossFreeFloat = true;
      bossHomeX = 0;
      bossHomeY = 0;
      bossMoveState = 'orbit';
      bossMoveTimer = 2.2;

      // Signature 4-Planet Closed-Loop Mario Conveyor Belt patrolling the open foundry crucible!
      const loopPts: Vec2[] = [
        { x: -270, y: -210 },
        { x: 270, y: -210 },
        { x: 270, y: 210 },
        { x: -270, y: 210 },
      ];
      const perimeter = trackTotalLength(loopPts, true);
      for (let i = 0; i < 4; i++) {
        planets.push(
          makeTrackPlanet({
            radius: 42,
            trackPoints: loopPts,
            trackSpeed: 88,
            trackProgress: (i / 4) * perimeter,
            trackDir: 1,
            trackLoop: true,
            trackPauseDuration: 0,
            trackKind: 'conveyor',
            trackGroupId: 1,
          })
        );
      }

      // 2 Rotating Iron Bastions (west start gentle rotating & east rotating) + North/South Rotating Molten Gears
      addBoxIsland(-475, 0, 'start', 52, 66, 20, 0, { spin: 0.45 });
      addBoxIsland(475, 0, 'rotating', 52, 66, 20, 0, { spin: -0.52 });
      addCircleIsland(0, -400, 'molten', 60, { spin: 0.62, moltenOffset: 0 });
      addCircleIsland(0, 400, 'molten', 60, { spin: -0.62, moltenOffset: 2.6 });
    } else {
      // 6. 棱镜织网者 — ANCHORED GEOMETRIC WEAVER #2 | Arena: 星穹万花镜阵
      layoutName = '星穹万花镜阵';
      bossFreeFloat = false;
      bossPlanet = addCircleIsland(0, 0, 'monster', 92, { isSanctuary: false });
      bossPlanet.gravityRadius = 345;

      // 3 Rotating Mirror Monolith Platforms in a wide equilateral triangle (dist = 465, 90° / 210° / 330°)
      const monolithDist = 465;
      const deg = Math.PI / 180;
      addBoxIsland(
        Math.cos(90 * deg) * monolithDist,
        Math.sin(90 * deg) * monolithDist,
        'start',
        68,
        38,
        16,
        0,
        { spin: 0.45 }
      );
      addBoxIsland(
        Math.cos(210 * deg) * monolithDist,
        Math.sin(210 * deg) * monolithDist,
        'rotating',
        68,
        38,
        16,
        -Math.PI / 3,
        { spin: 0.52 }
      );
      addBoxIsland(
        Math.cos(330 * deg) * monolithDist,
        Math.sin(330 * deg) * monolithDist,
        'rotating',
        68,
        38,
        16,
        Math.PI / 3,
        { spin: -0.52 }
      );

      // 3 Sliding Crystal Rail Platforms (1 north horizontal, 2 west/east vertical) clear of the orbiting moon!
      planets.push(
        makeTrackPlanet({
          radius: 42,
          trackPoints: [
            { x: -185, y: -385 },
            { x: 185, y: -385 },
          ],
          trackSpeed: 82,
          trackProgress: 185,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'horizontal',
        }),
        makeTrackPlanet({
          radius: 42,
          trackPoints: [
            { x: -360, y: 115 },
            { x: -360, y: 360 },
          ],
          trackSpeed: 78,
          trackProgress: 40,
          trackDir: 1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'vertical',
        }),
        makeTrackPlanet({
          radius: 42,
          trackPoints: [
            { x: 360, y: 115 },
            { x: 360, y: 360 },
          ],
          trackSpeed: 78,
          trackProgress: 205,
          trackDir: -1,
          trackLoop: false,
          trackPauseDuration: 0.3,
          trackKind: 'vertical',
        })
      );

      // 1 Wide Orbiting Moon around the central Crystal Prism
      planets.push(makeOrbitingMoon(bossPlanet, 258, 32, 0.44, -Math.PI / 2, 'orbiting'));
    }

    // Spawn progressive biome support enemies ONLY on sanctuary islands (NEVER on startPlanet or bossPlanet!)
    const supportCandidates = [...sanctuaryPlanets];
    shuffleInPlace(supportCandidates);
    const supportCount = clamp(
      Math.round((3.0 + clampedSector * 0.65) * stageDiff.enemyCountScale),
      2,
      5
    );
    const firstBossSupportAngleByPlanet = new Map<number, number>();
    const firstBossSupportKindByPlanet = new Map<number, EnemyKind>();
    for (let s = 0; s < supportCount && supportCandidates.length > 0; s++) {
      const rp = supportCandidates[s % supportCandidates.length];
      if (rp.id === startPlanet.id || (bossPlanet && rp.id === bossPlanet.id)) continue;
      const unstableSurface = rp.kind === 'crumble' || rp.kind === 'phase';
      const existingAng = firstBossSupportAngleByPlanet.get(rp.id);
      const existingKind = firstBossSupportKindByPlanet.get(rp.id);
      const outwardAng = Math.atan2(rp.baseY, rp.baseX) - rp.rotation;
      let sKind: EnemyKind;
      let spawnAng: number;
      if (existingAng !== undefined && existingKind !== undefined) {
        sKind = pickComplementaryEnemy(clampedSector, clampedStage, existingKind, unstableSurface, rng);
        spawnAng =
          outwardAng + (angleDiff(outwardAng, existingAng) >= 0 ? -1 : 1) * (0.95 + rng() * 0.35);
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
      const clearFromBoss = bossPlanet
        ? created.planetId !== bossPlanet.id &&
          Math.hypot(created.homeX - bossPlanet.baseX, created.homeY - bossPlanet.baseY) >
            planetOuterRadius(bossPlanet) + 150
        : Math.hypot(created.homeX - bossHomeX, created.homeY - bossHomeY) > 210;
      if (clearFromBoss) {
        enemies.push(created);
      }
    }

    // Place 2 Explosive Plasma Barrels on sanctuary islands (never on startPlanet or bossPlanet!)
    const bossBarrelHosts = [...sanctuaryPlanets].sort((a, b) => {
      const aBusy =
        (portals.some((pt) => pt.planetId === a.id) ? 1 : 0) +
        (springs.some((sp) => sp.planetId === a.id) ? 1 : 0);
      const bBusy =
        (portals.some((pt) => pt.planetId === b.id) ? 1 : 0) +
        (springs.some((sp) => sp.planetId === b.id) ? 1 : 0);
      return aBusy - bBusy;
    });
    let bossBarrelsPlaced = 0;
    for (const bp of bossBarrelHosts) {
      if (bossBarrelsPlaced >= 2) break;
      const bossFacingAng = Math.atan2(-bp.baseY, -bp.baseX) - bp.rotation;
      if (tryAddBarrelOnPlanet(bp, [bossFacingAng])) {
        bossBarrelsPlaced++;
      }
    }

    // Add 2 MP orbs (value 14) across sanctuary islands (0 ambient diamonds on Boss!)
    for (let i = 0; i < Math.min(2, sanctuaryPlanets.length); i++) {
      const p = sanctuaryPlanets[i];
      const mAng = pickSurfaceSpotAngle(p, 14, 24, [], 0.65);
      const ptB = pointOnPlanetAtAngle(p, mAng, 24);
      pickups.push({
        id: nextId++,
        kind: 'mp_orb',
        x: ptB.x,
        y: ptB.y,
        planetId: p.id,
        angle: mAng,
        altitude: 24,
        vx: 0,
        vy: 0,
        freeFlying: false,
        collected: false,
        bobPhase: rng() * Math.PI * 2,
        value: 14,
      });
    }

    // Boss Parasitic Cores (scaled by stageDiff.bossHpMult)
    const coreOriginX = bossPlanet ? bossPlanet.x : bossHomeX;
    const coreOriginY = bossPlanet ? bossPlanet.y : bossHomeY;
    const coreOrbitDist = bossPlanet ? bossPlanet.radius + 48 : 84;
    const cores: MonsterCore[] = [];
    for (let c = 0; c < cfg.coreCount; c++) {
      const ca = (c / cfg.coreCount) * Math.PI * 2;
      const cHp = scaleHp(cfg.baseCoreHp * bossHpMult);
      cores.push({
        id: nextId++,
        orbitAngle: ca,
        orbitDist: coreOrbitDist,
        x: coreOriginX + Math.cos(ca) * coreOrbitDist,
        y: coreOriginY + Math.sin(ca) * coreOrbitDist,
        radius: 17,
        hp: cHp,
        maxHp: cHp,
        hitFlash: 0,
        dead: false,
      });
    }

    const bossMaxHp = scaleHp(cfg.baseHp * bossHpMult);
    if (bossFreeFloat) {
      monster = {
        planetId: -1,
        angle: -Math.PI / 2,
        x: bossHomeX,
        y: bossHomeY,
        nx: 0,
        ny: -1,
        radius: 44,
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
        bossFreeFloat: true,
        bossHomeX,
        bossHomeY,
        bossVx: 0,
        bossVy: 0,
        bossMoveTimer,
        bossMoveState,
        bossTargetX: bossHomeX,
        bossTargetY: bossHomeY,
        vulnerable: false,
        fed: false,
      };
    } else {
      const anchoredPlanet = bossPlanet!;
      const bossPt = pointOnPlanetAtAngle(anchoredPlanet, -Math.PI / 2, 22);
      monster = {
        planetId: anchoredPlanet.id,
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
        bossFreeFloat: false,
        bossHomeX: bossPt.x,
        bossHomeY: bossPt.y,
        bossVx: 0,
        bossVy: 0,
        bossMoveTimer: 0,
        bossMoveState: 'orbit',
        bossTargetX: bossPt.x,
        bossTargetY: bossPt.y,
        vulnerable: false,
        fed: false,
      };
    }

    stageTitle = `${stageCode} · BOSS ${cfg.name}（${layoutName}）`;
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
    const standaloneOrbiters: Planet[] = [];
    const mainRoute: Planet[] = [startPlanet];
    const wings: WingRecord[] = [];
    const orbitalHubIds = new Set<number>();
    const corridorPlanetIds = new Set<number>();
    const railAnchorIds = new Set<number>();
    const branchHopDepth = new Map<number, number>([[startPlanet.id, 0]]);
    let corridorChain: Planet[] = [];

    const ALL_RAIL_KINDS: RailTrackKind[] = ['horizontal', 'vertical', 'l_shape', 'conveyor'];
    const usedRailKinds: RailTrackKind[] = [];
    let nextTrackGroupId = 1;
    const pendingRailHoverEnemies: Array<{ x: number; y: number; kind: EnemyKind }> = [];
    const pendingOrbiterHoverEnemies: Array<{ x: number; y: number; kind: EnemyKind }> = [];

    const isHugeMap = mapComplexity === 'huge';
    const isNormalMap = mapComplexity === 'normal';
    const maxBouncePlanets = isHugeMap
      ? clampedSector === 0 && clampedStage <= 1
        ? 2
        : 3
      : isNormalMap
        ? 2
        : clampedSector === 0 && clampedStage <= 1
          ? 1
          : 2;
    const wingStaticCap = isHugeMap ? 68 : isNormalMap ? 42 : 21;
    const countBouncePlanets = (): number => planets.filter((p) => p.kind === 'bounce').length;

    const countStaticPlanets = (): number =>
      planets.filter(
        (p) => p.orbitParentId === null && !isTrackPlanet(p) && !isStandaloneOrbiting(p)
      ).length;

    const pickBiomePlanetKind = (
      preferCalm = false,
      preferSlingshot = false,
      allowUnstable = true
    ): PlanetKind => {
      const canBounce = countBouncePlanets() < maxBouncePlanets;
      if (preferCalm) {
        if (clampedSector === 1 && rng() < 0.35) return 'ice';
        if (clampedSector === 3 && rng() < 0.35) return 'singularity';
        return 'normal';
      }
      if (preferSlingshot) {
        const sRoll = rng();
        if (sRoll < 0.54) return 'rotating';
        if (sRoll < 0.88) return 'conveyor';
        if (canBounce && sRoll < 0.94) return 'bounce';
        return 'normal';
      }

      const roll = rng();
      if (clampedSector === 0) {
        // Gentle terrain ramp in Sector 1 with crisp normal/rotating/conveyor planets (~5% bounce, strictly capped!)
        if (clampedStage === 0) {
          if (canBounce && roll < 0.05) return 'bounce';
          if (roll < 0.28) return 'rotating';
          if (roll < 0.4) return 'conveyor';
          if (allowUnstable && roll < 0.45) return 'crumble';
          return 'normal';
        }
        if (clampedStage === 1) {
          if (canBounce && roll < 0.05) return 'bounce';
          if (roll < 0.29) return 'rotating';
          if (roll < 0.47) return 'conveyor';
          if (allowUnstable && roll < 0.56) return 'crumble';
          return 'normal';
        }
        if (canBounce && roll < 0.05) return 'bounce';
        if (allowUnstable && roll < 0.19) return 'crumble';
        if (roll < 0.45) return 'rotating';
        if (roll < 0.67) return 'conveyor';
        return 'normal';
      }
      if (clampedSector === 1) {
        const crumbleCutoff = clampedStage === 0 ? 0.42 : 0.48;
        if (roll < 0.3) return 'ice';
        if (allowUnstable && roll < crumbleCutoff) return 'crumble';
        if (roll < 0.68) return 'conveyor';
        if (roll < 0.82) return 'rotating';
        if (canBounce && roll < 0.87) return 'bounce';
        return 'normal';
      }
      if (clampedSector === 2) {
        const moltenCutoff = clampedStage === 0 ? 0.42 : 0.48;
        if (roll < 0.28) return 'rotating';
        if (allowUnstable && roll < moltenCutoff) return 'molten';
        if (roll < 0.7) return 'conveyor';
        if (allowUnstable && roll < 0.82) return 'crumble';
        if (canBounce && roll < 0.87) return 'bounce';
        return 'normal';
      }
      // Sector 3: Void Abyss
      const phaseCutoff = clampedStage === 0 ? 0.18 : 0.23;
      if (allowUnstable && roll < phaseCutoff) return 'phase';
      if (roll < 0.5) return 'singularity';
      if (roll < 0.68) return 'conveyor';
      if (roll < 0.82) return 'rotating';
      if (allowUnstable && roll < 0.9) return 'crumble';
      if (canBounce && roll < 0.94) return 'bounce';
      return 'normal';
    };

    const getStepGapRange = (
      parent: Planet,
      parentHasMoons: boolean,
      candHasMoons: boolean
    ): [number, number] => {
      if (parentHasMoons || candHasMoons) return [128, 162];
      if (parent.kind === 'bounce' || parent.kind === 'rotating') return [180, 218];
      return [136, 178];
    };

    // Places a new planet jump-reachable from `parent` with airy gaps & wide >=218px non-adjacent clearance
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
        moonCount?: 1 | 2;
        minOtherClearance?: number;
        customGapRange?: [number, number];
        lowGravity?: boolean;
      }
    ): Planet | null => {
      const safeKind: PlanetKind =
        opts.kind === 'bounce' && countBouncePlanets() >= maxBouncePlanets ? 'normal' : opts.kind;
      const sizeTier = opts.sizeTier ?? 'medium';
      const attachMoons = !!opts.attachMoons;
      const forceCircle = !!opts.forceCircle || attachMoons;
      const jitter = opts.angleJitter ?? 0.42;
      const minOtherClearance = attachMoons
        ? Math.max(165, Math.min(198, opts.minOtherClearance ?? 182))
        : Math.max(218, opts.minOtherClearance ?? 232);

      const parentHasMoons = orbitingMoons.some((m) => m.orbitParentId === parent.id);
      const parentSweptR = sweptRadiusForPlanet(parent);
      const [minGap, maxGap] =
        opts.customGapRange && !parentHasMoons && !attachMoons
          ? opts.customGapRange
          : getStepGapRange(parent, parentHasMoons, attachMoons);

      const tryCandidate = (cand: Planet, ang: number, gap: number, clearance: number): boolean => {
        const baseOuter = planetOuterRadius(cand);
        const moonR = attachMoons ? 30 + Math.round(rng() * 6) : 0; // 30..36
        const orbitR = attachMoons ? Math.round(baseOuter + 156 + rng() * 38) : 0; // parent.r + 156..194 (~120..164px gap)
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
            cand.gravityRadius = Math.round(planetOuterRadius(cand) + 185);
          }
          planets.push(cand);

          if (attachMoons && canPlaceOrbitingMoon(cand, orbitR, moonR, 110)) {
            const speed = (rng() < 0.5 ? 1 : -1) * (0.38 + rng() * 0.18); // ±0.38..0.56 rad/s
            const startAng = rng() * Math.PI * 2;
            const moonCount = opts.moonCount ?? (sizeTier === 'macro' ? 2 : rng() < 0.65 ? 2 : 1);
            const moonA = makeOrbitingMoon(cand, orbitR, moonR, speed, startAng, 'orbiting');
            planets.push(moonA);
            orbitingMoons.push(moonA);
            if (moonCount >= 2) {
              const moonB = makeOrbitingMoon(
                cand,
                orbitR,
                moonR,
                speed,
                startAng + Math.PI,
                'orbiting'
              );
              planets.push(moonB);
              orbitingMoons.push(moonB);
            }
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
        const cand = makePlanet(0, 0, safeKind, forceCircle, sizeTier);
        if (tryCandidate(cand, ang, gap, minOtherClearance)) return cand;
      }

      // Phase 2: Deterministic angular fan sweep around desiredAngle
      const fallbackCand = makePlanet(0, 0, safeKind, true, sizeTier);
      const midGap = (minGap + maxGap) * 0.5;
      const phase2Clearance = attachMoons ? 132 : Math.max(204, minOtherClearance - 18);
      for (let step = 0; step < 36; step++) {
        const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 18);
        const ang = desiredAngle + offset;
        if (tryCandidate(fallbackCand, ang, midGap, phase2Clearance)) {
          return fallbackCand;
        }
      }

      return null;
    };

    // ===== MARIO-STYLE SPARSE FIXED-TRACK MOVING PLANET ZONES =====
    let earlyRailShootersSpawned = 0;
    const pickRailHoverEnemyKind = (slotIdx: number, totalSlots: number): EnemyKind => {
      if (clampedSector === 0) {
        if (clampedStage === 0) {
          // Gentle 1-1: mostly crystal + at most 1 shooter across the stage
          if (earlyRailShootersSpawned < 1 && rng() < 0.35) {
            earlyRailShootersSpawned++;
            return 'sniper_bee';
          }
          return 'crystal';
        }
        if (clampedStage === 1) {
          // Gentle 1-2: mostly crystal + at most 1 shooter across the stage
          if (earlyRailShootersSpawned < 1 && rng() < 0.45) {
            earlyRailShootersSpawned++;
            return 'sniper_bee';
          }
          return 'crystal';
        }
        const r = rng();
        if (r < 0.48) return 'crystal';
        if (r < 0.84) return 'sniper_bee';
        return 'gravity_jelly';
      }
      if (clampedSector === 1) {
        return slotIdx % 2 === 0 ? 'gravity_jelly' : 'sniper_bee';
      }
      if (clampedSector === 2) {
        if (slotIdx === totalSlots - 1 && totalSlots >= 2 && rng() < 0.35) {
          return 'repair_bee';
        }
        return rng() < 0.58 ? 'sniper_bee' : 'gravity_jelly';
      }
      return slotIdx % 2 === 0 ? 'gravity_jelly' : 'sniper_bee';
    };

    const pickNextRailKind = (preferClassic = false): RailTrackKind => {
      const remaining = ALL_RAIL_KINDS.filter((k) => !usedRailKinds.includes(k));
      const pool = remaining.length > 0 ? remaining : ALL_RAIL_KINDS;
      if (preferClassic && clampedSector === 0 && clampedStage === 0) {
        const r = rng();
        if (r < 0.35 && pool.includes('horizontal')) return 'horizontal';
        if (r < 0.6 && pool.includes('vertical')) return 'vertical';
        if (r < 0.85 && pool.includes('conveyor')) return 'conveyor';
        if (pool.includes('l_shape')) return 'l_shape';
      }
      return pool[Math.floor(rng() * pool.length)];
    };

    interface RailCandidateLayout {
      trackPlanets: Planet[];
      exitX: number;
      exitY: number;
      exitR: number;
      exitDir: number;
      hoverSpots: Vec2[];
      pickupSpots: Array<{ x: number; y: number; kind: 'diamond' | 'mp_orb' }>;
    }

    const canPlaceRailLayout = (anchor: Planet, layout: RailCandidateLayout): boolean => {
      const anchorOuter = planetOuterRadius(anchor);

      // 1. Check every proposed track planet's full swept polyline against ALL existing planets
      for (const tp of layout.trackPlanets) {
        const tpSegs = getTrackSegments(tp);
        for (const q of planets) {
          if (q.id === anchor.id) {
            const dAnchor = pointToTrackSegmentsDist(q.baseX, q.baseY, tpSegs);
            if (dAnchor < anchorOuter + tp.radius + 95) return false;
          } else if (isTrackPlanet(q)) {
            const qSegs = getTrackSegments(q);
            for (const [a1, a2] of tpSegs) {
              for (const [b1, b2] of qSegs) {
                if (segmentToSegmentDist(a1, a2, b1, b2) < tp.radius + planetOuterRadius(q) + 245) {
                  return false;
                }
              }
            }
          } else if (q.orbitParentId !== null) {
            const dParent = pointToTrackSegmentsDist(q.baseX, q.baseY, tpSegs);
            if (dParent < q.orbitRadius + planetOuterRadius(q) + tp.radius + 205) {
              return false;
            }
          } else {
            // Strict >= 245px sparse cosmic void around the entire rail corridor!
            const dStatic = pointToTrackSegmentsDist(q.baseX, q.baseY, tpSegs);
            if (dStatic < sweptRadiusForPlanet(q) + tp.radius + 245) return false;
          }
        }
      }

      // 2. Check proposed track planets against each other (different trackGroupIds never overlap!)
      for (let i = 0; i < layout.trackPlanets.length; i++) {
        for (let j = i + 1; j < layout.trackPlanets.length; j++) {
          const a = layout.trackPlanets[i];
          const b = layout.trackPlanets[j];
          if (a.trackGroupId !== undefined && a.trackGroupId === b.trackGroupId) continue;
          const segsA = getTrackSegments(a);
          const segsB = getTrackSegments(b);
          for (const [a1, a2] of segsA) {
            for (const [b1, b2] of segsB) {
              if (segmentToSegmentDist(a1, a2, b1, b2) < a.radius + b.radius + 92) {
                return false;
              }
            }
          }
        }
      }

      // 3. Check Exit Anchor against all existing planets & proposed track planets
      for (const q of planets) {
        if (q.orbitParentId !== null) continue;
        if (isTrackPlanet(q)) {
          const d = pointToPlanetTrackDist(layout.exitX, layout.exitY, q);
          if (d < layout.exitR + planetOuterRadius(q) + 245) return false;
        } else {
          const d = Math.hypot(layout.exitX - q.baseX, layout.exitY - q.baseY);
          if (d < layout.exitR + sweptRadiusForPlanet(q) + 215) return false;
        }
      }
      for (const tp of layout.trackPlanets) {
        const d = pointToTrackSegmentsDist(layout.exitX, layout.exitY, getTrackSegments(tp));
        if (d < layout.exitR + tp.radius + 95) return false;
      }

      return true;
    };

    const buildRailCandidate = (
      anchor: Planet,
      kind: RailTrackKind,
      signX: 1 | -1,
      signY: 1 | -1,
      verticalClimb: boolean,
      exitIsMacro: boolean,
      isBranch: boolean
    ): RailCandidateLayout => {
      const rA = planetOuterRadius(anchor);
      const exitR = exitIsMacro ? 98 : 66;
      const isGentleEarly = clampedSector === 0 && clampedStage <= 1;
      const speedBoost = clampedSector * 4 + clampedStage * 2;
      const trackPlanets: Planet[] = [];
      const hoverSpots: Vec2[] = [];
      const pickupSpots: Array<{ x: number; y: number; kind: 'diamond' | 'mp_orb' }> = [];

      if (kind === 'horizontal') {
        const count = isGentleEarly ? 2 : rng() < 0.58 ? 3 : 2;
        const r = 40 + Math.round(rng() * 4); // 40..44
        const span = 166 + Math.round(rng() * 48); // 166..214
        const gap = 124 + Math.round(rng() * 24); // 124..148 airy rail hops!
        const baseY = anchor.baseY;
        let curFarX = anchor.baseX + signX * rA;

        for (let i = 0; i < count; i++) {
          const xNear = curFarX + signX * (gap + r);
          const xFar = xNear + signX * span;
          const yOff = i % 2 === 1 ? (signY > 0 ? 22 : -22) : 0;
          const railY = baseY + yOff;
          const pts: Vec2[] = [
            { x: xNear, y: railY },
            { x: xFar, y: railY },
          ];
          const spd = clamp(
            (isGentleEarly ? 70 : 76) + Math.round(rng() * 22) + speedBoost,
            68,
            105
          );
          const startAtFar = i % 2 === 1;
          trackPlanets.push(
            makeTrackPlanet({
              radius: r,
              trackPoints: pts,
              trackSpeed: spd,
              trackProgress: startAtFar ? span : 0,
              trackDir: startAtFar ? -1 : 1,
              trackLoop: false,
              trackPauseDuration: 0.35,
              trackKind: 'horizontal',
              isBranch,
            })
          );

          // Spacious floating sentinels well off the rail (178..204px) for clean dodging!
          const midX = (xNear + xFar) * 0.5;
          const hoverSide = i % 2 === 0 ? -1 : 1;
          hoverSpots.push({ x: midX, y: railY + hoverSide * (178 + Math.round(rng() * 26)) });

          // Floating jump-arc pickup leading onto this rail
          const gapMidX = curFarX + signX * (gap * 0.5);
          pickupSpots.push({
            x: gapMidX,
            y: baseY - 34,
            kind: i === 1 ? 'mp_orb' : 'diamond',
          });

          curFarX = xFar + signX * r;
        }

        // Strict low hover density: max 1 in Sector 1, max 1-2 in Sector 2+
        const maxHovers =
          clampedSector === 0 ? 1 : count >= 3 || rng() < 0.55 ? 2 : 1;
        const trimmedHovers =
          maxHovers === 1 && hoverSpots.length > 1
            ? [hoverSpots[Math.floor(hoverSpots.length / 2)]]
            : hoverSpots.slice(0, Math.min(maxHovers, hoverSpots.length));
        const exitX = curFarX + signX * (gap + exitR);
        const exitY = baseY;
        pickupSpots.push({
          x: curFarX + signX * (gap * 0.5),
          y: baseY - 34,
          kind: 'diamond',
        });

        return {
          trackPlanets,
          exitX,
          exitY,
          exitR,
          exitDir: signX > 0 ? 0 : Math.PI,
          hoverSpots: trimmedHovers,
          pickupSpots: pickupSpots.slice(0, 3),
        };
      }

      if (kind === 'vertical') {
        const count = isGentleEarly ? 2 : rng() < 0.58 ? 3 : 2;
        const r = 40 + Math.round(rng() * 4);
        const gap = 124 + Math.round(rng() * 24); // 124..148

        if (verticalClimb) {
          // Vertical-climbing elevator shaft (oscillating straight up/down, sparse flanking sentinels!)
          const spanY = 172 + Math.round(rng() * 42);
          let curFarY = anchor.baseY + signY * rA;

          for (let i = 0; i < count; i++) {
            const yNear = curFarY + signY * (gap + r);
            const yFar = yNear + signY * spanY;
            const railX = anchor.baseX + (i % 2 === 1 ? signX * 26 : 0);
            const pts: Vec2[] = [
              { x: railX, y: yNear },
              { x: railX, y: yFar },
            ];
            const spd = clamp(
              (isGentleEarly ? 66 : 72) + Math.round(rng() * 20) + speedBoost,
              64,
              98
            );
            const startAtFar = i % 2 === 1;
            trackPlanets.push(
              makeTrackPlanet({
                radius: r,
                trackPoints: pts,
                trackSpeed: spd,
                trackProgress: startAtFar ? spanY : 0,
                trackDir: startAtFar ? -1 : 1,
                trackLoop: false,
                trackPauseDuration: 0.35,
                trackKind: 'vertical',
                isBranch,
              })
            );

            const midY = (yNear + yFar) * 0.5;
            const flankSide = i % 2 === 0 ? 1 : -1;
            hoverSpots.push({ x: railX + flankSide * (180 + Math.round(rng() * 24)), y: midY });
            pickupSpots.push({
              x: anchor.baseX + (i % 2 === 0 ? -24 : 24),
              y: curFarY + signY * (gap * 0.5),
              kind: i === 1 ? 'mp_orb' : 'diamond',
            });

            curFarY = yFar + signY * r;
          }

          const maxVertHovers = clampedSector === 0 ? 1 : rng() < 0.5 ? 2 : 1;
          const exitX = anchor.baseX;
          const exitY = curFarY + signY * (gap + exitR);
          return {
            trackPlanets,
            exitX,
            exitY,
            exitR,
            exitDir: signY > 0 ? Math.PI / 2 : -Math.PI / 2,
            hoverSpots: hoverSpots.slice(0, Math.min(maxVertHovers, hoverSpots.length)),
            pickupSpots: pickupSpots.slice(0, 3),
          };
        }

        // Classic Super Mario side-scrolling staggered vertical lifts (alternating up/down phase!)
        const spanY = 180 + Math.round(rng() * 40); // 180..220
        const stepY = signY * (18 + Math.round(rng() * 28)); // gentle rising/descending staircase
        let curEdgeX = anchor.baseX + signX * rA;
        let lastCy = anchor.baseY;

        for (let i = 0; i < count; i++) {
          const cx = curEdgeX + signX * (gap + r);
          const cy = anchor.baseY + (i + 1) * stepY;
          const yTop = cy - spanY * 0.5;
          const yBot = cy + spanY * 0.5;
          const pts: Vec2[] = [
            { x: cx, y: yTop },
            { x: cx, y: yBot },
          ];
          const spd = clamp(
            (isGentleEarly ? 66 : 72) + Math.round(rng() * 20) + speedBoost,
            64,
            98
          );
          const phaseDown = i % 2 === 0;
          trackPlanets.push(
            makeTrackPlanet({
              radius: r,
              trackPoints: pts,
              trackSpeed: spd,
              trackProgress: phaseDown ? spanY * 0.14 : spanY * 0.86,
              trackDir: phaseDown ? 1 : -1,
              trackLoop: false,
              trackPauseDuration: 0.35,
              trackKind: 'vertical',
              isBranch,
            })
          );

          // Spacious hovering sentinels well above/below shafts (178..202px off endpoints)
          const vertOffset = 178 + Math.round(rng() * 24);
          hoverSpots.push({
            x: cx,
            y: i % 2 === 0 ? yTop - vertOffset : yBot + vertOffset,
          });
          pickupSpots.push({
            x: curEdgeX + signX * (gap * 0.5),
            y: (lastCy + cy) * 0.5,
            kind: i === 1 ? 'mp_orb' : 'diamond',
          });

          curEdgeX = cx + signX * r;
          lastCy = cy;
        }

        const maxStaggerHovers = clampedSector === 0 ? 1 : rng() < 0.55 ? 2 : 1;
        const exitX = curEdgeX + signX * (gap + exitR);
        const exitY = lastCy;
        return {
          trackPlanets,
          exitX,
          exitY,
          exitR,
          exitDir: signX > 0 ? 0 : Math.PI,
          hoverSpots: hoverSpots.slice(0, Math.min(maxStaggerHovers, hoverSpots.length)),
          pickupSpots: pickupSpots.slice(0, 3),
        };
      }

      if (kind === 'l_shape') {
        // 2 sequential interlocking 90° L-shaped rail planets turning cleanly across open void
        const r0 = 41 + Math.round(rng() * 3);
        const r1 = 41 + Math.round(rng() * 3);
        const gap = 124 + Math.round(rng() * 22); // 124..146
        const legX0 = 158 + Math.round(rng() * 36);
        const legY0 = 148 + Math.round(rng() * 34);
        const legY1 = 148 + Math.round(rng() * 34);
        const legX1 = 158 + Math.round(rng() * 36);

        const p0Start: Vec2 = { x: anchor.baseX + signX * (rA + r0 + gap), y: anchor.baseY };
        const p0Corner: Vec2 = { x: p0Start.x + signX * legX0, y: p0Start.y };
        const p0End: Vec2 = { x: p0Corner.x, y: p0Corner.y + signY * legY0 };

        const p1Start: Vec2 = { x: p0End.x + signX * (r0 + r1 + gap), y: p0End.y };
        const p1Corner: Vec2 = { x: p1Start.x, y: p1Start.y + signY * legY1 };
        const p1End: Vec2 = { x: p1Corner.x + signX * legX1, y: p1Corner.y };

        const spd0 = clamp(
          (isGentleEarly ? 74 : 80) + Math.round(rng() * 20) + speedBoost,
          74,
          108
        );
        const spd1 = clamp(
          (isGentleEarly ? 76 : 82) + Math.round(rng() * 20) + speedBoost,
          74,
          108
        );

        const len1 = legY1 + legX1;
        trackPlanets.push(
          makeTrackPlanet({
            radius: r0,
            trackPoints: [p0Start, p0Corner, p0End],
            trackSpeed: spd0,
            trackProgress: 0,
            trackDir: 1,
            trackLoop: false,
            trackPauseDuration: 0.35,
            trackKind: 'l_shape',
            isBranch,
          }),
          makeTrackPlanet({
            radius: r1,
            trackPoints: [p1Start, p1Corner, p1End],
            trackSpeed: spd1,
            trackProgress: len1 * 0.55,
            trackDir: -1,
            trackLoop: false,
            trackPauseDuration: 0.35,
            trackKind: 'l_shape',
            isBranch,
          })
        );

        // Sparse floating sentinels well outside the L-bends (180..202px off segments)
        const offA = 180 + Math.round(rng() * 22);
        const offB = 180 + Math.round(rng() * 22);
        hoverSpots.push(
          { x: p0Corner.x + signX * offA, y: p0Corner.y - signY * offA },
          { x: p1Corner.x - signX * offB, y: p1Corner.y + signY * offB }
        );
        const maxLHovers = clampedSector === 0 ? 1 : rng() < 0.55 ? 2 : 1;

        pickupSpots.push(
          {
            x: anchor.baseX + signX * (rA + gap * 0.5),
            y: anchor.baseY - signY * 26,
            kind: 'diamond',
          },
          {
            x: p0End.x + signX * (r0 + gap * 0.5),
            y: p0End.y - signY * 24,
            kind: 'mp_orb',
          },
          {
            x: p1End.x + signX * (r1 + gap * 0.5),
            y: p1End.y - signY * 26,
            kind: 'diamond',
          }
        );

        const exitX = p1End.x + signX * (r1 + exitR + gap);
        const exitY = p1End.y;
        return {
          trackPlanets,
          exitX,
          exitY,
          exitR,
          exitDir: signX > 0 ? 0 : Math.PI,
          hoverSpots: hoverSpots.slice(0, maxLHovers),
          pickupSpots,
        };
      }

      // Mario Conveyor Belt Closed Loop (3-4 evenly-spaced small planets gliding continuously!)
      const r = 38 + Math.round(rng() * 5); // 38..43
      const loopW = 460 + Math.round(rng() * 110); // 460..570
      const loopH = 166 + Math.round(rng() * 16); // 166..182 (wide airy vertical clearance!)
      const gap = 124 + Math.round(rng() * 22); // 124..146
      const count = isGentleEarly ? 3 : rng() < 0.65 ? 4 : 3;

      const xNear = anchor.baseX + signX * (rA + r + gap);
      const xFar = xNear + signX * loopW;
      const yTop = anchor.baseY - loopH * 0.5;
      const yBot = anchor.baseY + loopH * 0.5;

      // Top span glides from Entry (xNear) toward Exit (xFar) with trackDir = 1!
      const loopPts: Vec2[] = [
        { x: xNear, y: yTop },
        { x: xFar, y: yTop },
        { x: xFar, y: yBot },
        { x: xNear, y: yBot },
      ];
      const perimeter = 2 * (loopW + loopH);
      const groupId = nextTrackGroupId++;
      const spd = clamp(
        (isGentleEarly ? 78 : 84) + Math.round(rng() * 22) + speedBoost,
        78,
        112
      );

      for (let i = 0; i < count; i++) {
        trackPlanets.push(
          makeTrackPlanet({
            radius: r,
            trackPoints: loopPts,
            trackSpeed: spd,
            trackProgress: (i / count) * perimeter,
            trackDir: 1,
            trackLoop: true,
            trackPauseDuration: 0,
            trackKind: 'conveyor',
            trackGroupId: groupId,
            isBranch,
          })
        );
      }

      // Sparse floating space sentinels well outside the conveyor belt (178..204px off rails!)
      const xQ1 = xNear + signX * (loopW * 0.3);
      const xQ2 = xNear + signX * (loopW * 0.7);
      const xMid = (xNear + xFar) * 0.5;
      const loopOffTop = 178 + Math.round(rng() * 26);
      const loopOffBot = 178 + Math.round(rng() * 26);
      if (clampedSector === 0) {
        hoverSpots.push({ x: xMid, y: rng() < 0.5 ? yTop - loopOffTop : yBot + loopOffBot });
      } else {
        hoverSpots.push({ x: xQ1, y: yTop - loopOffTop });
        if (rng() < 0.6) {
          hoverSpots.push({ x: xQ2, y: yBot + loopOffBot });
        }
      }

      pickupSpots.push(
        { x: xQ1, y: yTop - 44, kind: 'diamond' },
        { x: xMid, y: anchor.baseY, kind: 'mp_orb' },
        { x: xQ2, y: yTop - 44, kind: 'diamond' }
      );

      const exitX = xFar + signX * (r + exitR + gap);
      const exitY = anchor.baseY;
      return {
        trackPlanets,
        exitX,
        exitY,
        exitR,
        exitDir: signX > 0 ? 0 : Math.PI,
        hoverSpots,
        pickupSpots,
      };
    };

    const buildRailTrackZone = (
      anchor: Planet,
      preferredDir: number,
      requestedKind: RailTrackKind,
      opts: { exitIsMacro?: boolean; isBranch?: boolean; strictKind?: boolean } = {}
    ): {
      trackPlanets: Planet[];
      exitAnchor: Planet;
      exitDir: number;
      trackKind: RailTrackKind;
    } | null => {
      if (isTrackPlanet(anchor) || anchor.orbitParentId !== null || isStandaloneOrbiting(anchor)) {
        return null;
      }
      if (orbitingMoons.some((m) => m.orbitParentId === anchor.id)) return null;

      const exitIsMacro = !!opts.exitIsMacro;
      const isBranch = !!opts.isBranch;
      const prefCos = Math.cos(preferredDir);
      const prefSin = Math.sin(preferredDir);
      const prefSignX: 1 | -1 = prefCos >= 0 ? 1 : -1;
      const prefSignY: 1 | -1 = prefSin >= 0 ? 1 : -1;
      const preferVertClimb = Math.abs(prefSin) > 0.72;

      const kindOrder: RailTrackKind[] = opts.strictKind
        ? [requestedKind]
        : [requestedKind, ...ALL_RAIL_KINDS.filter((k) => k !== requestedKind)];

      for (const kind of kindOrder) {
        const signCombos: Array<[1 | -1, 1 | -1, boolean]> =
          kind === 'vertical'
            ? [
                [prefSignX, prefSignY, preferVertClimb],
                [-prefSignX as 1 | -1, prefSignY, preferVertClimb],
                [prefSignX, -prefSignY as 1 | -1, !preferVertClimb],
                [-prefSignX as 1 | -1, -prefSignY as 1 | -1, !preferVertClimb],
              ]
            : kind === 'l_shape'
              ? [
                  [prefSignX, prefSignY, false],
                  [prefSignX, -prefSignY as 1 | -1, false],
                  [-prefSignX as 1 | -1, prefSignY, false],
                  [-prefSignX as 1 | -1, -prefSignY as 1 | -1, false],
                ]
              : [
                  [prefSignX, prefSignY, false],
                  [-prefSignX as 1 | -1, prefSignY, false],
                ];

        for (const [sx, sy, vClimb] of signCombos) {
          const cand = buildRailCandidate(anchor, kind, sx, sy, vClimb, exitIsMacro, isBranch);
          if (!canPlaceRailLayout(anchor, cand)) continue;

          // Commit track planets + calm exit anchor
          for (const tp of cand.trackPlanets) {
            planets.push(tp);
          }

          const exitKind = pickBiomePlanetKind(true, false, false);
          const exitAnchor = makePlanet(
            cand.exitX,
            cand.exitY,
            exitKind,
            true,
            exitIsMacro ? 'macro' : 'medium'
          );
          exitAnchor.radius = cand.exitR;
          exitAnchor.halfW = cand.exitR;
          exitAnchor.halfH = cand.exitR;
          exitAnchor.cornerR = Math.floor(cand.exitR * 0.4);
          exitAnchor.spinSpeed = 0;
          exitAnchor.gravityRadius = computeGravityRadius(exitAnchor);
          exitAnchor.isBranch = isBranch;
          planets.push(exitAnchor);

          railAnchorIds.add(anchor.id);
          railAnchorIds.add(exitAnchor.id);
          usedRailKinds.push(kind);

          // Mark safe entry/exit directions on both anchors
          const firstPt = cand.trackPlanets[0].trackPoints![0];
          const entryAng = Math.atan2(firstPt.y - anchor.baseY, firstPt.x - anchor.baseX);
          markSafe(anchor.id, entryAng - anchor.rotation);
          const lastTp = cand.trackPlanets[cand.trackPlanets.length - 1];
          const lastPts = lastTp.trackPoints!;
          const lastRef = lastPts[lastPts.length - 1];
          const exitArriveAng = Math.atan2(
            lastRef.y - exitAnchor.baseY,
            lastRef.x - exitAnchor.baseX
          );
          markSafe(exitAnchor.id, exitArriveAng - exitAnchor.rotation);

          // Queue floating space enemies (planetId = -1) around the rail corridor!
          for (let h = 0; h < cand.hoverSpots.length; h++) {
            const spot = cand.hoverSpots[h];
            pendingRailHoverEnemies.push({
              x: spot.x,
              y: spot.y,
              kind: pickRailHoverEnemyKind(h, cand.hoverSpots.length),
            });
          }

          // Place floating Mario trail pickups along the jump arcs!
          for (const pk of cand.pickupSpots) {
            pickups.push({
              id: nextId++,
              kind: pk.kind,
              x: pk.x,
              y: pk.y,
              planetId: -1,
              angle: 0,
              altitude: 0,
              vx: 0,
              vy: 0,
              freeFlying: true,
              collected: false,
              bobPhase: rng() * Math.PI * 2,
              value: pk.kind === 'mp_orb' ? 14 : 1,
            });
          }

          return {
            trackPlanets: cand.trackPlanets,
            exitAnchor,
            exitDir: cand.exitDir,
            trackKind: kind,
          };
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
        tier?: 'primary' | 'secondary' | 'tertiary';
      } = {}
    ): WingRecord => {
      const created: Planet[] = [];
      let cur = anchor;
      let dir = wingDir;
      // Gentle default curve opens clean direct flight lines for rare deep-frontier return springs
      const defaultCurve = config.curvePerStep ?? (rng() < 0.5 ? 1 : -1) * (0.14 + rng() * 0.08);
      for (let i = 0; i < length; i++) {
        if (countStaticPlanets() >= wingStaticCap) break;
        const isTip = i === length - 1;
        const makeMacro = !!config.endMacro && isTip;
        const calm = makeMacro || (!!config.preferCalmEnd && isTip);
        const kind = pickBiomePlanetKind(calm, !!config.preferSlingshot && !isTip, !makeMacro);
        const placed = placeLinkedPlanet(cur, dir, {
          kind,
          sizeTier: makeMacro ? 'macro' : 'medium',
          forceCircle: makeMacro,
          isBranch: true,
          angleJitter: 0.32,
          attachMoons: config.attachMoonsAt === i,
        });
        if (!placed) break;
        created.push(placed);
        cur = placed;
        dir += defaultCurve + (rng() - 0.5) * 0.16;
      }
      const record: WingRecord = {
        direction: wingDir,
        anchor,
        planets: created,
        tier: config.tier ?? 'primary',
      };
      if (created.length > 0) wings.push(record);
      return record;
    };

    // Dedicated Airy Zero-G / Gravity Corridor (normal, rotating, conveyor, ice/crumble — NO bounce spam!)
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
      const curve = config.curvePerStep ?? (rng() < 0.5 ? 1 : -1) * (0.08 + rng() * 0.05);

      for (let i = 0; i < length; i++) {
        const isLast = i === length - 1;
        if (!config.endIsMonster && countStaticPlanets() >= wingStaticCap) break;
        const isMacro = (!!config.endMacro && isLast) || config.midMacroIdx === i;
        let kind: PlanetKind;
        let lowGrav = false;
        if (isLast && config.endIsMonster) {
          kind = 'monster';
        } else if (isMacro) {
          kind = pickBiomePlanetKind(true, false, false);
        } else {
          // Crisp low-G launchpads, rotating slingshots, conveyors & biome accents (~5% bounce max!)
          const slot = i % 4;
          if (slot === 0) {
            kind = 'normal';
            lowGrav = true;
          } else if (slot === 1) {
            kind = rng() < 0.65 ? 'rotating' : 'conveyor';
          } else if (slot === 2) {
            kind =
              clampedSector === 1
                ? 'ice'
                : clampedSector === 3
                  ? 'singularity'
                  : rng() < 0.55
                    ? 'conveyor'
                    : 'normal';
            lowGrav = true;
          } else if (
            countBouncePlanets() < maxBouncePlanets &&
            rng() < 0.06
          ) {
            kind = 'bounce';
          } else if (!(clampedSector === 0 && clampedStage === 0) && rng() < 0.35) {
            kind = 'crumble';
          } else {
            kind = rng() < 0.55 ? 'rotating' : 'normal';
          }
        }

        const placed = placeLinkedPlanet(cur, dir, {
          kind,
          sizeTier: isMacro ? 'macro' : 'medium',
          forceCircle: isLast || isMacro || kind === 'bounce' || kind === 'rotating',
          isBranch: !!config.isBranch,
          angleJitter: 0.18,
          customGapRange:
            cur.kind === 'bounce' || cur.kind === 'rotating' ? [184, 218] : [144, 180],
          minOtherClearance: 228,
          lowGravity: lowGrav,
        });
        if (!placed) break;
        created.push(placed);
        corridorPlanetIds.add(placed.id);
        cur = placed;
        dir += curve + (rng() - 0.5) * 0.09;
      }

      if (created.length > 0) {
        const fullChain = [anchor, ...created];
        if (fullChain.length > corridorChain.length) {
          corridorChain = fullChain;
        }
        if (config.isBranch) {
          wings.push({ direction: startDir, anchor, planets: created, tier: 'primary' });
        }
      }
      return created;
    };

    // Helper: append main-path Rail-Track Zone + continuation steps ending in Monster Planet
    const appendMainRailAndTail = (
      entryAnchor: Planet,
      heading: number,
      tailStepsAfterExit: number,
      opts: { exitIsMacro?: boolean; lowGravTail?: boolean } = {}
    ): Planet => {
      const requestedKind = pickNextRailKind(true);
      const railZone = buildRailTrackZone(entryAnchor, heading, requestedKind, {
        exitIsMacro: !!opts.exitIsMacro,
        isBranch: false,
      });

      let tailStart = entryAnchor;
      let tailDir = heading;
      if (railZone) {
        for (const tp of railZone.trackPlanets) mainRoute.push(tp);
        mainRoute.push(railZone.exitAnchor);
        tailStart = railZone.exitAnchor;
        tailDir = railZone.exitDir;
      }

      if (opts.lowGravTail) {
        const tail = buildZeroGCorridor(tailStart, tailDir, tailStepsAfterExit, {
          endIsMonster: true,
          isBranch: false,
          curvePerStep: (rng() < 0.5 ? 1 : -1) * 0.06,
        });
        for (const tp of tail) mainRoute.push(tp);
      } else {
        let cur = tailStart;
        let curDir = tailDir;
        for (let s = 0; s < tailStepsAfterExit; s++) {
          const isLast = s === tailStepsAfterExit - 1;
          const kind: PlanetKind = isLast
            ? 'monster'
            : pickBiomePlanetKind(false, s === 0 && rng() < 0.4, true);
          const nextP = placeLinkedPlanet(cur, curDir, {
            kind,
            sizeTier: 'medium',
            forceCircle: isLast,
            angleJitter: 0.22,
          });
          if (!nextP) break;
          mainRoute.push(nextP);
          cur = nextP;
          curDir += (rng() - 0.5) * 0.16;
        }
      }

      return tailStart;
    };

    // ===== BUILD SELECTED LAYOUT TEMPLATE (SPACIOUS OPEN COSMOS + COMPLEXITY-SCALED SPINE!) =====
    let mainRailExitAnchor: Planet | null = null;
    const extraIntroSteps = isHugeMap ? 2 : isNormalMap ? 1 : 0;
    const tailStepsAfterRail = isHugeMap ? 5 : isNormalMap ? 4 : 3;

    const appendExtraSpineSteps = (startNode: Planet, heading: number, count: number): Planet => {
      let cur = startNode;
      let dir = heading;
      for (let ex = 0; ex < count; ex++) {
        const p = placeLinkedPlanet(cur, dir, {
          kind: pickBiomePlanetKind(ex === count - 1 && isHugeMap, ex === 0 && rng() < 0.35, true),
          sizeTier: ex === count - 1 && isHugeMap && rng() < 0.45 ? 'macro' : 'medium',
          forceCircle: ex === count - 1 && isHugeMap,
          angleJitter: 0.2,
        });
        if (!p) break;
        mainRoute.push(p);
        cur = p;
        dir += (rng() - 0.5) * 0.14;
      }
      return cur;
    };

    if (layoutId === 'zero_g_corridor') {
      // 1. 失重深空长廊: low-G intro steps -> Flagship Main Rail-Track Zone -> low-G tail -> Monster + spacious wings!
      const curveSign = rng() < 0.5 ? 1 : -1;
      const intro = buildZeroGCorridor(startPlanet, compassHeading, 2 + extraIntroSteps, {
        isBranch: false,
        curvePerStep: curveSign * 0.06,
      });
      for (const cp of intro) mainRoute.push(cp);

      const railEntry = mainRoute[mainRoute.length - 1];
      mainRailExitAnchor = appendMainRailAndTail(railEntry, compassHeading, tailStepsAfterRail, {
        exitIsMacro: true,
        lowGravTail: true,
      });

      const a1 = mainRoute[Math.min(1, mainRoute.length - 2)];
      buildWing(a1, compassHeading + curveSign * 1.42, 4, { endMacro: true, attachMoonsAt: 3 });
      buildWing(a1, compassHeading - curveSign * 1.45, 3, { preferCalmEnd: true });
      if (mainRailExitAnchor && mainRailExitAnchor.id !== startPlanet.id) {
        buildWing(mainRailExitAnchor, compassHeading + curveSign * 1.35, 4, {
          preferCalmEnd: true,
        });
      }
      if (mapComplexity !== 'simple') {
        buildWing(startPlanet, compassHeading + Math.PI - curveSign * 0.55, 3, {
          preferCalmEnd: true,
        });
      }
    } else if (layoutId === 'cross_nebula') {
      // 2. 巨星十字星团: Start -> Central Orbital Macro Hub -> Spine Steps -> Main Rail-Track Zone -> Exit Macro -> Tail -> Monster!
      const centralHub = placeLinkedPlanet(startPlanet, compassHeading, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        attachMoons: true,
        angleJitter: 0.14,
      });
      if (centralHub) mainRoute.push(centralHub);
      const hub = centralHub ?? startPlanet;

      const step2 = placeLinkedPlanet(hub, compassHeading, {
        kind: pickBiomePlanetKind(false, false, true),
        sizeTier: 'medium',
        angleJitter: 0.18,
      });
      if (step2) mainRoute.push(step2);
      const railEntry = appendExtraSpineSteps(step2 ?? hub, compassHeading, extraIntroSteps);

      mainRailExitAnchor = appendMainRailAndTail(railEntry, compassHeading, tailStepsAfterRail, {
        exitIsMacro: true,
      });

      const zSide = rng() < 0.5 ? 1 : -1;
      buildZeroGCorridor(hub, compassHeading + zSide * (Math.PI / 2), 4, {
        endMacro: true,
        isBranch: true,
        curvePerStep: zSide * 0.08,
      });
      buildWing(hub, compassHeading - zSide * (Math.PI / 2), 4, { preferCalmEnd: true });
      if (mainRailExitAnchor && mainRailExitAnchor.id !== hub.id) {
        buildWing(mainRailExitAnchor, compassHeading - zSide * 1.32, 3, { preferCalmEnd: true });
      }
      if (mapComplexity !== 'simple') {
        buildWing(startPlanet, compassHeading + Math.PI - zSide * 0.55, 3, { preferCalmEnd: true });
      }
    } else if (layoutId === 'slingshot_corridor') {
      // 3. 引力弹弓长廊: Sweeping slingshot intro -> Main Rail-Track Zone -> Slingshot tail -> Monster + lateral wings!
      const curveSign = rng() < 0.5 ? 1 : -1;
      const intro = buildZeroGCorridor(startPlanet, compassHeading, 2 + extraIntroSteps, {
        isBranch: false,
        curvePerStep: curveSign * 0.11,
      });
      for (const ap of intro) mainRoute.push(ap);

      const railEntry = mainRoute[mainRoute.length - 1];
      mainRailExitAnchor = appendMainRailAndTail(
        railEntry,
        compassHeading + curveSign * 0.2,
        tailStepsAfterRail,
        {
          exitIsMacro: true,
          lowGravTail: true,
        }
      );

      const anchorA = mainRoute[Math.min(1, mainRoute.length - 2)];
      buildWing(anchorA, compassHeading + curveSign * Math.PI * 0.58, 4, {
        endMacro: true,
        attachMoonsAt: 3,
      });
      buildWing(anchorA, compassHeading - curveSign * Math.PI * 0.56, 4, { preferCalmEnd: true });
      if (mainRailExitAnchor && mainRailExitAnchor.id !== startPlanet.id) {
        buildWing(mainRailExitAnchor, compassHeading + curveSign * 1.4, 3, {
          preferSlingshot: true,
          preferCalmEnd: true,
        });
      }
      if (mapComplexity !== 'simple') {
        buildWing(startPlanet, compassHeading + Math.PI - curveSign * 0.5, 3, {
          preferCalmEnd: true,
        });
      }
    } else if (layoutId === 'orbital_hub_ring') {
      // 4. 星环公转枢纽: Start -> Orbital Macro Hub 1 -> Bridge -> Main Rail-Track Zone -> Macro Hub 2 -> Tail -> Monster!
      const hub1 = placeLinkedPlanet(startPlanet, compassHeading, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        attachMoons: true,
        angleJitter: 0.14,
      });
      if (hub1) mainRoute.push(hub1);
      const primaryHub = hub1 ?? startPlanet;

      const midBridge = placeLinkedPlanet(primaryHub, compassHeading, {
        kind: pickBiomePlanetKind(false, false, true),
        sizeTier: 'medium',
        angleJitter: 0.2,
      });
      if (midBridge) mainRoute.push(midBridge);
      const railEntry = appendExtraSpineSteps(midBridge ?? primaryHub, compassHeading, extraIntroSteps);

      mainRailExitAnchor = appendMainRailAndTail(railEntry, compassHeading, tailStepsAfterRail, {
        exitIsMacro: true,
      });

      const zSide = rng() < 0.5 ? 1 : -1;
      buildZeroGCorridor(primaryHub, compassHeading + zSide * 1.72, 4, {
        endMacro: true,
        isBranch: true,
        curvePerStep: zSide * 0.07,
      });
      buildWing(primaryHub, compassHeading - zSide * 1.72, 4, {
        endMacro: true,
        attachMoonsAt: 3,
        preferCalmEnd: true,
      });
      if (mainRailExitAnchor && mainRailExitAnchor.id !== primaryHub.id) {
        buildWing(mainRailExitAnchor, compassHeading - zSide * 1.38, 3, { preferCalmEnd: true });
      }
      if (mapComplexity !== 'simple') {
        buildWing(startPlanet, compassHeading + Math.PI + zSide * 0.55, 3, { preferCalmEnd: true });
      }
    } else {
      // 5. 立体星井: Start -> Tier 1 -> Tier 2 Orbital Macro -> Main Rail-Track Zone -> Tail -> Monster!
      const vertDir = compassHeading; // ~ -PI/2 (up) or +PI/2 (down)
      let cur = startPlanet;
      for (let s = 1; s <= 2; s++) {
        const isMacroTier = s === 2;
        const zig = (s % 2 === 0 ? 1 : -1) * 0.1;
        const nextP = placeLinkedPlanet(cur, vertDir + zig, {
          kind: isMacroTier
            ? pickBiomePlanetKind(true, false, false)
            : pickBiomePlanetKind(false, false, true),
          sizeTier: isMacroTier ? 'macro' : 'medium',
          forceCircle: isMacroTier,
          attachMoons: isMacroTier,
          angleJitter: 0.14,
        });
        if (!nextP) break;
        mainRoute.push(nextP);
        cur = nextP;
      }

      const railEntryBase = orbitalHubIds.has(cur.id)
        ? (placeLinkedPlanet(cur, vertDir, {
            kind: pickBiomePlanetKind(false, false, true),
            sizeTier: 'medium',
            angleJitter: 0.18,
          }) ?? cur)
        : cur;
      if (railEntryBase.id !== cur.id) {
        mainRoute.push(railEntryBase);
      }
      const railEntryAnchor = appendExtraSpineSteps(railEntryBase, vertDir, extraIntroSteps);

      mainRailExitAnchor = appendMainRailAndTail(railEntryAnchor, vertDir, tailStepsAfterRail, {
        exitIsMacro: true,
      });

      const firstSide = rng() < 0.5 ? 0 : Math.PI;
      const otherSide = firstSide === 0 ? Math.PI : 0;
      const tier1 = mainRoute[Math.min(1, mainRoute.length - 2)];
      buildZeroGCorridor(tier1, otherSide, 4, {
        endMacro: true,
        isBranch: true,
        curvePerStep: (vertDir > 0 ? 1 : -1) * (otherSide === 0 ? 0.05 : -0.05),
      });
      buildWing(tier1, firstSide, 4, { preferCalmEnd: true });
      if (mainRailExitAnchor && mainRailExitAnchor.id !== tier1.id) {
        buildWing(mainRailExitAnchor, firstSide, 3, { preferCalmEnd: true });
      }
      if (mapComplexity !== 'simple') {
        buildWing(startPlanet, vertDir + Math.PI + (firstSide === 0 ? 0.5 : -0.5), 3, {
          preferCalmEnd: true,
        });
      }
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

    const endPlanet = mainRoute[mainRoute.length - 1];
    const mainRouteStaticIds = new Set(
      mainRoute.filter((p) => p.orbitParentId === null && !isTrackPlanet(p)).map((p) => p.id)
    );

    // Helper: try placing a single branch Mario Rail-Track Zone into wide open cosmos
    const tryPlaceBranchRailZone = (extendAfterExit: number): boolean => {
      const branchRailAnchors = planets.filter(
        (p) =>
          p.orbitParentId === null &&
          !isTrackPlanet(p) &&
          p.id !== endPlanet.id &&
          !railAnchorIds.has(p.id) &&
          !orbitingMoons.some((m) => m.orbitParentId === p.id)
      );
      shuffleInPlace(branchRailAnchors);
      // Prefer outer wing tips or spacious main hubs so branch rails leap into wide open cosmos
      branchRailAnchors.sort(
        (a, b) =>
          Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY) -
          Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY)
      );

      const nextKind = pickNextRailKind(false);
      // Pass 1: try requested nextKind across candidate anchors first for balanced 4-kind representation!
      for (const strictPass of [true, false]) {
        for (const anchor of branchRailAnchors.slice(0, isHugeMap ? 32 : 18)) {
          const outwardDir =
            anchor.id === startPlanet.id
              ? compassHeading + Math.PI
              : Math.atan2(anchor.baseY - startPlanet.baseY, anchor.baseX - startPlanet.baseX);
          const dirCandidates = isHugeMap
            ? [outwardDir, outwardDir + Math.PI * 0.5, outwardDir - Math.PI * 0.5]
            : [outwardDir];
          for (const prefDir of dirCandidates) {
            const railBranch = buildRailTrackZone(anchor, prefDir, nextKind, {
              exitIsMacro: rng() < 0.55,
              isBranch: true,
              strictKind: strictPass,
            });
            if (railBranch) {
              const wingPlanets: Planet[] = [...railBranch.trackPlanets, railBranch.exitAnchor];
              if (extendAfterExit > 0) {
                let cur = railBranch.exitAnchor;
                let curDir = railBranch.exitDir;
                for (let ex = 0; ex < extendAfterExit; ex++) {
                  if (countStaticPlanets() >= wingStaticCap) break;
                  const isTip = ex === extendAfterExit - 1;
                  const nextP = placeLinkedPlanet(cur, curDir, {
                    kind: pickBiomePlanetKind(isTip, !isTip && rng() < 0.35, !isTip),
                    sizeTier: isTip && rng() < 0.35 ? 'macro' : 'medium',
                    forceCircle: isTip,
                    isBranch: true,
                    angleJitter: 0.42,
                  });
                  if (!nextP) break;
                  wingPlanets.push(nextP);
                  cur = nextP;
                  curDir += (rng() - 0.5) * 0.35;
                }
              }
              wings.push({
                direction: prefDir,
                anchor,
                planets: wingPlanets,
                tier: mainRouteStaticIds.has(anchor.id) ? 'primary' : 'secondary',
              });
              return true;
            }
          }
        }
      }
      return false;
    };

    if (mapComplexity === 'simple') {
      // Safety guarantee: 100% of non-boss stages MUST have >= 1 Rail-Track Zone!
      // Plus optional 2nd Mario Rail-Track Zone leading to a high-value branch (Shop / Sacrifice / Elite)!
      const wantSecondRailZone =
        usedRailKinds.length === 0
          ? true
          : clampedSector === 0 && clampedStage === 0
            ? rng() < 0.28
            : clampedSector === 0 && clampedStage === 1
              ? rng() < 0.48
              : rng() < 0.68;

      if (wantSecondRailZone) {
        tryPlaceBranchRailZone(0);
      }
    } else {
      // ===== NORMAL & HUGE MAP COMPLEXITY: GENUINE MULTI-TIER BRANCHING TREE + 2-5 MARIO RAIL-TRACK ZONES =====
      // 1) Sprout MANY distinct primary branches radiating from spread-out spine nodes (alternating sides!)
      const spineStaticNodes = mainRoute.filter(
        (p) => p.orbitParentId === null && !isTrackPlanet(p) && p.id !== endPlanet.id
      );
      const countPrimaryWings = (): number =>
        wings.filter((w) => (w.tier ?? 'primary') === 'primary' && w.planets.length >= 2).length;

      const targetPrimaryBranches = isHugeMap
        ? 8 + Math.floor(rng() * 3) // 8..10 distinct primary branches!
        : 5 + (rng() < 0.55 ? 1 : 0); // 5..6 distinct primary branches!

      const getLocalSpineHeading = (node: Planet): number => {
        const idx = spineStaticNodes.findIndex((p) => p.id === node.id);
        if (idx >= 0 && idx + 1 < spineStaticNodes.length) {
          const nxt = spineStaticNodes[idx + 1];
          return Math.atan2(nxt.baseY - node.baseY, nxt.baseX - node.baseX);
        }
        if (idx > 0) {
          const prv = spineStaticNodes[idx - 1];
          return Math.atan2(node.baseY - prv.baseY, node.baseX - prv.baseX);
        }
        return compassHeading;
      };

      let primarySide: 1 | -1 = rng() < 0.5 ? 1 : -1;
      let primaryAttempts = 0;
      const maxPrimaryAttempts = isHugeMap ? 26 : 16;
      const primaryBudgetReserve = isHugeMap ? 18 : 10; // leave room for secondary/tertiary forks & rail exits!

      while (
        countPrimaryWings() < targetPrimaryBranches &&
        primaryAttempts < maxPrimaryAttempts &&
        countStaticPlanets() < wingStaticCap - primaryBudgetReserve
      ) {
        primaryAttempts++;
        // Pick spine node with FEWEST existing wings so primary branches spread across DIFFERENT spine nodes!
        const rankedSpine = [...spineStaticNodes].sort((a, b) => {
          const aCount = wings.filter((w) => w.anchor.id === a.id).length;
          const bCount = wings.filter((w) => w.anchor.id === b.id).length;
          if (aCount !== bCount) return aCount - bCount;
          return rng() - 0.5;
        });

        let sprouted = false;
        for (const anchor of rankedSpine) {
          const existingWings = wings.filter((w) => w.anchor.id === anchor.id);
          if (existingWings.length >= 2 && primaryAttempts < maxPrimaryAttempts - 4) continue;
          const localHeading = getLocalSpineHeading(anchor);
          const existingDirs = existingWings.map((w) => w.direction);

          // Try alternating perpendicular side first, then opposite side, then best angular gap
          const candidateDirs: number[] = [
            localHeading + primarySide * (1.28 + rng() * 0.34),
            localHeading - primarySide * (1.28 + rng() * 0.34),
          ];
          if (existingDirs.length > 0) {
            // Sort candidates by angular separation from existing wings on this anchor
            candidateDirs.sort((dA, dB) => {
              const sepA = Math.min(...existingDirs.map((ed) => Math.abs(angleDiff(dA, ed))));
              const sepB = Math.min(...existingDirs.map((ed) => Math.abs(angleDiff(dB, ed))));
              return sepB - sepA;
            });
          }

          const wingLen = 3 + Math.floor(rng() * 3); // 3..5 stars each!
          for (const dir of candidateDirs) {
            if (existingDirs.some((ed) => Math.abs(angleDiff(dir, ed)) < 0.72)) continue;
            const w = buildWing(anchor, dir, wingLen, {
              endMacro: countPrimaryWings() % 3 === 0 && rng() < 0.55,
              preferCalmEnd: true,
              preferSlingshot: primaryAttempts % 2 === 1 && rng() < 0.4,
              tier: 'primary',
            });
            if (w.planets.length >= 2) {
              primarySide = (primarySide * -1) as 1 | -1;
              sprouted = true;
              break;
            }
          }
          if (sprouted) break;
        }
        if (!sprouted) break;
      }

      // 2) Branch Mario Rail-Track Zones: 2-3 total on 'normal', 4-5 total on 'huge' (mixing all 4 trackKinds!)
      const targetRailZones = isHugeMap ? (rng() < 0.5 ? 5 : 4) : rng() < 0.55 ? 3 : 2;
      let railAttempts = 0;
      while (usedRailKinds.length < targetRailZones && railAttempts < targetRailZones + 4) {
        railAttempts++;
        const extendLen = isHugeMap ? (rng() < 0.55 ? 2 : 1) : rng() < 0.5 ? 2 : 1;
        if (!tryPlaceBranchRailZone(extendLen)) break;
      }

      // 3) Secondary sub-forks splitting mid-branch off primary wings (normal: 3-4 of len 2-3; huge: 4-5 of len 2-4!)
      const primaryWingSnapshot = wings.filter(
        (w) => (w.tier ?? 'primary') === 'primary' && w.planets.length >= 2
      );
      shuffleInPlace(primaryWingSnapshot);
      const targetSecondaryForks = isHugeMap
        ? rng() < 0.55
          ? 5
          : 4
        : rng() < 0.55
          ? 4
          : 3;
      const secondaryWings: WingRecord[] = [];
      let secSide: 1 | -1 = rng() < 0.5 ? 1 : -1;

      // Two passes: Pass 0 = 1 fork per primary wing at hop 1/2; Pass 1 (huge / fallback) = 2nd opposite-side fork on longer wings!
      for (let pass = 0; pass < 2 && secondaryWings.length < targetSecondaryForks; pass++) {
        for (const pw of primaryWingSnapshot) {
          if (secondaryWings.length >= targetSecondaryForks) break;
          if (countStaticPlanets() >= wingStaticCap - (isHugeMap ? 6 : 1)) break;
          const staticWingNodes = pw.planets.filter(
            (p) => p.orbitParentId === null && !isTrackPlanet(p) && !railAnchorIds.has(p.id)
          );
          if (staticWingNodes.length < (pass === 0 ? 2 : 3)) continue;
          const nodeIdx =
            pass === 0
              ? Math.min(1, staticWingNodes.length - 1)
              : Math.min(2, staticWingNodes.length - 1);
          const forkAnchor = staticWingNodes[nodeIdx];
          const subLen = isHugeMap
            ? 2 + Math.floor(rng() * 3) // 2..4 stars
            : rng() < 0.55
              ? 3
              : 2; // 2..3 stars

          // Try preferred side, then opposite side if blocked!
          const sideOrder: Array<1 | -1> = [secSide, (secSide * -1) as 1 | -1];
          for (const side of sideOrder) {
            const forkDir = pw.direction + side * (1.12 + rng() * 0.36);
            const subWing = buildWing(forkAnchor, forkDir, subLen, {
              endMacro: secondaryWings.length === 0 && rng() < 0.45,
              preferCalmEnd: true,
              tier: 'secondary',
            });
            if (subWing.planets.length > 0) {
              secondaryWings.push(subWing);
              secSide = (side * -1) as 1 | -1;
              break;
            }
          }
        }
      }

      // 4) Tertiary sub-forks on 'huge' maps (2-4 forks -> 6-8 total secondary+tertiary sub-forks!)
      if (isHugeMap && countStaticPlanets() < wingStaticCap - 2) {
        const tertiarySources = [
          ...secondaryWings,
          ...wings.filter((w) => w.planets.some((p) => isTrackPlanet(p))),
          ...primaryWingSnapshot.filter((w) => w.planets.length >= 4),
        ];
        shuffleInPlace(tertiarySources);
        const targetTertiaryForks = Math.max(2, 7 - secondaryWings.length + (rng() < 0.55 ? 1 : 0)); // keeps secondary+tertiary in 6..8!
        let tertiaryBuilt = 0;
        let tertSide: 1 | -1 = rng() < 0.5 ? 1 : -1;

        for (const sw of tertiarySources) {
          if (tertiaryBuilt >= targetTertiaryForks) break;
          if (countStaticPlanets() >= wingStaticCap - 1) break;
          const staticNodes = sw.planets.filter(
            (p) => p.orbitParentId === null && !isTrackPlanet(p) && !railAnchorIds.has(p.id)
          );
          if (staticNodes.length === 0) continue;
          const anchor = staticNodes[Math.min(staticNodes.length - 1, 1)];
          const tertLen = rng() < 0.55 ? 3 : 2;
          const sideOrder: Array<1 | -1> = [tertSide, (tertSide * -1) as 1 | -1];
          for (const side of sideOrder) {
            const forkDir = sw.direction + side * (1.08 + rng() * 0.42);
            const tw = buildWing(anchor, forkDir, tertLen, {
              preferCalmEnd: true,
              tier: 'tertiary',
            });
            if (tw.planets.length > 0) {
              tertiaryBuilt++;
              tertSide = (side * -1) as 1 | -1;
              break;
            }
          }
        }
      }
    }

    // Smart branch-aware top-up to hit complexity-calibrated static planet target
    // simple: 21..24 (-> 22..25 after orbital hubs) | normal: 39..44 (-> 40..46) | huge: 61..70 (-> 62..74)
    const targetStaticCount = isHugeMap
      ? 61 + Math.floor(rng() * 10)
      : isNormalMap
        ? 39 + Math.floor(rng() * 6)
        : 21 + Math.floor(rng() * 4);
    const maxTopUpTries = isHugeMap ? 160 : isNormalMap ? 105 : 72;
    let topUpGuard = 0;
    while (countStaticPlanets() < targetStaticCount && topUpGuard < maxTopUpTries) {
      topUpGuard++;
      const hosts = planets.filter(
        (p) =>
          p.orbitParentId === null &&
          !isTrackPlanet(p) &&
          p.id !== endPlanet.id &&
          !railAnchorIds.has(p.id)
      );
      if (hosts.length === 0) break;

      if (mapComplexity !== 'simple' && countStaticPlanets() <= targetStaticCount - 2 && rng() < 0.72) {
        // Sprout a NEW 2-star side fork off an internal branch or spine node (more routes, not one giant snake!)
        const forkHosts = hosts.filter((h) => {
          const childWings = wings.filter((w) => w.anchor.id === h.id).length;
          return childWings < 2;
        });
        const pool = forkHosts.length > 0 ? forkHosts : hosts;
        const host = pool[Math.floor(rng() * pool.length)];
        const outward =
          host.id === startPlanet.id
            ? rng() * Math.PI * 2
            : Math.atan2(host.baseY - startPlanet.baseY, host.baseX - startPlanet.baseX);
        const side = rng() < 0.5 ? 1 : -1;
        const forkDir = outward + side * (0.85 + rng() * 0.75);
        const first = placeLinkedPlanet(host, forkDir, {
          kind: pickBiomePlanetKind(false, rng() < 0.3, true),
          sizeTier: 'medium',
          isBranch: true,
          angleJitter: 0.55,
          minOtherClearance: 220,
        });
        if (first) {
          const newForkPlanets: Planet[] = [first];
          if (countStaticPlanets() < targetStaticCount) {
            const second = placeLinkedPlanet(first, forkDir + side * 0.18, {
              kind: pickBiomePlanetKind(true, false, true),
              sizeTier: 'medium',
              isBranch: true,
              angleJitter: 0.45,
              minOtherClearance: 220,
            });
            if (second) newForkPlanets.push(second);
          }
          const tier = mainRouteStaticIds.has(host.id)
            ? 'primary'
            : wings.some((w) => (w.tier ?? 'primary') === 'primary' && w.planets.some((wp) => wp.id === host.id))
              ? 'secondary'
              : 'tertiary';
          wings.push({ direction: forkDir, anchor: host, planets: newForkPlanets, tier });
          continue;
        }
      }

      // Fallback: extend a short outer branch tip (avoid making any single branch excessively long!)
      hosts.sort(
        (a, b) =>
          Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY) -
          Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY)
      );
      const poolSize = Math.min(hosts.length, isHugeMap ? 22 : isNormalMap ? 14 : 8);
      const host = hosts[Math.floor(rng() * poolSize)];
      if (!host) break;
      const outward = Math.atan2(host.baseY - startPlanet.baseY, host.baseX - startPlanet.baseX);
      const dir =
        host.id === startPlanet.id
          ? rng() * Math.PI * 2
          : outward + (rng() - 0.5) * 1.45;
      const placed = placeLinkedPlanet(host, dir, {
        kind: pickBiomePlanetKind(false, rng() < 0.3, true),
        sizeTier: 'medium',
        isBranch: true,
        angleJitter: 0.6,
        minOtherClearance: 220,
      });
      if (placed) {
        const parentWing = wings.find(
          (w) =>
            w.planets.length > 0 &&
            w.planets.length < 5 &&
            w.planets[w.planets.length - 1].id === host.id
        );
        if (parentWing) {
          parentWing.planets.push(placed);
        } else {
          const tier = mainRouteStaticIds.has(host.id) ? 'primary' : 'secondary';
          wings.push({ direction: dir, anchor: host, planets: [placed], tier });
        }
      }
    }

    // Compute exact topological hop-depth off mainRoute for every planet
    // (0 = mainRoute, 1..N = number of jumps off the main trunk to reach remote frontiers!)
    for (const mp of mainRoute) {
      branchHopDepth.set(mp.id, 0);
    }
    let depthChanged = true;
    let depthPasses = 0;
    while (depthChanged && depthPasses < 20) {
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

    // ===== GUARANTEED ORBITING / REVOLVING PLANET SYSTEMS (ZERO OVERLAPS!) =====
    // 1) Revolving moons orbiting large parent planets (simple: 1-2, normal: 2-3, huge: 3-5 systems; 1-2 moons each)
    const desiredOrbitalHubs = isHugeMap
      ? 3 + Math.floor(rng() * 3) // 3..5 systems
      : isNormalMap
        ? rng() < 0.55
          ? 3
          : 2
        : rng() < 0.55
          ? 2
          : 1;

    if (orbitalHubIds.size < desiredOrbitalHubs) {
      // Pass A: Try retrofitting moons onto any already-spacious existing static planet
      const moonHosts = planets.filter(
        (p) =>
          p.orbitParentId === null &&
          !isTrackPlanet(p) &&
          !isStandaloneOrbiting(p) &&
          !railAnchorIds.has(p.id) &&
          !orbitalHubIds.has(p.id) &&
          p.id !== startPlanet.id &&
          p.id !== endPlanet.id &&
          p.kind !== 'crumble' &&
          p.kind !== 'phase'
      );
      shuffleInPlace(moonHosts);
      for (const mh of moonHosts) {
        if (orbitalHubIds.size >= desiredOrbitalHubs) break;
        const mR = 30 + Math.round(rng() * 6); // 30..36
        const oR = Math.round(planetOuterRadius(mh) + 156 + rng() * 38); // parent.r + 156..194 (~120..164px gap)
        if (canPlaceOrbitingMoon(mh, oR, mR, 112)) {
          const spd = (rng() < 0.5 ? 1 : -1) * (0.38 + rng() * 0.18); // ±0.38..0.56 rad/s
          const ang = rng() * Math.PI * 2;
          const moonCount = mh.radius >= 90 || rng() < 0.65 ? 2 : 1;
          const mA = makeOrbitingMoon(mh, oR, mR, spd, ang, 'orbiting');
          planets.push(mA);
          orbitingMoons.push(mA);
          if (moonCount >= 2) {
            const mB = makeOrbitingMoon(mh, oR, mR, spd, ang + Math.PI, 'orbiting');
            planets.push(mB);
            orbitingMoons.push(mB);
          }
          orbitalHubIds.add(mh.id);
        }
      }

      // Pass B: Spawn dedicated spacious Orbital Hub systems off outer anchors if still below target!
      let hubGuard = 0;
      while (orbitalHubIds.size < desiredOrbitalHubs && hubGuard < 36) {
        hubGuard++;
        const anchorPool = planets.filter(
          (p) =>
            p.orbitParentId === null &&
            !isTrackPlanet(p) &&
            !isStandaloneOrbiting(p) &&
            !railAnchorIds.has(p.id) &&
            !orbitalHubIds.has(p.id) &&
            p.id !== endPlanet.id
        );
        anchorPool.sort(
          (a, b) =>
            Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY) -
            Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY)
        );
        const topSlice = anchorPool.slice(0, Math.min(anchorPool.length, 16));
        if (topSlice.length === 0) break;
        const anchor = topSlice[(hubGuard - 1) % topSlice.length];
        const outward =
          anchor.id === startPlanet.id
            ? rng() * Math.PI * 2
            : Math.atan2(anchor.baseY - startPlanet.baseY, anchor.baseX - startPlanet.baseX);
        const hubPlaced = placeLinkedPlanet(anchor, outward + (rng() - 0.5) * 0.9, {
          kind: pickBiomePlanetKind(true, false, false),
          sizeTier: hubGuard <= 18 ? 'macro' : 'medium',
          forceCircle: true,
          isBranch: true,
          attachMoons: true,
          moonCount: rng() < 0.7 ? 2 : 1,
          angleJitter: 0.85,
          minOtherClearance: 175,
        });
        if (hubPlaced) {
          wings.push({ direction: outward, anchor, planets: [hubPlaced] });
          const anchorDepth = branchHopDepth.get(anchor.id);
          if (anchorDepth !== undefined) {
            branchHopDepth.set(hubPlaced.id, anchorDepth + 1);
          }
        }
      }
    }

    // 2) Standalone circular-revolving planets (kind: 'orbiting', orbitParentId: null, orbitRadius: 128..178, orbitSpeed: ±0.40..0.60)
    const canPlaceStandaloneOrbiter = (
      cx: number,
      cy: number,
      orbitRadius: number,
      planetRadius: number,
      anchorId: number
    ): boolean => {
      const sweptR = orbitRadius + planetRadius;
      for (const q of planets) {
        if (isTrackPlanet(q)) {
          const d = pointToPlanetTrackDist(cx, cy, q);
          if (d < planetOuterRadius(q) + sweptR + 195) return false;
        } else if (q.orbitParentId !== null) {
          const d = Math.hypot(cx - q.baseX, cy - q.baseY);
          if (d < q.orbitRadius + planetOuterRadius(q) + sweptR + 100) return false;
        } else if (q.id === anchorId) {
          const d = Math.hypot(cx - q.baseX, cy - q.baseY);
          if (d < sweptRadiusForPlanet(q) + sweptR + 96) return false;
        } else {
          const d = Math.hypot(cx - q.baseX, cy - q.baseY);
          if (d < sweptRadiusForPlanet(q) + sweptR + 115) return false;
        }
      }
      return true;
    };

    const desiredStandaloneOrbiters = isHugeMap
      ? rng() < 0.55
        ? 3
        : 2
      : isNormalMap
        ? rng() < 0.65
          ? 2
          : 1
        : rng() < 0.35
          ? 2
          : 1;
    const orbiterAnchorPool = planets.filter(
      (p) =>
        p.orbitParentId === null &&
        !isTrackPlanet(p) &&
        !isStandaloneOrbiting(p) &&
        !railAnchorIds.has(p.id) &&
        !orbitalHubIds.has(p.id) &&
        p.id !== startPlanet.id &&
        p.id !== endPlanet.id
    );
    // Prefer spacious wing pockets & outer hubs
    orbiterAnchorPool.sort(
      (a, b) =>
        Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY) -
        Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY)
    );
    const usedOrbiterAnchorIds = new Set<number>();

    for (const anchor of orbiterAnchorPool) {
      if (standaloneOrbiters.length >= desiredStandaloneOrbiters) break;
      if (usedOrbiterAnchorIds.has(anchor.id)) continue;

      const planetR = 34 + Math.round(rng() * 8); // 34..42
      const primaryOrbitR = 128 + Math.round(rng() * 50); // 128..178px
      const fallbackOrbitR = 128 + Math.round(rng() * 18); // 128..146px
      const orbitCandidates =
        primaryOrbitR > fallbackOrbitR + 8 ? [primaryOrbitR, fallbackOrbitR] : [primaryOrbitR];
      const anchorSwept = sweptRadiusForPlanet(anchor);
      const outward = Math.atan2(anchor.baseY - startPlanet.baseY, anchor.baseX - startPlanet.baseX);

      let placedOrb: Planet | null = null;
      let placedCenterX = 0;
      let placedCenterY = 0;
      let placedDir = outward;
      let placedSweptR = primaryOrbitR + planetR;

      for (const orbitR of orbitCandidates) {
        const sweptR = orbitR + planetR;
        for (let step = 0; step < 36; step++) {
          const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * (Math.PI / 18);
          const dir = outward + offset;
          const gap = 104 + (step % 3) * 14; // closest approach 104..132px (airy & crisp jump!)
          const dist = anchorSwept + sweptR + gap;
          const cx = anchor.baseX + Math.cos(dir) * dist;
          const cy = anchor.baseY + Math.sin(dir) * dist;
          if (canPlaceStandaloneOrbiter(cx, cy, orbitR, planetR, anchor.id)) {
            const spd = (rng() < 0.5 ? 1 : -1) * (0.4 + rng() * 0.2); // ±0.40..0.60 rad/s
            const startAng = dir + Math.PI + (rng() - 0.5) * 0.8;
            placedOrb = makeStandaloneOrbitingPlanet(cx, cy, orbitR, planetR, spd, startAng, true);
            placedCenterX = cx;
            placedCenterY = cy;
            placedDir = dir;
            placedSweptR = sweptR;
            break;
          }
        }
        if (placedOrb) break;
      }

      if (placedOrb) {
        planets.push(placedOrb);
        standaloneOrbiters.push(placedOrb);
        usedOrbiterAnchorIds.add(anchor.id);
        markSafe(anchor.id, placedDir - anchor.rotation);

        // Low-density hovering sentinel around standalone orbiting planets: 0 on 1-1, 1 on 1-2..4-4
        const hoverCount = clampedSector === 0 && clampedStage === 0 ? 0 : 1;
        for (let h = 0; h < hoverCount; h++) {
          const hAng = placedDir + (rng() < 0.5 ? 0.55 : -0.55) + (rng() - 0.5) * 0.3;
          const hDist = placedSweptR + 108 + rng() * 24;
          const hx = placedCenterX + Math.cos(hAng) * hDist;
          const hy = placedCenterY + Math.sin(hAng) * hDist;
          const hKind: EnemyKind = pickHoverThreat(clampedSector, clampedStage, rng);
          pendingOrbiterHoverEnemies.push({ x: hx, y: hy, kind: hKind });
        }
      }
    }

    const staticNonStartEnd = (): Planet[] =>
      planets.filter(
        (p) =>
          p.orbitParentId === null &&
          !isTrackPlanet(p) &&
          !isStandaloneOrbiting(p) &&
          p.id !== startPlanet.id &&
          p.id !== endPlanet.id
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
      bossFreeFloat: false,
      bossHomeX: mPt.x,
      bossHomeY: mPt.y,
      bossVx: 0,
      bossVy: 0,
      bossMoveTimer: 0,
      bossMoveState: 'orbit',
      bossTargetX: mPt.x,
      bossTargetY: mPt.y,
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
      if (
        p.radius >= 95 ||
        isTrackPlanet(p) ||
        isStandaloneOrbiting(p) ||
        railAnchorIds.has(p.id) ||
        orbitalHubIds.has(p.id)
      ) {
        return;
      }
      // Only grow if clearance remains >= 145px to all other planets (never create an overlap!)
      const targetR = 98;
      const growth = targetR - planetOuterRadius(p);
      if (growth > 0 && !overlapsExisting(p.baseX, p.baseY, targetR, 145, p.id)) {
        p.shape = 'circle';
        p.radius = targetR;
        p.halfW = targetR;
        p.halfH = targetR;
        p.rotation = 0;
        p.prevRotation = 0;
        p.gravityRadius = computeGravityRadius(p);
      }
    };

    // Guarantee enough Macro Planets (radius >= 95px): 3 on simple, 5 on normal, 7 on huge
    const minMacroPlanets = isHugeMap ? 7 : isNormalMap ? 5 : 3;
    const existingMacros = staticNonStartEnd().filter((p) => p.radius >= 95);
    if (existingMacros.length < minMacroPlanets) {
      const promoCandidates = staticNonStartEnd().filter(
        (p) =>
          p.radius < 95 &&
          !railAnchorIds.has(p.id) &&
          p.kind !== 'crumble' &&
          p.kind !== 'phase'
      );
      shuffleInPlace(promoCandidates);
      let macroCount = existingMacros.length;
      for (const pc of promoCandidates) {
        if (macroCount >= minMacroPlanets) break;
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
          if (
            poiReservedPlanetIds.has(cand.id) ||
            cand.orbitParentId !== null ||
            isTrackPlanet(cand) ||
            isStandaloneOrbiting(cand) ||
            orbitalHubIds.has(cand.id)
          ) {
            continue;
          }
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
    const baseElitePoiChance = !stageDiff.allowElites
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
    const elitePoiChance = !stageDiff.allowElites
      ? 0
      : isHugeMap
        ? 1.0
        : isNormalMap
          ? Math.min(0.95, baseElitePoiChance + 0.1)
          : baseElitePoiChance;

    const spawnOneEliteStronghold = (): boolean => {
      let eliteHost = pickPoiHost(true);
      if (!eliteHost) {
        const cand = pickPoiHost(false);
        if (cand) {
          promoteToMacro(cand);
          if (cand.radius >= 95) eliteHost = cand;
        }
      }
      if (!eliteHost) return false;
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
      return true;
    };

    const spawnElitePoi = stageDiff.allowElites && rng() < elitePoiChance;
    if (spawnElitePoi) {
      spawnOneEliteStronghold();
      // On huge maps, 55% chance for a 2nd Elite Stronghold on another deep wing!
      if (isHugeMap && rng() < 0.55) {
        spawnOneEliteStronghold();
      }
    }

    // 2) Shop POI (strictly MAX 1 per stage across all map complexities, ~32% spawn chance)
    const shopSpawnChance = 0.32;
    if (rng() < shopSpawnChance) {
      const shopHost = pickPoiHost(false);
      if (shopHost) {
        makePlanetCalmStationary(shopHost);
        attachPoiToPlanet(shopHost, 'shop', '星际商店');
        shopPlanetIds.add(shopHost.id);
      }
    }

    // 3) Sacrifice Altar POI (simple: ~32%, normal: ~40%, huge: ~48%)
    const sacrificeChance = isHugeMap ? 0.48 : isNormalMap ? 0.4 : 0.32;
    const spawnSacrifice = rng() < sacrificeChance;
    if (spawnSacrifice) {
      const sacHost = pickPoiHost(false);
      if (sacHost) {
        makePlanetCalmStationary(sacHost);
        attachPoiToPlanet(sacHost, 'sacrifice', '星穹献祭坛');
        sacrificePlanetIds.add(sacHost.id);
      }
    }

    // ===== STRICT ISOLATED DEAD-END BRANCH-TIP RETURN SPRINGPADS (ONE-WAY) =====
    // Deploy return springs ONLY at true, isolated outer dead-end tips of major side branches:
    // - Literal tip planet only (never stepping inward into dense clusters)
    // - Strict local isolation check: <= 1 close neighbor planet (only its parent on the branch!)
    //   and <= 2 medium-range planets within 540px so springs NEVER appear in dense planet clusters
    // - At most 1 spring per major side branch off the main route, >= 780px apart, tightly capped per map size.
    const mainRouteIds = new Set(mainRoute.map((p) => p.id));
    const staticMainTargets = mainRoute.filter(
      (p, idx, arr) =>
        p.id !== endPlanet.id &&
        p.orbitParentId === null &&
        !isTrackPlanet(p) &&
        !isStandaloneOrbiting(p) &&
        arr.findIndex((q) => q.id === p.id) === idx
    );

    const findBranchRootInfo = (w: WingRecord): { mainRoot: Planet; topBranchKey: number } => {
      let curWing = w;
      let curAnchor = w.anchor;
      const visited = new Set<number>([curAnchor.id]);
      for (let guard = 0; guard < 16; guard++) {
        if (
          mainRouteIds.has(curAnchor.id) &&
          curAnchor.id !== endPlanet.id &&
          curAnchor.orbitParentId === null &&
          !isTrackPlanet(curAnchor) &&
          !isStandaloneOrbiting(curAnchor)
        ) {
          return {
            mainRoot: curAnchor,
            topBranchKey: curWing.planets[0]?.id ?? curAnchor.id,
          };
        }
        const parentWing = wings.find((pw) => pw.planets.some((p) => p.id === curAnchor.id));
        if (!parentWing || visited.has(parentWing.anchor.id)) break;
        curWing = parentWing;
        curAnchor = parentWing.anchor;
        visited.add(curAnchor.id);
      }
      // Fallback: nearest static non-end main-route planet to curAnchor
      let bestMain = startPlanet;
      let bestDist = Infinity;
      for (const mp of staticMainTargets) {
        const d = Math.hypot(mp.baseX - curAnchor.baseX, mp.baseY - curAnchor.baseY);
        if (d < bestDist) {
          bestDist = d;
          bestMain = mp;
        }
      }
      return {
        mainRoot: bestMain,
        topBranchKey: curWing.planets[0]?.id ?? bestMain.id,
      };
    };

    const getMinMainRouteDist = (p: Planet): number => {
      let minMainD = Infinity;
      for (const mp of mainRoute) {
        const d = Math.hypot(mp.baseX - p.baseX, mp.baseY - p.baseY);
        if (d < minMainD) minMainD = d;
      }
      return minMainD;
    };

    // True outer dead-end isolation check: a real branch tip only borders its 1 parent planet,
    // never 2+ nearby planets in a dense cluster or loop!
    const isIsolatedOuterTip = (p: Planet): boolean => {
      const pOuter = planetOuterRadius(p);
      let closeEdgeNeighbors = 0;
      let crowdCenterNeighbors = 0;
      for (const q of planets) {
        if (q.id === p.id) continue;
        const centerDist = Math.hypot(q.baseX - p.baseX, q.baseY - p.baseY);
        const edgeGap = centerDist - pOuter - planetOuterRadius(q);
        if (edgeGap < 340) {
          closeEdgeNeighbors += 1;
          if (closeEdgeNeighbors > 1) return false;
        }
        if (centerDist < 540) {
          crowdCenterNeighbors += 1;
          if (crowdCenterNeighbors > 2) return false;
        }
      }
      return true;
    };

    const deadEndWings = [...wings].filter((w) => {
      if (w.planets.length === 0) return false;
      const lastP = w.planets[w.planets.length - 1];
      // True dead-end branch: no other non-empty wing continues from its tip
      const isInternalFork = wings.some(
        (other) => other !== w && other.planets.length > 0 && other.anchor.id === lastP.id
      );
      return !isInternalFork;
    });

    const branchSpringMinDist = 540;
    const branchSpringNearbyMainMax = 1600;
    const branchSpringMaxDist = isHugeMap ? 4200 : isNormalMap ? 3350 : 2450;

    const isInvalidBranchHostBase = (p: Planet): boolean =>
      p.id === startPlanet.id ||
      p.id === endPlanet.id ||
      mainRouteIds.has(p.id) ||
      p.orbitParentId !== null ||
      isTrackPlanet(p) ||
      isStandaloneOrbiting(p) ||
      orbitalHubIds.has(p.id) ||
      p.kind === 'crumble' ||
      p.kind === 'phase' ||
      p.kind === 'orbiting' ||
      springs.some((sp) => sp.planetId === p.id);

    const buildReturnTargetCandidates = (host: Planet, w: WingRecord, branchRoot: Planet): Planet[] => {
      const hostDepth = branchHopDepth.get(host.id) ?? 99;
      const nearbyMain: Planet[] = [];
      const farMain: Planet[] = [];
      for (const mp of staticMainTargets) {
        if (mp.id === host.id || mp.id === branchRoot.id) continue;
        const d = Math.hypot(mp.baseX - host.baseX, mp.baseY - host.baseY);
        if (d < branchSpringMinDist || d > branchSpringMaxDist) continue;
        if (d <= branchSpringNearbyMainMax) {
          nearbyMain.push(mp);
        } else {
          farMain.push(mp);
        }
      }
      const sortByRootProximity = (a: Planet, b: Planet): number => {
        const da = Math.hypot(a.baseX - branchRoot.baseX, a.baseY - branchRoot.baseY);
        const db = Math.hypot(b.baseX - branchRoot.baseX, b.baseY - branchRoot.baseY);
        return da - db;
      };
      nearbyMain.sort(sortByRootProximity);
      farMain.sort(sortByRootProximity);

      const shallowJunctions = planets
        .filter((p) => {
          if (
            p.id === host.id ||
            p.id === endPlanet.id ||
            mainRouteIds.has(p.id) ||
            p.orbitParentId !== null ||
            isTrackPlanet(p) ||
            isStandaloneOrbiting(p)
          ) {
            return false;
          }
          const d = Math.hypot(p.baseX - host.baseX, p.baseY - host.baseY);
          if (d < branchSpringMinDist || d > branchSpringMaxDist) return false;
          const pDepth = branchHopDepth.get(p.id) ?? 99;
          return pDepth < hostDepth && (p.id === w.anchor.id || pDepth <= 2);
        })
        .sort((a, b) => {
          const da = branchHopDepth.get(a.id) ?? 99;
          const db = branchHopDepth.get(b.id) ?? 99;
          if (da !== db) return da - db;
          return sortByRootProximity(a, b);
        });

      const rootDist = Math.hypot(branchRoot.baseX - host.baseX, branchRoot.baseY - host.baseY);
      const ordered: Planet[] = [];
      if (
        branchRoot.id !== host.id &&
        branchRoot.id !== endPlanet.id &&
        !isTrackPlanet(branchRoot) &&
        !isStandaloneOrbiting(branchRoot) &&
        branchRoot.orbitParentId === null &&
        rootDist >= branchSpringMinDist &&
        rootDist <= branchSpringMaxDist
      ) {
        ordered.push(branchRoot);
      }
      ordered.push(...nearbyMain, ...farMain, ...shallowJunctions);
      return ordered.filter((t, idx, arr) => arr.findIndex((q) => q.id === t.id) === idx);
    };

    const minDistBetweenSprings = 780;
    const minTipHopDepth = 3;
    const minTipDistFromMain = 600;
    const maxBranchSprings = isHugeMap ? 4 : isNormalMap ? 3 : 2;
    const usedTopBranchKeys = new Set<number>();
    let branchSpringsPlaced = 0;

    const isNearExistingSpring = (p: Planet): boolean =>
      springs.some((sp) => Math.hypot(sp.x - p.baseX, sp.y - p.baseY) < minDistBetweenSprings);

    // Rank dead-end tips farthest & most isolated first (depth + distance from main route + POI bonus)
    const sortedDeadEndWings = [...deadEndWings].sort((a, b) => {
      const tipA = a.planets[a.planets.length - 1];
      const tipB = b.planets[b.planets.length - 1];
      const scoreTip = (tip: Planet | undefined): number => {
        if (!tip) return -Infinity;
        const depth = branchHopDepth.get(tip.id) ?? 0;
        const mainD = getMinMainRouteDist(tip);
        const poiBonus =
          shopPlanetIds.has(tip.id) || sacrificePlanetIds.has(tip.id) || elitePoiHostIds.has(tip.id)
            ? 320
            : 0;
        return depth * 260 + mainD + poiBonus;
      };
      return scoreTip(tipB) - scoreTip(tipA);
    });

    for (const w of sortedDeadEndWings) {
      if (branchSpringsPlaced >= maxBranchSprings) break;
      if (w.planets.length === 0) continue;

      const cand = w.planets[w.planets.length - 1];
      if ((branchHopDepth.get(cand.id) ?? 0) < minTipHopDepth) continue;
      if (getMinMainRouteDist(cand) < minTipDistFromMain) continue;
      if (!isIsolatedOuterTip(cand)) continue;
      if (isNearExistingSpring(cand)) continue;
      if (isInvalidBranchHostBase(cand)) continue;

      const { mainRoot: branchRoot, topBranchKey } = findBranchRootInfo(w);
      if (usedTopBranchKeys.has(topBranchKey)) continue;

      let placedForWing = false;
      const targets = buildReturnTargetCandidates(cand, w, branchRoot);

      if (isSpringEligiblePlanet(cand)) {
        for (const target of targets) {
          if (
            tryAddSpringPad(
              cand,
              target,
              '#00f5d4',
              branchSpringMinDist,
              branchSpringMaxDist,
              false
            )
          ) {
            placedForWing = true;
            break;
          }
        }
      } else {
        // If the isolated literal tip is rotating/bounce/molten, calm it ONLY if spring placement succeeds
        const savedKind = cand.kind;
        const savedSpin = cand.spinSpeed;
        const savedConveyor = cand.conveyorDir;
        const savedGravR = cand.gravityRadius;
        makePlanetCalmStationary(cand);

        for (const target of targets) {
          if (
            tryAddSpringPad(
              cand,
              target,
              '#00f5d4',
              branchSpringMinDist,
              branchSpringMaxDist,
              false
            )
          ) {
            placedForWing = true;
            break;
          }
        }

        if (!placedForWing) {
          cand.kind = savedKind;
          cand.spinSpeed = savedSpin;
          if (savedConveyor !== undefined) {
            cand.conveyorDir = savedConveyor;
          } else {
            delete cand.conveyorDir;
          }
          cand.gravityRadius = savedGravR;
        }
      }

      if (placedForWing) {
        usedTopBranchKeys.add(topBranchKey);
        branchSpringsPlaced += 1;
      }
    }

    // ===== STRICT RARE WORMHOLE PORTALS (simple: ~28% 1 pair; normal: ~42% 1 pair; huge: ~65% 1 pair + ~25% 2nd pair) =====
    const portalChance = isHugeMap ? 0.65 : isNormalMap ? 0.42 : 0.28;
    if (rng() < portalChance) {
      const usedPortalPlanetIds = new Set<number>();
      const tryBestPortalPair = (pairId: number, color: string): boolean => {
        const eligible = planets.filter(
          (p) =>
            isPortalEligiblePlanet(p) &&
            p.id !== startPlanet.id &&
            p.id !== endPlanet.id &&
            !usedPortalPlanetIds.has(p.id)
        );
        if (eligible.length < 2) return false;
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
        if (bestPair && addPortalPair(bestPair[0], bestPair[1], pairId, color)) {
          usedPortalPlanetIds.add(bestPair[0].id);
          usedPortalPlanetIds.add(bestPair[1].id);
          return true;
        }
        return false;
      };

      if (tryBestPortalPair(1, '#00f5d4') && isHugeMap && rng() < 0.25) {
        tryBestPortalPair(2, '#ff9ff3');
      }
    }

    // ===== GROUND WEAPON DROPS (simple: ~15% max 1; normal: ~25% max 1; huge: ~45% 1 + ~22% 2nd in deep wing) =====
    const weaponDropChance = isHugeMap ? 0.45 : isNormalMap ? 0.25 : 0.15;
    if (rng() < weaponDropChance) {
      const usedWeaponPlanetIds = new Set<number>();
      const hasInteractiveFeature = (planetId: number): boolean =>
        portals.some((pt) => pt.planetId === planetId) ||
        springs.some((sp) => sp.planetId === planetId) ||
        pois.some((poi) => poi.planetId === planetId);
      const dropCount = isHugeMap && rng() < 0.22 ? 2 : 1;
      for (let wd = 0; wd < dropCount; wd++) {
        const cleanBranchHosts = staticNonStartEnd().filter(
          (p) =>
            !shopPlanetIds.has(p.id) &&
            !sacrificePlanetIds.has(p.id) &&
            !usedWeaponPlanetIds.has(p.id) &&
            !hasInteractiveFeature(p.id) &&
            p.isBranch
        );
        const cleanAnyHosts = staticNonStartEnd().filter(
          (p) =>
            !shopPlanetIds.has(p.id) &&
            !sacrificePlanetIds.has(p.id) &&
            !usedWeaponPlanetIds.has(p.id) &&
            !hasInteractiveFeature(p.id)
        );
        const fallbackHosts = staticNonStartEnd().filter(
          (p) =>
            !shopPlanetIds.has(p.id) &&
            !sacrificePlanetIds.has(p.id) &&
            !usedWeaponPlanetIds.has(p.id) &&
            (p.isBranch || elitePoiHostIds.has(p.id))
        );
        const pool =
          cleanBranchHosts.length > 0
            ? cleanBranchHosts
            : cleanAnyHosts.length > 0
              ? cleanAnyHosts
              : fallbackHosts;
        const targetP =
          pool.length > 0
            ? pool[Math.floor(rng() * pool.length)]
            : staticNonStartEnd().find(
                (p) =>
                  !shopPlanetIds.has(p.id) &&
                  !sacrificePlanetIds.has(p.id) &&
                  !usedWeaponPlanetIds.has(p.id)
              );
        if (targetP) {
          const minWeaponGap = Math.max(1.15, 96 / (planetOuterRadius(targetP) + 24));
          const wAng = pickSurfaceSpotAngle(targetP, 22, 24, [], minWeaponGap);
          spawnDroppedWeapon(targetP, wAng, elitePoiHostIds.has(targetP.id) ? 0.12 : 0.05);
          usedWeaponPlanetIds.add(targetP.id);
        }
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
      const weaponAngles = droppedWeapons.filter((dw) => dw.planetId === p.id).map((dw) => dw.angle);
      const isOk = (ang: number): boolean => {
        if (requireSafeCorridor && !isAngleSafeFrom(p.id, ang, 0.55)) return false;
        for (const sa of springAngles) {
          if (Math.abs(angleDiff(ang, sa)) < 0.65) return false;
        }
        for (const wa of weaponAngles) {
          if (Math.abs(angleDiff(ang, wa)) < 0.72) return false;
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

    // ===== SCARCE NATURAL COINS (simple: 2-4; normal: 5-8; huge: 9-13 across remote moons & deep dead-ends!) =====
    const targetCoins = isHugeMap
      ? 9 + Math.floor(rng() * 5)
      : isNormalMap
        ? 5 + Math.floor(rng() * 4)
        : 2 + Math.floor(rng() * 3);
    const coinCandidates: Planet[] = [
      ...orbitingMoons,
      ...standaloneOrbiters,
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
      const baseAng = pickSurfaceSpotAngle(host, 12, 24, [], 0.55);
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
    // First spawn free-hovering space enemies around Rail-Track Zones & Orbiting Planets (strictly clear of Start, Monster & surfaces!)
    for (const hSpec of [...pendingRailHoverEnemies, ...pendingOrbiterHoverEnemies]) {
      const clearStart =
        Math.hypot(hSpec.x - startPlanet.baseX, hSpec.y - startPlanet.baseY) >=
        planetOuterRadius(startPlanet) + 145;
      const clearMonster =
        Math.hypot(hSpec.x - endPlanet.baseX, hSpec.y - endPlanet.baseY) >=
        planetOuterRadius(endPlanet) + 175;
      if (clearStart && clearMonster && isPointClearOfOtherPlanets(hSpec.x, hSpec.y, 24, null, 34)) {
        enemies.push(createSpaceHoverEnemy(hSpec.x, hSpec.y, hSpec.kind));
      }
    }

    const maxMpOrbs = isHugeMap ? 24 : isNormalMap ? 16 : 9;
    let mpOrbsPlaced = 0;
    for (let i = 1; i < planets.length; i++) {
      const p = planets[i];
      if (p.kind === 'start') continue;
      // Moving rail-track planets stay 100% clean: 0 surface spikes, 0 surface enemies!
      if (isTrackPlanet(p)) continue;
      const isEnd = p.id === endPlanet.id;
      const isMoon = p.orbitParentId !== null || isStandaloneOrbiting(p);
      const isCalmPoiPlanet = shopPlanetIds.has(p.id) || sacrificePlanetIds.has(p.id);

      // Generous scattered MP orbs (capped by mapComplexity: 9 simple, 13 normal, 18 huge; +14 MP each)
      if (!isEnd && !isMoon && !isCalmPoiPlanet && mpOrbsPlaced < maxMpOrbs && rng() < 0.28) {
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

        // Orbital Hubs always get exciting nearby ranged/aerial combat so riding revolving moons feels awesome!
        if (orbitalHubIds.has(p.id)) {
          const aerialKind =
            clampedSector === 0 && clampedStage === 0
              ? 'sniper_bee'
              : pickHoverThreat(clampedSector, clampedStage, rng);
          spawnBiomeEnemyOnPlanet(p, aerialKind, 1, placedAngles, 1.1);
        }
      } else if (orbitalHubIds.has(p.id)) {
        // Ensure orbital hub parent always has at least 1 ranged combatant for orbiting-moon gunfights
        const rangedKind =
          clampedSector === 0
            ? 'spitter'
            : clampedSector === 1
              ? 'frost_cannon'
              : clampedSector === 2
                ? 'turret'
                : 'shadow_blink';
        spawnBiomeEnemyOnPlanet(p, rangedKind, 1, [], 1.2);
      }
    }

    // ===== EXPLOSIVE PLASMA BARRELS (simple: 5-7, normal: 8-11, huge: 12-16, prioritizing Macro & Elite!) =====
    const targetBarrels = isHugeMap
      ? 12 + Math.floor(rng() * 5)
      : isNormalMap
        ? 8 + Math.floor(rng() * 4)
        : 5 + Math.floor(rng() * 3);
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

  // Compute world bounds for deep-space out-of-bounds rescue (including all rail-track waypoints!)
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of planets) {
    const r =
      p.orbitParentId !== null || p.orbitRadius > 0
        ? p.orbitRadius + planetOuterRadius(p) + 480
        : planetOuterRadius(p) + 480;
    minX = Math.min(minX, p.baseX - r);
    maxX = Math.max(maxX, p.baseX + r);
    minY = Math.min(minY, p.baseY - r);
    maxY = Math.max(maxY, p.baseY + r);
    if (p.trackPoints && p.trackPoints.length >= 2) {
      const tr = planetOuterRadius(p) + 520;
      for (const wp of p.trackPoints) {
        minX = Math.min(minX, wp.x - tr);
        maxX = Math.max(maxX, wp.x + tr);
        minY = Math.min(minY, wp.y - tr);
        maxY = Math.max(maxY, wp.y + tr);
      }
    }
  }

  return {
    sectorIndex: clampedSector,
    stageIndex: clampedStage,
    biomeId,
    nodeKind,
    layoutName,
    difficulty,
    mapComplexity,
    planets,
    spikes,
    portals,
    barrels,
    springs,
    pois,
    nearbyPoi: null,
    nearbyPortal: null,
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
    eventBannerText: null,
    eventBannerSub: null,
    eventBannerColor: '#ffd166',
    eventBannerTimer: 0,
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
    crumbleDuration?: number;
    respawnDuration?: number;
    trackPoints?: Vec2[];
    trackSpeed?: number;
    trackPauseDuration?: number;
    trackKind?: 'horizontal' | 'vertical' | 'l_shape' | 'conveyor';
    seed: number;
  }): Planet => {
    const r = opts.radius;
    const isTrack = Array.isArray(opts.trackPoints) && opts.trackPoints.length >= 2;
    const gravityRadius = isTrack
      ? Math.round(r + 188)
      : Math.min(390, Math.max(290, Math.round(r + 225)));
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
      gravityStrength: isTrack ? 1220 : 1260,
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
      crumbleDuration: (opts.crumbleDuration ?? 1.45) + run.mods.crumbleDelayBonus,
      respawnDuration: opts.respawnDuration ?? 3.4,
      respawnFlash: 0,

      moltenState: 'cool',
      moltenTimer: 0,

      phaseState: 'solid',
      phaseTimer: 0,

      frozenOverlayTimer: 0,
      ...(isTrack
        ? {
            trackPoints: opts.trackPoints,
            trackSpeed: opts.trackSpeed ?? 76,
            trackProgress: 0,
            trackDir: 1 as const,
            trackLoop: false,
            trackPauseTimer: 0,
            trackPauseDuration: opts.trackPauseDuration ?? 0.45,
            trackKind: opts.trackKind ?? 'horizontal',
          }
        : {}),
      seed: opts.seed,
    };
  };

  // ===== 12-STAR LINEAR WEST-TO-EAST PROGRESSIVE HANDS-ON TUTORIAL =====
  // Star 1: Start — Gravity & CCW/CW walking around a welcoming ring of gold coins
  const s1 = makeTutorialPlanet({
    x: 0,
    y: 0,
    radius: 68,
    kind: 'start',
    seed: 101,
  });

  // Star 2: Rotating Planet (airy ~146.5px edge gap from Star 1; brisk spinSpeed 0.96 for true slingshot!)
  const s2 = makeTutorialPlanet({
    x: 278,
    y: -16,
    radius: 64,
    kind: 'rotating',
    spinSpeed: 0.96,
    seed: 202,
  });

  // Star 3: Crumbling Planet (wide ~264px slingshot edge gap from Star 2 — requires running WITH spin to escape!)
  const s3 = makeTutorialPlanet({
    x: 664,
    y: -32,
    radius: 58,
    kind: 'crumble',
    crumbleDuration: 1.9,
    respawnDuration: 2.2,
    seed: 303,
  });

  // Star 3b: Safe Normal Recovery Planet right after Crumbling Planet (airy ~146.2px edge gap from Star 3)
  const s3b = makeTutorialPlanet({
    x: 928,
    y: -22,
    radius: 60,
    kind: 'normal',
    seed: 355,
  });

  // Star 4: Bouncy Planet (airy ~146.0px edge gap from Star 3b)
  const s4 = makeTutorialPlanet({
    x: 1190,
    y: -18,
    radius: 56,
    kind: 'bounce',
    seed: 404,
  });

  // Star 5: Horizontal Moving Rail Planet (wide ~252px bounce-launch gap from Star 4 to west endpoint, glides 240px east at 105px/s)
  const s5 = makeTutorialPlanet({
    x: 1544,
    y: -18,
    radius: 46,
    kind: 'normal',
    trackPoints: [
      { x: 1544, y: -18 },
      { x: 1784, y: -18 },
    ],
    trackSpeed: 105,
    trackPauseDuration: 0.45,
    trackKind: 'horizontal',
    seed: 505,
  });

  // Star 6: Spring Launch Planet (wide ~238px momentum-leap gap east of Star 5's east endpoint, launches across a wide chasm to Star 7)
  const s6 = makeTutorialPlanet({
    x: 2130,
    y: -18,
    radius: 62,
    kind: 'normal',
    seed: 606,
  });

  // Star 7: First Combat Planet (across a dramatic ~440px chasm from Star 6, reached cleanly via Star 6's SpringPad!)
  const s7 = makeTutorialPlanet({
    x: 2704,
    y: -18,
    radius: 72,
    kind: 'normal',
    seed: 707,
  });

  // Star 8: Weapon Pickup Planet (airy ~146.1px hop from Star 7; epic Gravity Starbow on unobstructed top + 1 gentle spitter opposite)
  const s8 = makeTutorialPlanet({
    x: 2994,
    y: -24,
    radius: 72,
    kind: 'normal',
    seed: 808,
  });

  // Star 9: Star-Leap First-Hit Boost Practice Planet (airy ~146.1px hop from Star 8; 1 crawler + 1 spitter)
  const s9 = makeTutorialPlanet({
    x: 3286,
    y: -16,
    radius: 74,
    kind: 'normal',
    seed: 909,
  });

  // Star 10: Airborne Weapon Synergy + Wide Gentle Orbiting Moon Combat Playground
  // Closest-approach gap from Star 9 to Star 10's orbiting moon = ~136px; moon-to-Star-10 gap = 126px!
  const s10 = makeTutorialPlanet({
    x: 3762,
    y: -22,
    radius: 72,
    kind: 'normal',
    seed: 1010,
  });

  const s10MoonOrbitR = 232;
  const s10MoonR = 34;
  const s10MoonStartAng = -Math.PI * 0.72;
  const s10MoonX = s10.baseX + Math.cos(s10MoonStartAng) * s10MoonOrbitR;
  const s10MoonY = s10.baseY + Math.sin(s10MoonStartAng) * s10MoonOrbitR;
  const s10Moon: Planet = {
    ...makeTutorialPlanet({
      x: s10MoonX,
      y: s10MoonY,
      radius: s10MoonR,
      kind: 'orbiting',
      seed: 1011,
    }),
    baseX: s10.baseX,
    baseY: s10.baseY,
    orbitParentId: s10.id,
    orbitRadius: s10MoonOrbitR,
    orbitSpeed: 0.42,
    orbitAngle: s10MoonStartAng,
    gravityRadius: Math.round(s10MoonR + 195),
    gravityStrength: 1180,
  };

  // Star 11: Hungry Giant Monster Goal Planet (closest-approach gap ~138px east of Star 10's moon; strictly 0 enemies!)
  const s11 = makeTutorialPlanet({
    x: 4244,
    y: -18,
    radius: 78,
    kind: 'monster',
    seed: 1111,
  });

  const planets: Planet[] = [s1, s2, s3, s3b, s4, s5, s6, s7, s8, s9, s10, s10Moon, s11];

  // ===== STAR 6 SPRING PAD POINTING CLEANLY ACROSS THE WIDE CHASM TO STAR 7 =====
  const springPadAngle = Math.atan2(s7.baseY - s6.baseY, s7.baseX - s6.baseX);
  const springPadPt = pointOnPlanetAtAngle(s6, springPadAngle, 6);
  const springDist = Math.hypot(s7.baseX - springPadPt.x, s7.baseY - springPadPt.y);
  const springLaunchDir = normalize(s7.baseX - springPadPt.x, s7.baseY - springPadPt.y);
  const springLaunchSpeed = clamp(500 + springDist * 0.92, 680, 1220);

  const springs: SpringPad[] = [
    {
      id: nextId++,
      planetId: s6.id,
      angle: springPadAngle,
      x: springPadPt.x,
      y: springPadPt.y,
      nx: springPadPt.nx,
      ny: springPadPt.ny,
      targetX: s7.baseX,
      targetY: s7.baseY,
      launchDirX: springLaunchDir.x,
      launchDirY: springLaunchDir.y,
      launchSpeed: springLaunchSpeed,
      color: '#00f5d4',
      compressAnim: 0,
    },
  ];

  // ===== PROGRESSIVE GENTLE COMBAT: STAR 7 (2), STAR 8 (1 OPPOSITE WEAPON), STAR 9 (2), STAR 10 (1 GROUND + 2 HOVERING) =====
  const s7CrawlerAng = -0.55;
  const s7CrawlerPt = pointOnPlanetAtAngle(s7, s7CrawlerAng, 13);
  const s7SpitterAng = 0.42;
  const s7SpitterPt = pointOnPlanetAtAngle(s7, s7SpitterAng, 14);

  // Star 8: gentle spitter on south-east side, far opposite the unobstructed top weapon drop (-0.56 * PI)
  const s8SpitterAng = 0.52;
  const s8SpitterPt = pointOnPlanetAtAngle(s8, s8SpitterAng, 14);

  // Star 9: dedicated Star-Leap First-Hit Boost practice (1 crawler + 1 spitter)
  const s9CrawlerAng = -0.62;
  const s9CrawlerPt = pointOnPlanetAtAngle(s9, s9CrawlerAng, 13);
  const s9SpitterAng = 0.45;
  const s9SpitterPt = pointOnPlanetAtAngle(s9, s9SpitterAng, 14);

  // Star 10: Airborne weapon synergy & orbiting-moon playground (1 ground spitter + 2 elevated hovering sentinels clear of moon orbit)
  const s10SpitterAng = 0.42;
  const s10SpitterPt = pointOnPlanetAtAngle(s10, s10SpitterAng, 14);
  const s10HoverWestX = s10.baseX - 104;
  const s10HoverWestY = s10.baseY - 298;
  const s10HoverEastX = s10.baseX + 104;
  const s10HoverEastY = s10.baseY - 298;

  const enemies: Enemy[] = [
    {
      id: nextId++,
      kind: 'crawler',
      tier: 'normal',
      planetId: s7.id,
      angle: s7CrawlerAng,
      dir: 1,
      speed: 0.52,
      x: s7CrawlerPt.x,
      y: s7CrawlerPt.y,
      homeX: s7CrawlerPt.x,
      homeY: s7CrawlerPt.y,
      vx: 0,
      vy: 0,
      nx: s7CrawlerPt.nx,
      ny: s7CrawlerPt.ny,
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
      planetId: s7.id,
      angle: s7SpitterAng,
      dir: 0,
      speed: 0,
      x: s7SpitterPt.x,
      y: s7SpitterPt.y,
      homeX: s7SpitterPt.x,
      homeY: s7SpitterPt.y,
      vx: 0,
      vy: 0,
      nx: s7SpitterPt.nx,
      ny: s7SpitterPt.ny,
      radius: 14,
      hp: 28,
      maxHp: 28,
      shieldHp: 0,
      fireTimer: 2.4,
      fireInterval: 3.2,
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
      planetId: s8.id,
      angle: s8SpitterAng,
      dir: 0,
      speed: 0,
      x: s8SpitterPt.x,
      y: s8SpitterPt.y,
      homeX: s8SpitterPt.x,
      homeY: s8SpitterPt.y,
      vx: 0,
      vy: 0,
      nx: s8SpitterPt.nx,
      ny: s8SpitterPt.ny,
      radius: 14,
      hp: 30,
      maxHp: 30,
      shieldHp: 0,
      fireTimer: 2.7,
      fireInterval: 3.4,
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
      kind: 'crawler',
      tier: 'normal',
      planetId: s9.id,
      angle: s9CrawlerAng,
      dir: 1,
      speed: 0.48,
      x: s9CrawlerPt.x,
      y: s9CrawlerPt.y,
      homeX: s9CrawlerPt.x,
      homeY: s9CrawlerPt.y,
      vx: 0,
      vy: 0,
      nx: s9CrawlerPt.nx,
      ny: s9CrawlerPt.ny,
      radius: 13,
      hp: 32,
      maxHp: 32,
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
      planetId: s9.id,
      angle: s9SpitterAng,
      dir: 0,
      speed: 0,
      x: s9SpitterPt.x,
      y: s9SpitterPt.y,
      homeX: s9SpitterPt.x,
      homeY: s9SpitterPt.y,
      vx: 0,
      vy: 0,
      nx: s9SpitterPt.nx,
      ny: s9SpitterPt.ny,
      radius: 14,
      hp: 36,
      maxHp: 36,
      shieldHp: 0,
      fireTimer: 2.6,
      fireInterval: 3.4,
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
      planetId: s10.id,
      angle: s10SpitterAng,
      dir: 0,
      speed: 0,
      x: s10SpitterPt.x,
      y: s10SpitterPt.y,
      homeX: s10SpitterPt.x,
      homeY: s10SpitterPt.y,
      vx: 0,
      vy: 0,
      nx: s10SpitterPt.nx,
      ny: s10SpitterPt.ny,
      radius: 14,
      hp: 34,
      maxHp: 34,
      shieldHp: 0,
      fireTimer: 2.8,
      fireInterval: 3.5,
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
      kind: 'sniper_bee',
      tier: 'normal',
      planetId: -1,
      angle: 0,
      dir: 1,
      speed: 0,
      x: s10HoverWestX,
      y: s10HoverWestY,
      homeX: s10HoverWestX,
      homeY: s10HoverWestY,
      vx: 0,
      vy: 0,
      nx: 0,
      ny: -1,
      radius: 13,
      hp: 28,
      maxHp: 28,
      shieldHp: 0,
      fireTimer: 2.8,
      fireInterval: 3.8,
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
      kind: 'sniper_bee',
      tier: 'normal',
      planetId: -1,
      angle: 0,
      dir: -1,
      speed: 0,
      x: s10HoverEastX,
      y: s10HoverEastY,
      homeX: s10HoverEastX,
      homeY: s10HoverEastY,
      vx: 0,
      vy: 0,
      nx: 0,
      ny: -1,
      radius: 13,
      hp: 28,
      maxHp: 28,
      shieldHp: 0,
      fireTimer: 3.2,
      fireInterval: 3.8,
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

  // ===== DROPPED EPIC WEAPON ON STAR 8 (引力星弓 / epic, unobstructed top angle well clear of all entities) =====
  const weaponAng = -Math.PI * 0.56;
  const weaponPt = pointOnPlanetAtAngle(s8, weaponAng, 24);
  const droppedWeapons: DroppedWeapon[] = [
    {
      id: nextId++,
      weapon: {
        uid: run.nextWeaponUid++,
        weaponId: 'gravity_starbow',
        rarity: 'epic',
        mods: [],
      },
      planetId: s8.id,
      angle: weaponAng,
      altitude: 24,
      x: weaponPt.x,
      y: weaponPt.y,
      nx: weaponPt.nx,
      ny: weaponPt.ny,
      bobPhase: 0.4,
    },
  ];

  // ===== GUIDING GOLD COIN ARCS + MP ORBS ALONG THE 11-STAR JOURNEY =====
  const pickups: Pickup[] = [];
  let bobStep = 0;

  const addSurfacePickup = (
    host: Planet,
    kind: Pickup['kind'],
    angle: number,
    altitude: number,
    value: number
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
      bobPhase: bobStep++ * 0.65,
      value,
    });
  };

  const addSpacePickup = (x: number, y: number, kind: Pickup['kind'], value: number): void => {
    pickups.push({
      id: nextId++,
      kind,
      x,
      y,
      planetId: -1,
      angle: 0,
      altitude: 0,
      vx: 0,
      vy: 0,
      freeFlying: true,
      collected: false,
      bobPhase: bobStep++ * 0.65,
      value,
    });
  };

  // Star 1: Full welcoming ring of 8 gold coins around the circumference (encourages full CCW/CW walk!)
  for (let i = 0; i < 8; i++) {
    const ang = -Math.PI / 2 + (i + 0.5) * ((Math.PI * 2) / 8);
    addSurfacePickup(s1, 'diamond', ang, 24, 1);
  }

  // Guiding coin arc: Star 1 -> Star 2
  addSpacePickup(141, -40, 'diamond', 1);

  // Star 2 -> Star 3 wide slingshot guiding arc
  addSurfacePickup(s2, 'diamond', -0.25, 24, 1);
  addSpacePickup(430, -82, 'diamond', 1);
  addSpacePickup(520, -86, 'diamond', 1);

  // Star 3 -> Star 3b (safe recovery) -> Star 4 guiding arcs
  addSpacePickup(795, -52, 'diamond', 1);
  addSurfacePickup(s3b, 'diamond', -0.25, 24, 1);
  addSpacePickup(1061, -48, 'diamond', 1);

  // Star 4 -> Star 5 wide high bouncy arc
  addSpacePickup(1328, -96, 'diamond', 1);
  addSpacePickup(1420, -88, 'diamond', 1);

  // Star 5: 3 guiding gold coins floating along the horizontal moving rail
  addSpacePickup(1596, -84, 'diamond', 1);
  addSpacePickup(1664, -84, 'diamond', 1);
  addSpacePickup(1732, -84, 'diamond', 1);

  // Star 5 -> Star 6 wide momentum exit arc
  addSpacePickup(1912, -74, 'diamond', 1);
  addSpacePickup(1990, -68, 'diamond', 1);

  // Star 6 -> Star 7 dramatic Spring launch trail of 3 gold coins across the chasm!
  addSpacePickup(2302, -18, 'diamond', 1);
  addSpacePickup(2412, -18, 'diamond', 1);
  addSpacePickup(2522, -18, 'diamond', 1);

  // Star 7 -> Star 11: MP orbs for comfortable combat & weapon-synergy practice + guiding coins onward
  addSurfacePickup(s7, 'mp_orb', -2.25, 25, 18);
  addSpacePickup(2849, -48, 'diamond', 1);
  addSurfacePickup(s8, 'mp_orb', 2.35, 25, 20);
  addSpacePickup(3139, -50, 'diamond', 1);
  addSurfacePickup(s9, 'mp_orb', 2.25, 25, 20);
  addSpacePickup(3428, -52, 'diamond', 1);
  addSurfacePickup(s10, 'mp_orb', 2.35, 25, 22);
  addSurfacePickup(s10Moon, 'diamond', -Math.PI / 2, 22, 1);
  addSurfacePickup(s10Moon, 'diamond', Math.PI / 2, 22, 1);
  addSpacePickup(4096, -52, 'diamond', 1);

  // ===== FRIENDLY HUNGRY GIANT MONSTER ON STAR 11 (EAST SIDE, ANGLE 0; 0 ENEMIES) =====
  const monsterAngle = 0;
  const monsterPt = pointOnPlanetAtAngle(s11, monsterAngle, 16);
  const monster: Monster = {
    planetId: s11.id,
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

  // ===== 11 CONCISE, KEYCAP-FREE MOBILE-FIRST TUTORIAL BEACONS =====
  const tutorialBeacons: TutorialBeacon[] = [
    {
      id: nextId++,
      planetId: s1.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '绕星与引力',
      desktopText: 'A/D 绕星移动，感受引力',
      touchText: '绕着星球走一圈，感受引力',
      color: '#74f2ff',
    },
    {
      id: nextId++,
      planetId: s2.id,
      angle: -Math.PI / 2,
      altitude: 64,
      title: '旋转星球 · 引力弹弓',
      desktopText: '顺着旋转方向助跑起跳，借弹弓飞跃！',
      touchText: '顺着旋转方向助跑起跳，借弹弓飞跃！',
      color: '#c77dff',
    },
    {
      id: nextId++,
      planetId: s3.id,
      angle: -Math.PI / 2,
      altitude: 62,
      title: '崩塌星球',
      desktopText: '落脚后会晃动，趁早起跳',
      touchText: '落脚后会晃动，趁早起跳',
      color: '#ff9f43',
    },
    {
      id: nextId++,
      planetId: s3b.id,
      angle: -Math.PI / 2,
      altitude: 62,
      title: '稳步过渡',
      desktopText: '落稳歇脚，准备体验弹力星',
      touchText: '落稳歇脚，准备体验弹力星',
      color: '#74b9ff',
    },
    {
      id: nextId++,
      planetId: s4.id,
      angle: -Math.PI / 2,
      altitude: 62,
      title: '弹力星球',
      desktopText: '落地高弹，借弹力飞越宽距',
      touchText: '落地高弹，借弹力飞越宽距',
      color: '#38ef7d',
    },
    {
      id: nextId++,
      planetId: s5.id,
      angle: -Math.PI / 2,
      altitude: 58,
      title: '移动星球',
      desktopText: '乘轨道顺势加速，趁势起跳飞跃',
      touchText: '乘轨道顺势加速，趁势起跳飞跃',
      color: '#48dbfb',
    },
    {
      id: nextId++,
      planetId: s6.id,
      angle: -Math.PI / 2,
      altitude: 64,
      title: '弹射弹簧',
      desktopText: '跳上弹簧，高速飞越深空',
      touchText: '跳上弹簧，高速飞越深空',
      color: '#00f5d4',
    },
    {
      id: nextId++,
      planetId: s7.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '星际战斗',
      desktopText: '靠近自动锁敌，开火清怪',
      touchText: '靠近自动锁敌，边走边打',
      color: '#ff6b6b',
    },
    {
      id: nextId++,
      planetId: s8.id,
      angle: -Math.PI / 2,
      altitude: 84,
      title: '拾取新武器',
      desktopText: '靠近按 E 拾取新武器，试试手感',
      touchText: '拾取新武器，试试不同手感',
      color: '#feca57',
    },
    {
      id: nextId++,
      planetId: s9.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '换星强化',
      desktopText: '跳到新星球，首击伤害大增',
      touchText: '跳到新星球，首击伤害大增',
      color: '#ffd166',
    },
    {
      id: nextId++,
      planetId: s10.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '滞空特性',
      desktopText: '边跳边开火，体验空中特效',
      touchText: '边跳边开火，体验空中特效',
      color: '#48dbfb',
    },
    {
      id: nextId++,
      planetId: s11.id,
      angle: -Math.PI / 2,
      altitude: 70,
      title: '喂饱巨兽',
      desktopText: '靠近巨兽，按 E 喂食通关',
      touchText: '靠近巨兽，确认喂食通关',
      color: '#ff9ff3',
    },
  ];

  return {
    sectorIndex: 0,
    stageIndex: 0,
    biomeId: 'candy_nebula',
    nodeKind: 'normal',
    layoutName: '启程星带',
    difficulty: 'easy',
    mapComplexity: 'simple',
    isTutorial: true,
    tutorialBeacons,
    planets,
    spikes: [],
    portals: [],
    barrels: [],
    springs,
    pois: [],
    nearbyPoi: null,
    nearbyPortal: null,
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
    boundsMinX: -540,
    boundsMaxX: 4860,
    boundsMinY: -780,
    boundsMaxY: 720,
    chronoTimer: 0,
    timeElapsed: 0,
    diamondsCollected: 0,
    killsInStage: 0,
    stageCompleteTimer: 0,
    stageBannerTimer: 2.3,
    stageTitle: '新手引导 · 启程星带',
    eventBannerText: null,
    eventBannerSub: null,
    eventBannerColor: '#ffd166',
    eventBannerTimer: 0,
    lockTarget: null,
    shakeTime: 0,
    shakeIntensity: 0,
    hitstopTimer: 0,
    mpFlashTimer: 0,
  };
}
