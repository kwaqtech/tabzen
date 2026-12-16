import assert from 'node:assert/strict';
import { findExistingDomainGroup } from '../src/utils/tabGrouping.ts';

const newTab = {
  id: 2,
  url: 'https://news.example.com/article',
  windowId: 1,
  groupId: -1,
  pinned: false,
};
const groupedPeer = {
  id: 1,
  url: 'https://www.example.com',
  windowId: 1,
  groupId: 7,
  pinned: false,
};

assert.equal(findExistingDomainGroup(newTab, [groupedPeer]), 7);
assert.equal(findExistingDomainGroup(newTab, [{ ...groupedPeer, windowId: 2 }]), null);
assert.equal(findExistingDomainGroup(newTab, [{ ...groupedPeer, groupId: -1 }]), null);
assert.equal(findExistingDomainGroup({ ...newTab, pinned: true }, [groupedPeer]), null);
assert.equal(findExistingDomainGroup({ ...newTab, groupId: 4 }, [groupedPeer]), null);
assert.equal(findExistingDomainGroup({ ...newTab, url: 'chrome://newtab' }, [groupedPeer]), null);

let activeTab = { ...newTab };
let peers = [activeTab, groupedPeer];
const groupCalls = [];
globalThis.chrome = {
  tabGroups: { Color: { BLUE: 'blue', CYAN: 'cyan', GREEN: 'green', GREY: 'grey', ORANGE: 'orange', PINK: 'pink', PURPLE: 'purple', RED: 'red', YELLOW: 'yellow' } },
  storage: { local: { get: async () => ({}), set: async () => {} } },
  tabs: {
    get: async () => activeTab,
    query: async () => peers,
    group: async (options) => {
      groupCalls.push(options);
      activeTab = { ...activeTab, groupId: options.groupId };
      peers = [activeTab, groupedPeer];
      return options.groupId;
    },
  },
};
const { groupTabWithExistingDomain } = await import('../src/background/tabManager.ts');
assert.equal(await groupTabWithExistingDomain(2), true);
assert.deepEqual(groupCalls, [{ tabIds: [2], groupId: 7 }]);
assert.equal(await groupTabWithExistingDomain(2), false);
assert.equal(groupCalls.length, 1);
