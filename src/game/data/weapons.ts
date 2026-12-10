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
  common: { label: '普通', color: '#dfe6e9', dmgMult: 1.0, critBonus: 0, basePrice: 6 },
  uncommon: { label: '精良', color: '#2ed573', dmgMult: 1.15, critBonus: 0.03, basePrice: 10 },
  rare: { label: '稀有', color: '#48dbfb', dmgMult: 1.32, critBonus: 0.06, basePrice: 15 },
  epic: { label: '史诗', color: '#c77dff', dmgMult: 1.52, critBonus: 0.09, basePrice: 21 },
  legendary: { label: '传说', color: '#ff9f43', dmgMult: 1.76, critBonus: 0.13, basePrice: 28 },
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
    desc: '零耗蓝高速弧斩，劈弹干净利落。',
    jumpSynergy: '空中挥砍化为 360° 旋风斩',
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
    desc: '零耗蓝重挥，自带强击退，正面破盾又碎弹。',
    jumpSynergy: '下落越高，落地首击沿星面掀起的双侧震波越猛',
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
    desc: '按住持续环身高速旋转，护体清弹两不误。',
    jumpSynergy: '起跳瞬间转速翻倍，还能小幅缓降',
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
    desc: '宽弧光盾重斩，劈中的敌弹直接弹回去伤敌。',
    jumpSynergy: '空中劈碎弹幕时借力向上轻弹一下',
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
    desc: '挥出远距穿透月牙剑气，一路劈开弹幕。',
    jumpSynergy: '落上新星的首刀化为双倍宽苍蓝居合，必定暴击',
  },

  // ===== B. 速射 / 步枪与弓弩系 (5) =====
  pulse_blaster: {
    id: 'pulse_blaster',
    name: '脉冲射线',
    category: 'rapid',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 14,
    fireInterval: 0.24,
    critChance: 0.1,
    range: 410,
    color: '#5cf2ff',
    desc: '轻快均衡的连射光弹，微微顺着引力拐弯。',
    jumpSynergy: '滞空时射速 +25%',
  },
  twin_pulse_rifle: {
    id: 'twin_pulse_rifle',
    name: '双联星脉步枪',
    category: 'rapid',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 10,
    fireInterval: 0.22,
    critChance: 0.15,
    range: 420,
    color: '#00f5d4',
    desc: '双管疾速连射，手感轻快利落。',
    jumpSynergy: '滞空射击暴击率翻倍',
  },
  recoil_crossbow: {
    id: 'recoil_crossbow',
    name: '反冲猎弩',
    category: 'rapid',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 24,
    fireInterval: 0.38,
    critChance: 0.28,
    range: 460,
    color: '#a8f9ff',
    desc: '高速精准弩箭，暴击极高。',
    jumpSynergy: '空中开火带来轻柔后坐力，方便微调落点',
  },
  stardust_gatling: {
    id: 'stardust_gatling',
    name: '星尘加特林',
    category: 'rapid',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 2,
    damage: 11,
    fireInterval: 0.18,
    critChance: 0.08,
    range: 420,
    color: '#81ecec',
    desc: '按住越转越快，泼水般倾泻密集星尘弹。',
    jumpSynergy: '起跳不断预热，空中扫射还能略微缓降',
  },
  gravity_starbow: {
    id: 'gravity_starbow',
    name: '引力星弓',
    category: 'rapid',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 4,
    damage: 38,
    fireInterval: 0.45,
    critChance: 0.25,
    range: 540,
    color: '#74b9ff',
    desc: '强穿透星箭，借星球引力大弧度绕背串敌。',
    jumpSynergy: '落上新星 1.5 秒内，射出的星箭分裂为 3 支追踪矢',
  },

  // ===== C. 散弹 / 爆破系 (4) =====
  starburst_scatter: {
    id: 'starburst_scatter',
    name: '星陨霰弹',
    category: 'blast',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 11,
    fireInterval: 0.46,
    critChance: 0.12,
    range: 330,
    color: '#a8f9ff',
    desc: '3 发扇形星尘弹，近中距离爆发十足。',
    jumpSynergy: '空中开火后坐力十足，可借力飞越远星',
  },
  firework_cannon: {
    id: 'firework_cannon',
    name: '礼花分裂炮',
    category: 'blast',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 4,
    damage: 24,
    fireInterval: 0.6,
    critChance: 0.14,
    range: 440,
    color: '#48f5ff',
    desc: '母弹绽放成 6 颗坠星子爆弹，顺着引力雨点般落下。',
    jumpSynergy: '滞空越高，炸出的子爆弹越多，最多额外多出 4 颗',
  },
  core_flamethrower: {
    id: 'core_flamethrower',
    name: '星核喷火器',
    category: 'blast',
    minRarity: 'uncommon',
    maxRarity: 'rare',
    mpCost: 3,
    continuous: true,
    damage: 10,
    fireInterval: 0.11,
    critChance: 0.08,
    range: 235,
    color: '#00f5d4',
    desc: '贴着星面翻涌的炽热星焰，持续灼烧敌群。',
    jumpSynergy: '空中反方向喷火，化身喷气滑翔',
  },
  pulse_rocket: {
    id: 'pulse_rocket',
    name: '脉冲火箭筒',
    category: 'blast',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 6,
    damage: 50,
    fireInterval: 0.72,
    critChance: 0.18,
    range: 500,
    color: '#74b9ff',
    desc: '重磅范围爆破，炸裂的气浪顺带清碎弹幕。',
    jumpSynergy: '空中开火触发强力火箭跳，一炮直冲高空',
  },

  // ===== D. 激光 / 电弧与轨炮系 (4) =====
  arc_zapper: {
    id: 'arc_zapper',
    name: '链式电弧',
    category: 'laser',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 15,
    fireInterval: 0.38,
    critChance: 0.12,
    range: 300,
    color: '#74b9ff',
    desc: '穿星锁敌闪电，在附近敌人间跳链 2 次。',
    jumpSynergy: '落上新星的首击多跳链 1 次并短暂麻痹',
  },
  prism_cannon: {
    id: 'prism_cannon',
    name: '星际棱镜炮',
    category: 'laser',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 4,
    damage: 21,
    fireInterval: 0.44,
    critChance: 0.18,
    range: 440,
    color: '#a8f9ff',
    desc: '瞬发棱镜光束，碰到星面会折反射 2 次。',
    jumpSynergy: '滞空开火多折射 1 次',
  },
  plasma_beam: {
    id: 'plasma_beam',
    name: '聚能电浆射线',
    category: 'laser',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 4,
    continuous: true,
    damage: 10,
    fireInterval: 0.15,
    critChance: 0.12,
    range: 410,
    color: '#81ecec',
    desc: '持续锁定光束，紧盯同一目标伤害越烧越高。',
    jumpSynergy: '持续换星落地不仅保住增伤层数，还会立刻升档',
  },
  orbital_railgun: {
    id: 'orbital_railgun',
    name: '轨道电磁炮',
    category: 'laser',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 9,
    damage: 48,
    fireInterval: 0.88,
    critChance: 0.2,
    range: 720,
    color: '#5cf2ff',
    desc: '蓄力轰出重型轨炮，贯星而过并贯穿 2 名敌人。',
    jumpSynergy: '滞空时蓄力时间减半',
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
    desc: '贴星滑翔的强引力回旋飞刃，专切星球背面的敌人。',
    jumpSynergy: '空中投掷多飞出 1 枚伴生小刃',
  },
  orbit_rivet: {
    id: 'orbit_rivet',
    name: '轨道铆钉枪',
    category: 'gravity',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 2,
    damage: 17,
    fireInterval: 0.3,
    critChance: 0.12,
    range: 310,
    color: '#74b9ff',
    desc: '重引力磁钉，顺着星球弧面绕后追咬敌人。',
    jumpSynergy: '起跳时在脚下留一颗减速磁雷',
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
    desc: '弧线追敌的星辉法球，灵巧绕过星面边缘打击背面目标。',
    jumpSynergy: '落上新星的首击分裂为 3 发法球',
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
    desc: '放飞最多 6 颗公转卫星，自动点射敌人并挡弹撞怪。',
    jumpSynergy: '跳往新星时，所有卫星呼啸追随并重新入轨',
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
    desc: '磁能光链锁敌持续电击，顺带向近处溅射一道副电弧。',
    jumpSynergy: '空中锁中远处敌人时借力牵引过去，轻松跨星',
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
    desc: '抛出微型奇点，吸拢周围敌人与弹幕后坍缩引爆。',
    jumpSynergy: '落上新星时引爆场上黑洞，伤害飙升至 1.5 倍',
  },
};

export const ALL_WEAPON_IDS: WeaponId[] = Object.keys(WEAPONS) as WeaponId[];

export const STAR_CORE_MODS: Record<StarCoreModId, StarCoreModDef> = {
  parry_mana: {
    id: 'parry_mana',
    name: '劈弹回能核',
    icon: '💧',
    color: '#54a0ff',
    price: 7,
    desc: '近战劈碎子弹或导弹时，每枚回 4 蓝。',
  },
  orbit_wrap: {
    id: 'orbit_wrap',
    name: '轨道环绕核',
    icon: '🪐',
    color: '#48dbfb',
    price: 8,
    desc: '弹道末端转为绕最近星球公转 2 秒，织出护体弹环。',
  },
  jet_recoil: {
    id: 'jet_recoil',
    name: '喷气助推核',
    icon: '🚀',
    color: '#ff9f43',
    price: 7,
    desc: '让任意武器在空中开火自带后坐推力，轻松滞空跨星。',
  },
  planet_overload: {
    id: 'planet_overload',
    name: '跨星超载核',
    icon: '⚡',
    color: '#ffd166',
    price: 9,
    desc: '落上新星的首击伤害 +80% 且必定暴击。',
  },
  split_stardust: {
    id: 'split_stardust',
    name: '分裂星尘核',
    icon: '✦',
    color: '#ff9ff3',
    price: 9,
    desc: '命中或消散时裂出 2 颗小型追踪星尘。',
  },
  lightweight: {
    id: 'lightweight',
    name: '轻量化核',
    icon: '🪶',
    color: '#55efc4',
    price: 8,
    desc: '武器耗蓝 -1，攻速与挥速 +15%。',
  },
  pierce_prism: {
    id: 'pierce_prism',
    name: '穿透棱镜核',
    icon: '➤',
    color: '#ff6b81',
    price: 8,
    desc: '弹道穿透 +1，近战则挥砍范围 +30%。',
  },
  ember_burn: {
    id: 'ember_burn',
    name: '炽热余烬核',
    icon: '🔥',
    color: '#ff6348',
    price: 7,
    desc: '攻击附带灼烧，让敌人持续掉血。',
  },
  rapid_shield: {
    id: 'rapid_shield',
    name: '极速回盾核',
    icon: '🛡️',
    color: '#74b9ff',
    price: 7,
    desc: '击败敌人大幅缩短护盾回充等待。',
  },
  jump_pulse: {
    id: 'jump_pulse',
    name: '起跳脉冲核',
    icon: '◎',
    color: '#00f5d4',
    price: 8,
    desc: '每次起跳激起一圈微型震波，顺手清掉贴脸弹幕。',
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
