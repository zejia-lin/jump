import { sfx } from './audio';
import { getSectorDifficulty } from './data/biomes';
import { getCharacter } from './data/characters';
import {
  clamp,
  dot,
  isPlanetSolid,
  lerp,
  normalize,
  pointOnPlanetAtAngle,
  samplePlanetSurface,
} from './math';
import type { DroppedWeapon, LevelState, Planet, PlayerState, RunState } from './types';

export interface MovementInput {
  moveDir: number; // -1 CCW, 0 none, +1 CW
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  jumpJustReleased: boolean;
}

export interface PhysicsHooks {
  onAegisPop?: () => void;
  onShieldBreak?: () => void;
  onJump?: () => void;
  onLandNewPlanet?: (planet: Planet, peakAltitude: number) => void;
}

const MOLTEN_COOL_DUR = 3.2;
const MOLTEN_WARN_DUR = 1.1;
const MOLTEN_HOT_DUR = 1.8;

const PHASE_SOLID_DUR = 3.2;
const PHASE_FADE_DUR = 0.9;
const PHASE_GHOST_DUR = 2.1;

// Tracks the exit portal each player just emerged from so they cannot oscillate back
// until they have physically moved well away from that exit portal.
const lastExitPortalByPlayer = new WeakMap<PlayerState, number>();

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
  scale = 1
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

  return {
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

    // Animation
    runCycle: 0,
    squashX: 1,
    squashY: 1,
    scarfTrail: [],
    eaten: false,
  };
}

export function findPlanetById(level: LevelState, id: number | null): Planet | undefined {
  if (id === null) return undefined;
  return level.planets.find((p) => p.id === id);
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
      } else if (p.phaseState === 'ghost' && p.phaseTimer >= PHASE_GHOST_DUR) {
        p.phaseState = 'solid';
        p.phaseTimer = 0;
        p.respawnFlash = 1;
        spawnParticles(level, p.x, p.y, 10, '#ffffff', 35, 115, 3, 5, 'diamond');
        pushPlayerOutIfTrapped(p, player);
      }
    }
  }

  // Pass 2: Orbiting satellites / moving planets (after parents have updated)
  for (const p of level.planets) {
    if (p.orbitParentId !== null) {
      const parent = findPlanetById(level, p.orbitParentId);
      if (parent) {
        p.orbitAngle += p.orbitSpeed * dt * worldScale;
        p.x = parent.x + Math.cos(p.orbitAngle) * p.orbitRadius;
        p.y = parent.y + Math.sin(p.orbitAngle) * p.orbitRadius;
        continue;
      }
    }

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
}

export function selectGravityPlanet(
  level: LevelState,
  x: number,
  y: number,
  currentId: number | null
): Planet | null {
  let best: Planet | null = null;
  let bestScore = Infinity;
  let bestDist = Infinity;
  let currentPlanet: Planet | null = null;
  let currentDist = Infinity;

  for (const p of level.planets) {
    if (!isPlanetSolid(p)) continue;
    const s = samplePlanetSurface(p, x, y);
    if (p.id === currentId) {
      currentPlanet = p;
      currentDist = s.distance;
    }
    // Singularity planets exert stronger pull reach in mid-air without overriding close landings
    const score =
      p.kind === 'singularity' && s.distance > 34 && s.distance < p.gravityRadius
        ? s.distance * 0.84
        : s.distance;
    if (score < bestScore) {
      bestScore = score;
      bestDist = s.distance;
      best = p;
    }
  }

  // Hysteresis prevents mid-air gravity oscillation between two nearby planets
  if (
    currentPlanet &&
    best &&
    currentPlanet.id !== best.id &&
    currentDist < currentPlanet.gravityRadius &&
    currentDist - bestDist < 20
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
  if (player.eaten || player.invulnTimer > 0 || amount <= 0) return false;

  // Reset shield regeneration delay (Volt faster)
  run.shieldRegenDelay = run.characterId === 'volt' ? 2.2 : 3.5;
  run.shieldRegenAccum = 0;

  let remaining = amount;

  // 1. Absorb with Volt's temporary Aegis Overdrive shield first
  if (player.aegisShieldHp > 0 && remaining > 0) {
    const absorbed = Math.min(player.aegisShieldHp, remaining);
    player.aegisShieldHp -= absorbed;
    remaining -= absorbed;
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

  // Sync wormhole portals & alive explosive barrels to their host planets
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
  for (const ring of level.boostRings) {
    if (ring.cooldown > 0) {
      ring.cooldown = Math.max(0, ring.cooldown - dt);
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

  // Cooldowns & status timers
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.hazardTickTimer = Math.max(0, player.hazardTickTimer - dt);
  player.portalCooldown = Math.max(0, player.portalCooldown - dt);
  if (player.tacticalCooldown > 0) player.tacticalCooldown = Math.max(0, player.tacticalCooldown - dt);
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
  if (player.chillTimer > 0) {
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

  // Carry player with orbiting/rotating grounded planet
  let carryOrbVx = 0;
  let carryOrbVy = 0;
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
      if (dt > 1e-5) {
        carryOrbVx = clamp(dx / dt, -180, 180);
        carryOrbVy = clamp(dy / dt, -180, 180);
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

  // Movement & jump stats with Passive / Status modifiers
  const speedMult =
    run.mods.moveSpeedMult *
    (player.pulseBoostTimer > 0 ? 1.15 : 1) *
    (player.chillTimer > 0 ? 0.75 : 1);
  // Chill never weakens or locks jump!
  const jumpMult = run.mods.jumpMult;

  const maxSpeed = char.moveSpeed * speedMult;
  const jumpForce = char.jumpForce * jumpMult;

  // Choose dominant gravity planet
  const gravPlanet = selectGravityPlanet(level, player.x, player.y, player.gravityPlanetId);
  player.gravityPlanetId = gravPlanet ? gravPlanet.id : null;

  const activeGround = player.grounded ? findPlanetById(level, player.planetId) : undefined;

  if (activeGround && isPlanetSolid(activeGround)) {
    player.coyoteTimer = 0.13;
    player.airJumpsLeft = run.mods.extraJumps;
    player.stayOnPlanetTimer += dt;
    player.peakAltitude = 0;

    // Hot molten planet burns grounded player (per-hazard tick guard, NOT global invuln)
    if (
      activeGround.kind === 'molten' &&
      activeGround.moltenState === 'hot' &&
      player.hazardTickTimer <= 0
    ) {
      player.hazardTickTimer = 0.5;
      damagePlayer(
        level,
        player,
        run,
        activeGround.x,
        activeGround.y,
        getSectorDifficulty(level.sectorIndex).mediumDmg,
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
    const isIce = activeGround.kind === 'ice' || activeGround.frozenOverlayTimer > 0;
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

    // Jump from ground — controlled tangential carryover & capped rotating-planet fling
    if (player.jumpBufferTimer > 0) {
      const surfaceR =
        activeGround.shape === 'circle'
          ? activeGround.radius
          : Math.hypot(nextSample.closest.x - activeGround.x, nextSample.closest.y - activeGround.y);
      const spinFling = clamp(activeGround.spinSpeed * surfaceR, -165, 165);
      const maxAirTan = isConveyor ? maxSpeed * 1.35 : maxSpeed * 1.12;
      const launchTan = clamp(targetTan * 0.76 + spinFling, -maxAirTan, maxAirTan);
      const launchVx = nextSample.tangentCW.x * launchTan + carryOrbVx;
      const launchVy = nextSample.tangentCW.y * launchTan + carryOrbVy;
      performJump(
        level,
        player,
        nextSample.normal.x,
        nextSample.normal.y,
        launchVx,
        launchVy,
        jumpForce,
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

      // Crisp, weighty gravity with fall-acceleration (Singularity exerts 1.45x gravity)
      const singMult = gravPlanet.kind === 'singularity' ? 1.45 : 1;
      const distFactor = gSample.distance < gravPlanet.gravityRadius ? 1.0 : 0.85;
      const vRadNow = dot(player.vx, player.vy, gSample.normal.x, gSample.normal.y);
      const fallGravityMult = vRadNow < 0 ? 1.24 : 1.0;
      const baseGravity = Math.max(1150, gravPlanet.gravityStrength);
      let gForce = baseGravity * singMult * distFactor * fallGravityMult;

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

      player.vx -= gSample.normal.x * gForce * dt;
      player.vy -= gSample.normal.y * gForce * dt;

      // Crisp, responsive air steering along planet tangent with gentle drag & speed cap
      const maxAirTanSpeed = maxSpeed * 1.12;
      const radVelAfterG = dot(player.vx, player.vy, gSample.normal.x, gSample.normal.y);
      let tanVel = dot(player.vx, player.vy, gSample.tangentCW.x, gSample.tangentCW.y);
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
        }
      } else {
        tanVel *= Math.pow(0.68, dt);
      }
      tanVel = clamp(tanVel, -maxAirTanSpeed, maxAirTanSpeed);
      player.vx = gSample.normal.x * radVelAfterG + gSample.tangentCW.x * tanVel;
      player.vy = gSample.normal.y * radVelAfterG + gSample.tangentCW.y * tanVel;

      // Variable jump height on early release — tight, crisp short hops
      if (input.jumpJustReleased) {
        const vRad = dot(player.vx, player.vy, gSample.normal.x, gSample.normal.y);
        if (vRad > 90) {
          player.vx -= gSample.normal.x * vRad * 0.52;
          player.vy -= gSample.normal.y * vRad * 0.52;
        }
      }

      // Coyote jump OR air jump
      if (player.jumpBufferTimer > 0) {
        if (player.coyoteTimer > 0) {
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

    // Clamp airborne terminal speed cleanly at 580 (allowing brief bounce-planet upward launch impulse)
    const spd = Math.hypot(player.vx, player.vy);
    const upwardRad = gravPlanet ? dot(player.vx, player.vy, player.nx, player.ny) : 0;
    const maxTermSpeed = upwardRad > 580 ? Math.min(jumpForce * 1.28, 700) : 580;
    if (spd > maxTermSpeed) {
      player.vx = (player.vx / spd) * maxTermSpeed;
      player.vy = (player.vy / spd) * maxTermSpeed;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Resolve landing against all solid planets
    for (const p of level.planets) {
      if (!isPlanetSolid(p)) continue;
      const sample = samplePlanetSurface(p, player.x, player.y);
      if (sample.distance <= player.radius) {
        const pOrbVx = dt > 1e-5 ? (p.x - p.prevX) / dt : 0;
        const pOrbVy = dt > 1e-5 ? (p.y - p.prevY) / dt : 0;
        const vRad = dot(player.vx - pOrbVx, player.vy - pOrbVy, sample.normal.x, sample.normal.y);

        player.x = sample.closest.x + sample.normal.x * player.radius;
        player.y = sample.closest.y + sample.normal.y * player.radius;
        player.nx = sample.normal.x;
        player.ny = sample.normal.y;
        player.gravityPlanetId = p.id;

        if (vRad <= 40) {
          // Orbit Flow: landed on a different planet!
          const peakAlt = player.peakAltitude;
          if (p.id !== player.lastLandedPlanetId) {
            player.lastLandedPlanetId = p.id;
            player.landedNewPlanetTimer = 1.6;
            player.landedFirstHitReady = true;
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
              ) * 0.78,
              -maxSpeed * 1.12,
              maxSpeed * 1.12
            );
            player.vx = sample.tangentCW.x * tanV + pOrbVx + sample.normal.x * (jumpForce * 1.26);
            player.vy = sample.tangentCW.y * tanV + pOrbVy + sample.normal.y * (jumpForce * 1.26);
            player.grounded = false;
            player.planetId = null;
            player.airJumpsLeft = run.mods.extraJumps;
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
          }
          break;
        }
      }
    }
  }

  // Clear exit-portal re-entry lock only after player moves well clear of that portal
  const blockedExitId = lastExitPortalByPlayer.get(player);
  if (blockedExitId !== undefined) {
    const blockedPortal = level.portals.find((p) => p.id === blockedExitId);
    if (
      !blockedPortal ||
      Math.hypot(player.x - blockedPortal.x, player.y - blockedPortal.y) >=
        blockedPortal.radius + player.radius + 22
    ) {
      lastExitPortalByPlayer.delete(player);
    }
  }

  // Wormhole portal teleportation
  if (!player.eaten && player.portalCooldown <= 0) {
    const lockedPortalId = lastExitPortalByPlayer.get(player);
    for (const portal of level.portals) {
      if (portal.id === lockedPortalId) continue;
      if (Math.hypot(player.x - portal.x, player.y - portal.y) < portal.radius + player.radius) {
        const other = level.portals.find(
          (p) => p.pairId === portal.pairId && p.id !== portal.id
        );
        if (other) {
          const otherHost = findPlanetById(level, other.planetId);
          const otherPt = otherHost
            ? pointOnPlanetAtAngle(otherHost, other.angle + 0.42, other.altitude + 14)
            : { x: other.x + 36, y: other.y - 14, nx: 0, ny: -1 };
          const tanCwX = -otherPt.ny;
          const tanCwY = otherPt.nx;

          spawnParticles(level, portal.x, portal.y, 16, portal.color, 65, 220, 3, 7, 'diamond');

          player.x = otherPt.x;
          player.y = otherPt.y;
          player.nx = otherPt.nx;
          player.ny = otherPt.ny;
          player.vx = otherPt.nx * 190 + tanCwX * 120;
          player.vy = otherPt.ny * 190 + tanCwY * 120;
          player.portalCooldown = 1.6;
          lastExitPortalByPlayer.set(player, other.id);
          player.grounded = false;
          player.planetId = null;
          player.gravityPlanetId = otherHost ? otherHost.id : null;
          player.airJumpsLeft = run.mods.extraJumps;
          player.squashX = 0.7;
          player.squashY = 1.38;
          player.scarfTrail.length = 0;

          sfx.orbitFlow();
          spawnParticles(level, otherPt.x, otherPt.y, 18, other.color, 75, 240, 3, 7, 'diamond');
          addFloatingText(level, otherPt.x, otherPt.y - 24, '虫洞跃迁!', other.color, 1.15);
          break;
        }
      }
    }
  }

  // Directional Star Boost Ring slingshot
  if (!player.eaten) {
    for (const ring of level.boostRings) {
      if (
        ring.cooldown <= 0 &&
        Math.hypot(player.x - ring.x, player.y - ring.y) < ring.radius + player.radius
      ) {
        player.vx = Math.cos(ring.angle) * ring.boostSpeed;
        player.vy = Math.sin(ring.angle) * ring.boostSpeed;
        ring.cooldown = 0.55;
        player.grounded = false;
        player.planetId = null;
        player.airJumpsLeft = run.mods.extraJumps;
        player.squashX = 0.68;
        player.squashY = 1.4;
        sfx.bounce();
        spawnParticles(level, ring.x, ring.y, 16, '#ffd166', 70, 240, 3, 7, 'diamond');
        addFloatingText(level, ring.x, ring.y - 22, '星环弹射!', '#ffd166', 1.15);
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
      getSectorDifficulty(level.sectorIndex).lightDmg,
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
    addFloatingText(level, player.x, player.y - 24, '引力拉回!', '#ffd166', 1.0);
  }

  updateScarfTrail(player);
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
  player.grounded = false;
  player.planetId = null;
  player.coyoteTimer = 0;
  player.jumpBufferTimer = 0;
  player.stayOnPlanetTimer = 0;
  player.justJumped = true;
  player.vx = baseVx + nx * jumpForce;
  player.vy = baseVy + ny * jumpForce;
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

function updateScarfTrail(player: PlayerState): void {
  player.scarfTrail.unshift({ x: player.x, y: player.y });
  const maxLen = 7;
  if (player.scarfTrail.length > maxLen) {
    player.scarfTrail.length = maxLen;
  }
}
