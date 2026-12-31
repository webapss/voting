let TOKEN = sessionStorage.getItem('eVotingToken') || null;
let adminDataCache = null;
let pendingImportRows = [];

function showAlert(type, msg) {
  document.getElementById('alertBox').innerHTML = `<div class="alert ${type}">${msg}</div>`;
  window.scrollTo(0, 0);
}
function clearAlert() { document.getElementById('alertBox').innerHTML = ''; }

function toLocalInputValue(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}
function fmtDate(d) {
  if (!d) return '-';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

/* ---------- LOGIN / LOGOUT ---------- */

document.getElementById('btnLogin').addEventListener('click', async () => {
  clearAlert();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  if (!username || !password) { showAlert('error', 'Isi username dan password'); return; }

  const btn = document.getElementById('btnLogin');
  btn.disabled = true; btn.textContent = 'Memproses...';
  const res = await apiPost({ action: 'login', username, password });
  btn.disabled = false; btn.textContent = 'Login';

  if (!res.success) { showAlert('error', res.message); return; }

  TOKEN = res.token;
  sessionStorage.setItem('eVotingToken', TOKEN);
  document.getElementById('namaAdmin').textContent = res.username;
  document.getElementById('cardLogin').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';
  loadDashboard();
});

document.getElementById('btnLogout').addEventListener('click', () => {
  TOKEN = null;
  sessionStorage.removeItem('eVotingToken');
  document.getElementById('dashboard').style.display = 'none';
  document.getElementById('cardLogin').style.display = 'block';
});

/* ---------- TABS ---------- */

document.querySelectorAll('.tabs button').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

/* ---------- LOAD DASHBOARD ---------- */

async function loadDashboard() {
  clearAlert();
  const res = await apiGet({ action: 'adminData', token: TOKEN });
  if (!res.success) {
    showAlert('error', res.message);
    if (res.message && res.message.indexOf('Sesi') !== -1) {
      document.getElementById('btnLogout').click();
    }
    return;
  }
  adminDataCache = res;

  // Pengaturan
  const s = res.settings;
  document.getElementById('setNamaPemilihan').value = s.nama_pemilihan || '';
  document.getElementById('setJumlahCalon').value = s.jumlah_calon || 1;
  document.getElementById('setWaktuMulai').value = toLocalInputValue(s.waktu_mulai);
  document.getElementById('setWaktuSelesai').value = toLocalInputValue(s.waktu_selesai);
  document.getElementById('setStatus').value = (s.status_voting || 'tutup').toLowerCase();

  const mundur = Number(s.hitung_mundur_detik === undefined || s.hitung_mundur_detik === '' ? 10 : s.hitung_mundur_detik);
  document.getElementById('setMundurMenit').value = Math.floor(mundur / 60);
  document.getElementById('setMundurDetik').value = mundur % 60;

  logoBaru = {};
  DAFTAR_LOGO.forEach(([key]) => {
    document.getElementById('file_' + key).value = '';
    lihatLogo(key, s[key]);
  });

  renderKandidatTable();
  renderPemilihTable();
  renderSelectKandidat();
}

/* ---------- LOGO ---------- */

let logoBaru = {}; // hanya logo yang diubah yang dikirim; '' berarti dihapus

function lihatLogo(key, src) {
  const img = document.getElementById('lihat_' + key);
  img.src = src || '';
  img.hidden = !src;
}

// Perkecil sampai muat di satu sel Google Sheets; PNG menjaga latar transparan
function kecilkanLogo(file) {
  return new Promise((ok, gagal) => {
    const img = new Image();
    img.onload = () => {
      for (const maks of [240, 180, 140, 100]) {
        const skala = Math.min(1, maks / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * skala);
        c.height = Math.round(img.height * skala);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const data = c.toDataURL('image/png');
        if (data.length <= 45000) { URL.revokeObjectURL(img.src); return ok(data); }
      }
      gagal(new Error('Logo terlalu rumit, gunakan gambar yang lebih sederhana'));
    };
    img.onerror = () => gagal(new Error('File gambar tidak bisa dibaca'));
    img.src = URL.createObjectURL(file);
  });
}

DAFTAR_LOGO.forEach(([key, nama]) => {
  const div = document.createElement('div');
  div.className = 'logo-item';
  div.innerHTML = `<label for="file_${key}">${nama}</label><img id="lihat_${key}" alt="${nama}" hidden>
    <input type="file" id="file_${key}" accept="image/*">
    <button type="button" class="btn small secondary">Hapus logo</button>`;
  document.getElementById('formLogo').appendChild(div);
  const input = div.querySelector('input');
  input.addEventListener('change', async () => {
    if (!input.files[0]) return;
    try {
      logoBaru[key] = await kecilkanLogo(input.files[0]);
      lihatLogo(key, logoBaru[key]);
    } catch (e) { showAlert('error', e.message); input.value = ''; }
  });
  div.querySelector('button').addEventListener('click', () => {
    logoBaru[key] = '';
    input.value = '';
    lihatLogo(key, '');
  });
});

/* ---------- PENGATURAN ---------- */

document.getElementById('btnSimpanSettings').addEventListener('click', async () => {
  clearAlert();
  const data = {
    nama_pemilihan: document.getElementById('setNamaPemilihan').value.trim(),
    jumlah_calon: Number(document.getElementById('setJumlahCalon').value || 1),
    waktu_mulai: document.getElementById('setWaktuMulai').value
      ? new Date(document.getElementById('setWaktuMulai').value).toISOString() : '',
    waktu_selesai: document.getElementById('setWaktuSelesai').value
      ? new Date(document.getElementById('setWaktuSelesai').value).toISOString() : '',
    status_voting: document.getElementById('setStatus').value,
    hitung_mundur_detik: Math.max(0, Number(document.getElementById('setMundurMenit').value) * 60 + Number(document.getElementById('setMundurDetik').value))
  };
  const res = await apiPost({ action: 'updateSettings', token: TOKEN, data: { ...data, ...logoBaru } });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', res.message);
  loadDashboard();
});

/* ---------- KANDIDAT ---------- */

let kFotoDataUrl = null;

document.getElementById('kFoto').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const img = new Image();
  const reader = new FileReader();
  reader.onload = (ev) => {
    img.onload = () => {
      for (const MAX of [640, 520, 420, 320]) {
        const skala = Math.min(1, MAX / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * skala);
        canvas.height = Math.round(img.height * skala);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        for (const mutu of [0.8, 0.65, 0.5]) {
          kFotoDataUrl = canvas.toDataURL('image/jpeg', mutu);
          if (kFotoDataUrl.length <= 45000) break;
        }
        if (kFotoDataUrl.length <= 45000) break;
      }
      document.getElementById('kFotoPreview').src = kFotoDataUrl;
      document.getElementById('kFotoPreview').style.display = 'block';
      if (kFotoDataUrl.length > 45000) {
        showAlert('error', 'Foto masih terlalu besar setelah dikompres, coba gunakan foto lain yang lebih sederhana');
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

function clearKandidatForm() {
  document.getElementById('kNoUrut').value = '';
  document.getElementById('kKetua').value = '';
  document.getElementById('kWakil1').value = '';
  document.getElementById('kWakil2').value = '';
  document.getElementById('kVisi').value = '';
  document.getElementById('kMisi').value = '';
  document.getElementById('kFoto').value = '';
  document.getElementById('kFotoPreview').style.display = 'none';
  kFotoDataUrl = null;
}

document.getElementById('btnSimpanKandidat').addEventListener('click', async () => {
  clearAlert();
  const data = {
    no_urut: Number(document.getElementById('kNoUrut').value),
    nama_ketua: document.getElementById('kKetua').value.trim(),
    nama_wakil1: document.getElementById('kWakil1').value.trim(),
    nama_wakil2: document.getElementById('kWakil2').value.trim(),
    visi: document.getElementById('kVisi').value.trim(),
    misi: document.getElementById('kMisi').value.trim()
  };
  if (kFotoDataUrl) data.foto = kFotoDataUrl;
  if (!data.no_urut || !data.nama_ketua) { showAlert('error', 'Nomor urut dan nama ketua wajib diisi'); return; }

  const res = await apiPost({ action: 'addOrUpdateKandidat', token: TOKEN, data });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', res.message);
  clearKandidatForm();
  loadDashboard();
});

function renderKandidatTable() {
  const tbody = document.getElementById('tbodyKandidat');
  tbody.innerHTML = '';
  adminDataCache.kandidat.forEach(k => {
    const wakil = [k.nama_wakil1, k.nama_wakil2].filter(Boolean).join(' & ');
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${k.no_urut}</td>
      <td>${k.foto ? `<img src="${k.foto}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;">` : '-'}</td>
      <td>${k.nama_ketua}</td>
      <td>${wakil || '-'}</td>
      <td>
        <button class="btn small" data-edit="${k.no_urut}">Edit</button>
        <button class="btn small danger" data-del="${k.no_urut}">Hapus</button>
      </td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => editKandidat(b.dataset.edit)));
  tbody.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => delKandidat(b.dataset.del)));
}

function editKandidat(no_urut) {
  const k = adminDataCache.kandidat.find(x => String(x.no_urut) === String(no_urut));
  if (!k) return;
  document.getElementById('kNoUrut').value = k.no_urut;
  document.getElementById('kKetua').value = k.nama_ketua;
  document.getElementById('kWakil1').value = k.nama_wakil1 || '';
  document.getElementById('kWakil2').value = k.nama_wakil2 || '';
  document.getElementById('kVisi').value = k.visi || '';
  document.getElementById('kMisi').value = k.misi || '';
  if (k.foto) {
    document.getElementById('kFotoPreview').src = k.foto;
    document.getElementById('kFotoPreview').style.display = 'block';
  }
  kFotoDataUrl = null; // hanya kirim ulang jika admin memilih foto baru
  document.querySelector('[data-tab="tabKandidat"]').click();
  window.scrollTo(0, 0);
}

async function delKandidat(no_urut) {
  if (!confirm('Hapus kandidat nomor urut ' + no_urut + '?')) return;
  const res = await apiPost({ action: 'deleteKandidat', token: TOKEN, no_urut });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', res.message);
  loadDashboard();
}

function renderSelectKandidat() {
  const sel = document.getElementById('selectKandidatLihat');
  sel.innerHTML = '';
  adminDataCache.kandidat.forEach(k => {
    const wakil = [k.nama_wakil1, k.nama_wakil2].filter(Boolean).join(' & ');
    const opt = document.createElement('option');
    opt.value = k.no_urut;
    opt.textContent = `No. ${k.no_urut} - ${k.nama_ketua}${wakil ? ' & ' + wakil : ''}`;
    sel.appendChild(opt);
  });
}

/* ---------- PEMILIH ---------- */

document.getElementById('btnTambahPemilih').addEventListener('click', async () => {
  clearAlert();
  const data = {
    nisn: document.getElementById('pNisn').value.trim(),
    nama: document.getElementById('pNama').value.trim(),
    kelas_mapel: document.getElementById('pKelas').value.trim(),
    status: document.getElementById('pStatus').value
  };
  if (!data.nisn || !data.nama) { showAlert('error', 'NISN/NIP/NIK dan nama wajib diisi'); return; }
  const res = await apiPost({ action: 'addPemilih', token: TOKEN, data });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', res.message);
  document.getElementById('pNisn').value = '';
  document.getElementById('pNama').value = '';
  document.getElementById('pKelas').value = '';
  loadDashboard();
});

const STATUS_LIST = ['Kepala Sekolah', 'Guru', 'Tenaga Kependidikan', 'Siswa'];
let statusAktif = ''; // '' = semua
const cocokStatus = (p, s) => !s || (s === 'Lainnya' ? !STATUS_LIST.includes(p.status) : p.status === s);
const padNisn = (v, status) => String(status).toLowerCase() === 'siswa' && /^\d{1,9}$/.test(v) ? v.padStart(10, '0') : v;

function renderSubStatus() {
  const wadah = document.getElementById('subStatus');
  wadah.innerHTML = '';
  const jumlah = s => adminDataCache.pemilih.filter(p => cocokStatus(p, s)).length;
  ['', ...STATUS_LIST, 'Lainnya'].forEach(s => {
    if (s === 'Lainnya' && !jumlah(s) && statusAktif !== s) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = s === statusAktif ? 'active' : '';
    b.textContent = `${s || 'Semua'} (${jumlah(s)})`;
    b.onclick = () => { statusAktif = s; renderPemilihTable(document.getElementById('cariPemilih').value); };
    wadah.appendChild(b);
  });
  const hapus = document.getElementById('btnHapusSemua');
  hapus.textContent = `Hapus Semua ${statusAktif || 'Pemilih'} (${jumlah(statusAktif)})`;
  hapus.disabled = !jumlah(statusAktif);
}

function renderPemilihTable(filter = document.getElementById('cariPemilih').value) {
  renderSubStatus();
  const tbody = document.getElementById('tbodyPemilih');
  tbody.innerHTML = '';
  const f = (filter || '').toLowerCase();
  adminDataCache.pemilih
    .filter(p => cocokStatus(p, statusAktif))
    .filter(p => !f || (p.nama + p.nisn + p.status + p.kelas_mapel).toLowerCase().indexOf(f) !== -1)
    .forEach(p => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.no}</td>
        <td>${p.nisn}</td>
        <td>${p.nama}</td>
        <td>${p.kelas_mapel || '-'}</td>
        <td>${p.status || '-'}</td>
        <td><span class="badge ${p.sudah_memilih === 'Y' ? 'yes' : 'no'}">${p.sudah_memilih === 'Y' ? 'Sudah' : 'Belum'}</span></td>
        <td>
          <button class="btn small" data-editp="${p.no}">Edit</button>
          <button class="btn small danger" data-delp="${p.no}">Hapus</button>
          ${p.sudah_memilih === 'Y' ? `<button class="btn small secondary" data-resetp="${p.nisn}">Reset</button>` : ''}
        </td>`;
      tbody.appendChild(tr);
    });
  tbody.querySelectorAll('[data-editp]').forEach(b => b.addEventListener('click', () => editPemilih(b.dataset.editp)));
  tbody.querySelectorAll('[data-delp]').forEach(b => b.addEventListener('click', () => delPemilih(b.dataset.delp)));
  tbody.querySelectorAll('[data-resetp]').forEach(b => b.addEventListener('click', () => resetPemilih(b.dataset.resetp)));
}

document.getElementById('cariPemilih').addEventListener('input', (e) => renderPemilihTable(e.target.value));

function editPemilih(no) {
  const p = adminDataCache.pemilih.find(x => String(x.no) === String(no));
  if (!p) return;
  const nisnBaru = prompt('NISN/NIP/NIK:', p.nisn);
  if (nisnBaru === null) return;
  const namaBaru = prompt('Nama:', p.nama);
  if (namaBaru === null) return;
  const kelasBaru = prompt('Kelas/Mapel:', p.kelas_mapel);
  if (kelasBaru === null) return;
  const statusBaru = prompt('Status (Kepala Sekolah/Guru/Tenaga Kependidikan/Siswa):', p.status);
  if (statusBaru === null) return;

  apiPost({
    action: 'updatePemilih', token: TOKEN,
    data: { no: p.no, nisn: nisnBaru.trim(), nama: namaBaru.trim(), kelas_mapel: kelasBaru.trim(), status: statusBaru.trim() }
  }).then(res => {
    if (!res.success) { showAlert('error', res.message); return; }
    showAlert('success', res.message);
    loadDashboard();
  });
}

async function delPemilih(no) {
  if (!confirm('Hapus pemilih ini?')) return;
  const res = await apiPost({ action: 'deletePemilih', token: TOKEN, no });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', res.message);
  loadDashboard();
}

async function resetPemilih(nisn) {
  if (!confirm('Reset status memilih untuk NISN/NIP/NIK ' + nisn + '? Pemilih ini akan bisa memilih ulang.')) return;
  const res = await apiPost({ action: 'resetVote', token: TOKEN, nisn });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', res.message);
  loadDashboard();
}

/* ---------- IMPOR EXCEL ---------- */

document.getElementById('fileExcel').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const wb = XLSX.read(ev.target.result, { type: 'array', raw: true, cellNF: true });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    pendingImportRows = [];
    const awal = XLSX.utils.decode_range(sheet['!ref'] || 'A1').s.r;
    rows.forEach((r, i) => {
      if (!r || !r[0]) return;
      const sel = sheet[XLSX.utils.encode_cell({ r: awal + i, c: 0 })];
      // sel angka berformat (mis. 0000000000) dibaca sesuai tampilannya
      const nisn = String(sel && sel.t === 'n' && sel.z && sel.z !== 'General' ? sel.w : r[0]).trim();
      if (nisn.toLowerCase() === 'nisn/nip/nik' || nisn.toLowerCase() === 'nisn' || nisn.toLowerCase() === 'nip') return; // lewati baris judul
      pendingImportRows.push({
        nisn: padNisn(nisn, r[3] ? String(r[3]).trim() : ''),
        nama: r[1] ? String(r[1]).trim() : '',
        kelas_mapel: r[2] ? String(r[2]).trim() : '',
        status: r[3] ? String(r[3]).trim() : ''
      });
    });

    const tbody = document.getElementById('tbodyPreviewImport');
    tbody.innerHTML = '';
    pendingImportRows.forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.nisn}</td><td>${r.nama}</td><td>${r.kelas_mapel}</td><td>${r.status}</td>`;
      tbody.appendChild(tr);
    });
    document.getElementById('previewImportInfo').textContent = pendingImportRows.length + ' baris siap diimpor';
    document.getElementById('previewImportWrap').style.display = pendingImportRows.length ? 'block' : 'none';
  };
  reader.readAsArrayBuffer(file);
});

document.getElementById('btnKonfirmasiImport').addEventListener('click', async () => {
  if (!pendingImportRows.length) return;
  const res = await apiPost({ action: 'importPemilih', token: TOKEN, rows: pendingImportRows });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', `Berhasil impor ${res.added} pemilih` + (res.skipped ? `, ${res.skipped} dilewati (duplikat/kosong)` : ''));
  pendingImportRows = [];
  document.getElementById('previewImportWrap').style.display = 'none';
  document.getElementById('fileExcel').value = '';
  loadDashboard();
});

/* ---------- PEMILIH PER KANDIDAT ---------- */

document.getElementById('btnLihatPemilih').addEventListener('click', async () => {
  const no_urut = document.getElementById('selectKandidatLihat').value;
  if (!no_urut) return;
  const res = await apiGet({ action: 'pemilihByKandidat', token: TOKEN, no_urut });
  if (!res.success) { showAlert('error', res.message); return; }
  const tbody = document.getElementById('tbodyPerKandidat');
  tbody.innerHTML = '';
  res.list.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${p.nisn}</td><td>${p.nama}</td><td>${p.kelas_mapel || '-'}</td><td>${p.status || '-'}</td><td>${fmtDate(p.waktu)}</td>`;
    tbody.appendChild(tr);
  });
  if (!res.list.length) tbody.innerHTML = '<tr><td colspan="5" class="muted">Belum ada pemilih untuk kandidat ini</td></tr>';
});

/* ---------- HASIL SUARA ---------- */

document.getElementById('btnHitungSuara').addEventListener('click', async () => {
  clearAlert();
  const btn = document.getElementById('btnHitungSuara');
  btn.disabled = true; btn.textContent = 'Menghitung...';
  const res = await apiPost({ action: 'hitungSuara', token: TOKEN });
  btn.disabled = false; btn.textContent = 'Hitung Suara';

  if (!res.success) { showAlert('error', res.message); return; }

  document.getElementById('infoHitung').textContent =
    `Dihitung pada ${fmtDate(res.waktu_hitung)} — Total pemilih: ${res.total_pemilih}, sudah memilih: ${res.total_sudah_memilih}, belum memilih: ${res.total_belum_memilih}`;

  const wrap = document.getElementById('hasilSuaraWrap');
  wrap.innerHTML = '';
  const maxSuara = Math.max(1, ...res.results.map(r => r.jumlah_suara));
  res.results.forEach(r => {
    const wakil = [r.nama_wakil1, r.nama_wakil2].filter(Boolean).join(' & ');
    const pct = Math.round((r.jumlah_suara / maxSuara) * 100);
    const div = document.createElement('div');
    div.className = 'bar-row';
    div.innerHTML = `
      <div>No. ${r.no_urut} — ${r.nama_ketua}${wakil ? ' & ' + wakil : ''} <b>(${r.jumlah_suara} suara)</b></div>
      <div class="bar-bg"><div class="bar-fill" style="width:${pct}%">${r.jumlah_suara}</div></div>`;
    wrap.appendChild(div);
  });
});

/* ---------- GANTI PASSWORD ---------- */

document.getElementById('btnGantiPassword').addEventListener('click', async () => {
  clearAlert();
  const oldPassword = document.getElementById('passLama').value;
  const newPassword = document.getElementById('passBaru').value;
  if (!oldPassword || !newPassword) { showAlert('error', 'Isi password lama dan baru'); return; }

  const res = await apiPost({ action: 'changePassword', token: TOKEN, oldPassword, newPassword });
  if (!res.success) { showAlert('error', res.message); return; }
  showAlert('success', res.message);
  document.getElementById('passLama').value = '';
  document.getElementById('passBaru').value = '';
});

/* ---------- FORMAT EXCEL ---------- */

document.getElementById('btnTemplate').addEventListener('click', () => {
  const ws = XLSX.utils.aoa_to_sheet([['NISN/NIP/NIK', 'Nama', 'Kelas/Mapel', 'Status']]);
  // kolom A berformat teks agar nol di depan dan 16 digit NIK tidak berubah
  for (let r = 1; r <= 2000; r++) ws['A' + (r + 1)] = { t: 's', v: '', z: '@' };
  ws['!ref'] = 'A1:D2001';
  ws['!cols'] = [{ wch: 22 }, { wch: 32 }, { wch: 18 }, { wch: 22 }];
  const petunjuk = XLSX.utils.aoa_to_sheet([
    ['Petunjuk pengisian'],
    ['Isi data di sheet "Pemilih" mulai baris 2. Jangan ubah urutan kolom.'],
    ['Status: Kepala Sekolah, Guru, Tenaga Kependidikan, atau Siswa'],
    ['Contoh: 0012345678 | Budi Santoso | XI IPA 1 | Siswa']
  ]);
  petunjuk['!cols'] = [{ wch: 70 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Pemilih');
  XLSX.utils.book_append_sheet(wb, petunjuk, 'Petunjuk');
  XLSX.writeFile(wb, 'format-daftar-pemilih.xlsx');
});

/* ---------- BACKUP, RESTORE, RESET ---------- */

async function unduhBackup() {
  const res = await apiPost({ action: 'backupData', token: TOKEN });
  if (!res.success) { showAlert('error', res.message); return false; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(res.backup)], { type: 'application/json' }));
  a.download = 'backup-evoting-' + new Date().toISOString().slice(0, 19).replace(/:/g, '-') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}
document.getElementById('btnBackup').addEventListener('click', unduhBackup);

document.getElementById('btnRestore').addEventListener('click', async () => {
  const file = document.getElementById('fileRestore').files[0];
  if (!file) { showAlert('error', 'Pilih file backup terlebih dahulu'); return; }
  let backup;
  try { backup = JSON.parse(await file.text()); } catch (e) { showAlert('error', 'File backup rusak atau bukan JSON'); return; }
  if (!confirm('Ganti SEMUA data saat ini dengan isi file backup?')) return;
  const res = await apiPost({ action: 'restoreData', token: TOKEN, backup });
  if (!res.success) { showAlert('error', res.message); return; }
  await loadDashboard();
  showAlert('success', res.message);
});

document.getElementById('btnReset').addEventListener('click', async () => {
  const konfirmasi = document.getElementById('konfirmasiReset').value.trim();
  if (konfirmasi !== 'HAPUS SEMUA') { showAlert('error', 'Ketik HAPUS SEMUA untuk melanjutkan'); return; }
  if (!confirm('Yakin menghapus semua data?')) return;
  if (!await unduhBackup()) return;
  const res = await apiPost({ action: 'resetSemua', token: TOKEN, konfirmasi });
  if (!res.success) { showAlert('error', res.message); return; }
  document.getElementById('konfirmasiReset').value = '';
  document.getElementById('hasilSuaraWrap').innerHTML = '';
  document.getElementById('infoHitung').textContent = '';
  document.getElementById('tbodyPerKandidat').innerHTML = '';
  await loadDashboard();
  showAlert('success', res.message);
});

/* ---------- INIT ---------- */

if (TOKEN) {
  document.getElementById('cardLogin').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';
  loadDashboard();
}

/* ---------- HAPUS SEMUA & RESET SUARA ---------- */

function bersihkanHasil() {
  ['hasilSuaraWrap', 'infoHitung', 'tbodyPerKandidat'].forEach(id => document.getElementById(id).innerHTML = '');
}

async function hapusBanyak(filter, keterangan) {
  clearAlert();
  const ketik = prompt(`${keterangan} akan DIHAPUS PERMANEN beserta suaranya. Backup diunduh dulu.\nKetik HAPUS untuk melanjutkan:`);
  if (ketik === null) return;
  if (ketik.trim() !== 'HAPUS') { showAlert('error', 'Dibatalkan: teks konfirmasi salah'); return; }
  if (!await unduhBackup()) return;
  const res = await apiPost({ action: 'hapusPemilih', token: TOKEN, konfirmasi: 'HAPUS', ...filter });
  if (!res.success) { showAlert('error', res.message); return; }
  bersihkanHasil();
  await loadDashboard();
  showAlert('success', res.message);
}

document.getElementById('btnHapusSemua').addEventListener('click', () =>
  hapusBanyak({ status: statusAktif }, statusAktif ? 'Semua pemilih berstatus ' + statusAktif : 'SEMUA pemilih'));

document.getElementById('btnHapusPerKandidat').addEventListener('click', () => {
  const no_urut = document.getElementById('selectKandidatLihat').value;
  if (no_urut) hapusBanyak({ no_urut }, 'Semua pemilih kandidat No. ' + no_urut);
});

document.getElementById('btnResetSuara').addEventListener('click', async () => {
  clearAlert();
  const konfirmasi = document.getElementById('konfirmasiSuara').value.trim();
  if (konfirmasi !== 'RESET SUARA') { showAlert('error', 'Ketik RESET SUARA untuk melanjutkan'); return; }
  if (!confirm('Reset semua suara?') || !await unduhBackup()) return;
  const res = await apiPost({ action: 'resetSuara', token: TOKEN, konfirmasi });
  if (!res.success) { showAlert('error', res.message); return; }
  document.getElementById('konfirmasiSuara').value = '';
  bersihkanHasil();
  await loadDashboard();
  showAlert('success', res.message);
});
