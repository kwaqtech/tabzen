# TabZen usability improvements

## Intent

Make TabZen usable in Vietnamese, keep newly opened same-domain tabs with an existing group, and let users opt into automatic suspension. This supports the user's language and avoids unexpected tab suspension.

## Goals

- Add English and Vietnamese UI strings, with Vietnamese as the first-run default and a language selector in Settings.
- When an ungrouped tab finishes loading, add it to an existing group in the same window if a grouped tab has the same root domain.
- Add an auto-suspend toggle, default off. Keep the 15-minute default and keep manual “Sleep inactive” available when auto-suspend is off.

## Non-goals and anti-goals

- Add a localization framework or support more languages in this change.
- Re-group already grouped tabs when their URL changes.
- Disable or change manual sleep actions when auto-suspend is off.
- Change the existing safety exclusions for active, pinned, audible, whitelisted, or dirty tabs.

## Approaches

- **Translations:** local typed VI/EN dictionaries stored in source, versus an i18n dependency. Choose local dictionaries; two fixed languages do not justify another dependency.
- **New-tab grouping:** join a matching existing group on completed navigation, versus re-running bulk grouping after each tab load. Choose joining the existing same-domain group; it preserves user grouping and does nothing when no matching group exists.
- **Auto-suspend toggle:** persisted boolean checked by the existing alarm, versus creating/removing alarms when toggled. Choose the boolean gate; it avoids alarm lifecycle races and leaves manual sleep independent.

## Design

Add `language: 'vi' | 'en'` and `autoSuspendEnabled: boolean` to `Settings`. Defaults are `vi` and `false`; the storage wrapper merges them into existing installs. Translate popup navigation, actions, settings, workspace controls, validation errors, and status messages through a small typed dictionary. Settings changes remain persisted through `chrome.storage.local`.

On `tabs.onUpdated` with `status === 'complete'`, inspect only ungrouped, non-pinned web tabs. Find a grouped tab in the same window whose `getRootDomain` matches, then add the new tab to that group's ID. Do not create a group when none exists. Existing tab safety and grouping behavior remain unchanged.

The one-minute alarm checks `autoSuspendEnabled` before time-based discards. `SLEEP_ALL_INACTIVE` continues to force-suspend eligible tabs regardless of this setting.

## Constraints and checks

- Keep Manifest V3 service-worker state in `chrome.storage.local`.
- Preserve current Chrome permissions and dependencies.
- Verify migration defaults, both language choices, auto-grouping only into an existing matching group, and auto-suspend on/off behavior; run typecheck, domain check, and production build.

## Builder calls

- Vietnamese is the default because the user requested it; English remains selectable.
- The auto-suspend toggle defaults off because the user wants to enable it only when needed.
- Auto-grouping runs after navigation completes to avoid grouping placeholder `about:blank` tabs.
