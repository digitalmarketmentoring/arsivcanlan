# ArsivCanlan (Resurrection category, Kiroween 2026)

Brings dead product-export files back to life. Old Turkish e-commerce CSVs
(Windows-1254 code page, semicolons, `1.249,90 TL` prices, HTML in descriptions,
ALL-CAPS 120-character titles) become clean, UTF-8 listing data, with a before/after view,
a Listing Quality Score per row and one-click eBay / Shopify / Etsy export files.

Live app: https://digitalmarketmentoring.github.io/arsivcanlan/

Everything runs in the browser. No server, no API key, no upload.

## Run

```
npm start          # serves http://localhost:8080 (needs python3)
npm test           # node --test, includes randomized property tests (Node 22)
```

Open the page, click "Load the sample dead files", press "Resurrect", download the result.

## What it does

- Per-file encoding detection (UTF-8 with/without BOM, Windows-1254 / ISO-8859-9) and delimiter detection (`; , tab |`).
- Several files at once, merged into one result with a combined issue list.
- Reads Turkish (`1.249,90`) and English (`1,234.50`) prices. Never converts currency. Unreadable price stays empty and is flagged.
- Strips HTML and entities, repairs mojibake, fixes ALL-CAPS titles, cuts titles to 80 characters at a word boundary.
- Listing Quality Score (0-100) with reasons for every row.
- Dashboard: rows resurrected, average score, fixes by kind.
- Export: clean CSV, eBay File Exchange, Shopify product import, Etsy listing. Cells with no source data stay empty.
- Issues Report (CSV): every problem found, errors first, with a plain explanation and a suggested fix. Cells a spreadsheet could run as a formula are neutralised.
- English / Turkish interface, keyboard accessible.

## Layout

- `lib.js` core logic, pure functions, no dependencies
- `app.js`, `index.html` UI
- `test/lib.test.js` unit + property tests
- `sample/` two deliberately broken sample files
- `.kiro/` specs (v1, v2 and issues-report), steering and hooks used to drive the build. `issues-report` was specified, coded and tested with Kiro CLI

The marketplace files follow the column lists in `.kiro/specs/arsiv-canlan-v2/requirements.md` (R11). Check your marketplace's current
upload template before bulk upload; Action, Category, Format, Duration and Site are left empty on purpose.

License: MIT
