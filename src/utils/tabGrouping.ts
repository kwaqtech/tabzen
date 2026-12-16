import { getRootDomain } from './domain.ts';

export interface GroupableTab {
  id?: number;
  url?: string;
  pinned?: boolean;
  groupId?: number;
  windowId?: number;
}

export function findExistingDomainGroup(tab: GroupableTab, peers: GroupableTab[]): number | null {
  if (tab.id === undefined || tab.windowId === undefined || tab.pinned || tab.groupId !== -1 || !tab.url) {
    return null;
  }
  const domain = getRootDomain(tab.url);
  if (!domain) return null;

  for (const peer of peers) {
    if (peer.id === tab.id || peer.windowId !== tab.windowId || peer.groupId === undefined || peer.groupId === -1 || !peer.url) {
      continue;
    }
    if (getRootDomain(peer.url) === domain) return peer.groupId;
  }
  return null;
}
