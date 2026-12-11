import { beforeEach, describe, expect, it } from 'vitest';
import type { SavedGameRecord } from '@/engine/types';
import { STORAGE_PREFIX, writeStorage, type StorageLike } from '@/services/storage';
import {
  PROFILE_SCHEMA_VERSION,
  SETTINGS_SCHEMA_VERSION,
  computeRankForLevel,
  createDefaultProfile,
  createDefaultSettings,
  loadProfileFromStorage,
  loadSettingsFromStorage,
  migrateProfile,
  migrateSettings,
  useAppStore,
} from '../useAppStore';
import { useGameStore } from '../useGameStore';
import { loadReplaysFromStorage, migrateReplays } from '../useReplayStore';

function createMemoryStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

describe('Profile Defaults, Save/Load & Schema Migration', () => {
  it('initializes new player profiles with realistic zeroed starting stats at Level 1', () => {
    const profile = createDefaultProfile();
    expect(profile.schemaVersion).toBe(PROFILE_SCHEMA_VERSION);
    expect(profile.level).toBe(1);
    expect(profile.xp).toBe(0);
    expect(profile.wins).toBe(0);
    expect(profile.losses).toBe(0);
    expect(profile.gamesPlayed).toBe(0);
    expect(profile.winStreak).toBe(0);
    expect(profile.spiritStones).toBe(0);
    expect(profile.jadeEssence).toBe(0);
    expect(profile.cultivationRank).toBe(computeRankForLevel(1));
  });

  it('preserves existing v1 player progress when migrating to schemaVersion 2', () => {
    const mem = createMemoryStorage();
    const legacyV1Profile = {
      nickname: 'Daoist Lin',
      emblem: '龍',
      cultivationRank: 'Foundation Establishment · Stage II',
      level: 7,
      xp: 120,
      xpToNext: 450,
      spiritStones: 890,
      jadeEssence: 40,
      wins: 11,
      losses: 4,
      gamesPlayed: 15,
      winStreak: 4,
      unlockedBoards: ['celestial-parchment', 'imperial-kaya', 'jade-sanctuary'],
      unlockedStones: ['classic-yunzi', 'celestial-jade'],
      equippedBoard: 'jade-sanctuary',
      equippedStones: 'celestial-jade',
    };

    writeStorage('profile', legacyV1Profile, mem);
    const loaded = loadProfileFromStorage(mem);

    expect(loaded.schemaVersion).toBe(PROFILE_SCHEMA_VERSION);
    expect(loaded.nickname).toBe('Daoist Lin');
    expect(loaded.emblem).toBe('龍');
    expect(loaded.level).toBe(7);
    expect(loaded.wins).toBe(11);
    expect(loaded.losses).toBe(4);
    expect(loaded.gamesPlayed).toBe(15);
    expect(loaded.winStreak).toBe(4);
    expect(loaded.spiritStones).toBe(890);
    expect(loaded.equippedBoard).toBe('jade-sanctuary');
    expect(loaded.unlockedBoards).toContain('jade-sanctuary');
  });

  it('safely recovers from missing, corrupted JSON, or malformed profile data', () => {
    const mem = createMemoryStorage();

    // Missing storage -> realistic default
    expect(loadProfileFromStorage(mem)).toEqual(createDefaultProfile());

    // Corrupted JSON -> realistic default (does not throw)
    mem.setItem(STORAGE_PREFIX + 'profile', '{not-valid-json!!!');
    expect(loadProfileFromStorage(mem)).toEqual(createDefaultProfile());

    // Primitive/null JSON -> realistic default
    mem.setItem(STORAGE_PREFIX + 'profile', 'null');
    expect(loadProfileFromStorage(mem)).toEqual(createDefaultProfile());

    // Partially corrupted fields -> repairs bad fields while keeping valid ones
    const repaired = migrateProfile({
      nickname: '  Jade Hermit  ',
      level: -5,
      wins: 6,
      losses: 2,
      gamesPlayed: 3, // inconsistent (< wins + losses)
      winStreak: Number.NaN,
      spiritStones: -100,
      unlockedBoards: ['unknown-board'],
      equippedBoard: 'jade-sanctuary', // locked! should fall back to default
    });
    expect(repaired.nickname).toBe('Jade Hermit');
    expect(repaired.level).toBe(1);
    expect(repaired.wins).toBe(6);
    expect(repaired.losses).toBe(2);
    expect(repaired.gamesPlayed).toBe(8);
    expect(repaired.winStreak).toBe(0);
    expect(repaired.spiritStones).toBe(0);
    expect(repaired.equippedBoard).toBe('celestial-parchment');
  });

  it('validates and migrates settings safely across reloads and corruption', () => {
    const mem = createMemoryStorage();
    mem.setItem(STORAGE_PREFIX + 'settings', '{{broken');
    expect(loadSettingsFromStorage(mem)).toEqual(createDefaultSettings());

    const migrated = migrateSettings({
      sfxEnabled: false,
      sfxVolume: 99,
      musicVolume: -2,
      defaultBoardSize: 13,
      defaultRuleSet: 'japanese',
      defaultKomi: 6.5,
      showMoveNumbers: true,
    });
    expect(migrated.schemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
    expect(migrated.sfxEnabled).toBe(false);
    expect(migrated.sfxVolume).toBe(1);
    expect(migrated.musicVolume).toBe(0);
    expect(migrated.defaultBoardSize).toBe(13);
    expect(migrated.defaultRuleSet).toBe('japanese');
    expect(migrated.showMoveNumbers).toBe(true);

    writeStorage('settings', migrated, mem);
    expect(loadSettingsFromStorage(mem)).toEqual(migrated);
  });

  it('preserves valid replays and discards corrupted replay entries safely', () => {
    const mem = createMemoryStorage();
    const validRecord: SavedGameRecord = {
      id: 'match-1',
      title: 'Test Scroll',
      date: '2026-12-11',
      mode: 'ai',
      boardSize: 9,
      ruleSet: 'chinese',
      komi: 7.5,
      blackPlayer: 'Cloud Wanderer',
      whitePlayer: 'AI',
      resultSummary: 'B+2.5',
      moves: [
        {
          moveNumber: 1,
          color: 'black',
          type: 'place',
          point: { row: 4, col: 4 },
          captured: [],
          timestamp: 1000,
          notation: 'E5',
        },
      ],
    };

    const mixed = [
      validRecord,
      { id: 'bad-size', boardSize: 25, moves: [] },
      { id: '', boardSize: 9, moves: [] },
      null,
      'corrupted',
    ];

    writeStorage('replays', mixed, mem);
    const loaded = loadReplaysFromStorage(mem);
    expect(loaded.length).toBe(1);
    expect(loaded[0]?.id).toBe('match-1');
    expect(loaded[0]?.moves.length).toBe(1);

    // Corrupted JSON falls back to empty array cleanly
    mem.setItem(STORAGE_PREFIX + 'replays', '[broken');
    expect(loadReplaysFromStorage(mem)).toEqual([]);
    expect(migrateReplays('not-an-array')).toEqual([]);
  });
});

describe('Match Outcome Statistics — Local 2P vs AI vs Practice', () => {
  beforeEach(() => {
    useAppStore.setState({ profile: createDefaultProfile() });
  });

  it('does NOT record Local 2P match results (resign or scoring) to the single player profile', () => {
    // 1. Local 2P ending by resignation
    useGameStore.getState().startMatch({
      mode: 'local',
      size: 9,
      ruleSet: 'chinese',
      komi: 7.5,
      blackName: 'Player A',
      whiteName: 'Player B',
    });
    useGameStore.getState().handleIntersectionClick({ row: 4, col: 4 });
    useGameStore.getState().handleResign();

    let profile = useAppStore.getState().profile;
    expect(profile.wins).toBe(0);
    expect(profile.losses).toBe(0);
    expect(profile.gamesPlayed).toBe(0);
    expect(profile.winStreak).toBe(0);
    expect(profile.xp).toBe(0);
    expect(profile.spiritStones).toBe(0);

    // 2. Local 2P ending by double-pass scoring
    useGameStore.getState().startMatch({
      mode: 'local',
      size: 9,
      ruleSet: 'chinese',
      komi: 7.5,
    });
    useGameStore.getState().handleIntersectionClick({ row: 4, col: 4 });
    useGameStore.getState().handlePass();
    useGameStore.getState().handlePass();
    useGameStore.getState().handleFinalizeScoring();

    profile = useAppStore.getState().profile;
    expect(profile.wins).toBe(0);
    expect(profile.losses).toBe(0);
    expect(profile.gamesPlayed).toBe(0);
    expect(profile.winStreak).toBe(0);
    expect(profile.xp).toBe(0);
    expect(profile.spiritStones).toBe(0);
  });

  it('correctly records AI wins, AI losses, and prevents double-counting on finalized matches', () => {
    // AI Win (player plays Black, places stone, enters scoring and wins on 9x9 area score!)
    useGameStore.getState().startMatch({
      mode: 'ai',
      size: 9,
      ruleSet: 'chinese',
      komi: 7.5,
      aiDifficulty: 'beginner',
      playerColor: 'black',
    });

    // Place a single Black stone so Black owns the entire 81-point area vs 7.5 komi, then finalize
    const gs = useGameStore.getState().gameState;
    gs.board[4]![4] = 'black';
    useGameStore.setState({
      gameState: { ...gs, status: 'scoring', endReason: 'double-pass' },
    });
    useGameStore.getState().handleFinalizeScoring();

    // Calling finalize a second time must NOT double-count stats
    useGameStore.getState().handleFinalizeScoring();

    let profile = useAppStore.getState().profile;
    expect(profile.wins).toBe(1);
    expect(profile.losses).toBe(0);
    expect(profile.gamesPlayed).toBe(1);
    expect(profile.winStreak).toBe(1);
    expect(profile.spiritStones).toBeGreaterThan(0);

    // AI Loss (player resigns as Black)
    useGameStore.getState().startMatch({
      mode: 'ai',
      size: 9,
      ruleSet: 'chinese',
      komi: 7.5,
      aiDifficulty: 'expert',
      playerColor: 'black',
    });
    useGameStore.getState().handleResign();

    profile = useAppStore.getState().profile;
    expect(profile.wins).toBe(1);
    expect(profile.losses).toBe(1);
    expect(profile.gamesPlayed).toBe(2);
    expect(profile.winStreak).toBe(0);
  });

  it('does NOT modify player profile statistics in Practice Mode', () => {
    useGameStore.getState().startMatch({
      mode: 'practice',
      size: 9,
      ruleSet: 'chinese',
      komi: 7.5,
    });
    useGameStore.getState().handlePass();
    useGameStore.getState().handlePass();
    useGameStore.getState().handleFinalizeScoring();

    const profile = useAppStore.getState().profile;
    expect(profile.gamesPlayed).toBe(0);
    expect(profile.wins).toBe(0);
    expect(profile.losses).toBe(0);
  });
});
