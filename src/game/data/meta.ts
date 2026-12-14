import type {
  AchievementDef,
  CosmicWeatherId,
  GameDifficulty,
  MutatorDef,
  MutatorId,
  RunState,
} from '../types';

export const MUTATORS: MutatorDef[] = [
  {
    id: 'all_clusters',
    icon: '✦',
    name: '星团狂潮',
    desc: '所有分支均绽放星系团，战利品更密集',
    color: '#c77dff',
  },
  {
    id: 'turbo_mana',
    icon: '⚡',
    name: '狂飙过载',
    desc: '全武器射速翻倍，但蓝耗翻倍',
    color: '#ff9f43',
  },
  {
    id: 'all_rotating',
    icon: '🌀',
    name: '全星弹弓',
    desc: '常规星球全数化为旋转弹弓星',
    color: '#48dbfb',
  },
  {
    id: 'auto_orbit_wrap',
    icon: '🪐',
    name: '星轨狂想',
    desc: '全武器自带轨道环绕，弹道末端公转',
    color: '#5cf2ff',
  },
  {
    id: 'double_chaos',
    icon: '🔥',
    name: '双倍狂潮',
    desc: '敌怪数量与金币掉落大幅提升',
    color: '#ff6b81',
  },
  {
    id: 'glass_cannon',
    icon: '💥',
    name: '玻璃大炮',
    desc: '全伤害+70%，但角色护盾上限-2',
    color: '#ffd166',
  },
];

const MUTATOR_MAP: Record<MutatorId, MutatorDef> = MUTATORS.reduce(
  (acc, mutator) => {
    acc[mutator.id] = mutator;
    return acc;
  },
  {} as Record<MutatorId, MutatorDef>,
);

export function getMutatorDef(id: MutatorId): MutatorDef {
  return MUTATOR_MAP[id] ?? MUTATORS[0];
}

function isSameMutatorSet(a: MutatorId[], b: MutatorId[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  for (const id of a) {
    if (!setB.has(id)) return false;
  }
  return true;
}

export function rollRandomMutators(count = 2, exclude?: MutatorId[]): MutatorId[] {
  const targetCount = Math.max(0, Math.min(Math.floor(count), MUTATORS.length));
  if (targetCount === 0) return [];

  const allIds: MutatorId[] = MUTATORS.map((m) => m.id);
  const excludeList = Array.isArray(exclude) ? exclude : [];
  const excludeSet = new Set<MutatorId>(excludeList);

  const shufflePick = (): MutatorId[] => {
    const pool = [...allIds];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, targetCount);
  };

  let picked = shufflePick();
  const canAvoid =
    excludeList.length > 0 &&
    targetCount < allIds.length &&
    (targetCount > 1 || excludeSet.size < allIds.length);

  if (canAvoid) {
    for (let attempt = 0; attempt < 16; attempt++) {
      const isDuplicate =
        targetCount === 1
          ? excludeSet.has(picked[0])
          : isSameMutatorSet(picked, excludeList);
      if (!isDuplicate) break;
      picked = shufflePick();
    }

    // Deterministic fallback if random shuffles somehow collided every time
    const stillDuplicate =
      targetCount === 1
        ? excludeSet.has(picked[0])
        : isSameMutatorSet(picked, excludeList);
    if (stillDuplicate) {
      const replacement = allIds.find((id) => !picked.includes(id) && !excludeSet.has(id))
        ?? allIds.find((id) => !picked.includes(id));
      if (replacement) {
        picked = [...picked.slice(0, targetCount - 1), replacement];
      }
    }
  }

  return picked;
}

export function hasMutator(run: RunState | null | undefined, id: MutatorId): boolean {
  return Boolean(run?.activeMutators && run.activeMutators.includes(id));
}

export const COSMIC_WEATHER_META: Record<
  CosmicWeatherId,
  { name: string; desc: string; color: string; shortTag: string }
> = {
  solar_wind: {
    name: '太阳风暴',
    desc: '周期性星风推动漂浮角色并偏转弹道',
    color: '#ff9f43',
    shortTag: '星风',
  },
  meteor_shower: {
    name: '陨星骤雨',
    desc: '天降灼热陨星轰击战场，注意躲避预警圈',
    color: '#ff6b81',
    shortTag: '陨雨',
  },
  low_gravity: {
    name: '失重星海',
    desc: '星域引力减弱，跳跃更高且滞空弹弓更飘逸',
    color: '#5cf2ff',
    shortTag: '低重',
  },
  gravity_tide: {
    name: '引力潮汐',
    desc: '星球引力强弱周期脉动，起跳与公转节奏剧变',
    color: '#c77dff',
    shortTag: '潮汐',
  },
  mana_storm: {
    name: '魔能风暴',
    desc: '星穹魔力剧烈涌动，回蓝与能量充能大幅加速',
    color: '#ffd166',
    shortTag: '魔潮',
  },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'hell_clear',
    name: '地狱征服者',
    desc: '以地狱难度通关星域',
    rewardText: '解锁该角色星耀炫彩配色',
    color: '#ff5e7e',
  },
  {
    id: 'pure_melee',
    name: '星海剑圣',
    desc: '全程仅使用近战武器通关',
    rewardText: '剑圣荣誉勋章',
    color: '#5cf2ff',
  },
  {
    id: 'boss_no_hit',
    name: '无瑕猎星',
    desc: '无伤击败任意星域 Boss',
    rewardText: '无瑕猎星徽章',
    color: '#ffd166',
  },
  {
    id: 'forge_fusion',
    name: '神武铸造师',
    desc: '在星穹锻造炉融合出隐藏传说神武',
    rewardText: '神武图鉴大师',
    color: '#ff9f43',
  },
  {
    id: 'mutator_clear',
    name: '混沌旅人',
    desc: '开启突变挑战并成功通关',
    rewardText: '混沌征服勋章',
    color: '#c77dff',
  },
  {
    id: 'abyss_conqueror',
    name: '虚空主宰',
    desc: '征服第4星域虚空深渊',
    rewardText: '深渊统治者徽章',
    color: '#a29bfe',
  },
];

export const DIFFICULTY_ORDER: GameDifficulty[] = ['easy', 'normal', 'hard', 'hell'];

export function isHigherDifficulty(a: GameDifficulty, b?: GameDifficulty): boolean {
  if (!b) return true;
  return DIFFICULTY_ORDER.indexOf(a) > DIFFICULTY_ORDER.indexOf(b);
}
