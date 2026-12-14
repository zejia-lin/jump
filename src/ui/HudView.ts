import type {
  EquipmentType,
  GameSnapshot,
  PlayerId,
  SecondaryWeaponType,
  TankState,
} from '../core/types.ts';
import type { KeyBindingsConfig } from '../input/KeyBindings.ts';
import { KeyBindingsManager, formatKeyCode } from '../input/KeyBindings.ts';

export interface HudViewOptions {
  onPauseClick?: () => void;
  onKeySettingsClick?: () => void;
}

const SECONDARY_LABELS: Record<SecondaryWeaponType, string> = {
  MACHINE_GUN: 'Machine Gun',
  AP_SHELL: 'AP Shell',
  HE_SHELL: 'HE Shell',
  FLAME_SHELL: 'Flame Shell',
  MINE_NORMAL: 'Mine Lv.1',
  MINE_HEAVY: 'Mine Lv.2',
  MINE_SUPER: 'Mine Lv.3',
};

const EQUIPMENT_LABELS: Record<EquipmentType, string> = {
  AMPHIBIOUS: 'Amphibious',
  SNOW_TREADS: 'Snow Treads',
  FRONTAL_ARMOR: 'Front Armor',
  CAMOUFLAGE: 'Camouflage',
};

interface PlayerPanelRefs {
  root: HTMLElement;
  statusBadge: HTMLSpanElement;
  scoreValue: HTMLSpanElement;
  livesValue: HTMLSpanElement;
  shieldPips: HTMLDivElement;
  shieldNote: HTMLSpanElement;
  primaryLevel: HTMLSpanElement;
  primaryPips: HTMLDivElement;
  speedLevel: HTMLSpanElement;
  speedPips: HTMLDivElement;
  secondaryName: HTMLSpanElement;
  secondaryAmmo: HTMLSpanElement;
  secondaryBarFill: HTMLDivElement;
  equipmentName: HTMLSpanElement;
  equipmentBadge: HTMLSpanElement;
  keyHint: HTMLDivElement;
  standbyNote: HTMLDivElement;
  statsBody: HTMLDivElement;
}

export class HudView {
  private readonly container: HTMLElement;
  private readonly keyBindings: KeyBindingsManager;
  private readonly options: HudViewOptions;

  private readonly shell: HTMLDivElement;
  private readonly stageTitle: HTMLSpanElement;
  private readonly modeBadge: HTMLSpanElement;
  private readonly enemyCountText: HTMLSpanElement;
  private readonly enemyGrid: HTMLDivElement;
  private readonly baseStatusBadge: HTMLSpanElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly canvasHost: HTMLDivElement;
  private readonly overlayHost: HTMLDivElement;
  private readonly playerPanels: Record<PlayerId, PlayerPanelRefs>;

  private readonly unsubscribeBindings: () => void;
  private lastEnemyMatrixKey = '';
  private lastSignature: Record<PlayerId, string> = { 1: '', 2: '' };
  private lastMode: '1P' | '2P' = '1P';

  constructor(
    container: HTMLElement,
    keyBindings: KeyBindingsManager,
    options: HudViewOptions = {},
  ) {
    this.container = container;
    this.keyBindings = keyBindings;
    this.options = options;

    this.shell = document.createElement('div');
    this.shell.className = 't2004-shell is-mode-1p';

    // Top command bar
    const topBar = document.createElement('header');
    topBar.className = 't2004-topbar';

    const stageGroup = document.createElement('div');
    stageGroup.className = 't2004-topbar-group';

    const brand = document.createElement('span');
    brand.className = 't2004-topbar-brand';
    brand.textContent = 'TANK 2004';

    this.modeBadge = document.createElement('span');
    this.modeBadge.className = 't2004-pill t2004-pill-mode';
    this.modeBadge.textContent = '1P';

    this.stageTitle = document.createElement('span');
    this.stageTitle.className = 't2004-stage-title';
    this.stageTitle.textContent = 'STAGE 01';

    stageGroup.append(brand, this.modeBadge, this.stageTitle);

    const statusGroup = document.createElement('div');
    statusGroup.className = 't2004-topbar-center';

    const enemyWrap = document.createElement('div');
    enemyWrap.className = 't2004-enemy-counter';

    const enemyLabel = document.createElement('span');
    enemyLabel.className = 't2004-meta-label';
    enemyLabel.textContent = 'HOSTILES';

    this.enemyCountText = document.createElement('span');
    this.enemyCountText.className = 't2004-enemy-num';
    this.enemyCountText.textContent = '0';

    this.enemyGrid = document.createElement('div');
    this.enemyGrid.className = 't2004-enemy-grid';
    this.enemyGrid.setAttribute('aria-label', 'Remaining enemies');

    enemyWrap.append(enemyLabel, this.enemyCountText, this.enemyGrid);

    this.baseStatusBadge = document.createElement('span');
    this.baseStatusBadge.className = 't2004-base-badge is-secure';
    this.baseStatusBadge.textContent = 'EAGLE HQ: SECURE';

    statusGroup.append(enemyWrap, this.baseStatusBadge);

    const controlGroup = document.createElement('div');
    controlGroup.className = 't2004-topbar-actions';

    const keysBtn = document.createElement('button');
    keysBtn.type = 'button';
    keysBtn.className = 't2004-btn t2004-btn-ghost t2004-btn-sm';
    keysBtn.textContent = 'KEYS';
    keysBtn.addEventListener('click', () => {
      this.options.onKeySettingsClick?.();
    });

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 't2004-btn t2004-btn-ghost t2004-btn-sm';
    this.pauseBtn.textContent = 'PAUSE [P]';
    this.pauseBtn.addEventListener('click', () => {
      this.options.onPauseClick?.();
    });

    controlGroup.append(keysBtn, this.pauseBtn);
    topBar.append(stageGroup, statusGroup, controlGroup);

    // Main 3-column arena layout: [1P HUD] [2D Canvas Stage] [2P HUD]
    const arenaRow = document.createElement('main');
    arenaRow.className = 't2004-arena-row';

    this.playerPanels = {
      1: this.createPlayerPanel(1),
      2: this.createPlayerPanel(2),
    };

    const centerColumn = document.createElement('div');
    centerColumn.className = 't2004-stage-column';

    this.canvasHost = document.createElement('div');
    this.canvasHost.className = 't2004-canvas-host';

    this.overlayHost = document.createElement('div');
    this.overlayHost.className = 't2004-overlay-host';

    centerColumn.append(this.canvasHost);
    arenaRow.append(this.playerPanels[1].root, centerColumn, this.playerPanels[2].root);

    this.shell.append(topBar, arenaRow, this.overlayHost);
    this.container.append(this.shell);

    this.unsubscribeBindings = this.keyBindings.subscribe((bindings) => {
      this.renderKeyHints(bindings);
    });
    this.renderKeyHints(this.keyBindings.getBindings());
  }

  getCanvasHost(): HTMLElement {
    return this.canvasHost;
  }

  getOverlayHost(): HTMLElement {
    return this.overlayHost;
  }

  getShellElement(): HTMLElement {
    return this.shell;
  }

  update(snapshot: GameSnapshot): void {
    const stageNum = String(snapshot.levelIndex + 1).padStart(2, '0');
    const titleText = `STAGE ${stageNum} • ${snapshot.levelName}`;
    if (this.stageTitle.textContent !== titleText) {
      this.stageTitle.textContent = titleText;
    }

    const modeText = snapshot.mode === '2P' ? '2P CO-OP' : '1P SOLO';
    if (this.modeBadge.textContent !== modeText) {
      this.modeBadge.textContent = modeText;
    }

    if (this.lastMode !== snapshot.mode) {
      this.lastMode = snapshot.mode;
      this.shell.classList.toggle('is-mode-2p', snapshot.mode === '2P');
      this.shell.classList.toggle('is-mode-1p', snapshot.mode !== '2P');
    }

    const totalRemaining = snapshot.remainingEnemySpawns + snapshot.enemiesAlive;
    const countText = `${totalRemaining} (${snapshot.enemiesAlive} ACTIVE)`;
    if (this.enemyCountText.textContent !== countText) {
      this.enemyCountText.textContent = countText;
    }

    this.renderEnemyMatrix(snapshot.remainingEnemySpawns, snapshot.enemiesAlive);

    // Eagle base status
    if (!snapshot.base.alive) {
      this.baseStatusBadge.textContent = 'EAGLE HQ: DESTROYED';
      this.baseStatusBadge.className = 't2004-base-badge is-destroyed';
    } else if (snapshot.base.fortifiedTimer > 0) {
      this.baseStatusBadge.textContent = `EAGLE HQ: STEEL ${Math.ceil(snapshot.base.fortifiedTimer)}s`;
      this.baseStatusBadge.className = 't2004-base-badge is-fortified';
    } else {
      this.baseStatusBadge.textContent = 'EAGLE HQ: SECURE';
      this.baseStatusBadge.className = 't2004-base-badge is-secure';
    }

    const canPause = snapshot.status === 'PLAYING' || snapshot.status === 'PAUSED';
    this.pauseBtn.disabled = !canPause;
    this.pauseBtn.textContent = snapshot.status === 'PAUSED' ? 'RESUME [P]' : 'PAUSE [P]';

    const p1 = snapshot.players.find((t) => t.playerId === 1) ?? null;
    const p2 = snapshot.players.find((t) => t.playerId === 2) ?? null;

    this.updatePlayerPanel(1, p1, snapshot.score[1], true);
    this.updatePlayerPanel(2, p2, snapshot.score[2], snapshot.mode === '2P');
  }

  destroy(): void {
    this.unsubscribeBindings();
    this.shell.remove();
  }

  private createPlayerPanel(player: PlayerId): PlayerPanelRefs {
    const root = document.createElement('aside');
    root.className = `t2004-player-panel t2004-p${player}`;

    const header = document.createElement('div');
    header.className = 't2004-panel-header';

    const tag = document.createElement('span');
    tag.className = `t2004-player-tag t2004-tag-p${player}`;
    tag.textContent = player === 1 ? '1P AMBER' : '2P EMERALD';

    const statusBadge = document.createElement('span');
    statusBadge.className = 't2004-status-chip';
    statusBadge.textContent = 'READY';

    header.append(tag, statusBadge);

    const standbyNote = document.createElement('div');
    standbyNote.className = 't2004-standby-card t2004-hidden';
    standbyNote.innerHTML =
      '<div class="t2004-standby-title">2P STANDBY</div><div class="t2004-standby-desc">Select <b>2 PLAYERS</b> from Title Menu for dual-tank co-op.</div>';

    const statsBody = document.createElement('div');
    statsBody.className = 't2004-stats-body';

    // Score & Lives row
    const topMetrics = document.createElement('div');
    topMetrics.className = 't2004-metric-row';

    const scoreBox = document.createElement('div');
    scoreBox.className = 't2004-metric-box';
    const scoreLbl = document.createElement('span');
    scoreLbl.className = 't2004-metric-label';
    scoreLbl.textContent = 'SCORE';
    const scoreValue = document.createElement('span');
    scoreValue.className = 't2004-metric-value';
    scoreValue.textContent = '0';
    scoreBox.append(scoreLbl, scoreValue);

    const livesBox = document.createElement('div');
    livesBox.className = 't2004-metric-box';
    const livesLbl = document.createElement('span');
    livesLbl.className = 't2004-metric-label';
    livesLbl.textContent = 'LIVES';
    const livesValue = document.createElement('span');
    livesValue.className = 't2004-metric-value t2004-lives-val';
    livesValue.textContent = '3';
    livesBox.append(livesLbl, livesValue);

    topMetrics.append(scoreBox, livesBox);

    // Shield pips
    const shieldBlock = document.createElement('div');
    shieldBlock.className = 't2004-stat-block';
    const shieldHead = document.createElement('div');
    shieldHead.className = 't2004-stat-head';
    const shieldLbl = document.createElement('span');
    shieldLbl.className = 't2004-metric-label';
    shieldLbl.textContent = 'SHIELD';
    const shieldNote = document.createElement('span');
    shieldNote.className = 't2004-stat-note';
    shieldNote.textContent = '0 / 3';
    shieldHead.append(shieldLbl, shieldNote);
    const shieldPips = document.createElement('div');
    shieldPips.className = 't2004-pips t2004-shield-pips';
    shieldBlock.append(shieldHead, shieldPips);

    // Primary Lv
    const primaryBlock = document.createElement('div');
    primaryBlock.className = 't2004-stat-block';
    const primaryHead = document.createElement('div');
    primaryHead.className = 't2004-stat-head';
    const primaryLbl = document.createElement('span');
    primaryLbl.className = 't2004-metric-label';
    primaryLbl.textContent = 'PRIMARY CANNON';
    const primaryLevel = document.createElement('span');
    primaryLevel.className = 't2004-stat-note';
    primaryLevel.textContent = 'Lv.0';
    primaryHead.append(primaryLbl, primaryLevel);
    const primaryPips = document.createElement('div');
    primaryPips.className = 't2004-pips t2004-level-pips';
    primaryBlock.append(primaryHead, primaryPips);

    // Speed Lv
    const speedBlock = document.createElement('div');
    speedBlock.className = 't2004-stat-block';
    const speedHead = document.createElement('div');
    speedHead.className = 't2004-stat-head';
    const speedLbl = document.createElement('span');
    speedLbl.className = 't2004-metric-label';
    speedLbl.textContent = 'DRIVE SPEED';
    const speedLevel = document.createElement('span');
    speedLevel.className = 't2004-stat-note';
    speedLevel.textContent = 'Lv.0';
    speedHead.append(speedLbl, speedLevel);
    const speedPips = document.createElement('div');
    speedPips.className = 't2004-pips t2004-speed-pips';
    speedBlock.append(speedHead, speedPips);

    // Secondary weapon slot
    const secondaryBlock = document.createElement('div');
    secondaryBlock.className = 't2004-slot-card';
    const secondaryHead = document.createElement('div');
    secondaryHead.className = 't2004-stat-head';
    const secLbl = document.createElement('span');
    secLbl.className = 't2004-metric-label';
    secLbl.textContent = 'SECONDARY';
    const secondaryAmmo = document.createElement('span');
    secondaryAmmo.className = 't2004-slot-ammo';
    secondaryAmmo.textContent = '--';
    secondaryHead.append(secLbl, secondaryAmmo);
    const secondaryName = document.createElement('div');
    secondaryName.className = 't2004-slot-name';
    secondaryName.textContent = 'EMPTY SLOT';
    const secondaryBar = document.createElement('div');
    secondaryBar.className = 't2004-ammo-track';
    const secondaryBarFill = document.createElement('div');
    secondaryBarFill.className = 't2004-ammo-fill';
    secondaryBar.append(secondaryBarFill);
    secondaryBlock.append(secondaryHead, secondaryName, secondaryBar);

    // Equipment slot
    const equipBlock = document.createElement('div');
    equipBlock.className = 't2004-slot-card';
    const equipHead = document.createElement('div');
    equipHead.className = 't2004-stat-head';
    const equipLbl = document.createElement('span');
    equipLbl.className = 't2004-metric-label';
    equipLbl.textContent = 'EQUIPMENT';
    const equipmentBadge = document.createElement('span');
    equipmentBadge.className = 't2004-equip-badge';
    equipmentBadge.textContent = 'NONE';
    equipHead.append(equipLbl, equipmentBadge);
    const equipmentName = document.createElement('div');
    equipmentName.className = 't2004-slot-name';
    equipmentName.textContent = 'NO GEAR EQUIPPED';
    equipBlock.append(equipHead, equipmentName);

    statsBody.append(
      topMetrics,
      shieldBlock,
      primaryBlock,
      speedBlock,
      secondaryBlock,
      equipBlock,
    );

    const keyHint = document.createElement('div');
    keyHint.className = 't2004-keyhint-card';

    root.append(header, standbyNote, statsBody, keyHint);

    return {
      root,
      statusBadge,
      scoreValue,
      livesValue,
      shieldPips,
      shieldNote,
      primaryLevel,
      primaryPips,
      speedLevel,
      speedPips,
      secondaryName,
      secondaryAmmo,
      secondaryBarFill,
      equipmentName,
      equipmentBadge,
      keyHint,
      standbyNote,
      statsBody,
    };
  }

  private updatePlayerPanel(
    playerId: PlayerId,
    tank: TankState | null,
    score: number,
    activeInMode: boolean,
  ): void {
    const refs = this.playerPanels[playerId];
    const sig = activeInMode
      ? tank
        ? [
            'A',
            score,
            tank.alive ? 1 : 0,
            tank.lives,
            Math.ceil(tank.respawnTimer * 2),
            tank.shield,
            tank.maxShield,
            tank.invulnerableTimer > 0 ? Math.ceil(tank.invulnerableTimer) : 0,
            tank.primaryLevel,
            tank.speedLevel,
            tank.secondary ? `${tank.secondary.type}:${tank.secondary.ammo}/${tank.secondary.maxAmmo}` : 'NONE',
            tank.equipment ?? 'NONE',
          ].join('|')
        : `M|${score}`
      : 'STANDBY';

    if (this.lastSignature[playerId] === sig) {
      return;
    }
    this.lastSignature[playerId] = sig;

    if (!activeInMode) {
      refs.root.classList.add('is-standby');
      refs.standbyNote.classList.remove('t2004-hidden');
      refs.statsBody.classList.add('t2004-hidden');
      refs.statusBadge.textContent = 'STANDBY';
      refs.statusBadge.dataset.state = 'standby';
      return;
    }

    refs.root.classList.remove('is-standby');
    refs.standbyNote.classList.add('t2004-hidden');
    refs.statsBody.classList.remove('t2004-hidden');

    refs.scoreValue.textContent = String(score);

    if (!tank) {
      refs.statusBadge.textContent = 'READY';
      refs.statusBadge.dataset.state = 'ready';
      refs.livesValue.textContent = '0';
      this.renderPips(refs.shieldPips, 0, 3);
      refs.shieldNote.textContent = '0 / 3';
      this.renderPips(refs.primaryPips, 0, 3);
      refs.primaryLevel.textContent = 'Lv.0';
      this.renderPips(refs.speedPips, 0, 3);
      refs.speedLevel.textContent = 'Lv.0';
      refs.secondaryName.textContent = 'EMPTY SLOT';
      refs.secondaryAmmo.textContent = '--';
      refs.secondaryBarFill.style.width = '0%';
      refs.equipmentName.textContent = 'NO GEAR EQUIPPED';
      refs.equipmentBadge.textContent = 'NONE';
      return;
    }

    if (tank.alive) {
      if (tank.invulnerableTimer > 0) {
        refs.statusBadge.textContent = `SHIELD ${Math.ceil(tank.invulnerableTimer)}s`;
        refs.statusBadge.dataset.state = 'invuln';
      } else {
        refs.statusBadge.textContent = 'ACTIVE';
        refs.statusBadge.dataset.state = 'active';
      }
    } else if (tank.lives > 0 && tank.respawnTimer > 0) {
      refs.statusBadge.textContent = `RESPAWN ${tank.respawnTimer.toFixed(1)}s`;
      refs.statusBadge.dataset.state = 'respawn';
    } else {
      refs.statusBadge.textContent = 'K.I.A.';
      refs.statusBadge.dataset.state = 'dead';
    }

    refs.livesValue.textContent = `×${tank.lives}`;

    const maxShield = Math.max(1, tank.maxShield);
    this.renderPips(refs.shieldPips, tank.shield, maxShield);
    refs.shieldNote.textContent =
      tank.invulnerableTimer > 0
        ? `${tank.shield}/${maxShield} + INV`
        : `${tank.shield} / ${maxShield}`;

    refs.primaryLevel.textContent = `Lv.${tank.primaryLevel}`;
    this.renderPips(refs.primaryPips, tank.primaryLevel, 3);

    refs.speedLevel.textContent = `Lv.${tank.speedLevel}`;
    this.renderPips(refs.speedPips, tank.speedLevel, 3);

    if (tank.secondary && tank.secondary.ammo > 0) {
      refs.secondaryName.textContent = SECONDARY_LABELS[tank.secondary.type];
      refs.secondaryAmmo.textContent = `${tank.secondary.ammo}/${tank.secondary.maxAmmo}`;
      const pct = Math.max(
        0,
        Math.min(100, (tank.secondary.ammo / Math.max(1, tank.secondary.maxAmmo)) * 100),
      );
      refs.secondaryBarFill.style.width = `${pct}%`;
    } else {
      refs.secondaryName.textContent = 'EMPTY SLOT';
      refs.secondaryAmmo.textContent = '--';
      refs.secondaryBarFill.style.width = '0%';
    }

    if (tank.equipment) {
      refs.equipmentName.textContent = EQUIPMENT_LABELS[tank.equipment];
      refs.equipmentBadge.textContent = 'ACTIVE';
      refs.equipmentBadge.classList.add('is-equipped');
    } else {
      refs.equipmentName.textContent = 'NO GEAR EQUIPPED';
      refs.equipmentBadge.textContent = 'NONE';
      refs.equipmentBadge.classList.remove('is-equipped');
    }
  }

  private renderPips(host: HTMLDivElement, filled: number, total: number): void {
    host.innerHTML = '';
    for (let i = 0; i < total; i += 1) {
      const pip = document.createElement('span');
      pip.className = i < filled ? 't2004-pip is-filled' : 't2004-pip';
      host.append(pip);
    }
  }

  private renderEnemyMatrix(queued: number, active: number): void {
    const key = `${queued}:${active}`;
    if (key === this.lastEnemyMatrixKey) {
      return;
    }
    this.lastEnemyMatrixKey = key;

    const total = queued + active;
    const shown = Math.min(total, 24);
    this.enemyGrid.innerHTML = '';

    for (let i = 0; i < shown; i += 1) {
      const pip = document.createElement('span');
      pip.className = i < active ? 't2004-enemy-pip is-active' : 't2004-enemy-pip';
      this.enemyGrid.append(pip);
    }
    if (total > shown) {
      const extra = document.createElement('span');
      extra.className = 't2004-enemy-extra';
      extra.textContent = `+${total - shown}`;
      this.enemyGrid.append(extra);
    }
  }

  private renderKeyHints(bindings: KeyBindingsConfig): void {
    for (const player of [1, 2] as const) {
      const b = bindings[player];
      const refs = this.playerPanels[player];
      const fire1 =
        player === 2 &&
        b.FIRE_PRIMARY === 'Numpad1' &&
        !this.keyBindings.isCodeBound('Comma')
          ? `${formatKeyCode(b.FIRE_PRIMARY)} / ,`
          : formatKeyCode(b.FIRE_PRIMARY);
      const fire2 =
        player === 2 &&
        b.FIRE_SECONDARY === 'Numpad2' &&
        !this.keyBindings.isCodeBound('Period')
          ? `${formatKeyCode(b.FIRE_SECONDARY)} / .`
          : formatKeyCode(b.FIRE_SECONDARY);

      refs.keyHint.innerHTML = `
        <div class="t2004-keyhint-title">CONTROLS</div>
        <div class="t2004-keyhint-row"><span>Move</span><kbd>${formatKeyCode(b.UP)} ${formatKeyCode(b.LEFT)} ${formatKeyCode(b.DOWN)} ${formatKeyCode(b.RIGHT)}</kbd></div>
        <div class="t2004-keyhint-row"><span>Primary</span><kbd>${fire1}</kbd></div>
        <div class="t2004-keyhint-row"><span>Secondary</span><kbd>${fire2}</kbd></div>
      `;
    }
  }
}
