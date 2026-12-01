import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeBuffer, parsePrice, cleanTitle, convert, parseCSV, toCSV, fixMojibake } from '../lib.js';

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
