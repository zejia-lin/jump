import type { PlayerModifiers, RelicDef, RelicRarity, RunState } from '../types';

export function createDefaultModifiers(): PlayerModifiers {
  return {
    damageMult: 1,
    fireRateMult: 1,
    cooldownMult: 1,
    moveSpeedMult: 1,
    jumpMult: 1,
    extraJumps: 0,
    extraProjectiles: 0,
    pierceBonus: 0,
    homingBonus: 0,
    magnetRadius: 110,
    critChance: 0.08,
    killCdRefund: 0,
    crumbleDelayBonus: 0,
    blueShield: false,
    vampireKills: 0,
    flavorBonusMult: 1,
    lockRangeBonus: 0,
    mpRegenBonus: 0,
    shieldRegenSpeedMult: 1,
  };
}

export const RELICS: RelicDef[] = [
  {
    id: 'blue_shield',
    name: '星盾缓冲（蓝盾）',
    rarity: 'epic',
    tag: '生存',
    desc: '破盾那一击的溢出伤害不会扣减血量，并立即 +1 护盾上限。',
    icon: '🛡️',
    color: '#48dbfb',
    maxStacks: 1,
    apply: (run) => {
      run.mods.blueShield = true;
      run.maxShield += 1;
      run.shield = run.maxShield;
    },
  },
  {
    id: 'double_jump',
    name: '羽翼星靴',
    rarity: 'rare',
    tag: '机动',
    desc: '获得额外 1 次空中跳跃，跨星游击与躲激光容错大增。',
    icon: '🪽',
    color: '#5cf2ff',
    maxStacks: 2,
    apply: (run) => {
      run.mods.extraJumps += 1;
    },
  },
  {
    id: 'split_chamber',
    name: '分裂弹匣',
    rarity: 'epic',
    tag: '武器',
    desc: '投射物武器每次额外 +1 发弹体（电弧 +1 连锁，近战 +15% 伤害）。',
    icon: '✦',
    color: '#ff9f43',
    maxStacks: 2,
    apply: (run) => {
      run.mods.extraProjectiles += 1;
    },
  },
  {
    id: 'gravity_homing',
    name: '引力追踪核',
    rarity: 'rare',
    tag: '武器',
    desc: '大幅增强子弹曲线追踪能力，全武器伤害 +15%。',
    icon: '◎',
    color: '#48dbfb',
    maxStacks: 2,
    apply: (run) => {
      run.mods.homingBonus += 1.0;
      run.mods.damageMult += 0.15;
    },
  },
  {
    id: 'pierce_rounds',
    name: '穿星弹头',
    rarity: 'rare',
    tag: '武器',
    desc: '所有弹体穿透 +1 个目标。',
    icon: '➤',
    color: '#ff6b81',
    maxStacks: 2,
    apply: (run) => {
      run.mods.pierceBonus += 1;
    },
  },
  {
    id: 'overclock_trigger',
    name: '超频扳机',
    rarity: 'common',
    tag: '武器',
    desc: '主副武器攻速与挥速 +22%。',
    icon: '⚡',
    color: '#ffeaa7',
    maxStacks: 4,
    apply: (run) => {
      run.mods.fireRateMult += 0.22;
    },
  },
  {
    id: 'heavy_caliber',
    name: '高能压缩核',
    rarity: 'common',
    tag: '武器',
    desc: '所有武器与技能伤害 +25%。',
    icon: '◆',
    color: '#ff7675',
    maxStacks: 4,
    apply: (run) => {
      run.mods.damageMult += 0.25;
    },
  },
  {
    id: 'cd_capacitor',
    name: '冷却电容',
    rarity: 'rare',
    tag: '技能',
    desc: '角色主动技能冷却时间缩短 20%。',
    icon: '⏱',
    color: '#a29bfe',
    maxStacks: 3,
    apply: (run) => {
      run.mods.cooldownMult *= 0.8;
    },
  },
  {
    id: 'kill_cycle',
    name: '收割循环',
    rarity: 'rare',
    tag: '技能',
    desc: '每击杀 1 名敌人，返还 0.9 秒主动技能冷却并回复 5 蓝量。',
    icon: '↻',
    color: '#55efc4',
    maxStacks: 2,
    apply: (run) => {
      run.mods.killCdRefund += 0.9;
    },
  },
  {
    id: 'mana_well',
    name: '星辉涌泉',
    rarity: 'rare',
    tag: '蓝量',
    desc: '最大蓝量 +40，且每秒自动缓回 +3.5 蓝量。',
    icon: '💧',
    color: '#54a0ff',
    maxStacks: 3,
    apply: (run) => {
      run.maxMp += 40;
      run.mp = Math.min(run.maxMp, run.mp + 40);
      run.mods.mpRegenBonus += 3.5;
    },
  },
  {
    id: 'shield_turbine',
    name: '星壳电容',
    rarity: 'common',
    tag: '生存',
    desc: '护盾上限 +1，护盾脱战回充速度 +35%。',
    icon: '⬡',
    color: '#74f2ff',
    maxStacks: 3,
    apply: (run) => {
      run.maxShield += 1;
      run.shield = run.maxShield;
      run.mods.shieldRegenSpeedMult += 0.35;
    },
  },
  {
    id: 'crit_prism',
    name: '暴击棱镜',
    rarity: 'common',
    tag: '武器',
    desc: '暴击率 +20%（暴击造成 1.75 倍伤害）。',
    icon: '◈',
    color: '#fdcb6e',
    maxStacks: 3,
    apply: (run) => {
      run.mods.critChance = Math.min(0.85, run.mods.critChance + 0.2);
    },
  },
  {
    id: 'vital_core',
    name: '丰沛果肉',
    rarity: 'common',
    tag: '生存',
    desc: '最大生命 +1，并立即回复 1 点生命。',
    icon: '♥',
    color: '#ff4d6d',
    maxStacks: 4,
    apply: (run) => {
      run.maxHp += 1;
      run.hp = Math.min(run.maxHp, run.hp + 1);
    },
  },
  {
    id: 'vampire_spice',
    name: '嗜血味蕾',
    rarity: 'epic',
    tag: '生存',
    desc: '每累计击杀 6 名敌人自动回复 1 点生命。',
    icon: '🩸',
    color: '#e84393',
    maxStacks: 1,
    apply: (run) => {
      run.mods.vampireKills = 6;
    },
  },
  {
    id: 'crumble_stabilizer',
    name: '碎星稳固器',
    rarity: 'common',
    tag: '探索',
    desc: '碎裂星崩塌延迟 +0.9 秒，且移速 +10%。',
    icon: '⛨',
    color: '#ffbe76',
    maxStacks: 2,
    apply: (run) => {
      run.mods.crumbleDelayBonus += 0.9;
      run.mods.moveSpeedMult += 0.1;
    },
  },
  {
    id: 'diamond_magnet',
    name: '贪婪引力场',
    rarity: 'common',
    tag: '收益',
    desc: '扩大金币/蓝球/调味吸附范围，喂食食谱奖励 +35%。',
    icon: '🧲',
    color: '#00d2d3',
    maxStacks: 2,
    apply: (run) => {
      run.mods.magnetRadius += 110;
      run.mods.flavorBonusMult += 0.35;
    },
  },
  {
    id: 'spring_tendons',
    name: '弹跳肌腱',
    rarity: 'common',
    tag: '机动',
    desc: '跳跃高度 +14%，移动速度 +12%。',
    icon: '▲',
    color: '#38ef7d',
    maxStacks: 2,
    apply: (run) => {
      run.mods.jumpMult += 0.14;
      run.mods.moveSpeedMult += 0.12;
    },
  },
  {
    id: 'deep_radar',
    name: '深空雷达',
    rarity: 'common',
    tag: '武器',
    desc: '自动锁敌范围 +120，暴击率 +10%。',
    icon: '⌖',
    color: '#81ecec',
    maxStacks: 2,
    apply: (run) => {
      run.mods.lockRangeBonus += 120;
      run.mods.critChance = Math.min(0.85, run.mods.critChance + 0.1);
    },
  },
];

export function getRelicById(id: string): RelicDef | undefined {
  return RELICS.find((r) => r.id === id);
}

export function rollRelicChoices(
  run: RunState,
  count: number,
  bonusRarityBoost = 0
): RelicDef[] {
  const eligible = RELICS.filter((r) => {
    const owned = run.relicCounts[r.id] ?? 0;
    return !r.maxStacks || owned < r.maxStacks;
  });

  const pool = [...eligible];
  const picks: RelicDef[] = [];

  const sector = Math.max(0, Math.min(3, run.sectorIndex));
  const rarityWeight = (rarity: RelicRarity): number => {
    // Depth-gated relic rarity progression across Sectors 0 -> 3!
    const depthTable: Record<RelicRarity, number>[] = [
      { common: 0.72, rare: 0.25, epic: 0.03 },
      { common: 0.48, rare: 0.4, epic: 0.12 },
      { common: 0.32, rare: 0.45, epic: 0.23 },
      { common: 0.2, rare: 0.44, epic: 0.36 },
    ];
    const base = depthTable[sector][rarity];
    if (rarity === 'epic') return base + bonusRarityBoost * (0.08 + sector * 0.07);
    if (rarity === 'rare') return base + bonusRarityBoost * 0.14;
    return Math.max(0.08, base - bonusRarityBoost * 0.15);
  };

  while (picks.length < count && pool.length > 0) {
    let totalW = 0;
    for (const r of pool) totalW += rarityWeight(r.rarity);
    let roll = Math.random() * totalW;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      roll -= rarityWeight(pool[i].rarity);
      if (roll <= 0) {
        idx = i;
        break;
      }
    }
    picks.push(pool[idx]);
    pool.splice(idx, 1);
  }

  return picks;
}
