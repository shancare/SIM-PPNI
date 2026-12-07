'use strict';
/* ===== Cetak lembar tabungan per anggota (2×2 per halaman) + unduh PDF per anggota (zip) ===== */

const _libs = {};
function loadScript(src) {
  return _libs[src] || (_libs[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete _libs[src]; no(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); }));
}
async function ambilTtd() { const r = await api('ttdGet'); return r.success ? r.data.ttd : ''; }

/** ids kosong = semua anggota. Mode 'print' → dialog cetak 2×2; 'zip' → unduh zip PDF per anggota. */
async function cetakLembar(ids, mode) {
  toast(mode === 'zip' ? 'Menyiapkan PDF per anggota…' : 'Menyiapkan lembar cetak…');
  const [r, ttd] = await Promise.all([api('laporanDetail', { ids: ids || [] }), ambilTtd()]);
  if (!r.success) return toast(r.message, 'error');
  const d = r.data; d.ttd = ttd;
  if (!d.rows.length) return toast('Tidak ada anggota untuk dicetak.', 'error');
  if (mode === 'zip') return unduhZipPdf(d);
  printDocument(docDetailHtml(d), 'Laporan Tabungan per Anggota', 'grid');
}

/* ---------- PDF per anggota (pdf-lib, vektor) ---------- */
const latin = (s) => String(s == null ? '' : s).replace(/[^\x20-\x7E -ÿ]/g, '?');
const dataUrlBytes = (u) => Uint8Array.from(atob(u.split(',')[1]), (c) => c.charCodeAt(0));
async function logoKecil() {
  const img = new Image(); img.src = 'img/logo-ppni.png'; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = 150; c.getContext('2d').drawImage(img, 0, 0, 150, 150);
  return dataUrlBytes(c.toDataURL('image/png'));
}
async function pdfAnggota(PDFLib, m, d, logoBytes) {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create(), W = 419.53, H = 595.28, M = 28, pg = doc.addPage([W, H]);
  const reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold), tb = await doc.embedFont(StandardFonts.TimesRomanBold);
  const txt = (t, x, y, o) => { o = o || {}; const f = o.f || reg, sz = o.s || 9, w = f.widthOfTextAtSize(latin(t), sz); pg.drawText(latin(t), { x: o.c ? W / 2 - w / 2 + (o.dx || 0) : o.r ? x - w : x, y, size: sz, font: f, color: o.col || rgb(0, 0, 0) }); };
  const logo = await doc.embedPng(logoBytes); pg.drawImage(logo, { x: M, y: H - M - 46, width: 46, height: 46 });
  txt('DEWAN PENGURUS KOMISARIAT', 0, H - M - 9, { c: 1, f: tb, s: 10.5, dx: 23 });
  txt('PERSATUAN PERAWAT NASIONAL INDONESIA (PPNI)', 0, H - M - 21, { c: 1, f: tb, s: 10.5, dx: 23 });
  txt('RSUD PROF DR SOEKANDAR', 0, H - M - 34, { c: 1, f: tb, s: 12, dx: 23 });
  txt(d.alamat || '', 0, H - M - 44, { c: 1, f: tb, s: 7.5, dx: 23 });
  txt('Email: ' + (d.email || ''), 0, H - M - 53, { c: 1, f: tb, s: 7.5, dx: 23 });
  const yl = H - M - 60; pg.drawLine({ start: { x: M, y: yl }, end: { x: W - M, y: yl }, thickness: 2 }); pg.drawLine({ start: { x: M, y: yl - 3 }, end: { x: W - M, y: yl - 3 }, thickness: 0.6 });
  let y = yl - 26;
  txt('LAPORAN TABUNGAN ANGGOTA', 0, y, { c: 1, f: bold, s: 12 }); y -= 22;
  txt(m.nama, M, y, { f: bold, s: 10.5 }); txt('NIRA ' + (m.nira || '-') + '  |  ' + (m.status || ''), W - M, y, { r: 1, s: 9 }); y -= 8;
  const cols = [['Tahun', 42, 0], ['Bln', 30, 1], ['Iuran terbayar', 100, 1], ['Potongan pos', 100, 1], ['Tabungan', 0, 1]];
  cols[4][1] = W - 2 * M - cols.slice(0, 4).reduce((s, c) => s + c[1], 0);
  const rh = 17, tbl = (cells, hdr, bd) => {
    let x = M; y -= rh; pg.drawRectangle({ x: M, y, width: W - 2 * M, height: rh, color: hdr ? rgb(0.91, 0.93, 0.97) : undefined, borderColor: rgb(0, 0, 0), borderWidth: 0.6 });
    cells.forEach((cell, i) => { const w = cols[i] ? cols[i][1] : 0; if (i < cells.length - 1 && cells.length === 5) pg.drawLine({ start: { x: x + w, y }, end: { x: x + w, y: y + rh }, thickness: 0.6 });
      if (cells.length === 5) { cols[i][2] ? txt(cell, x + w - 5, y + 5, { r: 1, s: 9, f: hdr || bd ? bold : reg }) : txt(cell, x + 5, y + 5, { s: 9, f: hdr || bd ? bold : reg }); x += w; } });
  };
  tbl(cols.map((c) => c[0]), true);
  const rows = ringkasTahun(m.tahunan || [], 22);
  rows.forEach((r) => tbl([String(r.tahun) + (r.awal ? ' (saldo awal)' : r.dialokasi ? '' : '*'), r.awal ? '-' : String(r.bulan), rp(r.terbayar), r.dialokasi ? rp(r.potongan) : '-', r.dialokasi ? rp(r.tabungan) : '-']));
  if (!rows.length) { y -= rh; pg.drawRectangle({ x: M, y, width: W - 2 * M, height: rh, borderColor: rgb(0, 0, 0), borderWidth: 0.6 }); txt('Belum ada riwayat iuran.', 0, y + 5, { c: 1, s: 9 }); }
  const sumT = (m.tahunan || []).filter((r) => r.dialokasi).reduce((s, r) => s + r.tabungan, 0);
  const foot = (label, val, bd) => { y -= rh; pg.drawRectangle({ x: M, y, width: W - 2 * M, height: rh, borderColor: rgb(0, 0, 0), borderWidth: 0.6 }); txt(label, W - M - cols[4][1] - 5, y + 5, { r: 1, s: 9, f: bold }); txt(val, W - M - 5, y + 5, { r: 1, s: 9, f: bold }); };
  if (m.dicairkan) foot('Total tabungan ' + rp(sumT) + ' - pencairan', rp(m.dicairkan));
  foot('SALDO TABUNGAN', rp(m.saldo || 0));
  y -= 14; txt('* belum dialokasi. Per ' + tglCetak() + '. Tabungan = iuran terbayar - potongan pos non-tabungan.', M, y, { s: 7 });
  const sx = W - M - 130; let sy = 150;
  const cen = (t, yy, o) => { o = o || {}; const f = o.f || reg, s = o.s || 9, w = f.widthOfTextAtSize(latin(t), s); pg.drawText(latin(t), { x: sx + 65 - w / 2, y: yy, size: s, font: f }); };
  cen('Mojokerto, ' + tglCetak(), sy); cen('Mengetahui,', sy - 12); cen('Ketua DPK PPNI', sy - 24);
  if (d.ttd) { try { const im = /png/.test(d.ttd.slice(0, 20)) ? await doc.embedPng(dataUrlBytes(d.ttd)) : await doc.embedJpg(dataUrlBytes(d.ttd)); const sc = Math.min(110 / im.width, 44 / im.height); pg.drawImage(im, { x: sx + 65 - im.width * sc / 2, y: sy - 72, width: im.width * sc, height: im.height * sc }); } catch (e) { /* abaikan gambar rusak */ } }
  cen(d.ketua || '(.............................)', sy - 82, { f: bold });
  if (d.ketua) pg.drawLine({ start: { x: sx + 65 - bold.widthOfTextAtSize(latin(d.ketua), 9) / 2, y: sy - 84 }, end: { x: sx + 65 + bold.widthOfTextAtSize(latin(d.ketua), 9) / 2, y: sy - 84 }, thickness: 0.6 });
  return doc.save();
}
async function unduhZipPdf(d) {
  try { await Promise.all([loadScript('js/vendor/pdf-lib.min.js'), loadScript('js/vendor/jszip.min.js')]); } catch (e) { return toast(e.message, 'error'); }
  const logo = await logoKecil(), zip = new JSZip(), pakai = {};
  let i = 0;
  for (const m of d.rows) {
    const base = 'Laporan-Tabungan-' + latin(m.nama).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    pakai[base] = (pakai[base] || 0) + 1;
    zip.file(base + (pakai[base] > 1 ? '-' + (m.nira || pakai[base]) : '') + '.pdf', await pdfAnggota(PDFLib, m, d, logo));
    if (++i % 10 === 0) { toast('Membuat PDF ' + i + ' / ' + d.rows.length + '…'); await sleep(0); }
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Laporan-Tabungan-per-Anggota.zip'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(d.rows.length + ' PDF anggota diunduh dalam satu zip.');
}
