import type {
  ClearRecord,
  GameDifficulty,
  MapComplexity,
  RelicDef,
  SacrificeChoice,
  SaveSlotData,
  ShopItem,
} from './types';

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
  rewardTitle?: string;
  rewardSubtitle?: string;
  shopItems: ShopItem[];
  sacrificeChoices: SacrificeChoice[];
  lastStageSummary: {
    diamondsEarned: number;
    kills: number;
  } | null;
  muted: boolean;
  bestSector: number;
  bestStages: number;
  trueVictory: boolean;
  pauseConfirmAction: 'retry' | 'abandon' | null;
  isTouchUi: boolean;
  weaponSlotsSwapped: boolean;
  saveSlots: (SaveSlotData | null)[];
  activeSaveSlot: number;
  deleteSlotConfirm: number | null;
  saveToastText: string | null;
  saveToastTimer: number;
  clearHistory: ClearRecord[];
  historyPage: number;
  tutorialCompleted: boolean;
  selectedDifficulty: GameDifficulty;
  selectedMapComplexity: MapComplexity;
}

export { renderHud } from './ui/hud';
export { renderMenuScreen } from './ui/screens';
