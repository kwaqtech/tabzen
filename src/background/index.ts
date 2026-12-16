import {
  ensureSuspendAlarm,
  groupTabWithExistingDomain,
  handleMessage,
  initializeTabState,
  isExtensionMessage,
  removeTabState,
  resetSessionStats,
  setTabDirty,
  SUSPEND_ALARM,
  suspendInactiveTabs,
  updateTabAccess,
} from './tabManager';

void ensureSuspendAlarm().catch((error) => console.error('TabZen alarm setup failed.', error));

chrome.runtime.onInstalled.addListener(() => {
  void Promise.all([ensureSuspendAlarm(), initializeTabState()])
    .catch((error) => console.error('TabZen initialization failed.', error));
});

chrome.runtime.onStartup.addListener(() => {
  void resetSessionStats()
    .catch((error) => console.error('TabZen session stats reset failed.', error));
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  void updateTabAccess(tabId)
    .catch((error) => console.error('TabZen access timestamp update failed.', error));
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url !== undefined) {
    void updateTabAccess(tabId).then(() => setTabDirty(tabId, false))
      .catch((error) => console.error('TabZen tab state update failed.', error));
  } else if (changeInfo.status === 'complete') {
    void setTabDirty(tabId, false)
      .catch((error) => console.error('TabZen tab state update failed.', error));
  }
  if (changeInfo.status === 'complete') {
    void groupTabWithExistingDomain(tabId)
      .catch((error) => console.error('TabZen domain grouping failed.', error));
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void removeTabState(tabId)
    .catch((error) => console.error('TabZen tab cleanup failed.', error));
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== SUSPEND_ALARM) return;
  void suspendInactiveTabs()
    .catch((error) => console.error('TabZen suspend check failed.', error));
});

chrome.runtime.onMessage.addListener((rawMessage, sender, sendResponse) => {
  if (!isExtensionMessage(rawMessage)) return false;
  void handleMessage(rawMessage, sender.tab?.id)
    .then(sendResponse)
    .catch((error) => sendResponse({
      ok: false,
      error: error instanceof Error ? error.message : 'TabZen action failed.',
    }));
  return true;
});
