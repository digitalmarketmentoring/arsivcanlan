// ArsivCanlan core: decode, parse, normalise, convert. No dependencies, runs in browser and Node.

const TR = 'tr';

export function decodeBuffer(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('windows-1254').decode(bytes); // legacy Turkish code page
  }
}

export function detectDelimiter(text) {
  const line = text.split(/\r?\n/, 1)[0] || '';
  let best = ',', n = -1;
  for (const d of [';', ',', '\t', '|']) {
    const c = line.split(d).length - 1;
    if (c > n) { n = c; best = d; }
  }
  return best;
}

export function parseCSV(text, delim = detectDelimiter(text)) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f); f = ''; if (row.some(x => x.trim() !== '')) rows.push(row); row = [];
    } else f += c;
  }
  row.push(f); if (row.some(x => x.trim() !== '')) rows.push(row);
  return rows;
}

export function toCSV(rows) {
  const esc = v => { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return rows.map(r => r.map(esc).join(',')).join('\r\n') + '\r\n';
}

// "1.234,50" -> 1234.5 ; "1,234.50" -> 1234.5 ; "12,5" -> 12.5. Never converts currency.
export function parsePrice(s) {
  if (s == null) return { value: null, currency: null };
  const raw = String(s).trim();
  const cur = (raw.match(/£|€|\$|₺|\b(?:GBP|EUR|USD|TRY|TL)\b/i) || [null])[0];
  let t = raw.replace(/[^\d.,-]/g, '');
  if (!/\d/.test(t)) return { value: null, currency: cur };
  const lastDot = t.lastIndexOf('.'), lastComma = t.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? '.' : ',';
    t = t.split(dec === '.' ? ',' : '.').join('').replace(dec, '.');
  } else if (lastComma >= 0) {
    t = /,\d{1,2}$/.test(t) && t.split(',').length === 2 ? t.replace(',', '.') : t.replace(/,/g, '');
  } else if (lastDot >= 0) {
    if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // 1.234 = Turkish thousands
  }
  const v = Number(t);
  return { value: Number.isFinite(v) ? v : null, currency: cur };
}

export function fixMojibake(s) {
  if (!/[ÃÄÅ][\u0080-¿]/.test(s)) return s;
  const codes = [...s].map(ch => ch.charCodeAt(0));
  if (codes.some(c => c > 255)) return s;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(codes)); } catch { return s; }
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
export function stripHtml(s) {
  return s.replace(/<[^>]*>/g, ' ').replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g, m => ENT[m]).replace(/\s+/g, ' ').trim();
}

export function cleanTitle(s, max = 80) {
  let t = stripHtml(fixMojibake(String(s ?? '')));
  const letters = t.replace(/[^\p{L}]/gu, '');
  const upper = letters.replace(/[^\p{Lu}]/gu, '').length;
  if (letters.length > 3 && upper / letters.length > 0.6) {
    t = t.toLocaleLowerCase(TR).replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase(TR));
  }
  const truncated = t.length > max;
  if (truncated) {
    t = t.slice(0, max + 1);
    const cut = t.lastIndexOf(' ');
    t = (cut > max * 0.6 ? t.slice(0, cut) : t.slice(0, max)).replace(/[\s,;:\-–]+$/, '');
  }
  return { title: t, truncated };
}

const norm = h => h.toLocaleLowerCase(TR).replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const ALIASES = {
  sku: ['sku', 'stokkodu', 'urunkodu', 'kod', 'barkod'],
  title: ['title', 'baslik', 'urunadi', 'ad', 'isim', 'name'],
  description: ['description', 'aciklama', 'urunaciklamasi', 'detay'],
  price: ['price', 'fiyat', 'satisfiyati', 'tutar'],
  quantity: ['quantity', 'stok', 'adet', 'miktar'],
  image: ['image', 'imageurl', 'resim', 'gorsel', 'resimurl'],
};
export function mapColumns(header) {
  const map = {}; const h = header.map(norm);
  for (const [k, names] of Object.entries(ALIASES)) {
    const i = h.findIndex(x => names.includes(x)); if (i >= 0) map[k] = i;
  }
  return map;
}

export const OUT_HEADER = ['SKU', 'Title', 'Description', 'Price', 'Currency', 'Quantity', 'ImageURL'];

export function convert(bytesOrText, { defaultCurrency = '' } = {}) {
  const text = typeof bytesOrText === 'string' ? bytesOrText : decodeBuffer(bytesOrText);
  const rows = parseCSV(text);
  if (rows.length < 2) return { rows: [OUT_HEADER], issues: [{ row: 0, msg: 'Dosya boş veya tek satır.' }], stats: { in: 0, out: 0 } };
  const map = mapColumns(rows[0]); const issues = []; const seen = new Set(); const out = [OUT_HEADER];
  if (map.title === undefined) issues.push({ row: 1, msg: 'Başlık sütunu bulunamadı.' });
  if (map.price === undefined) issues.push({ row: 1, msg: 'Fiyat sütunu bulunamadı.' });
  rows.slice(1).forEach((r, idx) => {
    const n = idx + 2, get = k => (map[k] === undefined ? '' : (r[map[k]] ?? '').trim());
    const { title, truncated } = cleanTitle(get('title'));
    const p = parsePrice(get('price'));
    const qty = parseInt(get('quantity').replace(/\D/g, ''), 10);
    const sku = get('sku');
    if (!title) issues.push({ row: n, msg: 'Başlık boş.' });
    if (truncated) issues.push({ row: n, msg: 'Başlık 80 karaktere kısaltıldı.' });
    if (p.value === null) issues.push({ row: n, msg: 'Fiyat okunamadı; boş bırakıldı (uydurulmaz).' });
    if (sku && seen.has(sku)) issues.push({ row: n, msg: `Yinelenen SKU: ${sku}` });
    seen.add(sku);
    out.push([sku, title, stripHtml(fixMojibake(get('description'))), p.value === null ? '' : p.value.toFixed(2),
      p.value === null ? '' : (p.currency || defaultCurrency), Number.isFinite(qty) ? qty : '', get('image')]);
  });
  return { rows: out, issues, stats: { in: rows.length - 1, out: out.length - 1 } };
}
