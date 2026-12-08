import { getBiomeId, SEASONING_LIST } from './data/biomes';
import { ALL_WEAPON_IDS, rollWeaponInstance } from './data/weapons';
import {
  angleDiff,
  createRng,
  planetOuterRadius,
  pointOnPlanetAtAngle,
} from './math';
import type {
  BossId,
  DroppedWeapon,
  Enemy,
  EnemyKind,
  EnemyTier,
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
  WeaponId,
  WeaponInstance,
} from './types';

interface BossConfig {
  id: BossId;
  name: string;
  hp: number;
  coreCount: number;
  coreHp: number;
}

const BOSS_CONFIGS: BossConfig[] = [
  { id: 'glutton_prime', name: '贪食原初巨兽', hp: 260, coreCount: 3, coreHp: 75 },
  { id: 'frost_whale', name: '冰冠巨鲸', hp: 380, coreCount: 4, coreHp: 105 },
  { id: 'forge_tyrant', name: '锻炉暴君', hp: 500, coreCount: 4, coreHp: 135 },
  { id: 'void_god', name: '噬星古神', hp: 640, coreCount: 5, coreHp: 165 },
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
  const rng = createRng(seed);
  let nextId = 1;

  const planets: Planet[] = [];
  const spikes: SpikeHazard[] = [];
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
    if (clampedSector === 0 && rng() < 0.48) {
      const favored: WeaponId[] = ['phase_blade', 'quake_hammer', 'recoil_crossbow'];
      const availFavored = favored.filter((id) => !ownedIds.includes(id));
      if (availFavored.length > 0) {
        const exclude = ALL_WEAPON_IDS.filter((id) => !availFavored.includes(id));
        return rollWeaponInstance(run.nextWeaponUid++, clampedSector, totalRarityBoost, exclude, rng);
      }
    }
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
    minClearance = 22
  ): boolean => {
    if (orbitRadius < planetOuterRadius(host) + moonRadius + 22) return false;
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
        if (d < moonSweptR + planetOuterRadius(q) + minClearance) return false;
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
      kind !== 'rotating';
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
      gravityRadius: isSingularity ? 385 : 285,
      gravityStrength: 780,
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
    moon.gravityRadius = 195;
    moon.gravityStrength = 740;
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
    let baseHp = 24 + clampedSector * 11;
    let shieldHp = 0;
    let fireTimer = 1.4 + rng() * 1.4;
    let fireInterval = 3.0;
    let rewardDiamonds = 4;

    switch (kind) {
      case 'crystal': {
        const diff = 1 + clampedSector * 0.45 + (nodeKind === 'elite' ? 0.45 : 0);
        radius = 16;
        altitude = 15;
        baseHp = 28 * diff;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 7;
        break;
      }
      case 'crawler':
        radius = 13;
        altitude = 13;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.85 + rng() * 0.3 + clampedSector * 0.1;
        baseHp = (22 + clampedSector * 10) * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 3;
        break;
      case 'spitter':
        radius = 14;
        altitude = 14;
        baseHp = (24 + clampedSector * 10) * eliteNodeMult;
        fireInterval = Math.max(2.1, 3.1 - clampedSector * 0.28);
        rewardDiamonds = 4;
        break;
      case 'laser_tower':
        radius = 15;
        altitude = 15;
        baseHp = (30 + clampedSector * 12) * eliteNodeMult;
        fireTimer = 1.7 + rng() * 1.4;
        fireInterval = Math.max(2.7, 3.9 - clampedSector * 0.3);
        rewardDiamonds = 5;
        break;
      case 'sniper_bee':
        radius = 13;
        altitude = 76;
        baseHp = (20 + clampedSector * 9) * eliteNodeMult;
        fireTimer = 1.6 + rng() * 1.2;
        fireInterval = Math.max(2.2, 3.1 - clampedSector * 0.22);
        rewardDiamonds = 5;
        break;
      case 'ice_beetle':
        radius = 15;
        altitude = 15;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.65 + clampedSector * 0.08;
        baseHp = (32 + clampedSector * 12) * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 5;
        break;
      case 'frost_cannon':
        radius = 15;
        altitude = 15;
        baseHp = (28 + clampedSector * 11) * eliteNodeMult;
        fireInterval = Math.max(2.2, 3.1 - clampedSector * 0.22);
        rewardDiamonds = 5;
        break;
      case 'bomber':
        radius = 15;
        altitude = 15;
        baseHp = (28 + clampedSector * 11) * eliteNodeMult;
        fireInterval = Math.max(2.3, 3.3 - clampedSector * 0.25);
        rewardDiamonds = 4;
        break;
      case 'gravity_jelly':
        radius = 16;
        altitude = 82;
        baseHp = (28 + clampedSector * 11) * eliteNodeMult;
        fireTimer = 1.8 + rng() * 1.2;
        fireInterval = Math.max(2.6, 3.4 - clampedSector * 0.2);
        rewardDiamonds = 5;
        break;
      case 'spark_bug':
        radius = 13;
        altitude = 13;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 1.05 + clampedSector * 0.1;
        baseHp = (20 + clampedSector * 8) * eliteNodeMult;
        fireTimer = 99;
        fireInterval = 99;
        rewardDiamonds = 4;
        break;
      case 'turret':
        radius = 15;
        altitude = 15;
        baseHp = (28 + clampedSector * 12) * eliteNodeMult;
        fireTimer = 1.5 + rng() * 1.3;
        fireInterval = Math.max(2.4, 3.5 - clampedSector * 0.28);
        rewardDiamonds = 5;
        break;
      case 'repair_bee':
        radius = 13;
        altitude = 78;
        baseHp = (22 + clampedSector * 10) * eliteNodeMult;
        fireTimer = 1.5 + rng() * 1.0;
        fireInterval = 2.6;
        rewardDiamonds = 6;
        break;
      case 'phase_worm':
        radius = 15;
        altitude = 15;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.78;
        baseHp = (34 + clampedSector * 10) * eliteNodeMult;
        fireTimer = 1.8 + rng() * 1.2;
        fireInterval = 3.0;
        rewardDiamonds = 6;
        break;
      case 'shadow_blink':
        radius = 14;
        altitude = 14;
        baseHp = (30 + clampedSector * 10) * eliteNodeMult;
        fireTimer = 1.6 + rng() * 1.2;
        fireInterval = 2.7;
        rewardDiamonds = 6;
        break;
      // ===== 6 ELITE ARCHETYPES (1.4x radius, high HP & diamond rewards) =====
      case 'elite_slime':
        radius = 21;
        altitude = 21;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.92;
        baseHp = 84 + clampedSector * 28;
        fireTimer = 1.6;
        fireInterval = 2.7;
        rewardDiamonds = 14;
        break;
      case 'elite_frost_tower':
        radius = 22;
        altitude = 22;
        baseHp = 98 + clampedSector * 30;
        fireTimer = 1.9;
        fireInterval = 4.2;
        rewardDiamonds = 15;
        break;
      case 'elite_shield_captain':
        radius = 22;
        altitude = 22;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 0.76;
        baseHp = 104 + clampedSector * 32;
        shieldHp = 25;
        fireTimer = 1.8;
        fireInterval = 3.1;
        rewardDiamonds = 16;
        break;
      case 'elite_roller_mech':
        radius = 22;
        altitude = 22;
        dir = rng() < 0.5 ? 1 : -1;
        speed = 1.1;
        baseHp = 112 + clampedSector * 32;
        fireTimer = 2.0;
        fireInterval = 3.4;
        rewardDiamonds = 16;
        break;
      case 'elite_missile_carrier':
        radius = 23;
        altitude = 88;
        baseHp = 108 + clampedSector * 32;
        shieldHp = 35;
        fireTimer = 1.8;
        fireInterval = 3.2;
        rewardDiamonds = 17;
        break;
      case 'elite_twin_oracle':
        radius = 20;
        altitude = 20;
        dir = 1;
        speed = 0.78;
        baseHp = 82 + clampedSector * 24;
        fireTimer = 2.0;
        fireInterval = 3.2;
        rewardDiamonds = 12;
        break;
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
      dead: false,
      rewardDiamonds,
    };
  };

  let monster: Monster;

  if (nodeKind === 'boss') {
    // ===== 4 BESPOKE BOSS ARENAS (docs/v2-design-spec.md §7.4) =====
    const cfg = BOSS_CONFIGS[clampedSector];
    const bossPlanet = makePlanet(0, 0, 'monster', true, 1);
    bossPlanet.radius = clampedSector === 0 || clampedSector === 2 ? 90 : 92;
    bossPlanet.gravityRadius = 330;
    planets.push(bossPlanet);

    const ringPlanets: Planet[] = [];

    if (clampedSector === 0) {
      // Sector 1: Glutton Prime — Center Boss + 3 circle planets + 1 orbiting bounce moon
      const outerDist = 252;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, i === 0 ? 'start' : 'normal', true, 1);
        p.radius = 50;
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
      // Orbiting bounce satellite (inner gap 33px, outer gap 29px — zero overlap!)
      const bounceMoon = makeOrbitingMoon(bossPlanet, 148, 25, 0.56, 0, 'bounce');
      planets.push(bounceMoon);
    } else if (clampedSector === 1) {
      // Sector 2: Frost Whale — Center Boss + start + 2 ice + 2 crumble
      const kinds: PlanetKind[] = ['start', 'ice', 'crumble', 'ice', 'crumble'];
      const outerDist = 240;
      for (let i = 0; i < kinds.length; i++) {
        const a = (i / kinds.length) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, kinds[i], true, 1);
        p.radius = kinds[i] === 'crumble' ? 48 : 50;
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
    } else if (clampedSector === 2) {
      // Sector 3: Forge Tyrant — Center Boss + start + 2 rotating gear planets + 2 orbiting shield moons
      const outerDist = 254;
      const spec: Array<{ kind: PlanetKind; spin: number; r: number }> = [
        { kind: 'start', spin: 0, r: 48 },
        { kind: 'rotating', spin: 0.85, r: 52 },
        { kind: 'rotating', spin: -0.85, r: 52 },
      ];
      for (let i = 0; i < spec.length; i++) {
        const a = (i / spec.length) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, spec[i].kind, true, 1);
        p.radius = spec[i].r;
        p.spinSpeed = spec[i].spin;
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
      // 2 orbiting shield moons acting as dynamic laser/missile cover!
      planets.push(makeOrbitingMoon(bossPlanet, 148, 25, 0.65, 0, 'orbiting'));
      planets.push(makeOrbitingMoon(bossPlanet, 148, 25, 0.65, Math.PI, 'orbiting'));
    } else {
      // Sector 4: Void God — Center Boss + start + 2 staggered phase planets + 2 singularity planets
      const kinds: PlanetKind[] = ['start', 'phase', 'singularity', 'phase', 'singularity'];
      const outerDist = 240;
      for (let i = 0; i < kinds.length; i++) {
        const a = (i / kinds.length) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * outerDist;
        const py = Math.sin(a) * outerDist;
        const p = makePlanet(px, py, kinds[i], true, 1);
        p.radius = 49;
        if (i === 1) p.phaseTimer = 0;
        if (i === 3) p.phaseTimer = 2.6; // staggered so both phase planets aren't ghost simultaneously
        planets.push(p);
        ringPlanets.push(p);
        markSafe(p.id, Math.atan2(-py, -px));
        if (i === 0) markSafe(p.id, -Math.PI / 2);
      }
    }

    // Add diamonds, MP orbs & 1-2 seasonings around outer ring planets
    for (let i = 1; i < ringPlanets.length; i++) {
      const p = ringPlanets[i];
      const ptA = pointOnPlanetAtAngle(p, 0.7, 24);
      pickups.push({
        id: nextId++,
        kind: i === 1 ? 'seasoning' : 'diamond',
        seasoningKind: i === 1 ? pickSeasoning() : undefined,
        x: ptA.x,
        y: ptA.y,
        planetId: p.id,
        angle: 0.7,
        altitude: 24,
        vx: 0,
        vy: 0,
        freeFlying: false,
        collected: false,
        bobPhase: rng() * Math.PI * 2,
        value: i === 1 ? 1 : 3,
      });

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
    // ===== BIOME-AUTHENTIC GOLDEN PATH STAR-CLUSTER =====
    const mainCount =
      nodeKind === 'treasure'
        ? 4
        : nodeKind === 'elite'
          ? 6 + Math.min(2, clampedSector)
          : 5 + Math.min(2, clampedSector);

    const startPlanet = makePlanet(0, 0, 'start', true, 1);
    startPlanet.radius = 56;
    planets.push(startPlanet);
    markSafe(startPlanet.id, -Math.PI / 2);

    const mainChain: Planet[] = [startPlanet];
    const moonHostIdx = Math.max(1, Math.min(mainCount - 2, Math.floor(mainCount / 2)));
    let heading = -0.15 + (rng() - 0.5) * 0.45;

    const pickBiomeMainKind = (idx: number): PlanetKind => {
      if (idx === mainCount - 1) return 'monster';
      if (nodeKind === 'treasure') return idx === 1 ? 'bounce' : 'normal';
      if (idx === moonHostIdx) {
        // Moon host stays solid & non-crumbling so the orbital interaction feels crisp
        if (clampedSector === 1) return 'ice';
        if (clampedSector === 2) return 'rotating';
        if (clampedSector === 3) return 'singularity';
        return 'normal';
      }

      const roll = rng();
      if (clampedSector === 0) {
        // Candy Nebula: circle, rounded_box, bounce
        if (roll < 0.34) return 'bounce';
        return 'normal';
      }
      if (clampedSector === 1) {
        // Cryo Core: ice, crumble, normal
        if (roll < 0.44) return 'ice';
        if (roll < 0.78) return 'crumble';
        return 'normal';
      }
      if (clampedSector === 2) {
        // Molten Forge: rotating gears, molten pulse, normal
        if (roll < 0.42) return 'rotating';
        if (roll < 0.78) return 'molten';
        return 'normal';
      }
      // Void Abyss: phase blink, singularity, rotating
      if (roll < 0.42) return 'phase';
      if (roll < 0.78) return 'singularity';
      return 'rotating';
    };

    for (let i = 1; i < mainCount; i++) {
      const prev = mainChain[mainChain.length - 1];
      const isLast = i === mainCount - 1;
      const kind = pickBiomeMainKind(i);
      const nearMoonHost = i === moonHostIdx || i === moonHostIdx + 1;

      let placed: Planet | null = null;
      for (let attempt = 0; attempt < 32; attempt++) {
        const turn = (rng() - 0.5) * 1.1;
        const candAngle = heading + turn;
        const candidate = makePlanet(0, 0, kind, isLast || i === moonHostIdx, isLast ? 1.1 : 1);
        // Physics-validated jump surface gap strictly inside 78..118px!
        const surfaceGap = nearMoonHost ? 108 + rng() * 10 : 78 + rng() * 40;
        const dist = planetOuterRadius(prev) + planetOuterRadius(candidate) + surfaceGap;
        const cx = prev.baseX + Math.cos(candAngle) * dist;
        const cy = prev.baseY + Math.sin(candAngle) * dist;

        if (!overlapsExisting(cx, cy, planetOuterRadius(candidate), 64)) {
          candidate.x = cx;
          candidate.y = cy;
          candidate.baseX = cx;
          candidate.baseY = cy;
          candidate.prevX = cx;
          candidate.prevY = cy;
          placed = candidate;
          heading = candAngle * 0.7 + heading * 0.3;
          break;
        }
      }

      // Guaranteed non-overlapping fallback sweep
      if (!placed) {
        const candidate = makePlanet(0, 0, kind, true, isLast ? 1.1 : 1);
        const surfaceGap = nearMoonHost ? 112 : 96;
        const dist = planetOuterRadius(prev) + planetOuterRadius(candidate) + surfaceGap;
        let chosenAngle = heading;
        for (let step = 0; step < 16; step++) {
          const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2) * 0.28;
          const a = heading + offset;
          const cx = prev.baseX + Math.cos(a) * dist;
          const cy = prev.baseY + Math.sin(a) * dist;
          if (!overlapsExisting(cx, cy, planetOuterRadius(candidate), 54)) {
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

      const dirToNext = Math.atan2(placed.baseY - prev.baseY, placed.baseX - prev.baseX);
      const dirToPrev = dirToNext + Math.PI;
      markSafe(prev.id, dirToNext - prev.rotation);
      markSafe(placed.id, dirToPrev - placed.rotation);
    }

    // Spawn 1-2 Biome-Authentic Orbiting Moons with strict zero-overlap verification!
    const orbitingMoons: Planet[] = [];
    const moonHostsToTry: Planet[] = [
      mainChain[moonHostIdx],
      ...mainChain.slice(1, mainChain.length - 1).filter((_, idx) => idx + 1 !== moonHostIdx),
    ];
    const desiredMoons = nodeKind === 'treasure' ? 1 : clampedSector >= 1 ? 2 : 1;

    for (const host of moonHostsToTry) {
      if (orbitingMoons.length >= desiredMoons) break;
      const moonR = 23;
      const orbitR = planetOuterRadius(host) + moonR + 25;
      if (canPlaceOrbitingMoon(host, orbitR, moonR, 20)) {
        const baseSpeed =
          clampedSector === 0
            ? 0.48 + rng() * 0.16 // slow candy moon
            : clampedSector === 1
              ? 0.58 + rng() * 0.18 // cryo binary moon
              : 0.64 + rng() * 0.22; // molten shield / void moon
        const speed = (rng() < 0.5 ? 1 : -1) * baseSpeed;
        const startAngle = rng() * Math.PI * 2;
        const moon = makeOrbitingMoon(host, orbitR, moonR, speed, startAngle, 'orbiting');
        planets.push(moon);
        orbitingMoons.push(moon);
      }
    }

    // Add 1-2 Risk/Reward Branch Planets off the middle of the chain
    const branchCount = nodeKind === 'treasure' ? 2 : 1 + (rng() < 0.58 ? 1 : 0);
    const branchPlanets: Planet[] = [];
    for (let b = 0; b < branchCount; b++) {
      const hostIdx = 1 + Math.floor(rng() * Math.max(1, mainChain.length - 2));
      const host = mainChain[hostIdx];
      // Skip hosts that already carry an orbiting moon so branch planets stay clear of moon orbits
      if (orbitingMoons.some((m) => m.orbitParentId === host.id)) continue;

      for (let attempt = 0; attempt < 24; attempt++) {
        const sideAngle = rng() * Math.PI * 2;
        const bKind: PlanetKind =
          clampedSector === 1 && rng() < 0.45
            ? 'crumble'
            : clampedSector === 2 && rng() < 0.4
              ? 'rotating'
              : clampedSector === 3 && rng() < 0.4
                ? 'phase'
                : 'normal';
        const bp = makePlanet(0, 0, bKind, false, 0.88);
        bp.isBranch = true;
        const dist = planetOuterRadius(host) + planetOuterRadius(bp) + (88 + rng() * 24);
        const bx = host.baseX + Math.cos(sideAngle) * dist;
        const by = host.baseY + Math.sin(sideAngle) * dist;
        if (!overlapsExisting(bx, by, planetOuterRadius(bp), 60)) {
          bp.x = bx;
          bp.y = by;
          bp.baseX = bx;
          bp.baseY = by;
          bp.prevX = bx;
          bp.prevY = by;
          planets.push(bp);
          branchPlanets.push(bp);
          markSafe(host.id, sideAngle - host.rotation);
          markSafe(bp.id, sideAngle + Math.PI - bp.rotation);
          break;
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

    // ===== DROPPED WEAPONS =====
    // Guaranteed 1 on treasure stages + ~40% on branch planets
    let spawnedWeaponCount = 0;
    for (const bp of branchPlanets) {
      const chance = nodeKind === 'treasure' ? 0.85 : 0.42;
      if (rng() < chance) {
        const wAng = rng() * Math.PI * 2;
        spawnDroppedWeapon(bp, wAng, nodeKind === 'treasure' ? 0.25 : 0.1);
        spawnedWeaponCount += 1;
      }
    }
    if (nodeKind === 'treasure' && spawnedWeaponCount === 0) {
      const targetP = branchPlanets[0] ?? mainChain[Math.min(2, mainChain.length - 2)];
      if (targetP) {
        spawnDroppedWeapon(targetP, -Math.PI / 2, 0.3);
      }
    }

    // ===== GUARANTEE 1-2 ELITE ENEMIES ON ELITE NODES =====
    const eliteHostIds = new Set<number>();
    if (nodeKind === 'elite') {
      const elitePool: EnemyKind[] =
        clampedSector === 0
          ? ['elite_slime']
          : clampedSector === 1
            ? ['elite_frost_tower', 'elite_shield_captain']
            : clampedSector === 2
              ? ['elite_roller_mech', 'elite_missile_carrier']
              : ['elite_twin_oracle', 'elite_roller_mech'];

      const candidateHosts = mainChain.slice(1, mainChain.length - 1);
      const desiredElites = clampedSector >= 1 && candidateHosts.length >= 3 ? 2 : 1;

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
        } else {
          const ang = rng() * Math.PI * 2;
          enemies.push(createEnemy(host, eliteKind, ang, 1));
        }
      }
    }

    // ===== POPULATE PICKUPS, SEASONINGS, SPARSE SPIKES & BIOME ENEMIES =====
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

      // Diamonds
      const diamondCount = isMoon ? 2 : p.isBranch ? 4 : nodeKind === 'treasure' ? 4 : 2;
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
          value: p.isBranch || isMoon ? 3 : 2,
        });
      }

      // 4 distinct Seasonings on branch planets, orbiting moons & select main planets
      if (p.isBranch || isMoon || (!isEnd && rng() < 0.38)) {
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
      if (!isEnd && !isMoon && rng() < 0.45) {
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
          value: 12,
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

      if (isMoon || isEnd) continue;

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

      if (eliteHostIds.has(p.id)) {
        // Already hosts an elite enemy; optionally add 1 crystal or light support
        if (rng() < 0.35) {
          enemies.push(createEnemy(p, 'crystal', rng() * Math.PI * 2, 1));
        }
        continue;
      }

      const spawnChance =
        nodeKind === 'elite' ? 0.78 : 0.58 + clampedSector * 0.07;

      if (rng() < spawnChance) {
        const eliteNodeMult = nodeKind === 'elite' ? 1.15 : 1;
        const mainIdx = mainChain.indexOf(p);
        const isLatePlanet = mainIdx >= Math.max(3, mainChain.length - 2) || !!p.isBranch;

        let kind: EnemyKind;
        if (p.isBranch && rng() < 0.38) {
          kind = 'crystal';
        } else if (p.kind === 'crumble' || p.kind === 'phase') {
          kind = clampedSector === 3 ? 'phase_worm' : 'crawler';
        } else {
          kind = pickBiomeNormalEnemy(clampedSector, isLatePlanet, rng);
        }

        if (kind === 'crawler' || kind === 'crystal' || kind === 'ice_beetle' || kind === 'spark_bug' || kind === 'phase_worm' || isHoverEnemyKind(kind)) {
          const eAng = rng() * Math.PI * 2;
          enemies.push(createEnemy(p, kind, eAng, eliteNodeMult));
        } else {
          // Stationary ranged enemy: strictly outside safe jump corridors
          let placed = false;
          for (let tries = 0; tries < 12; tries++) {
            const tAng = rng() * Math.PI * 2 - Math.PI;
            if (isAngleSafeFrom(p.id, tAng, 0.55)) {
              enemies.push(createEnemy(p, kind, tAng, eliteNodeMult));
              markSafe(p.id, tAng);
              placed = true;
              break;
            }
          }
          if (!placed) {
            enemies.push(createEnemy(p, 'crawler', rng() * Math.PI * 2, eliteNodeMult));
          }
        }
      }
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
