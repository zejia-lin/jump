import type {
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
  { label: string; color: string; dmgMult: number; basePrice: number; reforgeCost: number }
> = {
  common: { label: '普通', color: '#dfe6e9', dmgMult: 1.0, basePrice: 14, reforgeCost: 14 },
  uncommon: { label: '精良', color: '#2ed573', dmgMult: 1.2, basePrice: 22, reforgeCost: 22 },
  rare: { label: '稀有', color: '#48dbfb', dmgMult: 1.42, basePrice: 32, reforgeCost: 34 },
  epic: { label: '史诗', color: '#c77dff', dmgMult: 1.7, basePrice: 46, reforgeCost: 50 },
  legendary: { label: '传说', color: '#ff9f43', dmgMult: 2.05, basePrice: 64, reforgeCost: 0 },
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
    damage: 24,
    fireInterval: 0.3,
    range: 74,
    color: '#5cf2ff',
    desc: '快速前方弧形斩击，清弹极顺手。',
    jumpSynergy: '空中挥砍变为 360° 旋风斩',
    earlyDropWeight: 2.6,
  },
  quake_hammer: {
    id: 'quake_hammer',
    name: '震星重锤',
    category: 'melee',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 0,
    melee: true,
    damage: 38,
    fireInterval: 0.62,
    range: 78,
    color: '#ff9f43',
    desc: '高伤重挥 + 强击退，可破正面盾防并劈碎弹幕。',
    jumpSynergy: '滞空越高，落地首击沿星扩散的双侧冲击波越远越痛',
    earlyDropWeight: 2.4,
  },
  cyclone_ring: {
    id: 'cyclone_ring',
    name: '旋风星环',
    category: 'melee',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 1,
    continuous: true,
    melee: true,
    damage: 14,
    fireInterval: 0.16,
    range: 64,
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
    damage: 28,
    fireInterval: 0.36,
    range: 80,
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
    mpCost: 3,
    melee: true,
    damage: 42,
    fireInterval: 0.45,
    range: 88,
    color: '#ff4757',
    desc: '挥出超远穿透月牙剑气，沿途一路劈碎所有弹幕。',
    jumpSynergy: '换星落地首刀变为双倍宽「赤红居合月牙」必暴击',
  },

  // ===== B. 速射 / 步枪与弓弩系 (5) =====
  pulse_blaster: {
    id: 'pulse_blaster',
    name: '脉冲射线',
    category: 'rapid',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 0,
    damage: 14,
    fireInterval: 0.21,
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
    mpCost: 0,
    damage: 10,
    fireInterval: 0.19,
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
    mpCost: 0,
    damage: 24,
    fireInterval: 0.36,
    range: 480,
    color: '#ffeaa7',
    desc: '高速精准弩箭，自带高暴击伤害。',
    jumpSynergy: '空中开火自带轻柔向后反推力，方便滞空微调落点',
    earlyDropWeight: 2.3,
  },
  stardust_gatling: {
    id: 'stardust_gatling',
    name: '星尘加特林',
    category: 'rapid',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 2,
    damage: 11,
    fireInterval: 0.17,
    range: 440,
    color: '#fdcb6e',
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
    damage: 38,
    fireInterval: 0.44,
    range: 520,
    color: '#a29bfe',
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
    mpCost: 0,
    damage: 11,
    fireInterval: 0.44,
    range: 340,
    color: '#ffd166',
    desc: '3 发扇形星尘弹，近中距离爆发极强。',
    jumpSynergy: '空中开火产生明显反冲推射，可借后坐力跨远星',
  },
  firework_cannon: {
    id: 'firework_cannon',
    name: '礼花分裂炮',
    category: 'blast',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 3,
    damage: 24,
    fireInterval: 0.58,
    range: 460,
    color: '#ff6b81',
    desc: '发射母弹炸裂成 6 颗受星球引力下落的子爆弹雨。',
    jumpSynergy: '滞空越高发射，炸裂出的子爆弹越多（最多 +4 颗）',
  },
  core_flamethrower: {
    id: 'core_flamethrower',
    name: '星核喷火器',
    category: 'blast',
    minRarity: 'uncommon',
    maxRarity: 'rare',
    mpCost: 2,
    continuous: true,
    damage: 10,
    fireInterval: 0.1,
    range: 240,
    color: '#ff6348',
    desc: '喷出贴星表面蔓延的灼热星焰，叠加持续燃烧。',
    jumpSynergy: '空中反方向喷火提供持续喷气滑翔',
  },
  pulse_rocket: {
    id: 'pulse_rocket',
    name: '脉冲火箭筒',
    category: 'blast',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 5,
    damage: 52,
    fireInterval: 0.68,
    range: 520,
    color: '#ff4d6d',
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
    mpCost: 0,
    damage: 19,
    fireInterval: 0.36,
    range: 380,
    color: '#a29bfe',
    desc: '瞬发锁敌闪电，自动在周边敌人间连锁弹跳 3 次。',
    jumpSynergy: '换星落地首击额外多弹跳 2 次并短暂麻痹',
  },
  prism_cannon: {
    id: 'prism_cannon',
    name: '星际棱镜炮',
    category: 'laser',
    minRarity: 'uncommon',
    maxRarity: 'epic',
    mpCost: 3,
    damage: 28,
    fireInterval: 0.42,
    range: 460,
    color: '#74f2ff',
    desc: '瞬发细激光，打到星球表面按法线折射弹跳 3 次！',
    jumpSynergy: '滞空开火额外增加 +2 次星球折射次数',
  },
  plasma_beam: {
    id: 'plasma_beam',
    name: '聚能电浆射线',
    category: 'laser',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 2,
    continuous: true,
    damage: 12,
    fireInterval: 0.14,
    range: 430,
    color: '#ff9ff3',
    desc: '持续锁定光束，持续照射同一目标伤害层层递增。',
    jumpSynergy: '不断换星落地可保持递增层数不重置并立刻提档',
  },
  orbital_railgun: {
    id: 'orbital_railgun',
    name: '轨道电磁炮',
    category: 'laser',
    minRarity: 'epic',
    maxRarity: 'legendary',
    mpCost: 6,
    damage: 78,
    fireInterval: 0.65,
    range: 920,
    color: '#5cf2ff',
    desc: '地面短预热 0.35s 射出贯通全屏轨炮，穿透星球与护盾！',
    jumpSynergy: '滞空状态下跳过预热，瞬间打出满威轨炮',
  },

  // ===== E. 引力 / 轨道特殊系 (6) =====
  orbit_glaive: {
    id: 'orbit_glaive',
    name: '引力回旋刃',
    category: 'gravity',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 0,
    damage: 20,
    fireInterval: 0.38,
    range: 420,
    color: '#ff5e7e',
    desc: '强引力穿透飞刃，沿星球贴地大弧度飞旋。',
    jumpSynergy: '空中投掷额外多飞出 1 枚伴生小刃',
  },
  orbit_rivet: {
    id: 'orbit_rivet',
    name: '轨道铆钉枪',
    category: 'gravity',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 0,
    damage: 17,
    fireInterval: 0.3,
    range: 410,
    color: '#ff9f43',
    desc: '重引力磁钉，沿星球弧面绕后追击背面怪。',
    jumpSynergy: '每次起跳瞬间在脚下留一颗微型减速磁雷',
  },
  stardust_staff: {
    id: 'stardust_staff',
    name: '星尘法杖',
    category: 'gravity',
    minRarity: 'common',
    maxRarity: 'rare',
    mpCost: 0,
    damage: 18,
    fireInterval: 0.34,
    range: 440,
    color: '#c77dff',
    desc: '柔和弧线追踪星辉法球，自动锁定远近目标。',
    jumpSynergy: '每次换星落地首击自动分裂成 3 发法球',
  },
  satellite_gun: {
    id: 'satellite_gun',
    name: '行星卫星枪',
    category: 'gravity',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 3,
    damage: 24,
    fireInterval: 0.42,
    range: 380,
    color: '#48dbfb',
    desc: '发射能量球进入脚下星球低轨道公转（上限 6 颗，撞怪炸/挡弹）。',
    jumpSynergy: '跳去新星时，所有公转卫星呼啸跟随飞去新星重新入轨',
  },
  magnet_chain: {
    id: 'magnet_chain',
    name: '引力磁链枪',
    category: 'gravity',
    minRarity: 'rare',
    maxRarity: 'epic',
    mpCost: 3,
    continuous: true,
    damage: 14,
    fireInterval: 0.16,
    range: 440,
    color: '#00d2d3',
    desc: '磁能光链锁住目标持续电击伤害。',
    jumpSynergy: '空中命中远处敌人产生温和牵引力把你拉向目标（借怪跨星）',
  },
  micro_blackhole: {
    id: 'micro_blackhole',
    name: '微型黑洞炮',
    category: 'gravity',
    minRarity: 'legendary',
    maxRarity: 'legendary',
    mpCost: 8,
    damage: 64,
    fireInterval: 0.92,
    range: 520,
    color: '#c77dff',
    desc: '发射 2.5s 微型奇点，吸聚小怪与普通弹幕后坍缩引爆！',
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
    price: 18,
    desc: '近战劈碎子弹或击毁导弹，每枚立刻回复 +4 蓝量。',
  },
  orbit_wrap: {
    id: 'orbit_wrap',
    name: '轨道环绕核',
    icon: '🪐',
    color: '#48dbfb',
    price: 20,
    desc: '投射物飞到末端转为绕最近星球公转 2 秒，形成弹幕墙。',
  },
  jet_recoil: {
    id: 'jet_recoil',
    name: '喷气助推核',
    icon: '🚀',
    color: '#ff9f43',
    price: 18,
    desc: '赋予任意武器空中开火后坐反推力，轻松滞空跨星。',
  },
  planet_overload: {
    id: 'planet_overload',
    name: '跨星超载核',
    icon: '⚡',
    color: '#ffd166',
    price: 22,
    desc: '换星落地后的首击伤害 +80% 且必暴击。',
  },
  split_stardust: {
    id: 'split_stardust',
    name: '分裂星尘核',
    icon: '✦',
    color: '#ff9ff3',
    price: 22,
    desc: '攻击命中或消散时分裂出 2 颗小型追踪星尘。',
  },
  lightweight: {
    id: 'lightweight',
    name: '轻量化核',
    icon: '🪶',
    color: '#55efc4',
    price: 20,
    desc: '武器耗蓝 -1（最低降至 0 蓝），攻速/挥速 +15%。',
  },
  pierce_prism: {
    id: 'pierce_prism',
    name: '穿透棱镜核',
    icon: '➤',
    color: '#ff6b81',
    price: 20,
    desc: '子弹穿透 +1；近战武器则挥砍范围 +30%。',
  },
  ember_burn: {
    id: 'ember_burn',
    name: '炽热余烬核',
    icon: '🔥',
    color: '#ff6348',
    price: 18,
    desc: '攻击附带持续灼烧（携带炽辣粉时灼烧伤害翻倍）。',
  },
  rapid_shield: {
    id: 'rapid_shield',
    name: '极速回盾核',
    icon: '🛡️',
    color: '#74b9ff',
    price: 18,
    desc: '击杀敌人大幅缩短护盾回充等待时间。',
  },
  jump_pulse: {
    id: 'jump_pulse',
    name: '起跳脉冲核',
    icon: '◎',
    color: '#00f5d4',
    price: 20,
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

export function getWeaponSellPrice(inst: WeaponInstance): number {
  const base = Math.round(RARITY_META[inst.rarity].basePrice * 0.65);
  const modBonus = inst.mods.reduce((acc, m) => acc + Math.round(STAR_CORE_MODS[m].price * 0.55), 0);
  return Math.max(6, base + modBonus);
}

export function getNextRarity(rarity: WeaponRarity): WeaponRarity | null {
  const idx = RARITY_ORDER.indexOf(rarity);
  if (idx < 0 || idx >= RARITY_ORDER.length - 1) return null;
  return RARITY_ORDER[idx + 1];
}

export function rollWeaponInstance(
  uid: number,
  sectorIndex: number,
  rarityBoost = 0,
  excludeIds: WeaponId[] = [],
  rng: () => number = Math.random
): WeaponInstance {
  const pool = ALL_WEAPON_IDS.filter((id) => !excludeIds.includes(id));
  let totalW = 0;
  const weights = pool.map((id) => {
    const def = WEAPONS[id];
    let w = 1;
    if (sectorIndex === 0 && def.earlyDropWeight) w *= def.earlyDropWeight;
    if (def.minRarity === 'legendary' && sectorIndex === 0 && rarityBoost < 0.35) w *= 0.25;
    if (def.minRarity === 'epic' && sectorIndex === 0) w *= 0.55;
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
  const minIdx = RARITY_ORDER.indexOf(def.minRarity);
  const maxIdx = RARITY_ORDER.indexOf(def.maxRarity);
  const roll = rng() + sectorIndex * 0.16 + rarityBoost * 0.35;
  let targetIdx = minIdx;
  if (roll > 1.25) targetIdx = Math.min(maxIdx, minIdx + 3);
  else if (roll > 0.9) targetIdx = Math.min(maxIdx, minIdx + 2);
  else if (roll > 0.52) targetIdx = Math.min(maxIdx, minIdx + 1);
  targetIdx = Math.max(minIdx, Math.min(maxIdx, targetIdx));

  // Occasionally roll a pre-installed Star Core Mod on rare+ drops in later sectors
  const mods: StarCoreModId[] = [];
  if (targetIdx >= 2 && rng() < 0.22 + sectorIndex * 0.1) {
    mods.push(ALL_STAR_CORE_MOD_IDS[Math.floor(rng() * ALL_STAR_CORE_MOD_IDS.length)]);
  }

  return {
    uid,
    weaponId: chosen,
    rarity: RARITY_ORDER[targetIdx],
    mods,
  };
}
