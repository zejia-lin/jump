import { sfx } from './audio';
import { getCharacter } from './data/characters';
import { clamp, dot, lerp, normalize, pointOnPlanetAtAngle, samplePlanetSurface } from './math';
import type { LevelState, Planet, PlayerState, RunState } from './types';

export interface MovementInput {
  moveDir: number; // -1 CCW, 0 none, +1 CW
  jumpJustPressed: boolean;
  jumpHeld: boolean;
  jumpJustReleased: boolean;
}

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
    coyoteTimer: 0.12,
    jumpBufferTimer: 0,
    airJumpsLeft: run.mods.extraJumps,
    jumpHeld: false,
    dashCooldown: 0,
    dashMaxCooldown: 2.4 * run.mods.cooldownMult,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    tacticalCooldown: 0,
    tacticalMaxCooldown: char.tacticalSkillCooldown * run.mods.cooldownMult,
    weaponId: run.weaponId,
    fireCooldown: 0,
    invulnTimer: 0.6,
    shieldActive: run.mods.stageShield,
    shieldTimer: 0,
    aegisActive: false,
    runCycle: 0,
    squashX: 1,
    squashY: 1,
    scarfTrail: [],
    dashGhosts: [],
    eaten: false,
  };
}

export function findPlanetById(level: LevelState, id: number | null): Planet | undefined {
  if (id === null) return undefined;
  return level.planets.find((p) => p.id === id);
}

export function updatePlanets(level: LevelState, player: PlayerState, dt: number, worldScale: number): void {
  for (const p of level.planets) {
    p.prevX = p.x;
    p.prevY = p.y;
    p.prevRotation = p.rotation;

    if (p.kind === 'moving') {
      const t = level.timeElapsed * p.moveFreq + p.movePhase;
      p.x = p.baseX + Math.sin(t) * p.moveAmpX;
      p.y = p.baseY + Math.cos(t * 0.85) * p.moveAmpY;
    }

    if (p.spinSpeed !== 0) {
      p.rotation += p.spinSpeed * dt * worldScale;
    }

    if (p.respawnFlash > 0) {
      p.respawnFlash = Math.max(0, p.respawnFlash - dt * 2.5);
    }

    // Crumbling planet lifecycle: solid -> shaking -> collapsed -> auto respawn!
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

          // Safety: if player happens to be inside regenerating planet, push cleanly to surface
          const sample = samplePlanetSurface(p, player.x, player.y);
          if (sample.distance < player.radius) {
            player.x = sample.closest.x + sample.normal.x * (player.radius + 2);
            player.y = sample.closest.y + sample.normal.y * (player.radius + 2);
            player.vx += sample.normal.x * 160;
            player.vy += sample.normal.y * 160;
          }
        }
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
  let bestDist = Infinity;
  let currentPlanet: Planet | null = null;
  let currentDist = Infinity;

  for (const p of level.planets) {
    if (p.crumbleState === 'collapsed') continue;
    const s = samplePlanetSurface(p, x, y);
    if (p.id === currentId) {
      currentPlanet = p;
      currentDist = s.distance;
    }
    if (s.distance < bestDist) {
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
  onAegisPop?: () => void
): boolean {
  if (player.eaten || player.invulnTimer > 0 || player.dashTimer > 0) return false;

  // Shield absorption (Stage Aegis or Volt's Aegis Overdrive)
  if (player.shieldActive) {
    player.shieldActive = false;
    player.shieldTimer = 0;
    player.invulnTimer = 0.9;
    sfx.shieldBlock();
    addScreenShake(level, 6, 0.18);
    spawnParticles(level, player.x, player.y, 16, '#74f2ff', 80, 240, 4, 7, 'diamond');
    addFloatingText(level, player.x, player.y - 20, '护盾抵挡!', '#74f2ff', 1.1);
    if (player.aegisActive) {
      player.aegisActive = false;
      onAegisPop?.();
    }
    return false;
  }

  run.hp = Math.max(0, run.hp - 1);
  player.invulnTimer = 1.25;
  sfx.hurt();
  addScreenShake(level, 9, 0.25);
  level.hitstopTimer = 0.05;
  spawnParticles(level, player.x, player.y, 18, '#ff4d6d', 70, 250, 4, 8, 'square');
  addFloatingText(level, player.x, player.y - 22, '-1 ♥', '#ff4d6d', 1.2);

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
  onAegisPop?: () => void
): void {
  const char = getCharacter(run.characterId);

  // Update visual squash/stretch spring back
  player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 14));
  player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 14));

  // Fade dash ghosts
  for (let i = player.dashGhosts.length - 1; i >= 0; i--) {
    player.dashGhosts[i].alpha -= dt * 4.5;
    if (player.dashGhosts[i].alpha <= 0) {
      player.dashGhosts.splice(i, 1);
    }
  }

  if (player.eaten) {
    // Pulled cleanly into the monster's mouth!
    const m = level.monster;
    player.x = lerp(player.x, m.x, Math.min(1, dt * 14));
    player.y = lerp(player.y, m.y, Math.min(1, dt * 14));
    player.squashX = lerp(player.squashX, 0.1, Math.min(1, dt * 10));
    player.squashY = lerp(player.squashY, 0.1, Math.min(1, dt * 10));
    return;
  }

  // Cooldowns & timers
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.tacticalCooldown > 0) player.tacticalCooldown = Math.max(0, player.tacticalCooldown - dt);
  if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - dt);

  if (player.shieldTimer > 0) {
    player.shieldTimer -= dt;
    if (player.shieldTimer <= 0) {
      player.shieldTimer = 0;
      if (player.aegisActive) {
        player.aegisActive = false;
        player.shieldActive = false;
        onAegisPop?.();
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

  // Carry player with moving/rotating grounded planet
  const groundedPlanet = player.grounded ? findPlanetById(level, player.planetId) : undefined;
  if (groundedPlanet) {
    if (groundedPlanet.crumbleState === 'collapsed') {
      player.grounded = false;
      player.planetId = null;
    } else {
      const dx = groundedPlanet.x - groundedPlanet.prevX;
      const dy = groundedPlanet.y - groundedPlanet.prevY;
      const dRot = groundedPlanet.rotation - groundedPlanet.prevRotation;
      player.x += dx;
      player.y += dy;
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

  // ===== ACTIVE PHASE DASH =====
  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    const dashSpeed = 660;
    player.vx = player.dashDirX * dashSpeed;
    player.vy = player.dashDirY * dashSpeed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.grounded = false;
    player.planetId = null;

    player.dashGhosts.push({
      x: player.x,
      y: player.y,
      nx: player.nx,
      ny: player.ny,
      alpha: 0.72,
    });

    // Prevent tunneling inside solid planets during dash
    for (const p of level.planets) {
      if (p.crumbleState === 'collapsed') continue;
      const sample = samplePlanetSurface(p, player.x, player.y);
      if (sample.distance < player.radius) {
        player.x = sample.closest.x + sample.normal.x * (player.radius + 1);
        player.y = sample.closest.y + sample.normal.y * (player.radius + 1);
        player.nx = sample.normal.x;
        player.ny = sample.normal.y;
        player.dashTimer = 0;
        player.vx *= 0.45;
        player.vy *= 0.45;
        break;
      }
    }

    if (player.dashTimer <= 0) {
      // Smooth exit velocity after dash
      player.vx *= 0.52;
      player.vy *= 0.52;
    }
    updateScarfTrail(player);
    return;
  }

  const maxSpeed = char.moveSpeed * run.mods.moveSpeedMult;
  const jumpForce = char.jumpForce * run.mods.jumpMult;

  // Choose dominant gravity planet
  const gravPlanet = selectGravityPlanet(level, player.x, player.y, player.gravityPlanetId);
  player.gravityPlanetId = gravPlanet ? gravPlanet.id : null;

  const activeGround = player.grounded ? findPlanetById(level, player.planetId) : undefined;

  if (activeGround && activeGround.crumbleState !== 'collapsed') {
    player.coyoteTimer = 0.12;
    player.airJumpsLeft = run.mods.extraJumps;

    // Trigger crumbling planet timer on contact
    if (activeGround.kind === 'crumble' && activeGround.crumbleState === 'solid') {
      activeGround.crumbleState = 'shaking';
      activeGround.crumbleTimer = 0;
    } else if (activeGround.kind !== 'crumble') {
      player.lastSafePlanetId = activeGround.id;
      player.lastSafeAngle = Math.atan2(player.y - activeGround.y, player.x - activeGround.x) - activeGround.rotation;
    }

    const sample = samplePlanetSurface(activeGround, player.x, player.y);
    player.nx = sample.normal.x;
    player.ny = sample.normal.y;

    const currentTanSpeed = dot(player.vx, player.vy, sample.tangentCW.x, sample.tangentCW.y);
    const isIce = activeGround.kind === 'ice';
    const accel = isIce ? 620 : 2200;
    const friction = isIce ? 140 : 1950;

    let targetTan = currentTanSpeed;
    if (input.moveDir !== 0) {
      const desired = input.moveDir * maxSpeed;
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
          isIce ? '#a8f9ff' : 'rgba(255,255,255,0.6)',
          15,
          45,
          2,
          4
        );
      }
    } else {
      const decel = Math.min(Math.abs(currentTanSpeed), friction * dt);
      targetTan = currentTanSpeed - Math.sign(currentTanSpeed) * decel;
    }

    // Move along tangent, then smoothly project back onto planet surface (glides around rounded corners!)
    const nextX = player.x + sample.tangentCW.x * targetTan * dt;
    const nextY = player.y + sample.tangentCW.y * targetTan * dt;
    const nextSample = samplePlanetSurface(activeGround, nextX, nextY);

    player.x = nextSample.closest.x + nextSample.normal.x * player.radius;
    player.y = nextSample.closest.y + nextSample.normal.y * player.radius;
    player.nx = nextSample.normal.x;
    player.ny = nextSample.normal.y;
    player.vx = nextSample.tangentCW.x * targetTan;
    player.vy = nextSample.tangentCW.y * targetTan;

    // Jump from ground
    if (player.jumpBufferTimer > 0) {
      performJump(level, player, nextSample.normal.x, nextSample.normal.y, nextSample.tangentCW.x * targetTan, nextSample.tangentCW.y * targetTan, jumpForce, false);
    }
  } else {
    // ===== AIRBORNE 360° GRAVITY PHYSICS =====
    player.grounded = false;
    player.planetId = null;
    if (player.coyoteTimer > 0) {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (gravPlanet) {
      const gSample = samplePlanetSurface(gravPlanet, player.x, player.y);
      // Smoothly align character upright to dominant planet's gravity normal
      const nLerp = Math.min(1, dt * 10);
      const nSmooth = normalize(lerp(player.nx, gSample.normal.x, nLerp), lerp(player.ny, gSample.normal.y, nLerp));
      player.nx = nSmooth.x;
      player.ny = nSmooth.y;

      // Gravitational pull (softly tapers at extreme range so planets feel distinct)
      const distFactor = gSample.distance < gravPlanet.gravityRadius ? 1 : 0.65;
      const gForce = gravPlanet.gravityStrength * distFactor;
      player.vx -= gSample.normal.x * gForce * dt;
      player.vy -= gSample.normal.y * gForce * dt;

      // Crisp air steering along planet tangent
      if (input.moveDir !== 0) {
        const airAccel = 780;
        const tanSpeed = dot(player.vx, player.vy, gSample.tangentCW.x, gSample.tangentCW.y);
        const desired = input.moveDir * maxSpeed * 1.05;
        if ((input.moveDir > 0 && tanSpeed < desired) || (input.moveDir < 0 && tanSpeed > desired)) {
          player.vx += gSample.tangentCW.x * input.moveDir * airAccel * dt;
          player.vy += gSample.tangentCW.y * input.moveDir * airAccel * dt;
        }
      }

      // Variable jump height on early release
      if (input.jumpJustReleased) {
        const vRad = dot(player.vx, player.vy, gSample.normal.x, gSample.normal.y);
        if (vRad > 110) {
          player.vx -= gSample.normal.x * vRad * 0.45;
          player.vy -= gSample.normal.y * vRad * 0.45;
        }
      }

      // Coyote jump OR double jump!
      if (player.jumpBufferTimer > 0) {
        if (player.coyoteTimer > 0) {
          const tanV = dot(player.vx, player.vy, gSample.tangentCW.x, gSample.tangentCW.y);
          performJump(level, player, gSample.normal.x, gSample.normal.y, gSample.tangentCW.x * tanV, gSample.tangentCW.y * tanV, jumpForce, false);
        } else if (player.airJumpsLeft > 0) {
          player.airJumpsLeft -= 1;
          const tanV = dot(player.vx, player.vy, gSample.tangentCW.x, gSample.tangentCW.y);
          const boostTan = input.moveDir !== 0 ? input.moveDir * maxSpeed * 0.9 : tanV * 0.85;
          performJump(
            level,
            player,
            gSample.normal.x,
            gSample.normal.y,
            gSample.tangentCW.x * boostTan,
            gSample.tangentCW.y * boostTan,
            jumpForce * 0.94,
            true
          );
        }
      }
    }

    // Clamp terminal speed
    const spd = Math.hypot(player.vx, player.vy);
    if (spd > 680) {
      player.vx = (player.vx / spd) * 680;
      player.vy = (player.vy / spd) * 680;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Resolve landing against all solid planets
    for (const p of level.planets) {
      if (p.crumbleState === 'collapsed') continue;
      const sample = samplePlanetSurface(p, player.x, player.y);
      if (sample.distance <= player.radius) {
        const vRad = dot(player.vx, player.vy, sample.normal.x, sample.normal.y);
        player.x = sample.closest.x + sample.normal.x * player.radius;
        player.y = sample.closest.y + sample.normal.y * player.radius;
        player.nx = sample.normal.x;
        player.ny = sample.normal.y;
        player.gravityPlanetId = p.id;

        if (vRad <= 35) {
          if (p.kind === 'bounce') {
            // Super springy bounce planet!
            const tanV = dot(player.vx, player.vy, sample.tangentCW.x, sample.tangentCW.y);
            player.vx = sample.tangentCW.x * tanV * 0.9 + sample.normal.x * (jumpForce * 1.38);
            player.vy = sample.tangentCW.y * tanV * 0.9 + sample.normal.y * (jumpForce * 1.38);
            player.grounded = false;
            player.planetId = null;
            player.airJumpsLeft = run.mods.extraJumps;
            player.squashX = 0.65;
            player.squashY = 1.45;
            sfx.bounce();
            spawnParticles(level, sample.closest.x, sample.closest.y, 12, '#38ef7d', 70, 210, 3, 6, 'diamond');
          } else {
            const tanV = dot(player.vx, player.vy, sample.tangentCW.x, sample.tangentCW.y);
            player.vx = sample.tangentCW.x * tanV;
            player.vy = sample.tangentCW.y * tanV;
            player.grounded = true;
            player.planetId = p.id;
            player.airJumpsLeft = run.mods.extraJumps;
            player.squashX = 1.3;
            player.squashY = 0.72;
            sfx.land();
            spawnParticles(level, sample.closest.x, sample.closest.y, 6, 'rgba(255,255,255,0.7)', 30, 110, 2, 5);
          }
          break;
        }
      }
    }
  }

  // Deep-space rescue if player flies way outside the star cluster
  if (
    player.x < level.boundsMinX ||
    player.x > level.boundsMaxX ||
    player.y < level.boundsMinY ||
    player.y > level.boundsMaxY
  ) {
    const safePlanet =
      findPlanetById(level, player.lastSafePlanetId) ??
      level.planets.find((p) => p.kind === 'start') ??
      level.planets[0];
    damagePlayer(level, player, run, player.x, player.y, onAegisPop);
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
    addFloatingText(level, player.x, player.y - 24, '引力拉回!', '#ffd166', 1.0);
  }

  updateScarfTrail(player);
}

function performJump(
  level: LevelState,
  player: PlayerState,
  nx: number,
  ny: number,
  tanVx: number,
  tanVy: number,
  jumpForce: number,
  isAirJump: boolean
): void {
  player.grounded = false;
  player.planetId = null;
  player.coyoteTimer = 0;
  player.jumpBufferTimer = 0;
  player.vx = tanVx * 0.92 + nx * jumpForce;
  player.vy = tanVy * 0.92 + ny * jumpForce;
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
}

function updateScarfTrail(player: PlayerState): void {
  player.scarfTrail.unshift({ x: player.x, y: player.y });
  const maxLen = clamp(player.dashTimer > 0 ? 12 : 7, 5, 12);
  if (player.scarfTrail.length > maxLen) {
    player.scarfTrail.length = maxLen;
  }
}
