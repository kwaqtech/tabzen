import { BookmarkIcon, ExternalLinkIcon, MagnifyingGlassIcon, TrashIcon } from '@radix-ui/react-icons';
import { useMemo, useState } from 'react';
import type { Language } from '../../types';
import { translate } from '../i18n';
import { PageHeading } from './PageHeading';

interface BookmarkEntry {
  id: string;
  title: string;
  url: string;
  folderPath: string;
}

interface BookmarksTabProps {
  tree: chrome.bookmarks.BookmarkTreeNode[];
  language: Language;
  loading: boolean;
  busy: boolean;
  onOpen: (url: string) => void;
  onDelete: (bookmarkId: string) => void;
}

export function BookmarksTab({
  tree,
  language,
  loading,
  busy,
  onOpen,
  onDelete,
}: BookmarksTabProps) {
  const [query, setQuery] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const bookmarks = useMemo(() => flattenBookmarks(tree), [tree]);
  const matches = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return bookmarks.filter((bookmark) =>
      !search || `${bookmark.title} ${bookmark.url} ${bookmark.folderPath}`.toLocaleLowerCase().includes(search),
    );
  }, [bookmarks, query]);

  return (
    <section className="px-4 pb-4">
      <PageHeading
        title={translate(language, 'bookmarksTitle')}
        description={translate(language, 'bookmarksDescription')}
        trailing={<span className="shrink-0 rounded-full bg-accent-soft px-2 py-1 text-[10px] font-semibold tabular-nums text-accent">{bookmarks.length}</span>}
      />
      <label className="relative mb-3 block">
        <MagnifyingGlassIcon width="15" height="15" aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={translate(language, 'bookmarkSearch')}
          aria-label={translate(language, 'bookmarkSearch')}
          className="h-10 w-full rounded-lg border border-rule bg-paper pl-9 pr-3 text-xs text-ink outline-none placeholder:text-muted focus-visible:border-accent"
        />
      </label>
      {loading ? (
        <div role="status" aria-label={translate(language, 'loading')} className="space-y-2">
          <div aria-hidden="true" className="h-14 animate-pulse rounded bg-paper" />
          <div aria-hidden="true" className="h-14 animate-pulse rounded bg-paper" />
        </div>
      ) : matches.length === 0 ? (
        <div className="flex min-h-32 flex-col items-center justify-center border-y border-rule px-4 text-center">
          <BookmarkIcon width="20" height="20" className="mb-2 text-muted" aria-hidden="true" />
          <p className="text-xs font-medium text-ink">{bookmarks.length === 0 ? translate(language, 'noBookmarks') : translate(language, 'noBookmarkMatches')}</p>
          {bookmarks.length === 0 && <p className="mt-1 text-[10px] text-muted">{translate(language, 'saveBookmark')}</p>}
        </div>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule bg-paper">
          {matches.map((bookmark) => (
            <li key={bookmark.id} className="flex min-h-[58px] items-center gap-2 py-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onOpen(bookmark.url)}
                aria-label={`${translate(language, 'openBookmark')}: ${bookmark.title}`}
                title={bookmark.title}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-accent-soft disabled:opacity-50"
              >
                <ExternalLinkIcon width="14" height="14" className="shrink-0 text-accent" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-ink">{bookmark.title || bookmark.url}</span>
                  <span className="mt-0.5 block truncate text-[10px] text-muted">
                    {bookmark.folderPath || translate(language, 'bookmarkFolder')} · {bookmark.url}
                  </span>
                </span>
              </button>
              {confirmingId === bookmark.id ? (
                <div className="flex shrink-0 items-center gap-1">
                  <span className="max-w-16 text-[9px] leading-tight text-danger">
                    {translate(language, 'confirmDeleteBookmark')}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmingId(null)}
                    className="rounded-md px-1.5 py-1 text-[9px] font-medium text-muted hover:bg-canvas disabled:opacity-50"
                  >
                    {translate(language, 'cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      onDelete(bookmark.id);
                      setConfirmingId(null);
                    }}
                    className="rounded-md bg-danger-soft px-1.5 py-1 text-[9px] font-semibold text-danger disabled:opacity-50"
                  >
                    {translate(language, 'confirmDelete')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingId(bookmark.id)}
                  aria-label={`${translate(language, 'deleteBookmark')}: ${bookmark.title}`}
                  title={translate(language, 'deleteBookmark')}
                  className="mr-1 flex size-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                >
                  <TrashIcon width="15" height="15" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function flattenBookmarks(
  nodes: chrome.bookmarks.BookmarkTreeNode[],
  folders: string[] = [],
): BookmarkEntry[] {
  return nodes.flatMap((node) => {
    if (node.url) {
      return [{
        id: node.id,
        title: node.title,
        url: node.url,
        folderPath: folders.join(' / '),
      }];
    }
    return node.children ? flattenBookmarks(node.children, node.title ? [...folders, node.title] : folders) : [];
  });
}
