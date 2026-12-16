import type { Settings, Stats, StorageSchema, Workspace, TabMetaMap } from '../types';

export const DEFAULT_STORAGE: StorageSchema = {
  settings: { suspendMinutes: 15, whitelist: [], language: 'vi', autoSuspendEnabled: false },
  tabMeta: {},
  workspaces: [],
  stats: { totalSuspendedCount: 0 },
};

export type StorageUpdate = {
  settings?: Partial<Settings>;
  tabMeta?: TabMetaMap;
  workspaces?: Workspace[];
  stats?: Partial<Stats>;
};

export function getStorage(): Promise<StorageSchema>;
export function getStorage<K extends keyof StorageSchema>(key: K): Promise<StorageSchema[K]>;
export async function getStorage<K extends keyof StorageSchema>(
  key?: K,
): Promise<StorageSchema | StorageSchema[K]> {
  const stored = await chrome.storage.local.get(DEFAULT_STORAGE);
  const merged: StorageSchema = {
    ...DEFAULT_STORAGE,
    ...stored,
    settings: { ...DEFAULT_STORAGE.settings, ...stored.settings },
    tabMeta: stored.tabMeta ?? DEFAULT_STORAGE.tabMeta,
    workspaces: stored.workspaces ?? DEFAULT_STORAGE.workspaces,
    stats: { ...DEFAULT_STORAGE.stats, ...stored.stats },
  };
  return key ? merged[key] : merged;
}

export async function setStorage(update: StorageUpdate): Promise<void> {
  const current = await getStorage();
  await chrome.storage.local.set({
    ...update,
    ...(update.settings ? { settings: { ...current.settings, ...update.settings } } : {}),
    ...(update.stats ? { stats: { ...current.stats, ...update.stats } } : {}),
  });
}
