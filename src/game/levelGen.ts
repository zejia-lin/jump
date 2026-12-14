import { getBiomeId, getBiomePalette, getStageDifficulty } from './data/biomes';
import {
  createWeaponInstance,
  DROP_WEAPON_IDS,
  rollHighRarityWeaponInstance,
  rollWeaponInstance,
  WEAPONS,
} from './data/weapons';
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
  CheckpointNode,
  ClusterEventState,
  CosmicWeatherId,
  CosmicWeatherState,
  DroppedWeapon,
  Enemy,
  EnemyKind,
  EnemyTier,
  ExplosiveBarrel,
  ForgeMode,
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
  const checkpoints: CheckpointNode[] = [];
  const pois: StagePoi[] = [];
  const clusterEvents: ClusterEventState[] = [];
  let weather: CosmicWeatherState | null = null;
  const activeMutators = run.activeMutators ?? [];
  const hasAllClustersMutator = activeMutators.includes('all_clusters');
  const hasAllRotatingMutator = activeMutators.includes('all_rotating');
  const hasDoubleChaosMutator = activeMutators.includes('double_chaos');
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

  const rollRarePlusWeapon = (): WeaponInstance => {
    const ownedIds = run.weapons.map((w) => w.weaponId);
    const rarePlus = DROP_WEAPON_IDS.filter((id) => {
      const r = WEAPONS[id].rarity;
      return r === 'rare' || r === 'epic' || r === 'legendary';
    });
    const unowned = rarePlus.filter((id) => !ownedIds.includes(id));
    const pool = unowned.length > 0 ? unowned : rarePlus;
    let totalW = 0;
    const weights = pool.map((id) => {
      const r = WEAPONS[id].rarity;
      const w =
        r === 'rare'
          ? clampedSector <= 1
            ? 3.2
            : 1.8
          : r === 'epic'
            ? clampedSector === 0
              ? 0.9
              : 2.2
            : clampedSector <= 1
              ? 0.25
              : 1.1;
      totalW += w;
      return w;
    });
    let roll = rng() * totalW;
    let picked = pool[0] ?? 'star_katana';
    for (let i = 0; i < pool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        picked = pool[i];
        break;
      }
    }
    return createWeaponInstance(run.nextWeaponUid++, picked, []);
  };

  const spawnSpecificDroppedWeapon = (p: Planet, ang: number, weapon: WeaponInstance): void => {
    const pt = pointOnPlanetAtAngle(p, ang, 24);
    droppedWeapons.push({
      id: nextId++,
      weapon,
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
    ignorePlanetId: number | null = null,
    clusterPeerIds?: Set<number>,
    clusterPeerClearance = 122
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
        const effClearance =
          clusterPeerIds && clusterPeerIds.has(p.id) ? clusterPeerClearance : minClearance;
        const minD = outerR + sweptRadiusForPlanet(p) + effClearance;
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
    const existingCheckpoints = checkpoints
      .filter((cp) => cp.planetId === p.id)
      .map((cp) => cp.angle);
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
      ...existingCheckpoints,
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
      (target.kind !== 'normal' && target.kind !== 'start') ||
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

    const evaluateCandidates = (relaxedOpenSky: boolean) => {
      let localBest: {
        padAngle: number;
        padPt: { x: number; y: number; nx: number; ny: number };
        launchDir: Vec2;
        launchSpeed: number;
        score: number;
      } | null = null;

      for (const off of offsets) {
        const padAngle = baseAngle + off;
        let tooClose = false;
        const minForbiddenAngle = relaxedOpenSky ? 0.56 : 0.72;
        for (const fa of forbidden) {
          if (Math.abs(angleDiff(padAngle, fa)) < minForbiddenAngle) {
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
            // Moons orbiting the host planet itself orbit >= 120px above host's surface and never pinch the pad;
            // only verify they don't physically graze the spring pad itself!
            if (q.orbitParentId === host.id) {
              if (Math.min(dPadOrb, dSpringOrb) < planetOuterRadius(q) + 32) {
                openSkyClear = false;
                break;
              }
              continue;
            }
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

          if (relaxedOpenSky) {
            // Relaxed open-sky fallback for cluster-tip return springs: pad & jump apex still clear neighbor surfaces cleanly
            if (
              dSpringMin < planetOuterRadius(q) + 74 ||
              dApexMin < planetOuterRadius(q) + 56 ||
              sweptClear < 68
            ) {
              openSkyClear = false;
              break;
            }
          } else if (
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

        // Check launch path & flight corridor against other planets:
        // - For branch-return springs, physics.ts uses guided hyperbolic flight that smoothly curves around
        //   distant intermediate planets, so we strictly require a clean takeoff arc and score clear corridors higher
        //   instead of rejecting long dead-end returns whose straight line crosses their own branch!
        let blocked = false;
        let corridorObstacles = 0;
        let minPathClearance = Infinity;
        const shoulderLaunch = nDot < 0.62;
        const takeoffEnd: Vec2 = {
          x: padPt.x + launchDir.x * 145,
          y: padPt.y + launchDir.y * 145,
        };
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
          if (isBranchReturn && q.orbitParentId !== host.id) {
            // Strict takeoff check: never launch head-first into an immediate neighbor planet
            const takeoffClear =
              pointToSegmentDist(q.baseX, q.baseY, flightA.x, flightA.y, takeoffEnd.x, takeoffEnd.y) -
              planetOuterRadius(q);
            if (takeoffClear < 28) {
              blocked = true;
              break;
            }
          }
          if (isTrackPlanet(q)) {
            const segs = getTrackSegments(q);
            for (const [fa, fb] of flightSegments) {
              for (const [sa, sb] of segs) {
                const d = segmentToSegmentDist(fa, fb, sa, sb);
                const clear = d - planetOuterRadius(q);
                if (clear < 68) {
                  if (isBranchReturn) {
                    corridorObstacles += 1;
                  } else {
                    blocked = true;
                    break;
                  }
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
                if (isBranchReturn) {
                  corridorObstacles += 1;
                } else {
                  blocked = true;
                  break;
                }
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
                if (isBranchReturn) {
                  corridorObstacles += 1;
                } else {
                  blocked = true;
                  break;
                }
              }
              if (clear < minPathClearance) minPathClearance = clear;
            }
            if (blocked) break;
          }
        }
        if (blocked) continue;

        const clearanceScore = clamp(minNeighborGravityClearance, -200, 420) * 1.45;
        const pathScore =
          (corridorObstacles === 0 ? 320 : -corridorObstacles * 65) +
          clamp(minPathClearance, -120, 360) * 0.9;
        const angleScore = nDot * 145;
        const score = clearanceScore + pathScore + angleScore;
        const launchSpeed = isBranchReturn
          ? clamp(760 + dist * 0.34, 860, 2050)
          : clamp(620 + dist * 0.96, 780, 1280);

        if (!localBest || score > localBest.score) {
          localBest = {
            padAngle,
            padPt,
            launchDir,
            launchSpeed,
            score,
          };
        }
      }

      return localBest;
    };

    const bestCandidate =
      evaluateCandidates(false) ?? (isBranchReturn ? evaluateCandidates(true) : null);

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
    const wingStaticCap =
      (isHugeMap ? 92 : isNormalMap ? 54 : 34) + (hasAllClustersMutator ? 20 : 0);
    const starClusterPlanetIds = new Set<number>();
    const clusterOuterTipIds = new Set<number>();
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
      if (parentHasMoons || candHasMoons) return [132, 166];
      if (parent.kind === 'bounce' || parent.kind === 'rotating') return [184, 220];
      return [146, 184];
    };

    // Places a new planet jump-reachable from `parent` while enforcing wide >=365px inter-branch void
    // and strictly outward-facing angular sweep (<=52°) so tree arms NEVER fold back into dense clusters!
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
        maxSweepSteps?: number;
      }
    ): Planet | null => {
      const safeKind: PlanetKind =
        opts.kind === 'bounce' && countBouncePlanets() >= maxBouncePlanets ? 'normal' : opts.kind;
      const sizeTier = opts.sizeTier ?? 'medium';
      const attachMoons = !!opts.attachMoons;
      const forceCircle = !!opts.forceCircle || attachMoons;
      const jitter = opts.angleJitter ?? 0.22;
      const minOtherClearance = attachMoons
        ? Math.max(210, opts.minOtherClearance ?? 228)
        : Math.max(350, opts.minOtherClearance ?? 370);
      const maxSweepSteps = opts.maxSweepSteps ?? 10; // ±50° max sweep (prevents curling back inward!)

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

      // Phase 1: Randomized tries tightly around desiredAngle (never curling backwards)
      for (let attempt = 0; attempt < 28; attempt++) {
        const spread = attempt < 16 ? jitter : Math.min(0.68, jitter + 0.28);
        const ang = desiredAngle + (rng() - 0.5) * 2 * spread;
        const gap = minGap + rng() * (maxGap - minGap);
        const cand = makePlanet(0, 0, safeKind, forceCircle, sizeTier);
        if (tryCandidate(cand, ang, gap, minOtherClearance)) return cand;
      }

      // Phase 2: Bounded outward angular fan sweep (strictly <= maxSweepSteps * 10° so branches stay tree-like!)
      const fallbackCand = makePlanet(0, 0, safeKind, true, sizeTier);
      const midGap = (minGap + maxGap) * 0.5;
      const phase2Clearance = attachMoons ? 185 : Math.max(325, minOtherClearance - 24);
      for (let step = 0; step < maxSweepSteps; step++) {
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
      // Gentle outward tree curvature so every branch radiates cleanly away from other arms
      const defaultCurve = config.curvePerStep ?? (rng() < 0.5 ? 1 : -1) * (0.04 + rng() * 0.05);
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
          angleJitter: 0.16,
          attachMoons: config.attachMoonsAt === i,
          minOtherClearance: 365,
        });
        if (!placed) break;
        created.push(placed);
        cur = placed;
        dir += defaultCurve + (rng() - 0.5) * 0.1;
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
            cur.kind === 'bounce' || cur.kind === 'rotating' ? [186, 222] : [148, 184],
          minOtherClearance: 365,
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

    // Helper: pick a winding macro shape for the Main Route (Start -> Monster is NEVER a straight ruler line!)
    type MainRouteShape = 'elbow_turn' | 's_curve' | 'dogleg_zigzag' | 'crescent_arc';
    const routeShapes: MainRouteShape[] = ['elbow_turn', 's_curve', 'dogleg_zigzag', 'crescent_arc'];
    const mainRouteShape = routeShapes[Math.floor(rng() * routeShapes.length)];
    const routeTurnSign: 1 | -1 = rng() < 0.5 ? 1 : -1;

    // Angles & curvature per segment so Start -> Monster always bends dramatically (65°..140° total turn!)
    const introCurvePerStep =
      mainRouteShape === 'crescent_arc'
        ? routeTurnSign * 0.28
        : mainRouteShape === 's_curve'
          ? routeTurnSign * 0.26
          : mainRouteShape === 'dogleg_zigzag'
            ? routeTurnSign * 0.22
            : routeTurnSign * 0.14;

    const railEntryTurnOffset =
      mainRouteShape === 'elbow_turn'
        ? routeTurnSign * (1.12 + rng() * 0.34) // bold 64°..84° L-turn!
        : mainRouteShape === 's_curve'
          ? routeTurnSign * (0.72 + rng() * 0.26) // sweep 41°..56°
          : mainRouteShape === 'dogleg_zigzag'
            ? -routeTurnSign * (0.95 + rng() * 0.32) // sharp zig-zag -54°..-73°!
            : routeTurnSign * (0.58 + rng() * 0.24); // crescent sweep

    const tailTurnAfterRail =
      mainRouteShape === 'elbow_turn'
        ? (rng() < 0.5 ? 1 : -1) * (0.56 + rng() * 0.32) // second bend 32°..50°
        : mainRouteShape === 's_curve'
          ? -routeTurnSign * (1.15 + rng() * 0.32) // counter-sweep -66°..-84° for true S-curve!
          : mainRouteShape === 'dogleg_zigzag'
            ? routeTurnSign * (1.02 + rng() * 0.32) // zig back +58°..+77°!
            : routeTurnSign * (0.52 + rng() * 0.24); // continue crescent arc

    const tailCurvePerStep =
      mainRouteShape === 's_curve'
        ? -routeTurnSign * 0.22
        : mainRouteShape === 'crescent_arc'
          ? routeTurnSign * 0.24
          : mainRouteShape === 'dogleg_zigzag'
            ? routeTurnSign * 0.18
            : routeTurnSign * 0.16;

    // Helper: append main-path Rail-Track Zone + winding continuation steps ending in Monster Planet
    const appendMainRailAndTail = (
      entryAnchor: Planet,
      heading: number,
      tailStepsAfterExit: number,
      opts: { exitIsMacro?: boolean; lowGravTail?: boolean } = {}
    ): { exitAnchor: Planet; exitDir: number; railHeading: number } => {
      const railHeading = heading + railEntryTurnOffset;
      const requestedKind = pickNextRailKind(true);
      const railZone = buildRailTrackZone(entryAnchor, railHeading, requestedKind, {
        exitIsMacro: !!opts.exitIsMacro,
        isBranch: false,
      });

      let tailStart = entryAnchor;
      let baseExitDir = railHeading;
      if (railZone) {
        for (const tp of railZone.trackPlanets) mainRoute.push(tp);
        mainRoute.push(railZone.exitAnchor);
        tailStart = railZone.exitAnchor;
        baseExitDir = railZone.exitDir;
      }

      // Bend the tail decisively off the rail exit so the route to the Monster curves/zig-zags!
      const tailDir = baseExitDir + tailTurnAfterRail;

      if (opts.lowGravTail) {
        const tail = buildZeroGCorridor(tailStart, tailDir, tailStepsAfterExit, {
          endIsMonster: true,
          isBranch: false,
          curvePerStep: tailCurvePerStep,
        });
        for (const tp of tail) mainRoute.push(tp);
      } else {
        let cur = tailStart;
        let curDir = tailDir;
        const midBendIdx = tailStepsAfterExit >= 4 ? Math.floor(tailStepsAfterExit * 0.5) : -1;
        for (let s = 0; s < tailStepsAfterExit; s++) {
          const isLast = s === tailStepsAfterExit - 1;
          if (s === midBendIdx) {
            // Extra dramatic mid-tail dog-leg bend on longer routes!
            curDir += (mainRouteShape === 'dogleg_zigzag' ? -routeTurnSign : routeTurnSign) * (0.52 + rng() * 0.25);
          }
          const kind: PlanetKind = isLast
            ? 'monster'
            : pickBiomePlanetKind(false, s === 0 && rng() < 0.4, true);
          const nextP = placeLinkedPlanet(cur, curDir, {
            kind,
            sizeTier: s === midBendIdx && !isLast ? 'macro' : 'medium',
            forceCircle: isLast || s === midBendIdx,
            angleJitter: 0.22,
          });
          if (!nextP) break;
          mainRoute.push(nextP);
          cur = nextP;
          curDir += tailCurvePerStep + (rng() - 0.5) * 0.14;
        }
      }

      return { exitAnchor: tailStart, exitDir: tailDir, railHeading };
    };

    // ===== BUILD WINDING BOX-GARDEN TREE-BRANCHING MAP (箱庭蜿蜒树形分叉星图) =====
    // 1) Winding Main Route (Start -> Hub/Intro -> Turned Rail-Track Zone -> Bent Tail -> Monster)
    let mainRailExitAnchor: Planet | null = null;
    let mainRailExitDir = compassHeading;
    let mainRailEntryAnchor: Planet | null = null;
    let mainRailEntryOldHeading = compassHeading;
    let treeHub: Planet = startPlanet;
    const extraIntroSteps = isHugeMap ? 2 : isNormalMap ? 1 : 0;
    const tailStepsAfterRail = isHugeMap ? 6 : isNormalMap ? 4 : 3;

    const appendExtraSpineSteps = (startNode: Planet, heading: number, count: number): { end: Planet; dir: number } => {
      let cur = startNode;
      let dir = heading;
      for (let ex = 0; ex < count; ex++) {
        const p = placeLinkedPlanet(cur, dir, {
          kind: pickBiomePlanetKind(ex === count - 1 && isHugeMap, ex === 0 && rng() < 0.35, true),
          sizeTier: ex === count - 1 && isHugeMap && rng() < 0.45 ? 'macro' : 'medium',
          forceCircle: ex === count - 1 && isHugeMap,
          angleJitter: 0.18,
          minOtherClearance: 340,
        });
        if (!p) break;
        mainRoute.push(p);
        cur = p;
        dir += introCurvePerStep + (rng() - 0.5) * 0.12;
      }
      return { end: cur, dir };
    };

    if (layoutId === 'zero_g_corridor') {
      const intro = buildZeroGCorridor(startPlanet, compassHeading, 1 + extraIntroSteps, {
        isBranch: false,
        curvePerStep: introCurvePerStep,
      });
      for (const cp of intro) mainRoute.push(cp);
      const railEntry = mainRoute[mainRoute.length - 1];
      const entryDir = compassHeading + introCurvePerStep * Math.max(1, intro.length);
      mainRailEntryAnchor = railEntry;
      mainRailEntryOldHeading = entryDir;
      const railRes = appendMainRailAndTail(railEntry, entryDir, tailStepsAfterRail, {
        exitIsMacro: true,
        lowGravTail: true,
      });
      mainRailExitAnchor = railRes.exitAnchor;
      mainRailExitDir = railRes.exitDir;
    } else if (layoutId === 'cross_nebula') {
      const centralHub = placeLinkedPlanet(startPlanet, compassHeading, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        attachMoons: true,
        angleJitter: 0.14,
        minOtherClearance: 240,
      });
      if (centralHub) {
        mainRoute.push(centralHub);
        treeHub = centralHub;
      }
      const introRes = appendExtraSpineSteps(treeHub, compassHeading + introCurvePerStep * 0.8, 1 + extraIntroSteps);
      mainRailEntryAnchor = introRes.end;
      mainRailEntryOldHeading = introRes.dir;
      const railRes = appendMainRailAndTail(introRes.end, introRes.dir, tailStepsAfterRail, {
        exitIsMacro: true,
      });
      mainRailExitAnchor = railRes.exitAnchor;
      mainRailExitDir = railRes.exitDir;
    } else if (layoutId === 'slingshot_corridor') {
      const intro = buildZeroGCorridor(startPlanet, compassHeading, 1 + extraIntroSteps, {
        isBranch: false,
        curvePerStep: introCurvePerStep,
      });
      for (const ap of intro) mainRoute.push(ap);
      const railEntry = mainRoute[mainRoute.length - 1];
      const entryDir = compassHeading + introCurvePerStep * Math.max(1, intro.length);
      mainRailEntryAnchor = railEntry;
      mainRailEntryOldHeading = entryDir;
      const railRes = appendMainRailAndTail(railEntry, entryDir, tailStepsAfterRail, {
        exitIsMacro: true,
        lowGravTail: true,
      });
      mainRailExitAnchor = railRes.exitAnchor;
      mainRailExitDir = railRes.exitDir;
    } else if (layoutId === 'orbital_hub_ring') {
      const hub1 = placeLinkedPlanet(startPlanet, compassHeading, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        attachMoons: true,
        angleJitter: 0.14,
        minOtherClearance: 240,
      });
      if (hub1) {
        mainRoute.push(hub1);
        treeHub = hub1;
      }
      const introRes = appendExtraSpineSteps(treeHub, compassHeading + introCurvePerStep * 0.8, 1 + extraIntroSteps);
      mainRailEntryAnchor = introRes.end;
      mainRailEntryOldHeading = introRes.dir;
      const railRes = appendMainRailAndTail(introRes.end, introRes.dir, tailStepsAfterRail, {
        exitIsMacro: true,
      });
      mainRailExitAnchor = railRes.exitAnchor;
      mainRailExitDir = railRes.exitDir;
    } else {
      // vertical_star_well
      const vertDir = compassHeading;
      const step1 = placeLinkedPlanet(startPlanet, vertDir, {
        kind: pickBiomePlanetKind(true, false, false),
        sizeTier: 'macro',
        forceCircle: true,
        attachMoons: rng() < 0.65,
        angleJitter: 0.14,
        minOtherClearance: 240,
      });
      if (step1) {
        mainRoute.push(step1);
        treeHub = step1;
      }
      const introRes = appendExtraSpineSteps(treeHub, vertDir + introCurvePerStep * 0.8, 1 + extraIntroSteps);
      mainRailEntryAnchor = introRes.end;
      mainRailEntryOldHeading = introRes.dir;
      const railRes = appendMainRailAndTail(introRes.end, introRes.dir, tailStepsAfterRail, {
        exitIsMacro: true,
      });
      mainRailExitAnchor = railRes.exitAnchor;
      mainRailExitDir = railRes.exitDir;
    }

    // Ensure mainRoute ends with a dedicated 'monster' planet (following the curved final heading!)
    if (mainRoute.length < 2 || mainRoute[mainRoute.length - 1].kind !== 'monster') {
      const last = mainRoute[mainRoute.length - 1];
      const prev = mainRoute.length >= 2 ? mainRoute[mainRoute.length - 2] : startPlanet;
      const finalDir =
        Math.hypot(last.baseX - prev.baseX, last.baseY - prev.baseY) > 1
          ? Math.atan2(last.baseY - prev.baseY, last.baseX - prev.baseX) + tailCurvePerStep
          : mainRailExitDir;
      const appended = placeLinkedPlanet(last, finalDir, {
        kind: 'monster',
        sizeTier: 'medium',
        forceCircle: true,
        angleJitter: 0.45,
        maxSweepSteps: 18,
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

    // 2) Distinct Radial Primary Tree Arms radiating in widely separated compass sectors (箱庭多向树枝!)
    //    - simple: 2 major side arms (+118°, -118° -> crisp 3-way Y-tree with Main Trunk!)
    //    - normal: 3 major side arms (+90°, -90°, +180° -> classic 4-way 东南西北 tree rotated freely in 360°!)
    //              + 1 far perpendicular side arm off mainRailExitAnchor
    //    - huge:   4 major side arms (±72°, ±144° -> grand 5-way star-tree!)
    //              + 2 far perpendicular side arms off mainRailExitAnchor
    const baseSideOffsetsDeg = isHugeMap
      ? [72, -72, 144, -144]
      : isNormalMap
        ? [92, -92, 180]
        : [118, -118];

    const hubOrigin = treeHub;
    const armAngles = baseSideOffsetsDeg.map(
      (deg) => compassHeading + (deg * Math.PI) / 180 + (rng() - 0.5) * 0.24
    );

    // If treeHub !== startPlanet, back-pointing arms (~180° from compassHeading) sprout cleanly from startPlanet
    // so they never have to cross back over startPlanet!
    const primaryArmLenBase = isHugeMap ? 5 : isNormalMap ? 4 : 3;
    for (let i = 0; i < armAngles.length; i++) {
      const armDir = armAngles[i];
      const angleFromMain = Math.abs(angleDiff(compassHeading, armDir));
      const anchor =
        hubOrigin.id !== startPlanet.id && angleFromMain > Math.PI * 0.72
          ? startPlanet
          : hubOrigin;
      const armLen =
        primaryArmLenBase + (isHugeMap ? (i % 2 === 0 ? 2 : 1) : isNormalMap && i < 2 ? 1 : 0);

      if (i === 0 && (layoutId === 'zero_g_corridor' || layoutId === 'slingshot_corridor' || layoutId === 'cross_nebula')) {
        buildZeroGCorridor(anchor, armDir, armLen, {
          endMacro: true,
          isBranch: true,
          curvePerStep: (i % 2 === 0 ? 1 : -1) * 0.11,
        });
      } else {
        buildWing(anchor, armDir, armLen, {
          endMacro: i % 2 === 0,
          preferCalmEnd: true,
          preferSlingshot: i % 2 === 1 && rng() < 0.45,
          attachMoonsAt: i === 1 && !isHugeMap ? armLen - 1 : undefined,
          curvePerStep: (i % 2 === 0 ? 1 : -1) * (0.1 + rng() * 0.05),
          tier: 'primary',
        });
      }
    }

    // Decoy straight-ahead branch at the first major bend (main route turns while a tempting branch continues straight!)
    if (
      mainRailEntryAnchor &&
      mainRailEntryAnchor.id !== startPlanet.id &&
      mainRailEntryAnchor.id !== endPlanet.id &&
      !isTrackPlanet(mainRailEntryAnchor)
    ) {
      buildWing(mainRailEntryAnchor, mainRailEntryOldHeading, isHugeMap ? 4 : 3, {
        endMacro: true,
        preferCalmEnd: true,
        curvePerStep: -routeTurnSign * 0.08,
        tier: 'primary',
      });
    }

    // Far-trunk lateral arms off mainRailExitAnchor (oriented relative to local exit heading!)
    if (
      mapComplexity !== 'simple' &&
      mainRailExitAnchor &&
      mainRailExitAnchor.id !== startPlanet.id &&
      mainRailExitAnchor.id !== treeHub.id &&
      mainRailExitAnchor.id !== endPlanet.id
    ) {
      const exitSide: 1 | -1 = rng() < 0.5 ? 1 : -1;
      const farArmSides: Array<1 | -1> = isHugeMap ? [exitSide, (exitSide * -1) as 1 | -1] : [exitSide];
      for (const s of farArmSides) {
        const farDir = mainRailExitDir + s * (Math.PI * 0.52 + (rng() - 0.5) * 0.16);
        buildWing(mainRailExitAnchor, farDir, isHugeMap ? 5 : 4, {
          endMacro: true,
          preferCalmEnd: true,
          curvePerStep: s * 0.06,
          tier: 'primary',
        });
      }
    }

    // Extra mid-trunk lateral arm on 'huge' maps oriented off local trunk tangent
    if (isHugeMap && mainRoute.length >= 6) {
      const midIdx = mainRoute.findIndex(
        (p, idx) =>
          idx >= 2 &&
          idx <= mainRoute.length - 3 &&
          p.orbitParentId === null &&
          !isTrackPlanet(p) &&
          !railAnchorIds.has(p.id) &&
          p.id !== startPlanet.id &&
          p.id !== treeHub.id &&
          p.id !== mainRailExitAnchor?.id &&
          p.id !== endPlanet.id
      );
      if (midIdx >= 0) {
        const midTrunkCand = mainRoute[midIdx];
        const nextNode = mainRoute[Math.min(mainRoute.length - 1, midIdx + 1)];
        const localTangent = Math.atan2(
          nextNode.baseY - midTrunkCand.baseY,
          nextNode.baseX - midTrunkCand.baseX
        );
        const midSide: 1 | -1 = rng() < 0.5 ? 1 : -1;
        buildWing(midTrunkCand, localTangent + midSide * (Math.PI * 0.52), 4, {
          endMacro: true,
          preferCalmEnd: true,
          curvePerStep: midSide * 0.06,
          tier: 'primary',
        });
      }
    }

    // 3) Helper: extend an outer primary arm tip with a Mario Rail-Track Zone strictly outward into open space
    const tryPlaceBranchRailZone = (extendAfterExit: number): boolean => {
      // Strictly prefer isolated outer wing tips so rail zones extend a tree branch outward instead of crossing interior space
      const tipCandidates: Array<{ anchor: Planet; dir: number }> = [];
      for (const w of wings) {
        if (w.planets.length < 2) continue;
        const tip = w.planets[w.planets.length - 1];
        if (
          tip.orbitParentId !== null ||
          isTrackPlanet(tip) ||
          tip.id === endPlanet.id ||
          railAnchorIds.has(tip.id) ||
          orbitingMoons.some((m) => m.orbitParentId === tip.id)
        ) {
          continue;
        }
        const prev = w.planets[w.planets.length - 2];
        const outDir = Math.atan2(tip.baseY - prev.baseY, tip.baseX - prev.baseX);
        tipCandidates.push({ anchor: tip, dir: outDir });
      }
      shuffleInPlace(tipCandidates);
      tipCandidates.sort(
        (a, b) =>
          Math.hypot(b.anchor.baseX - startPlanet.baseX, b.anchor.baseY - startPlanet.baseY) -
          Math.hypot(a.anchor.baseX - startPlanet.baseX, a.anchor.baseY - startPlanet.baseY)
      );

      const nextKind = pickNextRailKind(false);
      for (const strictPass of [true, false]) {
        for (const cand of tipCandidates) {
          const railBranch = buildRailTrackZone(cand.anchor, cand.dir, nextKind, {
            exitIsMacro: rng() < 0.6,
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
                  sizeTier: isTip && rng() < 0.4 ? 'macro' : 'medium',
                  forceCircle: isTip,
                  isBranch: true,
                  angleJitter: 0.2,
                  minOtherClearance: 365,
                });
                if (!nextP) break;
                wingPlanets.push(nextP);
                cur = nextP;
                curDir += (rng() - 0.5) * 0.16;
              }
            }
            wings.push({
              direction: cand.dir,
              anchor: cand.anchor,
              planets: wingPlanets,
              tier: 'secondary',
            });
            return true;
          }
        }
      }
      return false;
    };

    // Place outward branch rail zones (simple: 0-1 optional; normal: 1-2; huge: 2-3)
    const targetTotalRailZones = isHugeMap
      ? 4 + (rng() < 0.5 ? 1 : 0)
      : isNormalMap
        ? 2 + (rng() < 0.6 ? 1 : 0)
        : usedRailKinds.length === 0
          ? 1
          : clampedSector === 0 && clampedStage === 0
            ? 1
            : rng() < 0.55
              ? 2
              : 1;
    let railAttempts = 0;
    while (usedRailKinds.length < targetTotalRailZones && railAttempts < 7) {
      railAttempts++;
      if (!tryPlaceBranchRailZone(isHugeMap ? 2 : 1)) break;
    }

    // Helper: bloom a cohesive Star Cluster (星系团: core + 2..4 closely interconnected companion planets)
    // Intra-cluster jump gaps are cozy (124..158px) so players fight & leap in 360° inside the constellation,
    // while strictly keeping >=355px wide open cosmic void against all OTHER tree branches & clusters!
    const buildStarClusterPocket = (
      core: Planet,
      outwardDir: number,
      companionCount: number,
      opts: {
        isBranchCluster?: boolean;
        markOuterTip?: boolean;
        attachWing?: WingRecord | null;
        parentNeighborIds?: number[];
      } = {}
    ): Planet[] => {
      if (
        core.orbitParentId !== null ||
        isTrackPlanet(core) ||
        isStandaloneOrbiting(core) ||
        orbitalHubIds.has(core.id) ||
        railAnchorIds.has(core.id) ||
        core.id === startPlanet.id ||
        core.id === endPlanet.id
      ) {
        return [];
      }

      const peerIds = new Set<number>([core.id, ...(opts.parentNeighborIds ?? [])]);
      const added: Planet[] = [];
      const coreOuter = sweptRadiusForPlanet(core);

      // Arrange companions in an inviting constellation arc (fan / diamond / triad) facing outward + flanks
      const baseAngleOffsets: number[] =
        companionCount >= 4
          ? [-1.22, -0.42, 0.42, 1.22]
          : companionCount === 3
            ? [-1.06, 0.0, 1.06]
            : [-0.88, 0.88];

      for (let ci = 0; ci < baseAngleOffsets.length; ci++) {
        if (countStaticPlanets() >= wingStaticCap + 12) break;
        const baseAng = outwardDir + baseAngleOffsets[ci];
        let placedCompanion: Planet | null = null;

        for (let attempt = 0; attempt < 24; attempt++) {
          const jitter = attempt < 10 ? 0.24 : 0.48;
          const ang = baseAng + (rng() - 0.5) * 2 * jitter;
          const gap = 122 + rng() * 34; // cozy 122..156px intra-cluster jump gap
          const kind = pickBiomePlanetKind(
            ci === 1 && rng() < 0.4,
            ci === 0 && rng() < 0.4,
            true
          );
          const cand = makePlanet(0, 0, kind, false, 'medium');
          const candOuter = planetOuterRadius(cand);
          const dist = coreOuter + candOuter + gap;
          const cx = core.baseX + Math.cos(ang) * dist;
          const cy = core.baseY + Math.sin(ang) * dist;

          // Cozy >=116px clearance from sibling planets in THIS star cluster,
          // wide void from ALL other branches (adaptive 320 -> 240px on retries so trunk clusters always bloom!)
          const otherClear = attempt < 12 ? 320 : 240;
          if (!overlapsExisting(cx, cy, candOuter, otherClear, core.id, peerIds, 116)) {
            cand.x = cx;
            cand.y = cy;
            cand.baseX = cx;
            cand.baseY = cy;
            cand.prevX = cx;
            cand.prevY = cy;
            cand.isBranch = opts.isBranchCluster ?? core.isBranch;
            planets.push(cand);
            peerIds.add(cand.id);
            added.push(cand);
            starClusterPlanetIds.add(cand.id);

            const dirToChild = Math.atan2(cand.baseY - core.baseY, cand.baseX - core.baseX);
            markSafe(core.id, dirToChild - core.rotation);
            markSafe(cand.id, dirToChild + Math.PI - cand.rotation);
            placedCompanion = cand;
            break;
          }
        }
        void placedCompanion;
      }

      if (added.length >= 2) {
        starClusterPlanetIds.add(core.id);
        // Optional 4th/5th outer bridge planet linking 2 companions into a true constellation diamond!
        if (companionCount >= 3 && added.length >= 2 && countStaticPlanets() < wingStaticCap && rng() < 0.65) {
          const anchor = added[Math.floor(added.length / 2)];
          const extAng = outwardDir + (rng() - 0.5) * 0.45;
          const extGap = 128 + rng() * 30;
          const extCand = makePlanet(0, 0, pickBiomePlanetKind(true, false, true), true, 'medium');
          const extOuter = planetOuterRadius(extCand);
          const extDist = sweptRadiusForPlanet(anchor) + extOuter + extGap;
          const ex = anchor.baseX + Math.cos(extAng) * extDist;
          const ey = anchor.baseY + Math.sin(extAng) * extDist;
          if (!overlapsExisting(ex, ey, extOuter, 355, anchor.id, peerIds, 120)) {
            extCand.x = ex;
            extCand.y = ey;
            extCand.baseX = ex;
            extCand.baseY = ey;
            extCand.prevX = ex;
            extCand.prevY = ey;
            extCand.isBranch = opts.isBranchCluster ?? core.isBranch;
            planets.push(extCand);
            peerIds.add(extCand.id);
            added.push(extCand);
            starClusterPlanetIds.add(extCand.id);
            const dirToExt = Math.atan2(extCand.baseY - anchor.baseY, extCand.baseX - anchor.baseX);
            markSafe(anchor.id, dirToExt - anchor.rotation);
            markSafe(extCand.id, dirToExt + Math.PI - extCand.rotation);
          }
        }

        // Register cluster planets cleanly into wing topology so hop-depth, POIs & springs know about them!
        if (opts.attachWing) {
          // Put the farthest planet last so wing tip = outermost star of the cluster
          added.sort(
            (a, b) =>
              Math.hypot(a.baseX - startPlanet.baseX, a.baseY - startPlanet.baseY) -
              Math.hypot(b.baseX - startPlanet.baseX, b.baseY - startPlanet.baseY)
          );
          for (const cp of added) {
            opts.attachWing.planets.push(cp);
          }
        } else {
          wings.push({
            direction: outwardDir,
            anchor: core,
            planets: [...added],
            tier: mainRouteStaticIds.has(core.id) ? 'primary' : 'secondary',
          });
        }

        if (opts.markOuterTip && added.length > 0) {
          const farthest = added.reduce((best, p) =>
            Math.hypot(p.baseX - startPlanet.baseX, p.baseY - startPlanet.baseY) >
            Math.hypot(best.baseX - startPlanet.baseX, best.baseY - startPlanet.baseY)
              ? p
              : best
          );
          clusterOuterTipIds.add(farthest.id);
        }
      }

      return added;
    };

    // 4) Clean Outward Secondary Y-Forks (树形二级分叉: split cleanly at ±52°..64° outward from mid/outer primary arms!)
    const primaryWingSnapshot = wings.filter(
      (w) => (w.tier ?? 'primary') === 'primary' && w.planets.length >= 2
    );
    shuffleInPlace(primaryWingSnapshot);
    const targetSecondaryForks = isHugeMap ? 6 : isNormalMap ? 4 : 2;
    const secondaryWings: WingRecord[] = [];
    let secSide: 1 | -1 = rng() < 0.5 ? 1 : -1;

    for (const pw of primaryWingSnapshot) {
      if (secondaryWings.length >= targetSecondaryForks) break;
      if (countStaticPlanets() >= wingStaticCap - 8) break;
      const staticWingNodes = pw.planets.filter(
        (p) => p.orbitParentId === null && !isTrackPlanet(p) && !railAnchorIds.has(p.id)
      );
      if (staticWingNodes.length < 2) continue;
      // Fork from the mid/outer node (index 1 or 2) so the Y-split is clearly visible in open space!
      const forkIdx = Math.min(staticWingNodes.length - 1, staticWingNodes.length >= 4 ? 2 : 1);
      const forkAnchor = staticWingNodes[forkIdx];
      const subLen = isHugeMap ? (rng() < 0.6 ? 4 : 3) : isNormalMap ? (rng() < 0.55 ? 3 : 2) : 2;

      const sideOrder: Array<1 | -1> = [secSide, (secSide * -1) as 1 | -1];
      for (const side of sideOrder) {
        // Outward Y-fork angle: 50°..64° off the parent arm direction (never bends back inward!)
        const forkDir = pw.direction + side * (0.88 + rng() * 0.24);
        const subWing = buildWing(forkAnchor, forkDir, subLen, {
          endMacro: secondaryWings.length === 0 && rng() < 0.5,
          preferCalmEnd: true,
          curvePerStep: side * 0.03,
          tier: 'secondary',
        });
        if (subWing.planets.length >= 2) {
          secondaryWings.push(subWing);
          secSide = (side * -1) as 1 | -1;
          break;
        }
      }
    }

    // 5) Crisp outward tertiary Y-forks on 'huge' maps (sprawling multi-tier galaxy canopy!)
    if (isHugeMap && secondaryWings.length > 0 && countStaticPlanets() < wingStaticCap - 12) {
      let tertBuilt = 0;
      let tertSide: 1 | -1 = rng() < 0.5 ? 1 : -1;
      for (const sw of secondaryWings) {
        if (tertBuilt >= 4 || countStaticPlanets() >= wingStaticCap - 12) break;
        const staticNodes = sw.planets.filter(
          (p) => p.orbitParentId === null && !isTrackPlanet(p) && !railAnchorIds.has(p.id)
        );
        if (staticNodes.length < 2) continue;
        const anchor = staticNodes[staticNodes.length - 1];
        const sideOrder: Array<1 | -1> = [tertSide, (tertSide * -1) as 1 | -1];
        for (const side of sideOrder) {
          const forkDir = sw.direction + side * (0.86 + rng() * 0.22);
          const tw = buildWing(anchor, forkDir, rng() < 0.55 ? 3 : 2, {
            preferCalmEnd: true,
            curvePerStep: side * 0.03,
            tier: 'tertiary',
          });
          if (tw.planets.length >= 2) {
            tertBuilt++;
            tertSide = (side * -1) as 1 | -1;
            break;
          }
        }
      }
    }

    // 6) Bloom Lush Star Clusters (星系团) at BOTH Branch Tips AND Along the Main Trunk!
    //    - simple: 2 branch-end clusters + 1 main-trunk cluster (3 clusters total)
    //    - normal: 3 branch-end clusters + 1-2 main-trunk clusters (4-5 clusters total)
    //    - huge:   5 branch-end clusters + 2 main-trunk constellations (6-7 clusters total!)
    //    - all_clusters mutator: up to 7 branch-end + 2 main-trunk clusters!
    const generatedClusters: Array<{ core: Planet; companions: Planet[]; isBranch: boolean }> = [];
    const targetBranchClusters = hasAllClustersMutator
      ? 7
      : isHugeMap
        ? 5
        : isNormalMap
          ? 3
          : 2;
    let clustersBuilt = 0;

    // 6A) Branch-End Star Clusters on distinct primary / outer dead-end tree arms
    const clusterWingPool = wings
      .filter((w) => {
        if (w.planets.length < 2) return false;
        const tip = w.planets[w.planets.length - 1];
        if (
          tip.orbitParentId !== null ||
          isTrackPlanet(tip) ||
          isStandaloneOrbiting(tip) ||
          orbitalHubIds.has(tip.id) ||
          railAnchorIds.has(tip.id)
        ) {
          return false;
        }
        const hasChildWing = wings.some((o) => o !== w && o.planets.length > 0 && o.anchor.id === tip.id);
        return !hasChildWing;
      })
      .sort((a, b) => {
        const ta = a.planets[a.planets.length - 1];
        const tb = b.planets[b.planets.length - 1];
        return (
          Math.hypot(tb.baseX - startPlanet.baseX, tb.baseY - startPlanet.baseY) -
          Math.hypot(ta.baseX - startPlanet.baseX, ta.baseY - startPlanet.baseY)
        );
      });

    for (const cw of clusterWingPool) {
      if (clustersBuilt >= targetBranchClusters) break;
      if (countStaticPlanets() >= wingStaticCap + 8) break;
      const tip = cw.planets[cw.planets.length - 1];
      const prev = cw.planets[cw.planets.length - 2];
      const outDir = Math.atan2(tip.baseY - prev.baseY, tip.baseX - prev.baseX);
      const compCount = isHugeMap
        ? clustersBuilt < 2
          ? 4
          : 3
        : isNormalMap
          ? clustersBuilt === 0
            ? 4
            : 3
          : clustersBuilt === 0
            ? 3
            : 2;
      const added = buildStarClusterPocket(tip, outDir, compCount, {
        isBranchCluster: true,
        markOuterTip: true,
        attachWing: cw,
        parentNeighborIds: [prev.id],
      });
      if (added.length >= 2) {
        clustersBuilt++;
        generatedClusters.push({
          core: tip,
          companions: [...added],
          isBranch: true,
        });
      }
    }

    // 6B) Main-Trunk Star Clusters (guaranteed constellations directly along the main journey!)
    const targetMainClusters = isHugeMap ? 2 : isNormalMap ? (rng() < 0.6 ? 2 : 1) : 1;
    const mainClusterCandidates = mainRoute.filter(
      (p) =>
        p.orbitParentId === null &&
        !isTrackPlanet(p) &&
        !isStandaloneOrbiting(p) &&
        !orbitalHubIds.has(p.id) &&
        !railAnchorIds.has(p.id) &&
        p.id !== startPlanet.id &&
        p.id !== endPlanet.id &&
        !starClusterPlanetIds.has(p.id)
    );
    let mainClustersBuilt = 0;
    const pickedMainClusterCores: Planet[] = [];
    // Sample well-spaced spots along the trunk (e.g. ~38% and ~74% along mainRoute)
    const orderedTrunkCands = [...mainClusterCandidates].sort((a, b) => {
      const ia = mainRoute.findIndex((p) => p.id === a.id);
      const ib = mainRoute.findIndex((p) => p.id === b.id);
      const midA = Math.abs(ia / Math.max(1, mainRoute.length - 1) - 0.58);
      const midB = Math.abs(ib / Math.max(1, mainRoute.length - 1) - 0.58);
      return midA - midB;
    });
    for (const core of orderedTrunkCands) {
      if (mainClustersBuilt >= targetMainClusters) break;
      if (countStaticPlanets() >= wingStaticCap + 10) break;
      if (
        pickedMainClusterCores.some(
          (prev) => Math.hypot(prev.baseX - core.baseX, prev.baseY - core.baseY) < 760
        )
      ) {
        continue;
      }
      const coreMainIdx = mainRoute.findIndex((p) => p.id === core.id);
      const adjIds: number[] = [];
      if (coreMainIdx > 0) adjIds.push(mainRoute[coreMainIdx - 1].id);
      if (coreMainIdx >= 0 && coreMainIdx + 1 < mainRoute.length) {
        adjIds.push(mainRoute[coreMainIdx + 1].id);
      }
      const sideSign = (mainClustersBuilt % 2 === 0 ? 1 : -1) * (rng() < 0.5 ? 1 : -1);
      const localTrunkHeading =
        coreMainIdx >= 0 && coreMainIdx + 1 < mainRoute.length
          ? Math.atan2(
              mainRoute[coreMainIdx + 1].baseY - core.baseY,
              mainRoute[coreMainIdx + 1].baseX - core.baseX
            )
          : compassHeading;
      for (const sSign of [sideSign, -sideSign]) {
        const mainClusterDir = localTrunkHeading + sSign * (Math.PI * 0.5);
        const mainCompCount = isHugeMap ? 4 : isNormalMap ? 3 : 2;
        const added = buildStarClusterPocket(core, mainClusterDir, mainCompCount, {
          isBranchCluster: false,
          markOuterTip: false,
          attachWing: null,
          parentNeighborIds: adjIds,
        });
        if (added.length >= 2) {
          clustersBuilt++;
          mainClustersBuilt++;
          pickedMainClusterCores.push(core);
          generatedClusters.push({
            core,
            companions: [...added],
            isBranch: false,
          });
          break;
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
      ? 5 + Math.floor(rng() * 3) // 5..7 systems
      : isNormalMap
        ? rng() < 0.6
          ? 4
          : 3
        : 2;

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
          angleJitter: 0.45,
          minOtherClearance: 240,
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

    // Guarantee enough Macro Planets (radius >= 95px): 4 on simple, 6 on normal, 10 on huge
    const minMacroPlanets = isHugeMap ? 10 : isNormalMap ? 6 : 4;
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

    // Shared special-event scaling factors across Map Size × Difficulty × Exploration Depth
    const depthIdx = clampedSector * 4 + clampedStage;
    const depthT = clamp(depthIdx / 12, 0, 1);
    const mapEventBonus = isHugeMap ? 0.16 : isNormalMap ? 0.07 : 0;
    const diffEventBonus =
      difficulty === 'hell'
        ? 0.12
        : difficulty === 'hard'
          ? 0.08
          : difficulty === 'normal'
            ? 0.04
            : 0;
    const mutRareBonus = hasAllClustersMutator ? 0.08 : 0;

    // 2) Shop POI (scales with map size, difficulty & depth; huge maps can spawn a 2nd distant shop!)
    const shopSpawnChance = clamp(
      0.28 + mapEventBonus * 1.15 + diffEventBonus * 0.75 + depthT * 0.22,
      0.26,
      0.86
    );
    if (rng() < shopSpawnChance) {
      const shopHost = pickPoiHost(false);
      if (shopHost) {
        makePlanetCalmStationary(shopHost);
        attachPoiToPlanet(shopHost, 'shop', '星际商店');
        shopPlanetIds.add(shopHost.id);

        if (isHugeMap) {
          const secondShopChance = clamp(0.14 + diffEventBonus * 0.65 + depthT * 0.22, 0, 0.45);
          if (rng() < secondShopChance) {
            const secondShopHost = pickPoiHost(false);
            if (
              secondShopHost &&
              Math.hypot(secondShopHost.baseX - shopHost.baseX, secondShopHost.baseY - shopHost.baseY) >= 1400
            ) {
              makePlanetCalmStationary(secondShopHost);
              attachPoiToPlanet(secondShopHost, 'shop', '星际商店');
              shopPlanetIds.add(secondShopHost.id);
            }
          }
        }
      }
    }

    // 3) Sacrifice Altar POI (scales with map size, difficulty & depth; huge Sector 2+ may spawn a 2nd altar)
    const sacrificeChance = clamp(
      0.26 + mapEventBonus * 1.1 + diffEventBonus * 0.8 + depthT * 0.2,
      0.25,
      0.84
    );
    if (rng() < sacrificeChance) {
      const sacHost = pickPoiHost(false);
      if (sacHost) {
        makePlanetCalmStationary(sacHost);
        attachPoiToPlanet(sacHost, 'sacrifice', '星穹献祭坛');
        sacrificePlanetIds.add(sacHost.id);

        if (isHugeMap && clampedSector >= 1) {
          const secondSacChance = clamp(0.1 + diffEventBonus * 0.55 + depthT * 0.18, 0, 0.36);
          if (rng() < secondSacChance) {
            const secondSacHost = pickPoiHost(false);
            if (
              secondSacHost &&
              Math.hypot(secondSacHost.baseX - sacHost.baseX, secondSacHost.baseY - sacHost.baseY) >= 1400
            ) {
              makePlanetCalmStationary(secondSacHost);
              attachPoiToPlanet(secondSacHost, 'sacrifice', '星穹献祭坛');
              sacrificePlanetIds.add(secondSacHost.id);
            }
          }
        }
      }
    }

    // ===== STAR CLUSTER THEME EVENTS (STAGE 1: POI ATTACHMENT & CLUSTER ASSIGNMENT) =====
    const forgePlanetIds = new Set<number>();
    const vaultCorePlanetIds = new Set<number>();
    const anomalyCorePlanetIds = new Set<number>();
    const bountyHandledPlanetIds = new Set<number>();
    const anomalyElitePlanetIds = new Set<number>();
    const usedClusterIndices = new Set<number>();

    let pendingVaultCluster: { core: Planet; companions: Planet[] } | null = null;
    let pendingBountyCluster: { core: Planet; companions: Planet[]; poiAngle: number } | null = null;
    let pendingAnomalyCluster: {
      core: Planet;
      companions: Planet[];
      kind: 'anomaly_pulse' | 'anomaly_double_elite';
    } | null = null;

    const getCleanCompanions = (companions: Planet[]): Planet[] =>
      companions.filter(
        (p) =>
          p.id !== startPlanet.id &&
          p.id !== endPlanet.id &&
          !poiReservedPlanetIds.has(p.id) &&
          !shopPlanetIds.has(p.id) &&
          !sacrificePlanetIds.has(p.id) &&
          !forgePlanetIds.has(p.id) &&
          !vaultCorePlanetIds.has(p.id)
      );

    // Rare event spawn probabilities & caps scale smoothly with Map Size × Difficulty × Exploration Depth
    const baseRareCap = clampedSector === 0 ? 1 : clampedSector === 1 ? 2 : 3;
    const mapCapBonus = isHugeMap ? 2 : isNormalMap ? 1 : 0;
    const diffCapBonus = difficulty === 'hell' || difficulty === 'hard' ? 1 : 0;
    const maxRareEvents = Math.min(
      4,
      baseRareCap + mapCapBonus + (clampedSector >= 1 ? diffCapBonus : 0)
    );
    let rareEventsSpawned = 0;

    const vaultChance = clamp(
      0.1 + mapEventBonus * 0.95 + diffEventBonus * 0.7 + depthT * 0.24 + mutRareBonus,
      0.1,
      0.78
    );
    const anomalyChance =
      clampedSector === 0 && clampedStage === 0 && !isHugeMap
        ? 0
        : clamp(
            0.08 + mapEventBonus * 0.85 + diffEventBonus * 0.75 + depthT * 0.22 + mutRareBonus,
            0.08,
            0.75
          );
    const bountyChance = clamp(
      0.08 + mapEventBonus * 1.05 + diffEventBonus * 0.85 + depthT * 0.26 + mutRareBonus,
      0.08,
      0.82
    );
    const forgeChance = clamp(
      0.12 + mapEventBonus * 1.15 + diffEventBonus * 0.8 + depthT * 0.28 + mutRareBonus,
      0.12,
      0.86
    );
    let firstForgeMode: ForgeMode | null = null;

    // Shuffle candidate order so Sector 1's single rare slot distributes fairly across all event types
    const rareOrder: Array<'vault' | 'anomaly' | 'bounty' | 'forge'> = [
      'vault',
      'anomaly',
      'bounty',
      'forge',
    ];
    for (let i = rareOrder.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = rareOrder[i];
      rareOrder[i] = rareOrder[j];
      rareOrder[j] = tmp;
    }

    for (const evType of rareOrder) {
      if (rareEventsSpawned >= maxRareEvents) break;

      if (evType === 'vault') {
        if (rng() >= vaultChance) continue;
        let vaultIdx = -1;
        for (let ci = 0; ci < generatedClusters.length; ci++) {
          if (usedClusterIndices.has(ci)) continue;
          const c = generatedClusters[ci];
          if (!c.isBranch || poiReservedPlanetIds.has(c.core.id)) continue;
          if (getCleanCompanions(c.companions).length >= 2) {
            vaultIdx = ci;
            break;
          }
        }
        if (vaultIdx >= 0) {
          const vc = generatedClusters[vaultIdx];
          const validComps = getCleanCompanions(vc.companions);
          usedClusterIndices.add(vaultIdx);
          makePlanetCalmStationary(vc.core);
          attachPoiToPlanet(vc.core, 'vault', '供能宝库');
          vaultCorePlanetIds.add(vc.core.id);
          const pylonHosts = validComps.slice(0, Math.min(3, validComps.length));
          for (const ph of pylonHosts) {
            poiReservedPlanetIds.add(ph.id);
          }
          pendingVaultCluster = { core: vc.core, companions: pylonHosts };
          rareEventsSpawned++;
        }
      } else if (evType === 'anomaly') {
        if (anomalyChance <= 0 || rng() >= anomalyChance) continue;
        let anomIdx = -1;
        for (let ci = 0; ci < generatedClusters.length; ci++) {
          if (usedClusterIndices.has(ci)) continue;
          const c = generatedClusters[ci];
          if (poiReservedPlanetIds.has(c.core.id)) continue;
          anomIdx = ci;
          break;
        }
        if (anomIdx >= 0) {
          const ac = generatedClusters[anomIdx];
          usedClusterIndices.add(anomIdx);
          poiReservedPlanetIds.add(ac.core.id);
          anomalyCorePlanetIds.add(ac.core.id);
          const isDoubleElite = stageDiff.allowElites && rng() < 0.5;
          if (isDoubleElite) {
            if (
              ac.core.kind === 'crumble' ||
              ac.core.kind === 'molten' ||
              ac.core.kind === 'phase'
            ) {
              makePlanetCalmStationary(ac.core);
            }
            promoteToMacro(ac.core);
          }
          pendingAnomalyCluster = {
            core: ac.core,
            companions: getCleanCompanions(ac.companions),
            kind: isDoubleElite ? 'anomaly_double_elite' : 'anomaly_pulse',
          };
          rareEventsSpawned++;
        }
      } else if (evType === 'bounty') {
        if (rng() >= bountyChance) continue;
        let bountyCore: Planet | null = null;
        let bountyComps: Planet[] = [];
        let bountyClusterIdx = -1;
        for (let ci = 0; ci < generatedClusters.length; ci++) {
          if (usedClusterIndices.has(ci)) continue;
          const c = generatedClusters[ci];
          if (poiReservedPlanetIds.has(c.core.id)) continue;
          bountyClusterIdx = ci;
          bountyCore = c.core;
          bountyComps = getCleanCompanions(c.companions);
          break;
        }
        if (!bountyCore) {
          const branchMacro = pickPoiHost(true);
          if (branchMacro) {
            bountyCore = branchMacro;
          } else {
            const branchCand = staticNonStartEnd().find(
              (p) => p.isBranch && !poiReservedPlanetIds.has(p.id)
            );
            if (branchCand) {
              promoteToMacro(branchCand);
              bountyCore = branchCand;
            }
          }
        }
        if (bountyCore) {
          if (bountyClusterIdx >= 0) usedClusterIndices.add(bountyClusterIdx);
          if (
            bountyCore.kind === 'crumble' ||
            bountyCore.kind === 'molten' ||
            bountyCore.kind === 'phase'
          ) {
            makePlanetCalmStationary(bountyCore);
          }
          bountyCore.spinSpeed = 0;
          const bountyPoi = attachPoiToPlanet(bountyCore, 'bounty', '悬赏试炼');
          pendingBountyCluster = {
            core: bountyCore,
            companions: bountyComps,
            poiAngle: bountyPoi.angle,
          };
          rareEventsSpawned++;
        }
      } else if (evType === 'forge') {
        if (rng() >= forgeChance) continue;
        let forgeHost: Planet | null = null;
        let forgeCompanions: Planet[] = [];
        let forgeClusterIdx = -1;

        for (let ci = 0; ci < generatedClusters.length; ci++) {
          if (usedClusterIndices.has(ci)) continue;
          const c = generatedClusters[ci];
          if (poiReservedPlanetIds.has(c.core.id)) continue;
          forgeClusterIdx = ci;
          forgeHost = c.core;
          forgeCompanions = c.companions;
          if (!c.isBranch) break;
        }
        if (!forgeHost) {
          forgeHost = pickPoiHost(true) ?? pickPoiHost(false);
        }
        if (forgeHost) {
          if (forgeClusterIdx >= 0) usedClusterIndices.add(forgeClusterIdx);
          makePlanetCalmStationary(forgeHost);
          promoteToMacro(forgeHost);
          const modeRoll = rng();
          const forgeMode: ForgeMode =
            modeRoll < 0.42 ? 'reforge' : modeRoll < 0.76 ? 'dismantle' : 'fuse';
          firstForgeMode = forgeMode;
          const forgeLabel =
            forgeMode === 'fuse' ? '融合炉' : forgeMode === 'dismantle' ? '拆解炉' : '重铸炉';
          const forgePoi = attachPoiToPlanet(forgeHost, 'forge', forgeLabel);
          forgePoi.forgeMode = forgeMode;
          forgePlanetIds.add(forgeHost.id);
          clusterEvents.push({
            id: nextId++,
            kind: 'forge',
            corePlanetId: forgeHost.id,
            companionPlanetIds: forgeCompanions.map((p) => p.id),
            x: forgeHost.baseX,
            y: forgeHost.baseY,
            label: forgeLabel,
            color: '#ff9f43',
            state: 'idle',
          });
          rareEventsSpawned++;
        }
      }
    }

    // Huge maps can also spawn a 2nd Forge of a different mode (e.g. 重铸炉 + 拆解炉/融合炉) on another wing
    if (isHugeMap && firstForgeMode !== null) {
      const secondForgeChance = clamp(0.14 + diffEventBonus * 0.7 + depthT * 0.24 + mutRareBonus, 0, 0.52);
      if (rng() < secondForgeChance) {
        let forgeHost2: Planet | null = null;
        let forgeComps2: Planet[] = [];
        let forgeIdx2 = -1;
        for (let ci = 0; ci < generatedClusters.length; ci++) {
          if (usedClusterIndices.has(ci)) continue;
          const c = generatedClusters[ci];
          if (poiReservedPlanetIds.has(c.core.id)) continue;
          forgeIdx2 = ci;
          forgeHost2 = c.core;
          forgeComps2 = c.companions;
          break;
        }
        if (!forgeHost2) {
          forgeHost2 = pickPoiHost(true) ?? pickPoiHost(false);
        }
        if (forgeHost2) {
          if (forgeIdx2 >= 0) usedClusterIndices.add(forgeIdx2);
          makePlanetCalmStationary(forgeHost2);
          promoteToMacro(forgeHost2);
          const remainingModes: ForgeMode[] = (['reforge', 'dismantle', 'fuse'] as ForgeMode[]).filter(
            (m) => m !== firstForgeMode
          );
          const forgeMode2 = remainingModes[Math.floor(rng() * remainingModes.length)] ?? 'dismantle';
          const forgeLabel2 =
            forgeMode2 === 'fuse' ? '融合炉' : forgeMode2 === 'dismantle' ? '拆解炉' : '重铸炉';
          const forgePoi2 = attachPoiToPlanet(forgeHost2, 'forge', forgeLabel2);
          forgePoi2.forgeMode = forgeMode2;
          forgePlanetIds.add(forgeHost2.id);
          clusterEvents.push({
            id: nextId++,
            kind: 'forge',
            corePlanetId: forgeHost2.id,
            companionPlanetIds: forgeComps2.map((p) => p.id),
            x: forgeHost2.baseX,
            y: forgeHost2.baseY,
            label: forgeLabel2,
            color: '#ff9f43',
            state: 'idle',
          });
        }
      }
    }

    // ===== DEAD-END BRANCH-TIP RETURN SPRINGPADS (ONE-WAY + AUTO PAIRED RETURN ON LANDING) =====
    // Deploy return springs reliably at outer dead-end tips of side branches (especially the farthest ends!):
    // - Supports expanded Y-fork & star-cluster branch tips (dynamic distance ceiling matching map scale)
    // - Picks the outermost static planet of each dead-end wing (calming non-normal surfaces if needed)
    // - Uses spatial spacing (minDistBetweenSprings) so sibling Y-forks far apart each get their own spring,
    //   plus a global farthest-branch safety net so the farthest dead end never goes without a spring.
    const mainRouteIds = new Set(mainRoute.map((p) => p.id));
    const isNormalSpringTarget = (p: Planet): boolean =>
      (p.kind === 'normal' || p.kind === 'start') &&
      p.id !== endPlanet.id &&
      p.orbitParentId === null &&
      !isTrackPlanet(p) &&
      !isStandaloneOrbiting(p);

    const staticMainTargets = mainRoute.filter(
      (p, idx, arr) =>
        isNormalSpringTarget(p) && arr.findIndex((q) => q.id === p.id) === idx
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

    const findNearestMainTarget = (p: Planet): Planet => {
      let best = startPlanet;
      let bestD = Infinity;
      for (const mp of staticMainTargets) {
        const d = Math.hypot(mp.baseX - p.baseX, mp.baseY - p.baseY);
        if (d < bestD) {
          bestD = d;
          best = mp;
        }
      }
      return best;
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

    const branchSpringMinDist = 520;
    const branchSpringMaxDist = isHugeMap ? 14000 : isNormalMap ? 9500 : 6000;

    // Stationary non-main branch planet eligible to host a return spring (non-normal surfaces can be calmed)
    const isInvalidBranchHostBase = (p: Planet): boolean =>
      p.id === startPlanet.id ||
      p.id === endPlanet.id ||
      mainRouteIds.has(p.id) ||
      p.orbitParentId !== null ||
      isTrackPlanet(p) ||
      isStandaloneOrbiting(p) ||
      p.kind === 'orbiting' ||
      springs.some((sp) => sp.planetId === p.id);

    const buildReturnTargetCandidates = (
      host: Planet,
      branchRoot: Planet,
      anchorPlanet?: Planet
    ): Planet[] => {
      const countIncomingSprings = (mp: Planet): number => {
        let count = 0;
        for (const sp of springs) {
          if (Math.hypot(sp.targetX - mp.baseX, sp.targetY - mp.baseY) < planetOuterRadius(mp) + 18) {
            count++;
          }
        }
        return count;
      };
      const hostDepth = branchHopDepth.get(host.id) ?? 99;
      const mainByHostDist = staticMainTargets
        .filter((mp) => {
          if (mp.id === host.id || mp.id === branchRoot.id) return false;
          const d = Math.hypot(mp.baseX - host.baseX, mp.baseY - host.baseY);
          return d >= branchSpringMinDist && d <= branchSpringMaxDist;
        })
        .sort((a, b) => {
          const scoreA =
            Math.hypot(a.baseX - host.baseX, a.baseY - host.baseY) + countIncomingSprings(a) * 680;
          const scoreB =
            Math.hypot(b.baseX - host.baseX, b.baseY - host.baseY) + countIncomingSprings(b) * 680;
          return scoreA - scoreB;
        });

      const shallowJunctions = planets
        .filter((p) => {
          if (p.id === host.id || mainRouteIds.has(p.id) || !isNormalSpringTarget(p)) {
            return false;
          }
          const d = Math.hypot(p.baseX - host.baseX, p.baseY - host.baseY);
          if (d < branchSpringMinDist || d > branchSpringMaxDist) return false;
          const pDepth = branchHopDepth.get(p.id) ?? 99;
          return pDepth < hostDepth && ((anchorPlanet && p.id === anchorPlanet.id) || pDepth <= 2);
        })
        .sort((a, b) => {
          const da = branchHopDepth.get(a.id) ?? 99;
          const db = branchHopDepth.get(b.id) ?? 99;
          if (da !== db) return da - db;
          return (
            Math.hypot(a.baseX - host.baseX, a.baseY - host.baseY) -
            Math.hypot(b.baseX - host.baseX, b.baseY - host.baseY)
          );
        });

      const rootDist = Math.hypot(branchRoot.baseX - host.baseX, branchRoot.baseY - host.baseY);
      const nearestMainDist =
        mainByHostDist.length > 0
          ? Math.hypot(mainByHostDist[0].baseX - host.baseX, mainByHostDist[0].baseY - host.baseY)
          : Infinity;
      const ordered: Planet[] = [];
      // Prefer branchRoot when it is reasonably close to the nearest main-route planet; otherwise prefer nearest main-route hub first
      const preferNearestMain = nearestMainDist + 750 < rootDist;
      if (preferNearestMain) {
        ordered.push(...mainByHostDist);
      }
      if (
        branchRoot.id !== host.id &&
        isNormalSpringTarget(branchRoot) &&
        rootDist >= branchSpringMinDist &&
        rootDist <= branchSpringMaxDist
      ) {
        ordered.push(branchRoot);
      }
      if (!preferNearestMain) {
        ordered.push(...mainByHostDist);
      }
      ordered.push(...shallowJunctions);
      if (startPlanet.id !== host.id && isNormalSpringTarget(startPlanet)) {
        ordered.push(startPlanet);
      }
      return ordered.filter((t, idx, arr) => arr.findIndex((q) => q.id === t.id) === idx);
    };

    const tryDeployBranchReturnSpring = (
      cand: Planet,
      branchRoot: Planet,
      anchorPlanet?: Planet
    ): boolean => {
      if (isInvalidBranchHostBase(cand)) return false;
      const targets = buildReturnTargetCandidates(cand, branchRoot, anchorPlanet);
      if (targets.length === 0) return false;

      const isNormalHost = cand.kind === 'normal' || cand.kind === 'start';
      if (isNormalHost && isSpringEligiblePlanet(cand)) {
        for (const target of targets) {
          if (
            tryAddSpringPad(
              cand,
              target,
              '#00f5d4',
              branchSpringMinDist,
              branchSpringMaxDist,
              true
            )
          ) {
            return true;
          }
        }
        return false;
      }

      // Calm non-normal branch tip to 'normal' ONLY if spring placement succeeds (so paired return spring also lands safely)
      const savedKind = cand.kind;
      const savedSpin = cand.spinSpeed;
      const savedConveyor = cand.conveyorDir;
      const savedGravR = cand.gravityRadius;
      makePlanetCalmStationary(cand);

      let placed = false;
      for (const target of targets) {
        if (
          tryAddSpringPad(
            cand,
            target,
            '#00f5d4',
            branchSpringMinDist,
            branchSpringMaxDist,
            true
          )
        ) {
          placed = true;
          break;
        }
      }

      if (!placed) {
        cand.kind = savedKind;
        cand.spinSpeed = savedSpin;
        if (savedConveyor !== undefined) {
          cand.conveyorDir = savedConveyor;
        } else {
          delete cand.conveyorDir;
        }
        cand.gravityRadius = savedGravR;
      }
      return placed;
    };

    const minDistBetweenSprings = isHugeMap ? 1250 : isNormalMap ? 1020 : 820;
    const minTipHopDepth = 3;
    const minTipDistFromMain = 600;
    const maxBranchSprings = isHugeMap ? 8 : isNormalMap ? 5 : 3;
    let branchSpringsPlaced = 0;

    const isNearExistingSpring = (p: Planet): boolean =>
      springs.some((sp) => Math.hypot(sp.x - p.baseX, sp.y - p.baseY) < minDistBetweenSprings);

    // Pick outermost eligible static planets of a wing (farthest from main route first, up to 3 candidates)
    const getWingTipCandidates = (w: WingRecord): Planet[] => {
      const eligible = w.planets.filter((p) => !isInvalidBranchHostBase(p));
      eligible.sort((a, b) => {
        const da = getMinMainRouteDist(a);
        const db = getMinMainRouteDist(b);
        if (Math.abs(db - da) > 35) return db - da;
        return (branchHopDepth.get(b.id) ?? 0) - (branchHopDepth.get(a.id) ?? 0);
      });
      return eligible.slice(0, 3);
    };

    // Rank dead-end wings strictly farthest-from-main-route first so the farthest outer end ALWAYS gets top priority
    const sortedDeadEndWings = [...deadEndWings].sort((a, b) => {
      const tipA = getWingTipCandidates(a)[0] ?? a.planets[a.planets.length - 1];
      const tipB = getWingTipCandidates(b)[0] ?? b.planets[b.planets.length - 1];
      const scoreTip = (tip: Planet | undefined): number => {
        if (!tip) return -Infinity;
        const depth = branchHopDepth.get(tip.id) ?? 0;
        const mainD = getMinMainRouteDist(tip);
        const poiBonus =
          shopPlanetIds.has(tip.id) || sacrificePlanetIds.has(tip.id) || elitePoiHostIds.has(tip.id)
            ? 80
            : 0;
        return mainD + depth * 35 + poiBonus;
      };
      return scoreTip(tipB) - scoreTip(tipA);
    });

    // Guarantee #1 globally farthest static branch planet gets first dibs before closer siblings claim its spacing radius
    const farStaticBranchPlanets = planets
      .filter((p) => p.isBranch && !isInvalidBranchHostBase(p) && getMinMainRouteDist(p) >= minTipDistFromMain)
      .sort((a, b) => getMinMainRouteDist(b) - getMinMainRouteDist(a));

    for (const cand of farStaticBranchPlanets.slice(0, 3)) {
      const nearestMain = findNearestMainTarget(cand);
      if (tryDeployBranchReturnSpring(cand, nearestMain)) {
        branchSpringsPlaced += 1;
        break;
      }
    }

    for (const w of sortedDeadEndWings) {
      if (branchSpringsPlaced >= maxBranchSprings) break;
      if (w.planets.length === 0) continue;

      const tipCandidates = getWingTipCandidates(w);
      if (tipCandidates.length === 0) continue;

      const { mainRoot: branchRoot } = findBranchRootInfo(w);
      for (const cand of tipCandidates) {
        const mainD = getMinMainRouteDist(cand);
        const depth = branchHopDepth.get(cand.id) ?? 0;
        if (mainD < minTipDistFromMain) continue;
        if (depth < minTipHopDepth && mainD < 900) continue;
        if (isNearExistingSpring(cand)) break;

        if (tryDeployBranchReturnSpring(cand, branchRoot, w.anchor)) {
          branchSpringsPlaced += 1;
          break;
        }
      }
    }

    // Global Farthest-End Safety Net: fill remaining budget for any uncovered deep branch tips
    for (const cand of farStaticBranchPlanets) {
      if (branchSpringsPlaced >= maxBranchSprings) break;
      if (getMinMainRouteDist(cand) < 850) break;
      if (isNearExistingSpring(cand)) continue;
      const nearestMain = findNearestMainTarget(cand);
      if (tryDeployBranchReturnSpring(cand, nearestMain)) {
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

    // ===== KEY CHECKPOINT BEACONS (传送锚点: Start + Main Trunk Hubs + Key Branch Landmarks) =====
    const isCheckpointEligible = (p: Planet): boolean =>
      p.id !== endPlanet.id &&
      p.orbitParentId === null &&
      !isTrackPlanet(p) &&
      !isStandaloneOrbiting(p) &&
      p.kind !== 'crumble' &&
      p.kind !== 'phase' &&
      p.kind !== 'molten' &&
      p.kind !== 'orbiting' &&
      !checkpoints.some((cp) => cp.planetId === p.id);

    const isFarFromCheckpoints = (p: Planet, minDist: number): boolean =>
      !checkpoints.some((cp) => Math.hypot(cp.x - p.baseX, cp.y - p.baseY) < minDist);

    const placeCheckpointOn = (host: Planet, label: string, activated: boolean): boolean => {
      if (!isCheckpointEligible(host)) return false;
      const ang = pickSurfaceSpotAngle(host, 16, 12, [], 0.72);
      const pt = pointOnPlanetAtAngle(host, ang, 8);
      checkpoints.push({
        id: nextId++,
        planetId: host.id,
        angle: ang,
        x: pt.x,
        y: pt.y,
        nx: pt.nx,
        ny: pt.ny,
        label,
        activated,
        activateAnim: 0,
      });
      markSafe(host.id, ang);
      return true;
    };

    // 1) Start Planet Checkpoint (always activated at stage start)
    placeCheckpointOn(startPlanet, '起点锚点', true);

    // 2) Main-Route Key Hubs (simple: 1, normal: 2, huge: 3)
    const trunkFractions = isHugeMap ? [0.26, 0.54, 0.8] : isNormalMap ? [0.36, 0.7] : [0.52];
    const trunkLabels = ['中继锚点', '星道锚点', '前哨锚点'];
    const mainEligible = mainRoute.filter((p) => p.id !== startPlanet.id && isCheckpointEligible(p));
    for (let ti = 0; ti < trunkFractions.length; ti++) {
      if (mainEligible.length === 0) break;
      const targetIdx = Math.round(trunkFractions[ti] * Math.max(1, mainRoute.length - 1));
      const ranked = mainEligible
        .filter((p) => isCheckpointEligible(p) && isFarFromCheckpoints(p, 980))
        .sort((a, b) => {
          const ia = mainRoute.findIndex((m) => m.id === a.id);
          const ib = mainRoute.findIndex((m) => m.id === b.id);
          // Slight preference for fork roots / POI hubs near the target fraction
          const bonusA =
            (wings.some((w) => w.anchor.id === a.id) ? 1.2 : 0) +
            (pois.some((poi) => poi.planetId === a.id) ? 0.8 : 0);
          const bonusB =
            (wings.some((w) => w.anchor.id === b.id) ? 1.2 : 0) +
            (pois.some((poi) => poi.planetId === b.id) ? 0.8 : 0);
          return Math.abs(ia - targetIdx) - bonusA - (Math.abs(ib - targetIdx) - bonusB);
        });
      if (ranked.length > 0) {
        const chosen = ranked[0];
        const poi = pois.find((x) => x.planetId === chosen.id);
        const label =
          poi?.kind === 'shop'
            ? '星港锚点'
            : poi?.kind === 'forge'
              ? '锻造锚点'
              : trunkLabels[ti % trunkLabels.length];
        placeCheckpointOn(chosen, label, false);
      }
    }

    // 3) Every remote branch-return spring host planet is ALSO a Checkpoint (no yellow return springs needed!)
    let remoteSpringCpCount = 0;
    for (const sp of springs) {
      if (!sp.isBranchReturn) continue;
      const host = planets.find((p) => p.id === sp.planetId);
      if (!host || !isCheckpointEligible(host)) continue;
      const poi = pois.find((x) => x.planetId === host.id);
      remoteSpringCpCount += 1;
      const label =
        poi?.kind === 'shop'
          ? '星港锚点'
          : poi?.kind === 'forge'
            ? '锻造锚点'
            : poi?.kind === 'vault'
              ? '宝库锚点'
              : poi?.kind === 'sacrifice'
                ? '祭坛锚点'
                : `远端锚点 ${remoteSpringCpCount}`;
      placeCheckpointOn(host, label, false);
    }

    // 4) Additional Key Branch POI Checkpoints (only if far from existing trunk/remote checkpoints)
    const branchCpTarget = isHugeMap ? 2 : 1;
    const branchCpMinDist = isHugeMap ? 1500 : isNormalMap ? 1250 : 1050;
    const branchLabels = ['分叉锚点', '外环锚点', '深空锚点'];
    let branchCpPlaced = 0;

    const branchCpPool = planets
      .filter((p) => p.isBranch && isCheckpointEligible(p) && getMinMainRouteDist(p) >= 750)
      .sort((a, b) => {
        const score = (p: Planet): number => {
          const poi = pois.find((x) => x.planetId === p.id);
          const poiBoost =
            poi?.kind === 'shop'
              ? 1800
              : poi?.kind === 'forge'
                ? 1700
                : poi?.kind === 'vault' || poi?.kind === 'sacrifice'
                  ? 1500
                  : poi?.kind === 'bounty'
                    ? 1200
                    : 0;
          const forkBoost = wings.some((w) => w.anchor.id === p.id) ? 900 : 0;
          const mainD = getMinMainRouteDist(p);
          // Prefer key landmarks & mid-to-outer branch hubs
          return poiBoost + forkBoost + Math.min(mainD, 3600) * 0.45;
        };
        return score(b) - score(a);
      });

    for (const cand of branchCpPool) {
      if (branchCpPlaced >= branchCpTarget) break;
      if (!isFarFromCheckpoints(cand, branchCpMinDist)) continue;
      const poi = pois.find((x) => x.planetId === cand.id);
      const label =
        poi?.kind === 'shop'
          ? '星港锚点'
          : poi?.kind === 'forge'
            ? '锻造锚点'
            : poi?.kind === 'vault'
              ? '宝库锚点'
              : poi?.kind === 'sacrifice'
                ? '祭坛锚点'
                : branchLabels[branchCpPlaced % branchLabels.length];
      if (placeCheckpointOn(cand, label, false)) {
        branchCpPlaced += 1;
      }
    }

    // ===== MAP MUTATOR `all_rotating`: Convert ordinary 'normal' planets into rotating slingshot planets =====
    if (hasAllRotatingMutator) {
      const springProtectedIds = new Set<number>();
      for (const sp of springs) {
        springProtectedIds.add(sp.planetId);
        for (const q of planets) {
          if (Math.hypot(sp.targetX - q.baseX, sp.targetY - q.baseY) < planetOuterRadius(q) + 12) {
            springProtectedIds.add(q.id);
          }
        }
      }
      const portalProtectedIds = new Set<number>(portals.map((pt) => pt.planetId));
      const checkpointProtectedIds = new Set<number>(checkpoints.map((cp) => cp.planetId));
      for (const p of planets) {
        if (
          p.kind === 'normal' &&
          p.id !== startPlanet.id &&
          p.id !== endPlanet.id &&
          p.orbitParentId === null &&
          !isTrackPlanet(p) &&
          !isStandaloneOrbiting(p) &&
          !springProtectedIds.has(p.id) &&
          !portalProtectedIds.has(p.id) &&
          !checkpointProtectedIds.has(p.id)
        ) {
          p.kind = 'rotating';
          p.spinSpeed = (rng() < 0.5 ? 1 : -1) * (0.75 + rng() * 0.35);
          p.gravityRadius = computeGravityRadius(p);
        }
      }
    }

    // ===== GROUND WEAPON DROPS (simple: ~15% max 1; normal: ~25% max 1; huge: ~45% 1 + ~22% 2nd in deep wing) =====
    const weaponDropChance = isHugeMap ? 0.45 : isNormalMap ? 0.25 : 0.15;
    if (rng() < weaponDropChance) {
      const usedWeaponPlanetIds = new Set<number>();
      const isWeaponDropForbidden = (planetId: number): boolean =>
        shopPlanetIds.has(planetId) ||
        sacrificePlanetIds.has(planetId) ||
        forgePlanetIds.has(planetId) ||
        vaultCorePlanetIds.has(planetId) ||
        anomalyCorePlanetIds.has(planetId);
      const hasInteractiveFeature = (planetId: number): boolean =>
        portals.some((pt) => pt.planetId === planetId) ||
        springs.some((sp) => sp.planetId === planetId) ||
        pois.some((poi) => poi.planetId === planetId);
      const dropCount = isHugeMap && rng() < 0.22 ? 2 : 1;
      for (let wd = 0; wd < dropCount; wd++) {
        const cleanBranchHosts = staticNonStartEnd().filter(
          (p) =>
            !isWeaponDropForbidden(p.id) &&
            !usedWeaponPlanetIds.has(p.id) &&
            !hasInteractiveFeature(p.id) &&
            p.isBranch
        );
        const cleanAnyHosts = staticNonStartEnd().filter(
          (p) =>
            !isWeaponDropForbidden(p.id) &&
            !usedWeaponPlanetIds.has(p.id) &&
            !hasInteractiveFeature(p.id)
        );
        const fallbackHosts = staticNonStartEnd().filter(
          (p) =>
            !isWeaponDropForbidden(p.id) &&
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
                (p) => !isWeaponDropForbidden(p.id) && !usedWeaponPlanetIds.has(p.id)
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

    const addSurfaceGoldBatch = (host: Planet, count: number): void => {
      if (count <= 0) return;
      const baseAng = pickSurfaceSpotAngle(host, 12, 24, [], 0.55);
      for (let b = 0; b < count; b++) {
        const ang = baseAng + b * 0.48;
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
      }
    };

    // ===== STAR CLUSTER THEME EVENTS (STAGE 2: PYLONS, BOUNTY SQUAD, ANOMALY LOOT & ELITES) =====
    if (pendingVaultCluster) {
      const pylonEnemyIds: number[] = [];
      for (const comp of pendingVaultCluster.companions) {
        const ang = pickSurfaceSpotAngle(comp, 18, 16, [], 0.7);
        const pylon = createEnemy(comp, 'crystal', ang, 1);
        const sturdyHp = scaleHp(95 * stageDiff.enemyHpMult);
        pylon.hp = sturdyHp;
        pylon.maxHp = sturdyHp;
        pylon.dir = 0;
        pylon.speed = 0;
        pylon.fireTimer = 99;
        pylon.fireInterval = 99;
        pylon.rewardDiamonds = 2;
        enemies.push(pylon);
        markSafe(comp.id, ang);
        pylonEnemyIds.push(pylon.id);
      }
      clusterEvents.push({
        id: nextId++,
        kind: 'vault',
        corePlanetId: pendingVaultCluster.core.id,
        companionPlanetIds: pendingVaultCluster.companions.map((p) => p.id),
        x: pendingVaultCluster.core.baseX,
        y: pendingVaultCluster.core.baseY,
        label: '供能宝库',
        color: '#5cf2ff',
        state: 'active',
        pylonEnemyIds,
        pylonsTotal: pylonEnemyIds.length,
      });
    }

    if (pendingBountyCluster) {
      // Enclosed arena bounty trial: enemies spawn dynamically in waves once the player activates the barrier!
      const core = pendingBountyCluster.core;
      const comps = pendingBountyCluster.companions;
      let maxExtent = planetOuterRadius(core) + 185;
      for (const comp of comps) {
        const d = Math.hypot(comp.baseX - core.baseX, comp.baseY - core.baseY) + planetOuterRadius(comp) + 85;
        if (d <= 560) {
          maxExtent = Math.max(maxExtent, d);
        }
      }
      const arenaRadius = clamp(Math.round(maxExtent), 340, 540);
      bountyHandledPlanetIds.add(core.id);
      for (const comp of comps) {
        bountyHandledPlanetIds.add(comp.id);
      }

      clusterEvents.push({
        id: nextId++,
        kind: 'bounty',
        corePlanetId: core.id,
        companionPlanetIds: comps.map((p) => p.id),
        x: core.baseX,
        y: core.baseY,
        label: '悬赏试炼',
        color: '#ffd166',
        state: 'idle',
        bountyMode: 'arena',
        arenaCenterX: core.baseX,
        arenaCenterY: core.baseY,
        arenaRadius,
        targetEnemyIds: [],
      });
    }

    if (pendingAnomalyCluster) {
      const { core, companions, kind } = pendingAnomalyCluster;
      if (kind === 'anomaly_pulse') {
        const minWeaponGap = Math.max(1.15, 96 / (planetOuterRadius(core) + 24));
        const wAng = pickSurfaceSpotAngle(core, 22, 24, [], minWeaponGap);
        spawnSpecificDroppedWeapon(core, wAng, rollRarePlusWeapon());
        addSurfaceGoldBatch(core, 2);
        for (const comp of companions) {
          addSurfaceGoldBatch(comp, rng() < 0.5 ? 2 : 1);
        }
        clusterEvents.push({
          id: nextId++,
          kind: 'anomaly_pulse',
          corePlanetId: core.id,
          companionPlanetIds: companions.map((p) => p.id),
          x: core.baseX,
          y: core.baseY,
          label: '引力脉动星团',
          color: '#c77dff',
          state: 'active',
          pulsePhase: rng() * Math.PI * 2,
        });
      } else {
        // anomaly_double_elite: 2 elites on the cluster + 2x gold pickups + 1 high-rarity weapon drop!
        const minWeaponGap = Math.max(1.15, 96 / (planetOuterRadius(core) + 24));
        const wAng = pickSurfaceSpotAngle(core, 22, 24, [], minWeaponGap);
        const ownedIds = run.weapons.map((w) => w.weaponId);
        spawnSpecificDroppedWeapon(
          core,
          wAng,
          rollHighRarityWeaponInstance(run.nextWeaponUid++, clampedSector, ownedIds, rng)
        );
        addSurfaceGoldBatch(core, 3);
        for (const comp of companions) {
          addSurfaceGoldBatch(comp, 2);
        }

        const anomalyElitePool: EnemyKind[] =
          clampedSector === 0
            ? ['elite_slime']
            : clampedSector === 1
              ? ['elite_frost_tower', 'elite_shield_captain']
              : clampedSector === 2
                ? ['elite_roller_mech', 'elite_missile_carrier']
                : ['elite_twin_oracle', 'elite_roller_mech'];
        let poolIdx = Math.floor(rng() * anomalyElitePool.length);
        let spawnedCount = 0;
        const coreAvoid = [wAng];

        while (spawnedCount < 2) {
          const eKind = anomalyElitePool[poolIdx % anomalyElitePool.length];
          poolIdx++;
          if (eKind === 'elite_twin_oracle' && spawnedCount === 0) {
            const sharedPairId = nextId++;
            const angA = wAng + Math.PI * 0.65;
            const angB = angA + Math.PI;
            enemies.push(createEnemy(core, 'elite_twin_oracle', angA, 1, sharedPairId));
            enemies.push(createEnemy(core, 'elite_twin_oracle', angB, 1, sharedPairId));
            anomalyElitePlanetIds.add(core.id);
            spawnedCount += 2;
          } else {
            const chosenKind: EnemyKind =
              eKind === 'elite_twin_oracle' ? 'elite_roller_mech' : eKind;
            const targetHost =
              spawnedCount === 1 && companions.length > 0 ? companions[0] : core;
            const avoid = targetHost.id === core.id ? coreAvoid : [];
            let ang =
              pickSeparatedAngle(targetHost, false, avoid, 1.0) ??
              wAng + (spawnedCount === 0 ? Math.PI : Math.PI * 0.55);
            if (isHoverEnemyKind(chosenKind)) {
              const ptTest = pointOnPlanetAtAngle(targetHost, ang, 88);
              if (
                Math.hypot(ptTest.x - endPlanet.baseX, ptTest.y - endPlanet.baseY) <
                planetOuterRadius(endPlanet) + 145
              ) {
                ang = Math.atan2(
                  targetHost.baseY - endPlanet.baseY,
                  targetHost.baseX - endPlanet.baseX
                );
              }
            }
            enemies.push(createEnemy(targetHost, chosenKind, ang, 1));
            if (targetHost.id === core.id) coreAvoid.push(ang);
            anomalyElitePlanetIds.add(targetHost.id);
            spawnedCount += 1;
          }
        }

        clusterEvents.push({
          id: nextId++,
          kind: 'anomaly_double_elite',
          corePlanetId: core.id,
          companionPlanetIds: companions.map((p) => p.id),
          x: core.baseX,
          y: core.baseY,
          label: '双倍精英星团',
          color: '#ff4757',
          state: 'active',
          pulsePhase: rng() * Math.PI * 2,
        });
      }
    }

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
      if (shopPlanetIds.has(host.id) || forgePlanetIds.has(host.id)) continue;
      const batch = Math.min(targetCoins - coinsPlaced, rng() < 0.35 ? 2 : 1);
      addSurfaceGoldBatch(host, batch);
      coinsPlaced += batch;
    }

    // Map Mutator `double_chaos`: Bonus gold pickups on branch planets!
    if (hasDoubleChaosMutator) {
      const bonusBranchHosts = staticNonStartEnd().filter(
        (p) =>
          p.isBranch &&
          !shopPlanetIds.has(p.id) &&
          !sacrificePlanetIds.has(p.id) &&
          !forgePlanetIds.has(p.id)
      );
      shuffleInPlace(bonusBranchHosts);
      const bonusCount = Math.min(bonusBranchHosts.length, isHugeMap ? 8 : isNormalMap ? 6 : 4);
      for (let bi = 0; bi < bonusCount; bi++) {
        addSurfaceGoldBatch(bonusBranchHosts[bi], rng() < 0.45 ? 2 : 1);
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
      const isCalmPoiPlanet =
        shopPlanetIds.has(p.id) ||
        sacrificePlanetIds.has(p.id) ||
        forgePlanetIds.has(p.id) ||
        vaultCorePlanetIds.has(p.id);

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

      // Peaceful Shop, Sacrifice Altar, Forge & Vault core planets: ZERO enemies, ZERO spikes!
      if (isCalmPoiPlanet) continue;

      // STRICT RULE: ZERO enemies and ZERO spikes on the Monster Planet!
      if (isEnd) continue;

      // Progressive spike patches scaled by stageDiff.hazardScale (very sparse on 1-1/1-2, denser in deeper sectors)
      const spikeEligiblePlanet =
        !elitePoiHostIds.has(p.id) &&
        !bountyHandledPlanetIds.has(p.id) &&
        !anomalyElitePlanetIds.has(p.id) &&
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
      const countScale = stageDiff.enemyCountScale * (hasDoubleChaosMutator ? 1.45 : 1);

      // Bounty Trial & Anomaly Double-Elite planets already have bespoke encounter squads!
      if (bountyHandledPlanetIds.has(p.id) || anomalyElitePlanetIds.has(p.id)) {
        continue;
      }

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
      (p) =>
        !shopPlanetIds.has(p.id) &&
        !sacrificePlanetIds.has(p.id) &&
        !forgePlanetIds.has(p.id) &&
        !vaultCorePlanetIds.has(p.id)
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

    // ===== WAVE 3: COSMIC WEATHER GENERATION (45% chance on non-boss stages from 1-2 onward!) =====
    if ((clampedSector > 0 || clampedStage >= 1) && rng() < 0.45) {
      const weatherPool: Array<{
        id: CosmicWeatherId;
        name: string;
        desc: string;
        color: string;
      }> = [
        {
          id: 'solar_wind',
          name: '太阳风',
          desc: '周期吹起顺风星流，顺风超远飞跃且弹速提升',
          color: '#ffd166',
        },
        {
          id: 'meteor_shower',
          name: '陨石雨',
          desc: '预警流星随机砸落，可引怪吃砸伤与眩晕',
          color: '#ff6b81',
        },
        {
          id: 'low_gravity',
          name: '低重星域',
          desc: '重力大幅降低，跳跃更高、滞空翻倍',
          color: '#5cf2ff',
        },
        {
          id: 'gravity_tide',
          name: '引力潮汐',
          desc: '星球引力在强吸与微重间周期呼吸',
          color: '#c77dff',
        },
        {
          id: 'mana_storm',
          name: '星尘风暴',
          desc: '滞空高速回蓝，全武器蓝耗减半',
          color: '#48dbfb',
        },
      ];
      const pickedWeather = weatherPool[Math.floor(rng() * weatherPool.length)];
      weather = {
        id: pickedWeather.id,
        name: pickedWeather.name,
        desc: pickedWeather.desc,
        color: pickedWeather.color,
        windAngle: compassHeading + (rng() - 0.5) * 0.65,
        cycleTimer: 0,
        activePhase: true,
        meteors: [],
      };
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
    checkpoints,
    pois,
    clusterEvents,
    weather,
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

  // ===== 12 PROGRESSIVE TUTORIAL BEACONS (EXPLICIT KEYBOARD + MOUSE ON DESKTOP; CLEAN COPY ON TOUCH) =====
  const tutorialBeacons: TutorialBeacon[] = [
    {
      id: nextId++,
      planetId: s1.id,
      angle: -Math.PI / 2,
      altitude: 72,
      title: '绕星与引力',
      desktopText: 'A / D 或 ← / → 绕星移动\nW / 空格 / ↑ 跳跃',
      touchText: '绕着星球走一圈，感受引力',
      color: '#74f2ff',
    },
    {
      id: nextId++,
      planetId: s2.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '旋转星球 · 引力弹弓',
      desktopText: '按住 A / D 顺旋转助跑，按 空格 / W 借弹弓飞跃',
      touchText: '顺着旋转方向助跑起跳，借弹弓飞跃！',
      color: '#c77dff',
    },
    {
      id: nextId++,
      planetId: s3.id,
      angle: -Math.PI / 2,
      altitude: 66,
      title: '崩塌星球',
      desktopText: '落脚后会晃动崩塌，按 空格 / W 趁早起跳',
      touchText: '落脚后会晃动，趁早起跳',
      color: '#ff9f43',
    },
    {
      id: nextId++,
      planetId: s3b.id,
      angle: -Math.PI / 2,
      altitude: 66,
      title: '稳步过渡 · 角色技能',
      desktopText: '落稳歇脚，可按 鼠标右键（或 K）释放角色技能',
      touchText: '落稳歇脚，准备体验弹力星',
      color: '#74b9ff',
    },
    {
      id: nextId++,
      planetId: s4.id,
      angle: -Math.PI / 2,
      altitude: 66,
      title: '弹力星球',
      desktopText: '落地高弹，配合 A / D 与 空格 / W 飞越宽距',
      touchText: '落地高弹，借弹力飞越宽距',
      color: '#38ef7d',
    },
    {
      id: nextId++,
      planetId: s5.id,
      angle: -Math.PI / 2,
      altitude: 62,
      title: '移动星球',
      desktopText: '乘轨道顺势加速，趁势按 空格 / W 起跳飞跃',
      touchText: '乘轨道顺势加速，趁势起跳飞跃',
      color: '#48dbfb',
    },
    {
      id: nextId++,
      planetId: s6.id,
      angle: -Math.PI / 2,
      altitude: 66,
      title: '弹射弹簧',
      desktopText: '按 空格 / W 跳上弹簧，高速飞越深空',
      touchText: '跳上弹簧，高速飞越深空',
      color: '#00f5d4',
    },
    {
      id: nextId++,
      planetId: s7.id,
      angle: -Math.PI / 2,
      altitude: 72,
      title: '星际战斗',
      desktopText: '鼠标瞄准 + 左键（或 J）开火清怪\n鼠标右键（或 K）释放技能',
      touchText: '靠近自动锁敌，边走边打',
      color: '#ff6b6b',
    },
    {
      id: nextId++,
      planetId: s8.id,
      angle: -Math.PI / 2,
      altitude: 88,
      title: '拾取与切换武器',
      desktopText: '靠近按 E / F 拾取新武器\nQ / Shift / 1·2 / 鼠标中键 切换主副武器',
      touchText: '拾取新武器，试试不同手感',
      color: '#feca57',
    },
    {
      id: nextId++,
      planetId: s9.id,
      angle: -Math.PI / 2,
      altitude: 68,
      title: '换星强化',
      desktopText: '跳到新星球后，鼠标左键首击伤害大增',
      touchText: '跳到新星球，首击伤害大增',
      color: '#ffd166',
    },
    {
      id: nextId++,
      planetId: s10.id,
      angle: -Math.PI / 2,
      altitude: 70,
      title: '滞空特性',
      desktopText: '按 空格 / W 跳起滞空，同时 鼠标左键 开火触发特效',
      touchText: '边跳边开火，体验空中特效',
      color: '#48dbfb',
    },
    {
      id: nextId++,
      planetId: s11.id,
      angle: -Math.PI / 2,
      altitude: 74,
      title: '喂饱巨兽 · 星图传送',
      desktopText: '靠近巨兽按 E / F 喂食通关\n点击右上角小地图可放大查看，点击 ◈ 锚点传送',
      touchText: '靠近巨兽，确认喂食通关',
      color: '#ff9ff3',
    },
  ];

  // Showcase 2 checkpoints in tutorial (Start activated + Weapon star unactivated)
  const tutCp1Pt = pointOnPlanetAtAngle(s1, -Math.PI * 0.78, 8);
  const tutCp2Pt = pointOnPlanetAtAngle(s8, -Math.PI * 0.22, 8);
  const tutorialCheckpoints: CheckpointNode[] = [
    {
      id: nextId++,
      planetId: s1.id,
      angle: -Math.PI * 0.78,
      x: tutCp1Pt.x,
      y: tutCp1Pt.y,
      nx: tutCp1Pt.nx,
      ny: tutCp1Pt.ny,
      label: '起点锚点',
      activated: true,
      activateAnim: 0,
    },
    {
      id: nextId++,
      planetId: s8.id,
      angle: -Math.PI * 0.22,
      x: tutCp2Pt.x,
      y: tutCp2Pt.y,
      nx: tutCp2Pt.nx,
      ny: tutCp2Pt.ny,
      label: '武器锚点',
      activated: false,
      activateAnim: 0,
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
    checkpoints: tutorialCheckpoints,
    pois: [],
    clusterEvents: [],
    weather: null,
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
