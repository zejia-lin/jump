import { sfx } from './audio';
import { getStageDifficulty } from './data/biomes';
import { getCharacter } from './data/characters';
import {
  angleDiff,
  clamp,
  dot,
  isPlanetSolid,
  lerp,
  normalize,
  planetOuterRadius,
  pointOnPlanetAtAngle,
  samplePlanetSurface,
} from './math';
import {
  applyStyleHitPenalty,
  awardStylePoints,
  getStyleBuffs,
  initPlayerStyleFields,
  notifyStyleLandNewPlanet,
} from './styleRank';
import type {
  DroppedWeapon,
  LevelState,
  Planet,
  PlayerState,
  RunState,
  StagePoi,
  Vec2,
  WormholePortal,
} from './types';

export interface MovementInput {
  moveDir: number; // -1 CCW, 0 none, +1 CW
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  jumpJustReleased: boolean;
  dashJustPressed?: boolean;
}

export interface PhysicsHooks {
  onAegisPop?: () => void;
  onShieldBreak?: () => void;
  onJump?: () => void;
  onLandNewPlanet?: (planet: Planet, peakAltitude: number) => void;
  onMeteorSlam?: (peakAltitude: number) => void;
}

const MOLTEN_COOL_DUR = 3.2;
const MOLTEN_WARN_DUR = 1.1;
const MOLTEN_HOT_DUR = 1.8;

const PHASE_SOLID_DUR = 3.2;
const PHASE_FADE_DUR = 0.9;

const springTargetByPlayer = new WeakMap<
  PlayerState,
  {
    tx: number;
    ty: number;
    speed: number;
    targetPlanetId: number | null;
    hostPlanetId: number;
    sourceSpringId: number;
    sourcePlanetId: number;
    releasedForLanding?: boolean;
  }
>();
const springLandingGraceByPlayer = new WeakMap<PlayerState, number>();
const PHASE_GHOST_DUR = 2.1;

export function spawnParticles(
  level: LevelState,
  x: number,
  y: number,
  count: number,
  color: string,
  speedMin = 40,
  speedMax = 190,
  sizeMin = 3,
  sizeMax = 7,
  shape: 'circle' | 'square' | 'diamond' = 'circle'
): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    const life = 0.25 + Math.random() * 0.35;
    level.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
      life,
      maxLife: life,
      shape,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 9,
    });
  }
}

export function addFloatingText(
  level: LevelState,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
  critPulse = false
): void {
  level.floatingTexts.push({
    x,
    y,
    vy: -55,
    text,
    color,
    life: 0.75,
    maxLife: 0.75,
    scale,
    ...(critPulse ? { critPulse: true } : {}),
  });
}

export function addScreenShake(level: LevelState, intensity: number, duration = 0.18): void {
  level.shakeIntensity = Math.max(level.shakeIntensity, intensity);
  level.shakeTime = Math.max(level.shakeTime, duration);
}

export function createInitialPlayer(level: LevelState, run: RunState): PlayerState {
  const char = getCharacter(run.characterId);
  const startPlanet = level.planets.find((p) => p.kind === 'start') ?? level.planets[0];
  const spawnAngle = -Math.PI / 2;
  const pt = pointOnPlanetAtAngle(startPlanet, spawnAngle, 14);

  const player: PlayerState = {
    x: pt.x,
    y: pt.y,
    vx: 0,
    vy: 0,
    radius: 13,
    nx: pt.nx,
    ny: pt.ny,
    facing: 1,
    grounded: true,
    planetId: startPlanet.id,
    gravityPlanetId: startPlanet.id,
    lastSafePlanetId: startPlanet.id,
    lastSafeAngle: spawnAngle,

    coyoteTimer: 0.13,
    jumpBufferTimer: 0,
    airJumpsLeft: run.mods.extraJumps,
    jumpHeld: false,

    // Orbit Flow signals
    justJumped: false,
    peakAltitude: 0,
    landedNewPlanetTimer: 0,
    landedFirstHitReady: false,
    lastLandedPlanetId: startPlanet.id,
    stayOnPlanetTimer: 0,
    pulseBoostTimer: 0,
    stareyeBoostTimer: 0,
    slingshotTimer: 0,
    slingshotShotReady: false,
    springFlightTimer: 0,
    quickSwapTimer: 0,
    skillVaultTimer: 0,
    grazeCooldown: 0,
    shotsFiredCount: 0,
    mpSpentAccum: 0,
    voltChargeBonus: false,
    wingmanTimer: 0,
    gatlingHeat: 0,
    railChargeTimer: 0,
    plasmaTargetId: null,
    plasmaRampStack: 0,
    cycloneActive: false,

    // Cooldowns & status
    tacticalCooldown: 0,
    tacticalMaxCooldown: char.tacticalSkillCooldown * run.mods.cooldownMult,
    fireCooldown: 0,
    invulnTimer: 0,
    hazardTickTimer: 0,
    portalCooldown: 0,
    chillTimer: 0,
    aegisShieldHp: 0,
    aegisTimer: 0,

    // Dash (冲刺 + 短暂无敌)
    dashTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: 1.1,
    dashMode: 'none',
    dashDirX: 1,
    dashDirY: 0,
    dashGroundDir: 1,
    evadeEmpoweredShots: 0,
    evadeEmpoweredTimer: 0,
    evadeDodgedThisDash: false,
    dashGhosts: [],

    // Animation
    runCycle: 0,
    squashX: 1,
    squashY: 1,
    scarfTrail: [],
    eaten: false,
  };
  initPlayerStyleFields(player);
  return player;
}

export function findPlanetById(level: LevelState, id: number | null): Planet | undefined {
  if (id === null) return undefined;
  return level.planets.find((p) => p.id === id);
}

const CLEAR_SURFACE_OFFSETS: readonly number[] = (() => {
  const offsets: number[] = [0];
  const step = 0.2;
  for (let k = 1; k * step < Math.PI - 1e-6; k++) {
    const d = k * step;
    offsets.push(d, -d);
  }
  offsets.push(Math.PI);
  return offsets;
})();

function collectSurfaceObstacles(
  level: LevelState,
  planet: Planet,
  minClearance: number
): Array<{ x: number; y: number; requiredDist: number }> {
  const obstacles: Array<{ x: number; y: number; requiredDist: number }> = [];

  for (const portal of level.portals) {
    obstacles.push({
      x: portal.x,
      y: portal.y,
      requiredDist: portal.radius + minClearance,
    });
  }

  for (const poi of level.pois) {
    obstacles.push({
      x: poi.x,
      y: poi.y,
      requiredDist: poi.radius + minClearance + 14,
    });
  }

  for (const spring of level.springs) {
    obstacles.push({
      x: spring.x,
      y: spring.y,
      requiredDist: 56,
    });
  }

  for (const spike of level.spikes) {
    if (spike.dead) continue;
    const host =
      spike.planetId === planet.id
        ? planet
        : level.planets
          ? findPlanetById(level, spike.planetId)
          : undefined;
    if (!host) continue;
    const count = Math.max(1, spike.count);
    for (let i = 0; i < count; i++) {
      const offset = count > 1 ? (i - (count - 1) / 2) * (spike.widthAngle / (count - 1)) : 0;
      const sp = pointOnPlanetAtAngle(host, spike.angle + offset, 9);
      obstacles.push({
        x: sp.x,
        y: sp.y,
        requiredDist: 44,
      });
    }
  }

  for (const barrel of level.barrels) {
    if (barrel.dead) continue;
    obstacles.push({
      x: barrel.x,
      y: barrel.y,
      requiredDist: barrel.radius + 36,
    });
  }

  if (level.monster && level.monster.planetId === planet.id) {
    obstacles.push({
      x: level.monster.x,
      y: level.monster.y,
      requiredDist: level.monster.radius + 56,
    });
  }

  for (const dw of level.droppedWeapons) {
    obstacles.push({
      x: dw.x,
      y: dw.y,
      requiredDist: 46,
    });
  }

  return obstacles;
}

/**
 * Finds the surface angle on `planet` closest to `preferredAngle` whose world position
 * at `altitude` clears portals, POIs, springs, spikes, live barrels, the planet's monster,
 * and existing dropped weapons. Falls back to maximizing the worst-case clearance margin.
 */
export function findClearSurfaceAngle(
  level: LevelState,
  planet: Planet,
  preferredAngle: number,
  altitude = 18,
  minClearance = 56
): number {
  const obstacles = collectSurfaceObstacles(level, planet, minClearance);

  let bestAngle = preferredAngle;
  let bestMargin = -Infinity;

  for (const offset of CLEAR_SURFACE_OFFSETS) {
    const angle = preferredAngle + offset;
    const pt = pointOnPlanetAtAngle(planet, angle, altitude);

    let minMargin = Infinity;
    for (const obs of obstacles) {
      const margin = Math.hypot(pt.x - obs.x, pt.y - obs.y) - obs.requiredDist;
      if (margin < minMargin) {
        minMargin = margin;
      }
    }

    if (minMargin >= 0) {
      return angle;
    }
    if (minMargin > bestMargin) {
      bestMargin = minMargin;
      bestAngle = angle;
    }
  }

  return bestAngle;
}

/**
 * After landing on a normal main-route planet from a dead-end branch / star-cluster return spring,
 * spawns a golden return springpad on the side flank of the landing planet so the player can
 * bounce back to that remote branch tip anytime — strictly OFF the arrival flight path & OFF
 * the player's landing spot so accidental back-and-forth ping-pong bouncing can NEVER happen!
 */
function maybeSpawnPairedReturnSpring(
  level: LevelState,
  player: PlayerState,
  landingPlanet: Planet
): void {
  const spInfo = springTargetByPlayer.get(player);
  if (!spInfo) return;
  if (landingPlanet.id === spInfo.sourcePlanetId) return;
  if (landingPlanet.kind !== 'normal' && landingPlanet.kind !== 'start') return;

  const sourceSpring = level.springs.find((s) => s.id === spInfo.sourceSpringId);
  if (!sourceSpring || !sourceSpring.isBranchReturn || sourceSpring.pairedReturnSpawned) return;

  const originPlanet = level.planets.find((pl) => pl.id === spInfo.sourcePlanetId);
  if (!originPlanet || !isPlanetSolid(originPlanet)) return;
  if (originPlanet.kind !== 'normal' && originPlanet.kind !== 'start') return;

  // Compute angles to strictly avoid:
  // 1) player's exact landing angle (never spawn beneath/beside player's feet!)
  // 2) incoming arrival path angle from originPlanet -> landingPlanet (never sit on the flight corridor!)
  const landingAngle = Math.atan2(player.y - landingPlanet.y, player.x - landingPlanet.x) - landingPlanet.rotation;
  const incomingAngle = Math.atan2(originPlanet.y - landingPlanet.y, originPlanet.x - landingPlanet.x) - landingPlanet.rotation;

  const forbiddenAngles: number[] = [
    ...level.springs.filter((s) => s.planetId === landingPlanet.id).map((s) => s.angle),
    ...level.portals.filter((pt) => pt.planetId === landingPlanet.id).map((pt) => pt.angle),
    ...level.pois.filter((poi) => poi.planetId === landingPlanet.id).map((poi) => poi.angle),
    ...level.spikes.filter((sk) => sk.planetId === landingPlanet.id).map((sk) => sk.angle),
    ...level.barrels.filter((b) => b.planetId === landingPlanet.id).map((b) => b.angle),
    ...level.droppedWeapons.filter((dw) => dw.planetId === landingPlanet.id).map((dw) => dw.angle),
  ];

  // Sample side-flank & back-shoulder offsets strictly OFF the incoming path (±1.05..±2.65 rad)
  const flankOffsets = [1.25, -1.25, 1.55, -1.55, 1.85, -1.85, 2.15, -2.15, 2.5, -2.5, 1.05, -1.05];
  let bestAngle: number | null = null;
  let bestScore = -Infinity;

  for (const off of flankOffsets) {
    const candAngle = incomingAngle + off;
    const distFromLanding = Math.abs(angleDiff(candAngle, landingAngle));
    const distFromIncoming = Math.abs(angleDiff(candAngle, incomingAngle));
    if (distFromLanding < 1.45) continue; // >= ~83° away from player's feet!
    if (distFromIncoming < 0.98) continue; // >= ~56° off the incoming flight corridor!

    let blocked = false;
    for (const fa of forbiddenAngles) {
      if (Math.abs(angleDiff(candAngle, fa)) < 0.7) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const pt = pointOnPlanetAtAngle(landingPlanet, candAngle, 12);
    for (const other of level.planets) {
      if (other.id === landingPlanet.id || !isPlanetSolid(other)) continue;
      const dOther = Math.hypot(pt.x - other.x, pt.y - other.y) - planetOuterRadius(other);
      if (dOther < 42) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Prefer clean lateral flank (~1.3..1.8 rad off incoming) that is well clear of player landing angle
    const flankIdeal = 1.45;
    const score = distFromLanding * 1.4 - Math.abs(Math.abs(off) - flankIdeal) * 0.9;
    if (score > bestScore) {
      bestScore = score;
      bestAngle = candAngle;
    }
  }

  if (bestAngle === null) return;

  const padPt = pointOnPlanetAtAngle(landingPlanet, bestAngle, 6);
  const toTarget = normalize(originPlanet.baseX - padPt.x, originPlanet.baseY - padPt.y);
  // Launch cleanly along the side shoulder outward from landingPlanet toward originPlanet
  const rawLaunch = normalize(
    toTarget.x * 0.84 + padPt.nx * 0.44,
    toTarget.y * 0.84 + padPt.ny * 0.44
  );
  const travelDist = Math.hypot(originPlanet.baseX - padPt.x, originPlanet.baseY - padPt.y);
  const launchSpeed = clamp(760 + travelDist * 0.34, 860, 2050);

  let maxId = 90000;
  for (const sp of level.springs) {
    if (sp.id >= maxId) maxId = sp.id + 1;
  }

  sourceSpring.pairedReturnSpawned = true;
  level.springs.push({
    id: maxId,
    planetId: landingPlanet.id,
    angle: bestAngle,
    x: padPt.x,
    y: padPt.y,
    nx: padPt.nx,
    ny: padPt.ny,
    targetX: originPlanet.baseX,
    targetY: originPlanet.baseY,
    launchDirX: rawLaunch.x,
    launchDirY: rawLaunch.y,
    launchSpeed,
    compressAnim: 0,
    color: '#ffd166',
    isBranchReturn: false,
    pairedReturnSpawned: true,
    spawnAnim: 1.0,
  });

  spawnParticles(level, padPt.x, padPt.y, 14, '#ffd166', 55, 190, 2.5, 5.5, 'diamond');
  spawnParticles(level, padPt.x, padPt.y, 8, '#00f5d4', 40, 140, 2, 4.5, 'circle');
  addFloatingText(level, padPt.x, padPt.y - 24, '回程弹簧已展开!', '#ffd166', 1.12);
}

/**
 * Shared dash maneuver helper (used by keyboard/touch Dash and Zephyr's Phase Evade tactical skill).
 * - Grounded on a solid planet: dashes rapidly along the planet's surface tangent in `moveDir || player.facing`.
 * - Airborne: dashes along current velocity direction (or facing tangent fallback if nearly stationary).
 */
export function triggerPlayerDash(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  moveDir = 0,
  opts?: { ignoreCooldown?: boolean; duration?: number }
): boolean {
  if (player.eaten || player.dashTimer > 0) return false;
  if (!opts?.ignoreCooldown && player.dashCooldown > 0) return false;

  if (!opts?.ignoreCooldown) {
    const cd = clamp(1.1 * run.mods.cooldownMult, 0.55, 1.3);
    player.dashMaxCooldown = cd;
    player.dashCooldown = cd;
  }

  const duration = opts?.duration ?? 0.26;
  player.dashTimer = duration;
  player.invulnTimer = Math.max(player.invulnTimer, Math.max(0.28, duration + 0.02));
  player.evadeDodgedThisDash = false;

  sfx.playDash();
  spawnParticles(level, player.x, player.y, 12, '#5cf2ff', 80, 240, 2.5, 6, 'diamond');
  addScreenShake(level, 2.4, 0.08);
  player.squashX = 1.35;
  player.squashY = 0.72;
  recordDashGhost(player, true);

  const activeGround = player.grounded ? findPlanetById(level, player.planetId) : undefined;
  if (player.grounded && activeGround && isPlanetSolid(activeGround)) {
    const dir: 1 | -1 =
      moveDir !== 0 ? (moveDir > 0 ? 1 : -1) : player.facing >= 0 ? 1 : -1;
    player.facing = dir;
    player.dashMode = 'ground';
    player.dashGroundDir = dir;
    const startSample = samplePlanetSurface(activeGround, player.x, player.y);
    player.nx = startSample.normal.x;
    player.ny = startSample.normal.y;
    player.dashDirX = startSample.tangentCW.x * dir;
    player.dashDirY = startSample.tangentCW.y * dir;
  } else {
    player.dashMode = 'air';
    player.grounded = false;
    player.planetId = null;
    player.springFlightTimer = 0;
    const prevSpring = springTargetByPlayer.get(player);
    if (!prevSpring?.releasedForLanding) {
      springTargetByPlayer.delete(player);
    }

    const spd = Math.hypot(player.vx, player.vy);
    if (spd >= 18) {
      player.dashDirX = player.vx / spd;
      player.dashDirY = player.vy / spd;
    } else {
      const faceSign = moveDir !== 0 ? (moveDir > 0 ? 1 : -1) : player.facing >= 0 ? 1 : -1;
      const fallbackTan = normalize(-player.ny * faceSign, player.nx * faceSign);
      player.dashDirX = fallbackTan.x;
      player.dashDirY = fallbackTan.y;
    }
    const airDashSpeed = 690;
    player.vx = player.dashDirX * airDashSpeed;
    player.vy = player.dashDirY * airDashSpeed;
  }

  return true;
}

function pushPlayerOutIfTrapped(p: Planet, player: PlayerState): void {
  const sample = samplePlanetSurface(p, player.x, player.y);
  if (sample.distance < player.radius) {
    player.x = sample.closest.x + sample.normal.x * (player.radius + 2);
    player.y = sample.closest.y + sample.normal.y * (player.radius + 2);
    player.vx += sample.normal.x * 165;
    player.vy += sample.normal.y * 165;
  }
}

export function sampleTrackPolyline(
  points: Vec2[],
  dist: number,
  loop: boolean
): { x: number; y: number; totalLen: number } {
  const n = points.length;
  if (n === 0) return { x: 0, y: 0, totalLen: 0 };
  if (n === 1) return { x: points[0].x, y: points[0].y, totalLen: 0 };

  const segCount = loop ? n : n - 1;
  let totalLen = 0;
  for (let i = 0; i < segCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    totalLen += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (totalLen <= 1e-6) {
    return { x: points[0].x, y: points[0].y, totalLen: 0 };
  }

  const targetDist = loop
    ? ((dist % totalLen) + totalLen) % totalLen
    : clamp(dist, 0, totalLen);

  let accum = 0;
  for (let i = 0; i < segCount; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen <= 1e-6) continue;
    if (accum + segLen >= targetDist || i === segCount - 1) {
      const t = clamp((targetDist - accum) / segLen, 0, 1);
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        totalLen,
      };
    }
    accum += segLen;
  }

  const fallback = loop ? points[0] : points[n - 1];
  return { x: fallback.x, y: fallback.y, totalLen };
}

export function updatePlanets(
  level: LevelState,
  player: PlayerState,
  dt: number,
  worldScale: number
): void {
  // Pass 1: Record previous transform & update non-orbiting planet states
  for (const p of level.planets) {
    p.prevX = p.x;
    p.prevY = p.y;
    p.prevRotation = p.rotation;

    if (p.spinSpeed !== 0) {
      p.rotation += p.spinSpeed * dt * worldScale;
    }

    if (p.respawnFlash > 0) {
      p.respawnFlash = Math.max(0, p.respawnFlash - dt * 2.5);
    }

    if (p.frozenOverlayTimer > 0) {
      p.frozenOverlayTimer = Math.max(0, p.frozenOverlayTimer - dt);
    }

    // Crumbling planet lifecycle: solid -> shaking (worldScale) -> collapsed -> respawn (full speed)
    if (p.kind === 'crumble') {
      if (p.crumbleState === 'shaking') {
        p.crumbleTimer += dt * worldScale;
        if (p.crumbleTimer >= p.crumbleDuration) {
          p.crumbleState = 'collapsed';
          p.crumbleTimer = 0;
          sfx.crumbleBreak();
          addScreenShake(level, 4, 0.14);
          spawnParticles(level, p.x, p.y, 18, '#ffbe76', 60, 210, 4, 9, 'square');
          if (player.planetId === p.id) {
            player.grounded = false;
            player.planetId = null;
          }
          if (level.coopPartner && level.coopPartner.player.planetId === p.id) {
            level.coopPartner.player.grounded = false;
            level.coopPartner.player.planetId = null;
          }
        }
      } else if (p.crumbleState === 'collapsed') {
        // Respawn countdown runs at full speed so Chrono Field never delays recovery
        p.crumbleTimer += dt;
        if (p.crumbleTimer >= p.respawnDuration) {
          p.crumbleState = 'solid';
          p.crumbleTimer = 0;
          p.respawnFlash = 1;
          sfx.crumbleRespawn();
          spawnParticles(level, p.x, p.y, 12, '#ffbe76', 35, 110, 3, 6, 'diamond');
          pushPlayerOutIfTrapped(p, player);
          if (level.coopPartner) {
            pushPlayerOutIfTrapped(p, level.coopPartner.player);
          }
        }
      }
    }

    // Molten pulse planet lifecycle (Sector 3): cool (3.2s) -> warning (1.1s) -> hot (1.8s) -> cool
    if (p.kind === 'molten') {
      p.moltenTimer += dt * worldScale;
      if (p.moltenState === 'cool' && p.moltenTimer >= MOLTEN_COOL_DUR) {
        p.moltenState = 'warning';
        p.moltenTimer = 0;
      } else if (p.moltenState === 'warning' && p.moltenTimer >= MOLTEN_WARN_DUR) {
        p.moltenState = 'hot';
        p.moltenTimer = 0;
        spawnParticles(level, p.x, p.y, 12, '#ff6348', 55, 155, 3, 6, 'diamond');
      } else if (p.moltenState === 'hot' && p.moltenTimer >= MOLTEN_HOT_DUR) {
        p.moltenState = 'cool';
        p.moltenTimer = 0;
      }
    }

    // Phase blink planet lifecycle (Sector 4): solid (3.2s) -> fading (0.9s) -> ghost (2.1s) -> solid
    if (p.kind === 'phase') {
      p.phaseTimer += dt * worldScale;
      if (p.phaseState === 'solid' && p.phaseTimer >= PHASE_SOLID_DUR) {
        p.phaseState = 'fading';
        p.phaseTimer = 0;
      } else if (p.phaseState === 'fading' && p.phaseTimer >= PHASE_FADE_DUR) {
        p.phaseState = 'ghost';
        p.phaseTimer = 0;
        spawnParticles(level, p.x, p.y, 12, '#e056fd', 45, 140, 3, 6, 'diamond');
        if (player.planetId === p.id) {
          player.grounded = false;
          player.planetId = null;
        }
        if (level.coopPartner && level.coopPartner.player.planetId === p.id) {
          level.coopPartner.player.grounded = false;
          level.coopPartner.player.planetId = null;
        }
      } else if (p.phaseState === 'ghost' && p.phaseTimer >= PHASE_GHOST_DUR) {
        p.phaseState = 'solid';
        p.phaseTimer = 0;
        p.respawnFlash = 1;
        spawnParticles(level, p.x, p.y, 10, '#ffffff', 35, 115, 3, 5, 'diamond');
        pushPlayerOutIfTrapped(p, player);
        if (level.coopPartner) {
          pushPlayerOutIfTrapped(p, level.coopPartner.player);
        }
      }
    }
  }

  // Pass 2a: Fixed-rail track planets (horizontal / vertical / L-shape ping-pong & closed-loop conveyor)
  for (const p of level.planets) {
    if (!p.trackPoints || p.trackPoints.length < 2) continue;

    const stepDt = dt * worldScale;
    const isLoop = Boolean(p.trackLoop);
    const speed = p.trackSpeed ?? 90;
    const initialSample = sampleTrackPolyline(p.trackPoints, p.trackProgress ?? 0, isLoop);
    const totalLen = initialSample.totalLen;

    if (totalLen <= 1e-6) {
      p.x = initialSample.x;
      p.y = initialSample.y;
      continue;
    }

    let prog = p.trackProgress ?? 0;
    if (isLoop) {
      const loopDir = p.trackDir === -1 ? -1 : 1;
      prog = (((prog + speed * loopDir * stepDt) % totalLen) + totalLen) % totalLen;
      p.trackProgress = prog;
    } else {
      prog = clamp(prog, 0, totalLen);
      let dir: 1 | -1 = p.trackDir === -1 ? -1 : 1;
      const pauseTimer = p.trackPauseTimer ?? 0;
      if (pauseTimer > 0) {
        p.trackPauseTimer = Math.max(0, pauseTimer - stepDt);
      } else if (stepDt > 0) {
        const edgeDist = Math.min(prog, totalLen - prog);
        const easeZone = Math.min(28, totalLen * 0.4);
        const easeT = easeZone > 1e-5 ? clamp(edgeDist / easeZone, 0, 1) : 1;
        const smoothT = easeT * easeT * (3 - 2 * easeT);
        const easeFactor = edgeDist < easeZone ? lerp(0.42, 1.0, smoothT) : 1.0;

        prog += dir * speed * easeFactor * stepDt;
        if (prog >= totalLen) {
          prog = totalLen;
          dir = -1;
          p.trackPauseTimer = p.trackPauseDuration ?? 0.35;
        } else if (prog <= 0) {
          prog = 0;
          dir = 1;
          p.trackPauseTimer = p.trackPauseDuration ?? 0.35;
        }
      }
      p.trackProgress = prog;
      p.trackDir = dir;
    }

    const pos = sampleTrackPolyline(p.trackPoints, prog, isLoop);
    p.x = pos.x;
    p.y = pos.y;
  }

  // Pass 2b: Standalone orbiting/revolving planets first (so moons orbiting them see fresh parent coords)
  for (const p of level.planets) {
    if (p.trackPoints && p.trackPoints.length >= 2) continue;
    if (p.orbitParentId !== null) continue;

    if (p.kind === 'orbiting') {
      if (p.orbitRadius > 0 && p.orbitSpeed !== 0) {
        p.orbitAngle += p.orbitSpeed * dt * worldScale;
        p.x = p.baseX + Math.cos(p.orbitAngle) * p.orbitRadius;
        p.y = p.baseY + Math.sin(p.orbitAngle) * p.orbitRadius;
      } else if (p.moveAmpX !== 0 || p.moveAmpY !== 0) {
        const t = level.timeElapsed * p.moveFreq + p.movePhase;
        p.x = p.baseX + Math.sin(t) * p.moveAmpX;
        p.y = p.baseY + Math.cos(t * 0.85) * p.moveAmpY;
      }
    }
  }

  // Pass 2c: Orbiting satellite moons (after parents, track planets, and standalone revolving planets have updated)
  for (const p of level.planets) {
    if (p.trackPoints && p.trackPoints.length >= 2) continue;
    if (p.orbitParentId === null) continue;

    const parent = findPlanetById(level, p.orbitParentId);
    if (parent) {
      p.orbitAngle += p.orbitSpeed * dt * worldScale;
      p.x = parent.x + Math.cos(p.orbitAngle) * p.orbitRadius;
      p.y = parent.y + Math.sin(p.orbitAngle) * p.orbitRadius;
    }
  }

  // Pass 3: Keep stage POIs synced to their host planets
  for (const poi of level.pois) {
    const host = findPlanetById(level, poi.planetId);
    if (host) {
      const pt = pointOnPlanetAtAngle(host, poi.angle, 24);
      poi.x = pt.x;
      poi.y = pt.y;
      poi.nx = pt.nx;
      poi.ny = pt.ny;
    }
  }

  // Pass 4: Keep directional SpringPads synced to their host planets & decay compression animation
  for (const spring of level.springs) {
    const host = findPlanetById(level, spring.planetId);
    if (host) {
      const pt = pointOnPlanetAtAngle(host, spring.angle, 6);
      spring.x = pt.x;
      spring.y = pt.y;
      spring.nx = pt.nx;
      spring.ny = pt.ny;
    }
    if (spring.compressAnim > 0) {
      spring.compressAnim = Math.max(0, spring.compressAnim - dt * 3.2);
    }
    if (spring.spawnAnim && spring.spawnAnim > 0) {
      spring.spawnAnim = Math.max(0, spring.spawnAnim - dt * 1.85);
    }
  }

  // Pass 5: Keep Checkpoint beacons synced to host planets & auto-activate on visit
  if (level.checkpoints && level.checkpoints.length > 0) {
    const partner = level.coopPartner?.player;
    for (const cp of level.checkpoints) {
      const host = findPlanetById(level, cp.planetId);
      if (host) {
        const pt = pointOnPlanetAtAngle(host, cp.angle, 8);
        cp.x = pt.x;
        cp.y = pt.y;
        cp.nx = pt.nx;
        cp.ny = pt.ny;
      }
      if (cp.activateAnim > 0) {
        cp.activateAnim = Math.max(0, cp.activateAnim - dt * 1.5);
      }
      if (!cp.activated) {
        const p1Hit =
          !player.eaten &&
          ((player.grounded && player.planetId === cp.planetId) ||
            Math.hypot(player.x - cp.x, player.y - cp.y) < 76);
        const p2Hit =
          partner !== undefined &&
          !partner.eaten &&
          ((partner.grounded && partner.planetId === cp.planetId) ||
            Math.hypot(partner.x - cp.x, partner.y - cp.y) < 76);
        if (p1Hit || p2Hit) {
          cp.activated = true;
          cp.activateAnim = 1.0;
          sfx.uiConfirm();
          spawnParticles(level, cp.x, cp.y, 18, '#5cf2ff', 55, 220, 3, 6.5, 'diamond');
          spawnParticles(level, cp.x, cp.y, 10, '#ffd166', 40, 170, 2.5, 5, 'star');
          addFloatingText(level, cp.x, cp.y - 28, `✦ 传送点已激活 · ${cp.label}`, '#5cf2ff', 1.25);
        }
      }
    }
  }
}

export function selectGravityPlanet(
  level: LevelState,
  x: number,
  y: number,
  currentId: number | null,
  vx = 0,
  vy = 0
): Planet | null {
  const speed = Math.hypot(vx, vy);
  const hasVel = speed > 60;
  const dirX = hasVel ? vx / speed : 0;
  const dirY = hasVel ? vy / speed : 0;

  let bestInField: Planet | null = null;
  let bestInFieldScore = Infinity;
  let bestInFieldDist = Infinity;
  let bestInFieldApproach = 0;

  let bestAny: Planet | null = null;
  let bestAnyScore = Infinity;
  let bestAnyDist = Infinity;

  let currentPlanet: Planet | null = null;
  let currentDist = Infinity;
  let currentInField = false;
  let currentApproach = 0;

  for (const p of level.planets) {
    if (!isPlanetSolid(p)) continue;
    const s = samplePlanetSurface(p, x, y);
    const inField = s.distance < p.gravityRadius;
    const approach = hasVel ? dot(dirX, dirY, -s.normal.x, -s.normal.y) : 0;

    if (p.id === currentId) {
      currentPlanet = p;
      currentDist = s.distance;
      currentInField = inField;
      currentApproach = approach;
    }

    let score = s.distance;
    // Singularity planets exert stronger pull reach in mid-air without overriding close landings
    if (p.kind === 'singularity' && s.distance > 34 && inField) {
      score *= 0.84;
    }
    // Favor planets the player is flying toward across sparse open gaps and avoid pulling back behind.
    // Above planetary escape velocity (~540 px/s), passing planets exert minimal capture pull unless approached head-on!
    if (hasVel && s.distance > 30) {
      if (approach > 0.2) {
        score *= 1 - Math.min(1, (approach - 0.2) / 0.8) * 0.18;
      } else if (approach < -0.2 && s.distance > 65) {
        score *= 1 + Math.min(1, (-approach - 0.2) / 0.8) * 0.12;
      }
      if (speed > 560 && approach < 0.65 && s.distance > 22) {
        const superEsc = clamp((speed - 560) / 420, 0, 1);
        score *= 1 + superEsc * (1.35 - Math.max(0, approach));
      }
    }

    if (inField && score < bestInFieldScore) {
      bestInFieldScore = score;
      bestInFieldDist = s.distance;
      bestInField = p;
      bestInFieldApproach = approach;
    }
    if (score < bestAnyScore) {
      bestAnyScore = score;
      bestAnyDist = s.distance;
      bestAny = p;
    }
  }

  const best = bestInField ?? bestAny;
  const bestDist = bestInField ? bestInFieldDist : bestAnyDist;
  const movingTowardBestAwayFromCurrent =
    hasVel && bestInField !== null && bestInFieldApproach > 0.3 && currentApproach < -0.15;

  // Hysteresis prevents mid-air gravity oscillation between two nearby planets,
  // while releasing promptly when entering a forward target planet's gravity field.
  if (
    currentPlanet &&
    best &&
    currentPlanet.id !== best.id &&
    currentInField &&
    !movingTowardBestAwayFromCurrent &&
    currentDist - bestDist < 14
  ) {
    return currentPlanet;
  }

  return best;
}

export function damagePlayer(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  sourceX: number,
  sourceY: number,
  amount = 1,
  onAegisPop?: () => void,
  onShieldBreak?: () => void
): boolean {
  if (player.eaten || player.downed || player.dashTimer > 0 || player.invulnTimer > 0 || amount <= 0) return false;

  if (level.monster.isBoss && !level.monster.fed) {
    run.bossDamagedThisStage = true;
  }
  if (level.clusterEvents) {
    for (const ev of level.clusterEvents) {
      if (ev.kind === 'bounty' && ev.state === 'active') {
        ev.playerDamaged = true;
      }
    }
  }

  const shieldBefore = run.shield;
  const hpBefore = run.hp;
  let remaining = amount;

  // 0. Singularity defensive orb: consumes 1 orb to weaken this single attack's damage, then vanishes!
  const defenseOrb = level.summons.find((s) => !s.dead && s.kind === 'defense_orb');
  if (defenseOrb && remaining > 0) {
    defenseOrb.dead = true;
    const mitigation = Math.max(1, Math.floor(remaining * 0.5));
    remaining = Math.max(0, remaining - mitigation);
    sfx.shieldBlock();
    spawnParticles(level, defenseOrb.x, defenseOrb.y, 12, '#ff9f43', 55, 185, 2.5, 5.5, 'diamond');
    awardStylePoints(level, player, run, 'defensive_block', '🛡 护盾格挡');
    if (remaining <= 0) {
      player.invulnTimer = 0.25;
      addScreenShake(level, 4, 0.12);
      addFloatingText(level, player.x, player.y - 24, `浮游减伤 -${mitigation}`, '#ff9f43', 1.05);
      return false;
    }
    addFloatingText(level, player.x, player.y - 34, `浮游减伤 -${mitigation}`, '#ff9f43', 1.0);
  }

  // Reset shield regeneration delay (Volt faster)
  run.shieldRegenDelay = run.characterId === 'volt' ? 1.8 : 2.8;
  run.shieldRegenAccum = 0;

  // 1. Absorb with Volt's temporary Aegis Overdrive shield first
  if (player.aegisShieldHp > 0 && remaining > 0) {
    const absorbed = Math.min(player.aegisShieldHp, remaining);
    player.aegisShieldHp -= absorbed;
    remaining -= absorbed;
    awardStylePoints(level, player, run, 'defensive_block', '🛡 护盾格挡');
    if (player.aegisShieldHp <= 0) {
      player.aegisShieldHp = 0;
      player.aegisTimer = 0;
      onAegisPop?.();
    }
    if (remaining <= 0) {
      player.invulnTimer = 0.25;
      sfx.shieldBlock();
      addScreenShake(level, 5, 0.14);
      spawnParticles(level, player.x, player.y, 14, '#a29bfe', 70, 220, 4, 7, 'diamond');
      addFloatingText(level, player.x, player.y - 20, '过载盾抵挡!', '#a29bfe', 1.05);
      return false;
    }
  }

  // 2. Absorb with recharging Star Shield (supports Blue Shield anti-spillover!)
  if (run.shield > 0 && remaining > 0) {
    const absorbed = Math.min(run.shield, remaining);
    run.shield -= absorbed;
    remaining -= absorbed;

    const brokeShield = run.shield <= 0;
    if (brokeShield) {
      run.shield = 0;
      sfx.shieldBreak();
      addScreenShake(level, 7, 0.18);
      spawnParticles(level, player.x, player.y, 18, '#74f2ff', 80, 250, 4, 8, 'diamond');
      onShieldBreak?.();

      if (run.mods.blueShield && remaining > 0) {
        remaining = 0;
        addFloatingText(level, player.x, player.y - 22, '蓝盾缓冲!', '#74f2ff', 1.15);
      } else if (remaining <= 0) {
        addFloatingText(level, player.x, player.y - 20, '护盾破裂!', '#74f2ff', 1.1);
      }
    } else {
      sfx.shieldBlock();
      addScreenShake(level, 4, 0.12);
      spawnParticles(level, player.x, player.y, 10, '#74f2ff', 60, 190, 3, 6, 'diamond');
      addFloatingText(level, player.x, player.y - 18, `-${absorbed} 🛡`, '#74f2ff', 1.0);
    }

    if (remaining <= 0) {
      const shieldLost = Math.max(0, shieldBefore - run.shield);
      const hpLost = Math.max(0, hpBefore - run.hp);
      applyStyleHitPenalty(player, shieldLost, hpLost);
      player.invulnTimer = 0.25;
      const away = normalize(player.x - sourceX, player.y - sourceY);
      player.grounded = false;
      player.planetId = null;
      player.vx = away.x * 190 + player.nx * 110;
      player.vy = away.y * 190 + player.ny * 110;
      return false;
    }
  }

  // 3. Remaining damage deducts from HP
  run.hp = Math.max(0, run.hp - remaining);
  const shieldLost = Math.max(0, shieldBefore - run.shield);
  const hpLost = Math.max(0, hpBefore - run.hp);
  applyStyleHitPenalty(player, shieldLost, hpLost);

  // 2P Co-op downed beacon mechanic: when partner is still alive, enter downed state instead of instant death
  if (run.hp <= 0 && level.coopPartner) {
    run.hp = 0;
    player.downed = true;
    player.reviveProgress = 0;
    if (!level.coopPartner.downed) {
      player.vx = 0;
      player.vy = 0;
      player.dashTimer = 0;
      player.dashMode = 'none';
      player.invulnTimer = 1.0;
      sfx.hurt();
      addScreenShake(level, 10, 0.28);
      level.hitstopTimer = 0.06;
      spawnParticles(level, player.x, player.y, 18, '#ff4d6d', 70, 240, 4, 8, 'square');
      spawnParticles(level, player.x, player.y, 14, '#ffd166', 55, 200, 3, 7, 'diamond');
      addFloatingText(level, player.x, player.y - 30, '🆘 已倒地 · 等待队友救援!', '#ffd166', 1.25);
      return true;
    }
  }

  player.invulnTimer = 0.25;
  sfx.hurt();
  addScreenShake(level, 9, 0.25);
  level.hitstopTimer = 0.05;
  spawnParticles(level, player.x, player.y, 18, '#ff4d6d', 70, 250, 4, 8, 'square');
  addFloatingText(level, player.x, player.y - 22, `-${remaining} ♥`, '#ff4d6d', 1.2);

  // Knockback away from hazard
  const away = normalize(player.x - sourceX, player.y - sourceY);
  player.grounded = false;
  player.planetId = null;
  player.vx = away.x * 260 + player.nx * 140;
  player.vy = away.y * 260 + player.ny * 140;
  return true;
}

export function updatePlayerPhysics(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  input: MovementInput,
  dt: number,
  hooks?: PhysicsHooks
): void {
  const char = getCharacter(run.characterId);

  // Reset per-frame Orbit Flow jump signal
  player.justJumped = false;

  // Sync dropped weapons to their host planets and track closest pickup within 58px
  let closestDrop: DroppedWeapon | null = null;
  let closestDropDist = 58;
  for (const dw of level.droppedWeapons) {
    dw.bobPhase += dt * 3.2;
    const host = findPlanetById(level, dw.planetId);
    if (host) {
      const bob = Math.sin(dw.bobPhase) * 3.5;
      const pt = pointOnPlanetAtAngle(host, dw.angle, dw.altitude + bob);
      dw.x = pt.x;
      dw.y = pt.y;
      dw.nx = pt.nx;
      dw.ny = pt.ny;
    }
    if (!player.eaten) {
      const d = Math.hypot(player.x - dw.x, player.y - dw.y);
      if (d <= closestDropDist) {
        closestDropDist = d;
        closestDrop = dw;
      }
    }
  }
  level.nearbyWeapon = closestDrop;

  // Sync stage POIs to their host planets and track closest interactive POI within 76px
  let closestPoi: StagePoi | null = null;
  let closestPoiDist = 76;
  for (const poi of level.pois) {
    const host = findPlanetById(level, poi.planetId);
    if (host) {
      const pt = pointOnPlanetAtAngle(host, poi.angle, 24);
      poi.x = pt.x;
      poi.y = pt.y;
      poi.nx = pt.nx;
      poi.ny = pt.ny;
    }
    const isInteractivePoi =
      poi.kind === 'shop' ||
      poi.kind === 'forge' ||
      (poi.kind === 'sacrifice' && !poi.used) ||
      (poi.kind === 'bounty' && !poi.used) ||
      (poi.kind === 'vault' && !poi.used);
    if (!player.eaten && !player.downed && isInteractivePoi) {
      const d = Math.hypot(player.x - poi.x, player.y - poi.y);
      if (d < closestPoiDist) {
        closestPoiDist = d;
        closestPoi = poi;
      }
    }
  }
  level.nearbyPoi = closestPoi;

  // Sync wormhole portals & alive explosive barrels to their host planets
  level.nearbyPortal = null;
  for (const portal of level.portals) {
    const host = findPlanetById(level, portal.planetId);
    if (host) {
      const pt = pointOnPlanetAtAngle(host, portal.angle, portal.altitude);
      portal.x = pt.x;
      portal.y = pt.y;
    }
  }
  for (const barrel of level.barrels) {
    if (barrel.dead) continue;
    const host = findPlanetById(level, barrel.planetId);
    if (host) {
      const pt = pointOnPlanetAtAngle(host, barrel.angle, barrel.radius - 1);
      barrel.x = pt.x;
      barrel.y = pt.y;
      barrel.nx = pt.nx;
      barrel.ny = pt.ny;
    }
  }

  // Update visual squash/stretch spring back
  player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 14));
  player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 14));

  if (player.eaten) {
    const m = level.monster;
    player.x = lerp(player.x, m.x, Math.min(1, dt * 14));
    player.y = lerp(player.y, m.y, Math.min(1, dt * 14));
    player.squashX = lerp(player.squashX, 0.1, Math.min(1, dt * 10));
    player.squashY = lerp(player.squashY, 0.1, Math.min(1, dt * 10));
    return;
  }

  // Track pre-step grounded & velocity state so SpringPads ONLY trigger when jumped onto from air!
  const prevGrace = springLandingGraceByPlayer.get(player) ?? 0;
  if (prevGrace > 0) {
    springLandingGraceByPlayer.set(player, Math.max(0, prevGrace - dt));
  }
  const wasGroundedAtStepStart = player.grounded;
  const preStepVx = player.vx;
  const preStepVy = player.vy;

  // Cooldowns & status timers
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if ((player.evadeEmpoweredTimer ?? 0) > 0) {
    player.evadeEmpoweredTimer = Math.max(0, (player.evadeEmpoweredTimer ?? 0) - dt);
    if (player.evadeEmpoweredTimer <= 0) {
      player.evadeEmpoweredShots = 0;
    }
  }
  player.hazardTickTimer = Math.max(0, player.hazardTickTimer - dt);
  player.portalCooldown = Math.max(0, player.portalCooldown - dt);
  player.springFlightTimer = Math.max(0, player.springFlightTimer - dt);

  // Decay dash afterimage ghosts
  for (let i = player.dashGhosts.length - 1; i >= 0; i--) {
    player.dashGhosts[i].alpha -= dt * 4.5;
    if (player.dashGhosts[i].alpha <= 0) {
      player.dashGhosts.splice(i, 1);
    }
  }
  const styleBuffs = getStyleBuffs(player.styleEnergy);
  if (player.tacticalCooldown > 0) {
    player.tacticalCooldown = Math.max(0, player.tacticalCooldown - dt * styleBuffs.skillCdMult);
  }
  if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - dt);
  if (player.landedNewPlanetTimer > 0) {
    player.landedNewPlanetTimer = Math.max(0, player.landedNewPlanetTimer - dt);
  }
  if (player.pulseBoostTimer > 0) {
    player.pulseBoostTimer = Math.max(0, player.pulseBoostTimer - dt);
  }
  if (player.stareyeBoostTimer > 0) {
    player.stareyeBoostTimer = Math.max(0, player.stareyeBoostTimer - dt);
  }
  if (player.quickSwapTimer > 0) {
    player.quickSwapTimer = Math.max(0, player.quickSwapTimer - dt);
  }
  if (player.skillVaultTimer > 0) {
    player.skillVaultTimer = Math.max(0, player.skillVaultTimer - dt);
  }
  if (player.grazeCooldown > 0) {
    player.grazeCooldown = Math.max(0, player.grazeCooldown - dt);
  }
  if (run.mods.allTerrain) {
    player.chillTimer = 0;
  } else if (player.chillTimer > 0) {
    player.chillTimer = Math.max(0, player.chillTimer - dt);
  }

  if (player.aegisTimer > 0) {
    player.aegisTimer -= dt;
    if (player.aegisTimer <= 0) {
      player.aegisTimer = 0;
      if (player.aegisShieldHp > 0) {
        player.aegisShieldHp = 0;
        hooks?.onAegisPop?.();
      }
    }
  }

  if (input.moveDir !== 0) {
    player.facing = input.moveDir > 0 ? 1 : -1;
  }

  if (input.jumpJustPressed) {
    player.jumpBufferTimer = 0.13;
  } else if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }
  player.jumpHeld = input.jumpHeld;

  // Carry player with orbiting/track/rotating grounded planet
  let carryOrbVx = 0;
  let carryOrbVy = 0;
  let groundedIsMoving = false;
  const groundedPlanet = player.grounded ? findPlanetById(level, player.planetId) : undefined;
  if (groundedPlanet) {
    if (!isPlanetSolid(groundedPlanet)) {
      player.grounded = false;
      player.planetId = null;
    } else {
      const dx = groundedPlanet.x - groundedPlanet.prevX;
      const dy = groundedPlanet.y - groundedPlanet.prevY;
      const dRot = groundedPlanet.rotation - groundedPlanet.prevRotation;
      player.x += dx;
      player.y += dy;
      const groundedIsTrack = Boolean(
        groundedPlanet.trackPoints && groundedPlanet.trackPoints.length >= 2
      );
      groundedIsMoving =
        groundedIsTrack ||
        groundedPlanet.orbitParentId !== null ||
        groundedPlanet.kind === 'orbiting';
      if (dt > 1e-5) {
        if (groundedIsMoving) {
          // Inherit a pleasant, natural fraction of moving planet velocity (tracks, moons & revolving planets)
          carryOrbVx = clamp((dx / dt) * 0.45, -115, 115);
          carryOrbVy = clamp((dy / dt) * 0.45, -115, 115);
        } else {
          carryOrbVx = clamp(dx / dt, -180, 180);
          carryOrbVy = clamp(dy / dt, -180, 180);
        }
      }
      if (Math.abs(dRot) > 1e-6) {
        const rx = player.x - groundedPlanet.x;
        const ry = player.y - groundedPlanet.y;
        const c = Math.cos(dRot);
        const s = Math.sin(dRot);
        player.x = groundedPlanet.x + (rx * c - ry * s);
        player.y = groundedPlanet.y + (rx * s + ry * c);
      }
    }
  }

  // Movement & jump stats with Passive / Status / Style Rank modifiers
  const speedMult =
    run.mods.moveSpeedMult *
    styleBuffs.moveSpeedMult *
    (player.pulseBoostTimer > 0 ? 1.15 : 1) *
    (player.chillTimer > 0 ? 0.75 : 1);
  // Chill never weakens or locks jump!
  const jumpMult = run.mods.jumpMult;

  const maxSpeed = char.moveSpeed * speedMult;
  const jumpForce = char.jumpForce * jumpMult;

  // Choose dominant gravity planet (during spring ballistic flight, lock onto destination planet instead of intermediate passersby!)
  const activeSpringTarget =
    player.springFlightTimer > 0 ? springTargetByPlayer.get(player) : undefined;
  let gravPlanet: Planet | null = null;
  if (activeSpringTarget && activeSpringTarget.targetPlanetId !== null) {
    const destPl = findPlanetById(level, activeSpringTarget.targetPlanetId);
    if (destPl && isPlanetSolid(destPl)) {
      gravPlanet = destPl;
    }
  }
  if (!gravPlanet) {
    gravPlanet = selectGravityPlanet(
      level,
      player.x,
      player.y,
      player.gravityPlanetId,
      player.vx,
      player.vy
    );
  }
  player.gravityPlanetId = gravPlanet ? gravPlanet.id : null;

  const activeGround = player.grounded ? findPlanetById(level, player.planetId) : undefined;

  // Dash Trigger (冲刺 + 短暂无敌):
  // - On a planet: sprint rapidly forward along the planet's surface tangent
  // - In mid-air: dash sharply along current velocity direction (fallback to facing tangent if nearly stationary)
  if (input.dashJustPressed) {
    triggerPlayerDash(level, player, run, input.moveDir);
  }

  let handledByDash = false;
  if (player.dashTimer > 0 && player.dashMode !== 'none') {
    // If planet collapsed/phased out under the player during a ground dash, transition smoothly to air dash
    if (player.dashMode === 'ground' && (!activeGround || !isPlanetSolid(activeGround))) {
      player.dashMode = 'air';
      player.grounded = false;
      player.planetId = null;
      const spd = Math.hypot(player.vx, player.vy);
      if (spd >= 18) {
        player.dashDirX = player.vx / spd;
        player.dashDirY = player.vy / spd;
      }
    }

    if (player.dashMode === 'ground' && activeGround && isPlanetSolid(activeGround)) {
      const preSample = samplePlanetSurface(activeGround, player.x, player.y);

      // Jump-cancel out of ground dash: preserve remaining invulnerability + forward momentum boost!
      if (input.jumpJustPressed) {
        player.dashMode = 'none';
        player.dashTimer = 0;
        player.nx = preSample.normal.x;
        player.ny = preSample.normal.y;
        const boostTan = clamp(
          player.dashGroundDir * maxSpeed * 1.48,
          -maxSpeed * 1.65,
          maxSpeed * 1.65
        );
        player.slingshotTimer = Math.max(player.slingshotTimer, 0.55);
        let dashCarryVx = carryOrbVx;
        let dashCarryVy = carryOrbVy;
        if (groundedIsMoving) {
          const inwardCarry = dot(dashCarryVx, dashCarryVy, preSample.normal.x, preSample.normal.y);
          if (inwardCarry < 0) {
            dashCarryVx -= preSample.normal.x * inwardCarry;
            dashCarryVy -= preSample.normal.y * inwardCarry;
          }
        }
        performJump(
          level,
          player,
          preSample.normal.x,
          preSample.normal.y,
          preSample.tangentCW.x * boostTan + dashCarryVx,
          preSample.tangentCW.y * boostTan + dashCarryVy,
          jumpForce * 1.06,
          false,
          hooks
        );
        handledByDash = true;
      } else {
        player.dashTimer = Math.max(0, player.dashTimer - dt);
        player.coyoteTimer = 0.13;
        player.airJumpsLeft = run.mods.extraJumps;
        player.stayOnPlanetTimer += dt;
        player.peakAltitude = 0;

        if (activeGround.kind === 'crumble' && activeGround.crumbleState === 'solid') {
          activeGround.crumbleState = 'shaking';
          activeGround.crumbleTimer = 0;
        } else if (
          activeGround.kind !== 'crumble' &&
          activeGround.kind !== 'phase' &&
          activeGround.kind !== 'molten'
        ) {
          player.lastSafePlanetId = activeGround.id;
          player.lastSafeAngle =
            Math.atan2(player.y - activeGround.y, player.x - activeGround.x) -
            activeGround.rotation;
        }

        const dashSpeed = 760 * run.mods.moveSpeedMult;
        const totalDist = dashSpeed * dt;
        const subSteps = Math.max(1, Math.ceil(totalDist / 10));
        const subDt = dt / subSteps;
        let curSample = preSample;

        for (let s = 0; s < subSteps; s++) {
          const stepTanX = curSample.tangentCW.x * player.dashGroundDir;
          const stepTanY = curSample.tangentCW.y * player.dashGroundDir;
          const nextX = player.x + stepTanX * dashSpeed * subDt;
          const nextY = player.y + stepTanY * dashSpeed * subDt;
          curSample = samplePlanetSurface(activeGround, nextX, nextY);
          player.x = curSample.closest.x + curSample.normal.x * player.radius;
          player.y = curSample.closest.y + curSample.normal.y * player.radius;
          recordDashGhost(player, false);
        }

        player.nx = curSample.normal.x;
        player.ny = curSample.normal.y;
        player.dashDirX = curSample.tangentCW.x * player.dashGroundDir;
        player.dashDirY = curSample.tangentCW.y * player.dashGroundDir;
        player.runCycle += dt * (dashSpeed / 24);

        if (Math.random() < dt * 52) {
          spawnParticles(
            level,
            player.x,
            player.y,
            1,
            Math.random() < 0.65 ? '#5cf2ff' : '#ffffff',
            25,
            95,
            2,
            4.6,
            'diamond'
          );
        }

        if (player.dashTimer <= 0) {
          player.dashMode = 'none';
          const exitTan = Math.min(maxSpeed * 1.18, dashSpeed * 0.48) * player.dashGroundDir;
          player.vx = curSample.tangentCW.x * exitTan;
          player.vy = curSample.tangentCW.y * exitTan;
        } else {
          player.vx = player.dashDirX * dashSpeed;
          player.vy = player.dashDirY * dashSpeed;
        }
        handledByDash = true;
      }
    } else if (player.dashMode === 'air') {
      player.grounded = false;
      player.planetId = null;
      player.stayOnPlanetTimer = 0;
      player.dashTimer = Math.max(0, player.dashTimer - dt);

      if (gravPlanet) {
        const gSample = samplePlanetSurface(gravPlanet, player.x, player.y);
        player.peakAltitude = Math.max(player.peakAltitude, Math.max(0, gSample.distance));
        const nLerp = Math.min(1, dt * 10);
        const nSmooth = normalize(
          lerp(player.nx, gSample.normal.x, nLerp),
          lerp(player.ny, gSample.normal.y, nLerp)
        );
        player.nx = nSmooth.x;
        player.ny = nSmooth.y;
      }

      const airDashSpeed = 690;
      const totalDist = airDashSpeed * dt;
      const subSteps = Math.max(1, Math.ceil(totalDist / 10));
      const subDt = dt / subSteps;
      let endedOnPlanet = false;

      for (let s = 0; s < subSteps; s++) {
        player.x += player.dashDirX * airDashSpeed * subDt;
        player.y += player.dashDirY * airDashSpeed * subDt;
        recordDashGhost(player, false);

        for (const p of level.planets) {
          if (!isPlanetSolid(p)) continue;
          const sample = samplePlanetSurface(p, player.x, player.y);
          if (sample.distance <= player.radius) {
            player.x = sample.closest.x + sample.normal.x * player.radius;
            player.y = sample.closest.y + sample.normal.y * player.radius;
            player.nx = sample.normal.x;
            player.ny = sample.normal.y;
            player.gravityPlanetId = p.id;

            const pOrbVx = dt > 1e-5 ? (p.x - p.prevX) / dt : 0;
            const pOrbVy = dt > 1e-5 ? (p.y - p.prevY) / dt : 0;
            const intoDot = dot(player.dashDirX, player.dashDirY, sample.normal.x, sample.normal.y);

            if (p.kind === 'bounce') {
              // Bounce cleanly off bounce planets and end air dash
              const tanV = clamp(
                dot(
                  player.dashDirX * airDashSpeed * 0.55 - pOrbVx,
                  player.dashDirY * airDashSpeed * 0.55 - pOrbVy,
                  sample.tangentCW.x,
                  sample.tangentCW.y
                ),
                -maxSpeed * 1.65,
                maxSpeed * 1.65
              );
              const pIsMoving = Boolean(
                (p.trackPoints && p.trackPoints.length >= 2) ||
                  p.orbitParentId !== null ||
                  p.kind === 'orbiting'
              );
              const bounceCarryVx = pIsMoving ? clamp(pOrbVx * 0.45, -115, 115) : pOrbVx;
              const bounceCarryVy = pIsMoving ? clamp(pOrbVy * 0.45, -115, 115) : pOrbVy;
              player.vx = sample.tangentCW.x * tanV + bounceCarryVx + sample.normal.x * (jumpForce * 1.26);
              player.vy = sample.tangentCW.y * tanV + bounceCarryVy + sample.normal.y * (jumpForce * 1.26);
              player.grounded = false;
              player.planetId = null;
              player.airJumpsLeft = run.mods.extraJumps;
              player.dashTimer = 0;
              player.dashMode = 'none';
              player.slingshotTimer = run.mods.slingshotAce ? 1.45 : 0.85;
              if (run.mods.slingshotAce) {
                player.slingshotShotReady = true;
              }
              player.squashX = 0.65;
              player.squashY = 1.45;
              sfx.bounce();
              spawnParticles(level, sample.closest.x, sample.closest.y, 12, '#38ef7d', 70, 210, 3, 6, 'diamond');
              endedOnPlanet = true;
              break;
            } else if (intoDot <= -0.35) {
              // Direct impact into a solid planet: land cleanly (preserving remaining invulnTimer!)
              if (springTargetByPlayer.has(player)) {
                maybeSpawnPairedReturnSpring(level, player, p);
                springLandingGraceByPlayer.set(player, 0.4);
              }
              player.springFlightTimer = 0;
              springTargetByPlayer.delete(player);
              const peakAlt = player.peakAltitude;
              if (p.id !== player.lastLandedPlanetId) {
                player.lastLandedPlanetId = p.id;
                player.landedNewPlanetTimer = 1.6;
                player.landedFirstHitReady = true;
                notifyStyleLandNewPlanet(player);
                sfx.orbitFlow();
                hooks?.onLandNewPlanet?.(p, peakAlt);
              }
              player.peakAltitude = 0;
              const tanV = clamp(
                dot(
                  player.dashDirX * airDashSpeed * 0.55 - pOrbVx,
                  player.dashDirY * airDashSpeed * 0.55 - pOrbVy,
                  sample.tangentCW.x,
                  sample.tangentCW.y
                ),
                -maxSpeed * 1.2,
                maxSpeed * 1.2
              );
              player.vx = sample.tangentCW.x * tanV;
              player.vy = sample.tangentCW.y * tanV;
              player.grounded = true;
              player.planetId = p.id;
              player.stayOnPlanetTimer = 0;
              player.airJumpsLeft = run.mods.extraJumps;
              player.slingshotTimer = 0;
              player.slingshotShotReady = false;
              player.dashTimer = 0;
              player.dashMode = 'none';
              player.squashX = 1.3;
              player.squashY = 0.72;
              sfx.land();
              spawnParticles(
                level,
                sample.closest.x,
                sample.closest.y,
                6,
                'rgba(255,255,255,0.75)',
                30,
                110,
                2,
                5
              );
              if (run.mods.meteorSlam && peakAlt >= 85) {
                hooks?.onMeteorSlam?.(peakAlt);
              }
              endedOnPlanet = true;
              break;
            } else {
              // Glancing contact: slide smoothly along the planet's rim without tunneling!
              const tanDot = dot(player.dashDirX, player.dashDirY, sample.tangentCW.x, sample.tangentCW.y);
              const slideSign = tanDot >= 0 ? 1 : -1;
              player.dashDirX = sample.tangentCW.x * slideSign;
              player.dashDirY = sample.tangentCW.y * slideSign;
            }
          }
        }
        if (endedOnPlanet) break;
      }

      if (!endedOnPlanet) {
        if (Math.random() < dt * 52) {
          spawnParticles(
            level,
            player.x,
            player.y,
            1,
            Math.random() < 0.65 ? '#5cf2ff' : '#ffffff',
            25,
            95,
            2,
            4.6,
            'diamond'
          );
        }

        if (player.dashTimer <= 0) {
          player.dashMode = 'none';
          player.vx = player.dashDirX * (airDashSpeed * 0.55);
          player.vy = player.dashDirY * (airDashSpeed * 0.55);
        } else {
          player.vx = player.dashDirX * airDashSpeed;
          player.vy = player.dashDirY * airDashSpeed;
        }
      }
      handledByDash = true;
    }
  }

  if (handledByDash) {
    // Active dash handled player motion for this step; still process portals, bounds & scarf below
  } else if (activeGround && isPlanetSolid(activeGround)) {
    player.coyoteTimer = 0.13;
    player.airJumpsLeft = run.mods.extraJumps;
    player.stayOnPlanetTimer += dt;
    player.peakAltitude = 0;

    // Hot molten planet burns grounded player (per-hazard tick guard, respects dash/invuln)
    if (
      activeGround.kind === 'molten' &&
      activeGround.moltenState === 'hot' &&
      player.hazardTickTimer <= 0 &&
      player.dashTimer <= 0 &&
      player.invulnTimer <= 0
    ) {
      player.hazardTickTimer = 0.5;
      damagePlayer(
        level,
        player,
        run,
        activeGround.x,
        activeGround.y,
        getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal').mediumDmg,
        hooks?.onAegisPop,
        hooks?.onShieldBreak
      );
      if (!player.grounded) {
        updateScarfTrail(player);
        return;
      }
    }

    // Trigger crumbling planet shake on contact
    if (activeGround.kind === 'crumble' && activeGround.crumbleState === 'solid') {
      activeGround.crumbleState = 'shaking';
      activeGround.crumbleTimer = 0;
    } else if (
      activeGround.kind !== 'crumble' &&
      activeGround.kind !== 'phase' &&
      activeGround.kind !== 'molten'
    ) {
      player.lastSafePlanetId = activeGround.id;
      player.lastSafeAngle =
        Math.atan2(player.y - activeGround.y, player.x - activeGround.x) - activeGround.rotation;
    }

    const sample = samplePlanetSurface(activeGround, player.x, player.y);
    player.nx = sample.normal.x;
    player.ny = sample.normal.y;

    const currentTanSpeed = dot(player.vx, player.vy, sample.tangentCW.x, sample.tangentCW.y);
    const isIce =
      !run.mods.allTerrain && (activeGround.kind === 'ice' || activeGround.frozenOverlayTimer > 0);
    const isConveyor = activeGround.kind === 'conveyor';
    const conveyorDir = isConveyor ? (activeGround.conveyorDir ?? 1) : 0;
    const conveyorPush = conveyorDir * 135;
    const accel = isIce ? 640 : 2250;
    const friction = isIce ? 135 : 2000;

    let targetTan = currentTanSpeed;
    if (input.moveDir !== 0) {
      let desired = input.moveDir * maxSpeed;
      if (isConveyor) {
        if (input.moveDir * conveyorDir > 0) {
          desired = Math.sign(desired) * Math.min(maxSpeed + 135, maxSpeed * 1.55);
        } else {
          desired = Math.sign(desired) * Math.max(maxSpeed - 135, maxSpeed * 0.55);
        }
      }
      const diff = desired - currentTanSpeed;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), accel * dt);
      targetTan = currentTanSpeed + step;
      player.runCycle += dt * (Math.abs(targetTan) / 24);
      if (Math.random() < dt * 16) {
        spawnParticles(
          level,
          sample.closest.x,
          sample.closest.y,
          1,
          isIce ? '#a8f9ff' : isConveyor ? '#ffd166' : 'rgba(255,255,255,0.6)',
          15,
          45,
          2,
          4
        );
      }
    } else if (isConveyor) {
      const diff = conveyorPush - currentTanSpeed;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), friction * dt);
      targetTan = currentTanSpeed + step;
      if (Math.random() < dt * 10) {
        spawnParticles(
          level,
          sample.closest.x,
          sample.closest.y,
          1,
          '#ffd166',
          12,
          38,
          2,
          3.5
        );
      }
    } else {
      const decel = Math.min(Math.abs(currentTanSpeed), friction * dt);
      targetTan = currentTanSpeed - Math.sign(currentTanSpeed) * decel;
    }

    // Move along tangent and smoothly project back onto planet surface
    const nextX = player.x + sample.tangentCW.x * targetTan * dt;
    const nextY = player.y + sample.tangentCW.y * targetTan * dt;
    const nextSample = samplePlanetSurface(activeGround, nextX, nextY);

    player.x = nextSample.closest.x + nextSample.normal.x * player.radius;
    player.y = nextSample.closest.y + nextSample.normal.y * player.radius;
    player.nx = nextSample.normal.x;
    player.ny = nextSample.normal.y;
    player.vx = nextSample.tangentCW.x * targetTan;
    player.vy = nextSample.tangentCW.y * targetTan;

    // Jump from ground — true gravitational slingshot off rotating/conveyor/bounce planets!
    if (player.jumpBufferTimer > 0) {
      const surfaceR =
        activeGround.shape === 'circle'
          ? activeGround.radius
          : Math.hypot(nextSample.closest.x - activeGround.x, nextSample.closest.y - activeGround.y);
      const isRotating = Math.abs(activeGround.spinSpeed) > 0.05;
      const isBounce = activeGround.kind === 'bounce';
      const spinVel = activeGround.spinSpeed * surfaceR;

      let launchTan: number;
      let radialForce = jumpForce;
      let triggeredSlingshot = false;

      if (isRotating) {
        const withSpinBonus = targetTan * spinVel > 0 ? Math.sign(spinVel) * 78 : 0;
        const maxSlingshotTan = maxSpeed * 1.9;
        launchTan = clamp(
          targetTan * 0.92 + spinVel * 1.45 + withSpinBonus,
          -maxSlingshotTan,
          maxSlingshotTan
        );
        radialForce = jumpForce * 1.16;
        triggeredSlingshot = true;
      } else if (isConveyor) {
        const conveyorVel = conveyorDir * 150;
        const maxConveyorTan = maxSpeed * 1.75;
        launchTan = clamp(
          targetTan * 0.9 + conveyorVel * 0.88,
          -maxConveyorTan,
          maxConveyorTan
        );
        radialForce = jumpForce * 1.08;
        if (Math.abs(launchTan) > maxSpeed * 1.16) {
          triggeredSlingshot = true;
        }
      } else if (isBounce) {
        const maxBounceTan = maxSpeed * 1.55;
        launchTan = clamp(targetTan * 0.92, -maxBounceTan, maxBounceTan);
        radialForce = jumpForce * 1.24;
        triggeredSlingshot = true;
      } else {
        const maxAirTan = maxSpeed * 1.15;
        launchTan = clamp(targetTan * 0.8, -maxAirTan, maxAirTan);
      }

      if (triggeredSlingshot) {
        player.slingshotTimer = run.mods.slingshotAce ? 1.55 : 0.95;
        if (run.mods.slingshotAce) {
          player.slingshotShotReady = true;
        }
        if (Math.abs(launchTan) > maxSpeed * 1.22) {
          spawnParticles(
            level,
            player.x,
            player.y,
            12,
            '#5cf2ff',
            70,
            220,
            3,
            6.5,
            'diamond'
          );
          spawnParticles(
            level,
            player.x,
            player.y,
            8,
            '#ffd166',
            60,
            190,
            2.5,
            5.5,
            'diamond'
          );
          addFloatingText(level, player.x, player.y - 24, '引力弹弓!', '#ffd166', 1.12);
        }
      }

      let jumpCarryVx = carryOrbVx;
      let jumpCarryVy = carryOrbVy;
      if (groundedIsMoving) {
        const inwardCarry = dot(jumpCarryVx, jumpCarryVy, nextSample.normal.x, nextSample.normal.y);
        if (inwardCarry < 0) {
          jumpCarryVx -= nextSample.normal.x * inwardCarry;
          jumpCarryVy -= nextSample.normal.y * inwardCarry;
        }
      }
      const launchVx = nextSample.tangentCW.x * launchTan + jumpCarryVx;
      const launchVy = nextSample.tangentCW.y * launchTan + jumpCarryVy;
      performJump(
        level,
        player,
        nextSample.normal.x,
        nextSample.normal.y,
        launchVx,
        launchVy,
        radialForce,
        false,
        hooks
      );
    }
  } else {
    // ===== AIRBORNE 360° GRAVITY PHYSICS =====
    player.grounded = false;
    player.planetId = null;
    player.stayOnPlanetTimer = 0;
    if (player.coyoteTimer > 0) {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }
    if (player.slingshotTimer > 0) {
      player.slingshotTimer = Math.max(0, player.slingshotTimer - dt);
      if (Math.random() < dt * 26) {
        spawnParticles(
          level,
          player.x,
          player.y,
          1,
          Math.random() < 0.6 ? '#5cf2ff' : '#ffd166',
          15,
          60,
          2.5,
          5,
          'diamond'
        );
      }
    }
    const isSlingshot = player.slingshotTimer > 0;
    const isSpringFlight = player.springFlightTimer > 0;

    if (gravPlanet) {
      const gSample = samplePlanetSurface(gravPlanet, player.x, player.y);
      player.peakAltitude = Math.max(player.peakAltitude, Math.max(0, gSample.distance));

      // Smoothly align upright to dominant planet's gravity normal
      const nLerp = Math.min(1, dt * 10);
      const nSmooth = normalize(
        lerp(player.nx, gSample.normal.x, nLerp),
        lerp(player.ny, gSample.normal.y, nLerp)
      );
      player.nx = nSmooth.x;
      player.ny = nSmooth.y;

      // Crisp, weighty gravity near surface; graceful zero-G taper in deep space between planets
      const singMult = gravPlanet.kind === 'singularity' ? 1.45 : 1;
      const deepSpaceStart = gravPlanet.gravityRadius * 0.85;
      const distFactor =
        gSample.distance > deepSpaceStart
          ? lerp(
              1.0,
              0.52,
              clamp(
                (gSample.distance - deepSpaceStart) / Math.max(80, gravPlanet.gravityRadius * 0.45),
                0,
                1
              )
            )
          : 1.0;
      const vRadNow = dot(player.vx, player.vy, gSample.normal.x, gSample.normal.y);
      const fallGravityMult = vRadNow < 0 ? 1.24 : 1.0;
      const baseGravity = Math.max(850, gravPlanet.gravityStrength);
      let gForce = baseGravity * singMult * distFactor * fallGravityMult;

      // Physical orbital escape-velocity attenuation:
      // Above a planet's escape velocity v_esc = sqrt(2 * g * R_eff), a fast body executes a hyperbolic flyby
      // rather than being captured into orbit unless heading directly into the planet.
      const airSpeedNow = Math.hypot(player.vx, player.vy);
      const vEscape = Math.sqrt(2 * baseGravity * Math.max(52, gravPlanet.gravityRadius * 0.42));
      const spTargetInfo = isSpringFlight ? springTargetByPlayer.get(player) : undefined;
      const isSpringDestPlanet =
        spTargetInfo !== undefined &&
        spTargetInfo.targetPlanetId !== null &&
        gravPlanet.id === spTargetInfo.targetPlanetId;

      if (isSpringFlight) {
        // Ballistic spring flight: negligible gravity from non-destination planets; gentle capture only at destination!
        gForce *= isSpringDestPlanet ? 0.14 : 0.04;
      } else if (airSpeedNow > vEscape && gSample.distance > 18) {
        const approachNow = dot(player.vx, player.vy, -gSample.normal.x, -gSample.normal.y) / airSpeedNow;
        if (approachNow < 0.72) {
          const captureRatio = clamp((vEscape / airSpeedNow) * (vEscape / airSpeedNow), 0.14, 1.0);
          gForce *= captureRatio;
        }
      }

      // Low-Grav Glide talent: passively slows descent while falling
      const isLowGravGliding = run.mods.lowGravGlide && vRadNow < -20;
      if (isLowGravGliding) {
        gForce *= 0.44;
        if (Math.random() < dt * 18) {
          spawnParticles(
            level,
            player.x - gSample.normal.x * player.radius,
            player.y - gSample.normal.y * player.radius,
            1,
            '#a8f9ff',
            18,
            55,
            2.2,
            4.5,
            'diamond'
          );
        }
      }

      // Cyclone Ring hover glide & Stardust Gatling airborne glide
      if (player.cycloneActive) {
        gForce *= 0.68;
        if (vRadNow < -120) {
          const damp = (-120 - vRadNow) * Math.min(1, dt * 7);
          player.vx += gSample.normal.x * damp;
          player.vy += gSample.normal.y * damp;
        }
      }
      if (player.gatlingHeat > 0.12 && vRadNow < 0) {
        gForce *= 1 - clamp(player.gatlingHeat, 0, 1) * 0.28;
      }

      // Cosmic Weather & Anomaly Pulse gravity modulation (skip during guided spring flight!)
      if (!isSpringFlight) {
        if (level.weather?.id === 'low_gravity') {
          gForce *= 0.65;
        } else if (level.weather?.id === 'gravity_tide') {
          gForce *= level.weather.activePhase ? 1.28 : 0.72;
        }
        if (level.clusterEvents) {
          for (const ev of level.clusterEvents) {
            if (ev.kind === 'anomaly_pulse' && Math.hypot(player.x - ev.x, player.y - ev.y) <= 340) {
              const s = Math.sin(((ev.pulsePhase ?? 0) * Math.PI) / 3);
              gForce *= lerp(0.78, 1.25, (s + 1) * 0.5);
              break;
            }
          }
        }
      }

      player.vx -= gSample.normal.x * gForce * dt;
      player.vy -= gSample.normal.y * gForce * dt;

      // Crisp, responsive air steering along planet tangent — preserve slingshot & spring-flight super-speed!
      const maxAirTanSpeed = maxSpeed * (isSlingshot ? 1.92 : 1.15);
      let radVelAfterG = dot(player.vx, player.vy, gSample.normal.x, gSample.normal.y);
      if (isLowGravGliding && radVelAfterG < -175) {
        radVelAfterG =
          vRadNow >= -175 ? -175 : Math.min(-175, lerp(radVelAfterG, -175, Math.min(1, dt * 14)));
      }
      let tanVel = dot(player.vx, player.vy, gSample.tangentCW.x, gSample.tangentCW.y);
      if (isSpringFlight) {
        // Zero-G guided flight: do NOT clamp tangential speed down!
        if (input.moveDir !== 0) {
          tanVel += input.moveDir * 240 * dt;
        }
        if (Math.random() < dt * 28) {
          spawnParticles(
            level,
            player.x,
            player.y,
            1,
            Math.random() < 0.5 ? '#38ef7d' : '#00f5d4',
            15,
            55,
            2.4,
            5,
            'diamond'
          );
        }
      } else {
        const airDragBase = isSlingshot ? 0.88 : 0.68;
        if (input.moveDir !== 0) {
          const airAccel = 860;
          const desired = input.moveDir * maxSpeed * 1.06;
          if (input.moveDir * tanVel < 0) {
            tanVel *= Math.pow(0.68, dt);
          }
          if ((input.moveDir > 0 && tanVel < desired) || (input.moveDir < 0 && tanVel > desired)) {
            tanVel += input.moveDir * airAccel * dt;
            if (input.moveDir > 0 && tanVel > desired) tanVel = desired;
            if (input.moveDir < 0 && tanVel < desired) tanVel = desired;
          } else if (isSlingshot) {
            // Gently decay excess slingshot momentum instead of snapping down
            tanVel *= Math.pow(0.92, dt);
          }
        } else {
          tanVel *= Math.pow(airDragBase, dt);
        }
        tanVel = clamp(tanVel, -maxAirTanSpeed, maxAirTanSpeed);
      }
      player.vx = gSample.normal.x * radVelAfterG + gSample.tangentCW.x * tanVel;
      player.vy = gSample.normal.y * radVelAfterG + gSample.tangentCW.y * tanVel;

      // Guided ballistic spring flight: smoothly route around any grazing intermediate planet
      // and release cleanly once approaching the destination planet!
      if (isSpringFlight) {
        const spTarget = springTargetByPlayer.get(player);
        if (spTarget) {
          const destPl =
            spTarget.targetPlanetId !== null ? findPlanetById(level, spTarget.targetPlanetId) : undefined;
          const destX = destPl ? destPl.x : spTarget.tx;
          const destY = destPl ? destPl.y : spTarget.ty;
          const releaseDist = destPl ? planetOuterRadius(destPl) + 108 : 135;
          const dxT = destX - player.x;
          const dyT = destY - player.y;
          const distT = Math.hypot(dxT, dyT);
          if (distT < releaseDist) {
            // Smoothly slow down into comfortable landing speed at the destination planet
            const curSpd = Math.hypot(player.vx, player.vy);
            if (curSpd > 520) {
              const s = 520 / curSpd;
              player.vx *= s;
              player.vy *= s;
            }
            player.springFlightTimer = 0;
            spTarget.releasedForLanding = true;
          } else if (distT > 1) {
            let dirX = dxT / distT;
            let dirY = dyT / distT;

            // Repulsive hyperbolic corridor push around any non-destination planet near our flight line
            for (const q of level.planets) {
              if (!isPlanetSolid(q) || q.id === spTarget.targetPlanetId) {
                continue;
              }
              const qs = samplePlanetSurface(q, player.x, player.y);
              const safeBuffer =
                q.id === spTarget.hostPlanetId
                  ? 54
                  : Math.max(92, q.gravityRadius * 0.42);
              if (qs.distance < safeBuffer) {
                const push = clamp(1 - qs.distance / safeBuffer, 0, 1);
                dirX += qs.normal.x * push * 1.45;
                dirY += qs.normal.y * push * 1.45;
              }
            }
            const steeredDir = normalize(dirX, dirY);
            const desiredVx = steeredDir.x * spTarget.speed;
            const desiredVy = steeredDir.y * spTarget.speed;
            const steerT = Math.min(1, dt * 5.6);
            player.vx = lerp(player.vx, desiredVx, steerT);
            player.vy = lerp(player.vy, desiredVy, steerT);
          }
        }
      }

      // Coyote jump OR air jump
      if (player.jumpBufferTimer > 0) {
        if (player.coyoteTimer > 0) {
          player.springFlightTimer = 0;
          const tanV = dot(player.vx, player.vy, gSample.tangentCW.x, gSample.tangentCW.y);
          const launchTan = clamp(tanV * 0.76, -maxAirTanSpeed, maxAirTanSpeed);
          performJump(
            level,
            player,
            gSample.normal.x,
            gSample.normal.y,
            gSample.tangentCW.x * launchTan,
            gSample.tangentCW.y * launchTan,
            jumpForce,
            false,
            hooks
          );
        } else if (player.airJumpsLeft > 0) {
          player.airJumpsLeft -= 1;
          player.springFlightTimer = 0;
          const tanV = dot(player.vx, player.vy, gSample.tangentCW.x, gSample.tangentCW.y);
          const boostTan = clamp(
            input.moveDir !== 0 ? input.moveDir * maxSpeed * 0.84 : tanV * 0.76,
            -maxAirTanSpeed,
            maxAirTanSpeed
          );
          performJump(
            level,
            player,
            gSample.normal.x,
            gSample.normal.y,
            gSample.tangentCW.x * boostTan,
            gSample.tangentCW.y * boostTan,
            jumpForce * 0.94,
            true,
            hooks
          );
        }
      }
    }

    // Cosmic Weather: solar_wind directional gust acceleration while airborne (not during spring flight!)
    if (
      level.weather?.id === 'solar_wind' &&
      level.weather.activePhase &&
      !player.grounded &&
      player.springFlightTimer <= 0
    ) {
      const windAngle = level.weather.windAngle;
      player.vx += Math.cos(windAngle) * 260 * dt;
      player.vy += Math.sin(windAngle) * 260 * dt;
    }

    // Clamp airborne terminal speed (allowing high-speed spring-flight, slingshot & bounce/skillVault launches)
    const spd = Math.hypot(player.vx, player.vy);
    const upwardRad = gravPlanet ? dot(player.vx, player.vy, player.nx, player.ny) : 0;
    const maxTermSpeed = isSpringFlight
      ? Math.max(1280, (activeSpringTarget?.speed ?? 1280) + 120)
      : isSlingshot
        ? Math.max(920, maxSpeed * 2.6 + jumpForce * 0.5)
        : upwardRad > 520
          ? Math.max(760, Math.min(jumpForce * 1.48, 860))
          : 600;
    if (spd > maxTermSpeed) {
      player.vx = (player.vx / spd) * maxTermSpeed;
      player.vy = (player.vy / spd) * maxTermSpeed;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Resolve landing against all solid planets
    const spTargetLanding = isSpringFlight ? springTargetByPlayer.get(player) : undefined;
    for (const p of level.planets) {
      if (!isPlanetSolid(p)) continue;
      const sample = samplePlanetSurface(p, player.x, player.y);
      if (sample.distance <= player.radius) {
        const pOrbVx = dt > 1e-5 ? (p.x - p.prevX) / dt : 0;
        const pOrbVy = dt > 1e-5 ? (p.y - p.prevY) / dt : 0;
        const vRad = dot(player.vx - pOrbVx, player.vy - pOrbVy, sample.normal.x, sample.normal.y);

        // High-speed hyperbolic skim: during active spring flight, NEVER get captured by an intermediate or host planet!
        // Deflect cleanly around the rim while maintaining escape speed toward the destination planet.
        if (
          isSpringFlight &&
          spTargetLanding &&
          spTargetLanding.targetPlanetId !== null &&
          p.id !== spTargetLanding.targetPlanetId
        ) {
          player.x = sample.closest.x + sample.normal.x * (player.radius + 6);
          player.y = sample.closest.y + sample.normal.y * (player.radius + 6);
          const curSpd = Math.max(spTargetLanding.speed * 0.92, Math.hypot(player.vx, player.vy));
          const tanSign =
            dot(
              spTargetLanding.tx - player.x,
              spTargetLanding.ty - player.y,
              sample.tangentCW.x,
              sample.tangentCW.y
            ) >= 0
              ? 1
              : -1;
          const deflectDir = normalize(
            sample.tangentCW.x * tanSign * 0.88 + sample.normal.x * 0.48,
            sample.tangentCW.y * tanSign * 0.88 + sample.normal.y * 0.48
          );
          player.vx = deflectDir.x * curSpd;
          player.vy = deflectDir.y * curSpd;
          continue;
        }

        player.x = sample.closest.x + sample.normal.x * player.radius;
        player.y = sample.closest.y + sample.normal.y * player.radius;
        player.nx = sample.normal.x;
        player.ny = sample.normal.y;
        player.gravityPlanetId = p.id;

        if (vRad <= 40) {
          // Cancel spring flight cleanly on landing & deploy side-flank return spring if arriving from a branch tip!
          if (springTargetByPlayer.has(player)) {
            maybeSpawnPairedReturnSpring(level, player, p);
            springLandingGraceByPlayer.set(player, 0.4);
          }
          player.springFlightTimer = 0;
          springTargetByPlayer.delete(player);

          // Orbit Flow: landed on a different planet!
          const peakAlt = player.peakAltitude;
          if (p.id !== player.lastLandedPlanetId) {
            player.lastLandedPlanetId = p.id;
            player.landedNewPlanetTimer = 1.6;
            player.landedFirstHitReady = true;
            notifyStyleLandNewPlanet(player);
            sfx.orbitFlow();
            hooks?.onLandNewPlanet?.(p, peakAlt);
          }
          player.peakAltitude = 0;

          if (p.kind === 'bounce') {
            const tanV = clamp(
              dot(
                player.vx - pOrbVx,
                player.vy - pOrbVy,
                sample.tangentCW.x,
                sample.tangentCW.y
              ) * 0.88,
              -maxSpeed * 1.65,
              maxSpeed * 1.65
            );
            const pIsMoving = Boolean(
              (p.trackPoints && p.trackPoints.length >= 2) ||
                p.orbitParentId !== null ||
                p.kind === 'orbiting'
            );
            const bounceCarryVx = pIsMoving ? clamp(pOrbVx * 0.45, -115, 115) : pOrbVx;
            const bounceCarryVy = pIsMoving ? clamp(pOrbVy * 0.45, -115, 115) : pOrbVy;
            player.vx = sample.tangentCW.x * tanV + bounceCarryVx + sample.normal.x * (jumpForce * 1.26);
            player.vy = sample.tangentCW.y * tanV + bounceCarryVy + sample.normal.y * (jumpForce * 1.26);
            player.grounded = false;
            player.planetId = null;
            player.airJumpsLeft = run.mods.extraJumps;
            player.slingshotTimer = run.mods.slingshotAce ? 1.45 : 0.85;
            if (run.mods.slingshotAce) {
              player.slingshotShotReady = true;
            }
            player.squashX = 0.65;
            player.squashY = 1.45;
            sfx.bounce();
            spawnParticles(level, sample.closest.x, sample.closest.y, 12, '#38ef7d', 70, 210, 3, 6, 'diamond');
          } else {
            const tanV = dot(
              player.vx - pOrbVx,
              player.vy - pOrbVy,
              sample.tangentCW.x,
              sample.tangentCW.y
            );
            player.vx = sample.tangentCW.x * tanV;
            player.vy = sample.tangentCW.y * tanV;
            player.grounded = true;
            player.planetId = p.id;
            player.stayOnPlanetTimer = 0;
            player.airJumpsLeft = run.mods.extraJumps;
            player.slingshotTimer = 0;
            player.slingshotShotReady = false;
            player.squashX = 1.3;
            player.squashY = 0.72;
            sfx.land();
            spawnParticles(
              level,
              sample.closest.x,
              sample.closest.y,
              6,
              'rgba(255,255,255,0.7)',
              30,
              110,
              2,
              5
            );
            if (run.mods.meteorSlam && peakAlt >= 85) {
              hooks?.onMeteorSlam?.(peakAlt);
            }
          }
          break;
        }
      }
    }
  }

  // Trigger Remote Return SpringPads ONLY when jumping onto them from the air (NEVER by walking, dashing, or descending from an incoming spring flight!)
  const incomingSpringLanding = springTargetByPlayer.get(player)?.releasedForLanding === true;
  const landingGraceActive = (springLandingGraceByPlayer.get(player) ?? 0) > 0;
  if (
    !player.eaten &&
    !wasGroundedAtStepStart &&
    !incomingSpringLanding &&
    !landingGraceActive &&
    player.dashTimer <= 0 &&
    player.springFlightTimer <= 0.15
  ) {
    for (const spring of level.springs) {
      if (spring.compressAnim > 0.55 || (spring.spawnAnim ?? 0) > 0) continue;
      const dist = Math.hypot(player.x - spring.x, player.y - spring.y);
      if (dist < player.radius + 22) {
        // Must be descending/landing onto the pad (not jumping straight upward beside it)
        const checkVx = player.grounded ? preStepVx : player.vx;
        const checkVy = player.grounded ? preStepVy : player.vy;
        const vAlongNormal = dot(checkVx, checkVy, spring.nx, spring.ny);
        if (vAlongNormal > 55) continue;

        player.x = spring.x + spring.nx * 14;
        player.y = spring.y + spring.ny * 14;
        player.nx = spring.nx;
        player.ny = spring.ny;
        player.vx = spring.launchDirX * spring.launchSpeed;
        player.vy = spring.launchDirY * spring.launchSpeed;
        player.grounded = false;
        player.planetId = null;
        player.airJumpsLeft = run.mods.extraJumps;
        player.coyoteTimer = 0;
        player.stayOnPlanetTimer = 0;
        const travelDist = Math.hypot(spring.targetX - spring.x, spring.targetY - spring.y);
        // Resolve the intended destination planet so spring flight avoids capture by intermediate planets
        let targetPlanetId: number | null = null;
        let bestTargetD = Infinity;
        for (const cand of level.planets) {
          if (cand.id === spring.planetId) continue;
          const dCand = Math.hypot(cand.baseX - spring.targetX, cand.baseY - spring.targetY);
          if (dCand < bestTargetD && dCand < planetOuterRadius(cand) + 90) {
            bestTargetD = dCand;
            targetPlanetId = cand.id;
          }
        }
        player.springFlightTimer = clamp(
          (travelDist / Math.max(360, spring.launchSpeed)) * 1.85 + 0.55,
          0.55,
          8.5
        );
        springTargetByPlayer.set(player, {
          tx: spring.targetX,
          ty: spring.targetY,
          speed: spring.launchSpeed,
          targetPlanetId,
          hostPlanetId: spring.planetId,
          sourceSpringId: spring.id,
          sourcePlanetId: spring.planetId,
          releasedForLanding: false,
        });
        player.slingshotTimer = Math.max(player.slingshotTimer, 1.0);
        if (run.mods.slingshotAce) {
          player.slingshotShotReady = true;
        }
        player.squashX = 0.62;
        player.squashY = 1.48;
        spring.compressAnim = 1.0;
        sfx.bounce();
        spawnParticles(level, spring.x, spring.y, 14, spring.color, 75, 240, 3, 6.5, 'diamond');
        spawnParticles(level, spring.x, spring.y, 8, '#ffffff', 50, 170, 2, 4.5, 'circle');
        addFloatingText(level, spring.x, spring.y - 24, '返航弹射!', spring.color, 1.15);
        break;
      }
    }
  }

  // Deep-space rescue if player flies outside the star cluster bounds
  if (
    player.x < level.boundsMinX ||
    player.x > level.boundsMaxX ||
    player.y < level.boundsMinY ||
    player.y > level.boundsMaxY
  ) {
    const candidateSafe = findPlanetById(level, player.lastSafePlanetId);
    const safePlanet =
      (candidateSafe && isPlanetSolid(candidateSafe) ? candidateSafe : undefined) ??
      level.planets.find((p) => p.kind === 'start') ??
      level.planets[0];

    // Deal tiered light damage and rescue safely back to lastSafePlanetId
    damagePlayer(
      level,
      player,
      run,
      player.x,
      player.y,
      getStageDifficulty(level.sectorIndex, level.stageIndex, level.difficulty ?? 'normal').lightDmg,
      hooks?.onAegisPop,
      hooks?.onShieldBreak
    );

    const pt = pointOnPlanetAtAngle(safePlanet, player.lastSafeAngle, player.radius + 2);
    player.x = pt.x;
    player.y = pt.y;
    player.nx = pt.nx;
    player.ny = pt.ny;
    player.vx = 0;
    player.vy = 0;
    player.grounded = true;
    player.planetId = safePlanet.id;
    player.gravityPlanetId = safePlanet.id;
    player.stayOnPlanetTimer = 0;
    player.peakAltitude = 0;
    player.slingshotTimer = 0;
    player.slingshotShotReady = false;
    player.springFlightTimer = 0;
    springTargetByPlayer.delete(player);
    player.dashTimer = 0;
    player.dashMode = 'none';
    player.dashGhosts.length = 0;
    addFloatingText(level, player.x, player.y - 24, '引力拉回!', '#ffd166', 1.0);
  }

  // Track closest paired wormhole portal for manual-confirm teleportation (never auto-teleports!)
  level.nearbyPortal = null;
  if (!player.eaten && player.portalCooldown <= 0) {
    let closestPortal: WormholePortal | null = null;
    let closestPortalDist = Infinity;
    for (const portal of level.portals) {
      const d = Math.hypot(player.x - portal.x, player.y - portal.y);
      const maxRange = portal.radius + player.radius + 26;
      if (d <= maxRange && d < closestPortalDist) {
        const hasPartner = level.portals.some(
          (p) => p.pairId === portal.pairId && p.id !== portal.id
        );
        if (hasPartner) {
          closestPortalDist = d;
          closestPortal = portal;
        }
      }
    }
    level.nearbyPortal = closestPortal;
  }

  updateScarfTrail(player);
}

/**
 * Manual-confirm wormhole portal jump triggered by interact key / touch interact button.
 * Eliminates touch-oscillation by never auto-teleporting on proximity.
 */
export function useNearbyPortal(level: LevelState, player: PlayerState): boolean {
  const entry = level.nearbyPortal;
  if (!entry || player.portalCooldown > 0 || player.eaten) return false;

  // Block wormhole escape while locked inside an active Bounty Arena barrier
  const activeBounty = level.clusterEvents?.find(
    (ev) => ev.kind === 'bounty' && ev.state === 'active'
  );
  if (activeBounty) {
    addFloatingText(level, player.x, player.y - 28, '结界封锁中!', '#ffd166', 1.05);
    sfx.hurt();
    return false;
  }

  const exit = level.portals.find((p) => p.pairId === entry.pairId && p.id !== entry.id);
  if (!exit) return false;

  const exitHost = findPlanetById(level, exit.planetId);
  let exitNx = player.nx;
  let exitNy = player.ny;
  if (exitHost) {
    const exitSample = samplePlanetSurface(exitHost, exit.x, exit.y);
    exitNx = exitSample.normal.x;
    exitNy = exitSample.normal.y;
  }

  // Entry & exit bursts + SFX + floating text + micro screen shake
  spawnParticles(level, entry.x, entry.y, 16, entry.color, 65, 220, 3, 7, 'diamond');
  spawnParticles(level, exit.x, exit.y, 18, exit.color, 75, 240, 3, 7, 'diamond');
  const sfxMaybePortal = sfx as typeof sfx & { portal?: () => void };
  if (typeof sfxMaybePortal.portal === 'function') {
    sfxMaybePortal.portal();
  } else {
    sfx.orbitFlow();
  }
  addFloatingText(level, exit.x, exit.y - 24, '跃迁!', exit.color, 1.15);
  addScreenShake(level, 3.2, 0.12);

  // Clean teleport to exit portal with gentle outward puff along host planet normal
  player.x = exit.x;
  player.y = exit.y;
  player.nx = exitNx;
  player.ny = exitNy;
  player.grounded = false;
  player.planetId = null;
  player.gravityPlanetId = exitHost ? exitHost.id : null;
  player.springFlightTimer = 0;
  springTargetByPlayer.delete(player);
  player.dashTimer = 0;
  player.dashMode = 'none';
  player.dashGhosts.length = 0;
  player.scarfTrail.length = 0;
  player.squashX = 0.72;
  player.squashY = 1.34;

  if (exitHost) {
    player.vx = exitNx * 95;
    player.vy = exitNy * 95;
  } else {
    player.vx = 0;
    player.vy = -45;
  }

  player.portalCooldown = 0.6;
  player.invulnTimer = Math.max(player.invulnTimer, 0.3);
  level.nearbyPortal = null;
  return true;
}

function performJump(
  level: LevelState,
  player: PlayerState,
  nx: number,
  ny: number,
  baseVx: number,
  baseVy: number,
  jumpForce: number,
  isAirJump: boolean,
  hooks?: PhysicsHooks
): void {
  let effectiveJumpForce = jumpForce;
  if (player.skillVaultTimer > 0) {
    effectiveJumpForce *= 1.25;
    player.skillVaultTimer = 0;
    spawnParticles(
      level,
      player.x - nx * player.radius,
      player.y - ny * player.radius,
      14,
      '#ffd166',
      65,
      200,
      3,
      6,
      'diamond'
    );
    addFloatingText(level, player.x, player.y - 22, '战技弹射!', '#ffd166', 1.05);
  }
  player.grounded = false;
  player.planetId = null;
  player.coyoteTimer = 0;
  player.jumpBufferTimer = 0;
  player.stayOnPlanetTimer = 0;
  player.justJumped = true;
  player.vx = baseVx + nx * effectiveJumpForce;
  player.vy = baseVy + ny * effectiveJumpForce;
  player.squashX = 0.72;
  player.squashY = 1.36;
  sfx.jump(isAirJump);
  spawnParticles(
    level,
    player.x - nx * player.radius,
    player.y - ny * player.radius,
    isAirJump ? 10 : 7,
    isAirJump ? '#5cf2ff' : '#ffffff',
    40,
    140,
    2,
    5,
    isAirJump ? 'diamond' : 'circle'
  );
  hooks?.onJump?.();
}

function recordDashGhost(player: PlayerState, force: boolean): void {
  const last = player.dashGhosts[0];
  if (!force && last && Math.hypot(player.x - last.x, player.y - last.y) < 12) {
    return;
  }
  player.dashGhosts.unshift({
    x: player.x,
    y: player.y,
    nx: player.nx,
    ny: player.ny,
    facing: player.facing,
    alpha: 0.78,
  });
  if (player.dashGhosts.length > 8) {
    player.dashGhosts.length = 8;
  }
}

function updateScarfTrail(player: PlayerState): void {
  player.scarfTrail.unshift({ x: player.x, y: player.y });
  const maxLen = 7;
  if (player.scarfTrail.length > maxLen) {
    player.scarfTrail.length = maxLen;
  }
}
