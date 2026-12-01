import { convert, toCSV } from './lib.js';
const $ = id => document.getElementById(id);
let result = null;

function show(res, name) {
  result = res;
  $('stats').textContent = `${res.stats.in} satır okundu → ${res.stats.out} satır dirildi, ${res.issues.length} uyarı.`;
  const tb = $('preview'); tb.replaceChildren();
  res.rows.slice(0, 11).forEach((r, i) => {
    const tr = document.createElement('tr');
    r.forEach(c => { const td = document.createElement(i ? 'td' : 'th'); td.textContent = c; tr.appendChild(td); });
    tb.appendChild(tr);
  });
  const ul = $('issues'); ul.replaceChildren();
  res.issues.slice(0, 50).forEach(x => { const li = document.createElement('li'); li.textContent = `Satır ${x.row}: ${x.msg}`; ul.appendChild(li); });
  $('result').hidden = false; $('dl').dataset.name = name.replace(/\.[^.]+$/, '') + '_canlandi.csv';
}

async function load(file) { show(convert(new Uint8Array(await file.arrayBuffer()), { defaultCurrency: $('cur').value }), file.name); }
$('file').addEventListener('change', e => e.target.files[0] && load(e.target.files[0]));
const dz = $('drop');
dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('over'));
dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); e.dataTransfer.files[0] && load(e.dataTransfer.files[0]); });
$('sample').addEventListener('click', async () => {
  const buf = await (await fetch('sample/eski_ihracat.csv')).arrayBuffer();
  show(convert(new Uint8Array(buf), { defaultCurrency: $('cur').value }), 'eski_ihracat.csv');
});
$('dl').addEventListener('click', e => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([toCSV(result.rows)], { type: 'text/csv;charset=utf-8' }));
  a.download = e.currentTarget.dataset.name; a.click(); URL.revokeObjectURL(a.href);
});
