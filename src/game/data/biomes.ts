import type { BiomeId, BiomePalette, GameDifficulty, MapComplexity } from '../types';

export const DIFFICULTY_LABEL: Record<GameDifficulty, string> = {
  easy: '简单',
  normal: '普通',
  hard: '困难',
  hell: '地狱',
};

export const MAP_COMPLEXITY_LABEL: Record<MapComplexity, string> = {
  simple: '简单',
  normal: '普通',
  huge: '超大',
};

export const BIOME_PALETTES: BiomePalette[] = [
  {
    // Sector 1: 糖果星云 (明黄 / 珊瑚橘 / 深紫)
    id: 'candy_nebula',
    name: '糖果星云',
    subtitle: '星域 I · 甜味初遇',
    skyTop: '#ff9f43',
    skyBottom: '#feca57',
    bgShape: 'rgba(255, 255, 255, 0.16)',
    planetFill: '#24143a',
    planetRim: '#ff8566',
    crumbleFill: '#3b2442',
    crumbleRim: '#ffbe76',
    bounceRim: '#38ef7d',
    iceFill: '#1e354d',
    iceRim: '#74f2ff',
    moltenFill: '#4a1b24',
    moltenRim: '#ff6348',
    phaseFill: '#2a1844',
    phaseRim: '#e056fd',
    singularityFill: '#160b29',
    singularityRim: '#ff6b81',
    spikeFill: '#fff5e6',
    monsterBody: '#2b193d',
    monsterBelly: '#ff4d6d',
    diamondColor: '#5cf2ff',
    mpOrbColor: '#54a0ff',
    accent: '#fff9e6',
  },
  {
    // Sector 2: 极寒晶核 (冰蓝 / 宝蓝 / 靛蓝)
    id: 'cryo_core',
    name: '极寒晶核',
    subtitle: '星域 II · 冰霜轨道',
    skyTop: '#1b4f8c',
    skyBottom: '#74d7ff',
    bgShape: 'rgba(255, 255, 255, 0.16)',
    planetFill: '#111d38',
    planetRim: '#64b5f6',
    crumbleFill: '#1f3454',
    crumbleRim: '#c8f6ff',
    bounceRim: '#38ef7d',
    iceFill: '#163f63',
    iceRim: '#e8fcff',
    moltenFill: '#471e2d',
    moltenRim: '#ff7675',
    phaseFill: '#1d2454',
    phaseRim: '#a29bfe',
    singularityFill: '#0c132b',
    singularityRim: '#74b9ff',
    spikeFill: '#f2fbff',
    monsterBody: '#13274f',
    monsterBelly: '#ff6b81',
    diamondColor: '#ffeaa7',
    mpOrbColor: '#48dbfb',
    accent: '#f0fbff',
  },
  {
    // Sector 3: 熔核工坊 (烈橙 / 暗铁 / 熔金) — 主线通关星域
    id: 'molten_forge',
    name: '熔核工坊',
    subtitle: '星域 III · 齿轮炼狱',
    skyTop: '#9c2618',
    skyBottom: '#f79f1f',
    bgShape: 'rgba(255, 232, 180, 0.14)',
    planetFill: '#1f1a24',
    planetRim: '#ffd166',
    crumbleFill: '#3b2520',
    crumbleRim: '#ff9f43',
    bounceRim: '#38ef7d',
    iceFill: '#213448',
    iceRim: '#81ecec',
    moltenFill: '#3d1514',
    moltenRim: '#ff5252',
    phaseFill: '#2f1c36',
    phaseRim: '#ff9ff3',
    singularityFill: '#1a0c18',
    singularityRim: '#ffa502',
    spikeFill: '#fff2dc',
    monsterBody: '#281722',
    monsterBelly: '#ff4757',
    diamondColor: '#5cf2ff',
    mpOrbColor: '#70a1ff',
    accent: '#fff3d6',
  },
  {
    // Sector 4 (Bonus): 虚空深渊 (深黑 / 洋红 / 霓虹白) — 真结局挑战
    id: 'void_abyss',
    name: '虚空深渊',
    subtitle: '额外星域 IV · 真结局挑战',
    skyTop: '#0d0618',
    skyBottom: '#5c1456',
    bgShape: 'rgba(255, 110, 220, 0.13)',
    planetFill: '#0b0612',
    planetRim: '#ff3ea5',
    crumbleFill: '#241030',
    crumbleRim: '#ff9ff3',
    bounceRim: '#38ef7d',
    iceFill: '#142142',
    iceRim: '#74f2ff',
    moltenFill: '#360d24',
    moltenRim: '#ff4757',
    phaseFill: '#1b0c30',
    phaseRim: '#ffffff',
    singularityFill: '#06020d',
    singularityRim: '#c77dff',
    spikeFill: '#ffffff',
    monsterBody: '#140821',
    monsterBelly: '#ff2e93',
    diamondColor: '#00f5d4',
    mpOrbColor: '#a29bfe',
    accent: '#ffffff',
  },
];

export function getBiomePalette(sectorIndex: number): BiomePalette {
  return BIOME_PALETTES[Math.max(0, Math.min(BIOME_PALETTES.length - 1, sectorIndex))];
}

export function getBiomeId(sectorIndex: number): BiomeId {
  return getBiomePalette(sectorIndex).id;
}

export interface SectorDifficulty {
  level: number; // 1..4
  label: string;
  enemyHpMult: number;
  enemyFireRateMult: number;
  enemyProjSpeedMult: number;
  lightDmg: number; // spread_orb, frost_shard, crawler, spikes
  mediumDmg: number; // sniper_shot, missile, mortar, laser_tower, spark_bug, molten
  heavyDmg: number; // elite attacks, boss orbs/beams/waves/blackhole
}

export const SECTOR_DIFFICULTY: SectorDifficulty[] = [
  {
    level: 1,
    label: 'Lv.1 初探',
    enemyHpMult: 0.78,
    enemyFireRateMult: 0.78,
    enemyProjSpeedMult: 0.84,
    lightDmg: 1,
    mediumDmg: 2,
    heavyDmg: 2,
  },
  {
    level: 2,
    label: 'Lv.2 寒境',
    enemyHpMult: 1.42,
    enemyFireRateMult: 1.06,
    enemyProjSpeedMult: 1.02,
    lightDmg: 1,
    mediumDmg: 2,
    heavyDmg: 3,
  },
  {
    level: 3,
    label: 'Lv.3 炼狱',
    enemyHpMult: 2.0,
    enemyFireRateMult: 1.2,
    enemyProjSpeedMult: 1.12,
    lightDmg: 2,
    mediumDmg: 3,
    heavyDmg: 4,
  },
  {
    level: 4,
    label: 'Lv.4 深渊',
    enemyHpMult: 2.7,
    enemyFireRateMult: 1.34,
    enemyProjSpeedMult: 1.2,
    lightDmg: 2,
    mediumDmg: 3,
    heavyDmg: 4,
  },
];

export function getSectorDifficulty(sectorIndex: number): SectorDifficulty {
  return SECTOR_DIFFICULTY[Math.max(0, Math.min(SECTOR_DIFFICULTY.length - 1, sectorIndex))];
}

export interface StageDifficulty {
  sectorIndex: number;
  stageIndex: number; // 0..4
  progress: number; // 0..1 overall run progression
  level: number; // 1..4
  label: string;
  enemyHpMult: number;
  bossHpMult: number;
  enemyFireRateMult: number;
  enemyProjSpeedMult: number;
  bulletDensityScale: number; // 0.60..1.47 multiplier for barrage counts / pattern density
  enemyCountScale: number; // 0.60..1.43 multiplier for enemies spawned per stage
  hazardScale: number; // 0.48..1.34 multiplier for spikes/hazards
  allowElites: boolean; // false only on 1-1 in Normal (1-1 & 1-2 in Easy; always true in Hard)
  lightDmg: number;
  mediumDmg: number;
  heavyDmg: number;
}

interface StageDifficultyRow {
  enemyHpMult: number;
  bossHpMult: number;
  enemyFireRateMult: number;
  enemyProjSpeedMult: number;
  bulletDensityScale: number;
  enemyCountScale: number;
  hazardScale: number;
  allowElites: boolean;
  lightDmg: number;
  mediumDmg: number;
  heavyDmg: number;
}

const STAGE_DIFFICULTY_TABLE: StageDifficultyRow[][] = [
  // Sector 1 (1-1 .. 1-5): brisk opening -> elites from 1-2 -> substantial Sector 1 Boss
  [
    {
      enemyHpMult: 0.52,
      bossHpMult: 1.0,
      enemyFireRateMult: 0.62,
      enemyProjSpeedMult: 0.72,
      bulletDensityScale: 0.6,
      enemyCountScale: 0.6,
      hazardScale: 0.48,
      allowElites: false,
      lightDmg: 1,
      mediumDmg: 1,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.65,
      bossHpMult: 1.02,
      enemyFireRateMult: 0.7,
      enemyProjSpeedMult: 0.78,
      bulletDensityScale: 0.72,
      enemyCountScale: 0.74,
      hazardScale: 0.62,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.78,
      bossHpMult: 1.03,
      enemyFireRateMult: 0.78,
      enemyProjSpeedMult: 0.84,
      bulletDensityScale: 0.84,
      enemyCountScale: 0.86,
      hazardScale: 0.74,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.92,
      bossHpMult: 1.04,
      enemyFireRateMult: 0.86,
      enemyProjSpeedMult: 0.9,
      bulletDensityScale: 0.92,
      enemyCountScale: 0.96,
      hazardScale: 0.86,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.94,
      bossHpMult: 1.05,
      enemyFireRateMult: 0.86,
      enemyProjSpeedMult: 0.88,
      bulletDensityScale: 0.9,
      enemyCountScale: 0.98,
      hazardScale: 0.86,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 2,
    },
  ],
  // Sector 2 (2-1 .. 2-5): readable cryo patterns with moderated bullet density
  [
    {
      enemyHpMult: 1.08,
      bossHpMult: 1.52,
      enemyFireRateMult: 0.88,
      enemyProjSpeedMult: 0.93,
      bulletDensityScale: 0.8,
      enemyCountScale: 1.03,
      hazardScale: 0.92,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.22,
      bossHpMult: 1.52,
      enemyFireRateMult: 0.93,
      enemyProjSpeedMult: 0.96,
      bulletDensityScale: 0.86,
      enemyCountScale: 1.1,
      hazardScale: 0.98,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.36,
      bossHpMult: 1.52,
      enemyFireRateMult: 0.98,
      enemyProjSpeedMult: 0.99,
      bulletDensityScale: 0.91,
      enemyCountScale: 1.16,
      hazardScale: 1.05,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.5,
      bossHpMult: 1.52,
      enemyFireRateMult: 1.02,
      enemyProjSpeedMult: 1.02,
      bulletDensityScale: 0.96,
      enemyCountScale: 1.21,
      hazardScale: 1.11,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.52,
      bossHpMult: 1.52,
      enemyFireRateMult: 1.03,
      enemyProjSpeedMult: 1.02,
      bulletDensityScale: 0.95,
      enemyCountScale: 1.18,
      hazardScale: 1.08,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
  ],
  // Sector 3 (3-1 .. 3-5): brisk forge challenge without excessive bullet walls
  [
    {
      enemyHpMult: 1.68,
      bossHpMult: 2.18,
      enemyFireRateMult: 1.05,
      enemyProjSpeedMult: 1.04,
      bulletDensityScale: 0.96,
      enemyCountScale: 1.19,
      hazardScale: 1.12,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 1.84,
      bossHpMult: 2.18,
      enemyFireRateMult: 1.09,
      enemyProjSpeedMult: 1.07,
      bulletDensityScale: 1.01,
      enemyCountScale: 1.25,
      hazardScale: 1.18,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.0,
      bossHpMult: 2.18,
      enemyFireRateMult: 1.13,
      enemyProjSpeedMult: 1.1,
      bulletDensityScale: 1.06,
      enemyCountScale: 1.3,
      hazardScale: 1.22,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.18,
      bossHpMult: 2.18,
      enemyFireRateMult: 1.17,
      enemyProjSpeedMult: 1.13,
      bulletDensityScale: 1.11,
      enemyCountScale: 1.34,
      hazardScale: 1.26,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.24,
      bossHpMult: 2.18,
      enemyFireRateMult: 1.18,
      enemyProjSpeedMult: 1.14,
      bulletDensityScale: 1.09,
      enemyCountScale: 1.29,
      hazardScale: 1.24,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
  ],
  // Sector 4 / Void Abyss (4-1 .. 4-5)
  [
    {
      enemyHpMult: 2.4,
      bossHpMult: 2.95,
      enemyFireRateMult: 1.24,
      enemyProjSpeedMult: 1.16,
      bulletDensityScale: 1.16,
      enemyCountScale: 1.29,
      hazardScale: 1.24,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.58,
      bossHpMult: 2.95,
      enemyFireRateMult: 1.28,
      enemyProjSpeedMult: 1.19,
      bulletDensityScale: 1.21,
      enemyCountScale: 1.34,
      hazardScale: 1.28,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.76,
      bossHpMult: 2.95,
      enemyFireRateMult: 1.32,
      enemyProjSpeedMult: 1.21,
      bulletDensityScale: 1.26,
      enemyCountScale: 1.39,
      hazardScale: 1.31,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.95,
      bossHpMult: 2.95,
      enemyFireRateMult: 1.36,
      enemyProjSpeedMult: 1.24,
      bulletDensityScale: 1.31,
      enemyCountScale: 1.43,
      hazardScale: 1.34,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 3.1,
      bossHpMult: 2.95,
      enemyFireRateMult: 1.38,
      enemyProjSpeedMult: 1.24,
      bulletDensityScale: 1.32,
      enemyCountScale: 1.37,
      hazardScale: 1.31,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
  ],
];

export function getStageDifficulty(
  sectorIndex: number,
  stageIndex: number,
  difficulty: GameDifficulty = 'normal'
): StageDifficulty {
  const sIdx = Math.max(0, Math.min(STAGE_DIFFICULTY_TABLE.length - 1, Math.floor(sectorIndex)));
  const sectorRows = STAGE_DIFFICULTY_TABLE[sIdx];
  const stIdx = Math.max(0, Math.min(sectorRows.length - 1, Math.floor(stageIndex)));
  const row = sectorRows[stIdx];
  const sectorInfo = SECTOR_DIFFICULTY[sIdx];
  const totalStages = STAGE_DIFFICULTY_TABLE.length * sectorRows.length;
  const progress = totalStages > 1 ? (sIdx * sectorRows.length + stIdx) / (totalStages - 1) : 0;

  const base: StageDifficulty = {
    sectorIndex: sIdx,
    stageIndex: stIdx,
    progress,
    level: sectorInfo.level,
    label: `${sectorInfo.label} · ${sIdx + 1}-${stIdx + 1}`,
    ...row,
  };

  // Hard mode = former Normal baseline (STAGE_DIFFICULTY_TABLE)
  if (difficulty === 'hard') {
    return base;
  }

  // Easy mode = new extra-forgiving mode (gentler than former Easy)
  if (difficulty === 'easy') {
    const easyHeavy = Math.max(1, base.heavyDmg - 2);
    return {
      ...base,
      enemyHpMult: Number((base.enemyHpMult * 0.5).toFixed(2)),
      bossHpMult: Number((base.bossHpMult * 0.52).toFixed(2)),
      enemyFireRateMult: Number((base.enemyFireRateMult * 0.65).toFixed(2)),
      enemyProjSpeedMult: Number((base.enemyProjSpeedMult * 0.72).toFixed(2)),
      bulletDensityScale: Number((base.bulletDensityScale * 0.56).toFixed(2)),
      enemyCountScale: Number((base.enemyCountScale * 0.6).toFixed(2)),
      hazardScale: Number((base.hazardScale * 0.52).toFixed(2)),
      allowElites: sIdx === 0 || (sIdx === 1 && stIdx < 2) ? false : base.allowElites,
      lightDmg: 1,
      mediumDmg: 1,
      heavyDmg: easyHeavy,
    };
  }

  // Normal mode = former Easy tuning
  if (difficulty === 'normal') {
    const normalHeavy = Math.max(1, base.heavyDmg - 1);
    return {
      ...base,
      enemyHpMult: Number((base.enemyHpMult * 0.7).toFixed(2)),
      bossHpMult: Number((base.bossHpMult * 0.72).toFixed(2)),
      enemyFireRateMult: Number((base.enemyFireRateMult * 0.8).toFixed(2)),
      enemyProjSpeedMult: Number((base.enemyProjSpeedMult * 0.85).toFixed(2)),
      bulletDensityScale: Number((base.bulletDensityScale * 0.74).toFixed(2)),
      enemyCountScale: Number((base.enemyCountScale * 0.76).toFixed(2)),
      hazardScale: Number((base.hazardScale * 0.7).toFixed(2)),
      allowElites: sIdx === 0 && stIdx < 2 ? false : base.allowElites,
      lightDmg: 1,
      mediumDmg: Math.max(1, Math.min(normalHeavy, base.mediumDmg - (sIdx >= 2 ? 1 : 0))),
      heavyDmg: normalHeavy,
    };
  }

  // Hell mode = former Hard tuning (plus player stat reductions applied at run start)
  return {
    ...base,
    enemyHpMult: Number((base.enemyHpMult * 1.56).toFixed(2)),
    bossHpMult: Number((base.bossHpMult * 1.52).toFixed(2)),
    enemyFireRateMult: Number((base.enemyFireRateMult * 1.28).toFixed(2)),
    enemyProjSpeedMult: Number((base.enemyProjSpeedMult * 1.18).toFixed(2)),
    bulletDensityScale: Number((base.bulletDensityScale * 1.42).toFixed(2)),
    enemyCountScale: Number((base.enemyCountScale * 1.32).toFixed(2)),
    hazardScale: Number((base.hazardScale * 1.28).toFixed(2)),
    allowElites: true,
    lightDmg: Math.min(5, sIdx >= 2 ? 2 : base.lightDmg),
    mediumDmg: Math.min(5, base.mediumDmg + 1),
    heavyDmg: Math.min(5, base.heavyDmg + 1),
  };
}

