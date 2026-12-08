import type {
  BiomeId,
  BiomePalette,
  RecipeTriggerResult,
  SeasoningDef,
  SeasoningKind,
} from '../types';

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
    enemyHpMult: 1.0,
    enemyFireRateMult: 1.0,
    enemyProjSpeedMult: 1.0,
    lightDmg: 2,
    mediumDmg: 3,
    heavyDmg: 3,
  },
  {
    level: 2,
    label: 'Lv.2 寒境',
    enemyHpMult: 1.55,
    enemyFireRateMult: 1.15,
    enemyProjSpeedMult: 1.1,
    lightDmg: 2,
    mediumDmg: 3,
    heavyDmg: 4,
  },
  {
    level: 3,
    label: 'Lv.3 炼狱',
    enemyHpMult: 2.25,
    enemyFireRateMult: 1.3,
    enemyProjSpeedMult: 1.2,
    lightDmg: 3,
    mediumDmg: 4,
    heavyDmg: 5,
  },
  {
    level: 4,
    label: 'Lv.4 深渊',
    enemyHpMult: 3.1,
    enemyFireRateMult: 1.45,
    enemyProjSpeedMult: 1.3,
    lightDmg: 3,
    mediumDmg: 5,
    heavyDmg: 6,
  },
];

export function getSectorDifficulty(sectorIndex: number): SectorDifficulty {
  return SECTOR_DIFFICULTY[Math.max(0, Math.min(SECTOR_DIFFICULTY.length - 1, sectorIndex))];
}

export const SEASONINGS: Record<SeasoningKind, SeasoningDef> = {
  spicy: {
    id: 'spicy',
    name: '炽辣粉',
    icon: '🔥',
    color: '#ff6348',
    buffDesc: '本关攻击附带灼烧持续伤害',
    price: 12,
  },
  volt_pop: {
    id: 'volt_pop',
    name: '跳跳电糖',
    icon: '⚡',
    color: '#ffd166',
    buffDesc: '本关跳跃高度 +12%、移速 +10%',
    price: 12,
  },
  frost_mint: {
    id: 'frost_mint',
    name: '极寒薄荷',
    icon: '❄️',
    color: '#74f2ff',
    buffDesc: '本关护盾回充等待缩短 35%',
    price: 12,
  },
  star_gold: {
    id: 'star_gold',
    name: '星尘金粉',
    icon: '✨',
    color: '#ffeaa7',
    buffDesc: '本关击杀金币与回蓝球掉落增加',
    price: 14,
  },
};

export const SEASONING_LIST: SeasoningKind[] = ['spicy', 'volt_pop', 'frost_mint', 'star_gold'];

export interface FeedingAlchemyOutcome {
  grade: 'C' | 'B' | 'A' | 'S';
  bonusDiamonds: number;
  rarityBoost: number;
  recipes: RecipeTriggerResult[];
  reaction: 'none' | 'flame' | 'burp' | 'sparkle';
  grantNextStageHpCut: boolean;
  grantMaxShieldBonus: number;
  grantBonusMod: boolean;
  grantBonusMp: number;
  grantCooldownMult: number; // e.g. 0.92 for -8% CD
  grantHealHp: number;
}

/**
 * Evaluates carried seasonings on feeding the Monster:
 * Supports simultaneous multi-recipe triggers for maximum build excitement!
 */
export function evaluateFeedingAlchemy(
  seasonings: SeasoningKind[],
  flavorBonusMult = 1
): FeedingAlchemyOutcome {
  const counts: Record<SeasoningKind, number> = {
    spicy: 0,
    volt_pop: 0,
    frost_mint: 0,
    star_gold: 0,
  };
  for (const s of seasonings) counts[s] += 1;

  const total = seasonings.length;
  const grade: 'C' | 'B' | 'A' | 'S' = total >= 4 ? 'S' : total >= 2 ? 'A' : total >= 1 ? 'B' : 'C';
  let bonusDiamonds = Math.round(total * 3 * flavorBonusMult);
  let rarityBoost = total * 0.14;
  const recipes: RecipeTriggerResult[] = [];
  let reaction: 'none' | 'flame' | 'burp' | 'sparkle' = total > 0 ? 'sparkle' : 'none';
  let grantNextStageHpCut = false;
  let grantMaxShieldBonus = 0;
  let grantBonusMod = false;
  let grantBonusMp = 0;
  let grantCooldownMult = 1;
  let grantHealHp = 0;

  // 🔥 + 🔥 双倍炽辣
  if (counts.spicy >= 2) {
    recipes.push({
      id: 'double_spicy',
      name: '双倍炽辣喷火餐',
      icon: '🔥🔥',
      color: '#ff6348',
      desc: '巨兽辣得狂喷火焰！',
      effectText: '下关敌怪开局 -25% 血量 & +8 金币',
    });
    bonusDiamonds += 8;
    rarityBoost += 0.22;
    grantNextStageHpCut = true;
    reaction = 'flame';
  }

  // ❄️ + ✨ 薄荷星霜
  if (counts.frost_mint >= 1 && counts.star_gold >= 1) {
    recipes.push({
      id: 'mint_frost_gold',
      name: '薄荷星霜甜点',
      icon: '❄️✨',
      color: '#74f2ff',
      desc: '巨兽满足地打了个星尘嗝！',
      effectText: '护盾上限 +1 & 武器获赠随机星核芯片',
    });
    grantMaxShieldBonus += 1;
    grantBonusMod = true;
    if (reaction !== 'flame') reaction = 'burp';
  }

  // ⚡ + 🔥 雷火跳跳糖
  if (counts.volt_pop >= 1 && counts.spicy >= 1) {
    recipes.push({
      id: 'volt_fire_pop',
      name: '雷火跳跳糖',
      icon: '⚡🔥',
      color: '#ffd166',
      desc: '巨兽嘴里噼啪爆出星辉能量！',
      effectText: '最大蓝量 +20 & 三选一稀有概率大增',
    });
    grantBonusMp += 20;
    rarityBoost += 0.35;
    bonusDiamonds += 5;
    if (reaction === 'none') reaction = 'sparkle';
  }

  // ⚡ + ❄️ 冰电汽水 (NEW!)
  if (counts.volt_pop >= 1 && counts.frost_mint >= 1) {
    recipes.push({
      id: 'cryo_volt_soda',
      name: '冰电汽水',
      icon: '⚡❄️',
      color: '#00f5d4',
      desc: '巨兽透心凉打了个电火花嗝！',
      effectText: '主动技能冷却永久 -8% & 回满护盾蓝量',
    });
    grantCooldownMult *= 0.92;
    if (reaction === 'none') reaction = 'burp';
  }

  // ✨ + ✨ 纯金松露大餐 (NEW!)
  if (counts.star_gold >= 2) {
    recipes.push({
      id: 'golden_truffle',
      name: '纯金松露大餐',
      icon: '✨✨',
      color: '#ffeaa7',
      desc: '巨兽开心吐出一捧星辰金币！',
      effectText: '+14 稀有金币 & 立即回复 2 点生命',
    });
    bonusDiamonds += 14;
    grantHealHp += 2;
    if (reaction === 'none') reaction = 'sparkle';
  }

  // 满汉全席 (4种全齐!)
  if (counts.spicy >= 1 && counts.volt_pop >= 1 && counts.frost_mint >= 1 && counts.star_gold >= 1) {
    recipes.push({
      id: 'cosmic_feast',
      name: '星系满汉全席',
      icon: '👑',
      color: '#ff9ff3',
      desc: '宇宙米其林三星神级调味！',
      effectText: '额外 +16 金币 & 史诗概率拉满',
    });
    bonusDiamonds += 16;
    rarityBoost += 0.45;
  }

  return {
    grade,
    bonusDiamonds,
    rarityBoost,
    recipes,
    reaction,
    grantNextStageHpCut,
    grantMaxShieldBonus,
    grantBonusMod,
    grantBonusMp,
    grantCooldownMult,
    grantHealHp,
  };
}

/**
 * Returns a concise player-facing hint explaining either active recipes ready to feed,
 * or what next seasoning completes a recipe!
 */
export function getSeasoningRecipeHint(seasonings: SeasoningKind[]): string {
  if (seasonings.length === 0) {
    return '收集调味料给巨兽加餐 → 凑配方得永久成长';
  }
  const outcome = evaluateFeedingAlchemy(seasonings, 1);
  if (outcome.recipes.length > 0) {
    return `已凑齐：${outcome.recipes.map((r) => `${r.icon}${r.name}`).join(' + ')}（喂巨兽生效！）`;
  }
  const has = (k: SeasoningKind) => seasonings.includes(k);
  if (has('spicy')) return '已有 🔥：再捡 🔥 减下关敌血 ｜ 捡 ⚡ 涨20蓝上限';
  if (has('frost_mint')) return '已有 ❄️：再捡 ✨ 加护盾上限+芯片 ｜ 捡 ⚡ 永久减CD';
  if (has('volt_pop')) return '已有 ⚡：再捡 🔥 涨20蓝上限 ｜ 捡 ❄️ 永久减技能CD';
  if (has('star_gold')) return '已有 ✨：再捡 ❄️ 加护盾上限+芯片 ｜ 再捡 ✨ 爆14金币+回血';
  return '凑齐 2 种搭配喂给巨兽触发隐藏食谱';
}

export function getShopSeasoningSynergyHint(
  carried: SeasoningKind[],
  candidate: SeasoningKind
): string {
  const before = evaluateFeedingAlchemy(carried, 1).recipes.map((r) => r.id);
  const after = evaluateFeedingAlchemy([...carried, candidate], 1).recipes;
  const newlyUnlocked = after.filter((r) => !before.includes(r.id));
  if (newlyUnlocked.length > 0) {
    return `购入即凑齐「${newlyUnlocked[0].icon}${newlyUnlocked[0].name}」！`;
  }
  if (candidate === 'spicy') return '配 🔥=双辣减敌血 ｜ 配 ⚡=雷火+20蓝';
  if (candidate === 'frost_mint') return '配 ✨=盾上限+芯片 ｜ 配 ⚡=永久-8%CD';
  if (candidate === 'volt_pop') return '配 🔥=雷火+20蓝 ｜ 配 ❄️=永久-8%CD';
  return '配 ❄️=盾上限+芯片 ｜ 配 ✨=+14金币回2血';
}
