import type {
  RunState,
  StarCoreModDef,
  StarCoreModId,
  WeaponCategory,
  WeaponDef,
  WeaponFusionRecipe,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
  WeaponSynergyInfo,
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
    rarity: 'common',
    mpCost: 0,
    melee: true,
    damage: 26,
    fireInterval: 0.3,
    critChance: 0.14,
    range: 76,
    color: '#5cf2ff',
    desc: '零耗蓝高速弧斩，劈弹利落',
    jumpSynergy: '空中化为360°旋风斩',
    earlyDropWeight: 1.35,
  },
  quake_hammer: {
    id: 'quake_hammer',
    name: '震星重锤',
    category: 'melee',
    rarity: 'uncommon',
    mpCost: 0,
    melee: true,
    damage: 42,
    fireInterval: 0.6,
    critChance: 0.16,
    range: 82,
    color: '#74b9ff',
    desc: '零耗蓝重击，强击退可碎弹',
    jumpSynergy: '高空落地首击掀星面震波',
    earlyDropWeight: 1.3,
  },
  cyclone_ring: {
    id: 'cyclone_ring',
    name: '旋风星环',
    category: 'melee',
    rarity: 'uncommon',
    mpCost: 2,
    continuous: true,
    melee: true,
    damage: 16,
    fireInterval: 0.16,
    critChance: 0.12,
    range: 68,
    color: '#00f5d4',
    desc: '按住环身旋转，护体清弹',
    jumpSynergy: '起跳转速翻倍并缓降',
  },
  recoil_shield_blade: {
    id: 'recoil_shield_blade',
    name: '反冲盾刃',
    category: 'melee',
    rarity: 'rare',
    mpCost: 2,
    melee: true,
    damage: 32,
    fireInterval: 0.36,
    critChance: 0.16,
    range: 82,
    color: '#74b9ff',
    desc: '光盾宽斩，劈中敌弹反弹伤敌',
    jumpSynergy: '空中劈弹可借力上弹',
  },
  star_katana: {
    id: 'star_katana',
    name: '斩星太刀',
    category: 'melee',
    rarity: 'epic',
    mpCost: 4,
    melee: true,
    damage: 48,
    fireInterval: 0.44,
    critChance: 0.26,
    range: 92,
    color: '#48f5ff',
    desc: '穿透月牙剑气，一路劈弹',
    jumpSynergy: '换星首刀双倍宽必暴',
  },

  // ===== B. 速射 / 步枪与弓弩系 (5) =====
  pulse_blaster: {
    id: 'pulse_blaster',
    name: '脉冲射线',
    category: 'rapid',
    rarity: 'common',
    mpCost: 2,
    damage: 14,
    fireInterval: 0.24,
    critChance: 0.1,
    range: 410,
    color: '#5cf2ff',
    desc: '轻快连射弧光弹，顺引力绕星追敌',
    jumpSynergy: '滞空射速 +25%',
  },
  twin_pulse_rifle: {
    id: 'twin_pulse_rifle',
    name: '双联星脉步枪',
    category: 'rapid',
    rarity: 'uncommon',
    mpCost: 2,
    damage: 11,
    fireInterval: 0.22,
    critChance: 0.15,
    range: 420,
    color: '#00f5d4',
    desc: '双管高速弧射，顺星轨夹击背敌',
    jumpSynergy: '滞空暴击率翻倍',
  },
  recoil_crossbow: {
    id: 'recoil_crossbow',
    name: '反冲猎弩',
    category: 'rapid',
    rarity: 'common',
    mpCost: 2,
    damage: 24,
    fireInterval: 0.38,
    critChance: 0.28,
    range: 460,
    color: '#a8f9ff',
    desc: '高速暴击弧箭，掠星折射绕背',
    jumpSynergy: '空中开火微后坐调落点',
  },
  stardust_gatling: {
    id: 'stardust_gatling',
    name: '星尘加特林',
    category: 'rapid',
    rarity: 'rare',
    mpCost: 2,
    damage: 12,
    fireInterval: 0.18,
    critChance: 0.1,
    range: 430,
    color: '#81ecec',
    desc: '越转越快，弧形弹雨沿星扫射',
    jumpSynergy: '起跳不断预热并缓降',
  },
  gravity_starbow: {
    id: 'gravity_starbow',
    name: '引力星弓',
    category: 'rapid',
    rarity: 'epic',
    mpCost: 4,
    damage: 40,
    fireInterval: 0.44,
    critChance: 0.26,
    range: 540,
    color: '#74b9ff',
    desc: '强穿透星箭，借引力绕背串敌',
    jumpSynergy: '换星1.5秒内分裂3支追踪矢',
  },

  // ===== C. 散弹 / 爆破系 (4) =====
  starburst_scatter: {
    id: 'starburst_scatter',
    name: '星陨霰弹',
    category: 'blast',
    rarity: 'common',
    mpCost: 2,
    damage: 11,
    fireInterval: 0.46,
    critChance: 0.12,
    range: 330,
    color: '#a8f9ff',
    desc: '3发星弧霰弹，掠星扫射近中敌',
    jumpSynergy: '空中开火强后坐飞跃远星',
  },
  firework_cannon: {
    id: 'firework_cannon',
    name: '礼花分裂炮',
    category: 'blast',
    rarity: 'rare',
    mpCost: 4,
    damage: 26,
    fireInterval: 0.58,
    critChance: 0.14,
    range: 450,
    color: '#48f5ff',
    desc: '高抛过星母弹，绽放6颗坠星爆弹',
    jumpSynergy: '滞空越高子爆弹越多',
  },
  core_flamethrower: {
    id: 'core_flamethrower',
    name: '星核喷火器',
    category: 'blast',
    rarity: 'uncommon',
    mpCost: 3,
    continuous: true,
    damage: 10,
    fireInterval: 0.11,
    critChance: 0.08,
    range: 235,
    color: '#00f5d4',
    desc: '贴星翻涌炽焰，持续灼烧',
    jumpSynergy: '空中反喷化身喷气滑翔',
  },
  pulse_rocket: {
    id: 'pulse_rocket',
    name: '脉冲火箭筒',
    category: 'blast',
    rarity: 'epic',
    mpCost: 6,
    damage: 52,
    fireInterval: 0.7,
    critChance: 0.18,
    range: 510,
    color: '#74b9ff',
    desc: '弧线制导重火箭，越星大范围爆破',
    jumpSynergy: '空中开火触发火箭跳',
  },

  // ===== D. 激光 / 电弧与轨炮系 (4) =====
  arc_zapper: {
    id: 'arc_zapper',
    name: '链式电弧',
    category: 'laser',
    rarity: 'uncommon',
    mpCost: 2,
    damage: 16,
    fireInterval: 0.37,
    critChance: 0.12,
    range: 310,
    color: '#74b9ff',
    desc: '穿星锁敌闪电，跳链2次',
    jumpSynergy: '换星首击多跳1次并麻痹',
  },
  prism_cannon: {
    id: 'prism_cannon',
    name: '星际棱镜炮',
    category: 'laser',
    rarity: 'rare',
    mpCost: 4,
    damage: 23,
    fireInterval: 0.42,
    critChance: 0.18,
    range: 450,
    color: '#a8f9ff',
    desc: '智能绕星折光束，折射无视前盾',
    jumpSynergy: '滞空开火多折射1次',
  },
  plasma_beam: {
    id: 'plasma_beam',
    name: '聚能电浆射线',
    category: 'laser',
    rarity: 'epic',
    mpCost: 4,
    continuous: true,
    damage: 12,
    fireInterval: 0.15,
    critChance: 0.14,
    range: 420,
    color: '#81ecec',
    desc: '引力折弯电浆束，绕星锁敌越烧越痛',
    jumpSynergy: '换星保层数且立刻升档',
  },
  orbital_railgun: {
    id: 'orbital_railgun',
    name: '轨道电磁炮',
    category: 'laser',
    rarity: 'legendary',
    mpCost: 9,
    damage: 64,
    fireInterval: 0.86,
    critChance: 0.24,
    range: 740,
    color: '#5cf2ff',
    desc: '蓄力贯星重炮，穿透2敌',
    jumpSynergy: '滞空蓄力时间减半',
  },

  // ===== E. 引力 / 轨道特殊系 (6) =====
  orbit_glaive: {
    id: 'orbit_glaive',
    name: '引力回旋刃',
    category: 'gravity',
    rarity: 'rare',
    mpCost: 2,
    damage: 22,
    fireInterval: 0.37,
    critChance: 0.15,
    range: 330,
    color: '#48f5ff',
    desc: '贴星回旋飞刃，专切星背敌人',
    jumpSynergy: '空中投掷多1枚小刃',
  },
  orbit_rivet: {
    id: 'orbit_rivet',
    name: '轨道铆钉枪',
    category: 'gravity',
    rarity: 'common',
    mpCost: 2,
    damage: 17,
    fireInterval: 0.3,
    critChance: 0.12,
    range: 310,
    color: '#74b9ff',
    desc: '重引力磁钉，沿星面绕后追敌',
    jumpSynergy: '起跳脚下留减速磁雷',
  },
  stardust_staff: {
    id: 'stardust_staff',
    name: '星尘法杖',
    category: 'gravity',
    rarity: 'uncommon',
    mpCost: 2,
    damage: 20,
    fireInterval: 0.34,
    critChance: 0.13,
    range: 350,
    color: '#a8f9ff',
    desc: '弧线追踪法球，绕星打击背面',
    jumpSynergy: '换星首击裂为3发法球',
  },
  satellite_gun: {
    id: 'satellite_gun',
    name: '行星卫星枪',
    category: 'gravity',
    rarity: 'epic',
    mpCost: 4,
    damage: 24,
    fireInterval: 0.42,
    critChance: 0.15,
    range: 320,
    color: '#5cf2ff',
    desc: '放飞最多6颗卫星，点射挡弹',
    jumpSynergy: '换星时卫星跟随重新入轨',
  },
  magnet_chain: {
    id: 'magnet_chain',
    name: '引力磁链枪',
    category: 'gravity',
    rarity: 'legendary',
    mpCost: 4,
    continuous: true,
    damage: 18,
    fireInterval: 0.16,
    critChance: 0.16,
    range: 365,
    color: '#00f5d4',
    desc: '磁链锁敌持续电击并溅射',
    jumpSynergy: '空中锁敌可借力牵引跨星',
  },
  micro_blackhole: {
    id: 'micro_blackhole',
    name: '微型黑洞炮',
    category: 'gravity',
    rarity: 'legendary',
    mpCost: 9,
    damage: 72,
    fireInterval: 0.9,
    critChance: 0.22,
    range: 380,
    color: '#81ecec',
    desc: '抛奇点吸怪吞弹，坍缩引爆',
    jumpSynergy: '换星引爆黑洞，伤害1.5倍',
  },

  // ===== F. 隐藏传说融合神武 (5 · 仅限星穹锻造炉融合!) =====
  star_ring_blade: {
    id: 'star_ring_blade',
    name: '星环断界刃',
    category: 'melee',
    rarity: 'legendary',
    isFusion: true,
    mpCost: 3,
    melee: true,
    damage: 58,
    fireInterval: 0.36,
    critChance: 0.3,
    range: 108,
    color: '#ffd166',
    desc: '【融合神武】广域劈弹斩+双绕星巨月刃',
    jumpSynergy: '换星首斩必暴并多甩1枚断界环',
  },
  corona_inferno: {
    id: 'corona_inferno',
    name: '日冕炼狱炮',
    category: 'blast',
    rarity: 'legendary',
    isFusion: true,
    continuous: true,
    mpCost: 4,
    damage: 18,
    fireInterval: 0.11,
    critChance: 0.18,
    range: 320,
    color: '#ff9f43',
    desc: '【融合神武】绕星炽焰洪流+每4跳齐射追踪日冕弹',
    jumpSynergy: '空中持续喷射缓降并增幅爆破',
  },
  thunder_kaleidoscope: {
    id: 'thunder_kaleidoscope',
    name: '雷光万花筒',
    category: 'laser',
    rarity: 'legendary',
    isFusion: true,
    mpCost: 4,
    damage: 34,
    fireInterval: 0.34,
    critChance: 0.24,
    range: 520,
    color: '#5cf2ff',
    desc: '【融合神武】绕星多折棱镜光束，折射点爆连锁雷弧',
    jumpSynergy: '滞空折射与跳链次数各+1',
  },
  astral_orrery: {
    id: 'astral_orrery',
    name: '星神仪轨',
    category: 'gravity',
    rarity: 'legendary',
    isFusion: true,
    mpCost: 3,
    damage: 30,
    fireInterval: 0.3,
    critChance: 0.2,
    range: 420,
    color: '#c77dff',
    desc: '【融合神武】双发追踪奥术星球+自动列阵环星卫星',
    jumpSynergy: '换星首击裂出4发追踪星球',
  },
  starbane_railbow: {
    id: 'starbane_railbow',
    name: '弑星贯日弓',
    category: 'rapid',
    rarity: 'legendary',
    isFusion: true,
    mpCost: 6,
    damage: 56,
    fireInterval: 0.56,
    critChance: 0.32,
    range: 720,
    color: '#ff70e0',
    desc: '【融合神武】贯星电磁重光+3支绕星穿透星矢齐发',
    jumpSynergy: '滞空开火射速大增且星矢必暴',
  },
};

export const ALL_WEAPON_IDS: WeaponId[] = Object.keys(WEAPONS) as WeaponId[];
export const DROP_WEAPON_IDS: WeaponId[] = ALL_WEAPON_IDS.filter((id) => !WEAPONS[id].isFusion);

export const WEAPON_FUSION_RECIPES: WeaponFusionRecipe[] = [
  {
    id: 'fuse_star_ring_blade',
    ingredientA: 'star_katana',
    ingredientB: 'orbit_glaive',
    result: 'star_ring_blade',
    name: '星环断界刃',
    desc: '斩星太刀 + 引力回旋刃 → 巨型劈弹双月环',
  },
  {
    id: 'fuse_corona_inferno',
    ingredientA: 'core_flamethrower',
    ingredientB: 'pulse_rocket',
    result: 'corona_inferno',
    name: '日冕炼狱炮',
    desc: '星核喷火器 + 脉冲火箭筒 → 炽焰追踪日冕弹',
  },
  {
    id: 'fuse_thunder_kaleidoscope',
    ingredientA: 'arc_zapper',
    ingredientB: 'prism_cannon',
    result: 'thunder_kaleidoscope',
    name: '雷光万花筒',
    desc: '链式电弧 + 星际棱镜炮 → 折光爆雷万花筒',
  },
  {
    id: 'fuse_astral_orrery',
    ingredientA: 'stardust_staff',
    ingredientB: 'satellite_gun',
    result: 'astral_orrery',
    name: '星神仪轨',
    desc: '星尘法杖 + 行星卫星枪 → 奥术星轨卫星阵',
  },
  {
    id: 'fuse_starbane_railbow',
    ingredientA: 'gravity_starbow',
    ingredientB: 'orbital_railgun',
    result: 'starbane_railbow',
    name: '弑星贯日弓',
    desc: '引力星弓 + 轨道电磁炮 → 贯星电磁星矢齐发',
  },
];

export function findMatchingFusionRecipe(weapons: WeaponInstance[]): WeaponFusionRecipe | null {
  if (weapons.length < 2) return null;
  const ids = new Set(weapons.map((w) => w.weaponId));
  for (const r of WEAPON_FUSION_RECIPES) {
    if (ids.has(r.ingredientA) && ids.has(r.ingredientB)) {
      return r;
    }
  }
  return null;
}

export function getFusionHintsForWeapon(weaponId: WeaponId): WeaponFusionRecipe[] {
  return WEAPON_FUSION_RECIPES.filter(
    (r) => r.ingredientA === weaponId || r.ingredientB === weaponId
  );
}

const SAME_CATEGORY_RESONANCE: Record<
  WeaponCategory,
  { name: string; desc: string; color: string }
> = {
  melee: {
    name: '剑意共振',
    desc: '挥砍额外放出绕星剑气，劈弹回蓝翻倍',
    color: '#48f5ff',
  },
  rapid: {
    name: '弹幕交响',
    desc: '每射4发副手自动协射1发追踪弧弹',
    color: '#2ed573',
  },
  blast: {
    name: '连锁殉爆',
    desc: '击杀触发二次范围殉爆并清周围敌弹',
    color: '#ff9f43',
  },
  laser: {
    name: '棱镜谐振',
    desc: '命中后向邻近敌怪额外折射1道副光束',
    color: '#74b9ff',
  },
  gravity: {
    name: '星轨万象',
    desc: '引力弹道与召唤物伤+22%、追踪强化',
    color: '#c77dff',
  },
};

export function getActiveWeaponSynergy(weapons: WeaponInstance[]): WeaponSynergyInfo {
  if (weapons.length < 2) {
    return { kind: 'none', name: '', desc: '', color: '#95a5a6' };
  }
  const cat0 = WEAPONS[weapons[0].weaponId].category;
  const cat1 = WEAPONS[weapons[1].weaponId].category;
  if (cat0 === cat1) {
    const meta = SAME_CATEGORY_RESONANCE[cat0];
    return {
      kind: 'resonance',
      name: meta.name,
      desc: meta.desc,
      color: meta.color,
      category: cat0,
    };
  }
  return {
    kind: 'cross',
    name: '拔刀连携',
    desc: '切武触发登场爆发技(3.5s CD)，灼烧/控场可触发元素引爆',
    color: '#ffd166',
  };
}

export const STAR_CORE_MODS: Record<StarCoreModId, StarCoreModDef> = {
  parry_mana: {
    id: 'parry_mana',
    name: '劈弹回能核',
    icon: '💧',
    color: '#54a0ff',
    price: 7,
    desc: '近战劈碎敌弹，每枚回4蓝',
  },
  orbit_wrap: {
    id: 'orbit_wrap',
    name: '轨道环绕核',
    icon: '🪐',
    color: '#48dbfb',
    price: 8,
    desc: '弹道末端绕星公转2秒',
  },
  jet_recoil: {
    id: 'jet_recoil',
    name: '喷气助推核',
    icon: '🚀',
    color: '#ff9f43',
    price: 7,
    desc: '空中开火自带后坐推力',
  },
  planet_overload: {
    id: 'planet_overload',
    name: '跨星超载核',
    icon: '⚡',
    color: '#ffd166',
    price: 9,
    desc: '换星首击伤害+80%必暴',
  },
  split_stardust: {
    id: 'split_stardust',
    name: '分裂星尘核',
    icon: '✦',
    color: '#ff9ff3',
    price: 9,
    desc: '命中或消散裂出2颗追踪星尘',
  },
  lightweight: {
    id: 'lightweight',
    name: '轻量化核',
    icon: '🪶',
    color: '#55efc4',
    price: 8,
    desc: '耗蓝-1，攻速与挥速+15%',
  },
  pierce_prism: {
    id: 'pierce_prism',
    name: '穿透棱镜核',
    icon: '➤',
    color: '#ff6b81',
    price: 8,
    desc: '弹道穿透+1，近战范围+30%',
  },
  ember_burn: {
    id: 'ember_burn',
    name: '炽热余烬核',
    icon: '🔥',
    color: '#ff6348',
    price: 7,
    desc: '攻击附带持续灼烧伤害',
  },
  rapid_shield: {
    id: 'rapid_shield',
    name: '极速回盾核',
    icon: '🛡️',
    color: '#74b9ff',
    price: 7,
    desc: '击杀大幅缩短回盾等待',
  },
  jump_pulse: {
    id: 'jump_pulse',
    name: '起跳脉冲核',
    icon: '◎',
    color: '#00f5d4',
    price: 8,
    desc: '起跳激起微型震波清贴脸弹',
  },
};

export const ALL_STAR_CORE_MOD_IDS: StarCoreModId[] = Object.keys(STAR_CORE_MODS) as StarCoreModId[];

export function getForgeReforgeCost(count: number): number {
  let cost = 5;
  let step = 3;
  const n = Math.max(0, Math.floor(count));
  for (let i = 0; i < n; i++) {
    cost += step;
    step += 3 + i;
  }
  return cost;
}

export function getWeaponDef(id: WeaponId): WeaponDef {
  return WEAPONS[id];
}

export function createWeaponInstance(
  uid: number,
  weaponId: WeaponId,
  mods: StarCoreModId[] = []
): WeaponInstance {
  return {
    uid,
    weaponId,
    rarity: WEAPONS[weaponId].rarity,
    mods: [...mods],
  };
}

export function getEffectiveMpCost(inst: WeaponInstance): number {
  const def = WEAPONS[inst.weaponId];
  const discount = inst.mods.filter((m) => m === 'lightweight').length;
  return Math.max(0, def.mpCost - discount);
}

export function getWeaponDamage(inst: WeaponInstance): number {
  const def = WEAPONS[inst.weaponId];
  const rarity = def.rarity;
  return Math.round(def.damage * RARITY_META[rarity].dmgMult);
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
  const rarity = def.rarity;
  const rarityCrit = RARITY_META[rarity].critBonus;
  const runCrit = run ? run.mods.critChance : 0;
  return Math.min(0.95, def.critChance + rarityCrit + runCrit);
}

export function getWeaponSellPrice(inst: WeaponInstance): number {
  const def = WEAPONS[inst.weaponId];
  const rarity = def.rarity;
  const base = Math.round(RARITY_META[rarity].basePrice * 0.6);
  const modBonus = inst.mods.reduce((acc, m) => acc + Math.round(STAR_CORE_MODS[m].price * 0.55), 0);
  return Math.max(5, base + modBonus);
}

/**
 * Depth-gated rarity roll (controls drop probability of each fixed-rarity weapon tier):
 * Sector 0: mostly Common / Uncommon; Rare can appear (especially with rarityBoost).
 * Sector 1: Common / Uncommon / Rare + small Epic chance.
 * Sector 2: Strong Rare & Epic + Legendary unlocked.
 * Sector 3 (Void Abyss): Uncommon / Rare / high Epic & Legendary.
 */
function rollDepthRarity(
  sectorIndex: number,
  rarityBoost: number,
  rng: () => number
): WeaponRarity {
  const s = Math.max(0, Math.min(3, sectorIndex));
  const b = Math.max(0, Math.min(1, rarityBoost));

  const table: Record<WeaponRarity, number>[] = [
    // Sector 0: Common & Uncommon dominate; Rare unlocks cleanly with rarityBoost (tiny base chance)
    { common: 0.72 - b * 0.24, uncommon: 0.25 + b * 0.1, rare: 0.03 + b * 0.18, epic: 0, legendary: 0 },
    // Sector 1: Unlocks Epic; strong Uncommon & Rare
    { common: 0.3 - b * 0.14, uncommon: 0.42 - b * 0.04, rare: 0.24 + b * 0.1, epic: 0.04 + b * 0.08, legendary: 0 },
    // Sector 2: Strong Rare & Epic; Legendary unlocked
    { common: 0.1 - b * 0.08, uncommon: 0.26 - b * 0.08, rare: 0.38, epic: 0.22 + b * 0.1, legendary: 0.04 + b * 0.06 },
    // Sector 3 (Void Abyss): No Common; high Epic & Legendary
    { common: 0, uncommon: 0.14 - b * 0.08, rare: 0.34 - b * 0.06, epic: 0.36 + b * 0.04, legendary: 0.16 + b * 0.12 },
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
  // 1. Roll target rarity tier strictly by sector depth & boost
  const targetRarity = rollDepthRarity(sectorIndex, rarityBoost, rng);
  const targetIdx = RARITY_ORDER.indexOf(targetRarity);

  // 2. Pick a weapon whose canonical fixed rarity matches targetRarity (exclude hidden fusion weapons!)
  let pool = DROP_WEAPON_IDS.filter(
    (id) => !excludeIds.includes(id) && WEAPONS[id].rarity === targetRarity
  );

  // 3. If that exact tier is completely exhausted by excludeIds, expand cleanly to nearest tier
  if (pool.length === 0) {
    for (let dist = 1; dist < RARITY_ORDER.length && pool.length === 0; dist++) {
      const nearestTiers: WeaponRarity[] = [];
      if (targetIdx - dist >= 0) nearestTiers.push(RARITY_ORDER[targetIdx - dist]);
      if (targetIdx + dist < RARITY_ORDER.length) nearestTiers.push(RARITY_ORDER[targetIdx + dist]);
      pool = DROP_WEAPON_IDS.filter(
        (id) => !excludeIds.includes(id) && nearestTiers.includes(WEAPONS[id].rarity)
      );
    }
  }

  // Final safety fallback if all 24 droppable weapons were excluded
  if (pool.length === 0) {
    pool = DROP_WEAPON_IDS.filter((id) => WEAPONS[id].rarity === targetRarity);
  }
  if (pool.length === 0) {
    pool = DROP_WEAPON_IDS;
  }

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

  // Pre-installed Star Core Mod only appears from Sector 1+ on Rare+ drops
  const canonicalIdx = RARITY_ORDER.indexOf(WEAPONS[chosen].rarity);
  const mods: StarCoreModId[] = [];
  if (sectorIndex >= 1 && canonicalIdx >= 2 && rng() < 0.14 + sectorIndex * 0.08) {
    mods.push(ALL_STAR_CORE_MOD_IDS[Math.floor(rng() * ALL_STAR_CORE_MOD_IDS.length)]);
  }

  return createWeaponInstance(uid, chosen, mods);
}

/**
 * Rolls strictly from the canonical 'epic' / 'legendary' weapon pool
 * (used by Sacrifice 'forge_epic_weapon' and high-tier rewards).
 */
export function rollHighRarityWeaponInstance(
  uid: number,
  sectorIndex: number,
  excludeIds: WeaponId[] = [],
  rng: () => number = Math.random
): WeaponInstance {
  const s = Math.max(0, Math.min(3, sectorIndex));
  const legendaryChance = 0.22 + s * 0.08;
  const primaryTier: WeaponRarity = rng() < legendaryChance ? 'legendary' : 'epic';
  const secondaryTier: WeaponRarity = primaryTier === 'legendary' ? 'epic' : 'legendary';

  let pool = DROP_WEAPON_IDS.filter(
    (id) => !excludeIds.includes(id) && WEAPONS[id].rarity === primaryTier
  );
  if (pool.length === 0) {
    pool = DROP_WEAPON_IDS.filter(
      (id) => !excludeIds.includes(id) && WEAPONS[id].rarity === secondaryTier
    );
  }
  if (pool.length === 0) {
    pool = DROP_WEAPON_IDS.filter(
      (id) => WEAPONS[id].rarity === 'epic' || WEAPONS[id].rarity === 'legendary'
    );
  }

  const chosen: WeaponId = pool[Math.floor(rng() * pool.length)] ?? 'star_katana';
  const mods: StarCoreModId[] = [];
  if (rng() < 0.25 + s * 0.12) {
    mods.push(ALL_STAR_CORE_MOD_IDS[Math.floor(rng() * ALL_STAR_CORE_MOD_IDS.length)]);
  }

  return createWeaponInstance(uid, chosen, mods);
}
