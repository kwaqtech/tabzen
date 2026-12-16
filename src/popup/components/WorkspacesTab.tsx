import { useState } from 'react';
import { DownloadIcon, ExternalLinkIcon, PlusIcon, TrashIcon } from '@radix-ui/react-icons';
import type { FormEvent } from 'react';
import type { ExtensionMessage, Language, Workspace } from '../../types';
import { translate } from '../i18n';
import { PageHeading } from './PageHeading';

interface WorkspacesTabProps {
  workspaces: Workspace[];
  busy: boolean;
  loading: boolean;
  language: Language;
  onCommand: (message: ExtensionMessage) => Promise<void>;
}

export function WorkspacesTab({ workspaces, busy, loading, language, onCommand }: WorkspacesTabProps) {
  const [name, setName] = useState('');

  async function saveWorkspace(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!name.trim()) return;
    await onCommand({ type: 'SAVE_WORKSPACE', payload: { name } });
    setName('');
  }

  return (
    <div className="px-4 pb-4">
      <PageHeading title={translate(language, 'workspaces')} description={translate(language, 'workspaceManagerDescription')} />
      <section className="border-b border-rule pb-3">
        <div className="mb-2.5">
          <h3 className="text-xs font-semibold text-ink">{translate(language, 'saveWindow')}</h3>
          <p className="mt-0.5 text-[10px] text-muted">{translate(language, 'saveWindowDescription')}</p>
        </div>
        <form className="flex flex-col gap-1.5" onSubmit={(event) => void saveWorkspace(event)}>
          <label htmlFor="workspace-name" className="text-[10px] font-medium text-muted">{translate(language, 'workspaceName')}</label>
          <div className="flex gap-2">
            <input
              id="workspace-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={translate(language, 'workspaceName')}
              maxLength={60}
              className="h-9 min-w-0 flex-1 rounded-lg border border-rule bg-paper px-3 text-xs text-ink outline-none placeholder:text-muted focus-visible:border-accent"
            />
            <button disabled={busy || !name.trim()} type="submit" className="flex items-center gap-1.5 rounded-lg bg-accent px-3 text-[10px] font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50">
              <PlusIcon width="14" height="14" /> {translate(language, 'save')}
            </button>
          </div>
        </form>
      </section>

      <section className="pt-3">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold tracking-tight">{translate(language, 'savedWorkspaces')}</h2>
          <span className="rounded-full bg-accent-soft px-2 py-1 text-[10px] font-semibold tabular-nums text-accent">{workspaces.length}</span>
        </div>
        {loading ? (
          <div role="status" aria-label={translate(language, 'loading')} className="space-y-2">
            <div aria-hidden="true" className="h-16 animate-pulse rounded bg-paper" />
            <div aria-hidden="true" className="h-16 animate-pulse rounded bg-paper" />
          </div>
        ) : workspaces.length === 0 ? (
          <div className="flex min-h-28 flex-col items-center justify-center border-y border-rule px-4 text-center">
            <p className="text-xs font-semibold text-ink">{translate(language, 'noWorkspaces')}</p>
            <p className="mt-1 text-[10px] text-muted">{translate(language, 'noWorkspacesDescription')}</p>
          </div>
        ) : (
          <ul className="divide-y divide-rule border-y border-rule">
            {[...workspaces].sort((a, b) => b.createdAt - a.createdAt).map((workspace) => (
              <li key={workspace.id} className="py-3">
                <div className="mb-2.5 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-xs font-semibold leading-tight">{workspace.name}</h3>
                    <p className="mt-1 text-[10px] text-muted">
                      {workspace.tabs.length} {translate(language, 'tab')} · {new Date(workspace.createdAt).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US')}
                    </p>
                  </div>
                  <button type="button" disabled={busy} aria-label={`${translate(language, 'deleteWorkspace')} ${workspace.name}`} onClick={() => void onCommand({ type: 'DELETE_WORKSPACE', payload: { workspaceId: workspace.id } })} className="rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-50">
                    <TrashIcon width="14" height="14" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={busy} onClick={() => void onCommand({ type: 'RESTORE_WORKSPACE', payload: { workspaceId: workspace.id } })} className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-rule bg-paper px-1.5 text-[10px] font-semibold text-ink hover:border-accent hover:bg-accent-soft disabled:opacity-50">
                    <DownloadIcon width="13" height="13" /> {translate(language, 'restoreHere')}
                  </button>
                  <button type="button" disabled={busy} onClick={() => void onCommand({ type: 'RESTORE_WORKSPACE', payload: { workspaceId: workspace.id, openInNewWindow: true } })} className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-rule bg-paper px-1.5 text-[10px] font-semibold text-ink hover:border-accent hover:bg-accent-soft disabled:opacity-50">
                    <ExternalLinkIcon width="13" height="13" /> {translate(language, 'newWindow')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
