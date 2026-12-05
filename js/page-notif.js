'use strict';
/* ===== WHATSAPP & NOTIFIKASI (khusus Admin): Blast · Antrean & Riwayat · Konfigurasi ===== */
const NT = { tab: 'blast', cfg: null, aud: null, queue: null, blasts: null, run: null };
const NT_VAR = '{nama} {link} {org}';

function ntBadge(s) { return '<span class="badge ' + ({ Terkirim: 'ok', Gagal: 'bad', Antri: 'mute', Mengirim: 'info', Batal: 'mute', Berjalan: 'info', Selesai: 'ok', Dihentikan: 'warn' }[s] || 'mute') + '">' + esc(s) + '</span>'; }

/* ---------- Tab Blast ---------- */
function ntBlastHtml() {
  const a = NT.aud, r = a ? a.ringkas : null;
  return '<div class="split"><div class="stack"><div class="card"><h2 class="h-sm">' + ic('users', 'ic-sm') + ' 1. Pilih penerima</h2>' +
    '<div class="row wrap mt8" style="gap:8px"><select class="input" id="nb-seg" style="max-width:180px" aria-label="Segmen"><option value="">Semua segmen</option></select>' +
    '<select class="input" id="nb-st" style="max-width:180px" aria-label="Status WA"><option value="">Semua status WA</option><option value="Terdaftar">Terdaftar WA</option><option value="belum">Belum dicek</option></select>' +
    '<button class="btn soft" data-act="audr">' + ic('refresh', 'ic-sm') + 'Hitung</button></div>' +
    '<div class="mt12" id="nb-sum">' + (r ? ntSum(r) : '<span class="small muted">Memuat…</span>') + '</div>' +
    '<label class="row mt8" style="gap:8px"><input type="checkbox" id="nb-reg" checked> Lewati nomor yang terdeteksi tidak terdaftar WhatsApp</label></div>' +
    '<div class="card"><h2 class="h-sm">' + ic('send', 'ic-sm') + ' 2. Tulis pesan</h2>' +
    '<div class="field mt8"><label for="nb-j">Judul (internal)</label><input class="input" id="nb-j" maxlength="100" placeholder="mis. Undangan rapat anggota"></div>' +
    '<div class="field"><label for="nb-p">Isi pesan</label><textarea class="input" id="nb-p" rows="6" maxlength="1500" placeholder="Yth. {nama}, …"></textarea><div class="hint">Variabel: ' + NT_VAR + '. Nomor opt-out otomatis dilewati.</div></div>' +
    '<div class="grid g2" style="gap:12px"><div class="field"><label for="nb-b">Ukuran batch</label><select class="input" id="nb-b"><option>10</option><option selected>20</option><option>50</option></select></div>' +
    '<div class="field"><label for="nb-d">Jeda antar pesan (detik)</label><input class="input" id="nb-d" value="5" maxlength="7" placeholder="5 atau 3-8"></div></div>' +
    '<button class="btn dark block" data-act="blast">' + ic('wa') + 'Buat & jalankan blast</button></div></div>' +
    '<div class="stack"><div class="card"><div class="row-between"><h2 class="h-sm">Riwayat blast</h2><button class="btn ghost icon" data-act="blr" aria-label="Muat ulang">' + ic('refresh', 'ic-sm') + '</button></div><div class="mt8" id="nb-list">' + skeleton(2) + '</div></div></div></div>';
}
function ntSum(r) { return '<span class="badge ok">Valid ' + r.valid + '</span> <span class="badge mute">Terdaftar WA ' + r.terdaftarWA + '</span> <span class="badge ' + (r.tidakTerdaftarWA ? 'warn' : 'mute') + '">Tak terdaftar ' + r.tidakTerdaftarWA + '</span> <span class="badge mute">Opt-out ' + r.optOut + '</span> <span class="badge mute">Ganda ' + r.ganda + '</span> <span class="badge ' + (r.tidakValid ? 'bad' : 'mute') + '">Nomor tak valid ' + r.tidakValid + '</span>'; }
function ntBlastList(el) {
  const box = $('#nb-list', el); if (!box) return;
  const L = NT.blasts || [];
  box.innerHTML = L.length ? L.map((b) => '<div class="mrow"><div class="row-between"><div class="grow"><div class="name">' + esc(b.judul) + '</div><div class="sub">' + fmtDate(b.tanggal) + ' · ' + esc(b.oleh) + ' · batch ' + b.ukuran + ' · jeda ' + esc(b.jeda) + 's</div></div>' + ntBadge(b.status) + '</div>' +
    '<div class="progress mt8"><i style="width:' + b.persen + '%"></i></div><div class="small mt8">' + b.terkirim + ' terkirim · ' + b.gagal + ' gagal · ' + b.sisa + ' sisa dari ' + b.total + '</div>' +
    (b.status === 'Berjalan' ? '<div class="row mt8" style="gap:8px"><button class="btn soft sm" data-act="bgo" data-id="' + esc(b.id) + '">' + ic('send', 'ic-sm') + 'Kirim batch berikutnya</button><button class="btn ghost sm" data-act="bstop" data-id="' + esc(b.id) + '" style="color:var(--bad)">Hentikan</button></div>' : '') + '</div>').join('') : emptyState('wa', 'Belum ada blast.');
}
function ntLoadBlast(el, force) {
  api('waAudience', { segmen: $('#nb-seg', el) ? $('#nb-seg', el).value : '', statusWA: $('#nb-st', el) ? $('#nb-st', el).value : '' }).then((r) => {
    if (!r.success) return; NT.aud = r.data;
    const s = $('#nb-sum', el); if (s) s.innerHTML = ntSum(r.data.ringkas);
    const sg = $('#nb-seg', el); if (sg && sg.options.length <= 1) { const set = {}; r.data.rows.forEach((x) => { set[x.segmen] = 1; }); sg.innerHTML += Object.keys(set).map((x) => '<option>' + esc(x) + '</option>').join(''); }
  });
  api('waBlastList').then((r) => { if (r.success) { NT.blasts = r.data; ntBlastList(el); } });
}
/** Jalankan batch demi batch dari browser (selain trigger server) hingga selesai, dengan jeda sesuai pengaturan. */
async function ntRunBlast(el, id) {
  if (NT.run) return; NT.run = id;
  try {
    for (let i = 0; i < 400; i++) {
      const r = await api('waBlastProcess', { blastId: id });
      if (!r.success || !r.data.blast) break;
      const b = r.data.blast, k = (NT.blasts || []).findIndex((x) => x.id === id); if (k > -1) NT.blasts[k] = b; ntBlastList(el);
      if (b.status !== 'Berjalan') break;
      await sleep(1500);
    }
  } finally { NT.run = null; ntLoadBlast(el); }
}

/* ---------- Tab Antrean ---------- */
function ntQueueHtml() {
  return '<div class="card"><div class="row-between wrap" style="gap:8px"><h2 class="h-sm">' + ic('list', 'ic-sm') + ' Antrean & riwayat pengiriman</h2><div class="row wrap" style="gap:8px"><select class="input" id="nq-st" style="max-width:150px" aria-label="Status"><option value="">Semua</option><option>Antri</option><option>Terkirim</option><option>Gagal</option><option>Batal</option></select>' +
    '<button class="btn soft" data-act="qproc">' + ic('send', 'ic-sm') + 'Proses sekarang</button><button class="btn soft" data-act="qretry">' + ic('refresh', 'ic-sm') + 'Coba ulang yang gagal</button><button class="btn soft" data-act="qthn">' + ic('users', 'ic-sm') + 'Ringkasan tahunan</button></div></div>' +
    '<div class="mt12" id="nq-sum"></div><div class="mt12" id="nq-list">' + skeleton(2) + '</div></div>';
}
function ntLoadQueue(el) {
  api('notifQueue', { status: $('#nq-st', el) ? $('#nq-st', el).value : '' }).then((r) => {
    if (!r.success) { $('#nq-list', el).innerHTML = retryBox(r.message, 'retry'); return; }
    NT.queue = r.data; const q = r.data.ringkas;
    $('#nq-sum', el).innerHTML = '<span class="badge mute">Antri ' + q.Antri + '</span> <span class="badge info">Mengirim ' + q.Mengirim + '</span> <span class="badge ok">Terkirim ' + q.Terkirim + '</span> <span class="badge ' + (q.Gagal ? 'bad' : 'mute') + '">Gagal ' + q.Gagal + '</span>' + (r.data.emailKuota != null ? ' <span class="badge mute">Kuota email ' + r.data.emailKuota + '</span>' : '');
    $('#nq-list', el).innerHTML = r.data.rows.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Kanal</th><th>Penerima</th><th>Pesan</th><th>Status</th></tr></thead><tbody>' + r.data.rows.map((x) => '<tr><td style="white-space:nowrap">' + fmtDate(x.waktu) + '</td><td>' + esc(x.kanal) + '</td><td>' + esc(x.nama || '') + '<div class="small muted">' + esc(x.tujuan) + '</div></td><td class="small">' + esc(x.pesan) + '</td><td>' + ntBadge(x.status) + (x.respon && x.status !== 'Terkirim' ? '<div class="small muted">' + esc(x.respon) + '</div>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : emptyState('clock', 'Belum ada pesan.');
  });
}

/* ---------- Tab Konfigurasi ---------- */
function ntCfgHtml() {
  return '<div class="split"><div class="stack"><form class="card" id="nc-form" novalidate><h2 class="h-sm">' + ic('sliders', 'ic-sm') + ' Saklar & koneksi</h2><div id="nc-stat" class="small muted mt8">…</div>' +
    '<label class="row mt12" style="gap:8px"><input type="checkbox" id="nc-wa"> <b>Aktifkan WhatsApp otomatis</b></label>' +
    '<label class="row mt8" style="gap:8px"><input type="checkbox" id="nc-em"> <b>Aktifkan email otomatis</b></label>' +
    '<div class="field mt12"><label for="nc-tok">Token Fonnte</label><input class="input" id="nc-tok" type="password" autocomplete="off" placeholder="Kosongkan bila tidak diubah"><div class="hint">Disimpan di Script Properties (aman), tidak pernah ditampilkan kembali. Ketik <b>__HAPUS__</b> untuk menghapus.</div></div>' +
    '<div class="grid g2" style="gap:12px"><div class="field"><label for="nc-b">Ukuran batch bawaan</label><select class="input" id="nc-b"><option>10</option><option>20</option><option>50</option></select></div>' +
    '<div class="field"><label for="nc-j">Jeda (detik)</label><input class="input" id="nc-j" maxlength="7" placeholder="5 atau 3-8"></div>' +
    '<div class="field"><label for="nc-t">Ringkasan tahunan (BB-HH)</label><input class="input" id="nc-t" maxlength="5" placeholder="01-10"></div>' +
    '<div class="field"><label for="nc-n">Nama pengirim email</label><input class="input" id="nc-n" maxlength="80"></div></div>' +
    '<label class="row" style="gap:8px"><input type="checkbox" id="nc-dt"> Deteksi nomor WhatsApp otomatis (tiap 10 menit, di latar)</label>' +
    '<h3 class="h-sm mt16">Matriks event × kanal</h3><div id="nc-mx" class="mt8"></div>' +
    '<button class="btn dark block mt12" type="submit" data-act="csave">' + ic('check-circle') + 'Simpan konfigurasi</button></form></div>' +
    '<div class="stack"><div class="card"><h2 class="h-sm">' + ic('shield', 'ic-sm') + ' Uji koneksi</h2><div class="row wrap mt8" style="gap:8px"><button class="btn soft" data-act="cdev">' + ic('wa', 'ic-sm') + 'Cek perangkat Fonnte</button><button class="btn soft" data-act="ctes">' + ic('send', 'ic-sm') + 'Kirim WA tes</button><button class="btn soft" data-act="cmail">' + ic('send', 'ic-sm') + 'Kirim email tes</button></div><div class="small mt12" id="nc-dev"></div></div></div></div>';
}
function ntCfgFill(el) {
  const c = NT.cfg; if (!c) return;
  const set = (id, v, chk) => { const i = $(id, el); if (!i || document.activeElement === i) return; if (chk) i.checked = !!v; else i.value = v == null ? '' : v; };
  set('#nc-wa', c.waAktif, 1); set('#nc-em', c.emailAktif, 1); set('#nc-dt', c.deteksiOtomatis, 1);
  set('#nc-b', c.batchDefault); set('#nc-j', c.jeda); set('#nc-t', c.tahunanTgl); set('#nc-n', c.namaPengirim);
  $('#nc-stat', el).innerHTML = '<span class="badge ' + (c.tokenAda ? 'ok' : 'warn') + '">' + (c.tokenAda ? 'Token ' + esc(c.tokenMask) : 'Token belum diisi') + '</span> <span class="badge ' + (c.trigger ? 'ok' : 'warn') + '">' + (c.trigger ? 'Pekerja antrean aktif' : 'Pekerja belum dipasang') + '</span>' +
    (c.trigger ? '' : '<div class="mt8">Jalankan fungsi <b>pasangTrigger</b> sekali di editor Apps Script agar antrean terkirim otomatis tiap menit.</div>') +
    (c.urlApp ? '' : '<div class="mt8">Isi <b>Alamat aplikasi</b> di Pengaturan agar {link} laporan anggota terisi.</div>');
  $('#nc-mx', el).innerHTML = c.matriks.map((m) => '<div class="card" style="box-shadow:none;border:1px solid var(--stroke);margin-bottom:10px" data-ev="' + esc(m.kode) + '"><b>' + esc(m.label) + '</b>' +
    '<div class="row mt8" style="gap:16px"><label class="row" style="gap:6px"><input type="checkbox" data-k="wa"' + (m.wa ? ' checked' : '') + '> WhatsApp</label><label class="row" style="gap:6px"><input type="checkbox" data-k="email"' + (m.email ? ' checked' : '') + '> Email</label></div>' +
    '<div class="field mt8"><label>Subjek email</label><input class="input" data-k="subjek" maxlength="200" value="' + esc(m.subjek) + '"></div>' +
    '<div class="field"><label>Isi pesan</label><textarea class="input" data-k="pesan" rows="4" maxlength="1000">' + esc(m.pesan) + '</textarea></div>' +
    '<button class="btn ghost sm" type="button" data-act="cdef">Kembalikan bawaan</button></div>').join('');
}
function ntCfgLoad(el) { api('notifConfig').then((r) => { if (r.success) { NT.cfg = r.data; ntCfgFill(el); } else $('#nc-stat', el).textContent = r.message; }); }

function ntTab(el, tab) {
  NT.tab = tab;
  $$('[data-tab]', el).forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
  const box = $('#nt-body', el);
  if (tab === 'blast') { box.innerHTML = ntBlastHtml(); ntBlastList(el); ntLoadBlast(el); }
  else if (tab === 'antrean') { box.innerHTML = ntQueueHtml(); ntLoadQueue(el); }
  else { box.innerHTML = ntCfgHtml(); ntCfgLoad(el); }
}

registerPage('notif', {
  admin: true,
  template: () => '<div class="page-head"><div><h1 class="h-lg">WhatsApp & Notifikasi</h1><p class="muted">Blast, antrean pengiriman, dan konfigurasi Fonnte/email</p></div></div>' +
    '<div class="seg" role="tablist"><button role="tab" data-tab="blast" aria-selected="true">' + ic('wa', 'ic-sm') + 'Blast WhatsApp</button><button role="tab" data-tab="antrean" aria-selected="false">' + ic('list', 'ic-sm') + 'Antrean & Riwayat</button><button role="tab" data-tab="konfig" aria-selected="false">' + ic('sliders', 'ic-sm') + 'Konfigurasi</button></div>' +
    '<div class="mt12" id="nt-body"></div>',
  init(el) {
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act],[data-tab]'); if (!b) return;
      if (b.dataset.tab) return ntTab(el, b.dataset.tab);
      const a = b.dataset.act, busy = async (fn) => { b.disabled = true; try { return await fn(); } finally { b.disabled = false; } };
      if (a === 'retry') return ntLoadQueue(el);
      if (a === 'audr') return ntLoadBlast(el);
      if (a === 'blr') return ntLoadBlast(el);
      if (a === 'blast') {
        const judul = $('#nb-j', el).value.trim(), pesan = $('#nb-p', el).value.trim();
        if (!judul) return fieldErr($('#nb-j', el), 'Judul wajib diisi.'); if (!pesan) return fieldErr($('#nb-p', el), 'Isi pesan wajib diisi.');
        if (!NT.aud || !NT.aud.rows.length) return toast('Tidak ada penerima.', 'error');
        const pen = NT.aud.rows.filter((r) => r.valid && !r.ganda && !r.optOut).map((r) => ({ id: r.id }));
        if (!await confirmDlg('Kirim pesan ke <b>' + pen.length + '</b> penerima per batch ' + $('#nb-b', el).value + '?', { title: 'Mulai blast', okText: 'Ya, kirim' })) return;
        const r = await busy(() => api('waBlastCreate', { judul, pesan, ukuranBatch: Number($('#nb-b', el).value), jeda: $('#nb-d', el).value.trim() || '5', penerima: pen, hanyaTerdaftar: $('#nb-reg', el).checked, sasaran: ($('#nb-seg', el).value || 'Semua segmen') }));
        toast(r.message, r.success ? 'ok' : 'error'); if (r.success) { $('#nb-p', el).value = ''; $('#nb-j', el).value = ''; await ntLoadBlast(el); ntRunBlast(el, r.data.blastId); }
        return;
      }
      if (a === 'bgo') return ntRunBlast(el, b.dataset.id);
      if (a === 'bstop') { if (!await confirmDlg('Hentikan blast ini? Pesan yang belum terkirim dibatalkan.', { danger: true, okText: 'Ya, hentikan' })) return; const r = await api('waBlastStop', { blastId: b.dataset.id }); toast(r.message, r.success ? 'ok' : 'error'); return ntLoadBlast(el); }
      if (a === 'qproc') { const r = await busy(() => api('notifProcess')); toast(r.message, r.success ? 'ok' : 'error'); return ntLoadQueue(el); }
      if (a === 'qretry') { const r = await busy(() => api('notifRetry', {})); toast(r.message, r.success ? 'ok' : 'error'); return ntLoadQueue(el); }
      if (a === 'qthn') {
        const th = window.prompt('Kirim ringkasan tabungan untuk tahun berapa?', String(AppState.boot.tahun - 1)); if (!th) return;
        if (!await confirmDlg('Masukkan ringkasan tahun <b>' + esc(th) + '</b> ke antrean untuk semua anggota yang punya nomor/email?', { title: 'Ringkasan tahunan', okText: 'Ya, antrekan' })) return;
        const r = await busy(() => api('notifTahunan', { tahun: Number(th) })); toast(r.message, r.success ? 'ok' : 'error'); return ntLoadQueue(el);
      }
      if (a === 'cdef') { const card = b.closest('[data-ev]'), m = NT.cfg.matriks.find((x) => x.kode === card.dataset.ev); $('[data-k=subjek]', card).value = m.subjekDefault; $('[data-k=pesan]', card).value = m.pesanDefault; return; }
      if (a === 'cdev') { const r = await busy(() => api('waDevice')); $('#nc-dev', el).innerHTML = r.success ? 'Perangkat <b>' + esc(r.data.device) + '</b> — ' + esc(r.data.status) + (r.data.paket ? ' · paket ' + esc(r.data.paket) : '') + (r.data.kuota !== '' ? ' · kuota ' + esc(r.data.kuota) : '') : '<span class="neg">' + esc(r.message) + '</span>'; return; }
      if (a === 'ctes') { const n = window.prompt('Kirim WA tes ke nomor (mis. 0812…):'); if (!n) return; const r = await busy(() => api('waTest', { nomor: n })); return toast(r.message, r.success ? 'ok' : 'error'); }
      if (a === 'cmail') { const n = window.prompt('Kirim email tes ke alamat:'); if (!n) return; const r = await busy(() => api('emailTest', { email: n })); return toast(r.message, r.success ? 'ok' : 'error'); }
    });
    el.addEventListener('submit', async (e) => {
      e.preventDefault(); if (e.target.id !== 'nc-form') return;
      const mx = {}; $$('[data-ev]', el).forEach((c) => { mx[c.dataset.ev] = { wa: $('[data-k=wa]', c).checked, email: $('[data-k=email]', c).checked, subjek: $('[data-k=subjek]', c).value.trim(), pesan: $('[data-k=pesan]', c).value.trim() }; });
      const p = { waAktif: $('#nc-wa', el).checked, emailAktif: $('#nc-em', el).checked, token: $('#nc-tok', el).value.trim(), batchDefault: Number($('#nc-b', el).value), jeda: $('#nc-j', el).value.trim(), tahunanTgl: $('#nc-t', el).value.trim(), namaPengirim: $('#nc-n', el).value.trim(), deteksiOtomatis: $('#nc-dt', el).checked, matriks: mx };
      const b = $('[data-act=csave]', el), orig = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="spin"></span>';
      const r = await api('notifConfigSave', p); b.disabled = false; b.innerHTML = orig;
      toast(r.message, r.success ? 'ok' : 'error'); if (r.success) { $('#nc-tok', el).value = ''; ntCfgLoad(el); }
    });
    $('#view'); ntTab(el, 'blast');
  },
  show(el) { if (!isAdmin()) { el.innerHTML = '<div class="card">' + emptyState('lock', 'Halaman ini hanya untuk Admin.') + '</div>'; return; } if (NT.tab === 'blast') ntLoadBlast(el); else if (NT.tab === 'antrean') ntLoadQueue(el); }
});
