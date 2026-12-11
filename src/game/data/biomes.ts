import type { BiomeId, BiomePalette, GameDifficulty, MapComplexity } from '../types';

export const DIFFICULTY_LABEL: Record<GameDifficulty, string> = {
  easy: '简单',
  normal: '普通',
  hard: '困难',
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
    enemyHpMult: 0.68,
    enemyFireRateMult: 0.72,
    enemyProjSpeedMult: 0.8,
    lightDmg: 1,
    mediumDmg: 2,
    heavyDmg: 2,
  },
  {
    level: 2,
    label: 'Lv.2 寒境',
    enemyHpMult: 1.25,
    enemyFireRateMult: 0.98,
    enemyProjSpeedMult: 0.98,
    lightDmg: 1,
    mediumDmg: 2,
    heavyDmg: 3,
  },
  {
    level: 3,
    label: 'Lv.3 炼狱',
    enemyHpMult: 1.75,
    enemyFireRateMult: 1.1,
    enemyProjSpeedMult: 1.06,
    lightDmg: 2,
    mediumDmg: 3,
    heavyDmg: 4,
  },
  {
    level: 4,
    label: 'Lv.4 深渊',
    enemyHpMult: 2.35,
    enemyFireRateMult: 1.2,
    enemyProjSpeedMult: 1.14,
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
  bulletDensityScale: number; // 0.55..1.32 multiplier for barrage counts / pattern density
  enemyCountScale: number; // 0.52..1.25 multiplier for enemies spawned per stage
  hazardScale: number; // 0.45..1.20 multiplier for spikes/hazards
  allowElites: boolean; // false on 1-1 and 1-2 so early game stays welcoming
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
  // Sector 1 (1-1 .. 1-5): welcoming intro -> fair Sector 1 Boss
  [
    {
      enemyHpMult: 0.45,
      bossHpMult: 0.72,
      enemyFireRateMult: 0.56,
      enemyProjSpeedMult: 0.68,
      bulletDensityScale: 0.52,
      enemyCountScale: 0.52,
      hazardScale: 0.42,
      allowElites: false,
      lightDmg: 1,
      mediumDmg: 1,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.56,
      bossHpMult: 0.73,
      enemyFireRateMult: 0.64,
      enemyProjSpeedMult: 0.74,
      bulletDensityScale: 0.64,
      enemyCountScale: 0.65,
      hazardScale: 0.55,
      allowElites: false,
      lightDmg: 1,
      mediumDmg: 1,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.68,
      bossHpMult: 0.74,
      enemyFireRateMult: 0.72,
      enemyProjSpeedMult: 0.8,
      bulletDensityScale: 0.76,
      enemyCountScale: 0.78,
      hazardScale: 0.68,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.8,
      bossHpMult: 0.75,
      enemyFireRateMult: 0.8,
      enemyProjSpeedMult: 0.86,
      bulletDensityScale: 0.86,
      enemyCountScale: 0.88,
      hazardScale: 0.8,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 2,
    },
    {
      enemyHpMult: 0.82,
      bossHpMult: 0.75,
      enemyFireRateMult: 0.78,
      enemyProjSpeedMult: 0.84,
      bulletDensityScale: 0.82,
      enemyCountScale: 0.9,
      hazardScale: 0.8,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 2,
    },
  ],
  // Sector 2 (2-1 .. 2-5)
  [
    {
      enemyHpMult: 0.95,
      bossHpMult: 1.05,
      enemyFireRateMult: 0.86,
      enemyProjSpeedMult: 0.89,
      bulletDensityScale: 0.9,
      enemyCountScale: 0.92,
      hazardScale: 0.86,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.08,
      bossHpMult: 1.05,
      enemyFireRateMult: 0.91,
      enemyProjSpeedMult: 0.93,
      bulletDensityScale: 0.95,
      enemyCountScale: 0.98,
      hazardScale: 0.92,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.2,
      bossHpMult: 1.05,
      enemyFireRateMult: 0.96,
      enemyProjSpeedMult: 0.96,
      bulletDensityScale: 1.0,
      enemyCountScale: 1.04,
      hazardScale: 0.98,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.32,
      bossHpMult: 1.05,
      enemyFireRateMult: 1.01,
      enemyProjSpeedMult: 1.0,
      bulletDensityScale: 1.06,
      enemyCountScale: 1.08,
      hazardScale: 1.04,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
    {
      enemyHpMult: 1.35,
      bossHpMult: 1.05,
      enemyFireRateMult: 1.02,
      enemyProjSpeedMult: 1.0,
      bulletDensityScale: 1.05,
      enemyCountScale: 1.05,
      hazardScale: 1.0,
      allowElites: true,
      lightDmg: 1,
      mediumDmg: 2,
      heavyDmg: 3,
    },
  ],
  // Sector 3 (3-1 .. 3-5)
  [
    {
      enemyHpMult: 1.48,
      bossHpMult: 1.48,
      enemyFireRateMult: 1.04,
      enemyProjSpeedMult: 1.02,
      bulletDensityScale: 1.08,
      enemyCountScale: 1.06,
      hazardScale: 1.05,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 1.62,
      bossHpMult: 1.48,
      enemyFireRateMult: 1.08,
      enemyProjSpeedMult: 1.05,
      bulletDensityScale: 1.12,
      enemyCountScale: 1.12,
      hazardScale: 1.1,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 1.76,
      bossHpMult: 1.48,
      enemyFireRateMult: 1.12,
      enemyProjSpeedMult: 1.08,
      bulletDensityScale: 1.16,
      enemyCountScale: 1.16,
      hazardScale: 1.14,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 1.92,
      bossHpMult: 1.48,
      enemyFireRateMult: 1.16,
      enemyProjSpeedMult: 1.11,
      bulletDensityScale: 1.22,
      enemyCountScale: 1.2,
      hazardScale: 1.18,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 1.98,
      bossHpMult: 1.48,
      enemyFireRateMult: 1.18,
      enemyProjSpeedMult: 1.12,
      bulletDensityScale: 1.2,
      enemyCountScale: 1.15,
      hazardScale: 1.15,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
  ],
  // Sector 4 / Void Abyss (4-1 .. 4-5)
  [
    {
      enemyHpMult: 2.12,
      bossHpMult: 2.05,
      enemyFireRateMult: 1.18,
      enemyProjSpeedMult: 1.12,
      bulletDensityScale: 1.22,
      enemyCountScale: 1.15,
      hazardScale: 1.15,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.28,
      bossHpMult: 2.05,
      enemyFireRateMult: 1.22,
      enemyProjSpeedMult: 1.15,
      bulletDensityScale: 1.26,
      enemyCountScale: 1.2,
      hazardScale: 1.2,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.44,
      bossHpMult: 2.05,
      enemyFireRateMult: 1.26,
      enemyProjSpeedMult: 1.17,
      bulletDensityScale: 1.3,
      enemyCountScale: 1.24,
      hazardScale: 1.22,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.6,
      bossHpMult: 2.05,
      enemyFireRateMult: 1.3,
      enemyProjSpeedMult: 1.2,
      bulletDensityScale: 1.34,
      enemyCountScale: 1.28,
      hazardScale: 1.25,
      allowElites: true,
      lightDmg: 2,
      mediumDmg: 3,
      heavyDmg: 4,
    },
    {
      enemyHpMult: 2.72,
      bossHpMult: 2.05,
      enemyFireRateMult: 1.32,
      enemyProjSpeedMult: 1.2,
      bulletDensityScale: 1.35,
      enemyCountScale: 1.22,
      hazardScale: 1.22,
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

  if (difficulty === 'normal') {
    return base;
  }

  if (difficulty === 'easy') {
    return {
      ...base,
      enemyHpMult: Number((base.enemyHpMult * 0.74).toFixed(2)),
      bossHpMult: Number((base.bossHpMult * 0.78).toFixed(2)),
      enemyFireRateMult: Number((base.enemyFireRateMult * 0.84).toFixed(2)),
      enemyProjSpeedMult: Number((base.enemyProjSpeedMult * 0.88).toFixed(2)),
      bulletDensityScale: Number((base.bulletDensityScale * 0.78).toFixed(2)),
      enemyCountScale: Number((base.enemyCountScale * 0.8).toFixed(2)),
      hazardScale: Number((base.hazardScale * 0.74).toFixed(2)),
      allowElites: sIdx === 0 && stIdx < 3 ? false : base.allowElites,
      lightDmg: 1,
      mediumDmg: Math.max(1, base.mediumDmg - (sIdx >= 2 ? 1 : 0)),
      heavyDmg: Math.max(1, base.heavyDmg - 1),
    };
  }

  return {
    ...base,
    enemyHpMult: Number((base.enemyHpMult * 1.32).toFixed(2)),
    bossHpMult: Number((base.bossHpMult * 1.3).toFixed(2)),
    enemyFireRateMult: Number((base.enemyFireRateMult * 1.15).toFixed(2)),
    enemyProjSpeedMult: Number((base.enemyProjSpeedMult * 1.1).toFixed(2)),
    bulletDensityScale: Number((base.bulletDensityScale * 1.22).toFixed(2)),
    enemyCountScale: Number((base.enemyCountScale * 1.18).toFixed(2)),
    hazardScale: Number((base.hazardScale * 1.18).toFixed(2)),
    allowElites: sIdx > 0 || stIdx >= 1,
    lightDmg: base.lightDmg,
    mediumDmg: base.mediumDmg + (sIdx >= 1 ? 1 : 0),
    heavyDmg: base.heavyDmg + 1,
  };
}

