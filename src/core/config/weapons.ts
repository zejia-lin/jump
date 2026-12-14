import type { MineKind, SecondaryWeaponType } from '../types.ts';

export function isMineWeapon(type: SecondaryWeaponType): type is MineKind {
  return type === 'MINE_NORMAL' || type === 'MINE_HEAVY' || type === 'MINE_SUPER';
}

export interface PrimaryWeaponLevelConfig {
  level: number;
  maxActiveBullets: number;
  cooldown: number;
  bulletSpeed: number;
  damage: number;
  /** Iron law from GDD 5.1: Primary cannon NEVER breaks steel walls at any level. */
  canBreakSteel: false;
}

export const PRIMARY_WEAPON_LEVELS: readonly PrimaryWeaponLevelConfig[] = [
  {
    level: 0,
    maxActiveBullets: 1,
    cooldown: 0.42,
    bulletSpeed: 240,
    damage: 1,
    canBreakSteel: false,
  },
  {
    level: 1,
    maxActiveBullets: 1,
    cooldown: 0.3,
    bulletSpeed: 300,
    damage: 1,
    canBreakSteel: false,
  },
  {
    level: 2,
    maxActiveBullets: 2,
    cooldown: 0.22,
    bulletSpeed: 320,
    damage: 1,
    canBreakSteel: false,
  },
  {
    level: 3,
    maxActiveBullets: 2,
    cooldown: 0.16,
    bulletSpeed: 380,
    damage: 1,
    canBreakSteel: false,
  },
] as const;

export function getPrimaryWeaponConfig(level: number): PrimaryWeaponLevelConfig {
  const clamped = Math.max(0, Math.min(PRIMARY_WEAPON_LEVELS.length - 1, Math.floor(level)));
  return PRIMARY_WEAPON_LEVELS[clamped];
}

export interface SecondaryWeaponConfig {
  type: SecondaryWeaponType;
  label: string;
  maxAmmo: number;
  cooldown: number;
  bulletSpeed: number;
  damage: number;
  canBreakSteel: boolean;
  canBreakEnergy: false;
  piercesFrontalArmor: boolean;
  canInterceptBullets: boolean;
  canDestroyMines: boolean;
  ignitesForest: boolean;
  blastRadiusHalfTiles: number;
}

/** GDD v1.1 Section 5.3 secondary weapon matrix (caps & rules ready for M2). */
export const SECONDARY_WEAPON_CONFIGS: Record<SecondaryWeaponType, SecondaryWeaponConfig> = {
  MACHINE_GUN: {
    type: 'MACHINE_GUN',
    label: '速射机枪',
    maxAmmo: 250,
    cooldown: 0.08,
    bulletSpeed: 420,
    damage: 1,
    canBreakSteel: false,
    canBreakEnergy: false,
    piercesFrontalArmor: false,
    canInterceptBullets: true,
    canDestroyMines: false,
    ignitesForest: false,
    blastRadiusHalfTiles: 0,
  },
  AP_SHELL: {
    type: 'AP_SHELL',
    label: '穿甲弹',
    maxAmmo: 30,
    cooldown: 0.45,
    bulletSpeed: 440,
    damage: 2,
    canBreakSteel: true,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: false,
    blastRadiusHalfTiles: 0,
  },
  HE_SHELL: {
    type: 'HE_SHELL',
    label: '爆破弹',
    maxAmmo: 60,
    cooldown: 0.65,
    bulletSpeed: 260,
    damage: 2,
    canBreakSteel: true,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: true,
    ignitesForest: false,
    blastRadiusHalfTiles: 1,
  },
  FLAME_SHELL: {
    type: 'FLAME_SHELL',
    label: '燃烧弹',
    maxAmmo: 100,
    cooldown: 0.4,
    bulletSpeed: 280,
    damage: 1,
    canBreakSteel: false,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: true,
    blastRadiusHalfTiles: 1,
  },
  MINE_NORMAL: {
    type: 'MINE_NORMAL',
    label: '普通地雷',
    maxAmmo: 90,
    cooldown: 0.35,
    bulletSpeed: 0,
    damage: 1,
    canBreakSteel: false,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: false,
    blastRadiusHalfTiles: 1,
  },
  MINE_HEAVY: {
    type: 'MINE_HEAVY',
    label: '高级地雷',
    maxAmmo: 60,
    cooldown: 0.4,
    bulletSpeed: 0,
    damage: 2,
    canBreakSteel: false,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: false,
    blastRadiusHalfTiles: 2,
  },
  MINE_SUPER: {
    type: 'MINE_SUPER',
    label: '超级地雷',
    maxAmmo: 30,
    cooldown: 0.45,
    bulletSpeed: 0,
    damage: 3,
    canBreakSteel: true,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: false,
    blastRadiusHalfTiles: 3,
  },
};
