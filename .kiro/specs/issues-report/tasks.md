# Implementation Plan: Issues Report

## Overview

Implement the downloadable issues-report feature in six ordered steps: patch `convertMany` to record `sku` on each issue object, add the `guardCell` helper, add the string tables and `toIssueReport` function, write all property and unit tests, wire the download into `app.js`, and add the HTML button. Each step builds on the one before it.

## Tasks

- [x] 1. Patch `convertMany` in `lib.js` to record `sku` on every issue object
  - Extend the private `note(row, msg, code)` closure to push `{ file, row, msg, code, sku }` instead of `{ file, row, msg, code }`.
  - File-level notes (`empty`, `no-title-col`, `no-price-col`) are recorded before any data row is processed, so set `sku` to `''` for those calls.
  - Row-level notes are recorded inside the `rows.slice(1).forEach(...)` loop where `raw.sku` is already in scope; set `sku` to `raw.sku` (which may itself be `''` when the SKU column is absent or the cell is empty).
  - No other field on the issue object changes; no other function is modified.
  - Done when: every object in `result.issues` has a `sku` property; file-level issues have `sku === ''`; row-level issues have `sku` equal to the raw SKU value from that row.
  - _Requirements: R2 (AC 2–4)_
  - _Design: Section A_

- [x] 2. Add `guardCell` private helper in `lib.js`
  - [x] 2.1 Implement `guardCell(value)` as a non-exported function in `lib.js`.
    - Coerce the input with `String(v ?? '')` so `null` and `undefined` both yield `''` without throwing.
    - If the first character of the coerced string is any of `=`, `-`, `+`, `@`, tab (`\t`), or carriage return (`\r`), return `'` prepended to the original coerced string.
    - All other strings pass through unchanged.
    - The function must not be called from `toCSV`, `toTemplate`, or any other existing function.
    - Done when: `guardCell('=SUM(A1)')` returns `"'=SUM(A1)"`; `guardCell('normal')` returns `'normal'`; `guardCell(null)` returns `''`.
    - _Requirements: R9 (AC 1–3)_
    - _Design: Section B_

- [x] 3. Add string tables and `toIssueReport` in `lib.js`
  - [x] 3.1 Add `ISSUE_STRINGS_EN` and `ISSUE_STRINGS_TR` private constants.
    - Each is a plain object keyed by Issue_Code; each entry is `{ explanation, fix }`.
    - Use the exact strings from requirements R5 AC 1 (EN) and R5 AC 2 (TR) verbatim — do not paraphrase.
    - Done when: `ISSUE_STRINGS_EN['empty'].explanation` equals `'File is empty or contains only a header row.'` and `ISSUE_STRINGS_TR['empty'].fix` equals `'Yüklemeden önce dosyaya veri satırları ekle.'`.
    - _Requirements: R5 (AC 1–4)_
    - _Design: Section C_

  - [x] 3.2 Implement and export `toIssueReport(issues, lang)`.
    - Map each issue to a seven-element array: `[guardCell(issue.file), issue.row, guardCell(issue.sku), issue.code, severity(issue.code), explanation(issue, lang), fix(issue.code, lang)]`.
    - `severity(code)` returns `'error'` for `empty`, `no-title-col`, `no-price-col`, `empty-title`, `price`, `dup-sku`; returns `'warning'` for all other codes including unknowns.
    - String-table lookup uses the active language's object; for unknown codes, fall back to `{ explanation: issue.msg, fix: '' }`.
    - Stable-sort the mapped rows: all `'error'` rows before all `'warning'` rows; within the same severity, preserve original `issues` array order.
    - Unshift the header row `['File', 'Row', 'SKU', 'Issue Type', 'Severity', 'Explanation', 'Suggested Fix']` onto the sorted row array.
    - Return `toCSV(allRows)`. No DOM access, no network calls, no side effects.
    - Done when: `toIssueReport([], 'en')` returns a CSV string whose sole row is the header; calling it with a mixed array returns all error rows before all warning rows; the CSV row count equals `issues.length + 1`.
    - _Requirements: R1, R2 (AC 1, 5–6), R3, R4, R5, R7, R8_
    - _Design: Section D_

- [x] 4. Write property tests and unit tests in `test/lib.test.js`
  - [x] 4.1 Write unit tests for the `convertMany` patch (task 1).
    - Test that an empty file produces an issue with `sku === ''`.
    - Test that a duplicate-SKU row produces an issue with `sku` equal to the duplicate SKU value.
    - Test that a file-level `no-title-col` or `no-price-col` issue has `sku === ''`.
    - _Requirements: R2 (AC 2–4)_
    - _Design: Testing Strategy — unit tests_

  - [x] 4.2 Write unit tests for `toIssueReport` with known codes.
    - `toIssueReport([], 'en')` returns a string whose only row is the header.
    - `toIssueReport([], 'tr')` returns the same header (the header is language-independent).
    - Each known Issue_Code in `'en'` mode produces the exact approved Explanation and Suggested Fix from R5 AC 1.
    - Each known Issue_Code in `'tr'` mode produces the exact approved strings from R5 AC 2.
    - An unknown code uses `issue.msg` as Explanation and `''` as Suggested Fix.
    - _Requirements: R1 (AC 3–4), R5 (AC 1–4)_
    - _Design: Testing Strategy — unit tests_

  - [x] 4.3 Write property test for P1 (Exact header) and P2 (No invented rows).
    - **Property 1: Exact header** — for 200 random-length issue arrays, the first row of the returned CSV always equals `File,Row,SKU,Issue Type,Severity,Explanation,Suggested Fix`.
    - **Property 2: No invented rows** — for 200 random-length issue arrays of length N, the CSV contains exactly N+1 rows.
    - Tag each test: `// Feature: issues-report, Property 1` and `// Feature: issues-report, Property 2`.
    - _Requirements: R1 (AC 3–4), R2 (AC 5–6), R8 (AC 2, 3–4)_
    - _Design: Correctness Properties P1–P2; Testing Strategy P1, P2_

  - [x] 4.4 Write property test for P3 (Errors before warnings) and P4 (Stable sort within same severity).
    - **Property 3: Errors before warnings** — for 300 mixed arrays each containing ≥1 error code and ≥1 warning code, all error rows precede all warning rows in the output CSV.
    - **Property 4: Stable sort** — for 200 random arrays, among rows sharing the same Severity the output order matches the input order.
    - Tag each test: `// Feature: issues-report, Property 3` and `// Feature: issues-report, Property 4`.
    - _Requirements: R4 (AC 1–2), R8 (AC 1)_
    - _Design: Correctness Properties P3–P4; Testing Strategy P3, P4_

  - [x] 4.5 Write property test for P5 (Severity classification correctness).
    - **Property 5** — for 300 issues cycling through all known codes plus random unknown strings, the Severity column is `'error'` for the six error codes and `'warning'` for all others.
    - Tag: `// Feature: issues-report, Property 5`.
    - _Requirements: R3 (AC 1–3)_
    - _Design: Correctness Properties P5; Testing Strategy P5_

  - [x] 4.6 Write property test for P6 (Explanation and fix strings match approved tables).
    - **Property 6** — for 100 issues per language using known codes drawn from the approved tables, the Explanation and Suggested Fix columns equal the strings from R5.
    - For unknown codes, Explanation equals `issue.msg` and Suggested Fix is empty.
    - Tag: `// Feature: issues-report, Property 6`.
    - _Requirements: R5 (AC 1–4)_
    - _Design: Correctness Properties P6; Testing Strategy P6_

  - [x] 4.7 Write property test for P7 (Same-filename SKU correctness).
    - **Property 7** — for 200 generated pairs of issues sharing the same `file` value but carrying distinct `sku` values, the SKU column in each output row matches the `sku` field on that specific input issue.
    - Tag: `// Feature: issues-report, Property 7`.
    - _Requirements: R2 (AC 3), R8 (AC 5)_
    - _Design: Correctness Properties P7; Testing Strategy P7_

  - [x] 4.8 Write property test for P8 (Formula-injection guard).
    - **Property 8** — for 100 issues whose `file` or `sku` starts with each of the six trigger characters (`=`, `-`, `+`, `@`, `\t`, `\r`), the corresponding cell in the CSV begins with `'` followed by the original value. Columns other than File and SKU are not prefixed.
    - Tag: `// Feature: issues-report, Property 8`.
    - _Requirements: R9 (AC 1, 2, 4)_
    - _Design: Correctness Properties P8; Testing Strategy P8_

- [x] 5. Checkpoint — run the full test suite
  - Run `node --test test/lib.test.js` and confirm all existing tests plus the new tests added in task 4 pass.
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Update `app.js` with import, labels, button handler, and visibility logic
  - Add `toIssueReport` to the existing `import { … } from './lib.js'` line.
  - Add `dlIssues: 'Issues Report'` to `T.en` and `dlIssues: 'Sorun Raporu'` to `T.tr`.
  - In `paintStatic()`, add `$('dl-issues').textContent = '⬇ ' + t().dlIssues;` alongside the other button labels so the label updates on language switch.
  - Add a click handler: `$('dl-issues').addEventListener('click', () => result && download('arsivcanlan_issues.csv', toIssueReport(result.issues, lang)));`.
  - Gate the button the same way the other export buttons are gated: hidden or `disabled` when `result` is `null`; visible/enabled after a successful resurrection.
  - Done when: clicking the button after a conversion downloads `arsivcanlan_issues.csv` using the active language; switching language and clicking again produces a report in the new language; before any conversion the button is not actionable.
  - _Requirements: R6 (AC 1–5)_
  - _Design: Section E_

- [x] 7. Add the download button to `index.html`
  - Add `<button id="dl-issues"></button>` in the export section, next to the existing marketplace download buttons, following the same markup pattern as the other `dl-*` buttons.
  - No hardcoded label text — `paintStatic()` sets the label.
  - Done when: the button element exists in the DOM with id `dl-issues` and renders in the export section alongside the other export buttons.
  - _Requirements: R6 (AC 1)_
  - _Design: Section F_

- [x] 8. Final checkpoint — verify end-to-end behaviour
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks 1–3 are all `lib.js` changes and must be completed before the tests in task 4 can be run against them.
- Task 4 property tests use Node's built-in `node:test` with a hand-rolled micro-generator — no external PBT library is introduced, keeping the zero-dependencies constraint.
- Tasks 6 and 7 are UI-only and have no effect on `lib.js` or the test suite; they can be done in either order after task 5 passes.
- The formula-injection guard (`guardCell`) applies only inside `toIssueReport`; it must not be called from `toCSV`, `toTemplate`, or any other existing export.
- Run tests with `node --test test/lib.test.js`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["3.2"] },
    { "id": 4, "tasks": ["4.1", "4.2"] },
    { "id": 5, "tasks": ["4.3", "4.4", "4.5", "4.6", "4.7", "4.8"] },
    { "id": 6, "tasks": ["5"] },
    { "id": 7, "tasks": ["6", "7"] },
    { "id": 8, "tasks": ["8"] }
  ]
}
```
