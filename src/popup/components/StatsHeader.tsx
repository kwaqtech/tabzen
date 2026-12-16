import type { Language, Stats } from '../../types';
import { translate } from '../i18n';

interface StatsHeaderProps {
  openTabs: number;
  sleepingTabs: number;
  stats: Stats;
  language: Language;
  autoSuspendEnabled: boolean;
  loading: boolean;
}

export function StatsHeader({
  openTabs,
  sleepingTabs,
  stats,
  language,
  autoSuspendEnabled,
  loading,
}: StatsHeaderProps) {
  return (
    <header aria-busy={loading} className="shrink-0 border-b border-rule px-4 pb-3 pt-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <img src="/icons/tabzen.svg" alt="" className="size-8 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <h1 className="font-display text-sm font-semibold leading-tight tracking-tight">TabZen</h1>
            <p className="truncate text-[10px] leading-tight text-muted">{translate(language, 'brandSubtitle')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${autoSuspendEnabled ? 'bg-success' : 'bg-muted/50'}`} aria-hidden="true" />
          <span className="text-[10px] font-medium text-muted">
            {translate(language, autoSuspendEnabled ? 'suspendEnabled' : 'suspendDisabled')}
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3 border-t border-rule pt-2.5">
        <Metric label={translate(language, 'openTabs')} value={openTabs} loading={loading} />
        <Metric label={translate(language, 'sleepingTabs')} value={sleepingTabs} loading={loading} />
        <Metric
          label={translate(language, 'suspensionCount')}
          value={stats.totalSuspendedCount}
          title={translate(language, 'suspensionCountDescription')}
          loading={loading}
        />
      </div>
    </header>
  );
}

function Metric({
  label,
  value,
  title,
  loading,
}: {
  label: string;
  value: number;
  title?: string;
  loading: boolean;
}) {
  return (
    <div title={title} className="min-w-0">
      <p className="truncate text-[10px] font-medium text-muted">{label}</p>
      {loading ? (
        <span aria-hidden="true" className="mt-1 block h-5 w-8 animate-pulse rounded bg-rule" />
      ) : (
        <span className="mt-0.5 block font-display text-lg font-semibold leading-none tabular-nums tracking-tight text-ink">{value}</span>
      )}
    </div>
  );
}
