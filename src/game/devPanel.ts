import { BIOME_PALETTES } from './data/biomes';
import { CHARACTERS } from './data/characters';
import {
  ALL_STAR_CORE_MOD_IDS,
  ALL_WEAPON_IDS,
  RARITY_META,
  RARITY_ORDER,
  STAR_CORE_MODS,
  WEAPONS,
} from './data/weapons';
import type { GameEngine } from './engine';
import { formatStageCode } from './mapGen';
import type { TouchControls } from './touchControls';
import type {
  BossId,
  CharacterId,
  GameScreen,
  StarCoreModId,
  WeaponCategory,
  WeaponId,
  WeaponRarity,
} from './types';

const WEAPON_CATEGORY_ORDER: WeaponCategory[] = ['melee', 'rapid', 'blast', 'laser', 'gravity'];

const WEAPON_CATEGORY_LABELS: Record<WeaponCategory, string> = {
  melee: '近战 / 劈弹幕',
  rapid: '速射 / 步枪弓弩',
  blast: '散弹 / 爆破',
  laser: '激光 / 电弧轨炮',
  gravity: '引力 / 轨道特殊',
};

const STAGE_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: '第 1 关 (X-1)' },
  { value: 1, label: '第 2 关 (X-2)' },
  { value: 2, label: '第 3 关 (X-3 · 天赋)' },
  { value: 3, label: '第 4 关 (X-4)' },
  { value: 4, label: '第 5 关 (X-5 · Boss)' },
];

const BOSS_OPTIONS: ReadonlyArray<{ id: BossId; label: string }> = [
  { id: 'glutton_prime', label: '贪食原初巨兽 (glutton_prime)' },
  { id: 'frost_whale', label: '冰冠巨鲸 (frost_whale)' },
  { id: 'forge_tyrant', label: '锻炉暴君 (forge_tyrant)' },
  { id: 'twin_seraphs', label: '双子星灵 (twin_seraphs)' },
  { id: 'prism_weaver', label: '棱镜织网者 (prism_weaver)' },
  { id: 'void_god', label: '噬星古神 (void_god)' },
];

const SCREEN_LABELS: Record<GameScreen, string> = {
  TITLE: '标题',
  CHAR_SELECT: '选角',
  SAVES: '存档槽',
  HISTORY: '通关记录',
  TUTORIAL_DONE: '引导完成',
  PLAYING: '战斗中',
  PAUSED: '暂停',
  REWARD: '天赋三选一',
  SHOP: '商店',
  SACRIFICE: '献祭坛',
  SECTOR3_CHOICE: '星域3抉择',
  VICTORY: '通关',
  GAME_OVER: '阵亡',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function stopBubble(target: HTMLElement): void {
  const blockEvents: ReadonlyArray<string> = [
    'pointerdown',
    'pointerup',
    'mousedown',
    'mouseup',
    'click',
    'dblclick',
    'contextmenu',
  ];
  for (const evt of blockEvents) {
    target.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  }
  const passiveEvents: ReadonlyArray<string> = ['wheel', 'touchstart', 'touchmove'];
  for (const evt of passiveEvents) {
    target.addEventListener(
      evt,
      (e) => {
        e.stopPropagation();
      },
      { passive: true }
    );
  }
}

const DEV_PANEL_MOBILE_STYLE_ID = 'dev-panel-mobile-fit';

function ensureDevPanelResponsiveStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(DEV_PANEL_MOBILE_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = DEV_PANEL_MOBILE_STYLE_ID;
  style.textContent = `
body aside.dev-panel,
body.has-touch-controls aside.dev-panel {
  top: calc(8px + env(safe-area-inset-top, 0px));
  left: calc(8px + env(safe-area-inset-left, 0px));
  bottom: auto;
  z-index: 1100;
  max-height: calc(100vh - 16px);
  max-height: calc(100dvh - 16px);
  max-width: calc(100vw - 16px);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  overscroll-behavior: contain;
}

aside.dev-panel .dev-header {
  position: sticky;
  top: 0;
  z-index: 4;
  flex-shrink: 0;
  background: rgba(18, 17, 32, 0.96);
}

aside.dev-panel .dev-summary,
aside.dev-panel .dev-toast {
  flex-shrink: 0;
}

aside.dev-panel .dev-body {
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  overscroll-behavior: contain;
}

@media (max-height: 540px), (max-width: 900px) {
  body aside.dev-panel,
  body.has-touch-controls aside.dev-panel {
    width: min(312px, calc(100vw - 16px));
    font-size: 11px;
    border-radius: 10px;
  }

  aside.dev-panel .dev-header {
    padding: 6px 10px;
  }

  aside.dev-panel .dev-title {
    font-size: 10.5px;
    letter-spacing: 0.6px;
  }

  aside.dev-panel .dev-badge {
    padding: 1px 5px;
    font-size: 9.5px;
  }

  aside.dev-panel .dev-close-btn {
    width: 28px;
    height: 28px;
    font-size: 17px;
    flex-shrink: 0;
  }

  aside.dev-panel .dev-summary {
    padding: 4px 10px;
    font-size: 10.5px;
  }

  aside.dev-panel .dev-body {
    padding: 7px 9px 10px;
    gap: 7px;
  }

  aside.dev-panel .dev-section {
    padding: 7px 8px;
    gap: 5px;
    border-radius: 8px;
  }

  aside.dev-panel .dev-section-title {
    font-size: 10.5px;
  }

  aside.dev-panel .dev-field-row {
    gap: 6px;
  }

  aside.dev-panel .dev-label {
    flex: 0 0 64px;
    font-size: 10.5px;
  }

  aside.dev-panel .dev-input,
  aside.dev-panel .dev-select {
    height: 24px;
    padding: 0 5px;
    font-size: 11px;
  }

  aside.dev-panel .dev-toggle-row {
    gap: 6px 10px;
  }

  aside.dev-panel .dev-toggle-item {
    font-size: 10.5px;
    gap: 5px;
  }

  aside.dev-panel .dev-btn {
    height: 25px;
    padding: 0 6px;
    font-size: 10.5px;
  }

  aside.dev-panel .dev-boss-row {
    gap: 4px;
  }

  aside.dev-panel .dev-boss-row .dev-btn {
    padding: 0 3px;
    font-size: 10px;
  }

  aside.dev-panel .dev-toast.is-visible {
    padding: 5px 10px;
    font-size: 10.5px;
  }
}

@media (max-width: 420px) {
  aside.dev-panel .dev-boss-row {
    grid-template-columns: repeat(2, 1fr);
  }
}
`;
  document.head.appendChild(style);
}

export class DevCheatPanel {
  private readonly engine: GameEngine;
  private readonly touchControls: TouchControls | null;
  private readonly panel: HTMLElement;
  private readonly bodyEl: HTMLDivElement;

  private isOpen = false;
  private syncTimerId: number | null = null;
  private toastTimerId: number | null = null;

  // Live readout & toast
  private readonly statusBadge: HTMLSpanElement;
  private readonly statusSummary: HTMLDivElement;
  private readonly toastLine: HTMLDivElement;

  // Section 1: Vitals & Character
  private readonly hpInput: HTMLInputElement;
  private readonly maxHpInput: HTMLInputElement;
  private readonly shieldInput: HTMLInputElement;
  private readonly maxShieldInput: HTMLInputElement;
  private readonly mpInput: HTMLInputElement;
  private readonly maxMpInput: HTMLInputElement;
  private readonly diamondsInput: HTMLInputElement;
  private readonly godModeCheck: HTMLInputElement;
  private readonly infiniteMpCheck: HTMLInputElement;
  private readonly touchSimCheck: HTMLInputElement | null;
  private readonly charSelect: HTMLSelectElement;

  // Section 2: Weapon & Star Core Mods
  private readonly slotSelect: HTMLSelectElement;
  private readonly weaponSelect: HTMLSelectElement;
  private readonly raritySelect: HTMLSelectElement;
  private readonly mod1Select: HTMLSelectElement;
  private readonly mod2Select: HTMLSelectElement;

  // Section 3: Stage Jump & 6-Boss Picker
  private readonly sectorSelect: HTMLSelectElement;
  private readonly stageSelect: HTMLSelectElement;
  private readonly bossSelect: HTMLSelectElement;

  constructor(engine: GameEngine, touchControls?: TouchControls) {
    this.engine = engine;
    this.touchControls = touchControls ?? null;
    ensureDevPanelResponsiveStyles();
    const root = document.querySelector<HTMLElement>('#app') ?? document.body;

    // Drawer Panel (opened from Pause menu or desktop ` / F2 shortcut)
    this.panel = el('aside', 'dev-panel is-hidden');
    this.panel.setAttribute('aria-label', '开发者作弊面板');
    stopBubble(this.panel);
    this.panel.addEventListener('keydown', this.handlePanelKeyDown);
    this.panel.addEventListener('keyup', (e) => {
      e.stopPropagation();
    });

    // Header
    const header = el('div', 'dev-header');
    const titleWrap = el('div', 'dev-title-wrap');
    const title = el('span', 'dev-title', 'DEV CHEAT CONSOLE');
    this.statusBadge = el('span', 'dev-badge', '标题');
    titleWrap.append(title, this.statusBadge);

    const closeBtn = el('button', 'dev-close-btn', '×');
    closeBtn.type = 'button';
    closeBtn.title = '收起 (` / F2)';
    closeBtn.setAttribute('aria-label', '关闭开发者面板');
    closeBtn.addEventListener('click', () => this.setOpen(false));
    header.append(titleWrap, closeBtn);

    this.statusSummary = el('div', 'dev-summary', '尚未开始局内冒险（操作任意功能将自动开局）');
    this.toastLine = el('div', 'dev-toast');

    // === Section 1: 数值与状态 ===
    const sec1 = this.createSection('数值与状态');

    this.hpInput = this.createNumberInput(0, 999);
    this.maxHpInput = this.createNumberInput(1, 999);
    this.shieldInput = this.createNumberInput(0, 999);
    this.maxShieldInput = this.createNumberInput(0, 999);
    this.mpInput = this.createNumberInput(0, 9999);
    this.maxMpInput = this.createNumberInput(0, 9999);
    this.diamondsInput = this.createNumberInput(0, 99999);

    const vitalsGrid = el('div', 'dev-vitals-grid');
    vitalsGrid.append(
      this.createPairRow('HP / 上限', this.hpInput, this.maxHpInput),
      this.createPairRow('护盾 / 上限', this.shieldInput, this.maxShieldInput),
      this.createPairRow('蓝量 / 上限', this.mpInput, this.maxMpInput),
      this.createSingleInputRow('金币', this.diamondsInput)
    );

    const vitalBtnRow = el('div', 'dev-btn-row');
    const applyVitalsBtn = this.createActionBtn('应用数值', 'primary', () => {
      this.applyVitals();
    });
    const refillBtn = this.createActionBtn('一键回满', 'accent', () => {
      this.engine.devRefillAll();
      this.syncFromEngine(true);
      this.showToast('已恢复满 HP / 护盾 / 蓝量 并重置技能 CD');
    });
    vitalBtnRow.append(applyVitalsBtn, refillBtn);

    const toggleRow = el('div', 'dev-toggle-row');
    this.godModeCheck = el('input');
    this.godModeCheck.type = 'checkbox';
    this.godModeCheck.addEventListener('change', () => {
      this.engine.devSetCheats({ godMode: this.godModeCheck.checked });
      this.syncFromEngine(false);
      this.showToast(this.godModeCheck.checked ? '已开启上帝无敌' : '已关闭上帝无敌');
    });

    this.infiniteMpCheck = el('input');
    this.infiniteMpCheck.type = 'checkbox';
    this.infiniteMpCheck.addEventListener('change', () => {
      this.engine.devSetCheats({ infiniteMp: this.infiniteMpCheck.checked });
      this.syncFromEngine(false);
      this.showToast(this.infiniteMpCheck.checked ? '已开启无限蓝' : '已关闭无限蓝');
    });

    toggleRow.append(
      this.createToggleLabel('上帝无敌', this.godModeCheck),
      this.createToggleLabel('无限蓝', this.infiniteMpCheck)
    );

    if (this.touchControls) {
      const tc = this.touchControls;
      this.touchSimCheck = el('input');
      this.touchSimCheck.type = 'checkbox';
      this.touchSimCheck.checked = tc.isForceShow();
      this.touchSimCheck.addEventListener('change', () => {
        const next = Boolean(this.touchSimCheck?.checked);
        tc.setForceShow(next);
        this.showToast(next ? '已开启模拟手机触控' : '已关闭模拟手机触控');
      });
      toggleRow.append(this.createToggleLabel('模拟手机触控', this.touchSimCheck));
    } else {
      this.touchSimCheck = null;
    }

    this.charSelect = el('select', 'dev-select');
    for (const c of CHARACTERS) {
      const opt = el('option');
      opt.value = c.id;
      opt.textContent = `${c.name} · ${c.title}`;
      this.charSelect.appendChild(opt);
    }
    this.charSelect.addEventListener('change', () => {
      const charId = this.charSelect.value as CharacterId;
      this.engine.devSwitchCharacter(charId);
      this.syncFromEngine(false);
      const chosen = CHARACTERS.find((c) => c.id === charId);
      this.showToast(`已切换角色：${chosen ? chosen.name : charId}`);
    });

    sec1.append(
      vitalsGrid,
      vitalBtnRow,
      toggleRow,
      this.createFieldRow('切换角色', this.charSelect)
    );

    // === Section 2: 武器与星核装配 ===
    const sec2 = this.createSection('武器与星核装配');

    this.slotSelect = el('select', 'dev-select');
    const slot0 = el('option', undefined, '槽位 1 (主手)');
    slot0.value = '0';
    const slot1 = el('option', undefined, '槽位 2 (副手)');
    slot1.value = '1';
    this.slotSelect.append(slot0, slot1);

    this.weaponSelect = el('select', 'dev-select');
    for (const cat of WEAPON_CATEGORY_ORDER) {
      const ids = ALL_WEAPON_IDS.filter((id) => WEAPONS[id].category === cat);
      const group = el('optgroup');
      group.label = `${WEAPON_CATEGORY_LABELS[cat]} (${ids.length})`;
      for (const id of ids) {
        const def = WEAPONS[id];
        const opt = el('option');
        opt.value = id;
        opt.textContent = `${def.name} (${def.mpCost}蓝)`;
        group.appendChild(opt);
      }
      this.weaponSelect.appendChild(group);
    }

    this.raritySelect = el('select', 'dev-select');
    for (const rarity of RARITY_ORDER) {
      const meta = RARITY_META[rarity];
      const opt = el('option');
      opt.value = rarity;
      opt.textContent = `${meta.label} (${Math.round(meta.dmgMult * 100)}% 伤)`;
      this.raritySelect.appendChild(opt);
    }
    this.raritySelect.value = 'epic';

    this.mod1Select = this.createModSelect();
    this.mod2Select = this.createModSelect();

    const weaponBtnRow = el('div', 'dev-btn-row');
    const equipBtn = this.createActionBtn('直接装备', 'primary', () => {
      const slot = this.slotSelect.value === '1' ? 1 : 0;
      const weaponId = this.weaponSelect.value as WeaponId;
      const rarity = this.raritySelect.value as WeaponRarity;
      const mods = this.collectSelectedMods();
      this.engine.devSetWeapon(slot, weaponId, rarity, mods);
      this.syncFromEngine(false);
      this.showToast(
        `已装备 [${RARITY_META[rarity].label}] ${WEAPONS[weaponId].name} -> 槽位 ${slot + 1}`
      );
    });
    const dropBtn = this.createActionBtn('刷在脚下', 'secondary', () => {
      const snap = this.engine.devGetSnapshot();
      if (snap.screen !== 'PLAYING' || !snap.hasLevel) {
        this.showToast('仅在局内战斗中可刷在脚下（请先进入关卡或跳关）');
        return;
      }
      const weaponId = this.weaponSelect.value as WeaponId;
      const rarity = this.raritySelect.value as WeaponRarity;
      const mods = this.collectSelectedMods();
      this.engine.devDropWeaponAtPlayer(weaponId, rarity, mods);
      this.showToast(`已在脚下生成 [${RARITY_META[rarity].label}] ${WEAPONS[weaponId].name}`);
    });
    weaponBtnRow.append(equipBtn, dropBtn);

    sec2.append(
      this.createFieldRow('装配槽位', this.slotSelect),
      this.createFieldRow('选择武器', this.weaponSelect),
      this.createFieldRow('武器稀有度', this.raritySelect),
      this.createFieldRow('星核芯片 1', this.mod1Select),
      this.createFieldRow('星核芯片 2', this.mod2Select),
      weaponBtnRow
    );

    // === Section 3: 任意跳关 ===
    const sec3 = this.createSection('任意跳关 (1-1 ~ 4-5)');

    this.sectorSelect = el('select', 'dev-select');
    BIOME_PALETTES.forEach((b, idx) => {
      const opt = el('option');
      opt.value = String(idx);
      opt.textContent = `星域 ${idx + 1} · ${b.name}`;
      this.sectorSelect.appendChild(opt);
    });

    this.stageSelect = el('select', 'dev-select');
    for (const st of STAGE_OPTIONS) {
      const opt = el('option');
      opt.value = String(st.value);
      opt.textContent = st.label;
      this.stageSelect.appendChild(opt);
    }

    const jumpBtn = this.createActionBtn('立即跳关', 'primary', () => {
      const sectorIndex = Number(this.sectorSelect.value) || 0;
      const stageIndex = Number(this.stageSelect.value) || 0;
      this.engine.devJumpToStage(sectorIndex, stageIndex);
      this.syncFromEngine(true);
      const b = BIOME_PALETTES[sectorIndex];
      this.showToast(
        `已跳转：第 ${formatStageCode(sectorIndex, stageIndex)} 关 · ${b ? b.name : ''}`
      );
    });
    jumpBtn.classList.add('dev-btn-full');

    this.bossSelect = el('select', 'dev-select');
    for (const boss of BOSS_OPTIONS) {
      const opt = el('option');
      opt.value = boss.id;
      opt.textContent = boss.label;
      this.bossSelect.appendChild(opt);
    }

    const fightBossBtn = this.createActionBtn('直战指定 Boss', 'danger', () => {
      const sectorIndex = Number(this.sectorSelect.value) || 0;
      const bossId = this.bossSelect.value as BossId;
      this.stageSelect.value = '4';
      this.engine.devJumpToStage(sectorIndex, 4, bossId);
      this.syncFromEngine(true);
      const b = BIOME_PALETTES[sectorIndex];
      const bossMeta = BOSS_OPTIONS.find((item) => item.id === bossId);
      this.showToast(
        `直战指定 Boss：${bossMeta ? bossMeta.label : bossId}（${sectorIndex + 1}-5 ${b ? b.name : ''}）`
      );
    });
    fightBossBtn.classList.add('dev-btn-full');

    const bossRow = el('div', 'dev-boss-row');
    for (let s = 0; s < 4; s++) {
      const btn = this.createActionBtn(`${s + 1}-5 Boss`, 'danger', () => {
        this.sectorSelect.value = String(s);
        this.stageSelect.value = '4';
        this.engine.devJumpToStage(s, 4);
        this.syncFromEngine(true);
        const b = BIOME_PALETTES[s];
        this.showToast(`直达 ${s + 1}-5 Boss · ${b ? b.name : ''}`);
      });
      bossRow.appendChild(btn);
    }

    sec3.append(
      this.createFieldRow('目标星域', this.sectorSelect),
      this.createFieldRow('线性关卡', this.stageSelect),
      jumpBtn,
      this.createFieldRow('指定 Boss', this.bossSelect),
      fightBossBtn,
      bossRow
    );

    // === Section 4: 战斗调试快捷 ===
    const sec4 = this.createSection('战斗调试快捷');
    const debugBtnRow = el('div', 'dev-btn-row');
    const clearBtn = this.createActionBtn('清怪 / 破 Boss 盾', 'danger', () => {
      const snap = this.engine.devGetSnapshot();
      if (!snap.hasLevel) {
        this.showToast('当前不在关卡内');
        return;
      }
      this.engine.devClearEnemiesOrBreakBoss();
      this.syncFromEngine(false);
      this.showToast('已清空场上敌人 / 击破 Boss 护盾');
    });
    const rewardBtn = this.createActionBtn('打开天赋三选一', 'accent', () => {
      this.engine.devOpenRelicReward();
      this.syncFromEngine(false);
      this.showToast('已打开天赋三选一');
    });
    debugBtnRow.append(clearBtn, rewardBtn);

    const poiBtn = this.createActionBtn('传送到本关特殊点 (商店/献祭/精英)', 'secondary', () => {
      const snap = this.engine.devGetSnapshot();
      if (!snap.hasLevel) {
        this.showToast('当前不在关卡内');
        return;
      }
      const label = this.engine.devTeleportToPoi();
      this.syncFromEngine(false);
      if (label) {
        this.showToast(`已传送至本关特殊点：${label}`);
      } else {
        this.showToast('本关未刷新商店、献祭坛或精英据点');
      }
    });
    poiBtn.classList.add('dev-btn-full');

    sec4.append(debugBtnRow, poiBtn);

    this.bodyEl = el('div', 'dev-body');
    this.bodyEl.append(sec1, sec2, sec3, sec4);

    this.panel.append(header, this.statusSummary, this.bodyEl, this.toastLine);
    root.append(this.panel);

    window.addEventListener('keydown', this.handleGlobalKeyDown);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleGlobalKeyDown);
    this.stopSyncTimer();
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
      this.toastTimerId = null;
    }
    this.panel.remove();
  }

  public open(): void {
    this.setOpen(true);
  }

  public close(): void {
    this.setOpen(false);
  }

  public toggle(): void {
    this.setOpen(!this.isOpen);
  }

  public isPanelOpen(): boolean {
    return this.isOpen;
  }

  public setOpen(open: boolean): void {
    this.isOpen = open;
    this.panel.classList.toggle('is-hidden', !open);
    if (open) {
      this.panel.scrollTop = 0;
      this.bodyEl.scrollTop = 0;
      this.syncFromEngine(true);
      this.startSyncTimer();
    } else {
      this.stopSyncTimer();
      // Return focus away from panel inputs so keyboard gameplay resumes cleanly
      if (document.activeElement instanceof HTMLElement && this.panel.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    }
  }

  private startSyncTimer(): void {
    this.stopSyncTimer();
    this.syncTimerId = window.setInterval(() => {
      if (this.isOpen) {
        this.syncFromEngine(false);
      }
    }, 400);
  }

  private stopSyncTimer(): void {
    if (this.syncTimerId !== null) {
      window.clearInterval(this.syncTimerId);
      this.syncTimerId = null;
    }
  }

  private readonly handleGlobalKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.code === 'Backquote' || e.code === 'F2') {
      e.preventDefault();
      e.stopPropagation();
      this.toggle();
    }
  };

  private readonly handlePanelKeyDown = (e: KeyboardEvent): void => {
    if ((e.code === 'Backquote' || e.code === 'F2') && !e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      this.setOpen(false);
      return;
    }
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      this.setOpen(false);
      return;
    }
    if (e.code === 'Enter' && e.target instanceof HTMLInputElement && e.target.type === 'number') {
      e.preventDefault();
      e.stopPropagation();
      this.applyVitals();
      return;
    }
    e.stopPropagation();
  };

  private applyVitals(): void {
    const parseOpt = (input: HTMLInputElement): number | undefined => {
      const raw = input.value.trim();
      if (raw === '') return undefined;
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    };

    this.engine.devSetVitals({
      hp: parseOpt(this.hpInput),
      maxHp: parseOpt(this.maxHpInput),
      shield: parseOpt(this.shieldInput),
      maxShield: parseOpt(this.maxShieldInput),
      mp: parseOpt(this.mpInput),
      maxMp: parseOpt(this.maxMpInput),
      diamonds: parseOpt(this.diamondsInput),
    });
    this.syncFromEngine(true);
    this.showToast('已应用最新数值');
  }

  private collectSelectedMods(): StarCoreModId[] {
    const mods: StarCoreModId[] = [];
    if (this.mod1Select.value) {
      mods.push(this.mod1Select.value as StarCoreModId);
    }
    if (this.mod2Select.value) {
      mods.push(this.mod2Select.value as StarCoreModId);
    }
    return mods;
  }

  private syncInputIfNotFocused(input: HTMLInputElement, value: number, force: boolean): void {
    if (!force && document.activeElement === input) return;
    const str = String(Math.round(value));
    if (input.value !== str) {
      input.value = str;
    }
  }

  private syncFromEngine(force: boolean): void {
    const snap = this.engine.devGetSnapshot();
    this.statusBadge.textContent = SCREEN_LABELS[snap.screen] ?? snap.screen;

    this.godModeCheck.checked = snap.godMode;
    this.infiniteMpCheck.checked = snap.infiniteMp;
    if (this.touchSimCheck && this.touchControls) {
      this.touchSimCheck.checked = this.touchControls.isForceShow();
    }

    const run = snap.run;
    if (!run) {
      this.statusSummary.textContent = '未开局 · 点击任意数值/武器/跳关将自动初始化存档';
      return;
    }

    const biome = BIOME_PALETTES[run.sectorIndex];
    const activeWeapon = run.weapons[run.activeWeaponIdx] ?? run.weapons[0];
    const weaponLabel = activeWeapon
      ? `${WEAPONS[activeWeapon.weaponId].name}(${RARITY_META[activeWeapon.rarity].label})`
      : '无武器';
    const stageCode = formatStageCode(run.sectorIndex, run.stageIndex);
    this.statusSummary.textContent = `${stageCode} ${biome ? biome.name : ''} · 持械: ${weaponLabel} · 🪙${run.diamonds}`;

    this.syncInputIfNotFocused(this.hpInput, run.hp, force);
    this.syncInputIfNotFocused(this.maxHpInput, run.maxHp, force);
    this.syncInputIfNotFocused(this.shieldInput, run.shield, force);
    this.syncInputIfNotFocused(this.maxShieldInput, run.maxShield, force);
    this.syncInputIfNotFocused(this.mpInput, run.mp, force);
    this.syncInputIfNotFocused(this.maxMpInput, run.maxMp, force);
    this.syncInputIfNotFocused(this.diamondsInput, run.diamonds, force);

    if (force || document.activeElement !== this.charSelect) {
      this.charSelect.value = run.characterId;
    }
  }

  private showToast(msg: string): void {
    this.toastLine.textContent = msg;
    this.toastLine.classList.add('is-visible');
    if (this.toastTimerId !== null) {
      window.clearTimeout(this.toastTimerId);
    }
    this.toastTimerId = window.setTimeout(() => {
      this.toastLine.classList.remove('is-visible');
      this.toastTimerId = null;
    }, 2400);
  }

  private createSection(titleText: string): HTMLElement {
    const section = el('section', 'dev-section');
    const heading = el('div', 'dev-section-title', titleText);
    section.appendChild(heading);
    return section;
  }

  private createNumberInput(min: number, max: number): HTMLInputElement {
    const input = el('input', 'dev-input');
    input.type = 'number';
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    return input;
  }

  private createPairRow(
    labelText: string,
    left: HTMLInputElement,
    right: HTMLInputElement
  ): HTMLDivElement {
    const row = el('div', 'dev-field-row');
    const label = el('span', 'dev-label', labelText);
    const pair = el('div', 'dev-pair');
    const slash = el('span', 'dev-slash', '/');
    pair.append(left, slash, right);
    row.append(label, pair);
    return row;
  }

  private createSingleInputRow(labelText: string, input: HTMLInputElement): HTMLDivElement {
    const row = el('div', 'dev-field-row');
    const label = el('span', 'dev-label', labelText);
    row.append(label, input);
    return row;
  }

  private createFieldRow(labelText: string, control: HTMLElement): HTMLDivElement {
    const row = el('div', 'dev-field-row');
    const label = el('span', 'dev-label', labelText);
    row.append(label, control);
    return row;
  }

  private createToggleLabel(labelText: string, checkbox: HTMLInputElement): HTMLLabelElement {
    const wrap = el('label', 'dev-toggle-item');
    const text = el('span', undefined, labelText);
    wrap.append(checkbox, text);
    return wrap;
  }

  private createActionBtn(
    text: string,
    variant: 'primary' | 'secondary' | 'accent' | 'danger',
    onClick: () => void
  ): HTMLButtonElement {
    const btn = el('button', `dev-btn dev-btn-${variant}`, text);
    btn.type = 'button';
    btn.addEventListener('click', onClick);
    return btn;
  }

  private createModSelect(): HTMLSelectElement {
    const select = el('select', 'dev-select');
    const noneOpt = el('option', undefined, '无');
    noneOpt.value = '';
    select.appendChild(noneOpt);
    for (const id of ALL_STAR_CORE_MOD_IDS) {
      const mod = STAR_CORE_MODS[id];
      const opt = el('option');
      opt.value = id;
      opt.textContent = `${mod.icon} ${mod.name}`;
      select.appendChild(opt);
    }
    return select;
  }
}
