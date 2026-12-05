'use strict';
/* ===== PENGATURAN (khusus Admin): pengaturan umum, pengguna, log ===== */
const PG = { users: null, logs: null };

function userDialog(u) {
  u = u || null;
  const d = openDialog({
    title: u ? 'Ubah Pengguna' : 'Tambah Pengguna', sub: u ? 'Kosongkan sandi bila tidak ingin mengubahnya.' : 'Berikan username dan sandi awal kepada pengurus.',
    body: '<div class="field"><label for="u-em">Username *</label><input class="input" id="u-em" name="username" autocomplete="off" autocapitalize="none" value="' + esc(u ? u.email : '') + '"' + (u ? ' readonly' : '') + ' placeholder="mis. bendahara"><div class="hint">Huruf kecil, angka, titik, strip atau garis bawah (3-60 karakter).</div></div>' +
      '<div class="field"><label for="u-pw">' + (u ? 'Sandi baru (opsional)' : 'Sandi awal *') + '</label><input class="input" id="u-pw" name="password" type="text" autocomplete="off" placeholder="minimal 8 karakter"><div class="hint">Disimpan terenkripsi (hash); tidak dapat dilihat kembali.</div></div>' +
      '<div class="field"><label for="u-nm">Nama *</label><input class="input" id="u-nm" name="nama" maxlength="80" value="' + esc(u ? u.nama : '') + '"></div>' +
      '<div class="grid g2" style="gap:12px"><div class="field"><label for="u-pr">Peran</label><select class="input" id="u-pr" name="peran"><option>Pengurus</option><option' + (u && u.peran === 'Admin' ? ' selected' : '') + '>Admin</option></select></div>' +
      '<div class="field"><label for="u-st">Status</label><select class="input" id="u-st" name="status"><option>Aktif</option><option' + (u && u.status === 'Nonaktif' ? ' selected' : '') + '>Nonaktif</option></select></div></div>' +
      '<p class="small muted">Admin dapat mengubah pengaturan, pos, alokasi dan pencairan. Pengurus dapat mengelola iuran, anggota, dan mencatat pengeluaran.</p>',
    footer: '<button class="btn soft" data-act="close">Batal</button><button class="btn dark" data-act="save">' + ic('check-circle') + 'Simpan</button>', footRow: true,
    actions: {
      save: async (e, c) => {
        const v = formVals(c.body);
        v.username = (v.username || '').trim().toLowerCase();
        if (!/^[a-z0-9._@-]{3,60}$/.test(v.username)) return fieldErr($('#u-em', c.el), 'Username 3-60 karakter: huruf kecil, angka, . - _');
        if ((!u && !v.password) || (v.password && v.password.length < 8)) return fieldErr($('#u-pw', c.el), 'Sandi minimal 8 karakter.');
        if (!(v.nama || '').trim()) return fieldErr($('#u-nm', c.el), 'Nama wajib diisi.');
        const r = await api('userSave', v); if (!r.success) return toast(r.message, 'error');
        toast('Pengguna disimpan.'); c.close(); PG.users = null; Store.del(userKey('users')); Pages.pengaturan.show($('.page[data-page="pengaturan"]'), null, { force: true });
      }
    }
  });
}

function renderUsers(el) {
  const us = PG.users || [];
  $('#pg-users', el).innerHTML = us.length ? us.map((u) => '<div class="mrow ' + (u.status === 'Aktif' ? 'st-ok' : 'st-pending') + '"><div class="row-between"><div class="grow"><div class="name">' + esc(u.nama || u.email) + '</div><div class="sub">' + esc(u.email) + '</div><div style="margin-top:6px"><span class="badge ' + (u.peran === 'Admin' ? 'info' : 'mute') + '">' + esc(u.peran) + '</span> <span class="badge ' + (u.status === 'Aktif' ? 'ok' : 'mute') + '">' + esc(u.status) + '</span></div></div><button class="btn ghost icon" data-act="edituser" data-em="' + esc(u.email) + '" aria-label="Ubah ' + esc(u.nama || u.email) + '">' + ic('edit', 'ic-sm') + '</button></div></div>').join('') : emptyState('users', 'Belum ada pengguna.');
}
function renderLogs(el) {
  const ls = PG.logs || [];
  $('#pg-logs', el).innerHTML = ls.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Detail</th></tr></thead><tbody>' + ls.slice(0, 60).map((l) => '<tr><td class="num" style="white-space:nowrap">' + fmtDate(l.waktu) + '</td><td>' + esc(l.email) + '</td><td><span class="badge info">' + esc((typeof AKSI_LABEL !== 'undefined' && AKSI_LABEL[l.aksi]) || l.aksi) + '</span></td><td>' + esc(l.detail) + '</td></tr>').join('') + '</tbody></table></div>' : emptyState('clock', 'Belum ada aktivitas.');
}
function fillSettings(el) {
  const s = AppState.boot.settings;
  $$('#pg-form [name], #wa-form [name]', el).forEach((i) => { if (document.activeElement === i) return; i.value = i.name === 'NOMINAL_IURAN' ? Number(s[i.name] || 0).toLocaleString('id-ID') : (s[i.name] == null ? '' : s[i.name]); });
}

registerPage('pengaturan', {
  admin: true,
  template: () => '<div class="page-head"><div><h1 class="h-lg">Pengaturan</h1><p class="muted">Pengaturan umum, pengguna, dan log aktivitas</p></div></div>' +
    '<div class="split"><div class="stack">' +
    '<form class="card" id="pg-form" novalidate><h2 class="h-sm">' + ic('sliders', 'ic-sm') + ' Pengaturan Umum</h2>' +
    '<div class="field mt12"><label for="s-org">Nama organisasi</label><input class="input" id="s-org" name="NAMA_ORG" maxlength="120"></div>' +
    '<div class="grid g2" style="gap:12px"><div class="field"><label for="s-nom">Iuran per bulan (Rp)</label><input class="input" id="s-nom" name="NOMINAL_IURAN" data-rupiah inputmode="numeric"></div>' +
    '<div class="field"><label for="s-th">Tahun anggaran aktif</label><input class="input" id="s-th" name="TAHUN_AKTIF" inputmode="numeric" maxlength="4"></div></div>' +
    '<div class="grid g2" style="gap:12px"><div class="field"><label for="s-bk">Bank auto debit</label><input class="input" id="s-bk" name="BANK_NAMA" maxlength="60"></div>' +
    '<div class="field"><label for="s-tg">Tanggal auto debit</label><input class="input" id="s-tg" name="TGL_AUTODEBIT" inputmode="numeric" maxlength="2"></div></div>' +
    '<div class="field"><label for="s-bl">Pengeluaran melebihi saldo pos</label><select class="input" id="s-bl" name="BLOKIR_SALDO"><option value="tidak">Beri peringatan saja</option><option value="ya">Tolak (blokir)</option></select></div>' +
    '<div class="grid g2" style="gap:12px"><div class="field"><label for="s-kt">Nama Ketua (tanda tangan cetakan)</label><input class="input" id="s-kt" name="NAMA_KETUA" maxlength="100" placeholder="Ns. ..., S.Kep"></div>' +
    '<div class="field"><label for="s-url">Alamat aplikasi (untuk link anggota)</label><input class="input" id="s-url" name="URL_APP" maxlength="200" inputmode="url" placeholder="https://nama.github.io/sim-iuran/"></div></div>' +
    '<div class="field"><label for="s-wa">Template pesan WhatsApp</label><textarea class="input" id="s-wa" name="TEMPLATE_WA" rows="5" maxlength="1000"></textarea><div class="hint">Variabel: {nama} {bulan} {nominal} {alasan}</div></div>' +
    '<button class="btn dark block" type="submit" data-act="savesettings">' + ic('check-circle') + 'Simpan Pengaturan</button></form>' +
    '<form class="card" id="wa-form" novalidate><h2 class="h-sm">' + ic('wa', 'ic-sm') + ' WhatsApp Otomatis (Fonnte)</h2><div id="wa-stat" class="mt8 small muted">' + '…' + '</div>' +
    '<div class="field mt12"><label for="w-tok">Token Fonnte</label><div class="row" style="gap:8px"><input class="input grow" id="w-tok" type="password" autocomplete="off" placeholder="Tempel token, lalu Simpan token"><button class="btn soft" type="button" data-act="wtok">Simpan token</button></div><div class="hint">Disimpan di Script Properties (aman), tidak pernah ditampilkan kembali. Dapatkan di fonnte.com setelah menghubungkan nomor WA pengurus.</div></div>' +
    '<div class="grid g2" style="gap:12px"><div class="field"><label for="w-t">Iuran terpotong (tiap impor bank)</label><select class="input" id="w-t" name="WA_TERPOTONG"><option value="tidak">Nonaktif</option><option value="ya">Kirim otomatis</option></select></div>' +
    '<div class="field"><label for="w-g">Auto debit gagal (tiap impor bank)</label><select class="input" id="w-g" name="WA_GAGAL"><option value="tidak">Nonaktif</option><option value="ya">Kirim otomatis</option></select></div>' +
    '<div class="field"><label for="w-y">Ringkasan tahunan</label><select class="input" id="w-y" name="WA_TAHUNAN"><option value="tidak">Nonaktif</option><option value="ya">Kirim otomatis</option></select></div>' +
    '<div class="field"><label for="w-yt">Tanggal kirim tahunan (BB-HH)</label><input class="input" id="w-yt" name="WA_TAHUNAN_TGL" maxlength="5" placeholder="01-10"></div></div>' +
    '<div class="field"><label for="w-tp1">Pesan iuran terpotong</label><textarea class="input" id="w-tp1" name="TPL_WA_TERPOTONG" rows="3" maxlength="800"></textarea><div class="hint">Variabel: {nama} {bulan} {nominal} {org} {link}</div></div>' +
    '<div class="field"><label for="w-tp2">Pesan auto debit gagal</label><textarea class="input" id="w-tp2" name="TPL_WA_GAGAL" rows="3" maxlength="800"></textarea><div class="hint">Variabel: {nama} {bulan} {nominal} {alasan} {org} {link}</div></div>' +
    '<div class="field"><label for="w-tp3">Pesan ringkasan tahunan</label><textarea class="input" id="w-tp3" name="TPL_WA_TAHUNAN" rows="4" maxlength="800"></textarea><div class="hint">Variabel: {nama} {tahun} {iuran} {potongan} {tabungan} {saldo} {org} {link}</div></div>' +
    '<button class="btn dark block" type="submit" data-act="savewa">' + ic('check-circle') + 'Simpan Pengaturan WA</button>' +
    '<div class="row wrap mt12" style="gap:8px"><button class="btn soft" type="button" data-act="wtes">' + ic('send', 'ic-sm') + 'Kirim tes</button><button class="btn soft" type="button" data-act="wproses">' + ic('refresh', 'ic-sm') + 'Proses antrean sekarang</button><button class="btn soft" type="button" data-act="wblast">' + ic('users', 'ic-sm') + 'Blast tahunan sekarang</button></div></form>' +
    '<div class="card"><div class="row-between"><h2 class="h-sm">' + ic('clock', 'ic-sm') + ' Log Aktivitas</h2><button class="btn ghost icon" data-act="reloadlog" aria-label="Muat ulang log">' + ic('refresh', 'ic-sm') + '</button></div><div class="mt12" id="pg-logs">' + skeleton(1) + '</div></div></div>' +
    '<div class="stack"><div class="card"><div class="row-between"><h2 class="h-sm">' + ic('users', 'ic-sm') + ' Pengguna Aplikasi</h2><button class="btn soft" data-act="adduser">' + ic('user-plus', 'ic-sm') + 'Tambah</button></div><p class="small muted">Maksimal dipakai oleh pengurus; 260 anggota hanya berupa data.</p><div class="mt12" id="pg-users">' + skeleton(2) + '</div></div>' +
    '<button class="btn danger block" data-act="logout">' + ic('logout') + 'Keluar</button></div></div>',
  init(el) {
    bindRupiah(el);
    $('#pg-form', el).addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = formVals($('#pg-form', el)); v.NOMINAL_IURAN = String(parseRupiah(v.NOMINAL_IURAN));
      if (!(Number(v.NOMINAL_IURAN) > 0)) return fieldErr($('#s-nom', el), 'Nominal harus lebih dari 0.');
      if (!/^\d{4}$/.test(v.TAHUN_AKTIF || '')) return fieldErr($('#s-th', el), 'Isi tahun 4 digit.');
      const b = $('[data-act=savesettings]', el), orig = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="spin"></span>';
      const r = await api('settingsSave', { settings: v });
      b.disabled = false; b.innerHTML = orig;
      if (!r.success) return toast(r.message, 'error');
      Object.assign(AppState.boot.settings, r.data.settings);
      const bt = await api('bootstrap'); if (bt.success) loadBoot(bt.data);
      invalidateCache(); const on = $('#org-name'); if (on) on.textContent = AppState.boot.settings.NAMA_ORG;
      toast('Pengaturan disimpan.'); fillSettings(el);
    });
    $('#wa-form', el).addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = formVals($('#wa-form', el)); delete v['']; delete v.undefined;
      const keys = ['WA_TERPOTONG', 'WA_GAGAL', 'WA_TAHUNAN', 'WA_TAHUNAN_TGL', 'TPL_WA_TERPOTONG', 'TPL_WA_GAGAL', 'TPL_WA_TAHUNAN'], o = {};
      keys.forEach((k) => { o[k] = v[k]; });
      if (!/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(o.WA_TAHUNAN_TGL || '')) return fieldErr($('#w-yt', el), 'Format BB-HH, mis. 01-10.');
      const b = $('[data-act=savewa]', el), orig = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="spin"></span>';
      const r = await api('settingsSave', { settings: o });
      b.disabled = false; b.innerHTML = orig;
      if (!r.success) return toast(r.message, 'error');
      Object.assign(AppState.boot.settings, r.data.settings); invalidateCache(); toast('Pengaturan WA disimpan.'); this.loadWa(el);
    });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
      if (a === 'wtok') {
        const v = $('#w-tok', el).value.trim(); if (!v) return fieldErr($('#w-tok', el), 'Tempel token Fonnte dulu.');
        const r = await api('waToken', { token: v }); if (!r.success) return toast(r.message, 'error');
        $('#w-tok', el).value = ''; toast(r.message); this.loadWa(el); return;
      }
      if (a === 'wtes') {
        const n = window.prompt('Kirim pesan tes ke nomor WhatsApp (mis. 0812…):'); if (!n) return;
        const r = await api('waTes', { target: n }); toast(r.success ? r.message : r.message, r.success ? 'ok' : 'error'); this.loadWa(el); return;
      }
      if (a === 'wproses') { b.disabled = true; const r = await api('waProses', {}); b.disabled = false; toast(r.message, r.success ? 'ok' : 'error'); this.loadWa(el); return; }
      if (a === 'wblast') {
        const th = window.prompt('Kirim ringkasan tabungan ke semua anggota untuk tahun berapa?', String(AppState.boot.tahun - 1)); if (!th) return;
        if (!await confirmDlg('Masukkan WA ringkasan tahun <b>' + esc(th) + '</b> ke antrean untuk semua anggota yang punya nomor WA?', { title: 'Blast tahunan', okText: 'Ya, antrekan' })) return;
        const r = await api('waBlast', { tahun: Number(th) }); toast(r.message, r.success ? 'ok' : 'error'); this.loadWa(el); return;
      }
      if (a === 'adduser') userDialog();
      else if (a === 'edituser') userDialog((PG.users || []).find((u) => u.email === b.dataset.em));
      else if (a === 'logout') logout();
      else if (a === 'reloadlog') this.loadLogs(el, true);
      else if (a === 'retry') this.show(el, null, { force: true });
    });
  },
  loadWa(el) {
    api('waStatus', {}).then((r) => {
      const box = $('#wa-stat', el); if (!box) return;
      if (!r.success) { box.textContent = r.message; return; }
      const d = r.data, q = d.antrean;
      box.innerHTML = '<span class="badge ' + (d.tokenAda ? 'ok' : 'warn') + '">' + (d.tokenAda ? 'Token ' + esc(d.tokenMask) : 'Token belum diisi') + '</span> <span class="badge ' + (d.trigger ? 'ok' : 'warn') + '">' + (d.trigger ? 'Pekerja aktif' : 'Pekerja belum dipasang') + '</span> <span class="badge mute">Menunggu ' + q.Menunggu + '</span> <span class="badge ok">Terkirim ' + q.Terkirim + '</span> <span class="badge ' + (q.Gagal ? 'bad' : 'mute') + '">Gagal ' + q.Gagal + '</span>' +
        (d.trigger ? '' : '<div class="small mt8">Jalankan fungsi <b>pasangTriggerWA</b> sekali di editor Apps Script agar pesan terkirim otomatis tiap menit.</div>') +
        (d.urlApp ? '' : '<div class="small mt8">Isi <b>Alamat aplikasi</b> di Pengaturan Umum agar {link} laporan anggota terisi.</div>') +
        (d.terakhir.length ? '<div class="small mt8">' + d.terakhir.slice(0, 4).map((x) => esc(x.jenis) + ' ' + esc(x.target) + ' — ' + esc(x.status) + (x.info && x.status !== 'Terkirim' ? ' (' + esc(x.info) + ')' : '')).join('<br>') + '</div>' : '');
    });
  },
  loadLogs(el, force) { swr('logs', 'logs', { limit: 80 }, (d) => { PG.logs = d; renderLogs(el); }, { force, fresh: 20000, onError: (r) => { $('#pg-logs', el).innerHTML = retryBox(r.message, 'retry'); } }); },
  show(el, _, opt) {
    opt = opt || {};
    if (!isAdmin()) { $('#view').innerHTML = '<div class="card">' + emptyState('lock', 'Halaman ini hanya untuk Admin.') + '</div>'; return; }
    fillSettings(el); this.loadWa(el);
    swr('users', 'userList', {}, (d) => { PG.users = d; renderUsers(el); }, { force: opt.force, fresh: 20000, onError: (r) => { $('#pg-users', el).innerHTML = retryBox(r.message, 'retry'); } });
    this.loadLogs(el, opt.force);
  }
});
