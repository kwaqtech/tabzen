# TabZen language and auto-suspend settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Vietnamese-first English/Vietnamese UI and an opt-in 15-minute auto-suspend setting.

**Architecture:** Persist `language` and `autoSuspendEnabled` in the existing settings record. Keep translations in a local typed dictionary and gate only alarm-driven suspension; manual sleep stays independent.

**Tech Stack:** React 18, TypeScript, Vite, Chrome Manifest V3, Node 24 built-in assertions.

**Spec:** [TabZen usability design](../specs/2026-12-16-tabzen-usability-design.md)

## Global Constraints

- Default language is `vi`; English remains selectable in Settings.
- Default `autoSuspendEnabled` is `false`; `suspendMinutes` stays `15`.
- Auto-suspend toggle affects alarm-driven discards only. Manual `SLEEP_ALL_INACTIVE` remains available.
- Keep current Chrome permissions and dependencies.
- Persist settings through `src/utils/storage.ts`; do not keep service-worker state in memory.

## Review Focus

- Existing storage records without new fields must resolve to Vietnamese and auto-suspend off. Test through `getStorage` with a partial stored settings object.
- Both locale dictionaries must expose same keys and render expected Vietnamese and English labels. Assert dictionary parity and representative values.
- Selecting a language must update popup copy and survive popup reopen. Verify in Chrome.
- Auto-suspend off must suppress alarm-based discard while manual sleep still discards eligible tabs. Verify both paths in Chrome.
- Auto-suspend on must honor configured minutes and existing safety exclusions. Verify an eligible tab plus active, pinned, audible, whitelisted, and dirty tabs in Chrome.

---

### Task 1: Persist settings and add typed translations

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/utils/storage.ts`
- Create: `src/popup/i18n.ts`
- Create: `scripts/check-features.mjs`
- Modify: `package.json`

**Interfaces:**
- Produces `Language = 'vi' | 'en'` and `translate(language: Language, key: MessageKey): string`.
- `Settings` gains `language: Language` and `autoSuspendEnabled: boolean`.
- Defaults become `{ suspendMinutes: 15, whitelist: [], language: 'vi', autoSuspendEnabled: false }`.

- [ ] **Step 1: Write failing assertions** for storage migration defaults, representative VI/EN translations, and equal dictionary keys in `scripts/check-features.mjs`.
- [ ] **Step 2: Run `node scripts/check-features.mjs`**; expect failure because new fields and translation module do not exist.
- [ ] **Step 3: Add the settings fields/defaults and typed VI/EN dictionary**; add `npm run check:features` to `package.json`.
- [ ] **Step 4: Run `node scripts/check-features.mjs` and `npm.cmd run check:features`**; expect both to pass, including a partial stored settings object merging to `language: 'vi'` and `autoSuspendEnabled: false`.

### Task 2: Localize popup and add Settings controls

**Files:**
- Modify: `src/popup/App.tsx`
- Modify: `src/popup/components/StatsHeader.tsx`
- Modify: `src/popup/components/QuickActions.tsx`
- Modify: `src/popup/components/SettingsTab.tsx`
- Modify: `src/popup/components/WorkspacesTab.tsx`

**Interfaces:**
- Consumes `Language` and `translate` from Task 1.
- `SettingsTab` continues to receive the complete `Settings` object and writes setting changes through `setStorage`.

- [ ] **Step 1: Replace hard-coded popup labels, help text, validation messages, and status copy** with `translate(language, key)` calls; pass `language` to each component.
- [ ] **Step 2: Add a VI/EN selector** in Settings; persist selection in `settings.language` and render Vietnamese by default.
- [ ] **Step 3: Add an accessible auto-suspend switch** in Settings; persist `settings.autoSuspendEnabled` and keep the minute input visible.
- [ ] **Step 4: Run `npm.cmd run typecheck` and `npm.cmd run build`**; expect no TypeScript errors and a valid MV3 build.
- [ ] **Step 5: Verify in Chrome** that first open is Vietnamese, switching to English/Vietnamese updates all popup sections, values persist after reopen, and the switch state persists.

### Task 3: Gate automatic suspension only

**Files:**
- Modify: `src/background/tabManager.ts`
- Modify: `ARCHITECTURE.md`

**Interfaces:**
- Consumes `Settings.autoSuspendEnabled` from Task 1.
- `suspendInactiveTabs(force = false)` keeps its signature and return type.

- [ ] **Step 1: Check `autoSuspendEnabled` before alarm-driven suspension**; return `0` when `force === false` and setting is off.
- [ ] **Step 2: Keep `force === true` behavior unchanged** so `SLEEP_ALL_INACTIVE` works while automatic suspension is off.
- [ ] **Step 3: Update the architecture storage schema and alarm behavior notes** in `ARCHITECTURE.md`.
- [ ] **Step 4: Run `npm.cmd run typecheck`, `npm.cmd run check:domain`, `npm.cmd run check:features`, and `npm.cmd run build`**; expect all commands to pass.
- [ ] **Step 5: Verify in Chrome** that off prevents the one-minute alarm from discarding an eligible idle tab, manual Sleep still discards it, and on resumes timed suspension while safety exclusions remain effective.
