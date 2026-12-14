import { sfx } from './audio';
import {
  findLockTarget,
  fireWeapon,
  handleMeteorSlam,
  handlePlayerJump,
  handlePlayerLandNewPlanet,
  pickupOrSwapDroppedWeapon,
  startBountyTrial,
  swapActiveWeapon,
  triggerAegisEmp,
  triggerChronoFold,
  triggerTacticalSkill,
} from './combat';
import { updateCharacterPassives } from './combat/skills';
import { isPlayerTether } from './combat/weapons';
import { getCharacter, getEffectiveCharacterStats } from './data/characters';
import { createWeaponInstance } from './data/weapons';
import { clamp, isPlanetSolid, normalize, pointOnPlanetAtAngle } from './math';
import {
  addFloatingText,
  findPlanetById,
  type MovementInput,
  type PhysicsHooks,
  spawnParticles,
  updatePlayerPhysics,
  useNearbyPortal,
} from './physics';
import { getStyleBuffs, initPlayerStyleFields, updateStyleRank } from './styleRank';
import type {
  CharacterId,
  CoopGuestInput,
  CoopPartnerView,
  DroppedWeapon,
  LevelState,
  PlayerState,
  RunState,
  StagePoi,
  TetherBeam,
  WormholePortal,
} from './types';

const guestPrevJumpHeld = new WeakMap<PlayerState, boolean>();

export function createCoopGuestRun(
  hostRun: RunState,
  guestHero: CharacterId,
  guestChromatic = false
): RunState {
  const char = getCharacter(guestHero);
  const difficulty = hostRun.difficulty ?? 'normal';
  const effectiveStats = getEffectiveCharacterStats(char, difficulty);
  const activeMutators = [...(hostRun.activeMutators ?? [])];
  const glassPenalty = activeMutators.includes('glass_cannon') ? 2 : 0;
  const baseMaxShield = Math.max(1, effectiveStats.maxShield - glassPenalty);
  const blueShieldBonus = hostRun.mods.blueShield ? 1 : 0;
  const maxShield = baseMaxShield + blueShieldBonus;
  const starterWeapon = createWeaponInstance(1000, char.weaponId);

  const guestRun: RunState = {
    characterId: char.id,
    sectorIndex: hostRun.sectorIndex,
    stageIndex: hostRun.stageIndex,
    stagesPerSector: hostRun.stagesPerSector,
    mainSectors: hostRun.mainSectors,
    inVoidAbyss: hostRun.inVoidAbyss,
    hp: effectiveStats.maxHp,
    maxHp: effectiveStats.maxHp,
    shield: maxShield,
    maxShield,
    shieldRegenDelay: 0,
    shieldRegenAccum: 0,
    mp: effectiveStats.maxMp,
    maxMp: effectiveStats.maxMp,
    diamonds: hostRun.diamonds,
    totalKills: hostRun.totalKills,
    vampireCounter: 0,
    stagesCleared: hostRun.stagesCleared,
    weapons: [starterWeapon],
    activeWeaponIdx: 0,
    nextWeaponUid: 1001,
    relicCounts: { ...hostRun.relicCounts },
    relicOrder: hostRun.relicOrder ? [...hostRun.relicOrder] : [],
    mods: { ...hostRun.mods },
    shopRerollCost: hostRun.shopRerollCost,
    shopTalentRerollCost: hostRun.shopTalentRerollCost,
    forgeGachaCount: hostRun.forgeGachaCount ?? 0,
    activeMutators,
    chromaticSkin: guestChromatic,
    bossDamagedThisStage: false,
    usedNonMeleeThisRun: false,
    fusedWeaponThisRun: false,
    maxStyleRank: 'NONE',
    styleSTimeSec: 0,
    difficulty,
    mapComplexity: hostRun.mapComplexity ?? 'normal',
    isTutorial: false,
    runElapsedSec: hostRun.runElapsedSec ?? 0,
  };

  syncHostEconomyAndTalentsToGuest(hostRun, guestRun, { fullShield: true });
  return guestRun;
}

export function syncHostEconomyAndTalentsToGuest(
  hostRun: RunState,
  guestRun: RunState,
  applyHealingDelta?: {
    hpHeal?: number;
    fullShield?: boolean;
    mpRefill?: boolean;
  }
): void {
  const difficulty = hostRun.difficulty ?? 'normal';
  const glassPenalty = hostRun.activeMutators?.includes('glass_cannon') ? 2 : 0;

  // Shared gold & progression
  guestRun.diamonds = hostRun.diamonds;
  guestRun.relicCounts = { ...hostRun.relicCounts };
  guestRun.relicOrder = hostRun.relicOrder ? [...hostRun.relicOrder] : [];
  guestRun.mods = { ...hostRun.mods };
  guestRun.sectorIndex = hostRun.sectorIndex;
  guestRun.stageIndex = hostRun.stageIndex;
  guestRun.inVoidAbyss = hostRun.inVoidAbyss;
  guestRun.stagesCleared = hostRun.stagesCleared;
  guestRun.totalKills = hostRun.totalKills;
  guestRun.difficulty = difficulty;
  guestRun.mapComplexity = hostRun.mapComplexity ?? guestRun.mapComplexity;
  guestRun.activeMutators = [...(hostRun.activeMutators ?? [])];

  // Propagate Host max-HP / max-Shield / max-MP upgrades (from talents, shop, or sacrifice) to Guest
  const hostChar = getCharacter(hostRun.characterId);
  const hostBase = getEffectiveCharacterStats(hostChar, difficulty);
  const hostBaseShield = Math.max(1, hostBase.maxShield - glassPenalty);

  const modsExtra = hostRun.mods as typeof hostRun.mods & {
    maxHpBonus?: number;
    maxShieldBonus?: number;
    maxMpBonus?: number;
  };
  const hpBonus = Math.max(0, hostRun.maxHp - hostBase.maxHp) + (modsExtra.maxHpBonus ?? 0);
  const shieldBonus =
    Math.max(0, hostRun.maxShield - hostBaseShield) + (modsExtra.maxShieldBonus ?? 0);
  const mpBonus = Math.max(0, hostRun.maxMp - hostBase.maxMp) + (modsExtra.maxMpBonus ?? 0);

  const guestChar = getCharacter(guestRun.characterId);
  const guestBase = getEffectiveCharacterStats(guestChar, difficulty);
  const guestBaseShield = Math.max(1, guestBase.maxShield - glassPenalty);

  const prevMaxHp = guestRun.maxHp;
  const prevMaxShield = guestRun.maxShield;
  const prevMaxMp = guestRun.maxMp;

  const expectedMaxHp = Math.max(1, guestBase.maxHp + hpBonus);
  const expectedMaxShield = Math.max(1, guestBaseShield + shieldBonus);
  const expectedMaxMp = Math.max(30, guestBase.maxMp + mpBonus);

  guestRun.maxHp = expectedMaxHp;
  guestRun.maxShield = expectedMaxShield;
  guestRun.maxMp = expectedMaxMp;

  if (expectedMaxHp > prevMaxHp && guestRun.hp > 0) {
    guestRun.hp += expectedMaxHp - prevMaxHp;
  }
  if (expectedMaxShield > prevMaxShield) {
    guestRun.shield += expectedMaxShield - prevMaxShield;
  }
  if (expectedMaxMp > prevMaxMp) {
    guestRun.mp += expectedMaxMp - prevMaxMp;
  }

  if (applyHealingDelta?.hpHeal && applyHealingDelta.hpHeal > 0 && guestRun.hp > 0) {
    guestRun.hp = Math.min(guestRun.maxHp, guestRun.hp + applyHealingDelta.hpHeal);
  }
  if (applyHealingDelta?.fullShield) {
    guestRun.shield = guestRun.maxShield;
    guestRun.shieldRegenDelay = 0;
    guestRun.shieldRegenAccum = 0;
  }
  if (applyHealingDelta?.mpRefill) {
    guestRun.mp = guestRun.maxMp;
  }

  guestRun.hp = clamp(guestRun.hp, 0, guestRun.maxHp);
  guestRun.shield = clamp(guestRun.shield, 0, guestRun.maxShield);
  guestRun.mp = clamp(guestRun.mp, 0, guestRun.maxMp);
}

export function scaleLevelForCoop2P(level: LevelState): void {
  for (const e of level.enemies) {
    if (e.dead) continue;
    const scaledMax = Math.max(1, Math.round(e.maxHp * 1.45));
    e.maxHp = scaledMax;
    e.hp = scaledMax;
  }

  const m = level.monster;
  if (m && m.isBoss) {
    const scaledBoss = Math.max(1, Math.round(m.bossMaxHp * 1.65));
    m.bossMaxHp = scaledBoss;
    m.bossHp = scaledBoss;
    for (const core of m.cores) {
      if (core.dead) continue;
      const scaledCore = Math.max(1, Math.round(core.maxHp * 1.65));
      core.maxHp = scaledCore;
      core.hp = scaledCore;
    }
  }
}

export function buildCoopPartnerView(
  slot: 1 | 2,
  player: PlayerState,
  run: RunState
): CoopPartnerView {
  return {
    slot,
    label: slot === 1 ? 'P1 房主' : 'P2 队友',
    characterId: run.characterId,
    chromaticSkin: Boolean(run.chromaticSkin),
    player,
    hp: run.hp,
    maxHp: run.maxHp,
    shield: run.shield,
    maxShield: run.maxShield,
    mp: run.mp,
    maxMp: run.maxMp,
    downed: Boolean(player.downed),
    reviveProgress: player.reviveProgress ?? 0,
    weapons: run.weapons,
    activeWeaponIdx: run.activeWeaponIdx,
  };
}

function stepSingleRevive(
  level: LevelState,
  rescuer: PlayerState,
  downed: PlayerState,
  downedRun: RunState,
  dt: number
): void {
  if (!downed.downed) {
    downed.reviveProgress = 0;
    return;
  }

  if (!rescuer.downed && !rescuer.eaten) {
    const dist = Math.hypot(rescuer.x - downed.x, rescuer.y - downed.y);
    if (dist <= 95) {
      downed.reviveProgress = Math.min(1, (downed.reviveProgress ?? 0) + dt * 0.5);
      if (Math.random() < dt * 16) {
        spawnParticles(level, downed.x, downed.y, 1, '#ffd166', 25, 95, 2.2, 5, 'diamond');
      }
      if (downed.reviveProgress >= 1) {
        downed.downed = false;
        downed.reviveProgress = 0;
        downedRun.hp = Math.max(2, Math.ceil(downedRun.maxHp * 0.5));
        downedRun.shield = downedRun.maxShield;
        downedRun.shieldRegenDelay = 0;
        downedRun.shieldRegenAccum = 0;
        downed.invulnTimer = 2.0;

        for (const proj of level.projectiles) {
          if (
            !proj.dead &&
            !proj.fromPlayer &&
            Math.hypot(proj.x - downed.x, proj.y - downed.y) <= 160
          ) {
            proj.dead = true;
            spawnParticles(level, proj.x, proj.y, 4, '#ffd166', 30, 110, 2, 4.5, 'diamond');
          }
        }

        spawnParticles(level, downed.x, downed.y, 24, '#ffd166', 65, 230, 3, 7, 'diamond');
        spawnParticles(level, downed.x, downed.y, 12, '#55efc4', 45, 165, 2.5, 5.5, 'circle');
        sfx.flavor();
        addFloatingText(level, downed.x, downed.y - 34, '✦ 队友已复活!', '#ffd166', 1.28);
      }
      return;
    }
  }

  downed.reviveProgress = Math.max(0, (downed.reviveProgress ?? 0) - dt * 0.18);
}

export function updateCoopDownedAndRevive(
  level: LevelState,
  p1: PlayerState,
  r1: RunState,
  p2: PlayerState,
  r2: RunState,
  dt: number
): { bothDowned: boolean } {
  stepSingleRevive(level, p1, p2, r2, dt);
  stepSingleRevive(level, p2, p1, r1, dt);
  return { bothDowned: Boolean(p1.downed && p2.downed) };
}

export function anchorDownedPlayer(level: LevelState, player: PlayerState, dt: number): void {
  player.vx = 0;
  player.vy = 0;
  player.dashTimer = 0;
  player.dashMode = 'none';
  if (player.invulnTimer > 0) {
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  }
  for (let i = player.dashGhosts.length - 1; i >= 0; i--) {
    player.dashGhosts[i].alpha -= dt * 4.5;
    if (player.dashGhosts[i].alpha <= 0) {
      player.dashGhosts.splice(i, 1);
    }
  }

  if (player.grounded && player.planetId !== null) {
    const host = findPlanetById(level, player.planetId);
    if (host && isPlanetSolid(host)) {
      const dx = host.x - host.prevX;
      const dy = host.y - host.prevY;
      const dRot = host.rotation - host.prevRotation;
      player.x += dx;
      player.y += dy;
      if (Math.abs(dRot) > 1e-6) {
        const rx = player.x - host.x;
        const ry = player.y - host.y;
        const c = Math.cos(dRot);
        const s = Math.sin(dRot);
        player.x = host.x + (rx * c - ry * s);
        player.y = host.y + (rx * s + ry * c);
      }
    } else {
      player.grounded = false;
      player.planetId = null;
    }
  }
}

export function updateCoopGuestOnHost(
  level: LevelState,
  hostPlayer: PlayerState,
  hostRun: RunState,
  guestPlayer: PlayerState,
  guestRun: RunState,
  guestInput: CoopGuestInput,
  dt: number,
  callbacks: { onInteract?: () => void; onStageFeed?: () => void } = {}
): void {
  // Keep shared gold & kill baselines in sync
  guestRun.diamonds = hostRun.diamonds;
  const guestDiamondsBefore = guestRun.diamonds;
  const guestKillsBefore = guestRun.totalKills;

  if (guestPlayer.downed) {
    anchorDownedPlayer(level, guestPlayer, dt);
    return;
  }

  const prevJumpHeld = guestPrevJumpHeld.get(guestPlayer) ?? false;
  const jumpJustReleased = prevJumpHeld && !guestInput.jumpHeld;
  guestPrevJumpHeld.set(guestPlayer, guestInput.jumpHeld);

  const mappedInput: MovementInput = {
    moveDir: guestInput.moveDir,
    jumpJustPressed: guestInput.jumpPressed,
    jumpHeld: guestInput.jumpHeld,
    jumpJustReleased,
    dashJustPressed: guestInput.dashPressed,
  };

  // Preserve Host proximity prompts, lock target, and partner reference while simulating Guest
  const savedNearbyWeapon = level.nearbyWeapon;
  const savedNearbyPoi = level.nearbyPoi;
  const savedNearbyPortal = level.nearbyPortal;
  const savedLockTarget = level.lockTarget;
  const savedPartner = level.coopPartner;

  // Point level.coopPartner at Host so damagePlayer checks Host's downed state if Guest takes lethal hit
  level.coopPartner = buildCoopPartnerView(1, hostPlayer, hostRun);

  let guestNearbyWeapon: DroppedWeapon | null = null;
  let guestNearbyPortal: WormholePortal | null = null;

  try {
    const guestHooks: PhysicsHooks = {
      onAegisPop: () => triggerAegisEmp(level, guestPlayer, guestRun),
      onShieldBreak: () => triggerChronoFold(level, guestPlayer, guestRun),
      onJump: () => handlePlayerJump(level, guestPlayer, guestRun),
      onLandNewPlanet: (planet, peakAltitude) =>
        handlePlayerLandNewPlanet(level, guestPlayer, guestRun, planet, peakAltitude),
      onMeteorSlam: (peakAltitude) => handleMeteorSlam(level, guestPlayer, guestRun, peakAltitude),
    };

    updatePlayerPhysics(level, guestPlayer, guestRun, mappedInput, dt, guestHooks);
    guestNearbyWeapon = level.nearbyWeapon;
    guestNearbyPortal = level.nearbyPortal;

    // Restore Host proximity prompts immediately
    level.nearbyWeapon = savedNearbyWeapon;
    level.nearbyPoi = savedNearbyPoi;
    level.nearbyPortal = savedNearbyPortal;

    // Handle swap weapon
    if (guestInput.swapPressed) {
      swapActiveWeapon(level, guestPlayer, guestRun);
    }

    // Compute Guest's lock target (auto-lock closest enemy near guest, or aim direction fallback)
    const guestLock = findLockTarget(level, guestPlayer, guestRun);
    if (!guestLock && guestInput.aimActive) {
      const aimVecX = guestInput.aimIsDir ? guestInput.aimX : guestInput.aimX - guestPlayer.x;
      const aimVecY = guestInput.aimIsDir ? guestInput.aimY : guestInput.aimY - guestPlayer.y;
      if (Math.hypot(aimVecX, aimVecY) > 0.05) {
        const tanX = -guestPlayer.ny;
        const tanY = guestPlayer.nx;
        const proj = aimVecX * tanX + aimVecY * tanY;
        if (Math.abs(proj) > 1e-3) {
          guestPlayer.facing = proj >= 0 ? 1 : -1;
        }
      }
    }

    level.lockTarget = guestLock;

    // Handle Guest tactical skill
    if (guestInput.skillPressed) {
      triggerTacticalSkill(level, guestPlayer, guestRun);
    }

    // Preserve Host's active player tethers while calling fireWeapon for Guest
    const hostPlayerTethers: TetherBeam[] = level.tethers.filter((t) => isPlayerTether(t));
    fireWeapon(level, guestPlayer, guestRun, dt, guestInput.firing);
    if (hostPlayerTethers.length > 0) {
      for (const ht of hostPlayerTethers) {
        level.tethers.push(ht);
      }
    }

    // Guest style rank, shield regen, natural MP regen, and character passives
    if ((guestPlayer.swapStrikeCooldown ?? 0) > 0) {
      guestPlayer.swapStrikeCooldown = Math.max(0, (guestPlayer.swapStrikeCooldown ?? 0) - dt);
    }
    updateStyleRank(level, guestPlayer, guestRun, dt);

    if (guestRun.mods.allTerrain && guestPlayer.chillTimer > 0) {
      guestPlayer.chillTimer = 0;
    }

    if (guestRun.shieldRegenDelay > 0) {
      guestRun.shieldRegenDelay = Math.max(0, guestRun.shieldRegenDelay - dt);
    }
    if (
      guestRun.shieldRegenDelay <= 0 &&
      guestRun.shield < guestRun.maxShield &&
      !guestPlayer.eaten
    ) {
      guestRun.shieldRegenAccum += dt;
      const regenInterval = 0.55 / Math.max(0.25, guestRun.mods.shieldRegenSpeedMult);
      if (guestRun.shieldRegenAccum >= regenInterval) {
        guestRun.shieldRegenAccum -= regenInterval;
        guestRun.shield = Math.min(guestRun.maxShield, guestRun.shield + 1);
        sfx.shieldRegen();
        spawnParticles(level, guestPlayer.x, guestPlayer.y, 6, '#74f2ff', 30, 95, 2, 4, 'diamond');
        if (guestRun.characterId === 'volt') {
          guestPlayer.voltChargeBonus = true;
          addFloatingText(level, guestPlayer.x, guestPlayer.y - 24, '静电蓄能!', '#a29bfe', 0.9);
        }
      }
    } else if (guestRun.shield >= guestRun.maxShield) {
      guestRun.shieldRegenAccum = 0;
    }

    const mpRegenRate =
      (1.2 + guestRun.mods.mpRegenBonus) * getStyleBuffs(guestPlayer.styleEnergy).mpRegenMult;
    if (mpRegenRate > 0 && guestRun.mp < guestRun.maxMp && !guestPlayer.eaten) {
      guestRun.mp = Math.min(guestRun.maxMp, guestRun.mp + mpRegenRate * dt);
    }
    if (
      level.weather?.id === 'mana_storm' &&
      !guestPlayer.grounded &&
      !guestPlayer.eaten &&
      guestRun.mp < guestRun.maxMp
    ) {
      guestRun.mp = Math.min(guestRun.maxMp, guestRun.mp + 14 * dt);
    }

    updateCharacterPassives(level, guestPlayer, guestRun, dt);

    // Collect pickups near Guest (diamonds go to shared hostRun.diamonds!)
    for (const pk of level.pickups) {
      if (pk.collected || guestPlayer.eaten) continue;
      const d = Math.hypot(guestPlayer.x - pk.x, guestPlayer.y - pk.y);
      if (d < guestRun.mods.magnetRadius) {
        pk.freeFlying = true;
        const pull = normalize(guestPlayer.x - pk.x, guestPlayer.y - pk.y);
        const speed = 420 * (1 - d / (guestRun.mods.magnetRadius * 1.25));
        pk.vx = pull.x * Math.max(195, speed);
        pk.vy = pull.y * Math.max(195, speed);
      }
      if (d < guestPlayer.radius + 14) {
        pk.collected = true;
        if (pk.kind === 'diamond') {
          hostRun.diamonds += pk.value;
          guestRun.diamonds = hostRun.diamonds;
          level.diamondsCollected += pk.value;
          sfx.diamond();
          spawnParticles(level, pk.x, pk.y, 7, '#ffd166', 40, 140, 2, 5, 'diamond');
        } else if (pk.kind === 'mp_orb') {
          const gain = pk.value > 0 ? pk.value : 12;
          guestRun.mp = Math.min(guestRun.maxMp, guestRun.mp + gain);
          sfx.mpOrb();
          spawnParticles(level, pk.x, pk.y, 8, '#54a0ff', 40, 140, 2, 5, 'diamond');
          addFloatingText(level, pk.x, pk.y - 16, `+${gain} MP`, '#54a0ff', 0.95);
        } else if (pk.kind === 'heart') {
          guestRun.hp = Math.min(guestRun.maxHp, guestRun.hp + 1);
          sfx.weaponPickup();
          spawnParticles(level, pk.x, pk.y, 12, '#ff4d6d', 60, 180, 3, 6, 'diamond');
          addFloatingText(level, pk.x, pk.y - 16, '+1 ♥', '#ff4d6d', 1.2);
        }
      }
    }

    // Handle Guest interact button
    if (guestInput.interactPressed && !guestPlayer.eaten) {
      let handledInteract = false;

      // 1. Cleared Monster / Boss feed
      const m = level.monster;
      const feedRadius =
        m.isBoss && m.bossFreeFloat
          ? Math.max(m.radius + 66, m.radius + guestPlayer.radius + 54)
          : m.radius + 66;
      if (
        !m.fed &&
        m.vulnerable &&
        Math.hypot(guestPlayer.x - m.x, guestPlayer.y - m.y) < feedRadius
      ) {
        handledInteract = true;
        if (callbacks.onStageFeed) {
          callbacks.onStageFeed();
        } else {
          m.fed = true;
          m.chompAnim = 1;
          guestPlayer.eaten = true;
          level.nearbyMonsterFeed = false;
          level.stageCompleteTimer = 1.05;
          sfx.chomp();
          addFloatingText(level, m.x, m.y - 46, '啊呜! 喂食成功!', '#ffd166', 1.35);
        }
      }

      // 2. Nearby Stage POI
      if (!handledInteract) {
        let closestPoi: StagePoi | null = null;
        let closestPoiDist = 72;
        for (const poi of level.pois) {
          const d = Math.hypot(guestPlayer.x - poi.x, guestPlayer.y - poi.y);
          if (d < closestPoiDist) {
            closestPoiDist = d;
            closestPoi = poi;
          }
        }
        if (closestPoi) {
          if (
            closestPoi.kind === 'shop' ||
            closestPoi.kind === 'forge' ||
            closestPoi.kind === 'sacrifice'
          ) {
            handledInteract = true;
            addFloatingText(
              level,
              guestPlayer.x,
              guestPlayer.y - 32,
              '商店/锻造由房主操作',
              '#ffd166',
              1.05
            );
            sfx.uiMove();
          } else if (closestPoi.kind === 'bounty' && !closestPoi.used) {
            handledInteract = true;
            if (startBountyTrial(level, closestPoi.id)) {
              sfx.uiConfirm();
            }
          } else if (closestPoi.kind === 'vault' && !closestPoi.used) {
            handledInteract = true;
            addFloatingText(
              level,
              closestPoi.x,
              closestPoi.y - 34,
              '需打碎伴星供能晶柱破盾!',
              '#5cf2ff',
              1.15
            );
            sfx.uiMove();
          }
        }
      }

      // 3. Wormhole Portal
      if (!handledInteract && guestNearbyPortal) {
        level.nearbyPortal = guestNearbyPortal;
        handledInteract = useNearbyPortal(level, guestPlayer);
        level.nearbyPortal = savedNearbyPortal;
      }

      // 4. Dropped Weapon pickup / swap
      if (!handledInteract && guestNearbyWeapon) {
        level.nearbyWeapon = guestNearbyWeapon;
        handledInteract = pickupOrSwapDroppedWeapon(level, guestPlayer, guestRun);
        level.nearbyWeapon = savedNearbyWeapon;
      }

      // 5. Nearby SpringPad manual launch fallback
      if (!handledInteract) {
        for (const spring of level.springs) {
          if (spring.compressAnim > 0.55 || (spring.spawnAnim ?? 0) > 0) continue;
          const dist = Math.hypot(guestPlayer.x - spring.x, guestPlayer.y - spring.y);
          if (dist <= 48) {
            guestPlayer.x = spring.x + spring.nx * 14;
            guestPlayer.y = spring.y + spring.ny * 14;
            guestPlayer.nx = spring.nx;
            guestPlayer.ny = spring.ny;
            guestPlayer.vx = spring.launchDirX * spring.launchSpeed;
            guestPlayer.vy = spring.launchDirY * spring.launchSpeed;
            guestPlayer.grounded = false;
            guestPlayer.planetId = null;
            guestPlayer.airJumpsLeft = guestRun.mods.extraJumps;
            guestPlayer.coyoteTimer = 0;
            guestPlayer.stayOnPlanetTimer = 0;
            const travelDist = Math.hypot(spring.targetX - spring.x, spring.targetY - spring.y);
            guestPlayer.springFlightTimer = clamp(
              (travelDist / Math.max(360, spring.launchSpeed)) * 1.85 + 0.55,
              0.55,
              8.5
            );
            guestPlayer.slingshotTimer = Math.max(guestPlayer.slingshotTimer, 1.0);
            if (guestRun.mods.slingshotAce) {
              guestPlayer.slingshotShotReady = true;
            }
            spring.compressAnim = 1.0;
            sfx.bounce();
            spawnParticles(level, spring.x, spring.y, 14, spring.color, 75, 240, 3, 6.5, 'diamond');
            addFloatingText(level, spring.x, spring.y - 24, '返航弹射!', spring.color, 1.15);
            handledInteract = true;
            break;
          }
        }
      }

      if (handledInteract) {
        callbacks.onInteract?.();
      }
    }
  } finally {
    level.nearbyWeapon = savedNearbyWeapon;
    level.nearbyPoi = savedNearbyPoi;
    level.nearbyPortal = savedNearbyPortal;
    level.lockTarget = savedLockTarget;
    level.coopPartner = savedPartner;
  }

  // Reconcile any gold or kill increments awarded directly to guestRun into shared hostRun
  const diamondDelta = guestRun.diamonds - guestDiamondsBefore;
  if (diamondDelta !== 0 && guestRun.diamonds !== hostRun.diamonds) {
    hostRun.diamonds = Math.max(0, hostRun.diamonds + diamondDelta);
  }
  guestRun.diamonds = hostRun.diamonds;

  const killDelta = guestRun.totalKills - guestKillsBefore;
  if (killDelta > 0) {
    hostRun.totalKills += killDelta;
  }
  guestRun.totalKills = hostRun.totalKills;
}

export function spawnCoopGuestPlayer(level: LevelState, guestRun: RunState): PlayerState {
  const startPlanet = level.planets.find((p) => p.kind === 'start') ?? level.planets[0];
  const spawnAngle = -Math.PI / 2 + 0.34;
  const pt = pointOnPlanetAtAngle(startPlanet, spawnAngle, 14);
  const p = {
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
    airJumpsLeft: guestRun.mods.extraJumps,
    jumpHeld: false,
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
    tacticalCooldown: 0,
    tacticalMaxCooldown:
      getCharacter(guestRun.characterId).tacticalSkillCooldown * guestRun.mods.cooldownMult,
    fireCooldown: 0,
    invulnTimer: 0,
    hazardTickTimer: 0,
    portalCooldown: 0,
    chillTimer: 0,
    aegisShieldHp: 0,
    aegisTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: 1.1,
    dashMode: 'none' as const,
    dashDirX: 1,
    dashDirY: 0,
    dashGroundDir: 1 as const,
    evadeEmpoweredShots: 0,
    evadeEmpoweredTimer: 0,
    evadeDodgedThisDash: false,
    dashGhosts: [],
    runCycle: 0,
    squashX: 1,
    squashY: 1,
    scarfTrail: [],
    eaten: false,
    downed: false,
    reviveProgress: 0,
  };
  initPlayerStyleFields(p);
  return p;
}
