import {
  angleDiff,
  createRng,
  planetOuterRadius,
  pointOnPlanetAtAngle,
} from './math';
import type {
  Enemy,
  EnemyKind,
  LevelState,
  MapNodeKind,
  Monster,
  MonsterCore,
  Pickup,
  Planet,
  PlanetKind,
  SpikeHazard,
} from './types';

const BOSS_NAMES = ['暴食星鲸 · 格鲁特', '深海吞星兽 · 利维坦', '虚空大胃王 · 阿撒托斯'];

interface SafeZones {
  angles: number[]; // local angles that must stay spike-free
}

export function generateLevel(
  sectorIndex: number,
  nodeKind: MapNodeKind,
  seed: number,
  crumbleDelayBonus = 0
): LevelState {
  const rng = createRng(seed);
  let nextId = 1;
  const planets: Planet[] = [];
  const spikes: SpikeHazard[] = [];
  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  const safeZones = new Map<number, SafeZones>();

  const markSafe = (planetId: number, angle: number) => {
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

  const moveRadius = (p: Planet): number => Math.hypot(p.moveAmpX, p.moveAmpY);

  const overlapsExisting = (
    x: number,
    y: number,
    outerR: number,
    minClearance = 68,
    candMoveR = 0
  ): boolean => {
    for (const p of planets) {
      const d = Math.hypot(x - p.baseX, y - p.baseY);
      const requiredClearance = Math.max(minClearance, candMoveR + moveRadius(p) + 16);
      const minD = outerR + planetOuterRadius(p) + requiredClearance;
      if (d < minD) return true;
    }
    return false;
  };

  const makePlanet = (
    x: number,
    y: number,
    kind: PlanetKind,
    forceCircle = false,
    sizeScale = 1
  ): Planet => {
    const useBox = !forceCircle && kind !== 'monster' && kind !== 'start' && rng() < 0.34;
    const radius = Math.round((48 + rng() * 24) * sizeScale);
    const halfW = Math.round((44 + rng() * 26) * sizeScale);
    const halfH = Math.round((34 + rng() * 18) * sizeScale);
    const cornerR = Math.min(20, Math.floor(Math.min(halfW, halfH) * 0.45));

    const moving = kind === 'moving';
    let moveAmpX = 0;
    let moveAmpY = 0;
    if (moving) {
      const moveMode = rng();
      if (moveMode < 0.38) {
        moveAmpX = 28 + rng() * 14;
      } else if (moveMode < 0.76) {
        moveAmpY = 28 + rng() * 14;
      } else {
        moveAmpX = 22 + rng() * 10;
        moveAmpY = 22 + rng() * 10;
      }
    }
    const rot = useBox ? (rng() - 0.5) * 0.7 : 0;
    const spinSpeed =
      kind === 'normal' && useBox && rng() < 0.25 ? (rng() < 0.5 ? 1 : -1) * (0.28 + rng() * 0.22) : 0;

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
      gravityRadius: 285,
      gravityStrength: 780,
      kind,
      moveAmpX,
      moveAmpY,
      moveFreq: moving ? 1.15 + rng() * 0.45 : 0,
      movePhase: rng() * Math.PI * 2,
      crumbleState: 'solid',
      crumbleTimer: 0,
      crumbleDuration: 1.4 + crumbleDelayBonus,
      respawnDuration: 3.4,
      respawnFlash: 0,
      seed: Math.floor(rng() * 10000),
    };
  };

  const createEnemy = (p: Planet, kind: EnemyKind, ang: number, eliteMult = 1): Enemy => {
    const altitude =
      kind === 'crawler'
        ? 13
        : kind === 'spitter' || kind === 'turret' || kind === 'crystal'
          ? 14
          : 15;
    const pt = pointOnPlanetAtAngle(p, ang, altitude);

    if (kind === 'crystal') {
      const difficulty = 1 + sectorIndex * 0.55 + (nodeKind === 'elite' ? 0.65 : 0);
      const hp = Math.round(28 * difficulty);
      return {
        id: nextId++,
        kind: 'crystal',
        planetId: p.id,
        angle: ang,
        dir: 0,
        speed: 0,
        x: pt.x,
        y: pt.y,
        nx: pt.nx,
        ny: pt.ny,
        radius: 16,
        hp,
        maxHp: hp,
        fireTimer: 99,
        fireInterval: 99,
        chargeProgress: 0,
        aimAngle: 0,
        hitFlash: 0,
        stunTimer: 0,
        dead: false,
        rewardDiamonds: 7,
      };
    }

    if (kind === 'crawler') {
      const hp = Math.round((22 + sectorIndex * 12) * eliteMult);
      return {
        id: nextId++,
        kind: 'crawler',
        planetId: p.id,
        angle: ang,
        dir: rng() < 0.5 ? 1 : -1,
        speed: 0.85 + rng() * 0.35 + sectorIndex * 0.12,
        x: pt.x,
        y: pt.y,
        nx: pt.nx,
        ny: pt.ny,
        radius: 13,
        hp,
        maxHp: hp,
        fireTimer: 99,
        fireInterval: 99,
        chargeProgress: 0,
        aimAngle: 0,
        hitFlash: 0,
        stunTimer: 0,
        dead: false,
        rewardDiamonds: 3,
      };
    }

    if (kind === 'spitter') {
      const hp = Math.round((24 + sectorIndex * 12) * eliteMult);
      return {
        id: nextId++,
        kind: 'spitter',
        planetId: p.id,
        angle: ang,
        dir: 0,
        speed: 0,
        x: pt.x,
        y: pt.y,
        nx: pt.nx,
        ny: pt.ny,
        radius: 14,
        hp,
        maxHp: hp,
        fireTimer: 1.2 + rng() * 1.4,
        fireInterval: Math.max(2.1, 3.2 - sectorIndex * 0.35),
        chargeProgress: 0,
        aimAngle: 0,
        hitFlash: 0,
        stunTimer: 0,
        dead: false,
        rewardDiamonds: 4,
      };
    }

    if (kind === 'laser_tower') {
      const hp = Math.round((30 + sectorIndex * 14) * eliteMult);
      return {
        id: nextId++,
        kind: 'laser_tower',
        planetId: p.id,
        angle: ang,
        dir: 0,
        speed: 0,
        x: pt.x,
        y: pt.y,
        nx: pt.nx,
        ny: pt.ny,
        radius: 15,
        hp,
        maxHp: hp,
        fireTimer: 1.6 + rng() * 1.5,
        fireInterval: Math.max(2.8, 4.0 - sectorIndex * 0.4),
        chargeProgress: 0,
        aimAngle: 0,
        hitFlash: 0,
        stunTimer: 0,
        dead: false,
        rewardDiamonds: 5,
      };
    }

    if (kind === 'bomber') {
      const hp = Math.round((28 + sectorIndex * 13) * eliteMult);
      return {
        id: nextId++,
        kind: 'bomber',
        planetId: p.id,
        angle: ang,
        dir: 0,
        speed: 0,
        x: pt.x,
        y: pt.y,
        nx: pt.nx,
        ny: pt.ny,
        radius: 15,
        hp,
        maxHp: hp,
        fireTimer: 1.3 + rng() * 1.4,
        fireInterval: Math.max(2.3, 3.4 - sectorIndex * 0.35),
        chargeProgress: 0,
        aimAngle: 0,
        hitFlash: 0,
        stunTimer: 0,
        dead: false,
        rewardDiamonds: 4,
      };
    }

    // turret
    const hp = Math.round((28 + sectorIndex * 14) * eliteMult);
    return {
      id: nextId++,
      kind: 'turret',
      planetId: p.id,
      angle: ang,
      dir: 0,
      speed: 0,
      x: pt.x,
      y: pt.y,
      nx: pt.nx,
      ny: pt.ny,
      radius: 15,
      hp,
      maxHp: hp,
      fireTimer: 1.5 + rng() * 1.4,
      fireInterval: Math.max(2.4, 3.6 - sectorIndex * 0.35),
      chargeProgress: 0,
      aimAngle: 0,
      hitFlash: 0,
      stunTimer: 0,
      dead: false,
      rewardDiamonds: 4,
    };
  };

  let monster: Monster;

  if (nodeKind === 'boss') {
    // ===== BOSS ARENA CONSTELLATION =====
    // Center giant Boss Planet surrounded by 4-5 reachable orbital combat planets!
    const bossPlanet = makePlanet(0, 0, 'monster', true, 1.65);
    bossPlanet.radius = 96;
    bossPlanet.gravityRadius = 320;
    planets.push(bossPlanet);

    const ringCount = 5;
    const ringPlanets: Planet[] = [];
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2 - Math.PI / 2;
      const orbitDist = 250 + (i % 2 === 0 ? 10 : -8);
      const px = Math.cos(a) * orbitDist;
      const py = Math.sin(a) * orbitDist;

      let kind: PlanetKind = 'normal';
      if (i === 0) kind = 'start';
      else if (i === 2) kind = 'crumble';
      else if (i === 4) kind = 'bounce';
      else if (i === 3 && sectorIndex >= 1) kind = 'ice';

      const p = makePlanet(px, py, kind, i === 0, 0.92);
      p.radius = Math.min(p.radius, 56);
      planets.push(p);
      ringPlanets.push(p);

      // Safe zone facing boss center & player spawn
      markSafe(p.id, Math.atan2(-py, -px) - p.rotation);
      if (i === 0) {
        markSafe(p.id, -Math.PI / 2);
      }
    }

    // Add a few diamonds & flavor orbs around the ring planets
    for (let i = 1; i < ringPlanets.length; i++) {
      const p = ringPlanets[i];
      for (let d = 0; d < 2; d++) {
        const ang = (d / 2) * Math.PI * 2 + rng() * 0.8;
        const pt = pointOnPlanetAtAngle(p, ang, 24);
        pickups.push({
          id: nextId++,
          kind: d === 0 ? 'flavor' : 'diamond',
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
          value: d === 0 ? 1 : 3,
        });
      }
      // 1-2 light outer enemies (crawler in Sector 0; spitter/bomber in Sector 1-2)
      if (sectorIndex === 0 && i === 1) {
        const ang = Math.atan2(p.y, p.x) - p.rotation;
        enemies.push(createEnemy(p, 'crawler', ang, 1));
      } else if (sectorIndex >= 1 && (i === 1 || i === 3)) {
        const ang = Math.atan2(p.y, p.x) - p.rotation;
        if (isAngleSafeFrom(p.id, ang, 0.55)) {
          const kind: EnemyKind = i === 1 ? 'spitter' : 'bomber';
          enemies.push(createEnemy(p, kind, ang, 1));
        }
      }
    }

    // Boss monster perched on top of boss planet with orbiting Parasitic Cores
    const coreCount = 3 + sectorIndex;
    const cores: MonsterCore[] = [];
    for (let c = 0; c < coreCount; c++) {
      const ca = (c / coreCount) * Math.PI * 2;
      const dist = bossPlanet.radius + 54;
      cores.push({
        id: nextId++,
        orbitAngle: ca,
        orbitDist: dist,
        x: Math.cos(ca) * dist,
        y: Math.sin(ca) * dist,
        radius: 17,
        hp: 65 + sectorIndex * 40,
        maxHp: 65 + sectorIndex * 40,
        hitFlash: 0,
        dead: false,
      });
    }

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
      bossName: BOSS_NAMES[sectorIndex % BOSS_NAMES.length],
      cores,
      bossFireTimer: 2.2,
      bossPhaseAngle: 0,
      bossPatternIndex: 0,
      bossTelegraph: 0,
      vulnerable: false,
      fed: false,
    };
  } else {
    // ===== GOLDEN PATH PROCEDURAL STAR-CLUSTER =====
    const mainCount =
      nodeKind === 'treasure'
        ? 4
        : nodeKind === 'elite'
          ? 6 + Math.min(2, sectorIndex)
          : 5 + Math.min(2, sectorIndex);

    const startPlanet = makePlanet(0, 0, 'start', true, 1.05);
    startPlanet.radius = 58;
    planets.push(startPlanet);
    markSafe(startPlanet.id, -Math.PI / 2);

    const mainChain: Planet[] = [startPlanet];
    let heading = -0.2 + (rng() - 0.5) * 0.5;

    for (let i = 1; i < mainCount; i++) {
      const prev = mainChain[mainChain.length - 1];
      const isLast = i === mainCount - 1;

      let kind: PlanetKind = 'normal';
      if (isLast) {
        kind = 'monster';
      } else if (nodeKind === 'treasure') {
        kind = i === 1 ? 'bounce' : 'normal';
      } else {
        const roll = rng();
        if (roll < 0.24) kind = 'crumble';
        else if (roll < 0.42) kind = 'bounce';
        else if (roll < 0.56) kind = 'ice';
        else if (roll < 0.72) kind = 'moving';
        else kind = 'normal';
      }

      let placed: Planet | null = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        const turn = (rng() - 0.5) * 1.15;
        const candAngle = heading + turn;
        const candidate = makePlanet(0, 0, kind, isLast, isLast ? 1.12 : 1);
        // Physics-validated jump surface-to-surface gap: 82..126px (always comfortably jumpable!)
        const minDynamicGap = moveRadius(prev) + moveRadius(candidate) + 18;
        const surfaceGap = Math.max(82 + rng() * 44, minDynamicGap);
        const dist = planetOuterRadius(prev) + planetOuterRadius(candidate) + surfaceGap;
        const cx = prev.baseX + Math.cos(candAngle) * dist;
        const cy = prev.baseY + Math.sin(candAngle) * dist;

        if (!overlapsExisting(cx, cy, planetOuterRadius(candidate), 64, moveRadius(candidate))) {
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

      // Guaranteed fallback along clear rightward vector
      if (!placed) {
        const candidate = makePlanet(0, 0, kind, isLast, isLast ? 1.12 : 1);
        const dist = planetOuterRadius(prev) + planetOuterRadius(candidate) + 100;
        candidate.x = prev.baseX + dist;
        candidate.y = prev.baseY;
        candidate.baseX = candidate.x;
        candidate.baseY = candidate.y;
        candidate.prevX = candidate.x;
        candidate.prevY = candidate.y;
        placed = candidate;
        heading = 0;
      }

      planets.push(placed);
      mainChain.push(placed);

      // Mark safe jump corridor angles on both prev and placed planets
      const dirToNext = Math.atan2(placed.baseY - prev.baseY, placed.baseX - prev.baseX);
      const dirToPrev = dirToNext + Math.PI;
      markSafe(prev.id, dirToNext - prev.rotation);
      markSafe(placed.id, dirToPrev - placed.rotation);
    }

    // Add 1-2 Risk/Reward Branch Planets off the middle of the chain
    const branchCount = nodeKind === 'treasure' ? 2 : 1 + (rng() < 0.55 ? 1 : 0);
    const branchPlanets: Planet[] = [];
    for (let b = 0; b < branchCount; b++) {
      const hostIdx = 1 + Math.floor(rng() * Math.max(1, mainChain.length - 2));
      const host = mainChain[hostIdx];
      for (let attempt = 0; attempt < 20; attempt++) {
        const sideAngle = rng() * Math.PI * 2;
        const bKind: PlanetKind = rng() < 0.4 ? 'crumble' : 'normal';
        const bp = makePlanet(0, 0, bKind, false, 0.88);
        bp.isBranch = true;
        const dist = planetOuterRadius(host) + planetOuterRadius(bp) + Math.max(92, moveRadius(host) + 20);
        const bx = host.baseX + Math.cos(sideAngle) * dist;
        const by = host.baseY + Math.sin(sideAngle) * dist;
        if (!overlapsExisting(bx, by, planetOuterRadius(bp), 60, moveRadius(bp))) {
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

    // Place Monster on the final planet (away from arrival angle so you run around or jump to it)
    const endPlanet = mainChain[mainChain.length - 1];
    const prevToEnd = mainChain[mainChain.length - 2];
    const arrivalAngle = Math.atan2(prevToEnd.baseY - endPlanet.baseY, prevToEnd.baseX - endPlanet.baseX);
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
      bossName: '',
      cores: [],
      bossFireTimer: 0,
      bossPhaseAngle: 0,
      bossPatternIndex: 0,
      bossTelegraph: 0,
      vulnerable: true,
      fed: false,
    };

    // Populate hazards, enemies, diamonds, and seasoning orbs
    for (let i = 1; i < planets.length; i++) {
      const p = planets[i];
      if (p.kind === 'start') continue;
      const isEnd = p.id === endPlanet.id;

      // Diamonds & Flavor orbs
      const diamondCount = p.isBranch ? 4 : nodeKind === 'treasure' ? 4 : 2;
      for (let d = 0; d < diamondCount; d++) {
        const ang = (d / diamondCount) * Math.PI * 2 + rng() * 0.5;
        if (isEnd && Math.abs(angleDiff(ang, monsterLocalAngle)) < 0.75) continue;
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
          value: p.isBranch ? 3 : 2,
        });
      }

      // Flavor orb (seasoning!) on branch planets & select main planets
      if (p.isBranch || (!isEnd && rng() < 0.48)) {
        const fang = rng() * Math.PI * 2;
        const pt = pointOnPlanetAtAngle(p, fang, 28);
        pickups.push({
          id: nextId++,
          kind: 'flavor',
          x: pt.x,
          y: pt.y,
          planetId: p.id,
          angle: fang,
          altitude: 28,
          vx: 0,
          vy: 0,
          freeFlying: false,
          collected: false,
          bobPhase: rng() * Math.PI * 2,
          value: 1,
        });
      }

      // Heart pickup on treasure rooms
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

      if (nodeKind === 'treasure' && !p.isBranch) continue;

      // Spikes: ZERO on start, monster/end, crumble, bounce, or treasure stages.
      // Very sparse & compact elsewhere so dodging diverse enemy attacks is the main focus.
      if (
        !isEnd &&
        nodeKind !== 'treasure' &&
        p.kind !== 'monster' &&
        p.kind !== 'crumble' &&
        p.kind !== 'bounce'
      ) {
        const spikeChance = sectorIndex === 0 ? 0.1 : sectorIndex === 1 ? 0.18 : 0.24;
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
              markSafe(p.id, sAng); // prevent enemies from overlapping spike group
              break;
            }
          }
        }
      }

      // Enemies: diverse attack roster (spitter, bomber, laser_tower, turret, crawler, plus branch crystals)
      if (!isEnd) {
        if (nodeKind === 'treasure') {
          if (p.isBranch && rng() < 0.7) {
            const cAng = rng() * Math.PI * 2;
            enemies.push(createEnemy(p, 'crystal', cAng, 1));
          }
          continue;
        }

        const spawnChance =
          nodeKind === 'elite'
            ? 0.8
            : sectorIndex === 0
              ? 0.55
              : sectorIndex === 1
                ? 0.65
                : 0.72;

        if (rng() < spawnChance) {
          const eliteMult = nodeKind === 'elite' ? 1.2 : 1;
          const mainIdx = mainChain.indexOf(p);
          const isLatePlanet = mainIdx >= Math.max(3, mainChain.length - 2) || !!p.isBranch;

          let kind: EnemyKind;
          if (p.isBranch && rng() < 0.42) {
            kind = 'crystal';
          } else if (p.kind === 'crumble') {
            kind = 'crawler';
          } else {
            const roll = rng();
            if (sectorIndex === 0 && nodeKind !== 'elite') {
              if (!isLatePlanet) {
                if (roll < 0.3) kind = 'spitter';
                else if (roll < 0.58) kind = 'crawler';
                else if (roll < 0.82) kind = 'bomber';
                else kind = 'turret';
              } else {
                if (roll < 0.26) kind = 'spitter';
                else if (roll < 0.5) kind = 'bomber';
                else if (roll < 0.7) kind = 'crawler';
                else if (roll < 0.86) kind = 'turret';
                else kind = 'laser_tower';
              }
            } else if (sectorIndex === 0 && nodeKind === 'elite') {
              if (roll < 0.24) kind = 'spitter';
              else if (roll < 0.46) kind = 'bomber';
              else if (roll < 0.64) kind = 'laser_tower';
              else if (roll < 0.82) kind = 'turret';
              else kind = 'crawler';
            } else if (sectorIndex === 1) {
              if (roll < 0.22) kind = 'spitter';
              else if (roll < 0.44) kind = 'laser_tower';
              else if (roll < 0.66) kind = 'bomber';
              else if (roll < 0.84) kind = 'turret';
              else kind = 'crawler';
            } else {
              if (roll < 0.26) kind = 'laser_tower';
              else if (roll < 0.49) kind = 'bomber';
              else if (roll < 0.71) kind = 'spitter';
              else if (roll < 0.88) kind = 'turret';
              else kind = 'crawler';
            }
          }

          if (kind === 'crawler' || kind === 'crystal') {
            const eAng = rng() * Math.PI * 2;
            enemies.push(createEnemy(p, kind, eAng, eliteMult));
          } else {
            // Stationary ranged enemy: strictly outside safe jump corridors
            let placed = false;
            for (let tries = 0; tries < 12; tries++) {
              const tAng = rng() * Math.PI * 2 - Math.PI;
              if (isAngleSafeFrom(p.id, tAng, 0.55)) {
                enemies.push(createEnemy(p, kind, tAng, eliteMult));
                markSafe(p.id, tAng);
                placed = true;
                break;
              }
            }
            if (!placed) {
              const fallbackAng = rng() * Math.PI * 2;
              enemies.push(createEnemy(p, 'crawler', fallbackAng, eliteMult));
            }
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
    const r = planetOuterRadius(p) + 460;
    minX = Math.min(minX, p.baseX - r);
    maxX = Math.max(maxX, p.baseX + r);
    minY = Math.min(minY, p.baseY - r);
    maxY = Math.max(maxY, p.baseY + r);
  }

  const flavorTotal = pickups.filter((p) => p.kind === 'flavor').length;
  const stageTitles: Record<MapNodeKind, string> = {
    normal: '星群探索 · 喂饱饥饿巨兽',
    elite: '高危星域 · 丰厚悬赏',
    treasure: '补给星群 · 丰收时刻',
    shop: '星际商店',
    boss: `星域巨兽 · ${monster.bossName}`,
  };

  return {
    sectorIndex,
    nodeKind,
    planets,
    spikes,
    enemies,
    monster,
    pickups,
    projectiles: [],
    beams: [],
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
    flavorCollected: 0,
    flavorTotal,
    diamondsCollected: 0,
    killsInStage: 0,
    stageCompleteTimer: 0,
    stageBannerTimer: 2.3,
    stageTitle: stageTitles[nodeKind],
    lockTarget: null,
    shakeTime: 0,
    shakeIntensity: 0,
    hitstopTimer: 0,
  };
}
