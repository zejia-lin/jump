import type { MapNodeKind } from './types';

export const STAGES_PER_SECTOR = 5;

/**
 * Pure linear stage progression:
 * Each sector (layer 1..4) has 5 sequential stages: X-1, X-2, X-3, X-4, X-5 (Boss).
 * Fixed Talent milestones occur after clearing X-3 (stageIndex === 2) and X-5 Boss (stageIndex === 4).
 */
export function isBossStage(stageIndex: number): boolean {
  return stageIndex >= STAGES_PER_SECTOR - 1;
}

export function getStageNodeKind(stageIndex: number): MapNodeKind {
  return isBossStage(stageIndex) ? 'boss' : 'normal';
}

export function isTalentMilestoneStage(stageIndex: number): boolean {
  // Fixed talent nodes: Stage X-3 (index 2) and Stage X-5 Boss (index 4)
  return stageIndex === 2 || stageIndex === STAGES_PER_SECTOR - 1;
}

export function formatStageCode(sectorIndex: number, stageIndex: number): string {
  const s = Math.max(0, Math.min(3, sectorIndex)) + 1;
  const st = Math.max(0, Math.min(STAGES_PER_SECTOR - 1, stageIndex)) + 1;
  return `${s}-${st}`;
}

export function getStageSeed(runSeed: number, sectorIndex: number, stageIndex: number): number {
  const raw = Math.imul(runSeed ^ 0x9e3779b9, 2654435761) + (sectorIndex + 1) * 7919 + (stageIndex + 1) * 104729;
  return (raw >>> 0) || 1337;
}
