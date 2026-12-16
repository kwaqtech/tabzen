import assert from 'node:assert/strict';

globalThis.chrome = {
  storage: {
    local: {
      get: async () => ({
        settings: { suspendMinutes: 30, whitelist: ['keep.example'] },
        tabMeta: {},
        workspaces: [],
        stats: { totalSuspendedCount: 0 },
      }),
    },
  },
};

const { getStorage } = await import('../src/utils/storage.ts');
const settings = await getStorage('settings');
assert.equal(settings.suspendMinutes, 30);
assert.deepEqual(settings.whitelist, ['keep.example']);
assert.equal(settings.language, 'vi');
assert.equal(settings.autoSuspendEnabled, false);

const { TRANSLATIONS, translate } = await import('../src/popup/i18n.ts');
assert.deepEqual(Object.keys(TRANSLATIONS.vi).sort(), Object.keys(TRANSLATIONS.en).sort());
assert.equal(translate('vi', 'overview'), 'Tổng quan');
assert.equal(translate('en', 'overview'), 'Overview');

const oldAccess = Date.now() - 16 * 60_000;
const stored = {
  settings: { suspendMinutes: 15, whitelist: [], language: 'vi', autoSuspendEnabled: false },
  tabMeta: { 17: { lastAccessed: oldAccess, isDirty: false } },
  workspaces: [],
  stats: { totalSuspendedCount: 0 },
};
const eligibleTab = {
  id: 17,
  windowId: 1,
  url: 'https://example.com',
  active: false,
  pinned: false,
  discarded: false,
  audible: false,
  groupId: -1,
};
const discardedIds = [];
globalThis.chrome = {
  tabGroups: { Color: { BLUE: 'blue', CYAN: 'cyan', GREEN: 'green', GREY: 'grey', ORANGE: 'orange', PINK: 'pink', PURPLE: 'purple', RED: 'red', YELLOW: 'yellow' } },
  storage: { local: {
    get: async () => structuredClone(stored),
    set: async (update) => Object.assign(stored, update),
  } },
  tabs: {
    query: async () => [eligibleTab],
    discard: async (tabId) => {
      discardedIds.push(tabId);
      return { ...eligibleTab, discarded: true };
    },
  },
};
const { resetSessionStats, suspendInactiveTabs } = await import('../src/background/tabManager.ts');
assert.equal(await suspendInactiveTabs(false), 0);
assert.deepEqual(discardedIds, []);
assert.equal(await suspendInactiveTabs(true), 1);
assert.deepEqual(discardedIds, [17]);
assert.equal(stored.stats.totalSuspendedCount, 1);
stored.settings.autoSuspendEnabled = true;
assert.equal(await suspendInactiveTabs(false), 1);
assert.deepEqual(discardedIds, [17, 17]);
assert.equal(stored.stats.totalSuspendedCount, 2);
await resetSessionStats();
assert.deepEqual(stored.stats, { totalSuspendedCount: 0 });

const duplicateTabs = [
  { id: 1, windowId: 1, index: 0, url: 'https://example.com', active: true, pinned: false, groupId: 7 },
  { id: 2, windowId: 1, index: 1, url: 'https://example.com', active: false, pinned: false, groupId: 7 },
  { id: 3, windowId: 1, index: 2, url: 'https://other.example', active: false, pinned: false, groupId: -1 },
];
const sessionState = {};
const restoredGroups = [];
let nextTabId = 4;
globalThis.chrome = {
  tabGroups: {
    Color: { BLUE: 'blue', CYAN: 'cyan', GREEN: 'green', GREY: 'grey', ORANGE: 'orange', PINK: 'pink', PURPLE: 'purple', RED: 'red', YELLOW: 'yellow' },
    get: async (id) => ({ id, windowId: 1, title: 'Example', color: 'blue', collapsed: false }),
    update: async () => {},
  },
  storage: {
    local: { get: async () => ({ tabMeta: {} }), set: async () => {} },
    session: {
      get: async (key) => ({ [key]: sessionState[key] }),
      set: async (update) => Object.assign(sessionState, update),
      remove: async (key) => { delete sessionState[key]; },
    },
  },
  tabs: {
    query: async () => duplicateTabs,
    remove: async (tabIds) => {
      for (const id of Array.isArray(tabIds) ? tabIds : [tabIds]) {
        const index = duplicateTabs.findIndex((tab) => tab.id === id);
        if (index < 0) throw new Error('Tab not found.');
        duplicateTabs.splice(index, 1);
      }
    },
    create: async (properties) => {
      const tab = { id: nextTabId++, windowId: properties.windowId ?? 1, index: properties.index ?? duplicateTabs.length, url: properties.url, active: properties.active ?? false, pinned: properties.pinned ?? false, groupId: -1 };
      duplicateTabs.push(tab);
      return tab;
    },
    group: async ({ tabIds, groupId }) => {
      const target = groupId ?? 8;
      restoredGroups.push({ tabIds, groupId: target });
      for (const tab of duplicateTabs) if (tabIds.includes(tab.id)) tab.groupId = target;
      return target;
    },
  },
};

const { handleMessage, isExtensionMessage } = await import('../src/background/tabManager.ts');
const closeResponse = await handleMessage({ type: 'CLOSE_DUPLICATES' });
assert.equal(closeResponse.ok, true);
assert.equal(closeResponse.closedDuplicateCount, 1);
assert.equal(duplicateTabs.some((tab) => tab.id === 2), false);
assert.equal(isExtensionMessage({ type: 'UNDO_CLOSE_DUPLICATES', payload: { undoToken: closeResponse.undoToken } }), true);
assert.equal(isExtensionMessage({ type: 'UNDO_CLOSE_DUPLICATES', payload: { undoToken: 'invalid' } }), false);

const undoResponse = await handleMessage({ type: 'UNDO_CLOSE_DUPLICATES', payload: { undoToken: closeResponse.undoToken } });
assert.equal(undoResponse.ok, true);
assert.equal(undoResponse.restoredTabCount, 1);
assert.equal(duplicateTabs.some((tab) => tab.id === 4 && tab.url === 'https://example.com'), true);
assert.deepEqual(restoredGroups, [{ tabIds: [4], groupId: 7 }]);
assert.equal(sessionState['tabzen-duplicate-undo'], undefined);
assert.equal(isExtensionMessage({ type: 'CLOSE_SELECTED_TABS', payload: { tabIds: [1, 3] } }), true);
assert.equal(isExtensionMessage({ type: 'CLOSE_SELECTED_TABS', payload: { tabIds: ['1'] } }), false);
const selectedCloseResponse = await handleMessage({ type: 'CLOSE_SELECTED_TABS', payload: { tabIds: [1, 3] } });
assert.equal(selectedCloseResponse.ok, true);
assert.equal(selectedCloseResponse.closedSelectedCount, 2);
assert.equal(duplicateTabs.some((tab) => tab.id === 1 || tab.id === 3), false);
