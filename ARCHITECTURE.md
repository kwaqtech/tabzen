# TabZen architecture

## Build and manifest

Vite builds three static MV3 entries: `background.js` service worker, `formTracker.js` content script, and `popup.html`. `public/manifest.json` and `public/icons/` are copied to `dist/`; the manifest uses PNG icons at 16, 32, 48, and 128 pixels, while the popup header uses the SVG source mark. Popup reads browser tabs and bookmarks directly; extension commands and persisted state use the background message handler and storage wrapper.

## Storage schema

- `settings`: `{ suspendMinutes: 15, whitelist: [], language: 'vi', autoSuspendEnabled: false }`
- `tabMeta`: `Record<number, { lastAccessed: number; isDirty: boolean }>`
- `workspaces`: `{ id, name, createdAt, tabs: [{ url, title, favIconUrl? }] }[]`
- `stats`: `{ totalSuspendedCount: 0 }`; counts successful tab suspensions during the current Chrome session. The same tab may count again after being reactivated and suspended again.

`src/utils/storage.ts` owns defaults and merges stored `settings` and `stats` with defaults. The popup supports Vietnamese and English, defaulting to Vietnamese. Automatic suspension defaults off; the manual sleep action remains independent. The background resets session statistics on each Chrome startup. Background listeners remain stateless and read durable state through this wrapper.

Closing duplicate tabs saves a short-lived restore snapshot in `chrome.storage.session`. The popup offers Undo for five seconds; the service worker validates the token and recreates removed tabs with their original window, index, pin state, and group metadata.

## Message contract

All popup/content commands use `ExtensionMessage` from `src/types/index.ts`: `UPDATE_TAB_DIRTY`, `GROUP_BY_DOMAIN`, `CLOSE_DUPLICATES`, `CLOSE_SELECTED_TABS`, `UNDO_CLOSE_DUPLICATES`, `SLEEP_ALL_INACTIVE`, `SAVE_WORKSPACE`, `RESTORE_WORKSPACE`, and `DELETE_WORKSPACE`. Content identifies its tab through `sender.tab.id`; popup sends browser actions to background. Popup settings writes go directly to storage. Tab search reads tabs in the current window, activates the selected tab, and can close selected tabs after confirmation.

## Permissions

`tabs`, `tabGroups`, `alarms`, `storage`, and `bookmarks` cover tab management, grouping, periodic checks, persistence, and bookmark management. The popup saves bookmarks to Chrome's default Other Bookmarks folder and provides search, open, and delete controls. Tab mute controls affect the selected tab, not every tab on that site. Static form tracking on arbitrary sites requires `<all_urls>` host access. `scripting` is omitted because manifest-declared content scripts need no injection API.

## Domain grouping

`getRootDomain` handles web URLs, local hosts, and IPs without an added dependency. It approximates registrable domains from the final two labels; compound public suffixes need a Public Suffix List if accurate grouping there becomes required.

When a tab finishes loading, the background adds it to a same-domain group already present in the same window. It leaves tabs ungrouped when no matching group exists.
