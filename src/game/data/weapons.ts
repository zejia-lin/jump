import type {
  RunState,
  StarCoreModDef,
  StarCoreModId,
  WeaponDef,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
} from '../types';

export const RARITY_ORDER: WeaponRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export const RARITY_META: Record<
  WeaponRarity,
  { label: string; color: string; dmgMult: number; critBonus: number; basePrice: number }
> = {
  common: { label: '普通', color: '#dfe6e9', dmgMult: 1.0, critBonus: 0, basePrice: 10 },
  uncommon: { label: '精良', color: '#2ed573', dmgMult: 1.18, critBonus: 0.03, basePrice: 16 },
  rare: { label: '稀有', color: '#48dbfb', dmgMult: 1.38, critBonus: 0.06, basePrice: 23 },
  epic: { label: '史诗', color: '#c77dff', dmgMult: 1.62, critBonus: 0.1, basePrice: 32 },
  legendary: { label: '传说', color: '#ff9f43', dmgMult: 1.92, critBonus: 0.15, basePrice: 44 },
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  // ===== A. 近战 / 劈弹幕系 (5) =====
  phase_blade: {
    id: 'phase_blade',
    name: '相位折光刃',
    category: 'melee',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 0,
    melee: true,
    damage: 26,
    fireInterval: 0.3,
    critChance: 0.14,
    range: 76,
    color: '#5cf2ff',
    desc: '0 蓝快速环身弧斩，劈弹极顺手。',
    jumpSynergy: '空中挥砍变为 360° 旋风斩',
    earlyDropWeight: 1.35,
  },
  quake_hammer: {
    id: 'quake_hammer',
    name: '震星重锤',
    category: 'melee',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 0,
    melee: true,
    damage: 42,
    fireInterval: 0.6,
    critChance: 0.16,
    range: 82,
    color: '#74b9ff',
    desc: '0 蓝高伤重挥 + 强击退，可破正面盾防并劈碎弹幕。',
    jumpSynergy: '滞空越高，落地首击沿星扩散的双侧冲击波越远越痛',
    earlyDropWeight: 1.3,
  },
  cyclone_ring: {
    id: 'cyclone_ring',
    name: '旋风星环',
    category: 'melee',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 2,
    continuous: true,
    melee: true,
    damage: 16,
    fireInterval: 0.16,
    critChance: 0.12,
    range: 68,
    color: '#00f5d4',
    desc: '按住持续在身周高速旋转，无死角护体劈弹。',
    jumpSynergy: '起跳瞬间转速翻倍并小幅减缓下落滑翔',
  },
  recoil_shield_blade: {
    id: 'recoil_shield_blade',
    name: '反冲盾刃',
    category: 'melee',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 2,
    melee: true,
    damage: 30,
    fireInterval: 0.36,
    critChance: 0.15,
    range: 82,
    color: '#74b9ff',
    desc: '宽弧能量盾挥击，劈中敌方普通子弹原路反弹打怪！',
    jumpSynergy: '空中劈碎弹幕瞬间触发向上小弹跳（踩弹连跳）',
  },
  star_katana: {
    id: 'star_katana',
    name: '斩星太刀',
    category: 'melee',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 4,
    melee: true,
    damage: 46,
    fireInterval: 0.44,
    critChance: 0.26,
    range: 90,
    color: '#48f5ff',
    desc: '环身斩出超远穿透月牙剑气，沿途劈碎所有弹幕。',
    jumpSynergy: '换星落地首刀变为双倍宽「苍蓝居合月牙」必暴击',
  },

  // ===== B. 速射 / 步枪与弓弩系 (5) =====
  pulse_blaster: {
    id: 'pulse_blaster',
    name: '脉冲射线',
    category: 'rapid',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 1,
    damage: 16,
    fireInterval: 0.22,
    critChance: 0.1,
    range: 420,
    color: '#5cf2ff',
    desc: '均衡高射速光弹，轻微受星球引力弯曲。',
    jumpSynergy: '滞空期间射速 +25%',
  },
  twin_pulse_rifle: {
    id: 'twin_pulse_rifle',
    name: '双联星脉步枪',
    category: 'rapid',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 12,
    fireInterval: 0.2,
    critChance: 0.15,
    range: 430,
    color: '#00f5d4',
    desc: '双管极速连射，手感轻快爽利。',
    jumpSynergy: '空中射击暴击率翻倍',
  },
  recoil_crossbow: {
    id: 'recoil_crossbow',
    name: '反冲猎弩',
    category: 'rapid',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 28,
    fireInterval: 0.36,
    critChance: 0.28,
    range: 480,
    color: '#a8f9ff',
    desc: '高速精准弩箭，自带超高暴击率。',
    jumpSynergy: '空中开火自带轻柔向后反推力，方便滞空微调落点',
  },
  stardust_gatling: {
    id: 'stardust_gatling',
    name: '星尘加特林',
    category: 'rapid',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 2,
    damage: 13,
    fireInterval: 0.17,
    critChance: 0.08,
    range: 440,
    color: '#81ecec',
    desc: '按住持续预热越射越快，狂暴火力倾泻。',
    jumpSynergy: '起跳不掉预热转速，空中扫射微幅减缓下落',
  },
  gravity_starbow: {
    id: 'gravity_starbow',
    name: '引力星弓',
    category: 'rapid',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 4,
    damage: 42,
    fireInterval: 0.44,
    critChance: 0.25,
    range: 560,
    color: '#74b9ff',
    desc: '穿透星箭，沿星球强引力大弧度拐弯穿串敌人。',
    jumpSynergy: '换星落地 1.5s 内射出分裂为 3 支追踪星矢',
  },

  // ===== C. 散弹 / 爆破系 (4) =====
  starburst_scatter: {
    id: 'starburst_scatter',
    name: '星陨霰弹',
    category: 'blast',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 13,
    fireInterval: 0.44,
    critChance: 0.12,
    range: 340,
    color: '#a8f9ff',
    desc: '3 发扇形星尘弹，近中距离爆发极强。',
    jumpSynergy: '空中开火产生明显反冲推射，可借后坐力跨远星',
  },
  firework_cannon: {
    id: 'firework_cannon',
    name: '礼花分裂炮',
    category: 'blast',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 4,
    damage: 28,
    fireInterval: 0.58,
    critChance: 0.14,
    range: 460,
    color: '#48f5ff',
    desc: '发射母弹炸裂成 6 颗受星球引力下落的子爆弹雨。',
    jumpSynergy: '滞空越高发射，炸裂出的子爆弹越多（最多 +4 颗）',
  },
  core_flamethrower: {
    id: 'core_flamethrower',
    name: '星核喷火器',
    category: 'blast',
    minRarity: 'uncommon',
    maxRarity: 'rare',
    mpCost: 3,
    continuous: true,
    damage: 12,
    fireInterval: 0.1,
    critChance: 0.08,
    range: 240,
    color: '#00f5d4',
    desc: '喷出贴星表面蔓延的灼热星焰，叠加持续燃烧。',
    jumpSynergy: '空中反方向喷火提供持续喷气滑翔',
  },
  pulse_rocket: {
    id: 'pulse_rocket',
    name: '脉冲火箭筒',
    category: 'blast',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 6,
    damage: 58,
    fireInterval: 0.68,
    critChance: 0.18,
    range: 520,
    color: '#74b9ff',
    desc: '高伤范围爆破，爆炸圈顺带震碎普通弹幕。',
    jumpSynergy: '空中开火触发强力“火箭跳”反推，一炮直冲高空卫星',
  },

  // ===== D. 激光 / 电弧与轨炮系 (4) =====
  arc_zapper: {
    id: 'arc_zapper',
    name: '链式电弧',
    category: 'laser',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 17,
    fireInterval: 0.36,
    critChance: 0.12,
    range: 305,
    color: '#74b9ff',
    desc: '可穿星锁敌闪电（305px），在 145px 内近邻怪间连锁 2 次。',
    jumpSynergy: '换星落地首击额外多弹跳 1 次并短暂麻痹',
  },
  prism_cannon: {
    id: 'prism_cannon',
    name: '星际棱镜炮',
    category: 'laser',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 4,
    damage: 24,
    fireInterval: 0.42,
    critChance: 0.18,
    range: 460,
    color: '#a8f9ff',
    desc: '瞬发棱镜激光，遇星表面折射 2 次（不穿星）。',
    jumpSynergy: '滞空开火额外增加 +1 次星球折射次数',
  },
  plasma_beam: {
    id: 'plasma_beam',
    name: '聚能电浆射线',
    category: 'laser',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 4,
    continuous: true,
    damage: 11,
    fireInterval: 0.14,
    critChance: 0.12,
    range: 430,
    color: '#81ecec',
    desc: '持续锁定光束（被星球阻挡），照射同目标伤害渐增。',
    jumpSynergy: '不断换星落地可保持递增层数不重置并立刻提档',
  },
  orbital_railgun: {
    id: 'orbital_railgun',
    name: '轨道电磁炮',
    category: 'laser',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 9,
    damage: 56,
    fireInterval: 0.85,
    critChance: 0.2,
    range: 760,
    color: '#5cf2ff',
    desc: '蓄力射出高威轨炮，最多穿透 1 颗星球并命中 2 名敌人。',
    jumpSynergy: '滞空状态下蓄力时间减半（0.2s）',
  },

  // ===== E. 引力 / 轨道特殊系 (6) =====
  orbit_glaive: {
    id: 'orbit_glaive',
    name: '引力回旋刃',
    category: 'gravity',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 20,
    fireInterval: 0.38,
    critChance: 0.14,
    range: 320,
    color: '#48f5ff',
    desc: '强引力回旋飞刃（无自带穿透），贴星滑翔绕后斩击背面目标。',
    jumpSynergy: '空中投掷额外多飞出 1 枚伴生小刃',
  },
  orbit_rivet: {
    id: 'orbit_rivet',
    name: '轨道铆钉枪',
    category: 'gravity',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 1,
    damage: 17,
    fireInterval: 0.3,
    critChance: 0.12,
    range: 310,
    color: '#74b9ff',
    desc: '重引力磁钉（无自带穿透），沿星球弧面绕后追击背面怪。',
    jumpSynergy: '每次起跳瞬间在脚下留一颗微型减速磁雷',
  },
  stardust_staff: {
    id: 'stardust_staff',
    name: '星尘法杖',
    category: 'gravity',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 19,
    fireInterval: 0.34,
    critChance: 0.12,
    range: 340,
    color: '#a8f9ff',
    desc: '近中距弧线追踪星辉法球（无穿透），可绕星边缘攻击背面目标。',
    jumpSynergy: '每次换星落地首击自动分裂成 3 发法球',
  },
  satellite_gun: {
    id: 'satellite_gun',
    name: '行星卫星枪',
    category: 'gravity',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 4,
    damage: 22,
    fireInterval: 0.42,
    critChance: 0.13,
    range: 310,
    color: '#5cf2ff',
    desc: '发射卫星入轨公转（上限 6 颗），近距自动点射并挡弹撞怪。',
    jumpSynergy: '跳去新星时，所有公转卫星呼啸跟随飞去新星重新入轨',
  },
  magnet_chain: {
    id: 'magnet_chain',
    name: '引力磁链枪',
    category: 'gravity',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 4,
    continuous: true,
    damage: 16,
    fireInterval: 0.16,
    critChance: 0.14,
    range: 350,
    color: '#00f5d4',
    desc: '磁能光链锁敌持续电击，并在近距离溅射 1 道副电弧。',
    jumpSynergy: '空中命中远处敌人产生温和牵引力把你拉向目标（借怪跨星）',
  },
  micro_blackhole: {
    id: 'micro_blackhole',
    name: '微型黑洞炮',
    category: 'gravity',
    minRarity: 'legendary',
    maxRarity: 'legendary',
    mpCost: 9,
    damage: 70,
    fireInterval: 0.92,
    critChance: 0.2,
    range: 360,
    color: '#81ecec',
    desc: '发射近中程微型奇点，吸聚周边敌群与普通弹幕后坍缩引爆！',
    jumpSynergy: '换星落地时若场上有黑洞，立刻提前超载引爆（1.5x 伤害）',
  },
};

export const ALL_WEAPON_IDS: WeaponId[] = Object.keys(WEAPONS) as WeaponId[];

export const STAR_CORE_MODS: Record<StarCoreModId, StarCoreModDef> = {
  parry_mana: {
    id: 'parry_mana',
    name: '劈弹回能核',
    icon: '💧',
    color: '#54a0ff',
    price: 12,
    desc: '近战劈碎子弹或击毁导弹，每枚立刻回复 +4 蓝量。',
  },
  orbit_wrap: {
    id: 'orbit_wrap',
    name: '轨道环绕核',
    icon: '🪐',
    color: '#48dbfb',
    price: 14,
    desc: '投射物飞到末端转为绕最近星球公转 2 秒，形成弹幕墙。',
  },
  jet_recoil: {
    id: 'jet_recoil',
    name: '喷气助推核',
    icon: '🚀',
    color: '#ff9f43',
    price: 12,
    desc: '赋予任意武器空中开火后坐反推力，轻松滞空跨星。',
  },
  planet_overload: {
    id: 'planet_overload',
    name: '跨星超载核',
    icon: '⚡',
    color: '#ffd166',
    price: 15,
    desc: '换星落地后的首击伤害 +80% 且必暴击。',
  },
  split_stardust: {
    id: 'split_stardust',
    name: '分裂星尘核',
    icon: '✦',
    color: '#ff9ff3',
    price: 15,
    desc: '攻击命中或消散时分裂出 2 颗小型追踪星尘。',
  },
  lightweight: {
    id: 'lightweight',
    name: '轻量化核',
    icon: '🪶',
    color: '#55efc4',
    price: 14,
    desc: '武器耗蓝 -1（最低降至 0 蓝），攻速/挥速 +15%。',
  },
  pierce_prism: {
    id: 'pierce_prism',
    name: '穿透棱镜核',
    icon: '➤',
    color: '#ff6b81',
    price: 14,
    desc: '子弹穿透 +1；近战武器则挥砍范围 +30%。',
  },
  ember_burn: {
    id: 'ember_burn',
    name: '炽热余烬核',
    icon: '🔥',
    color: '#ff6348',
    price: 12,
    desc: '攻击附带持续灼烧（携带炽辣粉时灼烧伤害翻倍）。',
  },
  rapid_shield: {
    id: 'rapid_shield',
    name: '极速回盾核',
    icon: '🛡️',
    color: '#74b9ff',
    price: 12,
    desc: '击杀敌人大幅缩短护盾回充等待时间。',
  },
  jump_pulse: {
    id: 'jump_pulse',
    name: '起跳脉冲核',
    icon: '◎',
    color: '#00f5d4',
    price: 14,
    desc: '每次起跳瞬间在身周释放一圈微型清弹波纹。',
  },
};

export const ALL_STAR_CORE_MOD_IDS: StarCoreModId[] = Object.keys(STAR_CORE_MODS) as StarCoreModId[];

export function getWeaponDef(id: WeaponId): WeaponDef {
  return WEAPONS[id];
}

export function getEffectiveMpCost(inst: WeaponInstance): number {
  const def = WEAPONS[inst.weaponId];
  const discount = inst.mods.filter((m) => m === 'lightweight').length;
  return Math.max(0, def.mpCost - discount);
}

export function getWeaponDamage(inst: WeaponInstance): number {
  const def = WEAPONS[inst.weaponId];
  return Math.round(def.damage * RARITY_META[inst.rarity].dmgMult);
}

export function getWeaponFireRate(inst: WeaponInstance, run?: RunState): number {
  const def = WEAPONS[inst.weaponId];
  const lwCount = inst.mods.filter((m) => m === 'lightweight').length;
  const modMult = 1 + lwCount * 0.15;
  const runMult = run ? run.mods.fireRateMult : 1;
  return Number(((1 / def.fireInterval) * modMult * runMult).toFixed(1));
}

export function getWeaponCritChance(inst: WeaponInstance, run?: RunState): number {
  const def = WEAPONS[inst.weaponId];
  const rarityCrit = RARITY_META[inst.rarity].critBonus;
  const runCrit = run ? run.mods.critChance : 0;
  return Math.min(0.95, def.critChance + rarityCrit + runCrit);
}

export function getWeaponSellPrice(inst: WeaponInstance): number {
  const base = Math.round(RARITY_META[inst.rarity].basePrice * 0.6);
  const modBonus = inst.mods.reduce((acc, m) => acc + Math.round(STAR_CORE_MODS[m].price * 0.55), 0);
  return Math.max(5, base + modBonus);
}

/**
 * Depth-gated rarity roll:
 * Sector 0: mostly Common (78%) / Uncommon (22%); high rarityBoost can unlock a small Rare chance.
 * Sector 1: Common / Uncommon / Rare (20%) + tiny Epic (2%).
 * Sector 2: Common / Uncommon / Rare (38%) / Epic (18%) / tiny Legendary (2%).
 * Sector 3 (Void Abyss): Uncommon / Rare (35%) / Epic (36%) / Legendary (14%).
 */
function rollDepthRarity(
  sectorIndex: number,
  rarityBoost: number,
  rng: () => number
): WeaponRarity {
  const s = Math.max(0, Math.min(3, sectorIndex));
  const b = Math.max(0, Math.min(1, rarityBoost));

  const table: Record<WeaponRarity, number>[] = [
    // Sector 0: NO Epic/Legendary! Rare only appears with high Alchemy/Boss rarityBoost
    { common: 0.78 - b * 0.2, uncommon: 0.22 + b * 0.12, rare: b >= 0.35 ? b * 0.14 : 0, epic: 0, legendary: 0 },
    // Sector 1: Unlocks Rare; tiny Epic chance
    { common: 0.34 - b * 0.14, uncommon: 0.44 - b * 0.04, rare: 0.2 + b * 0.12, epic: 0.02 + b * 0.08, legendary: 0 },
    // Sector 2: Strong Rare & Epic; rare Legendary unlocked
    { common: 0.12 - b * 0.08, uncommon: 0.3 - b * 0.08, rare: 0.38, epic: 0.18 + b * 0.1, legendary: 0.02 + b * 0.06 },
    // Sector 3 (Void Abyss): No Common; high Epic & Legendary!
    { common: 0, uncommon: 0.15 - b * 0.08, rare: 0.35 - b * 0.06, epic: 0.36 + b * 0.04, legendary: 0.14 + b * 0.12 },
  ];

  const weights = table[s];
  let total = 0;
  for (const r of RARITY_ORDER) total += Math.max(0, weights[r]);
  let roll = rng() * total;
  for (const r of RARITY_ORDER) {
    roll -= Math.max(0, weights[r]);
    if (roll <= 0) return r;
  }
  return 'common';
}

export function rollWeaponInstance(
  uid: number,
  sectorIndex: number,
  rarityBoost = 0,
  excludeIds: WeaponId[] = [],
  rng: () => number = Math.random
): WeaponInstance {
  // 1. Roll target rarity FIRST strictly by sector depth
  const targetRarity = rollDepthRarity(sectorIndex, rarityBoost, rng);
  const targetIdx = RARITY_ORDER.indexOf(targetRarity);

  // 2. Pick a weapon whose [minRarity..maxRarity] naturally supports targetRarity
  const matchingPool = ALL_WEAPON_IDS.filter((id) => {
    if (excludeIds.includes(id)) return false;
    const def = WEAPONS[id];
    const minI = RARITY_ORDER.indexOf(def.minRarity);
    const maxI = RARITY_ORDER.indexOf(def.maxRarity);
    return targetIdx >= minI && targetIdx <= maxI;
  });

  // Fallback to any non-excluded weapon allowed at or below targetRarity
  const pool =
    matchingPool.length > 0
      ? matchingPool
      : ALL_WEAPON_IDS.filter((id) => {
          const def = WEAPONS[id];
          return RARITY_ORDER.indexOf(def.minRarity) <= targetIdx;
        });

  let totalW = 0;
  const weights = pool.map((id) => {
    const def = WEAPONS[id];
    let w = 1;
    if (sectorIndex === 0 && def.earlyDropWeight) w *= def.earlyDropWeight;
    totalW += w;
    return w;
  });

  let pickRoll = rng() * totalW;
  let chosen: WeaponId = pool[0] ?? 'phase_blade';
  for (let i = 0; i < pool.length; i++) {
    pickRoll -= weights[i];
    if (pickRoll <= 0) {
      chosen = pool[i];
      break;
    }
  }

  const def = WEAPONS[chosen];
  const clampedIdx = Math.max(
    RARITY_ORDER.indexOf(def.minRarity),
    Math.min(RARITY_ORDER.indexOf(def.maxRarity), targetIdx)
  );
  const finalRarity = RARITY_ORDER[clampedIdx];

  // Pre-installed Star Core Mod only appears from Sector 1+ on Rare+ drops
  const mods: StarCoreModId[] = [];
  if (sectorIndex >= 1 && clampedIdx >= 2 && rng() < 0.14 + sectorIndex * 0.08) {
    mods.push(ALL_STAR_CORE_MOD_IDS[Math.floor(rng() * ALL_STAR_CORE_MOD_IDS.length)]);
  }

  return {
    uid,
    weaponId: chosen,
    rarity: finalRarity,
    mods,
  };
}
