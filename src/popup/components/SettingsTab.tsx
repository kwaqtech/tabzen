import { useEffect, useState } from 'react';
import { PlusIcon, TrashIcon } from '@radix-ui/react-icons';
import type { FormEvent } from 'react';
import type { Language, Settings } from '../../types';
import { setStorage } from '../../utils/storage';
import { translate, type MessageKey } from '../i18n';
import { PageHeading } from './PageHeading';

export function SettingsTab({ settings, language }: { settings: Settings; language: Language }) {
  const [minutes, setMinutes] = useState(String(settings.suspendMinutes));
  const [domain, setDomain] = useState('');
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);

  useEffect(() => setMinutes(String(settings.suspendMinutes)), [settings.suspendMinutes]);

  async function saveMinutes(): Promise<void> {
    const value = Number(minutes);
    if (!Number.isInteger(value) || value < 1 || value > 1440) {
      setMinutes(String(settings.suspendMinutes));
      setErrorKey('minuteRangeError');
      return;
    }
    setErrorKey(null);
    await setStorage({ settings: { suspendMinutes: value } });
  }

  async function addDomain(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    try {
      const input = domain.trim();
      const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `https://${input}`);
      const hostname = url.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
      if (!hostname || !hostname.includes('.')) throw new Error();
      if (settings.whitelist.includes(hostname)) {
        setDomain('');
        setErrorKey('domainDuplicate');
        return;
      }
      await setStorage({ settings: { whitelist: [...settings.whitelist, hostname] } });
      setDomain('');
      setErrorKey(null);
    } catch {
      setErrorKey('domainInvalid');
    }
  }

  async function removeDomain(hostname: string): Promise<void> {
    await setStorage({ settings: { whitelist: settings.whitelist.filter((entry) => entry !== hostname) } });
  }

  return (
    <div className="px-4 pb-4">
      <PageHeading title={translate(language, 'settingsTitle')} description={translate(language, 'settingsDescription')} />

      <section className="border-t border-rule py-3">
        <label htmlFor="tabzen-language" className="mb-1.5 block text-[10px] font-semibold text-muted">{translate(language, 'language')}</label>
        <select
          id="tabzen-language"
          value={language}
          onChange={(event) => void setStorage({ settings: { language: event.target.value as Language } })}
          className="min-h-9 w-full rounded-lg border border-rule bg-paper px-2.5 text-xs text-ink outline-none focus-visible:border-accent"
        >
          <option value="vi">Tiếng Việt</option>
          <option value="en">English</option>
        </select>
      </section>

      <section className="border-t border-rule py-3">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[11px] font-semibold text-ink">{translate(language, 'autoSuspend')}</h2>
            <p className="mt-1 max-w-[245px] text-[10px] leading-4 text-muted">{translate(language, 'autoSuspendDescription')}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label={translate(language, settings.autoSuspendEnabled ? 'autoSuspendOff' : 'autoSuspendOn')}
            aria-checked={settings.autoSuspendEnabled}
            aria-controls="suspend-minutes"
            onClick={() => void setStorage({ settings: { autoSuspendEnabled: !settings.autoSuspendEnabled } })}
            className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-offset-2 ${settings.autoSuspendEnabled ? 'bg-accent' : 'bg-rule'}`}
          >
            <span className={`absolute left-0 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform ${settings.autoSuspendEnabled ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
          </button>
        </div>
        <label htmlFor="suspend-minutes" className="flex flex-col gap-2 text-[10px] text-muted">
          <span>{translate(language, 'suspendAfter')}</span>
          <span className="flex items-center gap-2">
              <input
                id="suspend-minutes"
                type="number"
                min={1}
                max={1440}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                onBlur={() => void saveMinutes()}
                onKeyDown={(event) => { if (event.key === 'Enter') void saveMinutes(); }}
                className="h-9 w-20 rounded-lg border border-rule bg-paper px-2 text-sm font-semibold tabular-nums text-ink outline-none focus-visible:border-accent"
              />
            <span className="truncate">{translate(language, 'minutes')}</span>
          </span>
        </label>
      </section>

      <section className="border-t border-rule py-3">
        <div className="mb-3">
          <h2 className="font-display text-[11px] font-semibold text-ink">{translate(language, 'alwaysKeepAwake')}</h2>
          <p className="mt-1 text-[10px] leading-4 text-muted">{translate(language, 'whitelistDescription')}</p>
        </div>
        <label htmlFor="whitelist-domain" className="mb-1.5 block text-[10px] font-medium text-muted">{translate(language, 'domainInputLabel')}</label>
        <form className="flex gap-2" onSubmit={(event) => void addDomain(event)}>
          <input
            id="whitelist-domain"
            required
            value={domain}
            onChange={(event) => setDomain(event.target.value)}
            placeholder={translate(language, 'domainPlaceholder')}
            className="h-9 min-w-0 flex-1 rounded-lg border border-rule bg-paper px-3 text-xs text-ink outline-none placeholder:text-muted focus-visible:border-accent"
          />
          <button type="submit" aria-label={translate(language, 'addDomain')} className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-ink hover:bg-accent-hover">
            <PlusIcon width="16" height="16" />
          </button>
        </form>
        {errorKey && <p role="status" className="mt-2 text-[10px] text-danger">{translate(language, errorKey)}</p>}
        <ul className="mt-2 divide-y divide-rule">
          {settings.whitelist.map((hostname) => (
            <li key={hostname} className="flex items-center justify-between py-2 text-xs">
              <span className="truncate text-ink">{hostname}</span>
              <button type="button" aria-label={`${translate(language, 'removeDomain')} ${hostname}`} onClick={() => void removeDomain(hostname)} className="rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger">
                <TrashIcon width="14" height="14" />
              </button>
            </li>
          ))}
          {settings.whitelist.length === 0 && <li className="py-2 text-[10px] text-muted">{translate(language, 'noDomains')}</li>}
        </ul>
      </section>
    </div>
  );
}
