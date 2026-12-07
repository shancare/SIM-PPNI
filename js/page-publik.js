'use strict';
/* ===== Dokumen cetak laporan tabungan anggota + halaman publik (link anggota) ===== */

/** Bangun dokumen A4 laporan tabungan 1 anggota. d = {org, ketua, anggota:{nama,nira,status}, tahunan[], saldo, dicairkan, dicetak}. */
/** Kop surat resmi DPK (logo PPNI, 3 baris judul, alamat sekretariat, email, garis ganda). */
function kopHtml(d) {
  const st = (typeof AppState !== 'undefined' && AppState.boot && AppState.boot.settings) || {};
  const alamat = d.alamat || st.KOP_ALAMAT || '', email = d.email || st.KOP_EMAIL || '';
  return '<div class="kop"><img src="img/logo-ppni.png" alt=""><div class="kop-t"><div class="k1">DEWAN PENGURUS KOMISARIAT</div><div class="k1">PERSATUAN PERAWAT NASIONAL INDONESIA (PPNI)</div><div class="k2">RSUD PROF DR SOEKANDAR</div>' +
    (alamat ? '<div class="k3">' + esc(alamat) + '</div>' : '') + (email ? '<div class="k3">Email: <span class="k-mail">' + esc(email) + '</span></div>' : '') + '</div></div>';
}
const trTahunan = (r) => '<tr><td>' + r.tahun + (r.awal ? ' · saldo awal' : '') + '</td><td class="r">' + (r.awal ? '–' : r.bulan) + '</td><td class="r">' + rp(r.terbayar) + '</td><td class="r">' + (r.dialokasi ? rp(r.potongan) : '–') + '</td><td class="r">' + (r.dialokasi ? rp(r.tabungan) : '–') + '</td><td>' + (r.dialokasi ? 'Dialokasi' : 'Belum dialokasi') + '</td></tr>';
const tglCetak = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const ttdGap = (ttd) => ttd ? '<div class="pd-gap"><img class="ttd" src="' + ttd + '" alt=""></div>' : '<div class="pd-gap"></div>';
const signKetua = (ketua, ttd) => '<div class="pd-sign one"><div><div>Mojokerto, ' + esc(tglCetak()) + '<br>Mengetahui,<br>Ketua DPK PPNI</div>' + ttdGap(ttd) + '<div class="pd-name">' + esc(ketua || '(.............................)') + '</div></div></div>';

/** Laporan rekap (semua jenis) untuk cetak/PDF dengan kop surat. */
function docRekapHtml(d) {
  const cell = (c, v) => c.t === 'rp' ? rp(v) : esc(v == null ? '' : v);
  const body = d.sections.map((s) => {
    const cls = (c) => (c.t === 'rp' || c.t === 'int') ? ' class="r"' : '';
    return (s.title ? '<h3 class="pd-h3">' + esc(s.title) + '</h3>' : '') + '<table class="pd-tbl pd-sm"><thead><tr>' + s.columns.map((c) => '<th' + cls(c) + '>' + esc(c.k) + '</th>').join('') + '</tr></thead><tbody>' +
      s.rows.map((r) => '<tr>' + s.columns.map((c, i) => '<td' + cls(c) + '>' + cell(c, r[i]) + '</td>').join('') + '</tr>').join('') + '</tbody>' +
      (s.footer ? '<tfoot><tr>' + s.columns.map((c, i) => '<td' + cls(c) + '><b>' + cell(c, s.footer[i]) + '</b></td>').join('') + '</tr></tfoot>' : '') + '</table>';
  }).join('');
  return kopHtml(d) + '<h1 class="pd-title">' + esc((d.judul || '').toUpperCase()) + '</h1>' + (d.catatan ? '<p class="pd-note">' + esc(d.catatan) + '</p>' : '') + body +
    '<p class="pd-note">Dicetak ' + esc(d.dicetak || '') + ' oleh ' + esc(d.oleh || '') + '</p>' + signKetua(d.ketua, d.ttd);
}

/** Ringkas riwayat bila lebih dari `maks` baris: tahun tertua digabung jadi satu baris agar kotak tetap muat. */
function ringkasTahun(rows, maks) {
  if (rows.length <= maks) return rows;
  const lama = rows.slice(0, rows.length - (maks - 1)), sisa = rows.slice(rows.length - (maks - 1));
  const sum = (k) => lama.reduce((s, r) => s + (r.dialokasi ? (r[k] || 0) : k === 'terbayar' ? r[k] : 0), 0);
  return [{ tahun: lama[0].tahun + '–' + lama[lama.length - 1].tahun, bulan: lama.reduce((s, r) => s + r.bulan, 0), terbayar: sum('terbayar'), potongan: sum('potongan'), tabungan: sum('tabungan'), dialokasi: lama.every((r) => r.dialokasi) }].concat(sisa);
}

/** Laporan tabungan banyak anggota: grid 2×2 (4 anggota per halaman A4), tiap kotak lengkap dengan kop & tanda tangan Ketua. */
function docDetailHtml(d) {
  const kopMini = () => { const st = (typeof AppState !== 'undefined' && AppState.boot && AppState.boot.settings) || {}, al = d.alamat || st.KOP_ALAMAT || '', em = d.email || st.KOP_EMAIL || '';
    return '<div class="kop kop-s"><img src="img/logo-ppni.png" alt=""><div class="kop-t"><div class="k1">DEWAN PENGURUS KOMISARIAT<br>PERSATUAN PERAWAT NASIONAL INDONESIA (PPNI)</div><div class="k2">RSUD PROF DR SOEKANDAR</div><div class="k3">' + esc(al) + (em ? ' · Email: <span class="k-mail">' + esc(em) + '</span>' : '') + '</div></div></div>'; };
  const sel = (m) => {
    const rows = ringkasTahun(m.tahunan || [], 11), sumT = (m.tahunan || []).filter((r) => r.dialokasi).reduce((s, r) => s + r.tabungan, 0);
    return '<section class="pd-cell">' + kopMini() + '<div class="c-ttl">LAPORAN TABUNGAN ANGGOTA</div><div class="c-id"><b>' + esc(m.nama) + '</b><span>NIRA ' + esc(m.nira || '-') + ' · ' + esc(m.status || '') + '</span></div>' +
      '<table class="pd-tbl pd-xs"><thead><tr><th>Tahun</th><th>Bln</th><th>Iuran</th><th>Potongan</th><th>Tabungan</th></tr></thead><tbody>' +
      (rows.length ? rows.map((r) => '<tr><td>' + r.tahun + (r.awal ? ' · saldo awal' : r.dialokasi ? '' : '*') + '</td><td class="r">' + (r.awal ? '–' : r.bulan) + '</td><td class="r">' + rp(r.terbayar) + '</td><td class="r">' + (r.dialokasi ? rp(r.potongan) : '–') + '</td><td class="r">' + (r.dialokasi ? rp(r.tabungan) : '–') + '</td></tr>').join('') : '<tr><td colspan="5" style="text-align:center">Belum ada riwayat iuran.</td></tr>') +
      '</tbody><tfoot>' + (m.dicairkan ? '<tr><td colspan="4" class="r">Total tabungan ' + rp(sumT) + ' − pencairan</td><td class="r">' + rp(m.dicairkan) + '</td></tr>' : '') + '<tr><td colspan="4" class="r">SALDO TABUNGAN</td><td class="r">' + rp(m.saldo || 0) + '</td></tr></tfoot></table>' +
      '<div class="c-note">* belum dialokasi · per ' + esc(tglCetak()) + '</div>' +
      '<div class="c-sign"><div>Mojokerto, ' + esc(tglCetak()) + '<br>Mengetahui, Ketua DPK PPNI</div><div class="c-gap">' + (d.ttd ? '<img class="ttd" src="' + d.ttd + '" alt="">' : '') + '</div><div class="c-nm">' + esc(d.ketua || '(.............................)') + '</div></div></section>';
  };
  const hal = []; for (let i = 0; i < d.rows.length; i += 4) hal.push(d.rows.slice(i, i + 4));
  return hal.map((g) => '<div class="pd-grid">' + g.map(sel).join('') + '</div>').join('') || kopHtml(d) + '<p>Tidak ada anggota.</p>';
}

function docTabunganHtml(d) {
  const a = d.anggota || {}, rows = d.tahunan || [];
  const ketua = d.ketua || '';
  const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const body = rows.length ? rows.map((r) => '<tr><td>' + r.tahun + (r.awal ? ' · saldo awal' : '') + '</td><td class="r">' + (r.awal ? '–' : r.bulan) + '</td><td class="r">' + rp(r.terbayar) + '</td><td class="r">' + (r.dialokasi ? rp(r.potongan) : '–') + '</td><td class="r">' + (r.dialokasi ? rp(r.tabungan) : '–') + '</td><td>' + (r.dialokasi ? 'Dialokasi' : 'Belum dialokasi') + '</td></tr>').join('') : '<tr><td colspan="6" style="text-align:center">Belum ada riwayat iuran.</td></tr>';
  const sumT = rows.filter((r) => r.dialokasi).reduce((s, r) => s + r.tabungan, 0);
  return kopHtml(d)+
    '<h1 class="pd-title">LAPORAN TABUNGAN ANGGOTA</h1>' +
    '<table class="pd-id"><tr><td>Nama</td><td>: <b>' + esc(a.nama || '') + '</b></td></tr><tr><td>NIRA</td><td>: ' + esc(a.nira || '-') + '</td></tr><tr><td>Status</td><td>: ' + esc(a.status || '') + '</td></tr><tr><td>Per tanggal</td><td>: ' + esc(tgl) + '</td></tr></table>' +
    '<table class="pd-tbl"><thead><tr><th>Tahun</th><th>Bulan terbayar</th><th>Iuran terbayar</th><th>Potongan pos</th><th>Tabungan tahun</th><th>Keterangan</th></tr></thead><tbody>' + body + '</tbody>' +
    '<tfoot><tr><td colspan="4" style="text-align:right">Total tabungan (dialokasi)</td><td class="r">' + rp(sumT) + '</td><td></td></tr>' +
    '<tr><td colspan="4" style="text-align:right">Dikurangi pencairan</td><td class="r">' + rp(d.dicairkan || 0) + '</td><td></td></tr>' +
    '<tr class="pd-sal"><td colspan="4" style="text-align:right">SALDO TABUNGAN</td><td class="r">' + rp(d.saldo || 0) + '</td><td></td></tr></tfoot></table>' +
    '<p class="pd-note">Tabungan tahun = iuran terbayar − potongan pos non-tabungan (Kegiatan, Sosial, dll). Tahun yang belum dialokasikan belum ikut dihitung dalam saldo.</p>' +
    '<div class="pd-sign"><div><div>Anggota,</div><div class="pd-gap"></div><div class="pd-name">' + esc(a.nama || '') + '</div></div><div><div>Mengetahui,<br>Ketua DPK PPNI</div>' + ttdGap(d.ttd) + '<div class="pd-name">' + esc(ketua || '(.............................)') + '</div></div></div>';
}

/** Cetak dokumen HTML tersendiri (menyembunyikan seluruh aplikasi saat mencetak). */
function printDocument(html, title, mode) {
  let root = document.getElementById('print-root');
  if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  root.className = 'print-doc' + (mode === 'grid' ? ' gridmode' : mode ? ' land' : ''); root.innerHTML = html;
  const old = document.title; if (title) document.title = title;
  document.body.classList.add('print-mode');
  const done = () => { document.body.classList.remove('print-mode'); document.title = old; root.innerHTML = ''; removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  setTimeout(() => window.print(), 150);
}

/** URL link laporan anggota: pakai URL_APP bila diisi, kalau tidak alamat halaman ini. */
function linkLaporanUrl(token, serverUrl) {
  if (serverUrl) return serverUrl;
  return location.origin + location.pathname + '#/lapor/' + token;
}
async function salinLink(url) {
  try { await navigator.clipboard.writeText(url); toast('Link laporan disalin.'); }
  catch (e) { window.prompt('Salin link berikut:', url); }
}

/* ---------- Halaman publik: #/lapor/<token> ---------- */
const PUB = { token: '', tahun: null, data: null };
function isPublicRoute() { return /^#\/lapor\/[^/]+/.test(location.hash); }
function publicToken() { return decodeURIComponent((location.hash.match(/^#\/lapor\/([^/?]+)/) || [])[1] || ''); }

async function showPublicLapor() {
  PUB.token = publicToken();
  appEl().innerHTML = '<div class="pub"><div class="pub-card"><div class="skel sk-card"></div></div></div>';
  await loadPublic();
}
async function loadPublic() {
  const res = await api('laporanAnggota', { token: PUB.token, tahun: PUB.tahun || undefined });
  if (!res.success) {
    appEl().innerHTML = '<div class="pub"><div class="pub-card c"><h1 class="h-md">Link tidak dapat dibuka</h1><p class="muted mt8">' + esc(res.message) + '</p>' + (res.network ? '<button class="btn dark mt16" id="pub-retry">Coba lagi</button>' : '') + '</div></div>';
    const b = $('#pub-retry'); if (b) b.onclick = showPublicLapor; return;
  }
  PUB.data = res.data; PUB.tahun = res.data.tahun; renderPublic();
}
function renderPublic() {
  const d = PUB.data, a = d.anggota;
  const years = Array.from(new Set((d.tahunan || []).map((r) => r.tahun).concat([d.tahun]))).sort((x, y) => y - x);
  const stClass = { Berhasil: 'ok', 'Lunas Manual': 'info', Gagal: 'bad', Pending: 'warn' };
  document.title = 'Laporan Tabungan — ' + a.nama;
  appEl().innerHTML = '<div class="pub"><div class="pub-card">' +
    '<div class="lockup lk-login"><div class="logos"><img src="img/logo-rsud.png" alt="" width="40" height="40"><img src="img/logo-ppni.png" alt="Logo PPNI" width="40" height="40"></div><div class="lk-txt"><small>Dewan Pengurus Komisariat (DPK) PPNI</small><strong>RSUD SOEKANDAR</strong></div></div>' +
    '<div class="pub-who"><div class="micro">Laporan Tabungan Anggota</div><h1 class="h-md">' + esc(a.nama) + '</h1><div class="small muted">NIRA ' + esc(a.nira || '-') + ' · ' + esc(a.status) + '</div></div>' +
    '<div class="banner"><div class="micro" style="color:#a1bbff">Saldo tabungan Anda</div><div class="pub-saldo num">' + rp(d.saldo) + '</div><div class="small" style="opacity:.85">Pencairan sebelumnya: ' + rp(d.dicairkan) + '</div></div>' +
    '<h2 class="h-sm mt16">Riwayat per tahun</h2><div class="tbl-wrap mt8"><table class="tbl"><thead><tr><th>Tahun</th><th class="r">Iuran</th><th class="r">Potongan pos</th><th class="r">Tabungan</th></tr></thead><tbody>' +
    (d.tahunan.length ? d.tahunan.map((r) => '<tr><td><b>' + r.tahun + '</b><div class="small muted">' + (r.awal ? 'saldo awal' : r.bulan + ' bulan') + '</div></td><td class="r num">' + rp(r.terbayar) + '</td><td class="r num">' + (r.dialokasi ? rp(r.potongan) : '–') + '</td><td class="r num ' + (r.dialokasi && r.tabungan < 0 ? 'neg' : '') + '">' + (r.dialokasi ? rp(r.tabungan) : '<span class="small muted">belum dialokasi</span>') + '</td></tr>').join('') : '<tr><td colspan="4" class="c muted">Belum ada riwayat iuran.</td></tr>') + '</tbody></table></div>' +
    '<div class="row-between mt16"><h2 class="h-sm">Iuran bulanan</h2><select class="input" id="pub-th" style="width:auto" aria-label="Tahun">' + years.map((y) => '<option' + (y === PUB.tahun ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></div>' +
    '<div class="pub-bln mt8">' + d.bulanan.map((b) => '<div class="pub-b"><span>' + esc(b.bulan.slice(0, 3)) + '</span><span class="badge ' + (stClass[b.status] || 'mute') + '">' + (b.status === '-' ? '–' : esc(b.status)) + '</span></div>').join('') + '</div>' +
    '<div class="row mt16 noprint" style="gap:10px"><button class="btn soft grow" id="pub-print">' + ic('printer', 'ic-sm') + 'Cetak / Simpan PDF</button></div>' +
    '<p class="small muted mt16">Halaman ini hanya menampilkan data Anda sendiri dan bersifat hanya-lihat. Jangan bagikan link ini kepada orang lain. Data per ' + esc(d.dicetak) + '.</p></div></div>';
  $('#pub-th').onchange = (e) => { PUB.tahun = Number(e.target.value); loadPublic(); };
  $('#pub-print').onclick = () => printDocument(docTabunganHtml(d), 'Laporan Tabungan - ' + a.nama);
}
