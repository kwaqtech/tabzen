# TabZen new-tab grouping Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Automatically place a newly navigated tab into an existing same-domain group in its current window.

**Architecture:** Extract a pure group-selection helper that matches an ungrouped tab to a grouped peer by root domain and window. On completed navigation, the background queries peers and uses `chrome.tabs.group` with the matching group ID.

**Tech Stack:** TypeScript, Vite, Chrome Manifest V3, Node 24 built-in assertions.

**Spec:** [TabZen usability design](../specs/2026-12-16-tabzen-usability-design.md)

## Global Constraints

- Group only ungrouped, non-pinned web tabs after navigation completes.
- Join a matching group only when one already exists in the same window; never create a new group for this event.
- Leave already-grouped tabs and tabs with no matching group unchanged.
- Reuse `getRootDomain`; add no dependency or host permission.
- Catch Chrome API failures when a tab closes or changes during grouping.

## Review Focus

- Same root domain in same window joins the existing group. Assert returned group ID.
- Same domain in another window must not match. Assert no group ID.
- No grouped peer must leave the new tab ungrouped. Assert no group ID.
- Pinned or already-grouped new tab must be ignored. Assert no group ID.
- Internal URLs such as `chrome://newtab` must not be grouped. Assert no group ID.

---

### Task 1: Add and check pure group matching

**Files:**
- Create: `src/utils/tabGrouping.ts`
- Create: `scripts/check-tab-group.mjs`
- Modify: `package.json`

**Interfaces:**
- Produces `GroupableTab` with optional `id`, `url`, `pinned`, `groupId`, and `windowId` fields.
- Produces `findExistingDomainGroup(tab: GroupableTab, peers: GroupableTab[]): number | null`.

- [ ] **Step 1: Add failing assertions** for same-window match, cross-window rejection, no existing group, pinned tab, already-grouped tab, and internal URL in `scripts/check-tab-group.mjs`; add `npm run check:tab-group` to `package.json`.
- [ ] **Step 2: Run `npm.cmd run check:tab-group`**; expect failure because `src/utils/tabGrouping.ts` does not exist.
- [ ] **Step 3: Implement `findExistingDomainGroup`** using `getRootDomain`, requiring an ungrouped non-pinned current tab and a grouped peer with the same window and domain.
- [ ] **Step 4: Run `npm.cmd run check:tab-group`**; expect all assertions to pass.

### Task 2: Join a matching group on completed navigation

**Files:**
- Modify: `src/background/tabManager.ts`
- Modify: `src/background/index.ts`
- Modify: `ARCHITECTURE.md`

**Interfaces:**
- Consumes `findExistingDomainGroup` from Task 1.
- Adds `groupTabWithExistingDomain(tabId: number): Promise<boolean>` in `src/background/tabManager.ts`.

- [ ] **Step 1: Implement `groupTabWithExistingDomain`**; query the tab, reject missing ID/URL, pinned tabs, already-grouped tabs, and tabs without a window; query peers in that window; use the helper to find a group ID; call `chrome.tabs.group({ tabIds: [tabId], groupId })` inside `try/catch`.
- [ ] **Step 2: Call the helper from `tabs.onUpdated` only when `changeInfo.status === 'complete'`**; preserve existing dirty-state cleanup.
- [ ] **Step 3: Document auto-joining existing same-domain groups** in `ARCHITECTURE.md`.
- [ ] **Step 4: Run `npm.cmd run typecheck`, `npm.cmd run check:domain`, `npm.cmd run check:tab-group`, and `npm.cmd run build`**; expect all commands to pass.
- [ ] **Step 5: Verify in Chrome** by grouping same-domain tabs, opening a new tab to that domain, and confirming it joins the existing group; confirm a new unmatched domain stays ungrouped and another window's group is ignored.
