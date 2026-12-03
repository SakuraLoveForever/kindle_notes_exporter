# Kindle Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking. This task's explicit independent-dev-review contract takes precedence: one implementer owns the full candidate, then a new read-only reviewer validates it. User requested direct execution; no additional approval gate.

**Goal:** Deliver the approved local notebook workspace with useful organization, graceful motion and offline exports.

**Architecture:** Keep index.html as the entry point; local non-module scripts allow direct file:// opening. Isolate pure data transformations in core.js, UI/state in app.js and visual rules in styles.css. Use native browser APIs, no runtime dependencies or build process.

**Tech Stack:** HTML, CSS, vanilla JavaScript; Node built-in test runner; already-installed Python Playwright/Chromium.

**Spec:** design-system/kindle-notes/MASTER.md

## Global Constraints

- Keep file:// and static-host operation, offline privacy and existing TXT export.
- No CDN, remote font, analytics, API, new framework or runtime install.
- Chinese UI, system typography, inline licensed SVG icons, light/dark and reduced-motion.
- Work in the current checkout; do not commit, push, deploy or change unrelated files.
- Preserve user edits; project baseline was clean at 3768064 before this plan.
- Read-only independent reviewer after implementer completes; at most three independent review rounds.

## Review Focus

- Mixed Chinese/English clippings, trailing author parentheses, hyphen-led and multiline bodies: no text loss (Task 1).
- Same title/different author and repeated TXT/JSON imports: correct grouping, stable identity, metadata preserved (Tasks 1–2).
- Search, selected records and export scope after changing filters: never silently export unrelated records (Task 2).
- Local storage denial/quota/corruption and invalid backup: visible truthful feedback, existing in-memory work retained (Task 2).
- Long titles/tags/text, narrow screens, keyboard/IME and rapid modal actions: no clipping or lost focus (Task 3).

## Task 1: Pure data model and regression checks

**Files:** core.js; tests/core.test.cjs; tests/fixtures/*; THIRD_PARTY_NOTICES.md.

**Interfaces:** expose `globalThis.KindleCore` in browser and `module.exports` in Node. `parseClippings(text)` returns `{notes, skipped}`; `mergeNotes(existing, incoming)` returns `{notes, added, duplicates}`; `filterNotes(notes, filters)` returns notes; `exportNotes(notes, format)` returns text; `parseBackup(text)` returns validated notes. Record fields: id, title, author, text, type, location, page, date, favorite, tags. Helpers may remain private.

- [x] Write hand-derived tests for body preservation, Chinese/English types and dates, BOM/CRLF, malformed/empty entries, author parentheses, same-title books, deduplication retaining favorite/tags, literal HTML text and JSON roundtrip. Run `node --test tests/core.test.cjs`; observe expected missing-feature failures.
- [x] Implement only the required pure transformations. Adapt upstream Marginalia parser portions, retaining MIT notice; no fuzzy overlap deletion. Validate backup records at import boundary.
- [x] Add filtering and three-format export assertions, including multiple authors, newline preservation and selected subsets. Run `node --test tests/core.test.cjs` until green.

## Task 2: Usable offline workspace

**Files:** index.html; app.js; styles.css; tests/browser_test.py; README.md.

**Consumes:** `KindleCore` interfaces from Task 1.
**Produces:** file://-loadable UI using native controls; fixture-driven browser test command `python tests/browser_test.py`.

- [x] Write failing browser checks for loading sample, imports, search, full reading, favorite/tag changes, persistence, export scopes and downloads, errors and confirmed clearing. Exercise UI controls rather than mocked component existence.
- [x] Implement sidebar/navigation, useful empty state, compact loaded state, search/filter/sort, count cards and bounded note list; choose card details consistent with MASTER. Use native dialog and DOM textContent for user data.
- [x] Implement multi-file additive import/report, exact dedupe, local save/restore with truthful errors, light/dark preference, tag editor, note reader, copy, selection and export options. Keep scope labels explicit. File reading/parse failure does not erase current data.
- [x] Run both test commands; document actual behavior and launch instructions in README. All controls visible in the UI must work; do not add placeholder navigation.

## Task 3: Motion, accessibility and final proof

**Files:** styles.css; app.js; tests/browser_test.py; docs/images/*; docs/verification.md.

- [x] Add failing checks for keyboard opening/closing and focus return, input-safe shortcuts, reduced motion, 390 px/1440 px layout, long input and storage failure messages.
- [x] Add purposeful CSS/WAAPI transitions from MASTER; bounded stagger, active state, loading status, focus/hover/disabled styles, reduced-motion handling. No animation should block a next action.
- [x] Run `node --test tests/core.test.cjs`, `python tests/browser_test.py`, `node --check core.js`, `node --check app.js`, `git diff --check`. Benchmark 10,000 notes and record measurements/environment, without claiming unmeasured speedup.
- [x] Save screenshots for empty/light workspace, populated workspace, dark, narrow and dialog; open the actual images and inspect readability/layout. Confirm no external network requests.
- [x] Report candidate changed files, passed/failed checks, red→green evidence, remaining unverified scope. Hand full candidate including new files to root for a fresh independent reviewer; no self-declared final acceptance.
