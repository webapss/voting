let currentNisn = null;
let kandidatCache = [];

function showAlert(type, msg) {
  document.getElementById('alertBox').innerHTML =
    `<div class="alert ${type}">${msg}</div>`;
}
function clearAlert() {
  document.getElementById('alertBox').innerHTML = '';
}

function fmtDate(d) {
  if (!d) return '-';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

async function init() {
  if (!API_URL || API_URL.indexOf('GANTI_DENGAN') === 0) {
    showAlert('error', 'API_URL belum diisi di js/config.js. Hubungi admin aplikasi.');
    return;
  }
  const res = await apiGet({ action: 'publicData' });
  if (!res.success) { showAlert('error', res.message); return; }

  document.getElementById('judulPemilihan').textContent = res.settings.nama_pemilihan || 'Pemilihan Ketua & Wakil Ketua OSIS';
  kandidatCache = res.kandidat;
  tampilLogo(res.settings);

  if (!res.voting_open) {
    document.getElementById('cardTertutup').style.display = 'block';
    let info = '';
    if (res.settings.waktu_mulai) info += 'Mulai: ' + fmtDate(res.settings.waktu_mulai) + '. ';
    if (res.settings.waktu_selesai) info += 'Selesai: ' + fmtDate(res.settings.waktu_selesai) + '.';
    document.getElementById('infoWaktu').textContent = info;
    return;
  }
  document.getElementById('cardInput').style.display = 'block';
}

document.getElementById('btnLanjut').addEventListener('click', async () => {
  clearAlert();
  const nisn = document.getElementById('inputNisn').value.trim();
  if (!nisn) { showAlert('error', 'Masukkan NISN/NIP/NIK terlebih dahulu'); return; }

  const btn = document.getElementById('btnLanjut');
  btn.disabled = true; btn.textContent = 'Memeriksa...';
  const res = await apiPost({ action: 'checkPemilih', nisn });
  btn.disabled = false; btn.textContent = 'Lanjutkan';

  if (!res.success) { showAlert('error', res.message); return; }

  currentNisn = nisn;
  document.getElementById('namaPemilih').textContent = res.nama;
  document.getElementById('cardInput').style.display = 'none';
  renderKandidat();
  document.getElementById('cardKandidat').style.display = 'block';
});

function renderKandidat() {
  const wrap = document.getElementById('daftarKandidat');
  wrap.innerHTML = '';
  kandidatCache.forEach(k => {
    const wakil = [k.nama_wakil1, k.nama_wakil2].filter(Boolean).join(' & ');
    const div = document.createElement('div');
    div.className = 'card kandidat-card';
    div.innerHTML = `
      <div class="nomor">${k.no_urut}</div>
      ${k.foto ? `<img src="${k.foto}" alt="Foto calon ${k.no_urut}">` : `<img src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><rect width='100%25' height='100%25' fill='%23e5e7eb'/></svg>" alt="">`}
      <h3>${k.nama_ketua}${wakil ? ' &amp; ' + wakil : ''}</h3>
      <div class="visi-misi">
        <p><b>Visi:</b><br>${(k.visi || '-').replace(/\n/g, '<br>')}</p>
        <p><b>Misi:</b><br>${(k.misi || '-').replace(/\n/g, '<br>')}</p>
      </div>
      <button class="btn" data-no="${k.no_urut}">Pilih Calon Ini</button>
    `;
    div.querySelector('button').addEventListener('click', () => votePilih(k.no_urut));
    wrap.appendChild(div);
  });
}

async function votePilih(no_urut) {
  const ok = confirm('Anda yakin memilih calon nomor urut ' + no_urut + '? Pilihan tidak dapat diubah sendiri setelah dikirim.');
  if (!ok) return;

  clearAlert();
  const res = await apiPost({ action: 'submitVote', nisn: currentNisn, no_urut });
  if (!res.success) { showAlert('error', res.message); return; }

  document.getElementById('cardKandidat').style.display = 'none';
  document.getElementById('pesanSelesai').textContent = res.message;
  document.getElementById('cardSelesai').style.display = 'block';
}

document.getElementById('btnKembali').addEventListener('click', () => {
  currentNisn = null;
  clearAlert();
  document.getElementById('inputNisn').value = '';
  document.getElementById('namaPemilih').textContent = '';
  ['cardSelesai', 'cardKandidat', 'cardInput', 'cardTertutup'].forEach(id => document.getElementById(id).style.display = 'none');
  init();
});

async function cekMenuHitung() {
  if (API_URL.indexOf('GANTI_DENGAN') === 0 || document.hidden) return;
  const res = await apiGet({ action: 'statusHitung' });
  document.getElementById('menuHitung').hidden = !res.tersedia;
}

init();
cekMenuHitung();
setInterval(cekMenuHitung, 60000);
