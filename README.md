# ArsivCanlan (Resurrection category, Kiroween 2026)

Brings dead product-export files back to life. Old Turkish e-commerce CSVs
(Windows-1254 code page, semicolons, `1.249,90 TL` prices, HTML in descriptions,
ALL-CAPS 120-character titles) become a clean, UTF-8 listing CSV
(`SKU, Title, Description, Price, Currency, Quantity, ImageURL`).

Everything runs in the browser. No server, no API key, no upload.

## Run

```
npm start          # serves http://localhost:8080 (needs python3)
npm test           # node --test, includes randomized property tests
```

Open the page, click "Ornek eski dosyayi canlandir", download the clean CSV.

## Rules the tool follows

- Prices are parsed, never converted between currencies. Unreadable price stays empty and is flagged.
- Titles are cut to 80 characters at a word boundary.
- Duplicate SKUs, empty titles and missing columns are reported, not silently fixed.

## Layout

- `lib.js` core logic (decode, parse, price, title, convert)
- `app.js`, `index.html` UI
- `test/lib.test.js` unit + property tests
- `.kiro/` specs, steering and hooks used to drive the build

Output columns are a generic clean listing format; check your marketplace's current upload template before bulk upload.

License: MIT
