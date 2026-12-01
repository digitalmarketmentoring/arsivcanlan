# Design - ArsivCanlan v2

Traceability: every section names the requirements it satisfies (see requirements.md).

## Pipeline (lib.js, pure)
`detectEncoding` + `decodeBuffer` (R1) -> `detectDelimiter` per file, quote-aware (R2) -> `parseCSV` -> `mapColumns` ->
per row: `cleanTitle`, `parsePrice`, `stripHtml`, `fixMojibake` (R4-R6) -> `scoreRow` (R7, R8) ->
`convertMany` merges N files into one result with `items`, `issues`, `fixes`, `stats` (R3, R10) ->
`toTemplate(kind, items)` for eBay / Shopify / Etsy (R11, R12).

`convert()` stays as the single-file wrapper so v1 tests and callers keep working.

## Data model
Each `item` = `{ file, line, raw, clean, score, reasons }`. `raw` holds the original cell text, `clean` the output values.
The split view (R9) compares `raw[k]` and `clean[k]`; a different string means the cell is highlighted.
The plain clean CSV keeps the seven v1 columns; score/reasons live on the item, not in the export.

## Decisions and interpretations (flagged, not hidden)
- R7 "Title > 80 chars after clean" can never fire on a cleaned title (R6 cuts to 80). `scoreRow` therefore deducts when the
  row passed in is longer than 80 OR when `meta.titleTooLong` says the raw title had to be shortened.
- R7 lists six deductions while its acceptance text says "five issues"; all six are implemented, total clamps to 0..100.
- ALL-CAPS and HTML deductions are judged on the RAW title/description (`meta.rawTitle`, `meta.rawDescription`), because the cleaned
  values have already been fixed.
- R1 lists ISO-8859-9 next to Windows-1254. They decode identically for every Turkish letter, so a single decoder covers both;
  the detector reports `windows-1254`.
- "Rows resurrected" = rows whose cleaned title is not empty. Rows are never dropped (R16 N x M).
- R11: Action, Category, Format, Duration, Site, Vendor, Tags, Published, Image Alt Text have no source data, so they are empty.
  Shopify Handle is a deterministic slug of the cleaned title, nothing else is derived.
- R12: a missing image adds the issue "ImageURL eksik" in lib.js; the UI shows an English gloss from the issue `code`.

## UI (index.html + app.js, R13-R15)
Dark purple/black with neon green, graveyard drop zone (coffins and skull), pulsing "Resurrect" button (disabled for reduced motion).
Drop zone is a focusable `role=button`; Enter/Space opens the picker; `:focus-visible` rings on everything.
Only `fetch` is for the bundled samples; the engine has a test that forbids network APIs in lib.js.
EN/TR switch re-renders all strings.

## Correctness properties (R16, test/lib.test.js)
1. For any row, `0 <= score <= 100` and `reasons` is an array.
2. N files x M rows always yields N*M output items.
3. Template headers equal the specified strings after every conversion.
