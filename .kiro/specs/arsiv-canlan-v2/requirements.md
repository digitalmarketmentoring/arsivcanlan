# Requirements — ArsivCanlan v2 (Kiroween "Resurrection" Entry)

## Encoding & Parsing

R1. WHEN a user drops or selects one or more CSV/TSV files,
    THE SYSTEM SHALL detect the encoding (UTF-8 with BOM, UTF-8 without BOM, Windows-1254, ISO-8859-9) for each file independently and decode it correctly.
    ACCEPTANCE: The sample file `eski_ihracat.csv` (Windows-1254) is decoded without replacement characters; a UTF-8 BOM file loses the BOM.

R2. THE SYSTEM SHALL auto-detect the delimiter (; , tab |) per file from the first non-empty line.
    ACCEPTANCE: A semicolon-delimited file is not split on commas; a tab-delimited file produces the right column count.

R3. THE SYSTEM SHALL accept multiple files in a single drop or file-picker selection and process them in sequence, merging results into one output.
    ACCEPTANCE: Dropping two files each with 5 data rows produces an output with 10 data rows and a combined issue list.

## Price & Data Cleaning (unchanged rules, now tested more strictly)

R4. THE SYSTEM SHALL read prices in Turkish notation (1.249,90) and English notation (1,234.50) without converting currency.
    ACCEPTANCE: `parsePrice('1.249,90 TL').value === 1249.9`; `parsePrice('1,234.50').value === 1234.5`.

R5. IF a price cannot be parsed, THE SYSTEM SHALL leave the Price field empty and add an issue with the message "Fiyat okunamadı".
    ACCEPTANCE: Row with "fiyat sorunuz" produces `Price === ''` in output.

R6. THE SYSTEM SHALL strip HTML tags and entities from titles and descriptions, repair mojibake, and trim titles to ≤ 80 characters at a word boundary.
    ACCEPTANCE: `cleanTitle('<b>UZUN BAŞLIK...</b>').title.length <= 80`; no `<` or `>` in output title or description.

## Listing Quality Score

R7. THE SYSTEM SHALL compute a Listing Quality Score (0–100) for each output row using these deductions:
    - Title > 80 chars after clean: −20
    - Title is ALL-CAPS (>60 % uppercase letters): −10
    - Price is empty: −20
    - Raw description contains HTML tags: −10
    - ImageURL is empty: −15
    - SKU is a duplicate: −25
    ACCEPTANCE: A row with all five issues scores ≤ 0 (clamped to 0); a perfect row scores 100.

R8. THE SYSTEM SHALL attach the score and an array of reason strings to each output row.
    ACCEPTANCE: `scoreRow(row, meta).score` is a number 0–100; `scoreRow(row, meta).reasons` is an array.

## Before/After Split View

R9. WHEN results are displayed, THE SYSTEM SHALL show a before/after split view: for each data row (up to the first 10), display the original raw cell values alongside the cleaned values, with changed cells visually highlighted.
    ACCEPTANCE: A cell whose cleaned value differs from its raw value receives a distinct background colour; unchanged cells do not.

## Multi-File & Dashboard

R10. THE SYSTEM SHALL display a summary dashboard showing:
     - Total rows resurrected (input rows that produced valid output)
     - Average Listing Quality Score across all output rows
     - Count of issues fixed (HTML stripped, mojibake repaired, title truncated, price parsed)
     ACCEPTANCE: Dashboard numbers update each time a new batch is processed.

## Marketplace Export Templates

R11. THE SYSTEM SHALL offer one-click export to three marketplace CSV templates:
     a. eBay File Exchange CSV (Action, Title, Category, Price, Quantity, Format, Duration, Description, PicURL, Site)
     b. Shopify product import CSV (Handle, Title, Body (HTML), Vendor, Tags, Published, Variant Price, Variant Inventory Qty, Image Src, Image Alt Text)
     c. Etsy listing CSV (title, description, price, quantity, image1)
     ACCEPTANCE: Downloading the eBay template produces a CSV whose first row matches the eBay header exactly; fields with no source data are empty strings, never invented values.

R12. IF a required marketplace field has no source data, THE SYSTEM SHALL leave it empty and add an issue flagging the gap.
    ACCEPTANCE: A row without ImageURL exports an empty PicURL / Image Src / image1 and adds an issue "ImageURL eksik".

## UI / UX

R13. THE SYSTEM SHALL present a dark Halloween "resurrection" theme: black/deep-purple background, neon-green accent, skull/coffin graveyard drop zone motif, a "Resurrect ☠" button with a pulse animation.
    ACCEPTANCE: The page uses only dark background colours (lightness < 25 %) for large areas; the accent colour passes WCAG AA contrast against those backgrounds.

R14. THE SYSTEM SHALL be fully keyboard-accessible: the drop zone is focusable, activatable with Space/Enter, and all interactive controls have visible focus rings.
    ACCEPTANCE: Tabbing through the page reaches every interactive element; pressing Space on the drop zone opens the file picker.

R15. All files are processed locally in the browser with no network upload.
    ACCEPTANCE: No `fetch` call except to load `sample/eski_ihracat.csv`; no XHR.

## Tests

R16. Property-based tests SHALL cover:
     - Quality Score never exceeds 100 or goes below 0 for any generated row.
     - Multi-file merge: N files × M rows always yields N×M output rows (no duplicates lost except SKU-collision issues).
     - Marketplace template headers are exactly correct (string equality).
     ACCEPTANCE: All property tests pass under `npm test`.
