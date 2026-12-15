import type {
  EquipmentType,
  GameEvent,
  GameSnapshot,
  GameStatus,
  PlayerId,
  SecondaryWeaponType,
  TankState,
} from '../core/types.ts';
import type { KeyBindingsManager } from '../input/KeyBindings.ts';
import {
  armorBarSvg,
  armorHeartSvg,
  eagleSvg,
  enemyTankSvg,
  equipmentSvg,
  firepowerShellsSvg,
  keyboardActionSvg,
  levelRampSvg,
  mineRadarSvg,
  miniLifeTankSvg,
  pauseActionSvg,
  secondaryWeaponSvg,
  soundActionSvg,
  speedChevronsSvg,
  spiderWebSvg,
  stageFlagSvg,
  type ShieldPipState,
} from './HudIcons.ts';

export interface HudViewOptions {
  onPauseClick?: () => void;
  onKeySettingsClick?: () => void;
  onToggleMuteClick?: () => boolean;
  initialMuted?: boolean;
}

interface PlayerHudRefs {
  topRoot: HTMLElement;
  scoreNum: HTMLSpanElement;
  livesRow: HTMLDivElement;
  bottomRoot: HTMLElement;
  heartWrap: HTMLSpanElement;
  armorBarsHost: HTMLDivElement;
  secondaryGroup: HTMLDivElement;
  secondaryIconWrap: HTMLSpanElement;
  secondaryNum: HTMLSpanElement;
  equipmentIconWrap: HTMLSpanElement;
  speedRampWrap: HTMLSpanElement;
  speedNum: HTMLSpanElement;
  cannonRampWrap: HTMLSpanElement;
  cannonNum: HTMLSpanElement;
  lastScore: number;
  lastLives: number;
  lastInvuln: boolean;
  lastSpeedLevel: number;
  lastCannonLevel: number;
  lastSecondaryType: SecondaryWeaponType | null | undefined;
  lastSecondaryAmmo: number;
  lastEquipmentType: EquipmentType | null | undefined;
}

export class HudView {
  private readonly container: HTMLElement;
  private readonly options: HudViewOptions;

  private readonly shell: HTMLDivElement;
  private readonly canvasHost: HTMLDivElement;
  private readonly overlayHost: HTMLDivElement;

  private readonly stageNum: HTMLSpanElement;
  private readonly enemyNum: HTMLSpanElement;
  private readonly eagleIconWrap: HTMLSpanElement;
  private readonly eagleLivesNum: HTMLSpanElement;
  private readonly eagleTimerNum: HTMLSpanElement;
  private readonly spiderWebItem: HTMLDivElement;
  private readonly spiderWebNum: HTMLSpanElement;
  private readonly mineRevealItem: HTMLDivElement;
  private readonly mineRevealNum: HTMLSpanElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly playerHuds: Record<PlayerId, PlayerHudRefs>;

  private lastEagleState: '' | 'secure' | 'fortified' | 'destroyed' = '';
  private lastPausedIcon: boolean | null = null;
  private lastMode: '1P' | '2P' = '1P';
  private lastStatus: GameStatus = 'MENU';
  private lastSignature: Record<PlayerId, string> = { 1: '', 2: '' };

  constructor(
    container: HTMLElement,
    _keyBindings: KeyBindingsManager,
    options: HudViewOptions = {},
  ) {
    this.container = container;
    this.options = options;

    this.shell = document.createElement('div');
    this.shell.className = 't2004-shell is-mode-1p is-menu';

    // 1. Full-viewport 100vw x 100dvh battlefield canvas host
    this.canvasHost = document.createElement('div');
    this.canvasHost.className = 't2004-canvas-host';

    // 2. Authentic Tank 2004 4-corner translucent floating HUD (ZERO boxes, ZERO text words)
    const hudLayer = document.createElement('div');
    hudLayer.className = 't2004-hud-layer';

    // Top-center compact translucent status strip + tiny key/pause controls
    const topCenter = document.createElement('div');
    topCenter.className = 't2004-top-status';

    const stageItem = document.createElement('div');
    stageItem.className = 't2004-hud-item';
    const flagWrap = document.createElement('span');
    flagWrap.className = 't2004-icon-wrap';
    flagWrap.innerHTML = stageFlagSvg();
    this.stageNum = document.createElement('span');
    this.stageNum.className = 't2004-hud-num';
    this.stageNum.textContent = '01';
    stageItem.append(flagWrap, this.stageNum);

    const enemyItem = document.createElement('div');
    enemyItem.className = 't2004-hud-item';
    const enemyWrap = document.createElement('span');
    enemyWrap.className = 't2004-icon-wrap';
    enemyWrap.innerHTML = enemyTankSvg();
    this.enemyNum = document.createElement('span');
    this.enemyNum.className = 't2004-hud-num t2004-num-enemy';
    this.enemyNum.textContent = '0';
    enemyItem.append(enemyWrap, this.enemyNum);

    const eagleItem = document.createElement('div');
    eagleItem.className = 't2004-hud-item';
    this.eagleIconWrap = document.createElement('span');
    this.eagleIconWrap.className = 't2004-icon-wrap';
    this.eagleIconWrap.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-eagle-alert') {
        this.eagleIconWrap.classList.remove('t2004-eagle-alert');
      } else if (event.animationName === 't2004-eagle-gain') {
        this.eagleIconWrap.classList.remove('t2004-eagle-gain');
      }
    });
    this.eagleLivesNum = document.createElement('span');
    this.eagleLivesNum.className = 't2004-hud-num t2004-num-eagle';
    this.eagleLivesNum.textContent = '3';
    this.eagleLivesNum.addEventListener('animationend', (event) => {
      if (
        event.animationName === 't2004-eagle-gain' ||
        event.animationName === 't2004-eagle-loss'
      ) {
        this.eagleLivesNum.classList.remove('t2004-eagle-gain', 't2004-eagle-loss');
      }
    });
    this.eagleTimerNum = document.createElement('span');
    this.eagleTimerNum.className =
      't2004-hud-num t2004-hud-num-sm t2004-num-cyan t2004-eagle-timer t2004-hidden';
    eagleItem.append(this.eagleIconWrap, this.eagleLivesNum, this.eagleTimerNum);

    this.spiderWebItem = document.createElement('div');
    this.spiderWebItem.className = 't2004-hud-item t2004-buff-item t2004-hidden';
    const spiderWebWrap = document.createElement('span');
    spiderWebWrap.className = 't2004-icon-wrap';
    spiderWebWrap.innerHTML = spiderWebSvg();
    this.spiderWebNum = document.createElement('span');
    this.spiderWebNum.className = 't2004-hud-num t2004-hud-num-sm t2004-num-web';
    this.spiderWebNum.textContent = '0';
    this.spiderWebItem.append(spiderWebWrap, this.spiderWebNum);

    this.mineRevealItem = document.createElement('div');
    this.mineRevealItem.className = 't2004-hud-item t2004-buff-item t2004-hidden';
    const mineRevealWrap = document.createElement('span');
    mineRevealWrap.className = 't2004-icon-wrap';
    mineRevealWrap.innerHTML = mineRadarSvg();
    this.mineRevealNum = document.createElement('span');
    this.mineRevealNum.className = 't2004-hud-num t2004-hud-num-sm t2004-num-radar';
    this.mineRevealNum.textContent = '0';
    this.mineRevealItem.append(mineRevealWrap, this.mineRevealNum);

    const topControls = document.createElement('div');
    topControls.className = 't2004-top-controls-inline';

    this.soundBtn = document.createElement('button');
    this.soundBtn.type = 'button';
    this.soundBtn.className = 't2004-icon-action-btn';
    this.soundBtn.title = options.initialMuted ? 'Unmute Sound' : 'Mute Sound';
    this.soundBtn.setAttribute('aria-label', 'Toggle Sound');
    this.soundBtn.innerHTML = soundActionSvg(Boolean(options.initialMuted));
    this.soundBtn.addEventListener('click', () => {
      const nowMuted = this.options.onToggleMuteClick?.() ?? false;
      this.soundBtn.innerHTML = soundActionSvg(nowMuted);
      this.soundBtn.title = nowMuted ? 'Unmute Sound' : 'Mute Sound';
      this.soundBtn.blur();
    });

    const keysBtn = document.createElement('button');
    keysBtn.type = 'button';
    keysBtn.className = 't2004-icon-action-btn';
    keysBtn.title = 'Key Settings';
    keysBtn.setAttribute('aria-label', 'Key Settings');
    keysBtn.innerHTML = keyboardActionSvg();
    keysBtn.addEventListener('click', () => {
      this.options.onKeySettingsClick?.();
    });

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 't2004-icon-action-btn';
    this.pauseBtn.title = 'Pause';
    this.pauseBtn.setAttribute('aria-label', 'Pause');
    this.pauseBtn.innerHTML = pauseActionSvg(false);
    this.pauseBtn.addEventListener('click', () => {
      this.options.onPauseClick?.();
    });

    topControls.append(this.soundBtn, keysBtn, this.pauseBtn);

    topCenter.append(
      stageItem,
      enemyItem,
      eagleItem,
      this.spiderWebItem,
      this.mineRevealItem,
      topControls,
    );

    // 4-corner authentic 2004 player HUDs:
    // Top-left (1P score + lives row) & Bottom-left (1P armor/weapon/speed/cannon)
    // Top-right (2P score + lives row) & Bottom-right (2P armor/weapon/speed/cannon)
    this.playerHuds = {
      1: this.createPlayerHud(1),
      2: this.createPlayerHud(2),
    };

    hudLayer.append(
      this.playerHuds[1].topRoot,
      this.playerHuds[2].topRoot,
      topCenter,
      this.playerHuds[1].bottomRoot,
      this.playerHuds[2].bottomRoot,
    );

    // 3. Fullscreen overlay host for Title, Pause/Result, and KeyBindingsModal
    this.overlayHost = document.createElement('div');
    this.overlayHost.className = 't2004-overlay-host';

    this.shell.append(this.canvasHost, hudLayer, this.overlayHost);
    this.container.append(this.shell);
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

  update(snapshot: GameSnapshot, events: readonly GameEvent[] = []): void {
    const stageText = String(snapshot.levelIndex + 1).padStart(2, '0');
    if (this.stageNum.textContent !== stageText) {
      this.stageNum.textContent = stageText;
    }

    if (this.lastMode !== snapshot.mode) {
      this.lastMode = snapshot.mode;
      this.shell.classList.toggle('is-mode-2p', snapshot.mode === '2P');
      this.shell.classList.toggle('is-mode-1p', snapshot.mode !== '2P');
    }

    if (this.lastStatus !== snapshot.status) {
      this.lastStatus = snapshot.status;
      this.shell.classList.toggle('is-menu', snapshot.status === 'MENU');
    }

    const totalRemaining = snapshot.remainingEnemySpawns + snapshot.enemiesAlive;
    const enemyText = String(totalRemaining);
    if (this.enemyNum.textContent !== enemyText) {
      this.enemyNum.textContent = enemyText;
    }

    const eagleLives = Math.max(0, snapshot.base.lives);
    const eagleLivesText = String(eagleLives);
    if (this.eagleLivesNum.textContent !== eagleLivesText) {
      this.eagleLivesNum.textContent = eagleLivesText;
    }
    this.eagleLivesNum.classList.toggle(
      'is-critical',
      !snapshot.base.alive || eagleLives <= 0,
    );

    const eagleState: 'secure' | 'fortified' | 'destroyed' = !snapshot.base.alive
      ? 'destroyed'
      : snapshot.base.fortifiedTimer > 0
        ? 'fortified'
        : 'secure';
    if (this.lastEagleState !== eagleState) {
      this.lastEagleState = eagleState;
      this.eagleIconWrap.innerHTML = eagleSvg(eagleState);
    }

    if (eagleState === 'fortified') {
      const secs = String(Math.ceil(snapshot.base.fortifiedTimer));
      if (this.eagleTimerNum.textContent !== secs) {
        this.eagleTimerNum.textContent = secs;
      }
      this.eagleTimerNum.classList.remove('t2004-hidden');
    } else {
      this.eagleTimerNum.classList.add('t2004-hidden');
    }

    if (snapshot.spiderWebTimer > 0) {
      const webSecs = String(Math.ceil(snapshot.spiderWebTimer));
      if (this.spiderWebNum.textContent !== webSecs) {
        this.spiderWebNum.textContent = webSecs;
      }
      this.spiderWebItem.classList.remove('t2004-hidden');
    } else {
      this.spiderWebItem.classList.add('t2004-hidden');
    }

    if (snapshot.mineRevealTimer > 0) {
      const radarSecs = String(Math.ceil(snapshot.mineRevealTimer));
      if (this.mineRevealNum.textContent !== radarSecs) {
        this.mineRevealNum.textContent = radarSecs;
      }
      this.mineRevealItem.classList.remove('t2004-hidden');
    } else {
      this.mineRevealItem.classList.add('t2004-hidden');
    }

    const isPaused = snapshot.status === 'PAUSED';
    if (this.lastPausedIcon !== isPaused) {
      this.lastPausedIcon = isPaused;
      this.pauseBtn.innerHTML = pauseActionSvg(isPaused);
      this.pauseBtn.title = isPaused ? 'Resume' : 'Pause';
      this.pauseBtn.setAttribute('aria-label', isPaused ? 'Resume' : 'Pause');
    }

    if (snapshot.status === 'MENU' || !snapshot.base.alive) {
      this.eagleIconWrap.classList.remove('t2004-eagle-alert', 't2004-eagle-gain');
      this.eagleLivesNum.classList.remove('t2004-eagle-gain', 't2004-eagle-loss');
    }

    for (const ev of events) {
      if (ev.type === 'BASE_UNDER_ATTACK' && snapshot.base.alive) {
        this.triggerAnimation(this.eagleIconWrap, 't2004-eagle-alert');
      } else if (ev.type === 'BASE_LIFE_LOST') {
        this.triggerAnimation(this.eagleIconWrap, 't2004-eagle-alert');
        this.triggerAnimation(this.eagleLivesNum, 't2004-eagle-loss');
      } else if (ev.type === 'BASE_LIFE_GAINED') {
        this.triggerAnimation(this.eagleIconWrap, 't2004-eagle-gain');
        this.triggerAnimation(this.eagleLivesNum, 't2004-eagle-gain');
      } else if (ev.type === 'PICKUP_COLLECTED' && (ev.playerId === 1 || ev.playerId === 2)) {
        const ref = this.playerHuds[ev.playerId];
        if (ev.category === 'WEAPON' || ev.kind === 'AMMO_CRATE') {
          this.triggerAnimation(ref.secondaryGroup, 't2004-hud-pop');
        } else if (ev.category === 'EQUIPMENT') {
          this.triggerAnimation(ref.equipmentIconWrap, 't2004-hud-pop');
        }
      }
    }

    const p1 = snapshot.players.find((p) => p.playerId === 1) ?? null;
    const p2 = snapshot.players.find((p) => p.playerId === 2) ?? null;

    this.updatePlayerHud(1, p1, snapshot.score[1] ?? 0, true);
    this.updatePlayerHud(2, p2, snapshot.score[2] ?? 0, snapshot.mode === '2P');
  }

  dispose(): void {
    this.shell.remove();
  }

  destroy(): void {
    this.dispose();
  }

  private createPlayerHud(playerId: PlayerId): PlayerHudRefs {
    // 1. Top corner: Score + row of mini tank lives (authentic Tank 2004!)
    const topRoot = document.createElement('aside');
    topRoot.className = `t2004-player-top-hud is-p${playerId}`;
    topRoot.setAttribute('aria-label', `P${playerId} Score & Lives`);

    const scoreNum = document.createElement('span');
    scoreNum.className = 't2004-hud-score';
    scoreNum.textContent = '000000';

    const livesRow = document.createElement('div');
    livesRow.className = 't2004-lives-row';

    topRoot.append(scoreNum, livesRow);

    // 2. Bottom corner:
    //    Row 1: Hollow Heart + 5 Vertical Armor Bars + Secondary Weapon & Ammo + Equipment
    //    Row 2: >>> Speed Ramp + Triple-Shell Cannon Ramp
    const bottomRoot = document.createElement('aside');
    bottomRoot.className = `t2004-player-hud is-p${playerId}`;
    bottomRoot.setAttribute('aria-label', `P${playerId} HUD`);

    // Row 1
    const row1 = document.createElement('div');
    row1.className = 't2004-hud-row t2004-hud-row-primary';

    const armorGroup = document.createElement('div');
    armorGroup.className = 't2004-hud-group t2004-armor-group';
    const heartWrap = document.createElement('span');
    heartWrap.className = 't2004-icon-wrap';
    heartWrap.innerHTML = armorHeartSvg(false);
    const armorBarsHost = document.createElement('div');
    armorBarsHost.className = 't2004-armor-bars';
    armorGroup.append(heartWrap, armorBarsHost);

    const secondaryGroup = document.createElement('div');
    secondaryGroup.className = 't2004-hud-group t2004-secondary-group';
    secondaryGroup.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-hud-pop') {
        secondaryGroup.classList.remove('t2004-hud-pop');
      }
    });
    const secondaryIconWrap = document.createElement('span');
    secondaryIconWrap.className = 't2004-icon-wrap';
    const secondaryNum = document.createElement('span');
    secondaryNum.className = 't2004-hud-num t2004-num-ammo';
    secondaryNum.textContent = '250';
    secondaryGroup.append(secondaryIconWrap, secondaryNum);

    const equipmentIconWrap = document.createElement('span');
    equipmentIconWrap.className = 't2004-icon-wrap t2004-equip-wrap t2004-hidden';
    equipmentIconWrap.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-hud-pop') {
        equipmentIconWrap.classList.remove('t2004-hud-pop');
      }
    });

    row1.append(armorGroup, secondaryGroup, equipmentIconWrap);

    // Row 2: >>> Speed Ramp + Triple-Shell Cannon Ramp (exact 2004 bottom bar!)
    const row2 = document.createElement('div');
    row2.className = 't2004-hud-row t2004-hud-row-secondary';

    const speedGroup = document.createElement('div');
    speedGroup.className = 't2004-hud-group t2004-meter-group';
    const speedIcon = document.createElement('span');
    speedIcon.className = 't2004-icon-wrap';
    speedIcon.innerHTML = speedChevronsSvg();
    const speedRampWrap = document.createElement('span');
    speedRampWrap.className = 't2004-ramp-wrap';
    speedRampWrap.innerHTML = levelRampSvg(0);
    const speedNum = document.createElement('span');
    speedNum.className = 't2004-hud-num t2004-hud-num-xs';
    speedNum.textContent = '0';
    speedGroup.append(speedIcon, speedRampWrap, speedNum);

    const cannonGroup = document.createElement('div');
    cannonGroup.className = 't2004-hud-group t2004-meter-group';
    const cannonIcon = document.createElement('span');
    cannonIcon.className = 't2004-icon-wrap';
    cannonIcon.innerHTML = firepowerShellsSvg();
    const cannonRampWrap = document.createElement('span');
    cannonRampWrap.className = 't2004-ramp-wrap';
    cannonRampWrap.innerHTML = levelRampSvg(0);
    const cannonNum = document.createElement('span');
    cannonNum.className = 't2004-hud-num t2004-hud-num-xs';
    cannonNum.textContent = '0';
    cannonGroup.append(cannonIcon, cannonRampWrap, cannonNum);

    row2.append(speedGroup, cannonGroup);

    bottomRoot.append(row1, row2);

    return {
      topRoot,
      scoreNum,
      livesRow,
      bottomRoot,
      heartWrap,
      armorBarsHost,
      secondaryGroup,
      secondaryIconWrap,
      secondaryNum,
      equipmentIconWrap,
      speedRampWrap,
      speedNum,
      cannonRampWrap,
      cannonNum,
      lastScore: -1,
      lastLives: -1,
      lastInvuln: false,
      lastSpeedLevel: -1,
      lastCannonLevel: -1,
      lastSecondaryType: undefined,
      lastSecondaryAmmo: -1,
      lastEquipmentType: undefined,
    };
  }

  private updatePlayerHud(
    playerId: PlayerId,
    tank: TankState | null,
    score: number,
    visible: boolean,
  ): void {
    const ref = this.playerHuds[playerId];
    ref.topRoot.classList.toggle('t2004-hidden', !visible);
    ref.bottomRoot.classList.toggle('t2004-hidden', !visible);
    if (!visible) {
      return;
    }

    if (ref.lastScore !== score) {
      ref.lastScore = score;
      ref.scoreNum.textContent = String(Math.max(0, Math.floor(score))).padStart(6, '0');
    }

    const lives = tank ? Math.max(0, tank.lives) : 0;
    const invuln = tank ? tank.invulnerableTimer > 0 : false;
    const shieldHalfSteps = tank ? Math.round(tank.shield * 2) : 0;
    const maxShield = tank ? Math.max(1, Math.round(tank.maxShield)) : 5;
    const speedLevel = tank ? tank.speedLevel : 0;
    const cannonLevel = tank ? tank.primaryLevel : 0;
    const secType = tank?.secondary?.type ?? null;
    const secAmmo = tank?.secondary?.ammo ?? 0;
    const secMaxAmmo = tank?.secondary?.maxAmmo ?? 0;
    const equipType = tank?.equipment ?? null;
    const dead = !tank || (!tank.alive && tank.lives <= 0);

    const signature = [
      lives,
      invuln ? 1 : 0,
      shieldHalfSteps,
      maxShield,
      speedLevel,
      cannonLevel,
      secType ?? '-',
      secAmmo,
      secMaxAmmo,
      equipType ?? '-',
      dead ? 1 : 0,
    ].join('|');

    if (this.lastSignature[playerId] === signature) {
      return;
    }
    this.lastSignature[playerId] = signature;

    ref.topRoot.classList.toggle('is-eliminated', dead);
    ref.bottomRoot.classList.toggle('is-eliminated', dead);

    // Update top-corner mini tank life icons
    if (ref.lastLives !== lives) {
      ref.lastLives = lives;
      const shown = Math.min(5, lives);
      let html = '';
      for (let i = 0; i < shown; i++) {
        html += miniLifeTankSvg(playerId);
      }
      if (lives > 5) {
        html += `<span class="t2004-hud-num t2004-hud-num-xs">+${lives - 5}</span>`;
      }
      ref.livesRow.innerHTML = html;
    }

    // Update bottom Row 1: heart + 5 vertical armor bars
    if (ref.lastInvuln !== invuln) {
      ref.lastInvuln = invuln;
      ref.heartWrap.innerHTML = armorHeartSvg(invuln);
    }

    let barsHtml = '';
    for (let i = 0; i < maxShield; i++) {
      const rem = shieldHalfSteps - i * 2;
      const state: ShieldPipState = rem >= 2 ? 'full' : rem === 1 ? 'half' : 'empty';
      barsHtml += armorBarSvg(state, invuln);
    }
    ref.armorBarsHost.innerHTML = barsHtml;

    // Secondary weapon + ammo
    const prevSecType = ref.lastSecondaryType;
    const prevSecAmmo = ref.lastSecondaryAmmo;
    if (prevSecType !== secType) {
      ref.lastSecondaryType = secType;
      ref.secondaryIconWrap.innerHTML = secondaryWeaponSvg(secType);
    }
    ref.lastSecondaryAmmo = secAmmo;

    const hasWeapon = secType !== null;
    const isDepleted = hasWeapon && secAmmo <= 0;
    const isLowAmmo =
      hasWeapon &&
      secAmmo > 0 &&
      secMaxAmmo > 0 &&
      secAmmo <= Math.max(3, Math.floor(secMaxAmmo * 0.2));

    ref.secondaryNum.textContent = hasWeapon ? String(secAmmo) : '';
    ref.secondaryNum.classList.toggle('t2004-hidden', !hasWeapon);
    ref.secondaryNum.classList.toggle('is-low-ammo', isLowAmmo);
    ref.secondaryNum.classList.toggle('is-depleted', isDepleted);
    ref.secondaryGroup.classList.toggle('is-empty', !hasWeapon);
    ref.secondaryGroup.classList.toggle('is-depleted', isDepleted);
    ref.secondaryGroup.classList.toggle('is-low-ammo', isLowAmmo);

    if (
      prevSecType !== undefined &&
      hasWeapon &&
      (secType !== prevSecType || secAmmo > prevSecAmmo)
    ) {
      this.triggerAnimation(ref.secondaryGroup, 't2004-hud-pop');
    }

    // Equipment icon (only shown when equipped!)
    if (ref.lastEquipmentType !== equipType) {
      ref.lastEquipmentType = equipType;
      ref.equipmentIconWrap.innerHTML = equipmentSvg(equipType);
      ref.equipmentIconWrap.classList.toggle('t2004-hidden', equipType === null);
    }

    // Row 2: stepped speed & cannon ramps
    if (ref.lastSpeedLevel !== speedLevel) {
      ref.lastSpeedLevel = speedLevel;
      ref.speedRampWrap.innerHTML = levelRampSvg(speedLevel);
      ref.speedNum.textContent = String(speedLevel);
    }
    if (ref.lastCannonLevel !== cannonLevel) {
      ref.lastCannonLevel = cannonLevel;
      ref.cannonRampWrap.innerHTML = levelRampSvg(cannonLevel);
      ref.cannonNum.textContent = String(cannonLevel);
    }
  }

  private triggerAnimation(el: HTMLElement, className: string): void {
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  }
}
