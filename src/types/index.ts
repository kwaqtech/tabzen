export type Language = 'vi' | 'en';

export interface Settings {
  suspendMinutes: number;
  whitelist: string[];
  language: Language;
  autoSuspendEnabled: boolean;
}

export interface TabMeta {
  lastAccessed: number;
  isDirty: boolean;
}

export type TabMetaMap = Record<number, TabMeta>;

export interface WorkspaceTab {
  url: string;
  title: string;
  favIconUrl?: string;
}

export interface Workspace {
  id: string;
  name: string;
  createdAt: number;
  tabs: WorkspaceTab[];
}

export interface ClosedDuplicateTab {
  url: string;
  windowId: number;
  index: number;
  pinned: boolean;
  originalTabId: number;
  groupId?: number;
  group?: {
    title: string;
    color: `${chrome.tabGroups.Color}`;
    collapsed: boolean;
  };
}

export interface Stats {
  totalSuspendedCount: number;
}

export interface StorageSchema {
  settings: Settings;
  tabMeta: TabMetaMap;
  workspaces: Workspace[];
  stats: Stats;
}

export type ExtensionMessage =
  | { type: 'UPDATE_TAB_DIRTY'; payload: { isDirty: boolean } }
  | { type: 'GROUP_BY_DOMAIN' }
  | { type: 'CLOSE_DUPLICATES' }
  | { type: 'CLOSE_SELECTED_TABS'; payload: { tabIds: number[] } }
  | { type: 'UNDO_CLOSE_DUPLICATES'; payload: { undoToken: string } }
  | { type: 'SLEEP_ALL_INACTIVE' }
  | { type: 'SAVE_WORKSPACE'; payload: { name: string } }
  | {
      type: 'RESTORE_WORKSPACE';
      payload: { workspaceId: string; openInNewWindow?: boolean };
    }
  | { type: 'DELETE_WORKSPACE'; payload: { workspaceId: string } };

export interface ExtensionMessageResponse {
  ok: boolean;
  error?: string;
  undoToken?: string;
  closedDuplicateCount?: number;
  closedSelectedCount?: number;
  restoredTabCount?: number;
}
