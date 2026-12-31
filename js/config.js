// Ganti nilai di bawah ini dengan URL Web App hasil deploy Apps Script Anda.
// Contoh: https://script.google.com/macros/s/AKfycbx.../exec
const API_URL = "https://script.google.com/macros/s/AKfycbzPlTQS3TRx_d0dpdCIUeiEYFu9z3FL8EeN7FO4aSeu6m81QwQ6jdjxWjXMAgfC6oxoTQ/exec";

// Helper panggilan ke API (GET untuk membaca data, POST untuk aksi/tulis data)
async function apiGet(params) {
  const url = new URL(API_URL);
  Object.keys(params || {}).forEach(k => url.searchParams.set(k, params[k]));
  const res = await fetch(url.toString(), { method: "GET" });
  return res.json();
}

async function apiPost(payload) {
  // body dikirim sebagai string tanpa header Content-Type eksplisit
  // agar browser tidak melakukan CORS preflight (Apps Script tidak menangani OPTIONS)
  const res = await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return res.json();
}

// Logo opsional di bagian atas halaman
const DAFTAR_LOGO = [['logo_pemda', 'Logo Pemda'], ['logo_sekolah', 'Logo Sekolah'], ['logo_osis', 'Logo OSIS']];
function tampilLogo(settings) {
  const wadah = document.getElementById('logos');
  wadah.innerHTML = '';
  DAFTAR_LOGO.forEach(([key, nama]) => {
    if (!String(settings[key] || '').startsWith('data:image/')) return;
    const img = new Image();
    img.src = settings[key];
    img.alt = nama;
    wadah.appendChild(img);
  });
}
