import type {
  ExtensionMessage,
  ExtensionMessageResponse,
  ClosedDuplicateTab,
  TabMetaMap,
  Workspace,
  WorkspaceTab,
} from '../types';
import { getRootDomain } from '../utils/domain.ts';
import { getStorage, setStorage } from '../utils/storage.ts';
import { findExistingDomainGroup } from '../utils/tabGrouping.ts';

const SUSPEND_ALARM = 'tabzen-auto-suspend';
const DUPLICATE_UNDO_KEY = 'tabzen-duplicate-undo';
type TabGroupColor = `${chrome.tabGroups.Color}`;
interface DuplicateUndoRecord {
  token: string;
  createdAt: number;
  tabs: ClosedDuplicateTab[];
}

const GROUP_COLORS: TabGroupColor[] = [
  chrome.tabGroups.Color.BLUE,
  chrome.tabGroups.Color.CYAN,
  chrome.tabGroups.Color.GREEN,
  chrome.tabGroups.Color.GREY,
  chrome.tabGroups.Color.ORANGE,
  chrome.tabGroups.Color.PINK,
  chrome.tabGroups.Color.PURPLE,
  chrome.tabGroups.Color.RED,
  chrome.tabGroups.Color.YELLOW,
];

function isSystemUrl(url?: string): boolean {
  return !url || /^(?:chrome|edge|chrome-extension|about|devtools|view-source):/i.test(url);
}

function isWhitelisted(url: string, whitelist: string[]): boolean {
  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return false;
  }

  return whitelist.some((entry) => {
    const normalized = entry.trim().toLowerCase()
      .replace(/^https?:\/\//, '')
      .split(/[/?#]/, 1)[0]
      .replace(/^www\./, '')
      .replace(/\.$/, '');
    return Boolean(normalized && (hostname === normalized || hostname.endsWith(`.${normalized}`)));
  });
}

function canDiscard(
  tab: chrome.tabs.Tab,
  meta: TabMetaMap,
  whitelist: string[],
): boolean {
  return tab.id !== undefined
    && !tab.active
    && !tab.pinned
    && !tab.discarded
    && !tab.audible
    && !isSystemUrl(tab.url)
    && !isWhitelisted(tab.url!, whitelist)
    && meta[tab.id]?.isDirty !== true;
}

function workspaceTabFrom(tab: chrome.tabs.Tab): WorkspaceTab | null {
  if (!tab.url || !/^https?:\/\//i.test(tab.url)) return null;
  return {
    url: tab.url,
    title: tab.title || tab.url,
    ...(tab.favIconUrl ? { favIconUrl: tab.favIconUrl } : {}),
  };
}

function colorForDomain(domain: string): TabGroupColor {
  let hash = 0;
  for (const char of domain) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return GROUP_COLORS[hash % GROUP_COLORS.length];
}

export async function initializeTabState(): Promise<void> {
  const [stored, tabs] = await Promise.all([
    getStorage(),
    chrome.tabs.query({}),
  ]);
  const now = Date.now();
  const tabMeta = { ...stored.tabMeta };
  for (const tab of tabs) {
    if (tab.id !== undefined && !tabMeta[tab.id]) {
      tabMeta[tab.id] = { lastAccessed: tab.lastAccessed ?? now, isDirty: false };
    }
  }
  await setStorage({ tabMeta });
}

export async function resetSessionStats(): Promise<void> {
  await setStorage({ stats: { totalSuspendedCount: 0 } });
}

export async function ensureSuspendAlarm(): Promise<void> {
  const alarm = await chrome.alarms.get(SUSPEND_ALARM);
  if (!alarm) await chrome.alarms.create(SUSPEND_ALARM, { periodInMinutes: 1 });
}

export async function updateTabAccess(tabId: number): Promise<void> {
  const tabMeta = await getStorage('tabMeta');
  tabMeta[tabId] = { lastAccessed: Date.now(), isDirty: tabMeta[tabId]?.isDirty ?? false };
  await setStorage({ tabMeta });
}

export async function removeTabState(tabId: number): Promise<void> {
  const tabMeta = await getStorage('tabMeta');
  if (!(tabId in tabMeta)) return;
  delete tabMeta[tabId];
  await setStorage({ tabMeta });
}

export async function setTabDirty(tabId: number, isDirty: boolean): Promise<void> {
  const tabMeta = await getStorage('tabMeta');
  tabMeta[tabId] = {
    lastAccessed: tabMeta[tabId]?.lastAccessed ?? Date.now(),
    isDirty,
  };
  await setStorage({ tabMeta });
}

export async function suspendInactiveTabs(force = false): Promise<number> {
  const settings = await getStorage('settings');
  if (!force && !settings.autoSuspendEnabled) return 0;

  const [tabs, tabMeta] = await Promise.all([
    chrome.tabs.query({}),
    getStorage('tabMeta'),
  ]);
  const now = Date.now();
  let suspended = 0;

  for (const tab of tabs) {
    if (!canDiscard(tab, tabMeta, settings.whitelist) || tab.id === undefined) continue;
    const lastAccessed = tabMeta[tab.id]?.lastAccessed ?? tab.lastAccessed ?? now;
    if (!force && now - lastAccessed < settings.suspendMinutes * 60_000) continue;
    if (!tabMeta[tab.id]) {
      tabMeta[tab.id] = { lastAccessed, isDirty: false };
    }

    try {
      const discarded = await chrome.tabs.discard(tab.id);
      if (discarded?.discarded) suspended += 1;
    } catch {
      // Chrome rejects discard for tabs that cannot be suspended.
    }
  }

  if (suspended > 0) {
    const stats = await getStorage('stats');
    const totalSuspendedCount = stats.totalSuspendedCount + suspended;
    await setStorage({
      tabMeta,
      stats: { totalSuspendedCount },
    });
  } else if (Object.keys(tabMeta).length !== Object.keys(await getStorage('tabMeta')).length) {
    await setStorage({ tabMeta });
  }
  return suspended;
}

export async function groupTabsByDomain(): Promise<number> {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const groups = new Map<string, number[]>();
  for (const tab of tabs) {
    if (tab.id === undefined || tab.pinned || tab.groupId !== -1) continue;
    const domain = tab.url ? getRootDomain(tab.url) : null;
    if (!domain) continue;
    groups.set(domain, [...(groups.get(domain) ?? []), tab.id]);
  }

  let created = 0;
  for (const [domain, tabIds] of groups) {
    if (tabIds.length < 2) continue;
    try {
      const groupId = await chrome.tabs.group({ tabIds });
      await chrome.tabGroups.update(groupId, {
        title: domain.charAt(0).toUpperCase() + domain.slice(1),
        color: colorForDomain(domain),
      });
      created += 1;
    } catch {
      // A tab may close or become ineligible while Chrome creates its group.
    }
  }
  return created;
}

export async function groupTabWithExistingDomain(tabId: number): Promise<boolean> {
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab.id === undefined || tab.windowId === undefined || !tab.url) return false;
    const peers = await chrome.tabs.query({ windowId: tab.windowId });
    const groupId = findExistingDomainGroup(tab, peers);
    if (groupId === null) return false;
    await chrome.tabs.group({ tabIds: [tabId], groupId });
    return true;
  } catch {
    // A tab can close or move while the matching group is being found.
    return false;
  }
}

export async function closeDuplicateTabs(): Promise<{ closedCount: number; undoToken?: string }> {
  const [tabs, tabMeta] = await Promise.all([
    chrome.tabs.query({ currentWindow: true }),
    getStorage('tabMeta'),
  ]);
  const byUrl = new Map<string, chrome.tabs.Tab[]>();
  for (const tab of tabs) {
    if (!tab.url || tab.id === undefined) continue;
    byUrl.set(tab.url, [...(byUrl.get(tab.url) ?? []), tab]);
  }

  const removeIds: number[] = [];
  for (const duplicates of byUrl.values()) {
    if (duplicates.length < 2) continue;
    const keep = [...duplicates].sort((left, right) => {
      if (left.active !== right.active) return left.active ? -1 : 1;
      const leftAccess = tabMeta[left.id!]?.lastAccessed ?? left.lastAccessed ?? 0;
      const rightAccess = tabMeta[right.id!]?.lastAccessed ?? right.lastAccessed ?? 0;
      return rightAccess - leftAccess;
    })[0];
    removeIds.push(...duplicates.filter((tab) => tab.id !== keep.id).map((tab) => tab.id!));
  }

  const candidates = removeIds
    .map((id) => tabs.find((tab) => tab.id === id))
    .filter((tab): tab is chrome.tabs.Tab => Boolean(tab?.id !== undefined && tab.windowId !== undefined && tab.url));
  if (candidates.length === 0) {
    await chrome.storage.session.remove(DUPLICATE_UNDO_KEY);
    return { closedCount: 0 };
  }

  const groupIds = [...new Set(candidates.map((tab) => tab.groupId).filter((id) => id !== undefined && id !== -1))];
  const groupDetails = new Map<number, NonNullable<ClosedDuplicateTab['group']>>();
  await Promise.all(groupIds.map(async (groupId) => {
    try {
      const group = await chrome.tabGroups.get(groupId);
      groupDetails.set(groupId, { title: group.title ?? '', color: group.color, collapsed: group.collapsed });
    } catch {
      // The group may disappear while duplicate tabs are being collected.
    }
  }));

  const snapshots: ClosedDuplicateTab[] = candidates.map((tab) => ({
    url: tab.url!,
    windowId: tab.windowId!,
    index: tab.index,
    pinned: Boolean(tab.pinned),
    originalTabId: tab.id!,
    ...(tab.groupId !== undefined && tab.groupId !== -1 ? { groupId: tab.groupId } : {}),
    ...(tab.groupId !== undefined ? { group: groupDetails.get(tab.groupId) } : {}),
  }));
  const undoToken = crypto.randomUUID();
  const undoRecord: DuplicateUndoRecord = { token: undoToken, createdAt: Date.now(), tabs: snapshots };
  await chrome.storage.session.set({ [DUPLICATE_UNDO_KEY]: undoRecord });

  const removedSnapshots: ClosedDuplicateTab[] = [];
  for (const snapshot of snapshots) {
    try {
      await chrome.tabs.remove(snapshot.originalTabId);
      removedSnapshots.push(snapshot);
    } catch {
      // The tab may already be closed.
    }
  }

  if (removedSnapshots.length === 0) {
    await chrome.storage.session.remove(DUPLICATE_UNDO_KEY);
    return { closedCount: 0 };
  }
  try {
    await chrome.storage.session.set({
      [DUPLICATE_UNDO_KEY]: { ...undoRecord, createdAt: Date.now(), tabs: removedSnapshots },
    });
  } catch {
    // The pre-close snapshot remains available; undo skips tabs that were not closed.
  }
  return { closedCount: removedSnapshots.length, undoToken };
}

export async function closeSelectedTabs(tabIds: number[]): Promise<number> {
  const selectedIds = new Set(tabIds);
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const tabsToClose = tabs
    .map((tab) => tab.id)
    .filter((tabId): tabId is number => tabId !== undefined && selectedIds.has(tabId));
  if (tabsToClose.length === 0) return 0;
  await chrome.tabs.remove(tabsToClose);
  return tabsToClose.length;
}

function isDuplicateUndoRecord(value: unknown): value is DuplicateUndoRecord {
  if (typeof value !== 'object' || value === null || !('token' in value) || !('createdAt' in value) || !('tabs' in value)) return false;
  const record = value as { token: unknown; createdAt: unknown; tabs: unknown };
  return typeof record.token === 'string'
    && typeof record.createdAt === 'number'
    && Array.isArray(record.tabs)
    && record.tabs.every((tab) => typeof tab === 'object' && tab !== null
      && 'url' in tab && typeof tab.url === 'string'
      && 'windowId' in tab && typeof tab.windowId === 'number'
      && 'index' in tab && typeof tab.index === 'number'
      && 'pinned' in tab && typeof tab.pinned === 'boolean'
      && 'originalTabId' in tab && typeof tab.originalTabId === 'number');
}

export async function undoCloseDuplicateTabs(undoToken: string): Promise<number> {
  if (!/^[\da-f-]{36}$/i.test(undoToken)) throw new Error('Undo expired.');
  const stored = await chrome.storage.session.get(DUPLICATE_UNDO_KEY);
  const record = stored[DUPLICATE_UNDO_KEY];
  if (!isDuplicateUndoRecord(record) || record.token !== undoToken || Date.now() - record.createdAt > 15_000) {
    if (isDuplicateUndoRecord(record) && record.token === undoToken) await chrome.storage.session.remove(DUPLICATE_UNDO_KEY);
    throw new Error('Undo expired.');
  }

  const openTabs = await chrome.tabs.query({});
  const openIds = new Set(openTabs.map((tab) => tab.id).filter((id): id is number => id !== undefined));
  const pending = record.tabs
    .filter((tab) => !openIds.has(tab.originalTabId))
    .sort((left, right) => left.windowId - right.windowId || left.index - right.index);
  const restored: Array<{ saved: ClosedDuplicateTab; tabId: number; windowId: number }> = [];

  for (const saved of pending) {
    try {
      let tab: chrome.tabs.Tab;
      try {
        tab = await chrome.tabs.create({
          windowId: saved.windowId,
          url: saved.url,
          index: saved.index,
          active: false,
          pinned: saved.pinned,
        });
      } catch {
        tab = await chrome.tabs.create({ url: saved.url, active: false, pinned: saved.pinned });
      }
      if (tab.id !== undefined && tab.windowId !== undefined) {
        restored.push({ saved, tabId: tab.id, windowId: tab.windowId });
      }
    } catch {
      // Continue restoring other duplicates if one saved URL is no longer available.
    }
  }

  if (restored.length === 0) {
    await chrome.storage.session.remove(DUPLICATE_UNDO_KEY);
    throw new Error('Undo expired.');
  }

  const groups = new Map<string, { originalGroupId: number; windowId: number; tabIds: number[]; info?: ClosedDuplicateTab['group'] }>();
  for (const item of restored) {
    const { groupId, group, pinned } = item.saved;
    if (groupId === undefined || pinned) continue;
    const key = `${item.windowId}:${groupId}`;
    const entry = groups.get(key) ?? { originalGroupId: groupId, windowId: item.windowId, tabIds: [], info: group };
    entry.tabIds.push(item.tabId);
    groups.set(key, entry);
  }
  for (const group of groups.values()) {
    try {
      let targetGroupId: number | undefined;
      try {
        const existing = await chrome.tabGroups.get(group.originalGroupId);
        if (existing.windowId === group.windowId) targetGroupId = existing.id;
      } catch {
        // Create a replacement group below if the original group was removed.
      }
      targetGroupId = targetGroupId === undefined
        ? await chrome.tabs.group({ tabIds: group.tabIds })
        : await chrome.tabs.group({ tabIds: group.tabIds, groupId: targetGroupId });
      if (group.info) await chrome.tabGroups.update(targetGroupId, group.info);
    } catch {
      // Tabs still restore if a group can no longer be recreated.
    }
  }

  await chrome.storage.session.remove(DUPLICATE_UNDO_KEY);
  return restored.length;
}

export async function saveWorkspace(name: string): Promise<void> {
  const normalizedName = name.trim();
  if (!normalizedName) throw new Error('Workspace name is required.');

  const [tabs, workspaces] = await Promise.all([
    chrome.tabs.query({ currentWindow: true }),
    getStorage('workspaces'),
  ]);
  const workspace: Workspace = {
    id: crypto.randomUUID(),
    name: normalizedName,
    createdAt: Date.now(),
    tabs: tabs.map(workspaceTabFrom).filter((tab): tab is WorkspaceTab => tab !== null),
  };
  if (workspace.tabs.length === 0) throw new Error('No restorable web tabs in this window.');
  await setStorage({ workspaces: [...workspaces, workspace] });
}

export async function restoreWorkspace(
  workspaceId: string,
  openInNewWindow = false,
): Promise<number> {
  const workspaces = await getStorage('workspaces');
  const workspace = workspaces.find((item) => item.id === workspaceId);
  if (!workspace) throw new Error('Workspace not found.');
  const urls = workspace.tabs
    .map((tab) => tab.url)
    .filter((url) => /^https?:\/\//i.test(url));
  if (urls.length === 0) throw new Error('Workspace has no restorable web tabs.');

  if (openInNewWindow) {
    await chrome.windows.create({ url: urls });
    return urls.length;
  }

  const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (activeTab?.windowId === undefined) throw new Error('No focused browser window.');
  let restored = 0;
  for (const [index, url] of urls.entries()) {
    try {
      await chrome.tabs.create({ windowId: activeTab.windowId, url, active: index === 0 });
      restored += 1;
    } catch {
      // Continue restoring remaining tabs when one saved URL is no longer valid.
    }
  }
  if (restored === 0) throw new Error('Could not restore workspace tabs.');
  return restored;
}

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  const workspaces = await getStorage('workspaces');
  await setStorage({ workspaces: workspaces.filter((item) => item.id !== workspaceId) });
}

export async function handleMessage(
  message: ExtensionMessage,
  senderTabId?: number,
): Promise<ExtensionMessageResponse> {
  try {
    switch (message.type) {
      case 'UPDATE_TAB_DIRTY':
        if (senderTabId === undefined) throw new Error('Missing sender tab.');
        await setTabDirty(senderTabId, message.payload.isDirty);
        break;
      case 'GROUP_BY_DOMAIN':
        await groupTabsByDomain();
        break;
      case 'CLOSE_DUPLICATES':
        {
          const result = await closeDuplicateTabs();
          return {
            ok: true,
            closedDuplicateCount: result.closedCount,
            ...(result.undoToken ? { undoToken: result.undoToken } : {}),
          };
        }
      case 'CLOSE_SELECTED_TABS':
        return {
          ok: true,
          closedSelectedCount: await closeSelectedTabs(message.payload.tabIds),
        };
      case 'UNDO_CLOSE_DUPLICATES':
        return { ok: true, restoredTabCount: await undoCloseDuplicateTabs(message.payload.undoToken) };
      case 'SLEEP_ALL_INACTIVE':
        await suspendInactiveTabs(true);
        break;
      case 'SAVE_WORKSPACE':
        await saveWorkspace(message.payload.name);
        break;
      case 'RESTORE_WORKSPACE':
        await restoreWorkspace(message.payload.workspaceId, message.payload.openInNewWindow);
        break;
      case 'DELETE_WORKSPACE':
        await deleteWorkspace(message.payload.workspaceId);
        break;
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'TabZen action failed.' };
  }
}

export function isExtensionMessage(value: unknown): value is ExtensionMessage {
  if (typeof value !== 'object' || value === null || !('type' in value)) return false;
  const message = value as { type: unknown; payload?: unknown };
  switch (message.type) {
    case 'GROUP_BY_DOMAIN':
    case 'CLOSE_DUPLICATES':
    case 'SLEEP_ALL_INACTIVE':
      return true;
    case 'CLOSE_SELECTED_TABS':
      return typeof message.payload === 'object' && message.payload !== null
        && 'tabIds' in message.payload
        && Array.isArray(message.payload.tabIds)
        && message.payload.tabIds.length > 0
        && message.payload.tabIds.every((tabId) => Number.isInteger(tabId) && tabId >= 0);
    case 'UNDO_CLOSE_DUPLICATES':
      return typeof message.payload === 'object' && message.payload !== null
        && 'undoToken' in message.payload
        && typeof message.payload.undoToken === 'string'
        && /^[\da-f-]{36}$/i.test(message.payload.undoToken);
    case 'UPDATE_TAB_DIRTY':
      return typeof message.payload === 'object' && message.payload !== null
        && 'isDirty' in message.payload && typeof message.payload.isDirty === 'boolean';
    case 'SAVE_WORKSPACE':
      return typeof message.payload === 'object' && message.payload !== null
        && 'name' in message.payload && typeof message.payload.name === 'string';
    case 'DELETE_WORKSPACE':
      return typeof message.payload === 'object' && message.payload !== null
        && 'workspaceId' in message.payload && typeof message.payload.workspaceId === 'string';
    case 'RESTORE_WORKSPACE':
      return typeof message.payload === 'object' && message.payload !== null
        && 'workspaceId' in message.payload
        && typeof message.payload.workspaceId === 'string'
        && (!('openInNewWindow' in message.payload)
          || typeof message.payload.openInNewWindow === 'boolean');
    default:
      return false;
  }
}

export { SUSPEND_ALARM };
