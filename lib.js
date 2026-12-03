// ArsivCanlan core: decode, parse, normalise, convert. No dependencies, runs in browser and Node.

const TR = 'tr';

// R1: per-file encoding detection. UTF-8 (BOM or not) first; otherwise the legacy Turkish code page.
// ISO-8859-9 and windows-1254 decode identically for every Turkish letter, so one decoder covers both.
export function detectEncoding(bytes) {
  if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return 'utf-8-bom';
  try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); return 'utf-8'; } catch { return 'windows-1254'; }
}

export function decodeBuffer(bytes) {
  const enc = detectEncoding(bytes);
  if (enc === 'windows-1254') return new TextDecoder('windows-1254').decode(bytes);
  return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
}

// R2: delimiter from the first non-empty line, ignoring delimiters inside quotes.
export function detectDelimiter(text) {
  const line = text.split(/\r?\n/).find(l => l.trim() !== '') || '';
  const count = { ';': 0, ',': 0, '\t': 0, '|': 0 }; let q = false;
  for (const ch of line) { if (ch === '"') q = !q; else if (!q && ch in count) count[ch]++; }
  let best = ',', n = -1;
  for (const d of [';', '\t', '|', ',']) if (count[d] > n) { n = count[d]; best = d; }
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

function guardCell(v) {
  const s = String(v ?? '');
  return /^[=\-+@\t\r]/.test(s) ? "'" + s : s;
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

const HTML_RE = /<[^>]*>|&(?:amp|lt|gt|quot|nbsp|#39);/;
const MOJI_RE = /[ÃÄÅ][\u0080-¿]/;

// R7/R8: Listing Quality Score 0-100 with reasons. `meta` carries what the cleaned row can no longer show.
export function scoreRow(row, meta = {}) {
  const reasons = []; let score = 100;
  const rawTitle = meta.rawTitle ?? row.title ?? '';
  const letters = rawTitle.replace(/[^\p{L}]/gu, '');
  const upper = letters.replace(/[^\p{Lu}]/gu, '').length;
  const rawDesc = meta.rawDescription ?? row.description ?? '';
  const hit = (pts, why) => { score -= pts; reasons.push(why); };
  if ((row.title ?? '').length > 80 || meta.titleTooLong) hit(20, 'Title longer than 80 characters');
  if (letters.length > 3 && upper / letters.length > 0.6) hit(10, 'Title is ALL-CAPS');
  if (row.price === '' || row.price == null) hit(20, 'Price is empty');
  if (/<[^>]+>/.test(rawDesc)) hit(10, 'Description contained HTML');
  if (!row.image) hit(15, 'ImageURL is empty');
  if (meta.duplicateSku) hit(25, 'Duplicate SKU');
  return { score: Math.max(0, Math.min(100, score)), reasons };
}

// R3/R10: files are decoded, parsed and cleaned independently, then merged into one result.
// `files` = [{ name, data }] where data is bytes or text.
export function convertMany(files, { defaultCurrency = '' } = {}) {
  const items = []; const issues = []; const seen = new Set(); const fixes = { html: 0, mojibake: 0, truncated: 0, price: 0 };
  const perFile = [];
  for (const f of files) {
    const text = typeof f.data === 'string' ? f.data : decodeBuffer(f.data);
    const encoding = typeof f.data === 'string' ? 'text' : detectEncoding(f.data);
    const delimiter = detectDelimiter(text);
    const rows = parseCSV(text, delimiter);
    perFile.push({ name: f.name, encoding, delimiter, rows: Math.max(0, rows.length - 1) });
    const note = (row, msg, code, sku = '') => issues.push({ file: f.name, row, msg, code, sku });
    if (rows.length < 2) { note(0, 'Dosya boş veya tek satır.', 'empty'); continue; }
    const map = mapColumns(rows[0]);
    if (map.title === undefined) note(1, 'Başlık sütunu bulunamadı.', 'no-title-col');
    if (map.price === undefined) note(1, 'Fiyat sütunu bulunamadı.', 'no-price-col');
    rows.slice(1).forEach((r, idx) => {
      const n = idx + 2, get = k => (map[k] === undefined ? '' : (r[map[k]] ?? '').trim());
      const raw = { sku: get('sku'), title: get('title'), description: get('description'), price: get('price'), quantity: get('quantity'), image: get('image') };
      const { title, truncated } = cleanTitle(raw.title);
      const p = parsePrice(raw.price);
      const qty = parseInt(raw.quantity.replace(/\D/g, ''), 10);
      const dup = !!raw.sku && seen.has(raw.sku);
      if (!title) note(n, 'Başlık boş.', 'empty-title', raw.sku);
      if (truncated) note(n, 'Başlık 80 karaktere kısaltıldı.', 'truncated', raw.sku);
      if (p.value === null) note(n, 'Fiyat okunamadı; boş bırakıldı (uydurulmaz).', 'price', raw.sku);
      if (dup) note(n, `Yinelenen SKU: ${raw.sku}`, 'dup-sku', raw.sku);
      if (!raw.image) note(n, 'ImageURL eksik', 'no-image', raw.sku);
      seen.add(raw.sku);
      if (HTML_RE.test(raw.title + raw.description)) fixes.html++;
      if ([raw.title, raw.description].some(v => MOJI_RE.test(v) && fixMojibake(v) !== v)) fixes.mojibake++;
      if (truncated) fixes.truncated++;
      if (p.value !== null) fixes.price++;
      const clean = {
        sku: raw.sku, title, description: stripHtml(fixMojibake(raw.description)),
        price: p.value === null ? '' : p.value.toFixed(2),
        currency: p.value === null ? '' : (p.currency || defaultCurrency),
        quantity: Number.isFinite(qty) ? qty : '', image: raw.image,
      };
      const q = scoreRow(clean, { rawTitle: raw.title, rawDescription: raw.description, duplicateSku: dup, titleTooLong: truncated });
      items.push({ file: f.name, line: n, raw, clean, score: q.score, reasons: q.reasons });
    });
  }
  const rows = [OUT_HEADER, ...items.map(i => { const c = i.clean; return [c.sku, c.title, c.description, c.price, c.currency, c.quantity, c.image]; })];
  const resurrected = items.filter(i => i.clean.title).length;
  const avgScore = items.length ? Math.round(items.reduce((a, i) => a + i.score, 0) / items.length) : 0;
  return { rows, items, issues, perFile, fixes,
    stats: { in: items.length, out: items.length, resurrected, avgScore, files: files.length } };
}

// Single-file entry point kept for callers and tests that only have one file.
export function convert(bytesOrText, opts = {}) {
  const r = convertMany([{ name: 'file.csv', data: bytesOrText }], opts);
  if (r.items.length === 0 && r.issues[0]?.code === 'empty') r.stats = { ...r.stats, in: 0, out: 0 };
  return r;
}

// R11/R12: marketplace templates. Only source data is used; every other cell is an empty string.
export const TEMPLATES = {
  ebay: { label: 'eBay File Exchange', file: 'ebay_file_exchange.csv',
    header: ['Action', 'Title', 'Category', 'Price', 'Quantity', 'Format', 'Duration', 'Description', 'PicURL', 'Site'],
    row: c => ['', c.title, '', c.price, c.quantity, '', '', c.description, c.image, ''] },
  shopify: { label: 'Shopify product import', file: 'shopify_products.csv',
    header: ['Handle', 'Title', 'Body (HTML)', 'Vendor', 'Tags', 'Published', 'Variant Price', 'Variant Inventory Qty', 'Image Src', 'Image Alt Text'],
    row: c => [handle(c.title), c.title, escapeHtml(c.description), '', '', '', c.price, c.quantity, c.image, ''] },
  etsy: { label: 'Etsy listing', file: 'etsy_listings.csv',
    header: ['title', 'description', 'price', 'quantity', 'image1'],
    row: c => [c.title, c.description, c.price, c.quantity, c.image] },
};
const escapeHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const handle = t => t.toLocaleLowerCase(TR).replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function toTemplate(kind, items) {
  const t = TEMPLATES[kind];
  return toCSV([t.header, ...items.map(i => t.row(i.clean))]);
}

const ISSUE_STRINGS_EN = {
  'empty':       { explanation: 'File is empty or contains only a header row.',             fix: 'Add data rows to the file before uploading.' },
  'no-title-col':{ explanation: 'No title column was found in the file header.',            fix: 'Add a column named Title, Baslik, or UrunAdi.' },
  'no-price-col':{ explanation: 'No price column was found in the file header.',            fix: 'Add a column named Price, Fiyat, or SatisFiyati.' },
  'empty-title': { explanation: 'This row has no title value.',                             fix: 'Enter a product title for this row.' },
  'price':       { explanation: 'The price value could not be parsed; left empty.',         fix: 'Correct the price to a numeric format such as 1.249,90.' },
  'dup-sku':     { explanation: 'This SKU appears more than once in the input.',            fix: 'Assign a unique SKU to each product row.' },
  'truncated':   { explanation: 'The title was longer than 80 characters and was cut.',     fix: 'Shorten the title to 80 characters or fewer.' },
  'no-image':    { explanation: 'No image URL was provided for this row.',                  fix: 'Add an image URL to the ImageURL column.' },
};

const ISSUE_STRINGS_TR = {
  'empty':       { explanation: 'Dosya boş veya yalnızca başlık satırı içeriyor.',          fix: 'Yüklemeden önce dosyaya veri satırları ekle.' },
  'no-title-col':{ explanation: 'Dosya başlığında başlık sütunu bulunamadı.',               fix: 'Title, Baslik veya UrunAdi adında bir sütun ekle.' },
  'no-price-col':{ explanation: 'Dosya başlığında fiyat sütunu bulunamadı.',                fix: 'Price, Fiyat veya SatisFiyati adında bir sütun ekle.' },
  'empty-title': { explanation: 'Bu satırda başlık değeri yok.',                            fix: 'Bu satır için bir ürün başlığı gir.' },
  'price':       { explanation: 'Fiyat değeri okunamadı; boş bırakıldı (uydurulmaz).',      fix: 'Fiyatı 1.249,90 gibi sayısal bir biçimde düzelt.' },
  'dup-sku':     { explanation: 'Bu SKU girdide birden fazla kez geçiyor.',                 fix: 'Her ürün satırına benzersiz bir SKU ata.' },
  'truncated':   { explanation: 'Başlık 80 karakterden uzundu ve kısaltıldı.',              fix: 'Başlığı 80 karakter veya daha kısa yap.' },
  'no-image':    { explanation: 'Bu satır için resim URL\'si girilmemiş.',                  fix: 'ImageURL sütununa bir resim URL\'si ekle.' },
};

export function toIssueReport(issues, lang) {
  const ERROR_CODES = new Set(['empty', 'no-title-col', 'no-price-col', 'empty-title', 'price', 'dup-sku']);
  const strings = lang === 'tr' ? ISSUE_STRINGS_TR : ISSUE_STRINGS_EN;

  const rows = issues.map(issue => {
    const severity = ERROR_CODES.has(issue.code) ? 'error' : 'warning';
    const s = strings[issue.code] ?? { explanation: issue.msg, fix: '' };
    return [guardCell(issue.file), issue.row, guardCell(issue.sku), issue.code, severity, s.explanation, s.fix];
  });

  // Stable sort: errors before warnings; within same severity, preserve original order.
  rows.sort((a, b) => {
    const sa = a[4] === 'error' ? 0 : 1;
    const sb = b[4] === 'error' ? 0 : 1;
    return sa - sb;
  });

  const header = ['File', 'Row', 'SKU', 'Issue Type', 'Severity', 'Explanation', 'Suggested Fix'];
  return toCSV([header, ...rows]);
}
