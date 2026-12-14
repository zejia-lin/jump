import { createDefaultModifiers } from './data/relics';
import { WEAPONS } from './data/weapons';
import type {
  ClearHistoryStats,
  ClearRecord,
  ClearRecordWeapon,
  GameDifficulty,
  MapComplexity,
  PlayerModifiers,
  RunState,
  SaveSlotData,
  WeaponId,
  WeaponInstance,
  WeaponRarity,
} from './types';

export const SAVE_SLOTS_KEY = 'fed_rogue_save_slots_v1';
export const CLEAR_HISTORY_KEY = 'fed_rogue_clear_history_v1';
export const TUTORIAL_DONE_KEY = 'fed_rogue_tutorial_done_v1';
export const RUN_PREFS_KEY = 'fed_rogue_run_prefs_v2';

export interface UserRunPrefs {
  difficulty: GameDifficulty;
  mapComplexity: MapComplexity;
}

export const DEFAULT_RUN_PREFS: UserRunPrefs = {
  difficulty: 'normal',
  mapComplexity: 'normal',
};

export const SAVE_SLOT_COUNT = 3;
export const MAX_CLEAR_HISTORY = 30;

function normalizeDifficulty(val: unknown): GameDifficulty {
  if (val === 'easy' || val === 'normal' || val === 'hard' || val === 'hell') return val;
  return DEFAULT_RUN_PREFS.difficulty;
}

function normalizeMapComplexity(val: unknown): MapComplexity {
  if (val === 'simple' || val === 'normal' || val === 'huge') return val;
  return DEFAULT_RUN_PREFS.mapComplexity;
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

function normalizeCharacterId(raw: unknown): RunState['characterId'] {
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
  return 'flare';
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
  if (typeof cloned.runElapsedSec !== 'number' || !Number.isFinite(cloned.runElapsedSec) || cloned.runElapsedSec < 0) {
    cloned.runElapsedSec = 0;
  }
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
    return { ...DEFAULT_RUN_PREFS };
  }
  return {
    difficulty: normalizeDifficulty(parsed.difficulty),
    mapComplexity: normalizeMapComplexity(parsed.mapComplexity),
  };
}

export function saveUserRunPrefs(prefs: UserRunPrefs): void {
  writeJson(RUN_PREFS_KEY, {
    difficulty: normalizeDifficulty(prefs.difficulty),
    mapComplexity: normalizeMapComplexity(prefs.mapComplexity),
  });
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
