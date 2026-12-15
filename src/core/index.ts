export * from './types.ts';
export * from './config/constants.ts';
export * from './config/weapons.ts';
export * from './config/levels.ts';
export { EventQueue } from './events.ts';
export { TileMap, createTileCell } from './map/TileMap.ts';
export {
  FireSystem,
  type FireEquipmentDrop,
  type FireStepResult,
} from './map/FireSystem.ts';
export { BaseEagle, type BaseHitOutcome } from './entities/BaseEagle.ts';
export {
  Tank,
  type TankDamageOutcome,
  type TankDamageResult,
} from './entities/Tank.ts';
export { Projectile, directionToVector } from './entities/Projectile.ts';
export { Mine, type MineInitOptions } from './entities/Mine.ts';
export {
  Pickup,
  ALL_EQUIPMENT_TYPES,
  POWERUP_RARITY_TABLE,
  getPickupCategory,
  rollPowerupKind,
  type PickupInitOptions,
  type PowerupRarityEntry,
  type PowerupRarityTier,
} from './entities/Pickup.ts';
export { moveTank, canTankPlaceAt, rectsOverlap } from './systems/MovementSystem.ts';
export {
  CombatSystem,
  isOppositeDirection,
  type CombatStepOptions,
  type CombatStepResult,
  type EquipmentDropInfo,
  type MineStepOptions,
} from './systems/CombatSystem.ts';
export { BasicEnemyAI, isPlayerDetectableByEnemy } from './systems/BasicEnemyAI.ts';
export { GameEngine, type GameEngineOptions } from './GameEngine.ts';
