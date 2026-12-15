import {
  AP_MAX_AMMO,
  FLAME_MAX_AMMO,
  HELMET_DURATION,
  HE_MAX_AMMO,
  PLAYER_MAX_SHIELD,
  SHOVEL_DURATION,
  SPIDER_WEB_DURATION,
} from '../sim/constants.ts';
import type {
  DrivingMode3D,
  EquipmentType3D,
  Event3D,
  GameStatus3D,
  LevelDefinition3D,
  PickupKind3D,
  SecondaryWeaponType3D,
  Snapshot3D,
} from '../sim/types.ts';
import { renderLevelThumbnail } from './RadarMinimap.ts';

export interface StatusOverlayCallbacks {
  onSelectPreviewStage: (levelIndex: number) => void;
  onStartStage: (levelIndex: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onNextStage: () => void;
  onReturnToMenu: () => void;
  onSensitivityChange: (multiplier: number) => void;
  onDrivingModeChange: (mode: DrivingMode3D) => void;
  onToggleMute: () => void;
  onUiClick?: () => void;
}

export interface StatusOverlayFrameState {
  snapshot: Snapshot3D;
  events: readonly Event3D[];
  dt: number;
  pointerLocked: boolean;
  currentZoom: number;
  sniperZoom: boolean;
  drivingMode: DrivingMode3D;
  sensitivityMultiplier: number;
  muted: boolean;
  selectedMenuStageIndex: number;
  hasNextLevel: boolean;
  clearedLevelIds: ReadonlySet<string>;
  bestScore: number;
  progressRevision: number;
}

interface ChapterGroup {
  chapter: number;
  label: string;
  range: string;
  indices: number[];
}

type ToastTone = 'gold' | 'purple' | 'cyan' | 'green' | 'danger';

interface ToastSpec {
  text: string;
  tone: ToastTone;
  priority: number;
}

const TOAST_DURATION_SEC = 2.2;
const TOAST_FADE_SEC = 0.45;
const THUMB_WIDTH = 192;
const THUMB_HEIGHT = 126;

const SECONDARY_LABELS: Record<SecondaryWeaponType3D, string> = {
  MACHINE_GUN: '同轴机枪',
  AP_SHELL: '穿甲弹 AP',
  HE_SHELL: '高爆弹 HE',
  FLAME_SHELL: '火焰弹',
  MINE: '地雷',
};

const EQUIPMENT_LABELS: Record<EquipmentType3D, string> = {
  AMPHIBIOUS: '水陆气垫',
  SNOW_TREADS: '雪地履带',
  FRONTAL_ARMOR: '前置钢盾',
  CAMOUFLAGE: '迷彩涂装',
  RAINBOW_FRAME: '彩框',
};

const CHAPTER_RANGES: Record<number, string> = {
  1: '01-10',
  2: '11-20',
  3: '21-30',
  4: '31-40',
  5: '41-50',
};

function describePickupToast(kind: PickupKind3D): ToastSpec {
  switch (kind) {
    case 'AP_SHELL':
      return { text: `拾取 穿甲弹 +${AP_MAX_AMMO}`, tone: 'cyan', priority: 2 };
    case 'HE_SHELL':
      return { text: `拾取 高爆弹 +${HE_MAX_AMMO}`, tone: 'cyan', priority: 2 };
    case 'FLAME_SHELL':
      return { text: `拾取 火焰弹 +${FLAME_MAX_AMMO}`, tone: 'cyan', priority: 2 };
    case 'MINE':
      return { text: '拾取 地雷 +10', tone: 'cyan', priority: 2 };
    case 'AMPHIBIOUS':
      return { text: '装备 水陆气垫（可渡河）', tone: 'purple', priority: 3 };
    case 'SNOW_TREADS':
      return { text: '装备 雪地履带（雪地防滑）', tone: 'purple', priority: 3 };
    case 'FRONTAL_ARMOR':
      return { text: '装备 前置钢盾（正面格挡）', tone: 'purple', priority: 3 };
    case 'CAMOUFLAGE':
      return { text: '装备 迷彩涂装（林间隐身）', tone: 'purple', priority: 3 };
    case 'RAINBOW_FRAME':
      return { text: '装备 彩框（全属性强化）', tone: 'gold', priority: 4 };
    case 'UPGRADE_PRIMARY':
      return { text: '主炮升级！火力与射速提升', tone: 'green', priority: 2 };
    case 'UPGRADE_SPEED':
      return { text: '引擎升级！坦克移速提升', tone: 'green', priority: 2 };
    case 'ARMOR_UP':
      return { text: '装甲强化！护盾 +1', tone: 'green', priority: 2 };
    case 'SUPER_STAR':
      return { text: '全能星！火力移速护甲全满', tone: 'gold', priority: 4 };
    case 'AMMO_CRATE':
      return { text: '弹药补给箱！副武器全满', tone: 'cyan', priority: 2 };
    case 'HELMET':
      return {
        text: `钢盔护盾！无敌 ${Math.round(HELMET_DURATION)}s`,
        tone: 'gold',
        priority: 3,
      };
    case 'SHOVEL':
      return {
        text: `铁铲！基地钢板加固 ${Math.round(SHOVEL_DURATION)}s`,
        tone: 'cyan',
        priority: 3,
      };
    case 'GOLDEN_EAGLE':
      return { text: '金鹰！基地生命 +1', tone: 'gold', priority: 4 };
    case 'SPIDER_WEB':
      return {
        text: `蜘蛛网！全敌定身 ${Math.round(SPIDER_WEB_DURATION)}s`,
        tone: 'purple',
        priority: 3,
      };
    case 'GRENADE':
      return { text: '手雷引爆！全屏敌军清场', tone: 'gold', priority: 4 };
    case 'EXTRA_LIFE':
      return { text: '坦克增援！生命 +1', tone: 'gold', priority: 4 };
    case 'FIRE_EXTINGUISHER':
      return { text: '灭火器！全场火焰扑灭', tone: 'cyan', priority: 2 };
    case 'MINE_SWEEPER':
      return { text: '扫雷器！清除敌军地雷', tone: 'cyan', priority: 2 };
    case 'SCORE_200':
      return { text: '战利品！战绩 +200', tone: 'green', priority: 1 };
    case 'SCORE_500':
      return { text: '战利品！战绩 +500', tone: 'green', priority: 1 };
    case 'SCORE_1000':
      return { text: '稀世勋章！战绩 +1000', tone: 'purple', priority: 2 };
    case 'SCORE_2000':
      return { text: '传奇奖章！战绩 +2000', tone: 'gold', priority: 3 };
  }
}

/**
 * Unified 3D HUD & Overlay Controller (M2 + M3):
 * - 5-Chapter Tabbed 3D Stage Selector (all 51 stages + lazy cached minimap thumbnails)
 * - Prominent 00 装备靶场 quick-launch pill & persisted cleared/bestScore badges
 * - Minimal translucent tactical HUD with primary & speed levels, MINE weapon, timed status pills & toast banner
 * - Pause / Settings / Stage Clear / Game Over modal with live sensitivity & driving mode controls
 */
export class StatusOverlay {
  private readonly levels: readonly LevelDefinition3D[];
  private readonly callbacks: StatusOverlayCallbacks;
  private readonly trainingStageIndex: number;
  private readonly chapters: ChapterGroup[];
  private readonly campaignLevelCount: number;

  private readonly root: HTMLDivElement;

  // Offscreen canvas + lazy thumbnail dataURL cache (instant title open for all 51 stages)
  private readonly thumbCanvas: HTMLCanvasElement;
  private readonly thumbnailCache = new Map<string, string>();

  // In-game HUD elements
  private readonly gameplayHud: HTMLDivElement;
  private readonly stageBadgeEl: HTMLSpanElement;
  private readonly enemiesValueEl: HTMLSpanElement;
  private readonly scoreValueEl: HTMLSpanElement;
  private readonly hudMuteBtn: HTMLButtonElement;
  private readonly toastEl: HTMLDivElement;
  private readonly statusPillsEl: HTMLDivElement;
  private readonly helmetPillEl: HTMLSpanElement;
  private readonly webPillEl: HTMLSpanElement;
  private readonly shovelPillEl: HTMLSpanElement;
  private readonly slowedPillEl: HTMLSpanElement;
  private readonly shieldSegments: HTMLSpanElement[] = [];
  private readonly livesValueEl: HTMLSpanElement;
  private readonly primaryLevelEl: HTMLSpanElement;
  private readonly speedLevelEl: HTMLSpanElement;
  private readonly secondaryNameEl: HTMLSpanElement;
  private readonly secondaryAmmoEl: HTMLSpanElement;
  private readonly secondaryFillEl: HTMLDivElement;
  private readonly equipmentBadgeEl: HTMLSpanElement;
  private readonly viewPillEl: HTMLSpanElement;
  private readonly drivePillEl: HTMLSpanElement;
  private readonly lockPromptEl: HTMLDivElement;
  private readonly trainingHintEl: HTMLDivElement;

  // Title / 5-Chapter Stage Selector overlay
  private readonly menuOverlay: HTMLDivElement;
  private readonly menuProgressEl: HTMLDivElement;
  private readonly menuMuteBtn: HTMLButtonElement;
  private readonly trainingPillBtn: HTMLButtonElement | null = null;
  private readonly trainingClearedBadge: HTMLSpanElement | null = null;
  private readonly chapterTabBtns = new Map<number, HTMLButtonElement>();
  private readonly chapterCountEls = new Map<number, HTMLSpanElement>();
  private readonly stageGridEl: HTMLDivElement;
  private readonly renderedCards = new Map<number, HTMLButtonElement>();
  private readonly menuSelectedInfoEl: HTMLDivElement;
  private readonly menuStartBtn: HTMLButtonElement;
  private activeChapter = 1;
  private activeClearedSet: ReadonlySet<string> = new Set();

  // Modal (PAUSED / STAGE_CLEAR / GAME_OVER)
  private readonly modalOverlay: HTMLDivElement;
  private readonly modalTitleEl: HTMLHeadingElement;
  private readonly modalSubtitleEl: HTMLParagraphElement;
  private readonly modalStatsEl: HTMLDivElement;
  private readonly modalSettingsBlock: HTMLDivElement;
  private readonly sensSlider: HTMLInputElement;
  private readonly sensReadout: HTMLSpanElement;
  private readonly driveMode2Btn: HTMLButtonElement;
  private readonly driveMode1Btn: HTMLButtonElement;
  private readonly modalMuteBtn: HTMLButtonElement;
  private readonly btnResume: HTMLButtonElement;
  private readonly btnNext: HTMLButtonElement;
  private readonly btnRestart: HTMLButtonElement;
  private readonly btnMenu: HTMLButtonElement;

  // Tactical toast state
  private toastTimer = 0;
  private toastPriority = 0;
  private mineDetectToastCooldown = 0;

  // Diff cache to avoid redundant DOM writes at 60fps
  private lastStatus: GameStatus3D | null = null;
  private lastStageName = '';
  private lastEnemiesText = '';
  private lastScoreText = '';
  private lastShield = -1;
  private lastLivesText = '';
  private lastPrimaryText = '';
  private lastSpeedText = '';
  private lastSecName = '';
  private lastSecAmmo = '';
  private lastSecPct = -1;
  private lastEquipmentKey = '__init__';
  private lastViewText = '';
  private lastDriveText = '';
  private lastLockVisible: boolean | null = null;
  private lastTrainingVisible: boolean | null = null;
  private lastMuted: boolean | null = null;
  private lastSelectedMenuStage = -1;
  private lastProgressRevision = -1;
  private lastDriveModeModal: DrivingMode3D | null = null;
  private lastHelmetSec = -1;
  private lastWebSec = -1;
  private lastShovelSec = -1;
  private lastSlowedSec = -1;

  constructor(
    container: HTMLElement,
    levels: readonly LevelDefinition3D[],
    callbacks: StatusOverlayCallbacks,
  ) {
    this.levels = levels;
    this.callbacks = callbacks;

    this.thumbCanvas = document.createElement('canvas');

    // Partition levels into stage-00 (chapter 0) and Chapters 1..5
    let trainIdx = -1;
    const chapterMap = new Map<number, number[]>();
    let campaignCount = 0;
    levels.forEach((level, idx) => {
      if (level.chapter === 0) {
        if (trainIdx === -1) trainIdx = idx;
      } else {
        campaignCount++;
        const bucket = chapterMap.get(level.chapter) ?? [];
        bucket.push(idx);
        chapterMap.set(level.chapter, bucket);
      }
    });
    this.trainingStageIndex = trainIdx;
    this.campaignLevelCount = campaignCount;
    this.chapters = [...chapterMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([chap, indices]) => {
        const firstIdx = indices[0];
        const lastIdx = indices[indices.length - 1];
        const range =
          CHAPTER_RANGES[chap] ??
          `${String(firstIdx).padStart(2, '0')}-${String(lastIdx).padStart(2, '0')}`;
        return {
          chapter: chap,
          label: `第${chap}章`,
          range,
          indices,
        };
      });
    this.activeChapter = this.chapters[0]?.chapter ?? 1;

    this.root = document.createElement('div');
    this.root.className = 'hud-status-root';

    // =========================================================================
    // 1. IN-GAME MINIMAL TRANSLUCENT HUD
    // =========================================================================
    this.gameplayHud = document.createElement('div');
    this.gameplayHud.className = 'hud-gameplay-layer';

    // Top-left tactical cluster
    const topLeft = document.createElement('div');
    topLeft.className = 'hud-top-left';

    this.stageBadgeEl = document.createElement('span');
    this.stageBadgeEl.className = 'hud-stage-badge';

    const counters = document.createElement('div');
    counters.className = 'hud-stat-group';

    const enemyChip = document.createElement('div');
    enemyChip.className = 'hud-chip';
    enemyChip.innerHTML = '<span class="hud-chip-label">敌军</span>';
    this.enemiesValueEl = document.createElement('span');
    this.enemiesValueEl.className = 'hud-chip-val hud-val-enemy';
    enemyChip.appendChild(this.enemiesValueEl);

    const scoreChip = document.createElement('div');
    scoreChip.className = 'hud-chip';
    scoreChip.innerHTML = '<span class="hud-chip-label">战绩</span>';
    this.scoreValueEl = document.createElement('span');
    this.scoreValueEl.className = 'hud-chip-val hud-val-score';
    scoreChip.appendChild(this.scoreValueEl);

    this.hudMuteBtn = document.createElement('button');
    this.hudMuteBtn.type = 'button';
    this.hudMuteBtn.className = 'hud-icon-btn';
    this.hudMuteBtn.title = '切换静音 (M)';
    this.hudMuteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onToggleMute();
    });

    const pauseHint = document.createElement('span');
    pauseHint.className = 'hud-pause-hint';
    pauseHint.textContent = 'ESC 暂停';

    counters.appendChild(enemyChip);
    counters.appendChild(scoreChip);
    counters.appendChild(this.hudMuteBtn);
    counters.appendChild(pauseHint);

    topLeft.appendChild(this.stageBadgeEl);
    topLeft.appendChild(counters);

    // Top-Center Tactical Toast Banner (2.2s fade)
    this.toastEl = document.createElement('div');
    this.toastEl.className = 'hud-toast-banner';
    this.toastEl.style.display = 'none';

    // Click-to-capture pointer lock prompt pill
    this.lockPromptEl = document.createElement('div');
    this.lockPromptEl.className = 'hud-lock-prompt';
    this.lockPromptEl.textContent =
      '点击画面锁定鼠标瞄准 · WASD 自由移动 · 左键主炮 · 右键副武器 · 滚轮/V 切视角';

    // Stage-00 Training Range unobtrusive keybar
    this.trainingHintEl = document.createElement('div');
    this.trainingHintEl.className = 'hud-training-hint';
    this.trainingHintEl.innerHTML =
      '<span class="key-pill">1-5</span> 切换副武器(含地雷) · <span class="key-pill">6-0</span>/<span class="key-pill">-</span> 切换3D装备 · 直接驶过前方 26 座发光3D补给信标体验全道具！';

    // Active timed status pills above bottom bar
    this.statusPillsEl = document.createElement('div');
    this.statusPillsEl.className = 'hud-status-pills';

    this.helmetPillEl = document.createElement('span');
    this.helmetPillEl.className = 'hud-status-pill is-helmet';
    this.helmetPillEl.style.display = 'none';

    this.webPillEl = document.createElement('span');
    this.webPillEl.className = 'hud-status-pill is-web';
    this.webPillEl.style.display = 'none';

    this.shovelPillEl = document.createElement('span');
    this.shovelPillEl.className = 'hud-status-pill is-shovel';
    this.shovelPillEl.style.display = 'none';

    this.slowedPillEl = document.createElement('span');
    this.slowedPillEl.className = 'hud-status-pill is-slowed';
    this.slowedPillEl.style.display = 'none';

    this.statusPillsEl.appendChild(this.helmetPillEl);
    this.statusPillsEl.appendChild(this.webPillEl);
    this.statusPillsEl.appendChild(this.shovelPillEl);
    this.statusPillsEl.appendChild(this.slowedPillEl);

    // Bottom-center compact glass tactical bar
    const bottomBar = document.createElement('div');
    bottomBar.className = 'hud-bottom-bar';

    // Armor shield 5-segment meter
    const shieldBlock = document.createElement('div');
    shieldBlock.className = 'hud-bar-section';
    const shieldHeader = document.createElement('div');
    shieldHeader.className = 'hud-bar-caption';
    shieldHeader.innerHTML = '<span>装甲护盾</span>';
    this.livesValueEl = document.createElement('span');
    this.livesValueEl.className = 'hud-lives-tag';
    shieldHeader.appendChild(this.livesValueEl);

    const shieldRow = document.createElement('div');
    shieldRow.className = 'hud-shield-segments';
    for (let i = 0; i < PLAYER_MAX_SHIELD; i++) {
      const seg = document.createElement('span');
      seg.className = 'hud-shield-seg';
      this.shieldSegments.push(seg);
      shieldRow.appendChild(seg);
    }
    shieldBlock.appendChild(shieldHeader);
    shieldBlock.appendChild(shieldRow);

    // Primary + Speed + Secondary weapon block
    const weaponBlock = document.createElement('div');
    weaponBlock.className = 'hud-bar-section hud-weapon-section';
    const weaponTop = document.createElement('div');
    weaponTop.className = 'hud-bar-caption hud-weapon-caption';

    const levelBadges = document.createElement('div');
    levelBadges.className = 'hud-level-badges';
    this.primaryLevelEl = document.createElement('span');
    this.primaryLevelEl.className = 'hud-primary-tag';
    this.speedLevelEl = document.createElement('span');
    this.speedLevelEl.className = 'hud-speed-tag';
    levelBadges.appendChild(this.primaryLevelEl);
    levelBadges.appendChild(this.speedLevelEl);

    const secWrap = document.createElement('div');
    secWrap.className = 'hud-sec-wrap';
    this.secondaryNameEl = document.createElement('span');
    this.secondaryNameEl.className = 'hud-sec-name';
    this.secondaryAmmoEl = document.createElement('span');
    this.secondaryAmmoEl.className = 'hud-sec-ammo';
    secWrap.appendChild(this.secondaryNameEl);
    secWrap.appendChild(this.secondaryAmmoEl);

    weaponTop.appendChild(levelBadges);
    weaponTop.appendChild(secWrap);

    const ammoTrack = document.createElement('div');
    ammoTrack.className = 'hud-ammo-track';
    this.secondaryFillEl = document.createElement('div');
    this.secondaryFillEl.className = 'hud-ammo-fill';
    ammoTrack.appendChild(this.secondaryFillEl);
    weaponBlock.appendChild(weaponTop);
    weaponBlock.appendChild(ammoTrack);

    // Equipment + View/Drive mode pills
    const metaBlock = document.createElement('div');
    metaBlock.className = 'hud-bar-section hud-meta-section';
    this.equipmentBadgeEl = document.createElement('span');
    this.equipmentBadgeEl.className = 'hud-equip-pill';
    const modeRow = document.createElement('div');
    modeRow.className = 'hud-mode-pills';
    this.viewPillEl = document.createElement('span');
    this.viewPillEl.className = 'hud-mode-pill';
    this.drivePillEl = document.createElement('span');
    this.drivePillEl.className = 'hud-mode-pill';
    modeRow.appendChild(this.viewPillEl);
    modeRow.appendChild(this.drivePillEl);
    metaBlock.appendChild(this.equipmentBadgeEl);
    metaBlock.appendChild(modeRow);

    bottomBar.appendChild(shieldBlock);
    bottomBar.appendChild(weaponBlock);
    bottomBar.appendChild(metaBlock);

    this.gameplayHud.appendChild(topLeft);
    this.gameplayHud.appendChild(this.toastEl);
    this.gameplayHud.appendChild(this.lockPromptEl);
    this.gameplayHud.appendChild(this.trainingHintEl);
    this.gameplayHud.appendChild(this.statusPillsEl);
    this.gameplayHud.appendChild(bottomBar);

    // =========================================================================
    // 2. SLEEK 3D TITLE & 5-CHAPTER STAGE SELECTOR OVERLAY (MENU)
    // =========================================================================
    this.menuOverlay = document.createElement('div');
    this.menuOverlay.className = 'menu-overlay';

    const menuPanel = document.createElement('div');
    menuPanel.className = 'menu-panel';

    const menuHeader = document.createElement('div');
    menuHeader.className = 'menu-header';
    menuHeader.innerHTML = `
      <div class="menu-title-block">
        <div class="menu-eyebrow">TANK 2004 · 3D INDEPENDENT REMAKE · 5 CHAPTERS · 51 STAGES</div>
        <h1 class="menu-title">坦克大战 2004 <span>3D</span></h1>
        <p class="menu-subtitle">立体体素掩体破坏 · 26件经典武器装备与道具 · 5大章节50战役全收录</p>
      </div>
    `;

    const headerActions = document.createElement('div');
    headerActions.className = 'menu-header-actions';

    this.menuProgressEl = document.createElement('div');
    this.menuProgressEl.className = 'menu-progress-pill';

    this.menuMuteBtn = document.createElement('button');
    this.menuMuteBtn.type = 'button';
    this.menuMuteBtn.className = 'btn-ghost menu-mute-btn';
    this.menuMuteBtn.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });

    headerActions.appendChild(this.menuProgressEl);
    headerActions.appendChild(this.menuMuteBtn);
    menuHeader.appendChild(headerActions);

    // Chapter Navigation Bar: Prominent 00 装备靶场 pill + 5 Chapter Tabs
    const chapterBar = document.createElement('div');
    chapterBar.className = 'chapter-nav-bar';

    if (this.trainingStageIndex >= 0) {
      const trainingLevel = this.levels[this.trainingStageIndex];
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'training-quick-pill';
      pill.title = `${trainingLevel.subtitle}（单击预览，双击直接出击）`;

      const titleRow = document.createElement('div');
      titleRow.className = 'training-pill-top';
      titleRow.innerHTML = `
        <span class="training-pill-badge">TARGET RANGE</span>
        <span class="training-pill-name">00 装备靶场</span>
      `;
      const clearedTag = document.createElement('span');
      clearedTag.className = 'training-cleared-tag';
      clearedTag.textContent = '✓';
      clearedTag.style.display = 'none';
      titleRow.appendChild(clearedTag);

      const subRow = document.createElement('div');
      subRow.className = 'training-pill-sub';
      subRow.textContent = '26 件全武器/装备/道具实弹靶场';

      pill.appendChild(titleRow);
      pill.appendChild(subRow);

      pill.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        this.callbacks.onSelectPreviewStage(this.trainingStageIndex);
      });
      pill.addEventListener('dblclick', () => {
        this.callbacks.onUiClick?.();
        this.callbacks.onStartStage(this.trainingStageIndex);
      });

      this.trainingPillBtn = pill;
      this.trainingClearedBadge = clearedTag;
      chapterBar.appendChild(pill);
    }

    const tabsWrap = document.createElement('div');
    tabsWrap.className = 'chapter-tabs';

    for (const group of this.chapters) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'chapter-tab-btn';

      const mainSpan = document.createElement('span');
      mainSpan.className = 'chapter-tab-title';
      mainSpan.textContent = `${group.label} ${group.range}`;

      const countSpan = document.createElement('span');
      countSpan.className = 'chapter-tab-count';
      countSpan.textContent = `0/${group.indices.length}`;

      tab.appendChild(mainSpan);
      tab.appendChild(countSpan);

      tab.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        if (this.activeChapter !== group.chapter) {
          this.activeChapter = group.chapter;
          this.syncChapterTabStates();
          this.renderActiveChapterGrid();
        }
      });

      this.chapterTabBtns.set(group.chapter, tab);
      this.chapterCountEls.set(group.chapter, countSpan);
      tabsWrap.appendChild(tab);
    }

    chapterBar.appendChild(tabsWrap);

    // Compact 5x2 Stage Grid for active chapter
    this.stageGridEl = document.createElement('div');
    this.stageGridEl.className = 'stage-grid stage-grid-5x2';

    const menuFooter = document.createElement('div');
    menuFooter.className = 'menu-footer';

    const footerLeft = document.createElement('div');
    footerLeft.className = 'menu-footer-left';

    this.menuSelectedInfoEl = document.createElement('div');
    this.menuSelectedInfoEl.className = 'menu-selected-info';

    const controlsLegend = document.createElement('div');
    controlsLegend.className = 'controls-legend';
    controlsLegend.innerHTML = `
      <div class="legend-items">
        <span><kbd>WASD</kbd> 自由移动</span>
        <span><kbd>鼠标</kbd> 炮塔瞄准</span>
        <span><kbd>左键</kbd> 连发主炮</span>
        <span><kbd>右键</kbd>/<kbd>Space</kbd> 副武器/埋雷</span>
        <span><kbd>滚轮</kbd>/<kbd>V</kbd> 越肩↔第一视角</span>
        <span><kbd>Shift</kbd> 狙击镜</span>
        <span><kbd>ESC</kbd> 暂停设置</span>
      </div>
    `;

    footerLeft.appendChild(this.menuSelectedInfoEl);
    footerLeft.appendChild(controlsLegend);

    this.menuStartBtn = document.createElement('button');
    this.menuStartBtn.type = 'button';
    this.menuStartBtn.className = 'btn-primary menu-start-btn';
    this.menuStartBtn.textContent = '开始出击';
    this.menuStartBtn.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onStartStage(Math.max(0, this.lastSelectedMenuStage));
    });

    menuFooter.appendChild(footerLeft);
    menuFooter.appendChild(this.menuStartBtn);

    menuPanel.appendChild(menuHeader);
    menuPanel.appendChild(chapterBar);
    menuPanel.appendChild(this.stageGridEl);
    menuPanel.appendChild(menuFooter);
    this.menuOverlay.appendChild(menuPanel);

    // =========================================================================
    // 3. PAUSE / SETTINGS / STAGE CLEAR / GAME OVER MODAL
    // =========================================================================
    this.modalOverlay = document.createElement('div');
    this.modalOverlay.className = 'modal-overlay';

    const modalCard = document.createElement('div');
    modalCard.className = 'modal-card';

    this.modalTitleEl = document.createElement('h2');
    this.modalTitleEl.className = 'modal-title';

    this.modalSubtitleEl = document.createElement('p');
    this.modalSubtitleEl.className = 'modal-subtitle';

    this.modalStatsEl = document.createElement('div');
    this.modalStatsEl.className = 'modal-stats';

    // Settings controls (Mouse sensitivity, Driving mode, Mute)
    this.modalSettingsBlock = document.createElement('div');
    this.modalSettingsBlock.className = 'modal-settings';

    const sensRow = document.createElement('div');
    sensRow.className = 'setting-row';
    const sensLabelWrap = document.createElement('div');
    sensLabelWrap.className = 'setting-label-row';
    sensLabelWrap.innerHTML = '<span>鼠标瞄准灵敏度</span>';
    this.sensReadout = document.createElement('span');
    this.sensReadout.className = 'setting-value';
    sensLabelWrap.appendChild(this.sensReadout);

    this.sensSlider = document.createElement('input');
    this.sensSlider.type = 'range';
    this.sensSlider.min = '0.5';
    this.sensSlider.max = '2.5';
    this.sensSlider.step = '0.05';
    this.sensSlider.className = 'setting-slider';
    this.sensSlider.addEventListener('input', () => {
      const val = parseFloat(this.sensSlider.value);
      this.sensReadout.textContent = `${val.toFixed(2)}×`;
      this.callbacks.onSensitivityChange(val);
    });
    sensRow.appendChild(sensLabelWrap);
    sensRow.appendChild(this.sensSlider);

    const driveRow = document.createElement('div');
    driveRow.className = 'setting-row';
    const driveLabel = document.createElement('div');
    driveLabel.className = 'setting-label-row';
    driveLabel.innerHTML = '<span>移动操控模式</span>';
    const driveToggleWrap = document.createElement('div');
    driveToggleWrap.className = 'segmented-toggle';

    this.driveMode2Btn = document.createElement('button');
    this.driveMode2Btn.type = 'button';
    this.driveMode2Btn.className = 'seg-btn';
    this.driveMode2Btn.textContent = '模式2：镜头相对自由移动 (默认)';
    this.driveMode2Btn.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onDrivingModeChange('CAMERA_RELATIVE');
    });

    this.driveMode1Btn = document.createElement('button');
    this.driveMode1Btn.type = 'button';
    this.driveMode1Btn.className = 'seg-btn';
    this.driveMode1Btn.textContent = '模式1：传统坦克车头操控';
    this.driveMode1Btn.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onDrivingModeChange('TANK_STEER');
    });

    driveToggleWrap.appendChild(this.driveMode2Btn);
    driveToggleWrap.appendChild(this.driveMode1Btn);
    driveRow.appendChild(driveLabel);
    driveRow.appendChild(driveToggleWrap);

    const audioRow = document.createElement('div');
    audioRow.className = 'setting-row setting-row-inline';
    const audioLabel = document.createElement('span');
    audioLabel.textContent = '战场空间音效 (2004 原声 WAV)';
    this.modalMuteBtn = document.createElement('button');
    this.modalMuteBtn.type = 'button';
    this.modalMuteBtn.className = 'btn-ghost';
    this.modalMuteBtn.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });
    audioRow.appendChild(audioLabel);
    audioRow.appendChild(this.modalMuteBtn);

    this.modalSettingsBlock.appendChild(sensRow);
    this.modalSettingsBlock.appendChild(driveRow);
    this.modalSettingsBlock.appendChild(audioRow);

    // Modal action buttons
    const actionsRow = document.createElement('div');
    actionsRow.className = 'modal-actions';

    this.btnResume = document.createElement('button');
    this.btnResume.type = 'button';
    this.btnResume.className = 'btn-primary';
    this.btnResume.textContent = '继续战斗';
    this.btnResume.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onResume();
    });

    this.btnNext = document.createElement('button');
    this.btnNext.type = 'button';
    this.btnNext.className = 'btn-primary';
    this.btnNext.textContent = '进入下一关';
    this.btnNext.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onNextStage();
    });

    this.btnRestart = document.createElement('button');
    this.btnRestart.type = 'button';
    this.btnRestart.className = 'btn-secondary';
    this.btnRestart.textContent = '重新开始';
    this.btnRestart.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onRestart();
    });

    this.btnMenu = document.createElement('button');
    this.btnMenu.type = 'button';
    this.btnMenu.className = 'btn-ghost';
    this.btnMenu.textContent = '返回主菜单';
    this.btnMenu.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onReturnToMenu();
    });

    actionsRow.appendChild(this.btnResume);
    actionsRow.appendChild(this.btnNext);
    actionsRow.appendChild(this.btnRestart);
    actionsRow.appendChild(this.btnMenu);

    modalCard.appendChild(this.modalTitleEl);
    modalCard.appendChild(this.modalSubtitleEl);
    modalCard.appendChild(this.modalStatsEl);
    modalCard.appendChild(this.modalSettingsBlock);
    modalCard.appendChild(actionsRow);
    this.modalOverlay.appendChild(modalCard);

    this.root.appendChild(this.gameplayHud);
    this.root.appendChild(this.menuOverlay);
    this.root.appendChild(this.modalOverlay);
    container.appendChild(this.root);

    // Initial render of Chapter 1 only (lazy thumbnail generation < 10ms)
    this.syncChapterTabStates();
    this.renderActiveChapterGrid();
  }

  resetTransientUi(): void {
    this.toastTimer = 0;
    this.toastPriority = 0;
    this.mineDetectToastCooldown = 0;
    this.toastEl.style.display = 'none';
    this.toastEl.style.opacity = '0';
  }

  update(state: StatusOverlayFrameState): void {
    const { snapshot, events, dt } = state;

    // 1. Update status-driven screen visibility
    if (snapshot.status !== this.lastStatus) {
      const enteringMenu = snapshot.status === 'MENU';
      this.lastStatus = snapshot.status;
      if (enteringMenu) {
        this.resetTransientUi();
        const selLevel = this.levels[state.selectedMenuStageIndex];
        if (selLevel && selLevel.chapter > 0 && selLevel.chapter !== this.activeChapter) {
          this.activeChapter = selLevel.chapter;
          this.syncChapterTabStates();
          this.renderActiveChapterGrid();
        }
      }
      this.syncOverlayVisibility(state);
    }

    // 2. Sync mute button text
    if (state.muted !== this.lastMuted) {
      this.lastMuted = state.muted;
      this.hudMuteBtn.textContent = state.muted ? '🔇' : '🔊';
      this.menuMuteBtn.textContent = state.muted ? '🔇 静音' : '🔊 音效';
      this.modalMuteBtn.textContent = state.muted
        ? '🔇 已静音 (点击开启)'
        : '🔊 开启中 (点击静音)';
    }

    // 3. Menu progress & selected stage sync
    if (snapshot.status === 'MENU') {
      if (state.progressRevision !== this.lastProgressRevision) {
        this.lastProgressRevision = state.progressRevision;
        this.activeClearedSet = state.clearedLevelIds;
        this.syncMenuProgress(state.clearedLevelIds, state.bestScore);
        this.renderActiveChapterGrid();
      }
      if (state.selectedMenuStageIndex !== this.lastSelectedMenuStage) {
        this.lastSelectedMenuStage = state.selectedMenuStageIndex;
        this.syncSelectedStageVisuals(state.selectedMenuStageIndex);
      }
      return;
    }

    // 4. Sync modal settings state while paused
    if (snapshot.status === 'PAUSED') {
      if (document.activeElement !== this.sensSlider) {
        const val = state.sensitivityMultiplier;
        this.sensSlider.value = val.toFixed(2);
        this.sensReadout.textContent = `${val.toFixed(2)}×`;
      }
      if (state.drivingMode !== this.lastDriveModeModal) {
        this.lastDriveModeModal = state.drivingMode;
        this.driveMode2Btn.classList.toggle(
          'is-active',
          state.drivingMode === 'CAMERA_RELATIVE',
        );
        this.driveMode1Btn.classList.toggle(
          'is-active',
          state.drivingMode === 'TANK_STEER',
        );
      }
    }

    // 5. Update tactical toast from M2 events
    if (snapshot.status === 'PLAYING') {
      this.ingestToastEvents(events);
      this.tickToast(dt);
    }

    // 6. Update in-game HUD elements (diffed)
    if (snapshot.levelName !== this.lastStageName) {
      this.lastStageName = snapshot.levelName;
      this.stageBadgeEl.textContent = snapshot.levelName;
    }

    const remainingEnemies = snapshot.enemiesAlive + snapshot.remainingEnemySpawns;
    const enemiesText = `${remainingEnemies} / ${snapshot.totalEnemies}`;
    if (enemiesText !== this.lastEnemiesText) {
      this.lastEnemiesText = enemiesText;
      this.enemiesValueEl.textContent = enemiesText;
    }

    const scoreText = `${snapshot.score}`;
    if (scoreText !== this.lastScoreText) {
      this.lastScoreText = scoreText;
      this.scoreValueEl.textContent = scoreText;
    }

    const player = snapshot.player;
    const shieldRounded = Math.max(
      0,
      Math.min(PLAYER_MAX_SHIELD, Math.ceil(player.shield)),
    );
    if (shieldRounded !== this.lastShield) {
      this.lastShield = shieldRounded;
      for (let i = 0; i < this.shieldSegments.length; i++) {
        this.shieldSegments[i].classList.toggle('is-filled', i < shieldRounded);
      }
    }

    const livesText = `♥ ×${player.lives}`;
    if (livesText !== this.lastLivesText) {
      this.lastLivesText = livesText;
      this.livesValueEl.textContent = livesText;
    }

    const primaryLv = Math.max(1, Math.min(4, player.primaryLevel + 1));
    const primaryText = `主炮 Lv.${primaryLv}`;
    if (primaryText !== this.lastPrimaryText) {
      this.lastPrimaryText = primaryText;
      this.primaryLevelEl.textContent = primaryText;
    }

    const speedLv = Math.max(1, Math.min(4, player.speedLevel + 1));
    const speedText = `移速 Lv.${speedLv}`;
    if (speedText !== this.lastSpeedText) {
      this.lastSpeedText = speedText;
      this.speedLevelEl.textContent = speedText;
    }

    const secName = SECONDARY_LABELS[player.secondaryType];
    if (secName !== this.lastSecName) {
      this.lastSecName = secName;
      this.secondaryNameEl.textContent = secName;
    }

    const secAmmoText = `${player.secondaryAmmo}/${player.secondaryMaxAmmo}`;
    if (secAmmoText !== this.lastSecAmmo) {
      this.lastSecAmmo = secAmmoText;
      this.secondaryAmmoEl.textContent = secAmmoText;
    }

    const secPct =
      player.secondaryMaxAmmo > 0
        ? Math.round((player.secondaryAmmo / player.secondaryMaxAmmo) * 100)
        : 0;
    if (secPct !== this.lastSecPct) {
      this.lastSecPct = secPct;
      this.secondaryFillEl.style.width = `${Math.max(0, Math.min(100, secPct))}%`;
    }

    const equipKey = player.equipment ?? 'NONE';
    if (equipKey !== this.lastEquipmentKey) {
      this.lastEquipmentKey = equipKey;
      this.equipmentBadgeEl.textContent = player.equipment
        ? `装备：${EQUIPMENT_LABELS[player.equipment]}`
        : '装备：标准车体';
      this.equipmentBadgeEl.classList.toggle(
        'has-equipment',
        player.equipment !== null,
      );
      this.equipmentBadgeEl.classList.toggle(
        'is-rainbow',
        player.equipment === 'RAINBOW_FRAME',
      );
    }

    // Active timed status pills above bottom bar
    const helmetSec =
      player.invulnerableTimer > 0.05 ? Math.ceil(player.invulnerableTimer) : 0;
    if (helmetSec !== this.lastHelmetSec) {
      this.lastHelmetSec = helmetSec;
      this.helmetPillEl.style.display = helmetSec > 0 ? 'inline-flex' : 'none';
      if (helmetSec > 0) {
        this.helmetPillEl.textContent = `无敌护盾 ${helmetSec}s`;
      }
    }

    const webSec =
      snapshot.spiderWebTimer > 0.05 ? Math.ceil(snapshot.spiderWebTimer) : 0;
    if (webSec !== this.lastWebSec) {
      this.lastWebSec = webSec;
      this.webPillEl.style.display = webSec > 0 ? 'inline-flex' : 'none';
      if (webSec > 0) {
        this.webPillEl.textContent = `蛛网定身 ${webSec}s`;
      }
    }

    const shovelSec =
      snapshot.baseFortifiedTimer > 0.05
        ? Math.ceil(snapshot.baseFortifiedTimer)
        : 0;
    if (shovelSec !== this.lastShovelSec) {
      this.lastShovelSec = shovelSec;
      this.shovelPillEl.style.display = shovelSec > 0 ? 'inline-flex' : 'none';
      if (shovelSec > 0) {
        this.shovelPillEl.textContent = `基地钢甲 ${shovelSec}s`;
      }
    }

    const slowedSec =
      player.slowedTimer > 0.05 ? Math.ceil(player.slowedTimer) : 0;
    if (slowedSec !== this.lastSlowedSec) {
      this.lastSlowedSec = slowedSec;
      this.slowedPillEl.style.display = slowedSec > 0 ? 'inline-flex' : 'none';
      if (slowedSec > 0) {
        this.slowedPillEl.textContent = `底盘受损减速 ${slowedSec}s`;
      }
    }

    const viewText = state.sniperZoom
      ? '狙击镜 2.5×'
      : state.currentZoom > 0.65
        ? '第一视角'
        : '越肩 3D';
    if (viewText !== this.lastViewText) {
      this.lastViewText = viewText;
      this.viewPillEl.textContent = viewText;
    }

    const driveText =
      state.drivingMode === 'CAMERA_RELATIVE' ? '镜头跟随' : '车头转向';
    if (driveText !== this.lastDriveText) {
      this.lastDriveText = driveText;
      this.drivePillEl.textContent = driveText;
    }

    const showLockPrompt =
      snapshot.status === 'PLAYING' && !state.pointerLocked;
    if (showLockPrompt !== this.lastLockVisible) {
      this.lastLockVisible = showLockPrompt;
      this.lockPromptEl.style.display = showLockPrompt ? 'block' : 'none';
    }

    const showTraining =
      snapshot.status === 'PLAYING' && snapshot.levelId === 'stage-00';
    if (showTraining !== this.lastTrainingVisible) {
      this.lastTrainingVisible = showTraining;
      this.trainingHintEl.style.display = showTraining ? 'flex' : 'none';
    }
  }

  private ingestToastEvents(events: readonly Event3D[]): void {
    if (events.length === 0) return;

    let best: ToastSpec | null = null;
    const consider = (spec: ToastSpec): void => {
      if (!best || spec.priority >= best.priority) {
        best = spec;
      }
    };

    for (const ev of events) {
      switch (ev.type) {
        case 'PICKUP_COLLECTED': {
          if (ev.byTeam === 'PLAYER') {
            consider(describePickupToast(ev.kind));
          }
          break;
        }
        case 'SPIDER_WEB_CAST': {
          consider({
            text: `蜘蛛网！全敌定身 ${Math.round(ev.durationSec)}s`,
            tone: 'purple',
            priority: 4,
          });
          break;
        }
        case 'BASE_FORTIFIED': {
          consider({
            text: `铁铲！基地钢板加固 ${Math.round(ev.durationSec)}s`,
            tone: 'cyan',
            priority: 4,
          });
          break;
        }
        case 'BASE_LIFE_GAINED': {
          consider({
            text: `金鹰！基地生命 +1（耐久 ${ev.lives}）`,
            tone: 'gold',
            priority: 5,
          });
          break;
        }
        case 'FIRE_EXTINGUISHED': {
          consider({
            text: '灭火器！全场火海已扑灭',
            tone: 'cyan',
            priority: 3,
          });
          break;
        }
        case 'MINE_SWEEPER_ACTIVATED': {
          consider({
            text:
              ev.clearedCount > 0
                ? `扫雷器！清除 ${ev.clearedCount} 枚敌军地雷`
                : '扫雷器！战场雷区扫描完毕',
            tone: 'cyan',
            priority: 3,
          });
          break;
        }
        case 'TANK_LAUNCHED': {
          if (ev.tankId === 'player') {
            consider({
              text: '踩中地雷弹飞！',
              tone: 'danger',
              priority: 5,
            });
          }
          break;
        }
        case 'TANK_SLOWED': {
          if (ev.tankId === 'player') {
            consider({
              text: '底盘受损！短时减速',
              tone: 'danger',
              priority: 3,
            });
          }
          break;
        }
        case 'MINE_DETECTED': {
          if (this.mineDetectToastCooldown <= 0 && this.toastTimer <= 0.3) {
            this.mineDetectToastCooldown = 2.6;
            consider({
              text: '雷达侦测到敌军埋设地雷！',
              tone: 'danger',
              priority: 1,
            });
          }
          break;
        }
        default:
          break;
      }
    }

    if (best !== null) {
      const chosen: ToastSpec = best;
      if (this.toastTimer <= 0.25 || chosen.priority >= this.toastPriority) {
        this.showToast(chosen);
      }
    }
  }

  private showToast(spec: ToastSpec): void {
    this.toastTimer = TOAST_DURATION_SEC;
    this.toastPriority = spec.priority;
    this.toastEl.textContent = spec.text;
    this.toastEl.className = `hud-toast-banner tone-${spec.tone}`;
    this.toastEl.style.display = 'block';
    this.toastEl.style.opacity = '1';
  }

  private tickToast(dt: number): void {
    if (this.mineDetectToastCooldown > 0) {
      this.mineDetectToastCooldown = Math.max(0, this.mineDetectToastCooldown - dt);
    }
    if (this.toastTimer <= 0) return;

    this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.toastTimer <= 0) {
      this.toastPriority = 0;
      this.toastEl.style.display = 'none';
      this.toastEl.style.opacity = '0';
      return;
    }

    if (this.toastTimer < TOAST_FADE_SEC) {
      const alpha = this.toastTimer / TOAST_FADE_SEC;
      this.toastEl.style.opacity = alpha.toFixed(3);
    } else if (this.toastEl.style.opacity !== '1') {
      this.toastEl.style.opacity = '1';
    }
  }

  private getThumbnailDataUrl(level: LevelDefinition3D): string {
    const cached = this.thumbnailCache.get(level.id);
    if (cached) return cached;

    renderLevelThumbnail(this.thumbCanvas, level, THUMB_WIDTH, THUMB_HEIGHT);
    const dataUrl = this.thumbCanvas.toDataURL('image/png');
    this.thumbnailCache.set(level.id, dataUrl);
    return dataUrl;
  }

  private syncChapterTabStates(): void {
    for (const [chap, btn] of this.chapterTabBtns) {
      btn.classList.toggle('is-active', chap === this.activeChapter);
    }
  }

  private syncMenuProgress(
    clearedIds: ReadonlySet<string>,
    bestScore: number,
  ): void {
    let campaignCleared = 0;
    for (const group of this.chapters) {
      let count = 0;
      for (const idx of group.indices) {
        const lv = this.levels[idx];
        if (lv && clearedIds.has(lv.id)) {
          count++;
        }
      }
      campaignCleared += count;
      const countEl = this.chapterCountEls.get(group.chapter);
      if (countEl) {
        const complete = count === group.indices.length && count > 0;
        countEl.textContent = complete
          ? `✓ ${count}/${group.indices.length}`
          : `${count}/${group.indices.length}`;
        countEl.classList.toggle('is-complete', complete);
      }
    }

    if (this.trainingClearedBadge && this.trainingStageIndex >= 0) {
      const trainId = this.levels[this.trainingStageIndex]?.id ?? '';
      this.trainingClearedBadge.style.display = clearedIds.has(trainId)
        ? 'inline-flex'
        : 'none';
    }

    this.menuProgressEl.innerHTML = `
      <span>战役进度 <strong>${campaignCleared}/${this.campaignLevelCount}</strong></span>
      <span class="progress-divider">·</span>
      <span>最高战绩 <strong>${bestScore}</strong></span>
    `;
  }

  private renderActiveChapterGrid(): void {
    const group = this.chapters.find((c) => c.chapter === this.activeChapter);
    this.stageGridEl.textContent = '';
    this.renderedCards.clear();

    if (!group) return;

    const frag = document.createDocumentFragment();
    for (const idx of group.indices) {
      const level = this.levels[idx];
      if (!level) continue;

      const isCleared = this.activeClearedSet.has(level.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'stage-card';
      if (idx === this.lastSelectedMenuStage) {
        card.classList.add('is-selected');
      }
      if (isCleared) {
        card.classList.add('is-cleared');
      }

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'stage-thumb-wrap';

      const img = document.createElement('img');
      img.className = 'stage-thumb-img';
      img.alt = level.name;
      img.draggable = false;
      img.src = this.getThumbnailDataUrl(level);
      thumbWrap.appendChild(img);

      if (isCleared) {
        const clearBadge = document.createElement('span');
        clearBadge.className = 'stage-cleared-badge';
        clearBadge.textContent = '✓ 已通关';
        thumbWrap.appendChild(clearBadge);
      }

      const groundTag = document.createElement('span');
      groundTag.className = 'stage-ground-badge';
      groundTag.textContent = level.groundStyle.label;
      thumbWrap.appendChild(groundTag);

      const info = document.createElement('div');
      info.className = 'stage-card-info';
      info.innerHTML = `
        <div class="stage-card-top">
          <span class="stage-card-name">${level.name}</span>
          <span class="stage-card-enemies">${level.enemyWave.length} 敌</span>
        </div>
        <p class="stage-card-desc">${level.subtitle}</p>
      `;

      card.appendChild(thumbWrap);
      card.appendChild(info);

      card.addEventListener('click', () => {
        this.callbacks.onUiClick?.();
        this.callbacks.onSelectPreviewStage(idx);
      });
      card.addEventListener('dblclick', () => {
        this.callbacks.onUiClick?.();
        this.callbacks.onStartStage(idx);
      });

      this.renderedCards.set(idx, card);
      frag.appendChild(card);
    }

    this.stageGridEl.appendChild(frag);
  }

  private syncSelectedStageVisuals(selectedIdx: number): void {
    const sel = this.levels[selectedIdx];
    if (this.trainingPillBtn) {
      this.trainingPillBtn.classList.toggle(
        'is-selected',
        selectedIdx === this.trainingStageIndex,
      );
    }

    for (const [idx, card] of this.renderedCards) {
      card.classList.toggle('is-selected', idx === selectedIdx);
    }

    if (sel) {
      this.menuStartBtn.textContent = `出击：${sel.name}`;
      const chapText = sel.chapter === 0 ? '实弹训练靶场' : `第${sel.chapter}章`;
      this.menuSelectedInfoEl.innerHTML = `
        <span class="selected-stage-tag">${chapText}</span>
        <strong class="selected-stage-name">${sel.name}</strong>
        <span class="selected-stage-sub">${sel.subtitle}</span>
      `;
    }
  }

  private syncOverlayVisibility(state: StatusOverlayFrameState): void {
    const { snapshot } = state;
    const isMenu = snapshot.status === 'MENU';
    const isModal =
      snapshot.status === 'PAUSED' ||
      snapshot.status === 'STAGE_CLEAR' ||
      snapshot.status === 'GAME_OVER';

    this.menuOverlay.style.display = isMenu ? 'flex' : 'none';
    this.gameplayHud.style.display = isMenu ? 'none' : 'block';
    this.modalOverlay.style.display = isModal ? 'flex' : 'none';

    if (!isModal) return;

    if (snapshot.status === 'PAUSED') {
      this.modalTitleEl.textContent = '战术暂停';
      this.modalSubtitleEl.textContent = `${snapshot.levelName} · 按 ESC 或点击“继续战斗”恢复瞄准`;
      this.modalStatsEl.style.display = 'none';
      this.modalSettingsBlock.style.display = 'flex';
      this.btnResume.style.display = 'inline-flex';
      this.btnNext.style.display = 'none';
      this.btnRestart.textContent = '重新开始本关';
      // Force settings refresh on open
      this.lastDriveModeModal = null;
      this.sensSlider.value = state.sensitivityMultiplier.toFixed(2);
      this.sensReadout.textContent = `${state.sensitivityMultiplier.toFixed(2)}×`;
    } else if (snapshot.status === 'STAGE_CLEAR') {
      this.modalTitleEl.textContent = '关卡胜利！';
      this.modalSubtitleEl.textContent = `已肃清 ${snapshot.levelName} 全部敌军装甲部队`;
      this.modalStatsEl.style.display = 'flex';
      this.modalStatsEl.innerHTML = `
        <div class="stat-box"><span>战绩得分</span><strong>${snapshot.score}</strong></div>
        <div class="stat-box"><span>历史最高</span><strong>${Math.max(state.bestScore, snapshot.score)}</strong></div>
        <div class="stat-box"><span>剩余生命</span><strong>${snapshot.player.lives}</strong></div>
        <div class="stat-box"><span>金鹰耐久</span><strong>${snapshot.base.lives}/${snapshot.base.maxLives}</strong></div>
      `;
      this.modalSettingsBlock.style.display = 'none';
      this.btnResume.style.display = 'none';
      this.btnNext.style.display = state.hasNextLevel ? 'inline-flex' : 'none';
      this.btnRestart.textContent = '再战本关';
    } else if (snapshot.status === 'GAME_OVER') {
      this.modalTitleEl.textContent = '任务失败';
      this.modalSubtitleEl.textContent =
        snapshot.gameOverReason === 'BASE_DESTROYED'
          ? '金鹰基地已被敌军摧毁'
          : '我方坦克已全部阵亡';
      this.modalStatsEl.style.display = 'flex';
      this.modalStatsEl.innerHTML = `
        <div class="stat-box"><span>本局得分</span><strong>${snapshot.score}</strong></div>
        <div class="stat-box"><span>历史最高</span><strong>${Math.max(state.bestScore, snapshot.score)}</strong></div>
        <div class="stat-box"><span>击毁敌军</span><strong>${snapshot.totalEnemies - snapshot.enemiesAlive - snapshot.remainingEnemySpawns}/${snapshot.totalEnemies}</strong></div>
      `;
      this.modalSettingsBlock.style.display = 'none';
      this.btnResume.style.display = 'none';
      this.btnNext.style.display = 'none';
      this.btnRestart.textContent = '重新挑战';
    }
  }

  dispose(): void {
    this.thumbnailCache.clear();
    this.root.remove();
  }
}
