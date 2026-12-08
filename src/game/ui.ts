import type { RecipeTriggerResult, RelicDef, SeasoningKind, ShopItem } from './types';

export interface ClickRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface UiState {
  selectedIndex: number;
  hoveredId: string | null;
  clickRects: ClickRect[];
  rewardChoices: RelicDef[];
  shopItems: ShopItem[];
  lastStageSummary: {
    diamondsEarned: number;
    grade: 'C' | 'B' | 'A' | 'S';
    seasonings: SeasoningKind[];
    recipes: RecipeTriggerResult[];
    kills: number;
  } | null;
  muted: boolean;
  bestSector: number;
  bestStages: number;
  trueVictory: boolean;
}

export { renderHud } from './ui/hud';
export { renderMenuScreen } from './ui/screens';
