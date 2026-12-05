'use strict';
/* ===== CRM KONTAK: Nama · Email · WhatsApp (disinkron dari data Anggota) ===== */
const CRM = { q: '', segmen: '', statusWA: '', duplikat: false, optOut: false, hal: 1, sel: {}, data: null, stats: null };

function crmParams() { return { cari: CRM.q, segmen: CRM.segmen, statusWA: CRM.statusWA, duplikat: CRM.duplikat, optOut: CRM.optOut, halaman: CRM.hal }; }
function crmBadgeWA(k) { return k.statusWA === 'Terdaftar' ? '<span class="badge ok">WA aktif</span>' : k.statusWA === 'Tidak Terdaftar' ? '<span class="badge bad">Tak terdaftar WA</span>' : (k.wa ? '<span class="badge mute">Belum dicek</span>' : '<span class="badge mute">Tanpa WA</span>'); }

function crmKpi(el) {
  const s = CRM.stats; if (!s) return;
  const k = s.kpi, box = (l, v, c) => '<div class="card stat"><div class="micro">' + l + '</div><div class="big-num ' + (c || '') + '">' + v + '</div></div>';
  $('#crm-kpi', el).innerHTML = box('Total kontak', k.total) + box('WA valid', k.waValid) + box('Terdaftar WA', k.terdaftarWA) + box('Belum dicek WA', k.belumCek) + box('Opt-out', k.optOut) + box('Duplikat', k.duplikat, k.duplikat ? 'neg' : '');
}
function crmRender(el) {
  const d = CRM.data; if (!d) return;
  const seg = $('#crm-seg', el), cur = seg.value;
  seg.innerHTML = '<option value="">Semua segmen</option>' + Object.keys(d.facet.segmen).map((x) => '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
  $('#crm-count', el).textContent = d.total + ' kontak' + (d.total > d.per ? ' · halaman ' + d.halaman + ' dari ' + Math.ceil(d.total / d.per) : '');
  $('#crm-list', el).innerHTML = d.rows.length ? d.rows.map((k) =>
    '<div class="mrow' + (k.optOut ? ' st-pending' : '') + '"><div class="row" style="gap:10px"><input type="checkbox" data-sel="' + esc(k.id) + '" aria-label="Pilih ' + esc(k.nama) + '"' + (CRM.sel[k.id] ? ' checked' : '') + '>' +
    '<div class="grow" data-act="detail" data-id="' + esc(k.id) + '" style="cursor:pointer"><div class="name">' + esc(k.nama) + '</div><div class="sub">' + esc(k.wa || 'tanpa nomor') + (k.email ? ' · ' + esc(k.email) : '') + '</div>' +
    '<div style="margin-top:6px">' + crmBadgeWA(k) + ' <span class="badge info">' + esc(k.segmen) + '</span>' + (k.dup ? ' <span class="badge warn">Duplikat</span>' : '') + (k.optOut ? ' <span class="badge mute">Opt-out</span>' : '') + (k.tag ? ' <span class="badge mute">' + esc(k.tag) + '</span>' : '') + '</div></div></div></div>').join('') : emptyState('users', 'Tidak ada kontak yang cocok.');
  $('#crm-pager', el).innerHTML = d.total > d.per ? '<button class="btn soft" data-act="prev"' + (d.halaman <= 1 ? ' disabled' : '') + '>' + ic('chev-l', 'ic-sm') + 'Sebelumnya</button><button class="btn soft" data-act="next"' + (d.halaman * d.per >= d.total ? ' disabled' : '') + '>Berikutnya' + ic('chev-r', 'ic-sm') + '</button>' : '';
  const n = Object.keys(CRM.sel).length;
  $('#crm-bulkbar', el).hidden = !n; $('#crm-nsel', el).textContent = n + ' dipilih';
}
function crmLoad(el, force) {
  const p = crmParams(), key = 'crm:' + JSON.stringify(p);
  swr(key, 'crmList', p, (d) => { CRM.data = d; crmRender(el); }, { force, fresh: 30000, onError: (r) => { $('#crm-list', el).innerHTML = retryBox(r.message, 'retry'); } });
  swr('crmstats', 'crmStats', {}, (d) => { CRM.stats = d; crmKpi(el); }, { force, fresh: 30000, single: false });
}

function crmDetailDialog(id, el) {
  const d = openDialog({ title: 'Detail Kontak', body: skeleton(2), wide: true, footer: '', actions: {} });
  api('crmDetail', { id }).then((r) => {
    if (!r.success) { d.setBody('<p class="neg">' + esc(r.message) + '</p>'); return; }
    const k = r.data.kontak, adm = isAdmin();
    const tl = r.data.timeline.map((x) => '<div style="padding:8px 0;border-top:1px solid var(--ice)"><div class="small muted">' + fmtDate(x.waktu) + ' · ' + esc(x.kanal) + (x.status ? ' · ' + esc(x.status) : '') + (x.oleh ? ' · ' + esc(x.oleh) : '') + '</div><div class="small">' + esc(x.teks) + '</div></div>').join('') || '<p class="small muted">Belum ada riwayat.</p>';
    d.setBody('<div class="grid g2" style="gap:12px"><div class="field"><label for="k-nm">Nama</label><input class="input" id="k-nm" name="nama" value="' + esc(k.nama) + '"' + (adm ? '' : ' readonly') + '></div>' +
      '<div class="field"><label for="k-wa">WhatsApp</label><input class="input" id="k-wa" name="wa" inputmode="tel" value="' + esc(k.wa) + '"' + (adm ? '' : ' readonly') + '></div>' +
      '<div class="field"><label for="k-em">Email</label><input class="input" id="k-em" name="email" inputmode="email" value="' + esc(k.email) + '"' + (adm ? '' : ' readonly') + '></div>' +
      '<div class="field"><label for="k-tg">Tag (pisah koma)</label><input class="input" id="k-tg" name="tag" value="' + esc(k.tag) + '"' + (adm ? '' : ' readonly') + '></div></div>' +
      '<div class="field"><label for="k-ct">Catatan</label><textarea class="input" id="k-ct" name="catatan" rows="2" maxlength="500"' + (adm ? '' : ' readonly') + '>' + esc(k.catatan) + '</textarea></div>' +
      (adm ? '<label class="row" style="gap:8px"><input type="checkbox" name="optOut"' + (k.optOut ? ' checked' : '') + '> Jangan kirim blast (opt-out)</label>' : '') +
      '<div class="mt12">' + crmBadgeWA(k) + ' <span class="badge info">' + esc(k.segmen) + '</span> <span class="badge mute">' + k.jumlah + ' pesan terkirim</span></div>' +
      (adm ? '<div class="field mt12"><label for="k-in">Catat interaksi</label><div class="row" style="gap:8px"><select class="input" id="k-ik" style="max-width:140px"><option>Telepon</option><option>WA Manual</option><option>Kunjungan</option><option>Catatan</option></select><input class="input grow" id="k-in" maxlength="300" placeholder="Ringkasan"><button class="btn soft" data-act="inter">Catat</button></div></div>' : '') +
      '<h3 class="h-sm mt12">Riwayat</h3>' + tl);
    d.setFooter(adm ? '<button class="btn soft" data-act="close">Tutup</button><button class="btn dark" data-act="save">' + ic('check-circle') + 'Simpan</button>' : '<button class="btn soft" data-act="close">Tutup</button>');
    d.dlg.querySelector('.dialog-foot').classList.add('row2');
    d.el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'save') {
        const v = formVals(d.body); v.id = id; v.optOut = !!v.optOut;
        b.disabled = true; const x = await api('crmSave', v); b.disabled = false;
        if (!x.success) return toast(x.message, 'error');
        toast('Kontak disimpan.'); d.close(); dataChanged([]); crmLoad(el, true);
      } else if (b.dataset.act === 'inter') {
        const t = $('#k-in', d.el).value.trim(); if (!t) return fieldErr($('#k-in', d.el), 'Isi ringkasan.');
        const x = await api('crmInteraksi', { id, kanal: $('#k-ik', d.el).value, ringkasan: t });
        toast(x.message, x.success ? 'ok' : 'error'); if (x.success) { d.close(); crmDetailDialog(id, el); }
      }
    });
  });
}

function crmImportDialog(el) {
  const d = openDialog({
    title: 'Impor Kontak', sub: 'Tempel data, satu kontak per baris: <b>Nama; WhatsApp; Email; Segmen</b> (pemisah titik koma, koma, atau tab).',
    body: '<textarea class="input" id="ci-t" rows="8" placeholder="Budi; 0812xxxx; budi@mail.com; Undangan"></textarea>',
    footer: '<button class="btn soft" data-act="close">Batal</button><button class="btn dark" data-act="go">' + ic('upload') + 'Impor</button>', footRow: true,
    actions: {
      go: async (e, c) => {
        const rows = $('#ci-t', c.el).value.split(/\n/).map((l) => l.split(/[;\t,]/).map((x) => x.trim())).filter((a) => a[0]).map((a) => ({ nama: a[0], wa: a[1] || '', email: a[2] || '', segmen: a[3] || '' }));
        if (!rows.length) return fieldErr($('#ci-t', c.el), 'Tempel minimal satu baris.');
        const r = await api('crmImport', { rows }); toast(r.message, r.success ? 'ok' : 'error');
        if (r.success) { c.close(); dataChanged([]); crmLoad(el, true); }
      }
    }
  });
}

registerPage('crm', {
  template: () => '<div class="page-head"><div><h1 class="h-lg">CRM Kontak</h1><p class="muted">Nama, email dan WhatsApp — disinkron dari data anggota</p></div>' +
    (isAdmin() ? '<div class="row" style="gap:8px"><button class="btn soft" data-act="sync">' + ic('refresh', 'ic-sm') + 'Sinkron</button><button class="btn soft" data-act="imp">' + ic('upload', 'ic-sm') + 'Impor</button><button class="btn soft" data-act="exp">' + ic('download', 'ic-sm') + 'Ekspor</button></div>' : '') + '</div>' +
    '<div class="grid g3" id="crm-kpi" style="margin-bottom:12px"></div>' +
    '<div class="card"><div class="row wrap" style="gap:8px"><label class="top-search grow" style="display:flex">' + ic('search', 'ic-sm') + '<input id="crm-q" type="search" placeholder="Cari nama, nomor, email, tag…" aria-label="Cari kontak"></label>' +
    '<select class="input" id="crm-seg" style="max-width:170px" aria-label="Segmen"></select>' +
    '<select class="input" id="crm-st" style="max-width:170px" aria-label="Status WA"><option value="">Semua status WA</option><option value="Terdaftar">Terdaftar WA</option><option value="Tidak Terdaftar">Tidak terdaftar</option><option value="belum">Belum dicek</option></select>' +
    '<button class="chip" id="crm-dup" aria-pressed="false">Duplikat</button><button class="chip" id="crm-oo" aria-pressed="false">Opt-out</button></div>' +
    '<div class="small muted mt8" id="crm-count"></div>' +
    (isAdmin() ? '<div class="row wrap mt8" id="crm-bulkbar" hidden style="gap:8px"><b id="crm-nsel"></b><button class="btn soft sm" data-act="btag">Beri tag</button><button class="btn soft sm" data-act="boo">Opt-out</button><button class="btn soft sm" data-act="bin">Aktifkan lagi</button><button class="btn soft sm" data-act="bwa">Cek WA</button><button class="btn ghost sm" data-act="bclr">Batal pilih</button></div>' : '<div id="crm-bulkbar" hidden><span id="crm-nsel"></span></div>') +
    '<div class="mt12" id="crm-list">' + skeleton(3) + '</div><div class="row-between mt12" id="crm-pager"></div></div>',
  init(el) {
    const reload = debounce(() => { CRM.hal = 1; crmLoad(el); }, 350);
    $('#crm-q', el).addEventListener('input', (e) => { CRM.q = e.target.value.trim(); reload(); });
    $('#crm-seg', el).addEventListener('change', (e) => { CRM.segmen = e.target.value; CRM.hal = 1; crmLoad(el); });
    $('#crm-st', el).addEventListener('change', (e) => { CRM.statusWA = e.target.value; CRM.hal = 1; crmLoad(el); });
    ['dup', 'oo'].forEach((k) => $('#crm-' + k, el).addEventListener('click', (e) => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); if (k === 'dup') CRM.duplikat = on; else CRM.optOut = on; CRM.hal = 1; crmLoad(el); }));
    el.addEventListener('change', (e) => { const s = e.target.dataset && e.target.dataset.sel; if (s) { if (e.target.checked) CRM.sel[s] = 1; else delete CRM.sel[s]; crmRender(el); } });
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, ids = Object.keys(CRM.sel);
      if (a === 'detail') return crmDetailDialog(b.dataset.id, el);
      if (a === 'prev') { CRM.hal--; return crmLoad(el); }
      if (a === 'next') { CRM.hal++; return crmLoad(el); }
      if (a === 'retry') return crmLoad(el, true);
      if (a === 'imp') return crmImportDialog(el);
      if (a === 'bclr') { CRM.sel = {}; return crmRender(el); }
      const after = (r) => { toast(r.message, r.success ? 'ok' : 'error'); if (r.success) { CRM.sel = {}; dataChanged([]); crmLoad(el, true); } };
      if (a === 'sync') { b.disabled = true; after(await api('crmSync')); b.disabled = false; }
      else if (a === 'exp') {
        const r = await api('crmExport', { cari: CRM.q, segmen: CRM.segmen, statusWA: CRM.statusWA, duplikat: CRM.duplikat, optOut: CRM.optOut }); if (!r.success) return toast(r.message, 'error');
        const csv = ['Nama,Email,WhatsApp,Segmen,Tag,StatusWA,OptOut,JumlahPesan,Terakhir'].concat(r.data.map((x) => [x.nama, x.email, x.wa, x.segmen, x.tag, x.statusWA, x.optOut, x.jumlahPesan, x.terakhir].map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(','))).join('\n');
        const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a2.download = 'kontak-crm.csv'; a2.click(); toast('Ekspor selesai (' + r.data.length + ' kontak).');
      }
      else if (a === 'btag') { const t = window.prompt('Nama tag:'); if (t) after(await api('crmBulk', { ids, aksi: 'tag', nilai: t })); }
      else if (a === 'boo') after(await api('crmBulk', { ids, aksi: 'optout' }));
      else if (a === 'bin') after(await api('crmBulk', { ids, aksi: 'optin' }));
      else if (a === 'bwa') { b.disabled = true; after(await api('crmBulk', { ids: ids.slice(0, 50), aksi: 'deteksiWA' })); b.disabled = false; }
    });
  },
  show(el, _, opt) { crmLoad(el, opt && opt.force); }
});
