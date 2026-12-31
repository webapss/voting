// Ganti nilai di bawah ini dengan URL Web App hasil deploy Apps Script Anda.
// Contoh: https://script.google.com/macros/s/AKfycbx.../exec
const API_URL = "https://script.google.com/macros/s/AKfycbxlMhAWtRMNyI9hZcC3y3R-1h04sB_Hns55RefObXInIZ2cDnjFAbafUwD_PDn0m0IflQ/exec";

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
