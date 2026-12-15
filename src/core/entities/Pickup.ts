import { HALF_TILE_SIZE, TILE_SIZE } from '../config/constants.ts';
import type {
  EquipmentType,
  PickupCategory,
  PickupKind,
  PickupState,
  PowerupType,
} from '../types.ts';

export const ALL_EQUIPMENT_TYPES: readonly EquipmentType[] = [
  'AMPHIBIOUS',
  'SNOW_TREADS',
  'FRONTAL_ARMOR',
  'CAMOUFLAGE',
  'RAINBOW_FRAME',
] as const;

export type PowerupRarityTier = 'T1' | 'T2' | 'T3' | 'T4';

export interface PowerupRarityEntry {
  kind: PowerupType;
  tier: PowerupRarityTier;
  weight: number;
}

/**
 * Strict Rarity Gradient Table (GDD v1.3 Section 7, total weight = 100):
 * - T1 Common (56): AMMO_CRATE (14), ARMOR_UP (11), UPGRADE_PRIMARY (10), UPGRADE_SPEED (9), SCORE_200 (7), SCORE_500 (5)
 * - T2 Tactical (27): SHOVEL (6), HELMET (6), FIRE_EXTINGUISHER (5), MINE_SWEEPER (5), SCORE_1000 (5)
 * - T3 Rare (15): SPIDER_WEB (4), GRENADE (3), EXTRA_LIFE (3), SUPER_STAR (3), SCORE_2000 (2)
 * - T4 Ultra-Rare / Legendary (2): GOLDEN_EAGLE (2)
 */
export const POWERUP_RARITY_TABLE: readonly PowerupRarityEntry[] = [
  // T1 Common (total 56)
  { kind: 'AMMO_CRATE', tier: 'T1', weight: 14 },
  { kind: 'ARMOR_UP', tier: 'T1', weight: 11 },
  { kind: 'UPGRADE_PRIMARY', tier: 'T1', weight: 10 },
  { kind: 'UPGRADE_SPEED', tier: 'T1', weight: 9 },
  { kind: 'SCORE_200', tier: 'T1', weight: 7 },
  { kind: 'SCORE_500', tier: 'T1', weight: 5 },

  // T2 Tactical (total 27)
  { kind: 'SHOVEL', tier: 'T2', weight: 6 },
  { kind: 'HELMET', tier: 'T2', weight: 6 },
  { kind: 'FIRE_EXTINGUISHER', tier: 'T2', weight: 5 },
  { kind: 'MINE_SWEEPER', tier: 'T2', weight: 5 },
  { kind: 'SCORE_1000', tier: 'T2', weight: 5 },

  // T3 Rare (total 15)
  { kind: 'SPIDER_WEB', tier: 'T3', weight: 4 },
  { kind: 'GRENADE', tier: 'T3', weight: 3 },
  { kind: 'EXTRA_LIFE', tier: 'T3', weight: 3 },
  { kind: 'SUPER_STAR', tier: 'T3', weight: 3 },
  { kind: 'SCORE_2000', tier: 'T3', weight: 2 },

  // T4 Ultra-Rare / Legendary (total 2)
  { kind: 'GOLDEN_EAGLE', tier: 'T4', weight: 2 },
] as const;

const TOTAL_POWERUP_WEIGHT = POWERUP_RARITY_TABLE.reduce(
  (sum, entry) => sum + entry.weight,
  0,
);

export function rollPowerupKind(roll01: number): PowerupType {
  const clamped = Math.max(0, Math.min(0.999999999, roll01));
  let cursor = clamped * TOTAL_POWERUP_WEIGHT;
  for (const entry of POWERUP_RARITY_TABLE) {
    cursor -= entry.weight;
    if (cursor < 0) {
      return entry.kind;
    }
  }
  return POWERUP_RARITY_TABLE[POWERUP_RARITY_TABLE.length - 1].kind;
}

export function getPickupCategory(kind: PickupKind): PickupCategory {
  switch (kind) {
    case 'MACHINE_GUN':
    case 'AP_SHELL':
    case 'HE_SHELL':
    case 'FLAME_SHELL':
    case 'MINE':
      return 'WEAPON';
    case 'AMPHIBIOUS':
    case 'SNOW_TREADS':
    case 'FRONTAL_ARMOR':
    case 'CAMOUFLAGE':
    case 'RAINBOW_FRAME':
      return 'EQUIPMENT';
    default:
      return 'POWERUP';
  }
}

export interface PickupInitOptions {
  id: string;
  kind: PickupKind;
  col: number;
  row: number;
  width?: number;
  height?: number;
  /** Remaining lifetime in seconds; null for persistent demo/equipment crates. */
  ttl?: number | null;
}

export class Pickup implements PickupState {
  readonly id: string;
  readonly kind: PickupKind;
  readonly category: PickupCategory;
  readonly col: number;
  readonly row: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  ttl: number | null;

  constructor(opts: PickupInitOptions) {
    this.id = opts.id;
    this.kind = opts.kind;
    this.category = getPickupCategory(opts.kind);
    this.col = opts.col;
    this.row = opts.row;
    this.x = opts.col * HALF_TILE_SIZE;
    this.y = opts.row * HALF_TILE_SIZE;
    this.width = opts.width ?? TILE_SIZE;
    this.height = opts.height ?? TILE_SIZE;
    this.ttl = opts.ttl ?? null;
  }

  getCenter(): { x: number; y: number } {
    return {
      x: this.x + this.width / 2,
      y: this.y + this.height / 2,
    };
  }

  toState(): PickupState {
    return {
      id: this.id,
      kind: this.kind,
      category: this.category,
      col: this.col,
      row: this.row,
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height,
      ttl: this.ttl,
    };
  }
}
