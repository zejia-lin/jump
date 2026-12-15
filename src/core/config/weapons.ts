import type { SecondaryWeaponType } from '../types.ts';

export function isMineWeapon(type: SecondaryWeaponType): type is 'MINE' {
  return type === 'MINE';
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
    maxActiveBullets: 3,
    cooldown: 0.42,
    bulletSpeed: 260,
    damage: 1,
    canBreakSteel: false,
  },
  {
    level: 1,
    maxActiveBullets: 4,
    cooldown: 0.3,
    bulletSpeed: 310,
    damage: 1,
    canBreakSteel: false,
  },
  {
    level: 2,
    maxActiveBullets: 5,
    cooldown: 0.22,
    bulletSpeed: 340,
    damage: 1,
    canBreakSteel: false,
  },
  {
    level: 3,
    maxActiveBullets: 6,
    cooldown: 0.16,
    bulletSpeed: 390,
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
  /** AP_SHELL bypasses equipment shield, frontal armor, and all 5 armor bars for a 1-hit kill. */
  instantKill: boolean;
  canBreakBrick: boolean;
  canBreakSteel: boolean;
  canBreakEnergy: false;
  piercesFrontalArmor: boolean;
  canInterceptBullets: boolean;
  canDestroyMines: boolean;
  ignitesForest: boolean;
  blastRadiusHalfTiles: number;
}

/** GDD v1.3 Section 5.3 secondary weapon matrix (5 unified secondary weapons). */
export const SECONDARY_WEAPON_CONFIGS: Record<SecondaryWeaponType, SecondaryWeaponConfig> = {
  MACHINE_GUN: {
    type: 'MACHINE_GUN',
    label: '速射机枪',
    maxAmmo: 250,
    cooldown: 0.08,
    bulletSpeed: 420,
    damage: 0.5,
    instantKill: false,
    canBreakBrick: true,
    canBreakSteel: false,
    canBreakEnergy: false,
    piercesFrontalArmor: false,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: false,
    blastRadiusHalfTiles: 0,
  },
  AP_SHELL: {
    type: 'AP_SHELL',
    label: '穿甲弹',
    maxAmmo: 30,
    cooldown: 1.15,
    bulletSpeed: 175,
    damage: 5,
    instantKill: true,
    canBreakBrick: true,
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
    cooldown: 0.72,
    bulletSpeed: 220,
    damage: 4,
    instantKill: false,
    canBreakBrick: true,
    canBreakSteel: false,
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
    instantKill: false,
    canBreakBrick: false,
    canBreakSteel: false,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: true,
    blastRadiusHalfTiles: 1,
  },
  MINE: {
    type: 'MINE',
    label: '隐蔽地雷',
    maxAmmo: 50,
    cooldown: 0.35,
    bulletSpeed: 0,
    damage: 2,
    instantKill: false,
    canBreakBrick: false,
    canBreakSteel: false,
    canBreakEnergy: false,
    piercesFrontalArmor: true,
    canInterceptBullets: false,
    canDestroyMines: false,
    ignitesForest: false,
    blastRadiusHalfTiles: 1,
  },
};
