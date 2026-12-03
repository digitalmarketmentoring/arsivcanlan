import { convertMany, toCSV, toTemplate, TEMPLATES, toIssueReport } from './lib.js';
const $ = id => document.getElementById(id);

const T = {
  en: {
    lead: "Old, broken Turkish product-export CSVs, brought back from the grave: encoding, prices, HTML and 80-character titles fixed. Your files never leave the browser.",
    drop: 'Drop one or more CSV / TSV files here', dropNote: 'or press Enter / Space to choose files. Prices are read, never converted between currencies.',
    dropAria: 'Drop zone. Press Enter or Space to choose files.',
    pick: 'Choose files', sample: 'Load the sample dead files', cur: 'If a price has no currency:', curNone: 'leave empty',
    split: 'Before / after (first 10 rows)', issuesH: 'Issues found', exportH: 'Export',
    exportNote: 'Cells with no source data stay empty; nothing is invented. Fill Action, Category, Format, Duration and Site in your marketplace.',
    foot: 'Built with Kiro for Kiroween 2026. MIT licence. Runs 100% in your browser.',
    dashRows: 'rows resurrected', dashScore: 'average listing quality', dashFixes: 'issues fixed',
    fHtml: 'HTML stripped', fMoji: 'mojibake repaired', fTrunc: 'titles shortened', fPrice: 'prices parsed',
    files: 'files', before: 'before', after: 'after', cleanBtn: 'Clean CSV', empty: 'Add at least one file first.',
    col: { sku: 'SKU', title: 'Title', price: 'Price', description: 'Description', image: 'Image', score: 'Score' },
    row: 'row', code: { empty: 'File is empty or has one line.', 'no-title-col': 'No title column found.', 'no-price-col': 'No price column found.',
      'empty-title': 'Title is empty.', truncated: 'Title shortened to 80 characters.', price: 'Price unreadable; left empty (never invented).',
      'dup-sku': 'Duplicate SKU.', 'no-image': 'ImageURL missing.' },
    dlIssues: 'Issues Report',
  },
  tr: {
    lead: "Eski, bozuk karakterli Türkçe ürün CSV'lerini mezardan çıkar: kodlama düzelir, fiyat okunur, HTML temizlenir, başlık 80 karaktere oturur. Dosyan tarayıcıdan çıkmaz.",
    drop: 'Bir veya daha fazla CSV / TSV dosyasını buraya bırak', dropNote: 'ya da Enter / Boşluk ile dosya seç. Fiyatlar okunur, para birimleri arasında çevrilmez.',
    dropAria: 'Bırakma alanı. Dosya seçmek için Enter veya Boşluk.',
    pick: 'Dosya seç', sample: 'Örnek ölü dosyaları yükle', cur: 'Fiyatta para birimi yoksa:', curNone: 'boş bırak',
    split: 'Önce / sonra (ilk 10 satır)', issuesH: 'Bulunan sorunlar', exportH: 'Dışa aktar',
    exportNote: 'Kaynağı olmayan hücreler boş kalır; hiçbir şey uydurulmaz. Action, Category, Format, Duration, Site alanlarını pazaryerinde doldurun.',
    foot: 'Kiroween 2026 için Kiro ile yapıldı. MIT lisansı. Tamamen tarayıcında çalışır.',
    dashRows: 'satır dirildi', dashScore: 'ortalama ilan kalitesi', dashFixes: 'düzeltme',
    fHtml: 'HTML temizlendi', fMoji: 'bozuk karakter onarıldı', fTrunc: 'başlık kısaltıldı', fPrice: 'fiyat okundu',
    files: 'dosya', before: 'önce', after: 'sonra', cleanBtn: 'Temiz CSV', empty: 'Önce en az bir dosya ekle.',
    col: { sku: 'SKU', title: 'Başlık', price: 'Fiyat', description: 'Açıklama', image: 'Görsel', score: 'Puan' },
    row: 'Satır', code: null,
    dlIssues: 'Sorun Raporu',
  },
};
let lang = 'en', staged = [], result = null;
const t = () => T[lang];

function paintStatic() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i]').forEach(el => { el.textContent = t()[el.dataset.i]; });
  $('drop').setAttribute('aria-label', t().dropAria);
  $('en').setAttribute('aria-pressed', lang === 'en'); $('tr').setAttribute('aria-pressed', lang === 'tr');
  $('dl-clean').textContent = '⬇ ' + t().cleanBtn;
  for (const k of Object.keys(TEMPLATES)) $('dl-' + k).textContent = '⬇ ' + TEMPLATES[k].label;
  $('dl-issues').textContent = '⬇ ' + t().dlIssues;
  paintStaged(); if (result) paintResult();
}
function paintStaged() {
  const ul = $('staged'); ul.replaceChildren();
  staged.forEach(f => { const li = document.createElement('li'); li.textContent = f.name; ul.appendChild(li); });
  $('go').disabled = staged.length === 0;
}
const cell = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };

function paintResult() {
  const r = result, tt = t();
  const dash = $('dash'); dash.replaceChildren();
  const tile = (big, small, list) => {
    const d = document.createElement('div'); d.className = 'tile';
    d.append(cell('b', big), cell('span', small));
    if (list) { const ul = document.createElement('ul'); list.forEach(([n, l]) => { const li = document.createElement('li'); li.append(cell('b', String(n)), document.createTextNode(' ' + l)); ul.appendChild(li); }); d.appendChild(ul); }
    dash.appendChild(d);
  };
  tile(`${r.stats.resurrected}/${r.stats.in}`, `${tt.dashRows} (${r.stats.files} ${tt.files})`);
  tile(`${r.stats.avgScore}/100`, tt.dashScore);
  const f = r.fixes;
  tile(String(f.html + f.mojibake + f.truncated + f.price), tt.dashFixes, [[f.html, tt.fHtml], [f.mojibake, tt.fMoji], [f.truncated, tt.fTrunc], [f.price, tt.fPrice]]);

  const tb = $('preview'); tb.replaceChildren();
  const fields = ['sku', 'title', 'price', 'description', 'image'];
  const head = document.createElement('tr');
  head.append(cell('th', '#'));
  fields.forEach(k => { if (k === 'sku') head.append(cell('th', tt.col.sku)); else { head.append(cell('th', `${tt.col[k]} (${tt.before})`)); head.append(cell('th', `${tt.col[k]} (${tt.after})`)); } });
  head.append(cell('th', tt.col.score)); tb.appendChild(head);
  r.items.slice(0, 10).forEach((it, i) => {
    const tr = document.createElement('tr'); tr.append(cell('td', String(i + 1)));
    fields.forEach(k => {
      const a = it.raw[k] ?? '', b = String(it.clean[k] ?? '');
      if (k === 'sku') { tr.append(cell('td', b)); return; }
      const changed = a !== b;
      const o = cell('td', a, changed ? 'old' : ''), n = cell('td', b, changed ? 'new' : '');
      o.title = a; n.title = b; tr.append(o, n);
    });
    const sc = cell('td', '', 'score'); const bold = cell('b', String(it.score), it.score >= 80 ? 's-hi' : it.score >= 50 ? 's-mid' : 's-lo');
    sc.title = it.reasons.join('; '); sc.appendChild(bold); tr.appendChild(sc); tb.appendChild(tr);
  });

  const ul = $('issues'); ul.replaceChildren();
  r.issues.slice(0, 60).forEach(x => {
    const li = document.createElement('li');
    const msg = tt.code && tt.code[x.code] ? (x.code === 'dup-sku' ? tt.code[x.code].replace('.', `: ${x.msg.split(': ')[1]}.`) : tt.code[x.code]) : x.msg;
    li.textContent = `${x.file} · ${tt.row} ${x.row}: ${msg}`; ul.appendChild(li);
  });
  $('result').hidden = false;
}

async function addFiles(list) {
  for (const f of list) staged.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
  paintStaged();
}
const download = (name, text) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
};

const dz = $('drop'), input = $('file');
input.addEventListener('change', async e => { await addFiles(e.target.files); input.value = ''; });
dz.addEventListener('click', e => { if (e.target === dz || e.target.closest('.grave, p, small')) input.click(); });
dz.addEventListener('keydown', e => { if (e.target === dz && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); input.click(); } });
dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('over'));
dz.addEventListener('drop', async e => { e.preventDefault(); dz.classList.remove('over'); await addFiles(e.dataTransfer.files); });
$('pickLabel').addEventListener('click', e => e.stopPropagation());
$('sample').addEventListener('click', async () => {
  staged = [];
  for (const n of ['eski_ihracat.csv', 'ornek_utf8_bom.tsv']) staged.push({ name: n, data: new Uint8Array(await (await fetch('sample/' + n)).arrayBuffer()) });
  paintStaged();
});
$('go').addEventListener('click', () => {
  if (!staged.length) return;
  result = convertMany(staged, { defaultCurrency: $('cur').value }); paintResult();
  $('result').scrollIntoView({ behavior: 'smooth' });
});
$('dl-clean').addEventListener('click', () => result && download('arsivcanlan_clean.csv', toCSV(result.rows)));
for (const k of Object.keys(TEMPLATES)) $('dl-' + k).addEventListener('click', () => result && download(TEMPLATES[k].file, toTemplate(k, result.items)));
$('dl-issues').addEventListener('click', () => result && download('arsivcanlan_issues.csv', toIssueReport(result.issues, lang)));
$('en').addEventListener('click', () => { lang = 'en'; paintStatic(); });
$('tr').addEventListener('click', () => { lang = 'tr'; paintStatic(); });
paintStatic();
