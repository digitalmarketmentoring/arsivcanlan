# Design
Pipeline in lib.js: decodeBuffer -> parseCSV -> mapColumns (Turkish/English header aliases) -> per row: cleanTitle, parsePrice, stripHtml -> issues list -> toCSV.
UI (app.js): file input / drop zone / sample button -> convert() -> preview table (first 10 rows), issue list, download.
Correctness properties (PBT): CSV round trip; title length <= 80; price round trip for tr-TR and en-GB formatting.
