import type {
  CharacterId,
  ClearRecord,
  CodexData,
  CoopRole,
  ForgeMode,
  GameDifficulty,
  LanRoomInfo,
  MapComplexity,
  MutatorId,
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
  rewardFocusedIndex?: number | null; // null until player taps a card; confirm button appears on focused card
  shopItems: ShopItem[];
  shopContext?: 'poi' | 'intermission'; // 'intermission' = post-talent speedrun shop before next stage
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
  mutatorsEnabled?: boolean;
  activeMutators?: MutatorId[];
  mutatorInfoExpanded?: boolean;
  chromaticEnabled?: boolean;
  codexTab?: 'weapons' | 'relics' | 'enemies' | 'achievements';
  codexPage?: number;
  codexData?: CodexData;
  forgeFeedback?: string | null;
  activeForgeMode?: ForgeMode;
  minimapExpanded?: boolean;
  minimapZoom?: number;
  minimapFocusX?: number | null;
  minimapFocusY?: number | null;
  minimapSelectedCpId?: number | null;
  minimapToastText?: string | null;
  minimapToastTimer?: number;

  // 2P Android APK Direct-LAN Co-op Lobby State
  lanRole?: CoopRole;
  lanTab?: 'host' | 'join';
  lanStatus?: 'idle' | 'hosting' | 'scanning' | 'connecting' | 'connected' | 'error';
  lanIsApk?: boolean;
  lanLocalIp?: string;
  lanRoomCode?: string;
  lanManualIp?: string;
  lanDiscoveredRooms?: LanRoomInfo[];
  lanHostHero?: CharacterId;
  lanGuestHero?: CharacterId;
  lanGuestConnected?: boolean;
  lanGuestReady?: boolean;
  lanPingMs?: number;
  lanErrorText?: string | null;
  lanWaitingHostText?: string | null;
}

export { getExpandedMinimapMetrics, renderHud } from './ui/hud';
export { renderMenuScreen } from './ui/screens';
