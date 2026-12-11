import { create } from 'zustand';
import type { ToastItem } from '@/components/ui';
import type { BoardSize, RuleSet } from '@/engine/types';
import { audioService } from '@/services/audio';
import { readStorage, writeStorage, type StorageLike } from '@/services/storage';

export type AppScreen =
  | 'menu'
  | 'game'
  | 'replay'
  | 'profile'
  | 'leaderboard'
  | 'collection';

export type BoardThemeId = 'celestial-parchment' | 'imperial-kaya' | 'jade-sanctuary';
export type StoneThemeId = 'classic-yunzi' | 'celestial-jade' | 'obsidian-pearl';

export const PROFILE_SCHEMA_VERSION = 2;
export const SETTINGS_SCHEMA_VERSION = 2;

const VALID_BOARD_THEMES: ReadonlyArray<BoardThemeId> = [
  'celestial-parchment',
  'imperial-kaya',
  'jade-sanctuary',
];

const VALID_STONE_THEMES: ReadonlyArray<StoneThemeId> = [
  'classic-yunzi',
  'celestial-jade',
  'obsidian-pearl',
];

const STARTER_BOARDS: ReadonlyArray<BoardThemeId> = ['celestial-parchment', 'imperial-kaya'];
const STARTER_STONES: ReadonlyArray<StoneThemeId> = ['classic-yunzi', 'celestial-jade'];

export interface PlayerProfile {
  schemaVersion: number;
  nickname: string;
  emblem: string;
  cultivationRank: string;
  level: number;
  xp: number;
  xpToNext: number;
  spiritStones: number;
  jadeEssence: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  winStreak: number;
  unlockedBoards: BoardThemeId[];
  unlockedStones: StoneThemeId[];
  equippedBoard: BoardThemeId;
  equippedStones: StoneThemeId;
}

export interface AppSettings {
  schemaVersion: number;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  reducedMotion: boolean;
  parallaxEnabled: boolean;
  showCoordinates: boolean;
  showMoveNumbers: boolean;
  confirmTouchPlacement: boolean;
  defaultBoardSize: BoardSize;
  defaultRuleSet: RuleSet;
  defaultKomi: number;
}

export interface NotificationEntry {
  id: string;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
}

const CULTIVATION_TIERS = [
  'Qi Condensation',
  'Foundation Establishment',
  'Golden Core',
  'Nascent Soul',
  'Soul Formation',
  'Void Refinement',
  'Immortal Ascension',
  'Celestial Sovereign',
];

export function computeRankForLevel(level: number): string {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const tierIndex = Math.min(Math.floor((safeLevel - 1) / 5), CULTIVATION_TIERS.length - 1);
  const stage = ((safeLevel - 1) % 5) + 1;
  const numerals = ['I', 'II', 'III', 'IV', 'V'];
  return `${CULTIVATION_TIERS[tierIndex]} · Stage ${numerals[stage - 1]}`;
}

export function createDefaultProfile(): PlayerProfile {
  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    nickname: 'Cloud Wanderer',
    emblem: '仙',
    cultivationRank: computeRankForLevel(1),
    level: 1,
    xp: 0,
    xpToNext: 250,
    spiritStones: 0,
    jadeEssence: 0,
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    winStreak: 0,
    unlockedBoards: [...STARTER_BOARDS],
    unlockedStones: [...STARTER_STONES],
    equippedBoard: 'celestial-parchment',
    equippedStones: 'classic-yunzi',
  };
}

export function createDefaultSettings(): AppSettings {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    sfxEnabled: true,
    musicEnabled: false,
    sfxVolume: 0.65,
    musicVolume: 0.3,
    reducedMotion: false,
    parallaxEnabled: true,
    showCoordinates: true,
    showMoveNumbers: false,
    confirmTouchPlacement: false,
    defaultBoardSize: 19,
    defaultRuleSet: 'chinese',
    defaultKomi: 7.5,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toSafeInt(value: unknown, fallback: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.floor(value));
}

function toSafeFloat(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function toSafeBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * Safely validates and migrates saved profile data (including v1 saves without schemaVersion,
 * partially corrupted fields, or invalid equipped themes) while preserving genuine player progress.
 */
export function migrateProfile(raw: unknown): PlayerProfile {
  const defaults = createDefaultProfile();
  if (!isPlainObject(raw)) return defaults;

  const nicknameRaw = typeof raw.nickname === 'string' ? raw.nickname.trim().slice(0, 24) : '';
  const nickname = nicknameRaw.length > 0 ? nicknameRaw : defaults.nickname;

  const emblemRaw = typeof raw.emblem === 'string' ? raw.emblem.trim().slice(0, 2) : '';
  const emblem = emblemRaw.length > 0 ? emblemRaw : defaults.emblem;

  const level = toSafeInt(raw.level, defaults.level, 1);
  const xpToNext = toSafeInt(raw.xpToNext, defaults.xpToNext, 100);
  const xp = Math.min(toSafeInt(raw.xp, defaults.xp, 0), Math.max(0, xpToNext - 1));

  const wins = toSafeInt(raw.wins, defaults.wins, 0);
  const losses = toSafeInt(raw.losses, defaults.losses, 0);
  const gamesPlayed = Math.max(toSafeInt(raw.gamesPlayed, wins + losses, 0), wins + losses);
  const winStreak = toSafeInt(raw.winStreak, defaults.winStreak, 0);
  const spiritStones = toSafeInt(raw.spiritStones, defaults.spiritStones, 0);
  const jadeEssence = toSafeInt(raw.jadeEssence, defaults.jadeEssence, 0);

  const rawBoards = Array.isArray(raw.unlockedBoards) ? raw.unlockedBoards : [];
  const unlockedBoardSet = new Set<BoardThemeId>(STARTER_BOARDS);
  for (const item of rawBoards) {
    if (typeof item === 'string' && VALID_BOARD_THEMES.includes(item as BoardThemeId)) {
      unlockedBoardSet.add(item as BoardThemeId);
    }
  }
  const unlockedBoards = Array.from(unlockedBoardSet);

  const rawStones = Array.isArray(raw.unlockedStones) ? raw.unlockedStones : [];
  const unlockedStoneSet = new Set<StoneThemeId>(STARTER_STONES);
  for (const item of rawStones) {
    if (typeof item === 'string' && VALID_STONE_THEMES.includes(item as StoneThemeId)) {
      unlockedStoneSet.add(item as StoneThemeId);
    }
  }
  const unlockedStones = Array.from(unlockedStoneSet);

  const equippedBoard: BoardThemeId =
    typeof raw.equippedBoard === 'string' &&
    unlockedBoardSet.has(raw.equippedBoard as BoardThemeId)
      ? (raw.equippedBoard as BoardThemeId)
      : defaults.equippedBoard;

  const equippedStones: StoneThemeId =
    typeof raw.equippedStones === 'string' &&
    unlockedStoneSet.has(raw.equippedStones as StoneThemeId)
      ? (raw.equippedStones as StoneThemeId)
      : defaults.equippedStones;

  const cultivationRank =
    typeof raw.cultivationRank === 'string' && raw.cultivationRank.trim().length > 0
      ? raw.cultivationRank.trim()
      : computeRankForLevel(level);

  return {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    nickname,
    emblem,
    cultivationRank,
    level,
    xp,
    xpToNext,
    spiritStones,
    jadeEssence,
    wins,
    losses,
    gamesPlayed,
    winStreak,
    unlockedBoards,
    unlockedStones,
    equippedBoard,
    equippedStones,
  };
}

/**
 * Safely validates and migrates saved settings data.
 */
export function migrateSettings(raw: unknown): AppSettings {
  const defaults = createDefaultSettings();
  if (!isPlainObject(raw)) return defaults;

  const defaultBoardSize: BoardSize =
    raw.defaultBoardSize === 9 || raw.defaultBoardSize === 13 || raw.defaultBoardSize === 19
      ? raw.defaultBoardSize
      : defaults.defaultBoardSize;

  const defaultRuleSet: RuleSet =
    raw.defaultRuleSet === 'chinese' || raw.defaultRuleSet === 'japanese'
      ? raw.defaultRuleSet
      : defaults.defaultRuleSet;

  const defaultKomi = toSafeFloat(raw.defaultKomi, defaults.defaultKomi, 0, 15.5);

  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    sfxEnabled: toSafeBool(raw.sfxEnabled, defaults.sfxEnabled),
    musicEnabled: toSafeBool(raw.musicEnabled, defaults.musicEnabled),
    sfxVolume: toSafeFloat(raw.sfxVolume, defaults.sfxVolume, 0, 1),
    musicVolume: toSafeFloat(raw.musicVolume, defaults.musicVolume, 0, 1),
    reducedMotion: toSafeBool(raw.reducedMotion, defaults.reducedMotion),
    parallaxEnabled: toSafeBool(raw.parallaxEnabled, defaults.parallaxEnabled),
    showCoordinates: toSafeBool(raw.showCoordinates, defaults.showCoordinates),
    showMoveNumbers: toSafeBool(raw.showMoveNumbers, defaults.showMoveNumbers),
    confirmTouchPlacement: toSafeBool(raw.confirmTouchPlacement, defaults.confirmTouchPlacement),
    defaultBoardSize,
    defaultRuleSet,
    defaultKomi,
  };
}

export function loadProfileFromStorage(storage?: StorageLike | null): PlayerProfile {
  const defaults = createDefaultProfile();
  const loaded = readStorage<PlayerProfile>('profile', defaults, migrateProfile, storage);
  return loaded;
}

export function loadSettingsFromStorage(storage?: StorageLike | null): AppSettings {
  const defaults = createDefaultSettings();
  const loaded = readStorage<AppSettings>('settings', defaults, migrateSettings, storage);
  return loaded;
}

const INITIAL_NOTIFICATIONS: NotificationEntry[] = [
  {
    id: 'welcome-realm',
    title: 'Welcome to the Celestial Go Pavilion',
    body: 'Challenge Immortal AI masters across 5 cultivation tiers, play locally with a friend, study captures in Practice Mode, or review classic games.',
    timestamp: 'Just now',
    read: false,
  },
  {
    id: 'season-scroll',
    title: 'Autumn Moon Cultivation Trials',
    body: 'Complete AI matches on 9×9, 13×13, or 19×19 boards to earn Spirit Stones and ascend your realm rank.',
    timestamp: 'Today',
    read: false,
  },
];

export type MatchOutcome = 'win' | 'loss' | 'draw';

interface AppStoreState {
  screen: AppScreen;
  profile: PlayerProfile;
  settings: AppSettings;
  notifications: NotificationEntry[];
  toasts: ToastItem[];
  isSettingsOpen: boolean;
  isNotificationsOpen: boolean;
  isOnlineModalOpen: boolean;
  isMatchSetupOpen: boolean;
  pendingSetupMode: 'local' | 'ai' | 'practice';

  setScreen: (screen: AppScreen) => void;
  updateProfile: (patch: Partial<PlayerProfile>) => void;
  recordMatchOutcome: (
    outcome: boolean | MatchOutcome,
    rewardSpiritStones?: number,
    rewardXp?: number
  ) => void;
  unlockBoardTheme: (id: BoardThemeId, cost: number) => boolean;
  unlockStoneTheme: (id: StoneThemeId, cost: number) => boolean;
  equipBoardTheme: (id: BoardThemeId) => void;
  equipStoneTheme: (id: StoneThemeId) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  markAllNotificationsRead: () => void;
  setSettingsOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setOnlineModalOpen: (open: boolean) => void;
  openMatchSetup: (mode: 'local' | 'ai' | 'practice') => void;
  closeMatchSetup: () => void;
}

const initialProfile = loadProfileFromStorage();
const initialSettings = loadSettingsFromStorage();

audioService.updateSettings({
  sfxEnabled: initialSettings.sfxEnabled,
  musicEnabled: initialSettings.musicEnabled,
  sfxVolume: initialSettings.sfxVolume,
  musicVolume: initialSettings.musicVolume,
});

export const useAppStore = create<AppStoreState>((set, get) => ({
  screen: 'menu',
  profile: initialProfile,
  settings: initialSettings,
  notifications: INITIAL_NOTIFICATIONS,
  toasts: [],
  isSettingsOpen: false,
  isNotificationsOpen: false,
  isOnlineModalOpen: false,
  isMatchSetupOpen: false,
  pendingSetupMode: 'ai',

  setScreen: (screen) => {
    audioService.playClick();
    set({ screen });
  },

  updateProfile: (patch) => {
    const next = migrateProfile({ ...get().profile, ...patch });
    writeStorage('profile', next);
    set({ profile: next });
  },

  recordMatchOutcome: (outcome, rewardSpiritStones, rewardXp) => {
    const normalized: MatchOutcome =
      outcome === true ? 'win' : outcome === false ? 'loss' : outcome;

    const stonesDelta =
      rewardSpiritStones ?? (normalized === 'win' ? 180 : normalized === 'draw' ? 100 : 60);
    const xpDelta =
      rewardXp ?? (normalized === 'win' ? 160 : normalized === 'draw' ? 110 : 75);

    const p = get().profile;
    let xp = p.xp + xpDelta;
    let level = p.level;
    let xpToNext = p.xpToNext;
    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      xpToNext = Math.round(xpToNext * 1.18);
    }

    const next: PlayerProfile = {
      ...p,
      schemaVersion: PROFILE_SCHEMA_VERSION,
      level,
      xp,
      xpToNext,
      cultivationRank: computeRankForLevel(level),
      spiritStones: p.spiritStones + stonesDelta,
      wins: p.wins + (normalized === 'win' ? 1 : 0),
      losses: p.losses + (normalized === 'loss' ? 1 : 0),
      gamesPlayed: p.gamesPlayed + 1,
      winStreak: normalized === 'win' ? p.winStreak + 1 : normalized === 'loss' ? 0 : p.winStreak,
    };

    writeStorage('profile', next);
    set({ profile: next });
  },

  unlockBoardTheme: (id, cost) => {
    const p = get().profile;
    if (p.unlockedBoards.includes(id)) return true;
    if (p.spiritStones < cost) {
      get().pushToast({
        title: 'Insufficient Spirit Stones',
        message: `You need ${cost} Spirit Stones to unlock this sacred board.`,
        tone: 'warning',
      });
      return false;
    }
    const next: PlayerProfile = {
      ...p,
      spiritStones: p.spiritStones - cost,
      unlockedBoards: [...p.unlockedBoards, id],
      equippedBoard: id,
    };
    writeStorage('profile', next);
    set({ profile: next });
    get().pushToast({
      title: 'Board Unlocked',
      message: 'New sacred Go board has been bound to your collection.',
      tone: 'success',
    });
    return true;
  },

  unlockStoneTheme: (id, cost) => {
    const p = get().profile;
    if (p.unlockedStones.includes(id)) return true;
    if (p.spiritStones < cost) {
      get().pushToast({
        title: 'Insufficient Spirit Stones',
        message: `You need ${cost} Spirit Stones to unlock this stone set.`,
        tone: 'warning',
      });
      return false;
    }
    const next: PlayerProfile = {
      ...p,
      spiritStones: p.spiritStones - cost,
      unlockedStones: [...p.unlockedStones, id],
      equippedStones: id,
    };
    writeStorage('profile', next);
    set({ profile: next });
    get().pushToast({
      title: 'Stone Set Unlocked',
      message: 'Your new spiritual Go stones are now equipped.',
      tone: 'success',
    });
    return true;
  },

  equipBoardTheme: (id) => {
    const p = get().profile;
    if (!p.unlockedBoards.includes(id)) return;
    audioService.playClick();
    const next = { ...p, equippedBoard: id };
    writeStorage('profile', next);
    set({ profile: next });
  },

  equipStoneTheme: (id) => {
    const p = get().profile;
    if (!p.unlockedStones.includes(id)) return;
    audioService.playClick();
    const next = { ...p, equippedStones: id };
    writeStorage('profile', next);
    set({ profile: next });
  },

  updateSettings: (patch) => {
    const next = migrateSettings({ ...get().settings, ...patch });
    writeStorage('settings', next);
    audioService.updateSettings({
      sfxEnabled: next.sfxEnabled,
      musicEnabled: next.musicEnabled,
      sfxVolume: next.sfxVolume,
      musicVolume: next.musicVolume,
    });
    set({ settings: next });
  },

  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { ...toast, id }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 3800);
    }
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },

  markAllNotificationsRead: () => {
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    }));
  },

  setSettingsOpen: (open) => {
    audioService.playClick();
    set({ isSettingsOpen: open });
  },

  setNotificationsOpen: (open) => {
    audioService.playClick();
    if (open) {
      get().markAllNotificationsRead();
    }
    set({ isNotificationsOpen: open });
  },

  setOnlineModalOpen: (open) => {
    audioService.playClick();
    set({ isOnlineModalOpen: open });
  },

  openMatchSetup: (mode) => {
    audioService.playClick();
    set({ pendingSetupMode: mode, isMatchSetupOpen: true });
  },

  closeMatchSetup: () => set({ isMatchSetupOpen: false }),
}));
