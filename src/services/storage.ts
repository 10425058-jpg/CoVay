export const STORAGE_PREFIX = 'covay_xianxia_';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Access to localStorage can throw in restricted browser environments
  }
  return null;
}

export function readRawStorage(
  key: string,
  storage: StorageLike | null = getDefaultStorage()
): unknown {
  try {
    if (!storage) return undefined;
    const raw = storage.getItem(STORAGE_PREFIX + key);
    if (raw === null || raw === '') return undefined;
    return JSON.parse(raw) as unknown;
  } catch {
    // Corrupted JSON or inaccessible storage returns undefined cleanly
    return undefined;
  }
}

export function readStorage<T>(
  key: string,
  fallback: T,
  sanitize?: (raw: unknown) => T,
  storage: StorageLike | null = getDefaultStorage()
): T {
  const raw = readRawStorage(key, storage);
  if (raw === undefined) return fallback;
  if (sanitize) {
    try {
      return sanitize(raw);
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

export function writeStorage<T>(
  key: string,
  value: T,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    // Ignore quota or privacy mode errors gracefully
    return false;
  }
}
