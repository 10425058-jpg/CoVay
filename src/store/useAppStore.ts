import { create } from 'zustand';
import type { ToastItem } from '@/components/ui';
import { audioService } from '@/services/audio';
import { readStorage, writeStorage } from '@/services/storage';
import type { BoardSize, RuleSet } from '@/engine/types';

export type AppScreen =
  | 'menu'
  | 'game'
  | 'replay'
  | 'profile'
  | 'leaderboard'
  | 'collection';

export type BoardThemeId = 'celestial-parchment' | 'imperial-kaya' | 'jade-sanctuary';
export type StoneThemeId = 'classic-yunzi' | 'celestial-jade' | 'obsidian-pearl';

export interface PlayerProfile {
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

const DEFAULT_PROFILE: PlayerProfile = {
  nickname: 'Cloud Wanderer',
  emblem: '仙',
  cultivationRank: 'Golden Core · Stage III',
  level: 14,
  xp: 640,
  xpToNext: 1000,
  spiritStones: 2850,
  jadeEssence: 140,
  wins: 18,
  losses: 9,
  gamesPlayed: 27,
  winStreak: 3,
  unlockedBoards: ['celestial-parchment', 'imperial-kaya'],
  unlockedStones: ['classic-yunzi', 'celestial-jade'],
  equippedBoard: 'celestial-parchment',
  equippedStones: 'classic-yunzi',
};

const DEFAULT_SETTINGS: AppSettings = {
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

const INITIAL_NOTIFICATIONS: NotificationEntry[] = [
  {
    id: 'welcome-realm',
    title: 'Welcome to the Celestial Go Pavilion',
    body: 'Challenge Immortal AI masters across 5 cultivation tiers, study captures in Practice Mode, or review classic games.',
    timestamp: 'Just now',
    read: false,
  },
  {
    id: 'season-scroll',
    title: 'Autumn Moon Cultivation Trials',
    body: 'Complete local or AI matches on 9×9, 13×13, or 19×19 boards to earn Spirit Stones and ascend your realm rank.',
    timestamp: 'Today',
    read: false,
  },
];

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

function computeRankForLevel(level: number): string {
  const tierIndex = Math.min(Math.floor((level - 1) / 5), CULTIVATION_TIERS.length - 1);
  const stage = ((level - 1) % 5) + 1;
  const numerals = ['I', 'II', 'III', 'IV', 'V'];
  return `${CULTIVATION_TIERS[tierIndex]} · Stage ${numerals[stage - 1]}`;
}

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
  recordMatchOutcome: (won: boolean, rewardSpiritStones?: number, rewardXp?: number) => void;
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

const initialProfile = readStorage<PlayerProfile>('profile', DEFAULT_PROFILE);
const initialSettings = readStorage<AppSettings>('settings', DEFAULT_SETTINGS);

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
    const next = { ...get().profile, ...patch };
    writeStorage('profile', next);
    set({ profile: next });
  },

  recordMatchOutcome: (won, rewardSpiritStones = won ? 180 : 60, rewardXp = won ? 160 : 75) => {
    const p = get().profile;
    let xp = p.xp + rewardXp;
    let level = p.level;
    let xpToNext = p.xpToNext;
    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      xpToNext = Math.round(xpToNext * 1.18);
    }

    const next: PlayerProfile = {
      ...p,
      level,
      xp,
      xpToNext,
      cultivationRank: computeRankForLevel(level),
      spiritStones: p.spiritStones + rewardSpiritStones,
      wins: p.wins + (won ? 1 : 0),
      losses: p.losses + (won ? 0 : 1),
      gamesPlayed: p.gamesPlayed + 1,
      winStreak: won ? p.winStreak + 1 : 0,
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
    const next = { ...get().settings, ...patch };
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
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 3800);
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
