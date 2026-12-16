import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkIcon,
  CheckCircledIcon,
  DashboardIcon,
  ExclamationTriangleIcon,
  GearIcon,
  MagnifyingGlassIcon,
  RowsIcon,
  Cross2Icon,
} from '@radix-ui/react-icons';
import type { ExtensionMessage, ExtensionMessageResponse, Language, StorageSchema } from '../types';
import { DEFAULT_STORAGE, getStorage } from '../utils/storage';
import { translate, translateError, type MessageKey } from './i18n';
import { BookmarksTab } from './components/BookmarksTab';
import { QuickActions } from './components/QuickActions';
import { SettingsTab } from './components/SettingsTab';
import { StatsHeader } from './components/StatsHeader';
import { TabSwitcher } from './components/TabSwitcher';
import { WorkspacesTab } from './components/WorkspacesTab';

type View = 'tabs' | 'bookmarks' | 'quickTools' | 'workspaces' | 'settings';
type Notice = { key: MessageKey; count?: number; undoToken?: string } | { error: string } | null;

export function App() {
  const [data, setData] = useState<StorageSchema>(DEFAULT_STORAGE);
  const [browserTabs, setBrowserTabs] = useState<chrome.tabs.Tab[]>([]);
  const [bookmarkTree, setBookmarkTree] = useState<chrome.bookmarks.BookmarkTreeNode[]>([]);
  const [view, setView] = useState<View>('tabs');
  const [busy, setBusy] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [bookmarksLoading, setBookmarksLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const language: Language = data.settings.language === 'en' ? 'en' : 'vi';
  const bookmarkedUrls = useMemo(() => {
    const urls = new Set<string>();
    const collect = (nodes: chrome.bookmarks.BookmarkTreeNode[]): void => {
      for (const node of nodes) {
        if (node.url) urls.add(node.url);
        if (node.children) collect(node.children);
      }
    };
    collect(bookmarkTree);
    return urls;
  }, [bookmarkTree]);

  const refresh = useCallback(async () => {
    try {
      const [stored, tabs] = await Promise.all([
        getStorage(),
        chrome.tabs.query({ currentWindow: true }),
      ]);
      setData(stored);
      setBrowserTabs(tabs);
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshBookmarks = useCallback(async () => {
    try {
      setBookmarkTree(await chrome.bookmarks.getTree());
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    } finally {
      setBookmarksLoading(false);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    void refresh();
    const onStorageChanged = (_changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
      if (area === 'local') void refresh();
    };
    chrome.storage.onChanged.addListener(onStorageChanged);
    chrome.tabs.onCreated.addListener(refresh);
    chrome.tabs.onRemoved.addListener(refresh);
    chrome.tabs.onUpdated.addListener(refresh);
    chrome.tabs.onActivated.addListener(refresh);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChanged);
      chrome.tabs.onCreated.removeListener(refresh);
      chrome.tabs.onRemoved.removeListener(refresh);
      chrome.tabs.onUpdated.removeListener(refresh);
      chrome.tabs.onActivated.removeListener(refresh);
    };
  }, [refresh]);

  useEffect(() => {
    void refreshBookmarks();
    const onBookmarksChanged = () => void refreshBookmarks();
    chrome.bookmarks.onCreated.addListener(onBookmarksChanged);
    chrome.bookmarks.onRemoved.addListener(onBookmarksChanged);
    chrome.bookmarks.onChanged.addListener(onBookmarksChanged);
    chrome.bookmarks.onMoved.addListener(onBookmarksChanged);
    return () => {
      chrome.bookmarks.onCreated.removeListener(onBookmarksChanged);
      chrome.bookmarks.onRemoved.removeListener(onBookmarksChanged);
      chrome.bookmarks.onChanged.removeListener(onBookmarksChanged);
      chrome.bookmarks.onMoved.removeListener(onBookmarksChanged);
    };
  }, [refreshBookmarks]);

  useEffect(() => {
    if (notice === null) return;
    const timeout = window.setTimeout(
      () => setNotice(null),
      'key' in notice && notice.key === 'duplicatesClosed' ? 5000 : 4000,
    );
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const runCommand = useCallback(async (message: ExtensionMessage): Promise<void> => {
    setBusy(true);
    setNotice(null);
    try {
      const response = await chrome.runtime.sendMessage(message) as ExtensionMessageResponse;
      if (!response?.ok) throw new Error(response?.error || 'Action failed.');
      if (message.type === 'CLOSE_DUPLICATES') {
        const count = response.closedDuplicateCount ?? 0;
        setNotice(count === 0
          ? { key: 'noDuplicates' }
          : { key: 'duplicatesClosed', count, undoToken: response.undoToken });
      } else if (message.type === 'CLOSE_SELECTED_TABS') {
        setNotice({ key: 'selectedTabsClosed', count: response.closedSelectedCount ?? 0 });
      } else if (message.type === 'UNDO_CLOSE_DUPLICATES') {
        setNotice({ key: 'tabsRestored', count: response.restoredTabCount ?? 0 });
      } else {
        setNotice({ key: 'done' });
      }
      await refresh();
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    } finally {
      setBusy(false);
    }
  }, [language, refresh]);

  const selectTab = useCallback(async (tabId: number): Promise<void> => {
    try {
      await chrome.tabs.update(tabId, { active: true });
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    }
  }, []);

  const updateTab = useCallback(async (
    tabId: number,
    properties: chrome.tabs.UpdateProperties,
  ): Promise<void> => {
    setBusy(true);
    setNotice(null);
    try {
      await chrome.tabs.update(tabId, properties);
      if (properties.pinned !== undefined) {
        setNotice({ key: properties.pinned ? 'tabPinned' : 'tabUnpinned' });
      } else if (properties.muted !== undefined) {
        setNotice({ key: properties.muted ? 'tabMuted' : 'tabUnmuted' });
      }
      await refresh();
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const saveBookmark = useCallback(async (tab: chrome.tabs.Tab): Promise<void> => {
    if (!tab.url) return;
    setBusy(true);
    setNotice(null);
    try {
      const existing = await chrome.bookmarks.search({ url: tab.url });
      if (existing.length > 0) {
        setNotice({ key: 'bookmarkAlreadySaved' });
        return;
      }
      await chrome.bookmarks.create({ title: tab.title?.trim() || tab.url, url: tab.url });
      setNotice({ key: 'bookmarkSaved' });
      await refreshBookmarks();
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    } finally {
      setBusy(false);
    }
  }, [refreshBookmarks]);

  const openBookmark = useCallback(async (url: string): Promise<void> => {
    try {
      await chrome.tabs.create({ url, active: true });
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    }
  }, []);

  const deleteBookmark = useCallback(async (bookmarkId: string): Promise<void> => {
    setBusy(true);
    setNotice(null);
    try {
      await chrome.bookmarks.remove(bookmarkId);
      setNotice({ key: 'bookmarkDeleted' });
      await refreshBookmarks();
    } catch (error) {
      setNotice({ error: error instanceof Error ? error.message : '' });
    } finally {
      setBusy(false);
    }
  }, [refreshBookmarks]);

  const noticeText = notice === null
    ? ''
    : 'key' in notice
      ? translate(language, notice.key).replace('{count}', String(notice.count ?? ''))
      : translateError(language, notice.error);

  return (
    <main className="tz-enter flex h-[520px] w-[380px] flex-col overflow-hidden bg-canvas text-ink">
      <StatsHeader
        openTabs={browserTabs.length}
        sleepingTabs={browserTabs.filter((tab) => tab.discarded).length}
        stats={data.stats}
        language={language}
        autoSuspendEnabled={data.settings.autoSuspendEnabled}
        loading={isLoading}
      />
      <nav aria-label={translate(language, 'mainNavigation')} className="mx-3 my-2 grid shrink-0 grid-cols-5 gap-1 rounded-xl border border-rule bg-paper p-1">
        {([
          ['tabs', MagnifyingGlassIcon],
          ['bookmarks', BookmarkIcon],
          ['quickTools', DashboardIcon],
          ['workspaces', RowsIcon],
          ['settings', GearIcon],
        ] as const).map(([tab, Icon]) => (
          <button
            key={tab}
            type="button"
            aria-current={view === tab ? 'page' : undefined}
            onClick={() => setView(tab)}
            className={`flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-[10px] font-medium ${view === tab ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-ink'}`}
          >
            <Icon width="15" height="15" aria-hidden="true" />
            <span className="whitespace-nowrap">{translate(language, tab)}</span>
          </button>
        ))}
      </nav>
      <div className={`tz-scroll-area min-h-0 flex-1 overscroll-contain ${view === 'tabs' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
        {view === 'tabs' && (
          <TabSwitcher
            tabs={browserTabs}
            language={language}
            busy={busy}
            loading={isLoading}
            bookmarkedUrls={bookmarkedUrls}
            onSelectTab={(tabId) => void selectTab(tabId)}
            onTogglePinned={(tabId, pinned) => void updateTab(tabId, { pinned })}
            onToggleMuted={(tabId, muted) => void updateTab(tabId, { muted })}
            onBookmarkTab={(tab) => void saveBookmark(tab)}
            onCloseSelectedTabs={(tabIds) => void runCommand({ type: 'CLOSE_SELECTED_TABS', payload: { tabIds } })}
          />
        )}
        {view === 'bookmarks' && (
          <BookmarksTab
            tree={bookmarkTree}
            language={language}
            loading={bookmarksLoading}
            busy={busy}
            onOpen={(url) => void openBookmark(url)}
            onDelete={(bookmarkId) => void deleteBookmark(bookmarkId)}
          />
        )}
        {view === 'quickTools' && <QuickActions busy={busy} language={language} onAction={(type) => void runCommand({ type })} />}
        {view === 'workspaces' && <WorkspacesTab workspaces={data.workspaces} busy={busy} loading={isLoading} language={language} onCommand={runCommand} />}
        {view === 'settings' && <SettingsTab settings={data.settings} language={language} />}
      </div>
      {notice !== null && (
        <div
          role={noticeIsError(notice) ? 'alert' : 'status'}
          aria-live={noticeIsError(notice) ? 'assertive' : 'polite'}
          aria-atomic="true"
          className={`mx-3 mb-3 flex shrink-0 items-center gap-2 rounded-lg border px-3 py-2 text-[11px] ${noticeIsError(notice) ? 'border-danger/30 bg-danger-soft text-danger' : 'border-success/30 bg-paper text-success'}`}
        >
          {noticeIsError(notice)
            ? <ExclamationTriangleIcon width="15" height="15" aria-hidden="true" />
            : <CheckCircledIcon width="15" height="15" aria-hidden="true" />}
          <span className="flex-1">{noticeText}</span>
          {'undoToken' in notice && notice.undoToken && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runCommand({ type: 'UNDO_CLOSE_DUPLICATES', payload: { undoToken: notice.undoToken! } })}
              className="shrink-0 rounded border border-current px-2 py-1 text-[10px] font-semibold hover:bg-canvas disabled:opacity-50"
            >
              {translate(language, 'undo')}
            </button>
          )}
          <button type="button" aria-label={translate(language, 'dismissNotice')} onClick={() => setNotice(null)} className="rounded p-1 text-muted hover:bg-canvas hover:text-ink">
            <Cross2Icon width="14" height="14" aria-hidden="true" />
          </button>
        </div>
      )}
    </main>
  );
}

function noticeIsError(notice: Exclude<Notice, null>): boolean {
  return 'error' in notice;
}
