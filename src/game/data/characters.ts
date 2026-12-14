import type { CharacterDef, CharacterId, GameDifficulty } from '../types';

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'flare',
    name: '耀斑灵',
    title: '星焰法师',
    accentColor: '#c77dff',
    eyeColor: '#ffeaa7',
    maxHp: 5,
    maxShield: 6,
    maxMp: 155,
    moveSpeed: 250,
    jumpForce: 570,
    weaponId: 'stardust_staff',
    tacticalSkillId: 'supernova_blast',
    tacticalSkillName: '超新星引爆',
    tacticalSkillCooldown: 6.5,
    tacticalSkillDesc: '蓄能引爆超新星，高伤清弹并易伤',
    passiveName: '星辉潮汐',
    passiveDesc: '每耗25蓝召唤追踪陨星',
  },
  {
    id: 'zephyr',
    name: '流风',
    title: '星风游侠',
    accentColor: '#48f5ff',
    eyeColor: '#fff8d6',
    maxHp: 5,
    maxShield: 5,
    maxMp: 140,
    moveSpeed: 266,
    jumpForce: 572,
    weaponId: 'recoil_crossbow',
    tacticalSkillId: 'phase_evade',
    tacticalSkillName: '星闪突袭',
    tacticalSkillCooldown: 2.6,
    tacticalSkillDesc: '朝行进方向无敌闪避，穿过攻击获强化',
    passiveName: '猎风追影',
    passiveDesc: '闪避成功下3击必暴+85%伤，减1秒冷却',
  },
  {
    id: 'blade',
    name: '刃舞影',
    title: '疾刃刺客',
    accentColor: '#ff5e7e',
    eyeColor: '#ffeaa7',
    maxHp: 6,
    maxShield: 5,
    maxMp: 135,
    moveSpeed: 282,
    jumpForce: 582,
    weaponId: 'orbit_glaive',
    tacticalSkillId: 'phantom_slash',
    tacticalSkillName: '幻影环斩',
    tacticalSkillCooldown: 4.8,
    tacticalSkillDesc: '360°环形刀阵，横扫敌人并劈弹',
    passiveName: '影步收割',
    passiveDesc: '击杀回1盾，并减技能1.2秒冷却',
  },
  {
    id: 'chrono',
    name: '时序偶',
    title: '时停学者',
    accentColor: '#ffd166',
    eyeColor: '#ffffff',
    maxHp: 5,
    maxShield: 6,
    maxMp: 175,
    moveSpeed: 248,
    jumpForce: 566,
    weaponId: 'starburst_scatter',
    tacticalSkillId: 'chrono_field',
    tacticalSkillName: '时空缓滞',
    tacticalSkillCooldown: 7.5,
    tacticalSkillDesc: '敌弹与碎星减速3.6秒，自身提速',
    passiveName: '时间褶皱',
    passiveDesc: '破盾时自动触发1.2秒全局减速',
  },
  {
    id: 'volt',
    name: '铁核',
    title: '护盾先锋',
    accentColor: '#a29bfe',
    eyeColor: '#74f2ff',
    maxHp: 1,
    maxShield: 10,
    maxMp: 170,
    moveSpeed: 236,
    jumpForce: 556,
    weaponId: 'arc_zapper',
    tacticalSkillId: 'aegis_overdrive',
    tacticalSkillName: '过载护盾',
    tacticalSkillCooldown: 6.5,
    tacticalSkillDesc: '展开5秒护盾，结束时引爆电磁波',
    passiveName: '静电蓄容',
    passiveDesc: '脱战1.8秒回盾，下击附强力电伤',
  },
  {
    id: 'singularity',
    name: '奇点匠',
    title: '奇点工匠',
    accentColor: '#ff9f43',
    eyeColor: '#fff5e6',
    maxHp: 5,
    maxShield: 5,
    maxMp: 150,
    moveSpeed: 244,
    jumpForce: 564,
    weaponId: 'orbit_rivet',
    tacticalSkillId: 'singularity_beacon',
    tacticalSkillName: '奇点信标',
    tacticalSkillCooldown: 7.0,
    tacticalSkillDesc: '放6秒大范围引力信标，吸弹并群电',
    passiveName: '跃星工坊',
    passiveDesc: '落上新星或放技能生成护盾浮游球(上限2)，受击消耗1颗削弱该次伤害',
  },
  {
    id: 'stareye',
    name: '星瞳',
    title: '星轨射手',
    accentColor: '#00f5d4',
    eyeColor: '#ffffff',
    maxHp: 5,
    maxShield: 5,
    maxMp: 145,
    moveSpeed: 262,
    jumpForce: 574,
    weaponId: 'twin_pulse_rifle',
    tacticalSkillId: 'wingman_salvo',
    tacticalSkillName: '僚机齐射',
    tacticalSkillCooldown: 7.5,
    tacticalSkillDesc: '召2架浮游炮4秒，同步齐射当前武器',
    passiveName: '腾空校准',
    passiveDesc: '滞空/换星攻速+25%，每4发必暴穿透',
  },
];

export function getCharacter(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export interface EffectiveCharacterStats {
  maxHp: number;
  maxShield: number;
  maxMp: number;
  damageMult: number;
  cooldownMult: number;
  shieldRegenSpeedMult: number;
  tacticalSkillCooldown: number;
  isHellPenalty: boolean;
}

/**
 * Computes effective starting character stats for the selected difficulty.
 * In Hell mode (`hell`), characters suffer reduced HP/Shield/MP, -10% base attack,
 * +15% skill cooldown, and -20% shield regen speed while preserving jump/move physics.
 */
export function getEffectiveCharacterStats(
  char: CharacterDef,
  difficulty: GameDifficulty = 'normal'
): EffectiveCharacterStats {
  if (difficulty !== 'hell') {
    return {
      maxHp: char.maxHp,
      maxShield: char.maxShield,
      maxMp: char.maxMp,
      damageMult: 1,
      cooldownMult: 1,
      shieldRegenSpeedMult: 1,
      tacticalSkillCooldown: char.tacticalSkillCooldown,
      isHellPenalty: false,
    };
  }

  // Glass-HP shield tanks (like Volt 1 HP / 10 Shield) keep 1 HP and lose 3 Shield instead of increasing HP!
  const isGlassHp = char.maxHp <= 1;
  const maxHp = isGlassHp ? 1 : Math.max(3, char.maxHp - 1);
  const maxShield = isGlassHp ? Math.max(4, char.maxShield - 3) : Math.max(3, char.maxShield - 2);
  const maxMp = Math.max(90, char.maxMp - 35);
  const cooldownMult = 1.15;

  return {
    maxHp,
    maxShield,
    maxMp,
    damageMult: 0.9,
    cooldownMult,
    shieldRegenSpeedMult: 0.8,
    tacticalSkillCooldown: Number((char.tacticalSkillCooldown * cooldownMult).toFixed(1)),
    isHellPenalty: true,
  };
}
