import { ArrowRightIcon, CopyIcon, GroupIcon, MoonIcon } from '@radix-ui/react-icons';
import type { ExtensionMessage, Language } from '../../types';
import { translate } from '../i18n';
import { PageHeading } from './PageHeading';

type QuickActionType = Extract<ExtensionMessage['type'], 'GROUP_BY_DOMAIN' | 'CLOSE_DUPLICATES' | 'SLEEP_ALL_INACTIVE'>;

interface QuickActionsProps {
  busy: boolean;
  language: Language;
  onAction: (type: QuickActionType) => void;
}

const actions = [
  { type: 'GROUP_BY_DOMAIN', label: 'groupDomains', description: 'groupDomainsDescription', icon: GroupIcon },
  { type: 'CLOSE_DUPLICATES', label: 'closeDuplicates', description: 'closeDuplicatesDescription', icon: CopyIcon },
  { type: 'SLEEP_ALL_INACTIVE', label: 'sleepInactive', description: 'sleepInactiveDescription', icon: MoonIcon },
] as const;

export function QuickActions({ busy, language, onAction }: QuickActionsProps) {
  return (
    <section className="px-4 pb-4">
      <PageHeading title={translate(language, 'quickActions')} description={translate(language, 'quickActionsDescription')} />
      <div className="divide-y divide-rule border-y border-rule">
        {actions.map(({ type, label, description, icon: Icon }) => (
          <button
            key={type}
            type="button"
            disabled={busy}
            onClick={() => onAction(type)}
            className="group flex min-h-[68px] w-full items-center gap-3 px-2 text-left hover:bg-paper focus-visible:outline-offset-[-2px] disabled:cursor-wait disabled:opacity-50"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Icon width="16" height="16" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold leading-4 text-ink">{translate(language, label)}</span>
              <span className="mt-0.5 block text-[10px] leading-4 text-muted">{translate(language, description)}</span>
            </span>
            <ArrowRightIcon width="14" height="14" className="shrink-0 text-muted group-hover:text-accent" />
          </button>
        ))}
      </div>
    </section>
  );
}
