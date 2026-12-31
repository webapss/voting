const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pesan = m => $('alertBox').innerHTML = m ? `<div class="alert error">${esc(m)}</div>` : '';

$('btnHitung').onclick = async () => {
  const btn = $('btnHitung');
  btn.disabled = true; pesan('');
  try {
    const res = await apiPost({ action: 'hitungPublik' });
    if (!res.success) { pesan(res.message); btn.disabled = false; return; }
    btn.hidden = true;
    $('judul').textContent = res.nama_pemilihan || 'Hitung Suara';
    hitungMundur(res.durasi, () => tampilkan(res));
  } catch (e) {
    pesan('Gagal menghubungi server, coba lagi.'); btn.disabled = false;
  }
};

function hitungMundur(detik, selesai) {
  const akhir = Date.now() + detik * 1000;
  const el = $('mundur');
  $('loading').hidden = false;
  (function tik() {
    const sisa = Math.max(0, Math.ceil((akhir - Date.now()) / 1000));
    el.textContent = String(Math.floor(sisa / 60)).padStart(2, '0') + ':' + String(sisa % 60).padStart(2, '0');
    if (sisa > 0) return setTimeout(tik, 200);
    $('loading').hidden = true;
    selesai();
  })();
}

function tampilkan(res) {
  const nama = k => [k.nama_ketua, k.nama_wakil1, k.nama_wakil2].filter(Boolean).map(esc).join(' &amp; ');
  const max = Math.max(0, ...res.results.map(k => k.jumlah_suara));
  const juara = res.results.filter(k => max > 0 && k.jumlah_suara === max);
  const total = res.results.reduce((a, k) => a + k.jumlah_suara, 0);
  const judul = !juara.length ? 'Belum ada suara masuk'
    : juara.length > 1 ? 'Hasil seri' : '🏆 Pemenang: Pasangan No. ' + esc(juara[0].no_urut);

  $('hasil').innerHTML = `<h2 class="judul-juara">${judul}</h2>
    <p class="muted">${res.total_sudah_memilih} dari ${res.total_pemilih} pemilih sudah memilih</p>
    <div class="grid cols-2">${res.results.map(k => {
      const pct = total ? (k.jumlah_suara / total * 100).toFixed(1) : 0;
      return `<div class="card kandidat-card ${juara.includes(k) ? (juara.length === 1 ? 'juara tunggal' : 'juara') : ''}">
        <div class="nomor">${esc(k.no_urut)}</div>
        ${k.foto ? `<img src="${esc(k.foto)}" alt="Foto pasangan ${esc(k.no_urut)}">` : ''}
        <h3>${nama(k)}</h3>
        <div class="angka">${k.jumlah_suara}</div><div>suara (${pct}%)</div>
        <div class="bar-bg" style="width:100%"><div class="bar-fill" style="width:${pct}%;padding:0"></div></div>
      </div>`;
    }).join('')}</div>`;
  $('hasil').hidden = false;
  if (juara.length === 1) taburBintang();
}

function taburBintang() {
  const c = $('bintang'), x = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const warna = ['#f5b301', '#ffd84d', '#1a56db', '#e11d48', '#16a34a'];
  const n = matchMedia('(prefers-reduced-motion: reduce)').matches ? 30 : 180;
  const p = Array.from({ length: n }, () => ({
    x: Math.random() * c.width, y: -Math.random() * c.height, r: 6 + Math.random() * 10,
    v: 2 + Math.random() * 3, a: Math.random() * 6, w: warna[Math.random() * warna.length | 0]
  }));
  const mulai = Date.now();
  (function gambar() {
    x.clearRect(0, 0, c.width, c.height);
    const umur = Date.now() - mulai;
    p.forEach(s => {
      s.y += s.v; s.a += 0.04; s.x += Math.sin(s.a);
      if (s.y > c.height && umur < 7000) s.y = -20;
      x.save(); x.translate(s.x, s.y); x.rotate(s.a); x.fillStyle = s.w; x.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? s.r / 2.3 : s.r, t = i * Math.PI / 5;
        x.lineTo(r * Math.sin(t), -r * Math.cos(t));
      }
      x.fill(); x.restore();
    });
    if (umur < 12000) requestAnimationFrame(gambar); else x.clearRect(0, 0, c.width, c.height);
  })();
}

apiGet({ action: 'publicData' }).then(r => r.success && tampilLogo(r.settings)).catch(() => {});

(async () => {
  try {
    const res = await apiGet({ action: 'statusHitung' });
    if (!res.tersedia) { $('btnHitung').disabled = true; pesan('Hasil baru bisa dihitung setelah waktu pemilihan selesai dan status voting ditutup.'); }
  } catch (e) { pesan('Gagal menghubungi server, muat ulang halaman.'); }
})();
