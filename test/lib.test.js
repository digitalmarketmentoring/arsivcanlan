import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeBuffer, parsePrice, cleanTitle, convert, parseCSV, toCSV, fixMojibake, toIssueReport } from '../lib.js';

test('parsePrice: bilinen biçimler', () => {
  assert.equal(parsePrice('1.249,90 TL').value, 1249.9);
  assert.equal(parsePrice('1,234.50').value, 1234.5);
  assert.equal(parsePrice('89,5').value, 89.5);
  assert.equal(parsePrice('1.234').value, 1234);
  assert.equal(parsePrice('£12.99').value, 12.99);
  assert.equal(parsePrice('£12.99').currency, '£');
  assert.equal(parsePrice('fiyat sorunuz').value, null);
});

test('mojibake düzelir', () => assert.equal(fixMojibake('KÄ±lÄ±f Ã§elik'), 'Kılıf çelik'));

test('windows-1254 dosya doğru çözülür', () => {
  const t = decodeBuffer(new Uint8Array(readFileSync(new URL('../sample/eski_ihracat.csv', import.meta.url))));
  assert.ok(t.includes('Ürün Adı') && t.includes('Şeffaf'));
});

test('örnek dosya: dönüşüm ve uyarılar', () => {
  const r = convert(new Uint8Array(readFileSync(new URL('../sample/eski_ihracat.csv', import.meta.url))));
  assert.equal(r.stats.out, 5);
  const [, a1, a2, a3, a4, a5] = r.rows;
  assert.equal(a1[3], '1249.90'); assert.ok(a1[1].length <= 80); assert.ok(!a1[2].includes('<'));
  assert.equal(a3[3], '1234.00');
  assert.equal(a4[3], '');          // fiyat uydurulmaz
  assert.equal(a5[3], '12.99'); assert.equal(a5[4], '£');
  assert.ok(r.issues.some(x => /Yinelenen SKU/.test(x.msg)));
  assert.ok(r.issues.some(x => /Fiyat okunamadı/.test(x.msg)));
});

test('CSV gidiş-dönüş (özellik testi, rastgele)', () => {
  const chars = ['a', 'ş', 'İ', ',', ';', '"', '\n', ' ', '1'];
  for (let i = 0; i < 300; i++) {
    const rows = Array.from({ length: 1 + (i % 4) }, () => Array.from({ length: 3 }, () =>
      'x' + Array.from({ length: i % 7 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')));
    const back = parseCSV(toCSV(rows), ',');
    assert.deepEqual(back, rows);
  }
});

test('özellik: başlık hiçbir zaman 80 karakteri aşmaz, fiyat gidiş-dönüş', () => {
  const words = ['kulaklık', 'ŞARJ', 'kutulu', 'Termos', 'çelik', '<b>x</b>', 'ı', 'İstanbul'];
  for (let i = 0; i < 500; i++) {
    const s = Array.from({ length: 1 + (i % 30) }, () => words[Math.floor(Math.random() * words.length)]).join(' ');
    assert.ok(cleanTitle(s).title.length <= 80);
    const v = Math.round(Math.random() * 1e7) / 100;
    const tr = v.toLocaleString('tr-TR', { minimumFractionDigits: 2, useGrouping: true });
    const en = v.toLocaleString('en-GB', { minimumFractionDigits: 2, useGrouping: true });
    assert.equal(parsePrice(tr).value, v, tr); assert.equal(parsePrice(en).value, v, en);
  }
});

// ---- v2 (.kiro/specs/arsiv-canlan-v2) ----
import { detectEncoding, detectDelimiter, scoreRow, convertMany, toTemplate, TEMPLATES } from '../lib.js';
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const sample1 = () => new Uint8Array(readFileSync(new URL('../sample/eski_ihracat.csv', import.meta.url)));
const sample2 = () => new Uint8Array(readFileSync(new URL('../sample/ornek_utf8_bom.tsv', import.meta.url)));

test('R1: kodlama dosya başına algılanır, BOM atılır', () => {
  assert.equal(detectEncoding(sample1()), 'windows-1254');
  assert.equal(detectEncoding(sample2()), 'utf-8-bom');
  assert.equal(detectEncoding(new TextEncoder().encode('Şeker')), 'utf-8');
  assert.ok(!decodeBuffer(sample2()).startsWith('﻿'));
  assert.ok(!decodeBuffer(sample1()).includes('�'));
  // ISO-8859-9 bytes (no 0x80-0x9F range) decode to the same Turkish letters
  assert.equal(decodeBuffer(Uint8Array.from([0x59, 0xFD, 0x6C, 0x64, 0xFD, 0x7A, 0xDD])), 'Yıldızİ');
});

test('R2: ayraç dosya başına algılanır', () => {
  assert.equal(detectDelimiter('a;b;c,d\n1;2;3'), ';');
  assert.equal(detectDelimiter('a\tb\tc\n'), '\t');
  assert.equal(detectDelimiter('\n\na|b|c'), '|');
  assert.equal(detectDelimiter('"a;b;c";d,e,f'), ',');
  assert.equal(parseCSV(decodeBuffer(sample2()))[0].length, 6);
});

test('R3/R10: iki dosya tek çıktıda birleşir, pano sayıları', () => {
  const r = convertMany([{ name: 'a.csv', data: sample1() }, { name: 'b.tsv', data: sample2() }]);
  assert.equal(r.rows.length - 1, 10);
  assert.equal(r.perFile.length, 2);
  assert.ok(r.issues.some(x => x.file === 'b.tsv') && r.issues.some(x => x.file === 'a.csv'));
  assert.equal(r.stats.resurrected, 10);
  assert.ok(r.stats.avgScore >= 0 && r.stats.avgScore <= 100);
  assert.ok(r.fixes.html > 0 && r.fixes.mojibake > 0 && r.fixes.truncated > 0 && r.fixes.price > 0);
});

test('R4/R5: fiyat okunur, okunamazsa boş + "Fiyat okunamadı"', () => {
  assert.equal(parsePrice('1.249,90 TL').value, 1249.9);
  assert.equal(parsePrice('1,234.50').value, 1234.5);
  const r = convert(sample1());
  assert.equal(r.items[3].clean.price, '');
  assert.ok(r.issues.some(x => /Fiyat okunamadı/.test(x.msg)));
});

test('R6: başlık ≤ 80, çıktıda < > yok', () => {
  assert.ok(cleanTitle('<b>' + 'UZUN BAŞLIK '.repeat(20) + '</b>').title.length <= 80);
  for (const i of convert(sample1()).items) assert.ok(!/[<>]/.test(i.clean.title + i.clean.description));
});

test('R7/R8: puan kesintileri ve kelepçe', () => {
  const good = { title: 'Temiz Başlık', description: 'x', price: '9.99', image: 'u' };
  assert.deepEqual(scoreRow(good), { score: 100, reasons: [] });
  const bad = { title: 'X'.repeat(90), description: '<p>x</p>', price: '', image: '' };
  const s = scoreRow(bad, { duplicateSku: true });
  assert.equal(s.score, 0); assert.ok(Array.isArray(s.reasons) && s.reasons.length === 6);
  assert.equal(scoreRow({ ...good, price: '' }).score, 80);
  assert.equal(scoreRow(good, { duplicateSku: true }).score, 75);
});

test('R9: ham ve temiz değerler yan yana tutulur, değişen hücre ayırt edilebilir', () => {
  const [a1] = convert(sample1()).items;
  assert.notEqual(a1.raw.price, a1.clean.price);
  assert.notEqual(a1.raw.title, a1.clean.title);
  assert.equal(a1.raw.image, a1.clean.image);
});

test('R11/R12: şablon başlıkları birebir, kaynaksız alan boş, ImageURL eksik uyarısı', () => {
  assert.deepEqual(TEMPLATES.ebay.header, ['Action', 'Title', 'Category', 'Price', 'Quantity', 'Format', 'Duration', 'Description', 'PicURL', 'Site']);
  assert.deepEqual(TEMPLATES.shopify.header, ['Handle', 'Title', 'Body (HTML)', 'Vendor', 'Tags', 'Published', 'Variant Price', 'Variant Inventory Qty', 'Image Src', 'Image Alt Text']);
  assert.deepEqual(TEMPLATES.etsy.header, ['title', 'description', 'price', 'quantity', 'image1']);
  const r = convert(sample1());
  const csv = toTemplate('ebay', r.items).split('\r\n');
  assert.equal(csv[0], 'Action,Title,Category,Price,Quantity,Format,Duration,Description,PicURL,Site');
  const noImg = parseCSV(csv[3], ',');          // A003 has no image
  assert.equal(noImg[0][8], ''); assert.equal(noImg[0][0], ''); assert.equal(noImg[0][9], '');
  assert.ok(r.issues.some(x => x.msg === 'ImageURL eksik'));
});

test('R15: lib.js ağ çağrısı içermez', () => {
  const src = readFileSync(new URL('../lib.js', import.meta.url), 'utf8');
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket/.test(src));
});

// R16 property tests
test('R16: puan hiçbir zaman 0-100 dışına çıkmaz', () => {
  const words = ['ÇELİK', 'kupa', '<b>x</b>', 'x'.repeat(40), 'Şeker'];
  for (let i = 0; i < 1000; i++) {
    const row = { title: Array.from({ length: rnd(8) }, () => pick(words)).join(' '), description: pick(['', '<p>a</p>', 'düz']),
      price: pick(['', '1.00']), image: pick(['', 'u']) };
    const s = scoreRow(row, { duplicateSku: !!rnd(2), rawDescription: row.description });
    assert.ok(Number.isInteger(s.score) && s.score >= 0 && s.score <= 100);
    assert.ok(Array.isArray(s.reasons));
  }
});

test('R16: N dosya × M satır = N×M çıktı satırı', () => {
  for (let i = 0; i < 100; i++) {
    const N = 1 + rnd(5), M = 1 + rnd(8);
    const files = Array.from({ length: N }, (_, f) => {
      const d = pick([';', ',', '\t', '|']);
      const lines = [['SKU', 'Başlık', 'Fiyat'].join(d)];
      for (let m = 0; m < M; m++) lines.push([pick(['S1', `S${f}-${m}`]), 'Ürün ' + m, pick(['1.249,90', '1,234.50', 'yok'])].join(d));
      return { name: `f${f}`, data: lines.join('\n') };
    });
    const r = convertMany(files);
    assert.equal(r.rows.length - 1, N * M);
    assert.equal(r.items.length, N * M);
  }
});

test('R16: şablon başlıkları her dönüşümde birebir aynı', () => {
  for (let i = 0; i < 50; i++) {
    const r = convert(`SKU;Başlık;Fiyat\n${'a' + i};${'t'.repeat(rnd(120))};${rnd(9999)},50`);
    for (const k of Object.keys(TEMPLATES)) {
      const first = parseCSV(toTemplate(k, r.items), ',')[0];
      assert.deepEqual(first, TEMPLATES[k].header);
    }
  }
});

// ---- issues-report (tasks 4.1) ----

test('issues-report R2: file-level issue has sku === empty string', () => {
  const r = convertMany([{ name: 'empty.csv', data: 'SKU,Title\n' }]);
  const emptyIssue = r.issues.find(x => x.code === 'empty');
  assert.ok(emptyIssue, 'expected an empty-file issue');
  assert.equal(emptyIssue.sku, '', 'file-level sku must be empty string');
});

test('issues-report R2: dup-sku issue carries the row sku', () => {
  const csv = 'SKU,Title,Price\nA001,Foo,10.00\nA001,Bar,20.00';
  const r = convert(csv);
  const dupIssue = r.issues.find(x => x.code === 'dup-sku');
  assert.ok(dupIssue, 'expected a dup-sku issue');
  assert.equal(dupIssue.sku, 'A001', 'dup-sku issue sku must be A001');
});

test('issues-report R2: no-title-col and no-price-col issues have sku === empty string', () => {
  // A file with no recognizable title or price column
  const r = convertMany([{ name: 'bad.csv', data: 'Col1,Col2\nv1,v2\n' }]);
  for (const issue of r.issues.filter(x => x.code === 'no-title-col' || x.code === 'no-price-col')) {
    assert.equal(issue.sku, '', `${issue.code} must have sku === ''`);
  }
});

// ---- issues-report (tasks 4.2) ----

test('issues-report R1: toIssueReport([], en) returns header-only CSV', () => {
  const csv = toIssueReport([], 'en');
  const rows = csv.trim().split('\r\n');
  assert.equal(rows.length, 1);
  assert.equal(rows[0], 'File,Row,SKU,Issue Type,Severity,Explanation,Suggested Fix');
});

test('issues-report R1: header is language-independent', () => {
  const en = toIssueReport([], 'en').trim().split('\r\n')[0];
  const tr = toIssueReport([], 'tr').trim().split('\r\n')[0];
  assert.equal(en, tr);
  assert.equal(en, 'File,Row,SKU,Issue Type,Severity,Explanation,Suggested Fix');
});

test('issues-report R5: known codes produce correct EN explanation and fix', () => {
  const known = [
    { code: 'empty',        expExp: 'File is empty or contains only a header row.',           expFix: 'Add data rows to the file before uploading.' },
    { code: 'dup-sku',      expExp: 'This SKU appears more than once in the input.',           expFix: 'Assign a unique SKU to each product row.' },
    { code: 'no-image',     expExp: 'No image URL was provided for this row.',                expFix: 'Add an image URL to the ImageURL column.' },
    { code: 'truncated',    expExp: 'The title was longer than 80 characters and was cut.',   expFix: 'Shorten the title to 80 characters or fewer.' },
    { code: 'price',        expExp: 'The price value could not be parsed; left empty.',       expFix: 'Correct the price to a numeric format such as 1.249,90.' },
  ];
  for (const { code, expExp, expFix } of known) {
    const issue = { file: 'f.csv', row: 2, msg: 'msg', code, sku: 'S1' };
    const csv = toIssueReport([issue], 'en');
    const rows = parseCSV(csv.trim(), ',');
    const dataRow = rows[1]; // row 0 is header
    assert.equal(dataRow[5], expExp, `EN explanation for ${code}`);
    assert.equal(dataRow[6], expFix, `EN fix for ${code}`);
  }
});

test('issues-report R5: known codes produce correct TR explanation and fix', () => {
  const knownTR = [
    { code: 'empty',     expExp: 'Dosya boş veya yalnızca başlık satırı içeriyor.',           expFix: 'Yüklemeden önce dosyaya veri satırları ekle.' },
    { code: 'dup-sku',   expExp: 'Bu SKU girdide birden fazla kez geçiyor.',                  expFix: 'Her ürün satırına benzersiz bir SKU ata.' },
    { code: 'no-image',  expExp: 'Bu satır için resim URL\'si girilmemiş.',                   expFix: 'ImageURL sütununa bir resim URL\'si ekle.' },
  ];
  for (const { code, expExp, expFix } of knownTR) {
    const issue = { file: 'f.csv', row: 2, msg: 'msg', code, sku: 'S1' };
    const csv = toIssueReport([issue], 'tr');
    const rows = parseCSV(csv.trim(), ',');
    const dataRow = rows[1];
    assert.equal(dataRow[5], expExp, `TR explanation for ${code}`);
    assert.equal(dataRow[6], expFix, `TR fix for ${code}`);
  }
});

test('issues-report R5: unknown code uses issue.msg as explanation, empty fix', () => {
  const issue = { file: 'f.csv', row: 2, msg: 'Some unknown message', code: 'unknown-code', sku: 'X' };
  const csv = toIssueReport([issue], 'en');
  const rows = parseCSV(csv.trim(), ',');
  const dataRow = rows[1];
  assert.equal(dataRow[5], 'Some unknown message');
  assert.equal(dataRow[6], '');
});

// ---- issues-report (tasks 4.3–4.4) ----

const ALL_CODES = ['empty', 'no-title-col', 'no-price-col', 'empty-title', 'price', 'dup-sku', 'truncated', 'no-image'];
const ERROR_CODES = ['empty', 'no-title-col', 'no-price-col', 'empty-title', 'price', 'dup-sku'];
const WARN_CODES  = ['truncated', 'no-image'];

// Helper: build a random issue object
const makeIssue = (code, file = 'f.csv', sku = 'S1') =>
  ({ file, row: 2 + rnd(100), msg: 'msg', code, sku });

// Helper: parse CSV produced by toIssueReport into an array of row arrays, skipping header
const parseReport = csv => parseCSV(csv.trim(), ',').slice(1); // slice(1) skips header row

// Feature: issues-report, Property 1: Exact header
test('issues-report P1: header is always correct for any issues array', () => {
  const HEADER = 'File,Row,SKU,Issue Type,Severity,Explanation,Suggested Fix';
  for (let i = 0; i < 200; i++) {
    const issues = Array.from({ length: rnd(10) }, () => makeIssue(pick(ALL_CODES)));
    const csv = toIssueReport(issues, pick(['en', 'tr']));
    const firstLine = csv.split('\r\n')[0];
    assert.equal(firstLine, HEADER, `iteration ${i}: header mismatch`);
  }
});

// Feature: issues-report, Property 2: No invented rows
test('issues-report P2: row count equals issues.length for any input', () => {
  for (let i = 0; i < 200; i++) {
    const n = rnd(15);
    const issues = Array.from({ length: n }, () => makeIssue(pick(ALL_CODES)));
    const csv = toIssueReport(issues, 'en');
    const dataRows = parseReport(csv);
    assert.equal(dataRows.length, n, `iteration ${i}: expected ${n} rows, got ${dataRows.length}`);
  }
});

// Feature: issues-report, Property 3: Errors before warnings
test('issues-report P3: all error rows precede all warning rows', () => {
  for (let i = 0; i < 300; i++) {
    // Build a mixed array with >=1 error and >=1 warning
    const errCount  = 1 + rnd(5);
    const warnCount = 1 + rnd(5);
    const issues = [
      ...Array.from({ length: errCount  }, () => makeIssue(pick(ERROR_CODES))),
      ...Array.from({ length: warnCount }, () => makeIssue(pick(WARN_CODES))),
    ].sort(() => Math.random() - 0.5); // shuffle before passing in

    const csv = toIssueReport(issues, 'en');
    const dataRows = parseReport(csv);
    // Column index 4 is Severity
    let seenWarning = false;
    for (const row of dataRows) {
      const sev = row[4];
      if (sev === 'warning') seenWarning = true;
      if (seenWarning) {
        assert.equal(sev, 'warning', `iteration ${i}: error row appeared after warning row`);
      }
    }
  }
});

// Feature: issues-report, Property 4: Stable sort within same severity
test('issues-report P4: within same severity, original order is preserved', () => {
  for (let i = 0; i < 200; i++) {
    // Build an array of issues all with the same severity
    const useSeverity = rnd(2) === 0 ? 'error' : 'warning';
    const pool = useSeverity === 'error' ? ERROR_CODES : WARN_CODES;
    const count = 2 + rnd(8);
    // Tag each issue with its original position via the sku field
    const issues = Array.from({ length: count }, (_, idx) =>
      makeIssue(pick(pool), 'f.csv', `SKU-${idx}`)
    );

    const csv = toIssueReport(issues, 'en');
    const dataRows = parseReport(csv);

    // All rows should have the expected severity
    for (const row of dataRows) {
      assert.equal(row[4], useSeverity, `iteration ${i}: unexpected severity`);
    }

    // The SKU order in output must match input order (SKU-0, SKU-1, ... SKU-N)
    const skus = dataRows.map(r => r[2]); // column 2 is SKU
    for (let j = 0; j < skus.length; j++) {
      assert.equal(skus[j], `SKU-${j}`, `iteration ${i}: stable sort broken at position ${j}`);
    }
  }
});

// ---- issues-report (tasks 4.5–4.6) ----

// Feature: issues-report, Property 5: Severity classification correctness
test('issues-report P5: severity column is correct for all known and unknown codes', () => {
  const unknownCodes = ['custom-err', 'xyz', 'foobar', 'unknown-thing'];
  for (let i = 0; i < 300; i++) {
    // Pick a code — sometimes known error, sometimes known warning, sometimes unknown
    const roll = i % 3;
    const code = roll === 0 ? pick(ERROR_CODES) : roll === 1 ? pick(WARN_CODES) : pick(unknownCodes);
    const expectedSev = ERROR_CODES.includes(code) ? 'error' : 'warning';
    const issue = makeIssue(code);
    const csv = toIssueReport([issue], 'en');
    const dataRow = parseCSV(csv.trim(), ',')[1]; // row 1 is the first (and only) data row
    assert.equal(dataRow[4], expectedSev, `iteration ${i}: code=${code} expected ${expectedSev} got ${dataRow[4]}`);
  }
});

// Feature: issues-report, Property 6: Explanation and fix strings match approved tables
test('issues-report P6: explanation and fix strings match approved tables for all known codes', () => {
  const EN_TABLE = {
    'empty':       ['File is empty or contains only a header row.',             'Add data rows to the file before uploading.'],
    'no-title-col':['No title column was found in the file header.',            'Add a column named Title, Baslik, or UrunAdi.'],
    'no-price-col':['No price column was found in the file header.',            'Add a column named Price, Fiyat, or SatisFiyati.'],
    'empty-title': ['This row has no title value.',                             'Enter a product title for this row.'],
    'price':       ['The price value could not be parsed; left empty.',         'Correct the price to a numeric format such as 1.249,90.'],
    'dup-sku':     ['This SKU appears more than once in the input.',            'Assign a unique SKU to each product row.'],
    'truncated':   ['The title was longer than 80 characters and was cut.',     'Shorten the title to 80 characters or fewer.'],
    'no-image':    ['No image URL was provided for this row.',                  'Add an image URL to the ImageURL column.'],
  };
  const TR_TABLE = {
    'empty':       ['Dosya boş veya yalnızca başlık satırı içeriyor.',          'Yüklemeden önce dosyaya veri satırları ekle.'],
    'no-title-col':['Dosya başlığında başlık sütunu bulunamadı.',               'Title, Baslik veya UrunAdi adında bir sütun ekle.'],
    'no-price-col':['Dosya başlığında fiyat sütunu bulunamadı.',                'Price, Fiyat veya SatisFiyati adında bir sütun ekle.'],
    'empty-title': ['Bu satırda başlık değeri yok.',                            'Bu satır için bir ürün başlığı gir.'],
    'price':       ['Fiyat değeri okunamadı; boş bırakıldı (uydurulmaz).',      'Fiyatı 1.249,90 gibi sayısal bir biçimde düzelt.'],
    'dup-sku':     ['Bu SKU girdide birden fazla kez geçiyor.',                 'Her ürün satırına benzersiz bir SKU ata.'],
    'truncated':   ['Başlık 80 karakterden uzundu ve kısaltıldı.',              'Başlığı 80 karakter veya daha kısa yap.'],
    'no-image':    ['Bu satır için resim URL\'si girilmemiş.',                  'ImageURL sütununa bir resim URL\'si ekle.'],
  };

  for (let i = 0; i < 100; i++) {
    for (const [lang, table] of [['en', EN_TABLE], ['tr', TR_TABLE]]) {
      const code = pick(ALL_CODES);
      const issue = makeIssue(code);
      const csv = toIssueReport([issue], lang);
      const dataRow = parseCSV(csv.trim(), ',')[1];
      const [expExp, expFix] = table[code];
      assert.equal(dataRow[5], expExp, `iteration ${i} lang=${lang} code=${code}: explanation`);
      assert.equal(dataRow[6], expFix, `iteration ${i} lang=${lang} code=${code}: fix`);
    }
  }
  // Also verify unknown-code fallback
  const msgText = 'Some custom message for unknown code';
  const unknownIssue = { file: 'f.csv', row: 2, msg: msgText, code: 'totally-unknown', sku: 'X' };
  const csv = toIssueReport([unknownIssue], 'en');
  const dataRow = parseCSV(csv.trim(), ',')[1];
  assert.equal(dataRow[5], msgText);
  assert.equal(dataRow[6], '');
});

// ---- issues-report (tasks 4.7–4.8) ----

// Feature: issues-report, Property 7: Same-filename SKU correctness
test('issues-report P7: same-filename issues keep their own SKU in the report', () => {
  for (let i = 0; i < 200; i++) {
    const sharedFile = 'shared-' + i + '.csv';
    const skuA = 'SKU-A-' + i;
    const skuB = 'SKU-B-' + i;
    // Both issues come from the same file but different rows with different SKUs
    const issueA = { file: sharedFile, row: 2,       msg: 'msg', code: pick(ALL_CODES), sku: skuA };
    const issueB = { file: sharedFile, row: 2 + rnd(50) + 1, msg: 'msg', code: pick(ALL_CODES), sku: skuB };

    const csv = toIssueReport([issueA, issueB], 'en');
    const dataRows = parseReport(csv);

    // The report must contain exactly 2 data rows
    assert.equal(dataRows.length, 2, `iteration ${i}: expected 2 rows`);

    // Collect the SKUs that appear in the output
    const outputSkus = dataRows.map(r => r[2]); // col 2 = SKU (may be guardCell-prefixed)

    // guardCell may add a leading ' if the SKU starts with a trigger char.
    // Strip that prefix for the comparison.
    const stripGuard = s => s.startsWith("'") ? s.slice(1) : s;
    const unguardedSkus = outputSkus.map(stripGuard);

    // Both original SKUs must appear — no mixing
    assert.ok(unguardedSkus.includes(skuA), `iteration ${i}: skuA not found in output`);
    assert.ok(unguardedSkus.includes(skuB), `iteration ${i}: skuB not found in output`);
  }
});

// Feature: issues-report, Property 8: Formula-injection guard
test('issues-report P8: formula trigger chars in file/sku are prefixed with single quote', () => {
  const triggers = ['=', '-', '+', '@', '\t', '\r'];
  for (let i = 0; i < 100; i++) {
    const trigChar = triggers[i % triggers.length];
    const baseFile = trigChar + 'file' + i + '.csv';
    const baseSku  = trigChar + 'SKU' + i;

    // Test: file name starts with trigger char
    const issueFile = { file: baseFile, row: 3, msg: 'msg', code: 'no-image', sku: 'NORMAL' };
    const csvFile = toIssueReport([issueFile], 'en');
    const rowFile = parseCSV(csvFile.trim(), ',')[1];
    // toCSV may quote cells that contain commas/newlines; strip outer quotes for the check
    const fileCell = rowFile[0];
    // The cell value (after CSV unquoting by parseCSV) must start with ' + trigChar
    assert.ok(fileCell.startsWith("'" + trigChar),
      `file cell for trigger '${JSON.stringify(trigChar)}': got ${JSON.stringify(fileCell)}`);

    // Test: sku starts with trigger char
    const issueSku = { file: 'normal.csv', row: 3, msg: 'msg', code: 'no-image', sku: baseSku };
    const csvSku = toIssueReport([issueSku], 'en');
    const rowSku = parseCSV(csvSku.trim(), ',')[1];
    const skuCell = rowSku[2]; // col 2 = SKU
    assert.ok(skuCell.startsWith("'" + trigChar),
      `sku cell for trigger '${JSON.stringify(trigChar)}': got ${JSON.stringify(skuCell)}`);

    // Test: non-File/SKU columns are NOT prefixed
    // col 1 = Row (a number), col 3 = Issue Type, col 4 = Severity
    assert.ok(!String(rowFile[1]).startsWith("'"), `Row col should not be prefixed`);
    assert.ok(!rowFile[3].startsWith("'"),          `Issue Type col should not be prefixed`);
    assert.ok(!rowFile[4].startsWith("'"),          `Severity col should not be prefixed`);
  }
});
