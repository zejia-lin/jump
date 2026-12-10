import type { PlayerModifiers, RelicDef, RunState } from '../types';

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
    lockRangeBonus: 0,
    mpRegenBonus: 0,
    shieldRegenSpeedMult: 1,

    slingshotAce: false,
    meteorSlam: false,
    lowGravGlide: false,
    planetHopper: false,
    grazeCharge: false,
    parryReflect: false,
    shieldBurst: false,
    allTerrain: false,
    airOverdrive: false,
    gravityCurve: false,
    quickSwap: false,
    focusedLock: false,
    skillVault: false,
  };
}

/**
 * 16 flat, equal-tier, non-stackable (unique per run) talents focused on
 * planetary gravity, bouncing/slingshot mobility, bullet-hell dodging, and weapon synergy.
 */
export const RELICS: RelicDef[] = [
  // ===== 引力与机动 (5) =====
  {
    id: 'slingshot_ace',
    name: '引力弹弓手',
    tag: '引力机动',
    desc: '弹弓起跳滞空更久，滞空首击化为穿星强弹，伤害 +50%、穿透 +1。',
    icon: '🪐',
    color: '#5cf2ff',
    apply: (run) => {
      run.mods.slingshotAce = true;
    },
  },
  {
    id: 'meteor_slam',
    name: '陨星震落',
    tag: '引力机动',
    desc: '高空落地激起环形冲击波，震碎弹幕并震飞近身敌人。',
    icon: '☄️',
    color: '#ff9f43',
    apply: (run) => {
      run.mods.meteorSlam = true;
    },
  },
  {
    id: 'double_jump',
    name: '羽翼星靴',
    tag: '引力机动',
    desc: '可以在空中多跳一次。',
    icon: '🪽',
    color: '#74f2ff',
    apply: (run) => {
      run.mods.extraJumps += 1;
    },
  },
  {
    id: 'low_grav_glide',
    name: '低重滑翔',
    tag: '引力机动',
    desc: '下落时按住跳跃键轻盈滑翔，从容穿过弹幕。',
    icon: '🪶',
    color: '#a8f9ff',
    apply: (run) => {
      run.mods.lowGravGlide = true;
    },
  },
  {
    id: 'planet_hopper',
    name: '跨星余韵',
    tag: '引力机动',
    desc: '落上新星球时回 5 蓝并短暂加速。',
    icon: '✦',
    color: '#38ef7d',
    apply: (run) => {
      run.mods.planetHopper = true;
    },
  },

  // ===== 弹幕与生存 (5) =====
  {
    id: 'blue_shield',
    name: '星盾缓冲',
    tag: '弹幕生存',
    desc: '破盾那一击的溢出伤害不会伤血，护盾上限 +1。',
    icon: '🛡️',
    color: '#48dbfb',
    apply: (run) => {
      run.mods.blueShield = true;
      run.maxShield += 1;
      run.shield = run.maxShield;
    },
  },
  {
    id: 'graze_charge',
    name: '擦弹充能',
    tag: '弹幕生存',
    desc: '与敌弹擦肩而过时回 4 蓝，并缩短技能冷却。',
    icon: '⚡',
    color: '#ffeaa7',
    apply: (run) => {
      run.mods.grazeCharge = true;
    },
  },
  {
    id: 'parry_reflect',
    name: '折光反击',
    tag: '弹幕生存',
    desc: '劈碎敌方子弹时将其反弹伤敌，同时回 4 蓝。',
    icon: '⚔️',
    color: '#00f5d4',
    apply: (run) => {
      run.mods.parryReflect = true;
    },
  },
  {
    id: 'shield_burst',
    name: '破盾震波',
    tag: '弹幕生存',
    desc: '护盾碎裂瞬间震开周围弹幕与近身敌人。',
    icon: '💥',
    color: '#74b9ff',
    apply: (run) => {
      run.mods.shieldBurst = true;
    },
  },
  {
    id: 'all_terrain',
    name: '全地形抓地',
    tag: '弹幕生存',
    desc: '碎裂星延迟崩塌，冰面不打滑且免疫寒霜减速。',
    icon: '⛨',
    color: '#ffbe76',
    apply: (run) => {
      run.mods.allTerrain = true;
      run.mods.crumbleDelayBonus += 1.2;
    },
  },

  // ===== 武器×运动联动 (4) =====
  {
    id: 'air_overdrive',
    name: '滞空过载',
    tag: '运动联动',
    desc: '滞空时攻速 +25%，暴击率 +20%。',
    icon: '◈',
    color: '#fdcb6e',
    apply: (run) => {
      run.mods.airOverdrive = true;
    },
  },
  {
    id: 'gravity_curve',
    name: '引力弧线',
    tag: '运动联动',
    desc: '普通弹道也会顺着星球引力优雅绕背，伤害 +12%。',
    icon: '◎',
    color: '#c77dff',
    apply: (run) => {
      run.mods.gravityCurve = true;
    },
  },
  {
    id: 'quick_swap',
    name: '快切连击',
    tag: '运动联动',
    desc: '切换武器后 2.2 秒内，下一击不耗蓝且伤害 +40%。',
    icon: '⇄',
    color: '#ff6b81',
    apply: (run) => {
      run.mods.quickSwap = true;
    },
  },
  {
    id: 'focused_lock',
    name: '精准锁敌',
    tag: '运动联动',
    desc: '锁敌范围扩大，优先瞄准蓄力中的强敌。',
    icon: '⌖',
    color: '#81ecec',
    apply: (run) => {
      run.mods.focusedLock = true;
      run.mods.lockRangeBonus += 80;
    },
  },

  // ===== 技能与续航 (2) =====
  {
    id: 'skill_vault',
    name: '战技弹射',
    tag: '技能续航',
    desc: '放技能立刻开始回盾，下一次跳跃更高。',
    icon: '▲',
    color: '#a29bfe',
    apply: (run) => {
      run.mods.skillVault = true;
    },
  },
  {
    id: 'vampire_spice',
    name: '嗜血味蕾',
    tag: '技能续航',
    desc: '每击败 8 名敌人回复 1 点生命。',
    icon: '🩸',
    color: '#e84393',
    apply: (run) => {
      run.mods.vampireKills = 8;
    },
  },
];

export function getRelicById(id: string): RelicDef | undefined {
  return RELICS.find((r) => r.id === id);
}

/**
 * Uniform, flat selection from unowned talents only (no rarity tiers, never duplicates!).
 */
export function rollRelicChoices(run: RunState, count: number): RelicDef[] {
  const eligible = RELICS.filter((r) => (run.relicCounts[r.id] ?? 0) === 0);
  const pool = [...eligible];
  const picks: RelicDef[] = [];

  while (picks.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picks.push(pool[idx]);
    pool.splice(idx, 1);
  }

  return picks;
}
