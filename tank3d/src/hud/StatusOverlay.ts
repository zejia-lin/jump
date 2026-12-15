import { PLAYER_MAX_SHIELD } from '../sim/constants.ts';
import type {
  DrivingMode3D,
  EquipmentType3D,
  GameStatus3D,
  LevelDefinition3D,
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
  pointerLocked: boolean;
  currentZoom: number;
  sniperZoom: boolean;
  drivingMode: DrivingMode3D;
  sensitivityMultiplier: number;
  muted: boolean;
  selectedMenuStageIndex: number;
  hasNextLevel: boolean;
}

const SECONDARY_LABELS: Record<SecondaryWeaponType3D, string> = {
  MACHINE_GUN: '同轴机枪',
  AP_SHELL: '穿甲弹 AP',
  HE_SHELL: '高爆弹 HE',
  FLAME_SHELL: '火焰弹',
  MINE: '反坦克雷',
};

const EQUIPMENT_LABELS: Record<EquipmentType3D, string> = {
  AMPHIBIOUS: '水陆气垫',
  SNOW_TREADS: '雪地履带',
  FRONTAL_ARMOR: '前置钢盾',
  CAMOUFLAGE: '迷彩涂装',
  RAINBOW_FRAME: '彩虹车架',
};

/**
 * Unified 3D HUD & Overlay Controller:
 * - Minimal translucent top-left & bottom-center tactical HUD during gameplay
 * - Click-to-lock pointer pill & stage-00 training range keybar
 * - Sleek 3D Title & Stage Selector over the live orbiting 3D battlefield
 * - Pause / Settings / Stage Clear / Game Over modal with live sensitivity & driving mode controls
 */
export class StatusOverlay {
  private readonly levels: readonly LevelDefinition3D[];
  private readonly callbacks: StatusOverlayCallbacks;

  private readonly root: HTMLDivElement;

  // In-game HUD elements
  private readonly gameplayHud: HTMLDivElement;
  private readonly stageBadgeEl: HTMLSpanElement;
  private readonly enemiesValueEl: HTMLSpanElement;
  private readonly scoreValueEl: HTMLSpanElement;
  private readonly hudMuteBtn: HTMLButtonElement;
  private readonly shieldSegments: HTMLSpanElement[] = [];
  private readonly livesValueEl: HTMLSpanElement;
  private readonly primaryLevelEl: HTMLSpanElement;
  private readonly secondaryNameEl: HTMLSpanElement;
  private readonly secondaryAmmoEl: HTMLSpanElement;
  private readonly secondaryFillEl: HTMLDivElement;
  private readonly equipmentBadgeEl: HTMLSpanElement;
  private readonly viewPillEl: HTMLSpanElement;
  private readonly drivePillEl: HTMLSpanElement;
  private readonly lockPromptEl: HTMLDivElement;
  private readonly trainingHintEl: HTMLDivElement;

  // Title / Stage Selector overlay
  private readonly menuOverlay: HTMLDivElement;
  private readonly stageCards: HTMLButtonElement[] = [];
  private readonly menuStartBtn: HTMLButtonElement;
  private readonly menuMuteBtn: HTMLButtonElement;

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

  // Diff cache to avoid redundant DOM writes at 60fps
  private lastStatus: GameStatus3D | null = null;
  private lastStageName = '';
  private lastEnemiesText = '';
  private lastScoreText = '';
  private lastShield = -1;
  private lastLivesText = '';
  private lastPrimaryText = '';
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
  private lastDriveModeModal: DrivingMode3D | null = null;

  constructor(
    container: HTMLElement,
    levels: readonly LevelDefinition3D[],
    callbacks: StatusOverlayCallbacks,
  ) {
    this.levels = levels;
    this.callbacks = callbacks;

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

    // Click-to-capture pointer lock prompt pill
    this.lockPromptEl = document.createElement('div');
    this.lockPromptEl.className = 'hud-lock-prompt';
    this.lockPromptEl.textContent =
      '点击画面锁定鼠标瞄准 · WASD 自由移动 · 左键主炮 · 右键副武器 · 滚轮/V 切视角';

    // Stage-00 Training Range unobtrusive bottom-left keybar
    this.trainingHintEl = document.createElement('div');
    this.trainingHintEl.className = 'hud-training-hint';
    this.trainingHintEl.innerHTML =
      '<span class="key-pill">1-4</span> 切换测试副武器 (机枪/AP/HE/火焰) &nbsp;·&nbsp; <span class="key-pill">5-0</span> 切换3D装备';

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

    // Primary + Secondary weapon block
    const weaponBlock = document.createElement('div');
    weaponBlock.className = 'hud-bar-section hud-weapon-section';
    const weaponTop = document.createElement('div');
    weaponTop.className = 'hud-bar-caption';
    this.primaryLevelEl = document.createElement('span');
    this.primaryLevelEl.className = 'hud-primary-tag';
    this.secondaryNameEl = document.createElement('span');
    this.secondaryNameEl.className = 'hud-sec-name';
    this.secondaryAmmoEl = document.createElement('span');
    this.secondaryAmmoEl.className = 'hud-sec-ammo';
    weaponTop.appendChild(this.primaryLevelEl);
    weaponTop.appendChild(this.secondaryNameEl);
    weaponTop.appendChild(this.secondaryAmmoEl);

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
    this.gameplayHud.appendChild(this.lockPromptEl);
    this.gameplayHud.appendChild(this.trainingHintEl);
    this.gameplayHud.appendChild(bottomBar);

    // =========================================================================
    // 2. SLEEK 3D TITLE & STAGE SELECTOR OVERLAY (MENU)
    // =========================================================================
    this.menuOverlay = document.createElement('div');
    this.menuOverlay.className = 'menu-overlay';

    const menuPanel = document.createElement('div');
    menuPanel.className = 'menu-panel';

    const menuHeader = document.createElement('div');
    menuHeader.className = 'menu-header';
    menuHeader.innerHTML = `
      <div class="menu-title-block">
        <div class="menu-eyebrow">TANK 2004 · 3D INDEPENDENT REMAKE · M1</div>
        <h1 class="menu-title">坦克大战 2004 <span>3D</span></h1>
        <p class="menu-subtitle">立体体素掩体破坏 · 越肩/潜望镜双视角 · 经典原声空间混音</p>
      </div>
    `;
    this.menuMuteBtn = document.createElement('button');
    this.menuMuteBtn.type = 'button';
    this.menuMuteBtn.className = 'btn-ghost menu-mute-btn';
    this.menuMuteBtn.addEventListener('click', () => {
      this.callbacks.onToggleMute();
    });
    menuHeader.appendChild(this.menuMuteBtn);

    const stageGrid = document.createElement('div');
    stageGrid.className = 'stage-grid';

    this.levels.forEach((level, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'stage-card';

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'stage-thumb-wrap';
      const canvas = document.createElement('canvas');
      canvas.className = 'stage-thumb-canvas';
      canvas.style.width = '100%';
      canvas.style.height = '112px';
      thumbWrap.appendChild(canvas);

      const groundTag = document.createElement('span');
      groundTag.className = 'stage-ground-badge';
      groundTag.textContent = level.groundStyle.label;
      thumbWrap.appendChild(groundTag);

      const info = document.createElement('div');
      info.className = 'stage-card-info';
      info.innerHTML = `
        <div class="stage-card-top">
          <span class="stage-card-name">${level.name}</span>
          <span class="stage-card-enemies">${level.enemyWave.length} 辆敌军</span>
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

      this.stageCards.push(card);
      stageGrid.appendChild(card);

      // Render crisp 2D radar thumbnail once card is created
      requestAnimationFrame(() => renderLevelThumbnail(canvas, level));
    });

    const menuFooter = document.createElement('div');
    menuFooter.className = 'menu-footer';

    const controlsLegend = document.createElement('div');
    controlsLegend.className = 'controls-legend';
    controlsLegend.innerHTML = `
      <div class="legend-title">默认操控 · 组合1 + 模式2（镜头相对自由移动）</div>
      <div class="legend-items">
        <span><kbd>WASD</kbd> 自由移动</span>
        <span><kbd>鼠标</kbd> 瞄准炮塔</span>
        <span><kbd>左键</kbd> 连发主炮</span>
        <span><kbd>右键</kbd>/<kbd>Space</kbd> 副武器</span>
        <span><kbd>滚轮</kbd>/<kbd>V</kbd> 越肩↔第一视角</span>
        <span><kbd>Shift</kbd> 狙击镜</span>
        <span><kbd>ESC</kbd> 暂停与设置</span>
      </div>
    `;

    this.menuStartBtn = document.createElement('button');
    this.menuStartBtn.type = 'button';
    this.menuStartBtn.className = 'btn-primary menu-start-btn';
    this.menuStartBtn.textContent = '开始出击';
    this.menuStartBtn.addEventListener('click', () => {
      this.callbacks.onUiClick?.();
      this.callbacks.onStartStage(Math.max(0, this.lastSelectedMenuStage));
    });

    menuFooter.appendChild(controlsLegend);
    menuFooter.appendChild(this.menuStartBtn);

    menuPanel.appendChild(menuHeader);
    menuPanel.appendChild(stageGrid);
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
  }

  update(state: StatusOverlayFrameState): void {
    const { snapshot } = state;

    // 1. Update status-driven screen visibility
    if (snapshot.status !== this.lastStatus) {
      this.lastStatus = snapshot.status;
      this.syncOverlayVisibility(state);
    }

    // 2. Sync mute button text
    if (state.muted !== this.lastMuted) {
      this.lastMuted = state.muted;
      this.hudMuteBtn.textContent = state.muted ? '🔇' : '🔊';
      this.menuMuteBtn.textContent = state.muted ? '🔇 音效已静音' : '🔊 音效开启';
      this.modalMuteBtn.textContent = state.muted ? '🔇 已静音 (点击开启)' : '🔊 开启中 (点击静音)';
    }

    // 3. Menu selected card sync
    if (snapshot.status === 'MENU') {
      if (state.selectedMenuStageIndex !== this.lastSelectedMenuStage) {
        this.lastSelectedMenuStage = state.selectedMenuStageIndex;
        this.stageCards.forEach((card, i) => {
          card.classList.toggle('is-selected', i === state.selectedMenuStageIndex);
        });
        const sel = this.levels[state.selectedMenuStageIndex];
        if (sel) {
          this.menuStartBtn.textContent = `出击：${sel.name}`;
        }
      }
      return;
    }

    // 4. Sync modal settings state while paused/end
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

    // 5. Update in-game HUD elements (diffed)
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

    const primaryText = `主炮 Lv.${player.primaryLevel + 1}`;
    if (primaryText !== this.lastPrimaryText) {
      this.lastPrimaryText = primaryText;
      this.primaryLevelEl.textContent = primaryText;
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
        <div class="stat-box"><span>击毁敌军</span><strong>${snapshot.totalEnemies - snapshot.enemiesAlive - snapshot.remainingEnemySpawns}/${snapshot.totalEnemies}</strong></div>
      `;
      this.modalSettingsBlock.style.display = 'none';
      this.btnResume.style.display = 'none';
      this.btnNext.style.display = 'none';
      this.btnRestart.textContent = '重新挑战';
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
