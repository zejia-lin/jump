import { sfx } from './audio';
import { clamp } from './math';
import type { LevelState, PlayerState, RunState, StyleRank } from './types';

export const STYLE_A_THRESHOLD = 45;
export const STYLE_S_THRESHOLD = 85;
export const STYLE_MAX = 100;

export const STYLE_HOLD_DURATION = 2.2;
export const STYLE_TAG_DURATION = 0.85;
export const STYLE_BURST_COOLDOWN = 7.0;
export const STYLE_BURST_RADIUS = 235;
export const STYLE_PLANET_LAND_WINDOW = 2.5;

export interface StyleBuffs {
  rank: StyleRank;
  mpRegenMult: number;
  skillCdMult: number;
  moveSpeedMult: number;
  goldDropMult: number;
  critBonus: number;
  damageMult: number;
}

export type StyleActionKind =
  | 'normal_kill'
  | 'air_kill'
  | 'cross_planet_kill'
  | 'swap_kill'
  | 'skill_hit'
  | 'graze'
  | 'parry'
  | 'defensive_block'
  | 'elite_kill'
  | 'boss_phase';

export type StyleBurstCombatHandler = (
  level: LevelState,
  player: PlayerState,
  run: RunState,
  radius: number
) => void;

let burstCombatHandler: StyleBurstCombatHandler | null = null;

export function registerStyleBurstCombatHandler(handler: StyleBurstCombatHandler): void {
  burstCombatHandler = handler;
}

export function getStyleRank(energy: number | undefined): StyleRank {
  const e = energy ?? 0;
  if (e >= STYLE_S_THRESHOLD) return 'S';
  if (e >= STYLE_A_THRESHOLD) return 'A';
  return 'NONE';
}

export function styleRankOrder(rank: StyleRank | undefined): number {
  if (rank === 'S') return 2;
  if (rank === 'A') return 1;
  return 0;
}

export function getStyleTierProgress(energy: number | undefined): number {
  const e = clamp(energy ?? 0, 0, STYLE_MAX);
  if (e >= STYLE_S_THRESHOLD) {
    return clamp((e - STYLE_S_THRESHOLD) / (STYLE_MAX - STYLE_S_THRESHOLD), 0, 1);
  }
  if (e >= STYLE_A_THRESHOLD) {
    return clamp((e - STYLE_A_THRESHOLD) / (STYLE_S_THRESHOLD - STYLE_A_THRESHOLD), 0, 1);
  }
  return clamp(e / STYLE_A_THRESHOLD, 0, 1);
}

export function getStyleBuffs(rankOrEnergy: StyleRank | number | undefined): StyleBuffs {
  const rank: StyleRank =
    typeof rankOrEnergy === 'number'
      ? getStyleRank(rankOrEnergy)
      : rankOrEnergy ?? 'NONE';

  if (rank === 'S') {
    return {
      rank: 'S',
      mpRegenMult: 1.35,
      skillCdMult: 1.22,
      moveSpeedMult: 1.1,
      goldDropMult: 1.25,
      critBonus: 0.15,
      damageMult: 1.12,
    };
  }
  if (rank === 'A') {
    return {
      rank: 'A',
      mpRegenMult: 1.2,
      skillCdMult: 1.12,
      moveSpeedMult: 1.06,
      goldDropMult: 1.15,
      critBonus: 0.08,
      damageMult: 1.0,
    };
  }
  return {
    rank: 'NONE',
    mpRegenMult: 1.0,
    skillCdMult: 1.0,
    moveSpeedMult: 1.0,
    goldDropMult: 1.0,
    critBonus: 0,
    damageMult: 1.0,
  };
}

export function initPlayerStyleFields(player: PlayerState, carryEnergy = 0): void {
  const clamped = clamp(carryEnergy, 0, STYLE_MAX);
  player.styleEnergy = clamped;
  player.styleRank = getStyleRank(clamped);
  player.styleHoldTimer = clamped >= STYLE_A_THRESHOLD ? 2.5 : 0;
  player.styleTagText = '';
  player.styleTagTimer = 0;
  player.stylePopTimer = 0;
  player.styleBurstCooldown = 0;
  player.styleBurstVisualTimer = 0;
  player.styleBurstX = player.x;
  player.styleBurstY = player.y;
  player.styleInCruise = false;
  player.stylePlanetLandTimer = 0;
  player.styleSamePlanetKills = 0;
  player.styleLastKillPlanetId = null;
  player.styleGrazeCd = 0;
  player.styleParryCd = 0;
  player.styleBlockCd = 0;
  player.styleSkillCd = 0;
}

export function notifyStyleLandNewPlanet(player: PlayerState): void {
  player.stylePlanetLandTimer = STYLE_PLANET_LAND_WINDOW;
  player.styleSamePlanetKills = 0;
}

function spawnBurstVisualParticles(level: LevelState, x: number, y: number): void {
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
    const spd = 110 + Math.random() * 210;
    const life = 0.35 + Math.random() * 0.3;
    level.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: 3.5 + Math.random() * 4.5,
      color: i % 3 === 0 ? '#fff6c2' : i % 2 === 0 ? '#ffd166' : '#ff9f43',
      life,
      maxLife: life,
      shape: i % 2 === 0 ? 'diamond' : 'circle',
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 10,
    });
  }
  level.floatingTexts.push({
    x,
    y: y - 42,
    vy: -46,
    text: '✦ S · 星穹震波!',
    color: '#ffd166',
    life: 1.05,
    maxLife: 1.05,
    scale: 1.32,
    critPulse: true,
  });
  level.shakeIntensity = Math.max(level.shakeIntensity, 7);
  level.shakeTime = Math.max(level.shakeTime, 0.22);
}

export function awardStylePoints(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  action: StyleActionKind,
  customTag?: string
): number {
  let gain = 0;
  let tag = customTag ?? '';

  switch (action) {
    case 'normal_kill': {
      // Same-planet stationary kill diminishing returns: 10 -> 8 -> 6 -> 5
      const pid = player.grounded ? player.planetId : null;
      if (pid !== null && player.styleLastKillPlanetId === pid) {
        const streak = (player.styleSamePlanetKills ?? 0) + 1;
        player.styleSamePlanetKills = streak;
        gain = Math.max(5, 10 - (streak - 1) * 2);
      } else {
        player.styleLastKillPlanetId = pid;
        player.styleSamePlanetKills = 1;
        gain = 10;
      }
      if (!tag) tag = '• 击杀';
      break;
    }
    case 'air_kill': {
      player.styleSamePlanetKills = 0;
      gain = 22;
      if (!tag) tag = '✦ 滞空击杀';
      break;
    }
    case 'cross_planet_kill': {
      player.styleSamePlanetKills = 0;
      player.styleLastKillPlanetId = player.planetId;
      gain = 22;
      if (!tag) tag = '🪐 跨星连击';
      break;
    }
    case 'swap_kill': {
      gain = 16;
      if (!tag) tag = '⚡ 切武连击';
      break;
    }
    case 'skill_hit': {
      if ((player.styleSkillCd ?? 0) > 0) return 0;
      player.styleSkillCd = 0.55;
      gain = 16;
      if (!tag) tag = '✦ 技能命中';
      break;
    }
    case 'graze': {
      if ((player.styleGrazeCd ?? 0) > 0) return 0;
      player.styleGrazeCd = 0.35;
      gain = 12;
      if (!tag) tag = '⚡ 擦弹';
      break;
    }
    case 'parry': {
      if ((player.styleParryCd ?? 0) > 0) return 0;
      player.styleParryCd = 0.3;
      gain = 16;
      if (!tag) tag = '⚔ 劈弹';
      break;
    }
    case 'defensive_block': {
      if ((player.styleBlockCd ?? 0) > 0) return 0;
      player.styleBlockCd = 0.4;
      gain = 12;
      if (!tag) tag = '🛡 护盾格挡';
      break;
    }
    case 'elite_kill': {
      player.styleSamePlanetKills = 0;
      gain = 30;
      if (!tag) tag = '★ 击破精英';
      break;
    }
    case 'boss_phase': {
      gain = 30;
      if (!tag) tag = '★ 破盾压制';
      break;
    }
  }

  if (gain <= 0) return 0;

  const prevEnergy = player.styleEnergy ?? 0;
  const prevRank = getStyleRank(prevEnergy);
  const nextEnergy = clamp(prevEnergy + gain, 0, STYLE_MAX);
  const nextRank = getStyleRank(nextEnergy);

  player.styleEnergy = nextEnergy;
  player.styleRank = nextRank;
  player.styleHoldTimer = STYLE_HOLD_DURATION;

  // Record highest rank reached in this run
  if (styleRankOrder(nextRank) > styleRankOrder(run.maxStyleRank)) {
    run.maxStyleRank = nextRank;
  }

  // Only show floating source tag & badge pop when A or S is lit
  if (nextRank !== 'NONE') {
    if (tag) {
      player.styleTagText = tag;
      player.styleTagTimer = STYLE_TAG_DURATION;
    }
    player.stylePopTimer = Math.max(player.stylePopTimer ?? 0, 0.2);
  }

  // Rank-up celebration & S-Rank Supernova Clear-Bullet Shockwave
  if (prevRank === 'NONE' && nextRank === 'A') {
    player.stylePopTimer = 0.42;
    sfx.styleRankUp('A');
  } else if (prevRank !== 'S' && nextRank === 'S') {
    player.stylePopTimer = 0.52;
    if ((player.styleBurstCooldown ?? 0) <= 0) {
      player.styleBurstCooldown = STYLE_BURST_COOLDOWN;
      player.styleBurstVisualTimer = 0.55;
      player.styleBurstX = player.x;
      player.styleBurstY = player.y;
      sfx.styleRankUp('S');
      spawnBurstVisualParticles(level, player.x, player.y);
      if (burstCombatHandler) {
        burstCombatHandler(level, player, run, STYLE_BURST_RADIUS);
      }
    } else {
      sfx.styleRankUp('A');
    }
  }

  return gain;
}

export function applyStyleHitPenalty(
  player: PlayerState,
  shieldLost: number,
  hpLost: number
): void {
  // Dodged, invulnerable, or blocked down to 0 damage -> NO penalty
  if (shieldLost <= 0 && hpLost <= 0) return;

  const cur = player.styleEnergy ?? 0;
  if (cur <= 0) return;
  const rank = getStyleRank(cur);

  let next = cur;
  if (hpLost > 0) {
    // True HP loss: drop 1.5 tiers (S -> bottom of A, A -> hidden, hidden -> 0)
    if (rank === 'S') {
      next = STYLE_A_THRESHOLD + 2; // 47 (bottom of A)
    } else if (rank === 'A') {
      next = 10; // Hidden
    } else {
      next = 0;
    }
  } else if (shieldLost > 0) {
    // Shield-only loss: drop at most to mid previous tier (S -> mid A, A -> mid hidden)
    if (rank === 'S') {
      next = 64; // Mid A (still A!)
    } else if (rank === 'A') {
      next = 24; // Mid hidden (not cleared to 0)
    } else {
      next = Math.max(0, cur - 14);
    }
  }

  player.styleEnergy = clamp(next, 0, STYLE_MAX);
  player.styleRank = getStyleRank(player.styleEnergy);
  player.styleHoldTimer = Math.min(player.styleHoldTimer ?? 0, 0.45);
}

function isPlayerInCombat(level: LevelState, player: PlayerState): boolean {
  // Active boss fight always counts as combat
  const boss = level.monster;
  if (boss && boss.isBoss && !boss.fed && boss.bossHp > 0) {
    return true;
  }

  const COMBAT_RANGE = 880;
  const rangeSq = COMBAT_RANGE * COMBAT_RANGE;
  for (let i = 0; i < level.enemies.length; i++) {
    const e = level.enemies[i];
    if (e.dead) continue;
    if (player.planetId !== null && e.planetId === player.planetId) {
      return true;
    }
    const dx = e.x - player.x;
    const dy = e.y - player.y;
    if (dx * dx + dy * dy <= rangeSq) {
      return true;
    }
  }
  return false;
}

export function updateStyleRank(
  level: LevelState,
  player: PlayerState,
  run: RunState,
  dt: number
): void {
  if (dt <= 0) return;

  // Tick helper timers & anti-spam internal cooldowns
  player.styleHoldTimer = Math.max(0, (player.styleHoldTimer ?? 0) - dt);
  player.styleTagTimer = Math.max(0, (player.styleTagTimer ?? 0) - dt);
  player.stylePopTimer = Math.max(0, (player.stylePopTimer ?? 0) - dt);
  player.styleBurstCooldown = Math.max(0, (player.styleBurstCooldown ?? 0) - dt);
  player.styleBurstVisualTimer = Math.max(0, (player.styleBurstVisualTimer ?? 0) - dt);
  player.stylePlanetLandTimer = Math.max(0, (player.stylePlanetLandTimer ?? 0) - dt);
  player.styleGrazeCd = Math.max(0, (player.styleGrazeCd ?? 0) - dt);
  player.styleParryCd = Math.max(0, (player.styleParryCd ?? 0) - dt);
  player.styleBlockCd = Math.max(0, (player.styleBlockCd ?? 0) - dt);
  player.styleSkillCd = Math.max(0, (player.styleSkillCd ?? 0) - dt);

  const cur = player.styleEnergy ?? 0;
  const rank = getStyleRank(cur);
  player.styleRank = rank;

  // Track cumulative S-rank duration for end-of-run summary
  if (rank === 'S') {
    run.styleSTimeSec = (run.styleSTimeSec ?? 0) + dt;
  }
  if (styleRankOrder(rank) > styleRankOrder(run.maxStyleRank)) {
    run.maxStyleRank = rank;
  }

  const inCombat = isPlayerInCombat(level, player);
  player.styleInCruise = !inCombat && rank !== 'NONE';

  if (cur <= 0 || (player.styleHoldTimer ?? 0) > 0) {
    return;
  }

  if (inCombat) {
    // Combat state: normal rhythmic decay
    const decayRate = rank === 'S' ? 6.8 : rank === 'A' ? 4.5 : 5.5;
    player.styleEnergy = Math.max(0, cur - decayRate * dt);
  } else {
    // Cruise state (traversing branches / riding return spring / visiting shop):
    // Lock at current rank floor so player never loses A or S while traveling!
    if (rank === 'S') {
      player.styleEnergy = Math.max(STYLE_S_THRESHOLD + 0.5, cur - 1.8 * dt);
    } else if (rank === 'A') {
      player.styleEnergy = Math.max(STYLE_A_THRESHOLD + 0.5, cur - 1.4 * dt);
    } else {
      player.styleEnergy = Math.max(0, cur - 1.5 * dt);
    }
  }

  player.styleRank = getStyleRank(player.styleEnergy);
}
