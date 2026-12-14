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
  cannonStarSvg,
  eagleSvg,
  enemyTankSvg,
  equipmentSvg,
  keyboardActionSvg,
  mineRadarSvg,
  pauseActionSvg,
  playerTankSvg,
  secondaryWeaponSvg,
  shieldPipSvg,
  speedBoltSvg,
  spiderWebSvg,
  stageFlagSvg,
  type ShieldPipState,
} from './HudIcons.ts';

export interface HudViewOptions {
  onPauseClick?: () => void;
  onKeySettingsClick?: () => void;
}

interface PlayerHudRefs {
  root: HTMLElement;
  tankIconWrap: HTMLSpanElement;
  livesNum: HTMLSpanElement;
  shieldHost: HTMLDivElement;
  cannonNum: HTMLSpanElement;
  cannonPips: HTMLDivElement;
  speedNum: HTMLSpanElement;
  speedPips: HTMLDivElement;
  secondaryGroup: HTMLDivElement;
  secondaryIconWrap: HTMLSpanElement;
  secondaryNum: HTMLSpanElement;
  equipmentIconWrap: HTMLSpanElement;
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

    // 2. Game-native translucent icon-only HUD layer (ZERO boxes, ZERO text words)
    const hudLayer = document.createElement('div');
    hudLayer.className = 't2004-hud-layer';

    // Top-center pure icon + number status strip
    const topStatus = document.createElement('div');
    topStatus.className = 't2004-top-status';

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
    eagleItem.className = 't2004-hud-item t2004-eagle-item';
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
    this.eagleLivesNum.textContent = '1';
    this.eagleLivesNum.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-eagle-gain') {
        this.eagleLivesNum.classList.remove('t2004-eagle-gain');
      } else if (event.animationName === 't2004-eagle-loss') {
        this.eagleLivesNum.classList.remove('t2004-eagle-loss');
      }
    });
    this.eagleTimerNum = document.createElement('span');
    this.eagleTimerNum.className =
      't2004-hud-num t2004-hud-num-sm t2004-num-cyan t2004-eagle-timer t2004-hidden';
    this.eagleTimerNum.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-hud-pop') {
        this.eagleTimerNum.classList.remove('t2004-hud-pop');
      }
    });
    eagleItem.append(this.eagleIconWrap, this.eagleLivesNum, this.eagleTimerNum);

    this.spiderWebItem = document.createElement('div');
    this.spiderWebItem.className = 't2004-hud-item t2004-buff-item t2004-hidden';
    this.spiderWebItem.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-hud-pop') {
        this.spiderWebItem.classList.remove('t2004-hud-pop');
      }
    });
    const spiderWebWrap = document.createElement('span');
    spiderWebWrap.className = 't2004-icon-wrap';
    spiderWebWrap.innerHTML = spiderWebSvg();
    this.spiderWebNum = document.createElement('span');
    this.spiderWebNum.className = 't2004-hud-num t2004-hud-num-sm t2004-num-web';
    this.spiderWebNum.textContent = '0';
    this.spiderWebItem.append(spiderWebWrap, this.spiderWebNum);

    this.mineRevealItem = document.createElement('div');
    this.mineRevealItem.className = 't2004-hud-item t2004-buff-item t2004-hidden';
    this.mineRevealItem.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-hud-pop') {
        this.mineRevealItem.classList.remove('t2004-hud-pop');
      }
    });
    const mineRevealWrap = document.createElement('span');
    mineRevealWrap.className = 't2004-icon-wrap';
    mineRevealWrap.innerHTML = mineRadarSvg();
    this.mineRevealNum = document.createElement('span');
    this.mineRevealNum.className = 't2004-hud-num t2004-hud-num-sm t2004-num-radar';
    this.mineRevealNum.textContent = '0';
    this.mineRevealItem.append(mineRevealWrap, this.mineRevealNum);

    topStatus.append(
      stageItem,
      enemyItem,
      eagleItem,
      this.spiderWebItem,
      this.mineRevealItem,
    );

    // Top-right pure SVG clickable icon buttons (pointer-events: auto, NO text)
    const topControls = document.createElement('div');
    topControls.className = 't2004-top-controls';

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

    topControls.append(keysBtn, this.pauseBtn);

    // Bottom-left (1P) & Bottom-right (2P) translucent icon-only HUD clusters
    this.playerHuds = {
      1: this.createPlayerHud(1),
      2: this.createPlayerHud(2),
    };

    hudLayer.append(
      topStatus,
      topControls,
      this.playerHuds[1].root,
      this.playerHuds[2].root,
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

    const prevStatus = this.lastStatus;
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

    let baseUnderAttack = false;
    let baseLifeLost = false;
    let baseLifeGained = false;
    let baseFortified = false;
    let spiderWebCast = false;
    let mineSweeperActivated = false;
    const weaponPop: Record<PlayerId, boolean> = { 1: false, 2: false };
    const equipPop: Record<PlayerId, boolean> = { 1: false, 2: false };

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'BASE_UNDER_ATTACK') {
        baseUnderAttack = true;
      } else if (ev.type === 'BASE_LIFE_LOST') {
        baseLifeLost = true;
      } else if (ev.type === 'BASE_LIFE_GAINED') {
        baseLifeGained = true;
      } else if (ev.type === 'BASE_FORTIFIED') {
        baseFortified = true;
      } else if (ev.type === 'SPIDER_WEB_CAST') {
        spiderWebCast = true;
      } else if (ev.type === 'MINE_SWEEPER_ACTIVATED') {
        mineSweeperActivated = true;
      } else if (ev.type === 'PICKUP_COLLECTED') {
        if (ev.playerId === 1 || ev.playerId === 2) {
          if (ev.category === 'WEAPON' || ev.kind === 'AMMO_CRATE') {
            weaponPop[ev.playerId] = true;
          } else if (ev.category === 'EQUIPMENT') {
            equipPop[ev.playerId] = true;
          }
        }
      }
    }

    if (snapshot.status === 'MENU') {
      this.eagleIconWrap.classList.remove('t2004-eagle-alert', 't2004-eagle-gain');
      this.eagleLivesNum.classList.remove('t2004-eagle-gain', 't2004-eagle-loss');
    } else {
      if (baseLifeLost || (baseUnderAttack && snapshot.base.alive)) {
        this.triggerAnimation(this.eagleIconWrap, 't2004-eagle-alert');
        this.triggerAnimation(this.eagleLivesNum, 't2004-eagle-loss');
      } else if (baseLifeGained && snapshot.base.alive) {
        this.triggerAnimation(this.eagleIconWrap, 't2004-eagle-gain');
        this.triggerAnimation(this.eagleLivesNum, 't2004-eagle-gain');
      }
      if (baseFortified && snapshot.base.alive) {
        this.triggerAnimation(this.eagleTimerNum, 't2004-hud-pop');
      }
      if (spiderWebCast && snapshot.spiderWebTimer > 0) {
        this.triggerAnimation(this.spiderWebItem, 't2004-hud-pop');
      }
      if (mineSweeperActivated && snapshot.mineRevealTimer > 0) {
        this.triggerAnimation(this.mineRevealItem, 't2004-hud-pop');
      }
    }

    const canPause = snapshot.status === 'PLAYING' || snapshot.status === 'PAUSED';
    this.pauseBtn.disabled = !canPause;
    const isPaused = snapshot.status === 'PAUSED';
    if (this.lastPausedIcon !== isPaused) {
      this.lastPausedIcon = isPaused;
      this.pauseBtn.innerHTML = pauseActionSvg(isPaused);
      this.pauseBtn.title = isPaused ? 'Resume' : 'Pause';
      this.pauseBtn.setAttribute('aria-label', isPaused ? 'Resume' : 'Pause');
    }

    const allowPop =
      snapshot.status === 'PLAYING' && prevStatus === 'PLAYING' && snapshot.tick > 1;
    const p1 = snapshot.players.find((t) => t.playerId === 1) ?? null;
    const p2 = snapshot.players.find((t) => t.playerId === 2) ?? null;

    this.updatePlayerHud(1, p1, true, weaponPop[1], equipPop[1], allowPop);
    this.updatePlayerHud(
      2,
      p2,
      snapshot.mode === '2P',
      weaponPop[2],
      equipPop[2],
      allowPop,
    );
  }

  destroy(): void {
    this.shell.remove();
  }

  private createPlayerHud(playerId: PlayerId): PlayerHudRefs {
    const root = document.createElement('aside');
    root.className = `t2004-player-hud t2004-p${playerId}`;

    // Row 1: [Player Tank SVG] ×3  +  [Shield SVG pips]
    const row1 = document.createElement('div');
    row1.className = 't2004-hud-row';

    const livesGroup = document.createElement('div');
    livesGroup.className = 't2004-hud-item';

    const tankIconWrap = document.createElement('span');
    tankIconWrap.className = 't2004-icon-wrap';
    tankIconWrap.innerHTML = playerTankSvg(playerId);

    const livesNum = document.createElement('span');
    livesNum.className = `t2004-hud-num t2004-num-p${playerId}`;
    livesNum.textContent = '×3';

    livesGroup.append(tankIconWrap, livesNum);

    const shieldHost = document.createElement('div');
    shieldHost.className = 't2004-shield-strip';

    row1.append(livesGroup, shieldHost);

    // Row 2: [Cannon Star SVG] 0 + pips   [Speed Bolt SVG] 0 + pips
    const row2 = document.createElement('div');
    row2.className = 't2004-hud-row';

    const cannonGroup = document.createElement('div');
    cannonGroup.className = 't2004-hud-item t2004-upgrade-item';
    const cannonWrap = document.createElement('span');
    cannonWrap.className = 't2004-icon-wrap';
    cannonWrap.innerHTML = cannonStarSvg();
    const cannonNum = document.createElement('span');
    cannonNum.className = 't2004-hud-num t2004-hud-num-sm';
    cannonNum.textContent = '0';
    const cannonPips = document.createElement('div');
    cannonPips.className = 't2004-mini-pips t2004-pips-cannon';
    cannonGroup.append(cannonWrap, cannonNum, cannonPips);

    const speedGroup = document.createElement('div');
    speedGroup.className = 't2004-hud-item t2004-upgrade-item';
    const speedWrap = document.createElement('span');
    speedWrap.className = 't2004-icon-wrap';
    speedWrap.innerHTML = speedBoltSvg();
    const speedNum = document.createElement('span');
    speedNum.className = 't2004-hud-num t2004-hud-num-sm';
    speedNum.textContent = '0';
    const speedPips = document.createElement('div');
    speedPips.className = 't2004-mini-pips t2004-pips-speed';
    speedGroup.append(speedWrap, speedNum, speedPips);

    row2.append(cannonGroup, speedGroup);

    // Row 3: [Secondary Weapon SVG] ammo  +  [Equipment SVG]
    const row3 = document.createElement('div');
    row3.className = 't2004-hud-row';

    const secondaryGroup = document.createElement('div');
    secondaryGroup.className = 't2004-hud-item t2004-slot-item is-empty';
    secondaryGroup.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-hud-pop') {
        secondaryGroup.classList.remove('t2004-hud-pop');
      }
    });
    const secondaryIconWrap = document.createElement('span');
    secondaryIconWrap.className = 't2004-icon-wrap';
    secondaryIconWrap.innerHTML = secondaryWeaponSvg(null);
    const secondaryNum = document.createElement('span');
    secondaryNum.className = 't2004-hud-num t2004-hud-num-sm t2004-num-ammo';
    secondaryNum.textContent = '0';
    secondaryGroup.append(secondaryIconWrap, secondaryNum);

    const equipmentIconWrap = document.createElement('span');
    equipmentIconWrap.className = 't2004-icon-wrap t2004-equip-wrap is-empty';
    equipmentIconWrap.innerHTML = equipmentSvg(null);
    equipmentIconWrap.addEventListener('animationend', (event) => {
      if (event.animationName === 't2004-hud-pop') {
        equipmentIconWrap.classList.remove('t2004-hud-pop');
      }
    });

    row3.append(secondaryGroup, equipmentIconWrap);

    root.append(row1, row2, row3);

    return {
      root,
      tankIconWrap,
      livesNum,
      shieldHost,
      cannonNum,
      cannonPips,
      speedNum,
      speedPips,
      secondaryGroup,
      secondaryIconWrap,
      secondaryNum,
      equipmentIconWrap,
      lastSecondaryType: undefined,
      lastSecondaryAmmo: 0,
      lastEquipmentType: undefined,
    };
  }

  private updatePlayerHud(
    playerId: PlayerId,
    tank: TankState | null,
    activeInMode: boolean,
    weaponPickupTriggered: boolean,
    equipPickupTriggered: boolean,
    allowPop: boolean,
  ): void {
    const refs = this.playerHuds[playerId];
    const sig = activeInMode
      ? tank
        ? [
            'A',
            tank.alive ? 1 : 0,
            tank.lives,
            tank.respawnTimer > 0 ? Math.ceil(tank.respawnTimer * 2) : 0,
            tank.shield,
            tank.maxShield,
            tank.invulnerableTimer > 0 ? 1 : 0,
            tank.primaryLevel,
            tank.speedLevel,
            tank.secondary
              ? `${tank.secondary.type}:${tank.secondary.ammo}/${tank.secondary.maxAmmo}`
              : 'NONE',
            tank.equipment ?? 'NONE',
          ].join('|')
        : 'EMPTY'
      : 'HIDDEN';

    if (this.lastSignature[playerId] === sig) {
      if (activeInMode && tank) {
        if (weaponPickupTriggered && tank.secondary) {
          this.triggerAnimation(refs.secondaryGroup, 't2004-hud-pop');
        }
        if (equipPickupTriggered && tank.equipment) {
          this.triggerAnimation(refs.equipmentIconWrap, 't2004-hud-pop');
        }
      }
      return;
    }
    this.lastSignature[playerId] = sig;

    if (!activeInMode) {
      return;
    }

    if (!tank) {
      refs.root.classList.remove('is-dead', 'is-invuln');
      refs.livesNum.textContent = '×0';
      this.renderShieldIcons(refs.shieldHost, 0, 5, false);
      refs.cannonNum.textContent = '0';
      this.renderMiniPips(refs.cannonPips, 0, 3);
      refs.speedNum.textContent = '0';
      this.renderMiniPips(refs.speedPips, 0, 3);
      this.updateWeaponSlot(refs, null, 0, 0, false, false);
      this.updateEquipmentSlot(refs, null, false, false);
      return;
    }

    const isDead = !tank.alive && tank.lives <= 0;
    const isInvuln = tank.alive && tank.invulnerableTimer > 0;
    refs.root.classList.toggle('is-dead', isDead);
    refs.root.classList.toggle('is-invuln', isInvuln);

    if (!tank.alive && tank.lives > 0 && tank.respawnTimer > 0) {
      refs.livesNum.textContent = `×${tank.lives}`;
      refs.tankIconWrap.classList.add('is-respawning');
    } else {
      refs.livesNum.textContent = `×${tank.lives}`;
      refs.tankIconWrap.classList.remove('is-respawning');
    }

    const maxShield = Math.max(1, Math.round(tank.maxShield));
    this.renderShieldIcons(refs.shieldHost, tank.shield, maxShield, isInvuln);

    refs.cannonNum.textContent = String(tank.primaryLevel);
    this.renderMiniPips(refs.cannonPips, tank.primaryLevel, 3);

    refs.speedNum.textContent = String(tank.speedLevel);
    this.renderMiniPips(refs.speedPips, tank.speedLevel, 3);

    if (tank.secondary) {
      this.updateWeaponSlot(
        refs,
        tank.secondary.type,
        tank.secondary.ammo,
        tank.secondary.maxAmmo,
        allowPop,
        weaponPickupTriggered,
      );
    } else {
      this.updateWeaponSlot(refs, null, 0, 0, false, false);
    }

    this.updateEquipmentSlot(refs, tank.equipment, allowPop, equipPickupTriggered);
  }

  private renderShieldIcons(
    host: HTMLDivElement,
    filled: number,
    total: number,
    invuln: boolean,
  ): void {
    let html = '';
    for (let i = 0; i < total; i += 1) {
      let state: ShieldPipState;
      if (invuln) {
        state = 'full';
      } else {
        const rem = filled - i;
        if (rem >= 0.75) {
          state = 'full';
        } else if (rem >= 0.25) {
          state = 'half';
        } else {
          state = 'empty';
        }
      }
      html += shieldPipSvg(state, invuln);
    }
    host.innerHTML = html;
  }

  private renderMiniPips(host: HTMLDivElement, filled: number, total: number): void {
    host.innerHTML = '';
    for (let i = 0; i < total; i += 1) {
      const pip = document.createElement('span');
      pip.className = i < filled ? 't2004-mini-pip is-filled' : 't2004-mini-pip';
      host.append(pip);
    }
  }

  private updateWeaponSlot(
    refs: PlayerHudRefs,
    type: SecondaryWeaponType | null,
    ammo: number,
    maxAmmo: number,
    allowPop: boolean,
    forcePop: boolean,
  ): void {
    const prevType = refs.lastSecondaryType;
    const prevAmmo = refs.lastSecondaryAmmo;

    const hasWeapon = type !== null;
    const clampedAmmo = hasWeapon ? Math.max(0, ammo) : 0;
    const isDepleted = hasWeapon && clampedAmmo <= 0;
    const typeChanged = prevType !== type;
    const acquiredOrSwitched = hasWeapon && prevType !== undefined && typeChanged;
    const refilled = hasWeapon && prevType === type && clampedAmmo > prevAmmo;

    if (typeChanged) {
      refs.lastSecondaryType = type;
      refs.secondaryIconWrap.innerHTML = secondaryWeaponSvg(type);
    }
    refs.lastSecondaryAmmo = clampedAmmo;

    refs.secondaryGroup.classList.toggle('is-empty', !hasWeapon);
    refs.secondaryGroup.classList.toggle('is-depleted', isDepleted);
    refs.secondaryNum.textContent = String(clampedAmmo);

    const lowAmmoThreshold = Math.max(3, Math.floor(Math.max(1, maxAmmo) * 0.2));
    const isLowAmmo = hasWeapon && clampedAmmo > 0 && clampedAmmo <= lowAmmoThreshold;
    refs.secondaryNum.classList.toggle('is-low-ammo', isLowAmmo);
    refs.secondaryGroup.classList.toggle('is-low-ammo', isLowAmmo);
    refs.secondaryNum.classList.toggle('is-depleted', isDepleted);

    if (hasWeapon && (forcePop || (allowPop && (acquiredOrSwitched || refilled)))) {
      this.triggerAnimation(refs.secondaryGroup, 't2004-hud-pop');
    }
  }

  private triggerAnimation(element: HTMLElement, className: string): void {
    element.classList.remove(className);
    // Force layout reflow so consecutive events restart the keyframe cleanly
    void element.offsetWidth;
    element.classList.add(className);
  }

  private updateEquipmentSlot(
    refs: PlayerHudRefs,
    type: EquipmentType | null,
    allowPop: boolean,
    forcePop: boolean,
  ): void {
    const prevType = refs.lastEquipmentType;
    const typeChanged = prevType !== type;
    if (typeChanged) {
      refs.lastEquipmentType = type;
      refs.equipmentIconWrap.innerHTML = equipmentSvg(type);
    }
    refs.equipmentIconWrap.classList.toggle('is-empty', type === null);

    if (
      type !== null &&
      (forcePop || (allowPop && prevType !== undefined && typeChanged))
    ) {
      this.triggerAnimation(refs.equipmentIconWrap, 't2004-hud-pop');
    }
  }
}
