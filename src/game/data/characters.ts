import type { CharacterDef, CharacterId, WeaponId } from '../types';

export const SHARED_DASH_NAME = '相位冲刺';
export const SHARED_DASH_COOLDOWN = 2.4;
export const SHARED_DASH_DESC = '共有位移技：沿当前行进方向高速突进，期间无敌并可穿越危险。';

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'pulse',
    name: '脉冲仔',
    title: '均衡游侠',
    accentColor: '#5cf2ff',
    eyeColor: '#ffffff',
    maxHp: 4,
    moveSpeed: 245,
    jumpForce: 455,
    weaponId: 'pulse_blaster',
    weaponName: '脉冲射线',
    weaponDesc: '高射速自动锁敌光弹，受星球引力轻微弯曲。',
    tacticalSkillId: 'gravity_nova',
    tacticalSkillName: '重力震荡',
    tacticalSkillCooldown: 5.5,
    tacticalSkillDesc: '释放大范围引力冲击波，重创周围敌人并震碎来袭弹幕。',
  },
  {
    id: 'blade',
    name: '刃舞影',
    title: '高机动刺客',
    accentColor: '#ff5e7e',
    eyeColor: '#ffeaa7',
    maxHp: 3,
    moveSpeed: 278,
    jumpForce: 472,
    weaponId: 'orbit_glaive',
    weaponName: '引力回旋刃',
    weaponDesc: '投掷受星球强引力弯曲的穿透飞刃，绕星清怪利器。',
    tacticalSkillId: 'phantom_slash',
    tacticalSkillName: '幻影环斩',
    tacticalSkillCooldown: 4.8,
    tacticalSkillDesc: '瞬间斩出 360° 能量刀阵，高额爆发并劈碎周围导弹。',
  },
  {
    id: 'chrono',
    name: '时序偶',
    title: '控场学者',
    accentColor: '#ffd166',
    eyeColor: '#ffffff',
    maxHp: 4,
    moveSpeed: 242,
    jumpForce: 458,
    weaponId: 'starburst_scatter',
    weaponName: '星陨霰弹',
    weaponDesc: '朝锁定目标倾泻 3 发扇形星尘弹，近中距离爆发极强。',
    tacticalSkillId: 'chrono_field',
    tacticalSkillName: '时空缓滞',
    tacticalSkillCooldown: 7.5,
    tacticalSkillDesc: '使敌人、导弹与碎裂星减速至 25% 持续 3.6 秒，并提升自身射速。',
  },
  {
    id: 'volt',
    name: '铁核',
    title: '护盾重装',
    accentColor: '#a29bfe',
    eyeColor: '#74f2ff',
    maxHp: 5,
    moveSpeed: 232,
    jumpForce: 448,
    weaponId: 'arc_zapper',
    weaponName: '链式电弧',
    weaponDesc: '瞬间释放锁敌闪电，并在附近敌人与炮台之间弹射连锁。',
    tacticalSkillId: 'aegis_overdrive',
    tacticalSkillName: '过载护盾',
    tacticalSkillCooldown: 6.5,
    tacticalSkillDesc: '展开 5 秒能量护盾抵挡一次伤害，破裂或结束时引爆电磁震荡波。',
  },
];

export const WEAPON_INFO: Record<WeaponId, { name: string; desc: string; color: string }> = {
  pulse_blaster: {
    name: '脉冲射线',
    desc: '均衡高射速，轻引力弯曲弹道',
    color: '#5cf2ff',
  },
  orbit_glaive: {
    name: '引力回旋刃',
    desc: '穿透飞刃，沿星球引力大弧度贴地飞旋',
    color: '#ff5e7e',
  },
  starburst_scatter: {
    name: '星陨霰弹',
    desc: '三连扇形散射，高爆发压制',
    color: '#ffd166',
  },
  arc_zapper: {
    name: '链式电弧',
    desc: '瞬发闪电，自动在周边敌人间连锁弹跳',
    color: '#a29bfe',
  },
};

export function getCharacter(id: CharacterId): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
