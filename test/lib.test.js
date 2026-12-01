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
