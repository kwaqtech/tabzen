import {
  BookmarkFilledIcon,
  BookmarkIcon,
  DrawingPinFilledIcon,
  DrawingPinIcon,
  MagnifyingGlassIcon,
  SpeakerLoudIcon,
  SpeakerOffIcon,
  TrashIcon,
} from '@radix-ui/react-icons';
import { useEffect, useMemo, useState } from 'react';
import type { Language } from '../../types';
import { translate } from '../i18n';
import { PageHeading } from './PageHeading';

interface TabSwitcherProps {
  tabs: chrome.tabs.Tab[];
  language: Language;
  busy: boolean;
  loading: boolean;
  bookmarkedUrls: ReadonlySet<string>;
  onSelectTab: (tabId: number) => void;
  onTogglePinned: (tabId: number, pinned: boolean) => void;
  onToggleMuted: (tabId: number, muted: boolean) => void;
  onBookmarkTab: (tab: chrome.tabs.Tab) => void;
  onCloseSelectedTabs: (tabIds: number[]) => void;
}

export function TabSwitcher({
  tabs,
  language,
  busy,
  loading,
  bookmarkedUrls,
  onSelectTab,
  onTogglePinned,
  onToggleMuted,
  onBookmarkTab,
  onCloseSelectedTabs,
}: TabSwitcherProps) {
  const [query, setQuery] = useState('');
  const [selectedTabIds, setSelectedTabIds] = useState<Set<number>>(() => new Set());
  const [confirmingClose, setConfirmingClose] = useState(false);
  const matches = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return [...tabs]
      .filter((tab) => !search || `${tab.title ?? ''} ${tab.url ?? ''}`.toLocaleLowerCase().includes(search))
      .sort((left, right) => Number(Boolean(right.active)) - Number(Boolean(left.active)) || left.index - right.index);
  }, [query, tabs]);

  useEffect(() => {
    const openTabIds = new Set(tabs.map((tab) => tab.id).filter((tabId): tabId is number => tabId !== undefined));
    setSelectedTabIds((selected) => {
      const next = new Set([...selected].filter((tabId) => openTabIds.has(tabId)));
      return next.size === selected.size ? selected : next;
    });
  }, [tabs]);

  const toggleSelectedTab = (tabId: number): void => {
    setSelectedTabIds((selected) => {
      const next = new Set(selected);
      if (next.has(tabId)) next.delete(tabId);
      else next.add(tabId);
      return next;
    });
    setConfirmingClose(false);
  };

  const confirmText = translate(language, 'confirmCloseSelectedTabs')
    .replace('{count}', String(selectedTabIds.size));

  return (
    <section className="flex h-full min-h-0 flex-col px-4 pb-4">
      <PageHeading
        title={translate(language, 'tabSearchTitle')}
        description={translate(language, 'tabsDescription')}
        trailing={<span className="shrink-0 rounded-full bg-accent-soft px-2 py-1 text-[10px] font-semibold tabular-nums text-accent">{tabs.length} {translate(language, 'tab')}</span>}
      />
      <label className="relative mb-3 block shrink-0">
        <MagnifyingGlassIcon width="15" height="15" aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={translate(language, 'tabSearchPlaceholder')}
          aria-label={translate(language, 'tabSearchTitle')}
          className="h-10 w-full rounded-lg border border-rule bg-paper pl-9 pr-3 text-xs text-ink outline-none transition-colors placeholder:text-muted focus-visible:border-accent"
        />
      </label>
      {loading ? (
        <div role="status" aria-label={translate(language, 'loading')} className="min-h-0 flex-1 divide-y divide-rule overflow-hidden border-y border-rule">
          {[0, 1, 2].map((item) => (
            <div key={item} aria-hidden="true" className="flex h-[54px] items-center gap-3">
              <span className="size-4 animate-pulse rounded bg-rule" />
              <span className="h-3 flex-1 animate-pulse rounded bg-rule" />
              <span className="size-6 animate-pulse rounded bg-rule" />
            </div>
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="flex min-h-32 flex-1 flex-col items-center justify-center border-y border-rule px-4 text-center">
          <MagnifyingGlassIcon width="20" height="20" className="mb-2 text-muted" aria-hidden="true" />
          <p className="text-xs font-medium text-ink">{tabs.length === 0 ? translate(language, 'noTabsAvailable') : translate(language, 'noTabMatches')}</p>
          {tabs.length > 0 && <p className="mt-1 text-[10px] text-muted">{translate(language, 'tabSearchPlaceholder')}</p>}
        </div>
      ) : (
        <div className="tz-scroll-area min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ul className="divide-y divide-rule border-y border-rule bg-paper">
            {matches.map((tab) => {
              if (tab.id === undefined) return null;
              const title = tab.title?.trim() || tab.url || translate(language, 'untitledTab');
              return (
                <li
                  key={tab.id}
                  className={`group border-l-2 transition-colors ${tab.active ? 'border-accent bg-accent-soft/50' : selectedTabIds.has(tab.id) ? 'border-transparent bg-accent-soft' : 'border-transparent'}`}
                >
                  <div className="flex min-h-[54px] items-center">
                    <input
                      type="checkbox"
                      checked={selectedTabIds.has(tab.id)}
                      disabled={busy}
                      onChange={() => toggleSelectedTab(tab.id!)}
                      aria-label={translate(language, 'selectTab').replace('{title}', title)}
                      className="ml-2 size-4 shrink-0 accent-accent"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onSelectTab(tab.id!)}
                      aria-current={tab.active ? 'page' : undefined}
                      aria-label={`${title}${tab.discarded ? `, ${translate(language, 'sleepingTabIndicator')}` : ''}`}
                      title={title}
                      className="flex min-h-[58px] min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left hover:bg-accent-soft focus-visible:outline-offset-[-2px]"
                    >
                      <TabFavicon tab={tab} title={title} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-ink">{title}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-muted">{tabDomain(tab.url)}</span>
                      </span>
                      {tab.discarded && <span className="shrink-0 rounded bg-canvas px-1.5 py-1 text-[9px] font-medium text-muted">{translate(language, 'sleepingTabIndicator')}</span>}
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5 pr-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onTogglePinned(tab.id!, !tab.pinned)}
                        aria-label={translate(language, tab.pinned ? 'unpinTab' : 'pinTab')}
                        aria-pressed={Boolean(tab.pinned)}
                        title={translate(language, tab.pinned ? 'unpinTab' : 'pinTab')}
                        className={`flex size-7 items-center justify-center rounded-md disabled:opacity-40 ${tab.pinned ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-accent'}`}
                      >
                        {tab.pinned
                          ? <DrawingPinFilledIcon width="15" height="15" />
                          : <DrawingPinIcon width="15" height="15" />}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onToggleMuted(tab.id!, !tab.mutedInfo?.muted)}
                        aria-label={translate(language, tab.mutedInfo?.muted ? 'unmuteTab' : 'muteTab')}
                        aria-pressed={Boolean(tab.mutedInfo?.muted)}
                        title={translate(language, tab.mutedInfo?.muted ? 'unmuteTab' : 'muteTab')}
                        className={`flex size-7 items-center justify-center rounded-md disabled:opacity-40 ${tab.mutedInfo?.muted ? 'bg-danger-soft text-danger' : 'text-muted hover:bg-canvas hover:text-accent'}`}
                      >
                        {tab.mutedInfo?.muted
                          ? <SpeakerOffIcon width="15" height="15" />
                          : <SpeakerLoudIcon width="15" height="15" />}
                      </button>
                      <button
                        type="button"
                        disabled={busy || !tab.url || bookmarkedUrls.has(tab.url)}
                        onClick={() => onBookmarkTab(tab)}
                        aria-label={translate(language, bookmarkedUrls.has(tab.url ?? '') ? 'bookmarkAlreadySaved' : 'saveBookmark')}
                        aria-pressed={bookmarkedUrls.has(tab.url ?? '')}
                        title={translate(language, bookmarkedUrls.has(tab.url ?? '') ? 'bookmarkAlreadySaved' : 'saveBookmark')}
                        className={`flex size-7 items-center justify-center rounded-md disabled:opacity-40 ${bookmarkedUrls.has(tab.url ?? '') ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-canvas hover:text-accent'}`}
                      >
                        {bookmarkedUrls.has(tab.url ?? '')
                          ? <BookmarkFilledIcon width="15" height="15" />
                          : <BookmarkIcon width="15" height="15" />}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {selectedTabIds.size > 0 && (
        <div className="mt-2 shrink-0 pt-2">
          {confirmingClose ? (
            <div className="rounded-lg border border-rule bg-paper px-3 py-2">
              <p className="text-[11px] font-medium text-ink">{confirmText}</p>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingClose(false)}
                  className="min-h-8 rounded-md px-3 text-[10px] font-medium text-muted hover:bg-canvas hover:text-ink disabled:opacity-50"
                >
                  {translate(language, 'cancel')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    onCloseSelectedTabs([...selectedTabIds]);
                    setConfirmingClose(false);
                  }}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-danger px-3 text-[10px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <TrashIcon width="13" height="13" aria-hidden="true" />
                  {translate(language, 'closeTabs')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex min-h-9 items-center justify-between gap-3">
              <span className="truncate text-[11px] font-medium text-muted">
                {translate(language, 'selectedTabsCount').replace('{count}', String(selectedTabIds.size))}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingClose(true)}
                aria-label={translate(language, 'closeSelectedTabs').replace('{count}', String(selectedTabIds.size))}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-danger/30 bg-paper px-3 text-[11px] font-semibold text-danger hover:border-danger/50 hover:bg-danger-soft disabled:opacity-50"
              >
                <TrashIcon width="14" height="14" aria-hidden="true" />
                {translate(language, 'closeTabs')}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function TabFavicon({ tab, title }: { tab: chrome.tabs.Tab; title: string }) {
  const [failed, setFailed] = useState(false);
  if (tab.favIconUrl && !failed) {
    return (
      <img
        src={tab.favIconUrl}
        alt=""
        onError={() => setFailed(true)}
        className="size-6 shrink-0 rounded-md bg-paper object-contain p-0.5"
      />
    );
  }
  const identity = tabDomain(tab.url) || title;
  return (
    <span
      aria-hidden="true"
      className={`flex size-6 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold ${tab.active ? 'bg-accent text-accent-ink' : 'bg-accent-soft text-accent'}`}
    >
      {identity.charAt(0).toLocaleUpperCase()}
    </span>
  );
}

function tabDomain(url?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.hostname || parsed.protocol.replace(':', '');
  } catch {
    return url;
  }
}
