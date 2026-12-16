import type { ExtensionMessage } from '../types';

const TRACKED_FIELDS = 'input, textarea, [contenteditable="true"]';
let debounceTimer: ReturnType<typeof setTimeout> | undefined;

function reportDirty(isDirty: boolean): void {
  const message: ExtensionMessage = { type: 'UPDATE_TAB_DIRTY', payload: { isDirty } };
  void chrome.runtime.sendMessage(message).catch(() => {
    // The tab may navigate while the extension service worker is unavailable.
  });
}

function onEdit(event: Event): void {
  if (!(event.target instanceof Element) || !event.target.matches(TRACKED_FIELDS)) return;
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = undefined;
    reportDirty(true);
  }, 1_000);
}

function clearDirty(): void {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = undefined;
  reportDirty(false);
}

document.addEventListener('input', onEdit, true);
document.addEventListener('change', onEdit, true);
document.addEventListener('submit', clearDirty, true);
document.addEventListener('reset', clearDirty, true);
