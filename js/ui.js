/* Pagination untuk semua daftar data (default 10) + menu dropdown admin */
function pasangPagination(id) {
  const isi = document.getElementById(id);
  let hal = 1, ukuran = 10;
  const nav = document.createElement('div');
  nav.className = 'pager';
  nav.innerHTML = `<label>Tampilkan <select><option value="5">5</option><option value="10" selected>10</option><option value="0">Semua</option></select></label>
    <span class="muted"></span>
    <span><button type="button" class="btn small secondary">Sebelumnya</button>
    <button type="button" class="btn small secondary">Berikutnya</button></span>`;
  (isi.closest('.table-wrap') || isi).after(nav);
  const select = nav.querySelector('select');
  const info = nav.querySelector('.muted');
  const [mundur, maju] = nav.querySelectorAll('button');

  function atur() {
    const baris = [...isi.children];
    const kepala = isi.closest('table')?.querySelectorAll('th') || [];
    const per = ukuran || baris.length || 1;
    const jumlahHal = Math.max(1, Math.ceil(baris.length / per));
    hal = Math.min(Math.max(1, hal), jumlahHal);
    baris.forEach((el, i) => {
      el.hidden = i < (hal - 1) * per || i >= hal * per;
      // label kolom untuk tampilan kartu di HP
      [...el.children].forEach((td, j) => {
        if (td.tagName === 'TD' && td.colSpan === 1 && kepala[j]) td.dataset.label = kepala[j].textContent;
      });
    });
    nav.hidden = baris.length <= 5;
    info.textContent = `Halaman ${hal} dari ${jumlahHal} (${baris.length} data)`;
    mundur.disabled = hal === 1;
    maju.disabled = hal === jumlahHal;
  }

  select.onchange = () => { ukuran = Number(select.value); hal = 1; atur(); };
  mundur.onclick = () => { hal--; atur(); };
  maju.onclick = () => { hal++; atur(); };
  new MutationObserver(atur).observe(isi, { childList: true });
  if (id === 'tbodyPemilih') document.getElementById('cariPemilih').addEventListener('input', () => { hal = 1; });
  atur();
}
['tbodyKandidat', 'tbodyPemilih', 'tbodyPreviewImport', 'tbodyPerKandidat', 'hasilSuaraWrap'].forEach(pasangPagination);

const menu = document.getElementById('menuAdmin');
const tombolMenu = document.getElementById('btnMenu');
function bukaMenu(buka) {
  menu.classList.toggle('buka', buka);
  tombolMenu.setAttribute('aria-expanded', buka);
}
tombolMenu.addEventListener('click', () => bukaMenu(!menu.classList.contains('buka')));
menu.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  document.getElementById('menuAktif').textContent = b.textContent;
  bukaMenu(false);
}));
document.addEventListener('click', e => { if (!menu.contains(e.target)) bukaMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') bukaMenu(false); });
