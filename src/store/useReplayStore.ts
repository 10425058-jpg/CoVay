import { create } from 'zustand';
import { CURATED_REPLAY_RECORDS } from '@/engine/sgf';
import type { BoardSize, GameMode, MoveRecord, RuleSet, SavedGameRecord } from '@/engine/types';
import { readStorage, writeStorage, type StorageLike } from '@/services/storage';

const VALID_MODES: ReadonlyArray<GameMode> = ['local', 'ai', 'practice', 'replay'];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeMoveRecord(raw: unknown, boardSize: BoardSize, index: number): MoveRecord | null {
  if (!isPlainObject(raw)) return null;
  const color = raw.color === 'black' || raw.color === 'white' ? raw.color : null;
  const type =
    raw.type === 'place' || raw.type === 'pass' || raw.type === 'resign' ? raw.type : null;
  if (!color || !type) return null;

  let point: { row: number; col: number } | undefined;
  if (type === 'place') {
    if (!isPlainObject(raw.point)) return null;
    const row = typeof raw.point.row === 'number' ? raw.point.row : -1;
    const col = typeof raw.point.col === 'number' ? raw.point.col : -1;
    if (
      !Number.isInteger(row) ||
      !Number.isInteger(col) ||
      row < 0 ||
      row >= boardSize ||
      col < 0 ||
      col >= boardSize
    ) {
      return null;
    }
    point = { row, col };
  }

  const captured: Array<{ row: number; col: number }> = [];
  if (Array.isArray(raw.captured)) {
    for (const pt of raw.captured) {
      if (
        isPlainObject(pt) &&
        typeof pt.row === 'number' &&
        typeof pt.col === 'number' &&
        Number.isInteger(pt.row) &&
        Number.isInteger(pt.col) &&
        pt.row >= 0 &&
        pt.row < boardSize &&
        pt.col >= 0 &&
        pt.col < boardSize
      ) {
        captured.push({ row: pt.row, col: pt.col });
      }
    }
  }

  return {
    moveNumber:
      typeof raw.moveNumber === 'number' && Number.isInteger(raw.moveNumber) && raw.moveNumber > 0
        ? raw.moveNumber
        : index + 1,
    color,
    type,
    point,
    captured,
    timestamp:
      typeof raw.timestamp === 'number' && Number.isFinite(raw.timestamp)
        ? raw.timestamp
        : 0,
    notation:
      typeof raw.notation === 'string' && raw.notation.trim().length > 0
        ? raw.notation.trim()
        : type.toUpperCase(),
  };
}

/**
 * Safely validates and migrates saved replay arrays from LocalStorage,
 * discarding corrupted entries while preserving all valid game records.
 */
export function migrateReplays(raw: unknown): SavedGameRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: SavedGameRecord[] = [];
  const seenIds = new Set<string>();

  for (const entry of raw) {
    if (!isPlainObject(entry)) continue;
    const id = typeof entry.id === 'string' && entry.id.trim().length > 0 ? entry.id.trim() : null;
    if (!id || seenIds.has(id)) continue;

    const boardSize: BoardSize | null =
      entry.boardSize === 9 || entry.boardSize === 13 || entry.boardSize === 19
        ? entry.boardSize
        : null;
    if (!boardSize) continue;

    const ruleSet: RuleSet =
      entry.ruleSet === 'chinese' || entry.ruleSet === 'japanese' ? entry.ruleSet : 'chinese';
    const mode: GameMode =
      typeof entry.mode === 'string' && VALID_MODES.includes(entry.mode as GameMode)
        ? (entry.mode as GameMode)
        : 'local';
    const komi =
      typeof entry.komi === 'number' && Number.isFinite(entry.komi)
        ? Math.min(15.5, Math.max(0, entry.komi))
        : ruleSet === 'chinese'
        ? 7.5
        : 6.5;

    if (!Array.isArray(entry.moves)) continue;
    const moves: MoveRecord[] = [];
    for (let i = 0; i < entry.moves.length; i++) {
      const sanitized = sanitizeMoveRecord(entry.moves[i], boardSize, i);
      if (sanitized) moves.push(sanitized);
    }

    seenIds.add(id);
    valid.push({
      id,
      title:
        typeof entry.title === 'string' && entry.title.trim().length > 0
          ? entry.title.trim()
          : 'Saved Match',
      date:
        typeof entry.date === 'string' && entry.date.trim().length > 0
          ? entry.date.trim()
          : 'Unknown Date',
      mode,
      boardSize,
      ruleSet,
      komi,
      blackPlayer:
        typeof entry.blackPlayer === 'string' && entry.blackPlayer.trim().length > 0
          ? entry.blackPlayer.trim()
          : 'Black',
      whitePlayer:
        typeof entry.whitePlayer === 'string' && entry.whitePlayer.trim().length > 0
          ? entry.whitePlayer.trim()
          : 'White',
      resultSummary:
        typeof entry.resultSummary === 'string' && entry.resultSummary.trim().length > 0
          ? entry.resultSummary.trim()
          : 'Completed',
      moves,
    });

    if (valid.length >= 30) break;
  }

  return valid;
}

export function loadReplaysFromStorage(storage?: StorageLike | null): SavedGameRecord[] {
  return readStorage<SavedGameRecord[]>('replays', [], migrateReplays, storage);
}

interface ReplayStoreState {
  userRecords: SavedGameRecord[];
  selectedRecordId: string;
  saveRecord: (record: SavedGameRecord) => void;
  deleteRecord: (id: string) => void;
  selectRecord: (id: string) => void;
  getAllRecords: () => SavedGameRecord[];
}

const initialUserRecords = loadReplaysFromStorage();

export const useReplayStore = create<ReplayStoreState>((set, get) => ({
  userRecords: initialUserRecords,
  selectedRecordId:
    initialUserRecords[0]?.id ?? CURATED_REPLAY_RECORDS[0]?.id ?? '',

  saveRecord: (record) => {
    const sanitizedList = migrateReplays([
      record,
      ...get().userRecords.filter((r) => r.id !== record.id),
    ]);
    writeStorage('replays', sanitizedList);
    set({
      userRecords: sanitizedList,
      selectedRecordId: sanitizedList[0]?.id ?? record.id,
    });
  },

  deleteRecord: (id) => {
    const next = get().userRecords.filter((r) => r.id !== id);
    writeStorage('replays', next);
    const all = [...next, ...CURATED_REPLAY_RECORDS];
    set({
      userRecords: next,
      selectedRecordId: all[0]?.id ?? '',
    });
  },

  selectRecord: (id) => set({ selectedRecordId: id }),

  getAllRecords: () => [...get().userRecords, ...CURATED_REPLAY_RECORDS],
}));
