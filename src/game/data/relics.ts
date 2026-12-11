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
    desc: '弹弓滞空更久，首击伤+50%穿透+1',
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
    desc: '高空落地震波，清弹并震飞近敌',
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
    desc: '允许在空中额外多跳1次',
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
    desc: '下落自动缓降，从容穿弹',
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
    desc: '落上新星回5蓝并短暂加速',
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
    desc: '破盾溢出不伤血，护盾上限+1',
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
    desc: '擦弹回4蓝，并缩减技能冷却',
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
    desc: '劈碎敌弹反弹伤敌并回4蓝',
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
    desc: '破盾瞬间震开周围弹幕与近敌',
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
    desc: '碎裂星延迟塌，冰面不滑免减速',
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
    desc: '滞空攻速+25%，暴击率+20%',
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
    desc: '常规弹道随引力绕背，伤害+12%',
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
    desc: '切武2.2秒内下击0蓝且伤+40%',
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
    desc: '锁敌范围扩大，优先瞄蓄力强敌',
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
    desc: '放技能立刻回盾，下次跳得更高',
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
    desc: '每击败8名敌人回复1点生命',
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
