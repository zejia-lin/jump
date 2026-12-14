import { MUTATORS, isHigherDifficulty } from './data/meta';
import { createDefaultModifiers } from './data/relics';
import { WEAPONS } from './data/weapons';
import type {
  CharacterId,
  ClearHistoryStats,
  ClearRecord,
  ClearRecordWeapon,
  CodexData,
  GameDifficulty,
  MapComplexity,
  MutatorId,
  PlayerModifiers,
  RunState,
  SaveSlotData,
  StyleRank,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
} from './types';

export const SAVE_SLOTS_KEY = 'fed_rogue_save_slots_v1';
export const CLEAR_HISTORY_KEY = 'fed_rogue_clear_history_v1';
export const TUTORIAL_DONE_KEY = 'fed_rogue_tutorial_done_v1';
export const RUN_PREFS_KEY = 'fed_rogue_run_prefs_v2';
export const CODEX_KEY = 'fed_rogue_codex_v1';

export interface UserRunPrefs {
  difficulty: GameDifficulty;
  mapComplexity: MapComplexity;
  mutatorsEnabled?: boolean;
  activeMutators?: MutatorId[];
  chromaticEnabled?: boolean;
}

export const DEFAULT_RUN_PREFS: UserRunPrefs = {
  difficulty: 'normal',
  mapComplexity: 'normal',
  mutatorsEnabled: false,
  activeMutators: [],
  chromaticEnabled: false,
};

export const SAVE_SLOT_COUNT = 3;
export const MAX_CLEAR_HISTORY = 30;

const VALID_MUTATOR_IDS = new Set<MutatorId>(MUTATORS.map((m) => m.id));

function isValidDifficulty(val: unknown): val is GameDifficulty {
  return val === 'easy' || val === 'normal' || val === 'hard' || val === 'hell';
}

function normalizeDifficulty(val: unknown): GameDifficulty {
  if (isValidDifficulty(val)) return val;
  return DEFAULT_RUN_PREFS.difficulty;
}

function normalizeMapComplexity(val: unknown): MapComplexity {
  if (val === 'simple' || val === 'normal' || val === 'huge') return val;
  return DEFAULT_RUN_PREFS.mapComplexity;
}

function normalizeStyleRank(val: unknown): StyleRank {
  if (val === 'A' || val === 'S' || val === 'NONE') return val;
  return 'NONE';
}

function normalizeStyleSTimeSec(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return val;
  }
  return 0;
}

function normalizeMutatorIds(val: unknown): MutatorId[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<MutatorId>();
  const result: MutatorId[] = [];
  for (const item of val) {
    if (typeof item !== 'string') continue;
    const id = item as MutatorId;
    if (VALID_MUTATOR_IDS.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore SecurityError / private-mode access errors
  }
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      const storage = (globalThis as { localStorage?: Storage }).localStorage;
      if (storage) return storage;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function readJson<T>(key: string): T | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isValidSlotIndex(slotIndex: number): boolean {
  return Number.isInteger(slotIndex) && slotIndex >= 0 && slotIndex < SAVE_SLOT_COUNT;
}

function resolveCanonicalWeaponRarity(weaponId: WeaponId, fallback?: WeaponRarity): WeaponRarity | null {
  return WEAPONS[weaponId]?.rarity ?? fallback ?? null;
}

function cloneWeapons(weapons: unknown): WeaponInstance[] {
  if (!Array.isArray(weapons)) return [];
  const cloned: WeaponInstance[] = [];
  for (const item of weapons) {
    if (!item || typeof item !== 'object') continue;
    const w = item as Partial<WeaponInstance>;
    if (typeof w.weaponId !== 'string') continue;
    const weaponId = w.weaponId as WeaponId;
    const rarity = resolveCanonicalWeaponRarity(
      weaponId,
      typeof w.rarity === 'string' ? (w.rarity as WeaponRarity) : undefined
    );
    if (!rarity) continue;
    cloned.push({
      uid: typeof w.uid === 'number' && Number.isFinite(w.uid) ? w.uid : cloned.length + 1,
      weaponId,
      rarity,
      mods: Array.isArray(w.mods) ? [...w.mods] : [],
    });
  }
  return cloned;
}

function cloneRelicCounts(relicCounts: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  if (!relicCounts || typeof relicCounts !== 'object') return result;
  for (const [key, val] of Object.entries(relicCounts as Record<string, unknown>)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      result[key] = val;
    }
  }
  return result;
}

function mergeModifiers(mods: unknown): PlayerModifiers {
  const defaults = createDefaultModifiers();
  if (!mods || typeof mods !== 'object') return defaults;
  return {
    ...defaults,
    ...(mods as Partial<PlayerModifiers>),
  };
}

function normalizeOptionalCharacterId(raw: unknown): CharacterId | null {
  if (raw === 'pulse') return 'zephyr';
  if (
    raw === 'zephyr' ||
    raw === 'blade' ||
    raw === 'chrono' ||
    raw === 'volt' ||
    raw === 'singularity' ||
    raw === 'stareye' ||
    raw === 'flare'
  ) {
    return raw;
  }
  return null;
}

function normalizeCharacterId(raw: unknown): RunState['characterId'] {
  return normalizeOptionalCharacterId(raw) ?? 'flare';
}

function normalizeRunState(rawRun: RunState, slotIndex: number): RunState {
  const cloned = JSON.parse(JSON.stringify(rawRun)) as RunState;
  delete cloned.isTutorial;
  cloned.saveSlotIndex = slotIndex;
  cloned.characterId = normalizeCharacterId(cloned.characterId);
  cloned.weapons = cloneWeapons(cloned.weapons);
  cloned.relicCounts = cloneRelicCounts(cloned.relicCounts);
  if (Array.isArray(cloned.relicOrder)) {
    cloned.relicOrder = cloned.relicOrder.filter(
      (id): id is NonNullable<RunState['relicOrder']>[number] =>
        typeof id === 'string' && (cloned.relicCounts[id] ?? 0) > 0
    );
  }
  if (
    typeof cloned.shopTalentRerollCost !== 'number' ||
    !Number.isFinite(cloned.shopTalentRerollCost) ||
    cloned.shopTalentRerollCost < 4
  ) {
    cloned.shopTalentRerollCost = 8;
  }
  cloned.mods = mergeModifiers(cloned.mods);
  cloned.difficulty = normalizeDifficulty(cloned.difficulty);
  cloned.mapComplexity = normalizeMapComplexity(cloned.mapComplexity);
  if (cloned.activeMutators !== undefined) {
    cloned.activeMutators = normalizeMutatorIds(cloned.activeMutators);
  }
  if (cloned.chromaticSkin !== undefined) {
    cloned.chromaticSkin = Boolean(cloned.chromaticSkin);
  }
  if (typeof cloned.runElapsedSec !== 'number' || !Number.isFinite(cloned.runElapsedSec) || cloned.runElapsedSec < 0) {
    cloned.runElapsedSec = 0;
  }
  cloned.maxStyleRank = normalizeStyleRank(cloned.maxStyleRank);
  cloned.styleSTimeSec = normalizeStyleSTimeSec(cloned.styleSTimeSec);
  return cloned;
}

function normalizeSlot(raw: unknown, slotIndex: number): SaveSlotData | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<SaveSlotData>;
  if (!candidate.run || typeof candidate.run !== 'object') return null;
  if (typeof candidate.run.characterId !== 'string') return null;

  try {
    const run = normalizeRunState(candidate.run as RunState, slotIndex);
    const savedAt =
      typeof candidate.savedAt === 'number' && Number.isFinite(candidate.savedAt)
        ? candidate.savedAt
        : 0;
    const runSeed =
      typeof candidate.runSeed === 'number' && Number.isFinite(candidate.runSeed)
        ? candidate.runSeed
        : 0;

    return {
      slotIndex,
      savedAt,
      runSeed,
      run,
    };
  } catch {
    return null;
  }
}

export function loadAllSaveSlots(): (SaveSlotData | null)[] {
  const empty: (SaveSlotData | null)[] = Array.from({ length: SAVE_SLOT_COUNT }, () => null);
  const parsed = readJson<unknown>(SAVE_SLOTS_KEY);
  if (!Array.isArray(parsed)) return empty;

  for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
    empty[i] = normalizeSlot(parsed[i], i);
  }
  return empty;
}

export function saveRunToSlot(
  slotIndex: number,
  run: RunState,
  runSeed: number,
): SaveSlotData | null {
  if (!isValidSlotIndex(slotIndex)) return null;
  // Never overwrite an official save slot with a tutorial run
  if (run.isTutorial) return null;

  let clonedRun: RunState;
  try {
    clonedRun = normalizeRunState(run, slotIndex);
  } catch {
    return null;
  }

  const snapshot: SaveSlotData = {
    slotIndex,
    savedAt: Date.now(),
    runSeed: Number.isFinite(runSeed) ? runSeed : 0,
    run: clonedRun,
  };

  const slots = loadAllSaveSlots();
  slots[slotIndex] = snapshot;
  if (!writeJson(SAVE_SLOTS_KEY, slots)) {
    return null;
  }
  return snapshot;
}

export function deleteSaveSlot(slotIndex: number): void {
  if (!isValidSlotIndex(slotIndex)) return;
  const slots = loadAllSaveSlots();
  slots[slotIndex] = null;
  writeJson(SAVE_SLOTS_KEY, slots);
}

export function getMostRecentSaveSlot(slots: (SaveSlotData | null)[]): SaveSlotData | null {
  let latest: SaveSlotData | null = null;
  for (const slot of slots) {
    if (!slot) continue;
    if (!latest || slot.savedAt > latest.savedAt) {
      latest = slot;
    }
  }
  return latest;
}

export function pickDefaultSlotForNewRun(slots: (SaveSlotData | null)[]): number {
  for (let i = 0; i < SAVE_SLOT_COUNT; i++) {
    if (!slots[i]) return i;
  }
  return 0;
}

function normalizeClearRecord(raw: unknown): ClearRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<ClearRecord>;
  if (typeof r.id !== 'string' || typeof r.characterId !== 'string') return null;
  if (r.ending !== 'main' && r.ending !== 'abyss') return null;

  const weapons: ClearRecordWeapon[] = [];
  if (Array.isArray(r.weapons)) {
    for (const item of r.weapons) {
      if (!item || typeof item !== 'object') continue;
      const w = item as Partial<ClearRecordWeapon>;
      if (typeof w.weaponId !== 'string') continue;
      const weaponId = w.weaponId as WeaponId;
      const rarity = resolveCanonicalWeaponRarity(
        weaponId,
        typeof w.rarity === 'string' ? (w.rarity as WeaponRarity) : undefined
      );
      if (!rarity) continue;
      weapons.push({
        weaponId,
        rarity,
        mods: Array.isArray(w.mods) ? [...w.mods] : [],
      });
    }
  }

  const talents: string[] = Array.isArray(r.talents)
    ? r.talents.filter((t): t is string => typeof t === 'string')
    : [];

  const maxStyleRank: StyleRank | undefined =
    r.maxStyleRank === 'NONE' || r.maxStyleRank === 'A' || r.maxStyleRank === 'S'
      ? r.maxStyleRank
      : undefined;
  const styleSTimeSec: number | undefined =
    typeof r.styleSTimeSec === 'number' && Number.isFinite(r.styleSTimeSec) && r.styleSTimeSec >= 0
      ? Math.round(r.styleSTimeSec)
      : undefined;

  return {
    id: r.id,
    clearedAt: typeof r.clearedAt === 'number' && Number.isFinite(r.clearedAt) ? r.clearedAt : 0,
    characterId: normalizeCharacterId(r.characterId),
    ending: r.ending,
    stagesCleared:
      typeof r.stagesCleared === 'number' && Number.isFinite(r.stagesCleared)
        ? Math.max(0, Math.round(r.stagesCleared))
        : 0,
    totalKills:
      typeof r.totalKills === 'number' && Number.isFinite(r.totalKills)
        ? Math.max(0, Math.round(r.totalKills))
        : 0,
    diamonds:
      typeof r.diamonds === 'number' && Number.isFinite(r.diamonds)
        ? Math.max(0, Math.round(r.diamonds))
        : 0,
    durationSec:
      typeof r.durationSec === 'number' && Number.isFinite(r.durationSec)
        ? Math.max(1, Math.round(r.durationSec))
        : 1,
    weapons,
    talents,
    difficulty: normalizeDifficulty(r.difficulty),
    mapComplexity: normalizeMapComplexity(r.mapComplexity),
    ...(maxStyleRank !== undefined ? { maxStyleRank } : {}),
    ...(styleSTimeSec !== undefined ? { styleSTimeSec } : {}),
  };
}

export function loadClearHistory(): ClearRecord[] {
  const parsed = readJson<unknown>(CLEAR_HISTORY_KEY);
  if (!Array.isArray(parsed)) return [];

  const records: ClearRecord[] = [];
  for (const item of parsed) {
    const normalized = normalizeClearRecord(item);
    if (normalized) records.push(normalized);
  }

  records.sort((a, b) => b.clearedAt - a.clearedAt);
  return records.slice(0, MAX_CLEAR_HISTORY);
}

export function recordClearRun(run: RunState, ending: 'main' | 'abyss'): ClearRecord {
  const now = Date.now();
  const weapons: ClearRecordWeapon[] = (run.weapons ?? []).map((w) => ({
    weaponId: w.weaponId,
    rarity: WEAPONS[w.weaponId]?.rarity ?? w.rarity,
    mods: [...w.mods],
  }));
  const talents = Object.keys(run.relicCounts ?? {}).filter(
    (k) => (run.relicCounts[k] ?? 0) > 0,
  );

  const record: ClearRecord = {
    id: `clear_${now}_${Math.random().toString(36).slice(2, 8)}`,
    clearedAt: now,
    characterId: run.characterId,
    ending,
    stagesCleared: run.stagesCleared,
    totalKills: run.totalKills,
    diamonds: run.diamonds,
    durationSec: Math.max(1, Math.round(run.runElapsedSec ?? 0)),
    weapons,
    talents,
    difficulty: normalizeDifficulty(run.difficulty),
    mapComplexity: normalizeMapComplexity(run.mapComplexity),
    maxStyleRank: normalizeStyleRank(run.maxStyleRank),
    styleSTimeSec: Math.round(normalizeStyleSTimeSec(run.styleSTimeSec)),
  };

  const history = [record, ...loadClearHistory()].slice(0, MAX_CLEAR_HISTORY);
  writeJson(CLEAR_HISTORY_KEY, history);
  return record;
}

export function getClearHistoryStats(records: ClearRecord[]): ClearHistoryStats {
  let abyssClears = 0;
  let fastestSec: number | null = null;
  let totalKills = 0;

  for (const r of records) {
    if (r.ending === 'abyss') abyssClears += 1;
    if (fastestSec === null || r.durationSec < fastestSec) {
      fastestSec = r.durationSec;
    }
    totalKills += r.totalKills;
  }

  return {
    totalClears: records.length,
    abyssClears,
    fastestSec,
    totalKills,
  };
}

export function loadUserRunPrefs(): UserRunPrefs {
  const parsed = readJson<Partial<UserRunPrefs>>(RUN_PREFS_KEY);
  if (!parsed || typeof parsed !== 'object') {
    return {
      ...DEFAULT_RUN_PREFS,
      activeMutators: [],
    };
  }
  return {
    difficulty: normalizeDifficulty(parsed.difficulty),
    mapComplexity: normalizeMapComplexity(parsed.mapComplexity),
    mutatorsEnabled: Boolean(parsed.mutatorsEnabled),
    activeMutators: normalizeMutatorIds(parsed.activeMutators),
    chromaticEnabled: Boolean(parsed.chromaticEnabled),
  };
}

export function saveUserRunPrefs(prefs: UserRunPrefs): void {
  writeJson(RUN_PREFS_KEY, {
    difficulty: normalizeDifficulty(prefs.difficulty),
    mapComplexity: normalizeMapComplexity(prefs.mapComplexity),
    mutatorsEnabled: Boolean(prefs.mutatorsEnabled),
    activeMutators: normalizeMutatorIds(prefs.activeMutators),
    chromaticEnabled: Boolean(prefs.chromaticEnabled),
  });
}

export function createEmptyCodex(): CodexData {
  return {
    discoveredWeapons: [],
    discoveredRelics: [],
    enemyKills: {},
    bossKills: {},
    charBestDifficulty: {},
    unlockedAchievements: [],
    unlockedChromaticChars: [],
  };
}

function normalizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || item.length === 0) continue;
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function normalizeKillCounts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (key.length === 0) continue;
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[key] = Math.floor(val);
    }
  }
  return out;
}

function normalizeCodexData(raw: unknown): CodexData {
  if (!raw || typeof raw !== 'object') return createEmptyCodex();
  const candidate = raw as Partial<CodexData>;

  const discoveredWeapons: WeaponId[] = [];
  const weaponSeen = new Set<WeaponId>();
  if (Array.isArray(candidate.discoveredWeapons)) {
    for (const item of candidate.discoveredWeapons) {
      if (typeof item !== 'string') continue;
      const wid = item as WeaponId;
      if (wid in WEAPONS && !weaponSeen.has(wid)) {
        weaponSeen.add(wid);
        discoveredWeapons.push(wid);
      }
    }
  }

  const charBestDifficulty: Partial<Record<CharacterId, GameDifficulty>> = {};
  if (candidate.charBestDifficulty && typeof candidate.charBestDifficulty === 'object') {
    for (const [key, val] of Object.entries(
      candidate.charBestDifficulty as Record<string, unknown>,
    )) {
      const charId = normalizeOptionalCharacterId(key);
      if (!charId || !isValidDifficulty(val)) continue;
      if (isHigherDifficulty(val, charBestDifficulty[charId])) {
        charBestDifficulty[charId] = val;
      }
    }
  }

  const unlockedChromaticChars: CharacterId[] = [];
  const chromaticSeen = new Set<CharacterId>();
  if (Array.isArray(candidate.unlockedChromaticChars)) {
    for (const item of candidate.unlockedChromaticChars) {
      const charId = normalizeOptionalCharacterId(item);
      if (charId && !chromaticSeen.has(charId)) {
        chromaticSeen.add(charId);
        unlockedChromaticChars.push(charId);
      }
    }
  }

  return {
    discoveredWeapons,
    discoveredRelics: normalizeStringList(candidate.discoveredRelics),
    enemyKills: normalizeKillCounts(candidate.enemyKills),
    bossKills: normalizeKillCounts(candidate.bossKills),
    charBestDifficulty,
    unlockedAchievements: normalizeStringList(candidate.unlockedAchievements),
    unlockedChromaticChars,
  };
}

export function loadCodexData(): CodexData {
  const parsed = readJson<unknown>(CODEX_KEY);
  return normalizeCodexData(parsed);
}

export function saveCodexData(data: CodexData): void {
  writeJson(CODEX_KEY, normalizeCodexData(data));
}

export function recordCodexWeapon(weaponId: WeaponId): CodexData {
  const data = loadCodexData();
  if (weaponId in WEAPONS && !data.discoveredWeapons.includes(weaponId)) {
    data.discoveredWeapons.push(weaponId);
    saveCodexData(data);
  }
  return data;
}

export function recordCodexRelic(relicId: string): CodexData {
  const data = loadCodexData();
  if (typeof relicId === 'string' && relicId.length > 0 && !data.discoveredRelics.includes(relicId)) {
    data.discoveredRelics.push(relicId);
    saveCodexData(data);
  }
  return data;
}

export function recordCodexEnemyKill(enemyKind: string): CodexData {
  const data = loadCodexData();
  if (typeof enemyKind === 'string' && enemyKind.length > 0) {
    data.enemyKills[enemyKind] = (data.enemyKills[enemyKind] ?? 0) + 1;
    saveCodexData(data);
  }
  return data;
}

export function recordCodexBossKill(bossId: string): CodexData {
  const data = loadCodexData();
  if (typeof bossId === 'string' && bossId.length > 0) {
    data.bossKills[bossId] = (data.bossKills[bossId] ?? 0) + 1;
    saveCodexData(data);
  }
  return data;
}

export function recordCodexAchievement(achId: string): { data: CodexData; newlyUnlocked: boolean } {
  const data = loadCodexData();
  if (typeof achId === 'string' && achId.length > 0 && !data.unlockedAchievements.includes(achId)) {
    data.unlockedAchievements.push(achId);
    saveCodexData(data);
    return { data, newlyUnlocked: true };
  }
  return { data, newlyUnlocked: false };
}

export function recordCodexClear(
  charId: CharacterId,
  difficulty: GameDifficulty,
  opts?: { abyss?: boolean; pureMelee?: boolean; fused?: boolean; mutators?: boolean },
): { data: CodexData; newAchievements: string[]; unlockedChromatic: boolean } {
  const data = loadCodexData();
  const normCharId = normalizeCharacterId(charId);
  const normDiff = normalizeDifficulty(difficulty);
  const newAchievements: string[] = [];
  let unlockedChromatic = false;
  let dirty = false;

  if (isHigherDifficulty(normDiff, data.charBestDifficulty[normCharId])) {
    data.charBestDifficulty[normCharId] = normDiff;
    dirty = true;
  }

  const unlockAchievement = (achId: string): void => {
    if (!data.unlockedAchievements.includes(achId)) {
      data.unlockedAchievements.push(achId);
      newAchievements.push(achId);
      dirty = true;
    }
  };

  if (normDiff === 'hell') {
    if (!data.unlockedChromaticChars.includes(normCharId)) {
      data.unlockedChromaticChars.push(normCharId);
      unlockedChromatic = true;
      dirty = true;
    }
    unlockAchievement('hell_clear');
  }

  if (opts?.abyss) {
    unlockAchievement('abyss_conqueror');
  }
  if (opts?.pureMelee) {
    unlockAchievement('pure_melee');
  }
  if (opts?.fused) {
    unlockAchievement('forge_fusion');
  }
  if (opts?.mutators) {
    unlockAchievement('mutator_clear');
  }

  if (dirty) {
    saveCodexData(data);
  }

  return { data, newAchievements, unlockedChromatic };
}

export function isTutorialCompleted(): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const raw = storage.getItem(TUTORIAL_DONE_KEY);
    return raw === '1' || raw === 'true';
  } catch {
    return false;
  }
}

export function markTutorialCompleted(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(TUTORIAL_DONE_KEY, '1');
  } catch {
    // Ignore storage write errors
  }
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatSaveDate(epochMs: number): string {
  if (typeof epochMs !== 'number' || !Number.isFinite(epochMs) || epochMs <= 0) {
    return '--';
  }
  const d = new Date(epochMs);
  if (Number.isNaN(d.getTime())) return '--';
  const month = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  const hours = pad2(d.getHours());
  const minutes = pad2(d.getMinutes());
  return `${month}-${day} ${hours}:${minutes}`;
}

export function formatDuration(sec: number): string {
  const safeSec = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
  const mins = Math.floor(safeSec / 60);
  const rem = safeSec % 60;
  return `${pad2(mins)}:${pad2(rem)}`;
}
