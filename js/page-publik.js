'use strict';
/* ===== Dokumen cetak laporan tabungan anggota + halaman publik (link anggota) ===== */

/** Bangun dokumen A4 laporan tabungan 1 anggota. d = {org, ketua, anggota:{nama,nira,status}, tahunan[], saldo, dicairkan, dicetak}. */
function docTabunganHtml(d) {
  const a = d.anggota || {}, rows = d.tahunan || [];
  const ketua = d.ketua || '';
  const tgl = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const body = rows.length ? rows.map((r) => '<tr><td>' + r.tahun + '</td><td class="r">' + r.bulan + '</td><td class="r">' + rp(r.terbayar) + '</td><td class="r">' + (r.dialokasi ? rp(r.potongan) : '–') + '</td><td class="r">' + (r.dialokasi ? rp(r.tabungan) : '–') + '</td><td>' + (r.dialokasi ? 'Dialokasi' : 'Belum dialokasi') + '</td></tr>').join('') : '<tr><td colspan="6" style="text-align:center">Belum ada riwayat iuran.</td></tr>';
  const sumT = rows.filter((r) => r.dialokasi).reduce((s, r) => s + r.tabungan, 0);
  return '<div class="pd-head"><div class="pd-logos"><img src="img/logo-rsud.png" alt=""><img src="img/logo-ppni.png" alt=""></div><div><div class="pd-org">' + esc(d.org || '') + '</div><div class="pd-sub">Dewan Pengurus Komisariat (DPK) PPNI — RSUD Soekandar</div></div></div>' +
    '<h1 class="pd-title">LAPORAN TABUNGAN ANGGOTA</h1>' +
    '<table class="pd-id"><tr><td>Nama</td><td>: <b>' + esc(a.nama || '') + '</b></td></tr><tr><td>NIRA</td><td>: ' + esc(a.nira || '-') + '</td></tr><tr><td>Status</td><td>: ' + esc(a.status || '') + '</td></tr><tr><td>Per tanggal</td><td>: ' + esc(tgl) + '</td></tr></table>' +
    '<table class="pd-tbl"><thead><tr><th>Tahun</th><th>Bulan terbayar</th><th>Iuran terbayar</th><th>Potongan pos</th><th>Tabungan tahun</th><th>Keterangan</th></tr></thead><tbody>' + body + '</tbody>' +
    '<tfoot><tr><td colspan="4" style="text-align:right">Total tabungan (dialokasi)</td><td class="r">' + rp(sumT) + '</td><td></td></tr>' +
    '<tr><td colspan="4" style="text-align:right">Dikurangi pencairan</td><td class="r">' + rp(d.dicairkan || 0) + '</td><td></td></tr>' +
    '<tr class="pd-sal"><td colspan="4" style="text-align:right">SALDO TABUNGAN</td><td class="r">' + rp(d.saldo || 0) + '</td><td></td></tr></tfoot></table>' +
    '<p class="pd-note">Tabungan tahun = iuran terbayar − potongan pos non-tabungan (Kegiatan, Sosial, dll). Tahun yang belum dialokasikan belum ikut dihitung dalam saldo.</p>' +
    '<div class="pd-sign"><div><div>Anggota,</div><div class="pd-gap"></div><div class="pd-name">' + esc(a.nama || '') + '</div></div><div><div>Mengetahui,<br>Ketua DPK PPNI</div><div class="pd-gap"></div><div class="pd-name">' + esc(ketua || '(.............................)') + '</div></div></div>';
}

/** Cetak dokumen HTML tersendiri (menyembunyikan seluruh aplikasi saat mencetak). */
function printDocument(html, title) {
  let root = document.getElementById('print-root');
  if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  root.className = 'print-doc'; root.innerHTML = html;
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
    (d.tahunan.length ? d.tahunan.map((r) => '<tr><td><b>' + r.tahun + '</b><div class="small muted">' + r.bulan + ' bulan</div></td><td class="r num">' + rp(r.terbayar) + '</td><td class="r num">' + (r.dialokasi ? rp(r.potongan) : '–') + '</td><td class="r num ' + (r.dialokasi && r.tabungan < 0 ? 'neg' : '') + '">' + (r.dialokasi ? rp(r.tabungan) : '<span class="small muted">belum dialokasi</span>') + '</td></tr>').join('') : '<tr><td colspan="4" class="c muted">Belum ada riwayat iuran.</td></tr>') + '</tbody></table></div>' +
    '<div class="row-between mt16"><h2 class="h-sm">Iuran bulanan</h2><select class="input" id="pub-th" style="width:auto" aria-label="Tahun">' + years.map((y) => '<option' + (y === PUB.tahun ? ' selected' : '') + '>' + y + '</option>').join('') + '</select></div>' +
    '<div class="pub-bln mt8">' + d.bulanan.map((b) => '<div class="pub-b"><span>' + esc(b.bulan.slice(0, 3)) + '</span><span class="badge ' + (stClass[b.status] || 'mute') + '">' + (b.status === '-' ? '–' : esc(b.status)) + '</span></div>').join('') + '</div>' +
    '<div class="row mt16 noprint" style="gap:10px"><button class="btn soft grow" id="pub-print">' + ic('printer', 'ic-sm') + 'Cetak / Simpan PDF</button></div>' +
    '<p class="small muted mt16">Halaman ini hanya menampilkan data Anda sendiri dan bersifat hanya-lihat. Jangan bagikan link ini kepada orang lain. Data per ' + esc(d.dicetak) + '.</p></div></div>';
  $('#pub-th').onchange = (e) => { PUB.tahun = Number(e.target.value); loadPublic(); };
  $('#pub-print').onclick = () => printDocument(docTabunganHtml(d), 'Laporan Tabungan - ' + a.nama);
}
