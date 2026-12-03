# Design — Issues Report

Traceability: every section names the requirements it satisfies.

---

## Overview

The issues-report feature adds one new exported pure function, `toIssueReport(issues, lang)`, to `lib.js`, plus a download button in `app.js` and `index.html`. It surfaces the issue data already produced by `convertMany` as a structured, severity-sorted CSV the seller can open in any spreadsheet tool — without inventing any new data, without touching any existing function, and without leaving the browser. (satisfies R1, R7)

---

## Architecture

```
lib.js (pure)
  convertMany()           ← patched: note() now records sku on each issue
  toIssueReport()         ← new export
  guardCell()             ← new private helper
  ISSUE_STRINGS_EN/TR     ← new private string tables

app.js (DOM glue)
  import toIssueReport    ← added to existing import line
  T.en / T.tr             ← dlIssues label added
  paintStatic()           ← dl-issues button text set
  dl-issues click handler ← calls toIssueReport, triggers download

index.html
  <button id="dl-issues"> ← added to export section
```

The pipeline is strictly one-way: `convertMany` populates `result.issues`; `toIssueReport` reads those issues and returns a CSV string; `app.js` hands that string to the existing `download()` helper. No data flows back upstream.

---

## Components and Interfaces

### A. `sku` field on issue objects — `convertMany` patch (satisfies R2 AC 2–4)

The private `note(row, msg, code)` closure inside `convertMany` currently pushes `{ file, row, msg, code }`. It is extended to `{ file, row, msg, code, sku }`.

- **File-level notes** (`empty`, `no-title-col`, `no-price-col`) are recorded before any data row is processed, so `sku` is `''`.
- **Row-level notes** are recorded inside the `rows.slice(1).forEach(...)` loop where `raw.sku` is already in scope; `sku` is set to `raw.sku` (which may itself be `''` when the SKU column is absent).

No other field on the issue object changes. The shape of `result.issues` after this patch is `{ file, row, msg, code, sku }[]`.

### B. `guardCell(value)` — private helper (satisfies R9)

A non-exported function used only inside `toIssueReport`. It receives a string (the `file` name or `sku` value from an issue) and returns that string prefixed with `'` if and only if the first character is one of `= - + @ \t \r`. All other values pass through unchanged.

Applied exclusively to the `File` and `SKU` columns in the report rows. Never called from `toCSV`, `toTemplate`, or any other function.

### C. String tables — `ISSUE_STRINGS_EN` and `ISSUE_STRINGS_TR` (satisfies R5)

Two private `const` objects, one per language, keyed by Issue_Code. Each entry is `{ explanation, fix }`. The exact strings are those approved in requirements.md R5 — the EN and TR tables are reproduced verbatim in the implementation, not paraphrased.

For an Issue_Code absent from the table, the lookup returns `{ explanation: issue.msg, fix: '' }`. (satisfies R5 AC 3–4)

### D. `toIssueReport(issues, lang)` — new export (satisfies R1–R6, R8)

**Signature:** `export function toIssueReport(issues, lang)`

**Steps (in order):**

1. **Build rows.** Map each `issue` in `issues` to a seven-element array:
   `[guardCell(issue.file), issue.row, guardCell(issue.sku), issue.code, severity(issue.code), explanation(issue, lang), fix(issue.code, lang)]`
   where:
   - `severity(code)` returns `'error'` for the six error codes (`empty`, `no-title-col`, `no-price-col`, `empty-title`, `price`, `dup-sku`) and `'warning'` for everything else including unknown codes. (satisfies R3)
   - `explanation` and `fix` are looked up from the active-language string table, with the `issue.msg` / `''` fallback for unknown codes. (satisfies R5)

2. **Sort.** Stable-sort the row array: `'error'` rows first, `'warning'` rows after. Within the same severity, the original `issues` array order is preserved. JavaScript's `Array.prototype.sort` is guaranteed stable in ES2019+, which is satisfied by the Node 22 / modern-browser target. (satisfies R4)

3. **Prepend header.** Unshift `['File', 'Row', 'SKU', 'Issue Type', 'Severity', 'Explanation', 'Suggested Fix']` onto the sorted row array. (satisfies R1 AC 3)

4. **Return `toCSV(allRows)`.** The existing `toCSV` function handles quoting; `toIssueReport` delegates entirely to it. (satisfies R1 AC 2)

The function has no side effects, accesses no DOM, and makes no network calls. (satisfies R1 AC 5, R7)

### E. `app.js` changes (satisfies R6)

- **Import:** `toIssueReport` added to the existing `import { … } from './lib.js'` line.
- **Labels:** `T.en.dlIssues = 'Issues Report'` and `T.tr.dlIssues = 'Sorun Raporu'` added to the bilingual string objects.
- **`paintStatic()`:** `$('dl-issues').textContent = '⬇ ' + t().dlIssues;` added alongside the other button labels so the button re-labels correctly on language switch. (satisfies R6 AC 5)
- **Click handler:** `$('dl-issues').addEventListener('click', () => result && download('arsivcanlan_issues.csv', toIssueReport(result.issues, lang)));` calls `toIssueReport` with the current `result.issues` and the active `lang` variable. (satisfies R6 AC 2–3)
- **Disabled/hidden state:** The button is hidden (or `disabled`) when `result` is `null`; `paintStatic()` or `paintResult()` controls visibility the same way the other export buttons are gated. (satisfies R6 AC 1, 4)

### F. `index.html` change (satisfies R6 AC 1)

One `<button id="dl-issues">` added in the export section next to the existing marketplace download buttons. It follows the same markup pattern as the other `dl-*` buttons. The button label is set by `paintStatic()` so no hardcoded text needs to be internationalised in HTML.

---

## Data Models

### Issue object (after `convertMany` patch)

| Field  | Type   | Notes                                                              |
|--------|--------|--------------------------------------------------------------------|
| `file` | string | Source file name                                                   |
| `row`  | number | 1-based row number in the source file; 0 or 1 for file-level issues |
| `msg`  | string | Turkish message string from `lib.js`                               |
| `code` | string | Stable Issue_Code (e.g. `'empty-title'`, `'dup-sku'`)             |
| `sku`  | string | SKU value at the time the issue was recorded; `''` for file-level |

### Report_Row (array passed to `toCSV`)

| Index | Column         | Source                                      |
|-------|----------------|---------------------------------------------|
| 0     | File           | `guardCell(issue.file)`                     |
| 1     | Row            | `issue.row`                                 |
| 2     | SKU            | `guardCell(issue.sku)`                      |
| 3     | Issue Type     | `issue.code`                                |
| 4     | Severity       | Derived from `issue.code` via severity map  |
| 5     | Explanation    | From string table or `issue.msg` fallback   |
| 6     | Suggested Fix  | From string table or `''` fallback          |

### Severity map

| Issue_Code      | Severity  |
|-----------------|-----------|
| `empty`         | `error`   |
| `no-title-col`  | `error`   |
| `no-price-col`  | `error`   |
| `empty-title`   | `error`   |
| `price`         | `error`   |
| `dup-sku`       | `error`   |
| `truncated`     | `warning` |
| `no-image`      | `warning` |
| *(unknown)*     | `warning` |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Exact header

*For any* `issues` array (including empty), the first row of the CSV returned by `toIssueReport` SHALL equal the string `File,Row,SKU,Issue Type,Severity,Explanation,Suggested Fix` (accounting for RFC 4180 quoting by `toCSV` — columns with no special characters appear unquoted).

**Validates: Requirements 1.3, 8.2**

---

### Property 2: No invented rows

*For any* `issues` array of length N, the number of data rows in the CSV returned by `toIssueReport` (total rows minus the header row) SHALL equal N. The function never adds rows not derived from the input.

**Validates: Requirements 2.5, 2.6, 8.3, 8.4**

---

### Property 3: Errors before warnings

*For any* `issues` array containing at least one issue whose code maps to `'error'` and at least one whose code maps to `'warning'`, all rows with Severity `error` in the CSV returned by `toIssueReport` SHALL precede all rows with Severity `warning`.

**Validates: Requirements 4.1, 8.1**

---

### Property 4: Stable sort within same severity

*For any* `issues` array, among the rows in the CSV that share the same Severity value, the order SHALL match the order of the corresponding issues in the input `issues` array.

**Validates: Requirements 4.2**

---

### Property 5: Severity classification correctness

*For any* issue whose `code` is one of the six designated error codes (`empty`, `no-title-col`, `no-price-col`, `empty-title`, `price`, `dup-sku`), the Severity column in the corresponding CSV row SHALL be `error`. *For any* issue whose `code` is `truncated` or `no-image`, the Severity column SHALL be `warning`. *For any* issue whose `code` is not in either list, the Severity column SHALL be `warning`.

**Validates: Requirements 3.1, 3.2, 3.3**

---

### Property 6: Explanation and fix strings match approved tables

*For any* issue whose `code` is a known Issue_Code, the Explanation and Suggested Fix columns in the CSV row returned by `toIssueReport` SHALL equal the strings from the approved EN or TR table (determined by the `lang` argument). *For any* issue whose `code` is not in the table, the Explanation column SHALL equal `issue.msg` and the Suggested Fix column SHALL be empty.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4**

---

### Property 7: Same-filename SKU correctness

*For any* `issues` array containing two issues that share the same `file` value but carry different `sku` values, the SKU column in each corresponding CSV row SHALL equal the `sku` field recorded on that specific issue, with no cross-contamination between rows.

**Validates: Requirements 2.3, 8.5**

---

### Property 8: Formula-injection guard

*For any* issue where `issue.file` or `issue.sku` starts with one of the six trigger characters (`=`, `-`, `+`, `@`, tab `\t`, carriage return `\r`), the corresponding `File` or `SKU` cell in the CSV returned by `toIssueReport` SHALL begin with `'` followed by the original value. Columns other than `File` and `SKU` SHALL NOT be prefixed.

**Validates: Requirements 9.1, 9.2, 9.4**

---

## Error Handling

- **Unknown Issue_Code** (R3 AC 3, R5 AC 3–4): `severity()` defaults to `'warning'`; the string-table lookup returns `{ explanation: issue.msg, fix: '' }`. No error is thrown; the row is included unchanged.
- **Empty `issues` array** (R1 AC 4): `toIssueReport` returns a CSV string containing only the header row. The sort and map steps are no-ops on an empty array.
- **Null/undefined `issue.sku` or `issue.file`**: `guardCell` coerces its argument with `String(v ?? '')`, so `null` and `undefined` both become `''` without throwing.
- **`lang` other than `'en'` or `'tr'`**: the string-table lookup will find no match and fall back to the `issue.msg` / `''` defaults for every row. This is a silent degradation; no validation error is surfaced (the requirements do not require one).

---

## Testing Strategy

The feature is a pure data-transformation function over structured arrays of plain objects. All inputs are in-memory; there are no I/O operations. Property-based testing is appropriate.

**Library:** Node's built-in `node:test` with a hand-rolled micro-generator (matching the existing test file style — no external PBT library is introduced, keeping the zero-dependencies constraint). Each property test runs ≥ 100 iterations.

**Unit tests (example-based):**
- `convertMany` on an empty file produces an issue with `sku === ''` (verifies R2 AC 4).
- `convertMany` on a file with a duplicate SKU row produces an issue with the correct `sku` value.
- `toIssueReport([], 'en')` returns a string whose only CSV row is the header.
- `toIssueReport` with known codes in both languages produces the exact approved strings from R5.

**Property tests (each tagged with the property they verify):**

| Test | Property | Iterations | What is generated |
|------|----------|------------|-------------------|
| Exact header | P1 | 200 | Random-length issue arrays with random codes |
| No invented rows | P2 | 200 | Random-length issue arrays |
| Errors before warnings | P3 | 300 | Mixed arrays with ≥1 error and ≥1 warning code |
| Stable sort | P4 | 200 | Random arrays; output order checked per-severity |
| Severity classification | P5 | 300 | Issues with all known codes plus random unknown strings |
| Explanation/fix strings | P6 | 100 per lang | Known codes drawn from the approved tables |
| Same-filename SKU | P7 | 200 | Pairs of issues with identical `file`, distinct `sku` |
| Formula-injection guard | P8 | 100 | Issues with `file`/`sku` starting with each of the six trigger chars |

Tag format used in comments: `// Feature: issues-report, Property N: <property_text>`

**Source-text check (structural):**
- Existing R15 test (`lib.js` contains no `fetch`/XHR) already covers R7 AC 1. No additional test needed; the reviewer should confirm `toIssueReport` introduces no new network patterns.
