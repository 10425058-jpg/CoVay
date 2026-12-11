import { create } from 'zustand';
import { CURATED_REPLAY_RECORDS } from '@/engine/sgf';
import type { SavedGameRecord } from '@/engine/types';
import { readStorage, writeStorage } from '@/services/storage';

interface ReplayStoreState {
  userRecords: SavedGameRecord[];
  selectedRecordId: string;
  saveRecord: (record: SavedGameRecord) => void;
  deleteRecord: (id: string) => void;
  selectRecord: (id: string) => void;
  getAllRecords: () => SavedGameRecord[];
}

const initialUserRecords = readStorage<SavedGameRecord[]>('replays', []);

export const useReplayStore = create<ReplayStoreState>((set, get) => ({
  userRecords: initialUserRecords,
  selectedRecordId:
    initialUserRecords[0]?.id ?? CURATED_REPLAY_RECORDS[0]?.id ?? '',

  saveRecord: (record) => {
    const next = [record, ...get().userRecords.filter((r) => r.id !== record.id)].slice(0, 30);
    writeStorage('replays', next);
    set({ userRecords: next, selectedRecordId: record.id });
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
