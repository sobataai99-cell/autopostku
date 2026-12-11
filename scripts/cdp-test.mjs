/** Uji end-to-end AutoPostKu lewat Chromium headless + CDP (tanpa dependensi).
 * Jalankan: node scripts/cdp-test.mjs  (server harus jalan di :3100)
 * Kata sandi dibaca dari .env.local — tidak dicetak.
 */
import { spawn } from "child_process";
import fs from "fs";

const BASE = "http://localhost:3100";
const envLocal = fs.readFileSync(".env.local", "utf8");
const PASSWORD = envLocal.match(/SEED_ADMIN_PASSWORD=(.*)/)?.[1]?.trim() ?? "";
if (!PASSWORD) { console.error("SEED_ADMIN_PASSWORD tidak ditemukan di .env.local"); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${extra}`); }
}

const chrome = spawn("/opt/meta-chromium/chrome", [
  "--headless=new", "--no-sandbox", "--disable-gpu",
  "--remote-debugging-port=9223", "--user-data-dir=/tmp/autopostku-chrome",
  "about:blank",
], { stdio: "ignore" });

async function getWsUrl() {
  for (let i = 0; i < 20; i++) {
    try {
      const list = await (await fetch("http://127.0.0.1:9223/json/list")).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* tunggu */ }
    await sleep(500);
  }
  throw new Error("Chromium tidak merespons CDP");
}

const ws = new WebSocket(await getWsUrl());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let msgId = 0;
const pending = new Map();
const loadResolvers = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === "Page.loadEventFired") { const r = loadResolvers.shift(); if (r) r(); }
};
function send(method, params = {}) {
  return new Promise((resolve) => {
    const id = ++msgId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evalJs(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error("JS error: " + JSON.stringify(r.result.exceptionDetails).slice(0, 300));
  return r.result?.result?.value;
}
async function goto(url) {
  const p = new Promise((res) => loadResolvers.push(res));
  await send("Page.navigate", { url });
  await Promise.race([p, sleep(8000)]);
  await sleep(1200);
}
async function waitForText(text, timeoutMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const body = await evalJs("document.body.innerText");
    if (body && body.includes(text)) return true;
    await sleep(1000);
  }
  return false;
}
async function bodyText() { return (await evalJs("document.body.innerText")) ?? ""; }

try {
  await send("Runtime.enable");
  await send("Page.enable");

  // 1. Login salah -> error; login benar -> Dashboard
  await goto(`${BASE}/login`);
  await evalJs(`document.querySelector('#username').value='amir'`);
  await evalJs(`document.querySelector('#password').value='salah123'`);
  await evalJs(`document.querySelector('button[type=submit]').click()`);
  check("login salah ditolak", await waitForText("Username atau kata sandi salah", 8000));
  await evalJs(`document.querySelector('#password').value=${JSON.stringify(PASSWORD)}`);
  await evalJs(`document.querySelector('button[type=submit]').click()`);
  check("login benar -> Dashboard", await waitForText("Jadwal hari ini", 10000));
  check("URL setelah login adalah /", (await evalJs("location.pathname")) === "/");

  // 2. Tambah produk via link Shopee
  await goto(`${BASE}/katalog`);
  await evalJs(`document.querySelector('#name').value='Kunyit Bubuk'`);
  await evalJs(`document.querySelector('#price').value='18500'`);
  await evalJs(`document.querySelector('#productUrl').value='https://shopee.co.id/Kunyit-Bubuk-Asli-i.777001.888002'`);
  await evalJs(`document.querySelector('#commission').value='7'`);
  await evalJs(`[...document.querySelectorAll('button[type=submit]')].find(b=>b.textContent.includes('Simpan produk')).click()`);
  check("tambah produk via link Shopee", await waitForText("Shop ID 777001", 10000));
  const katalog = await bodyText();
  check("produk Kunyit muncul di daftar", katalog.includes("Kunyit Bubuk") && katalog.includes("888002"));

  // 3. Atur keranjang Kunyit (produk id 4)
  await goto(`${BASE}/keranjang`);
  const keranjangOk = await evalJs(`(()=>{const s=document.querySelector('#shopee-4'); if(!s) return false; s.value='888002'; s.dispatchEvent(new Event('change',{bubbles:true})); const t=document.querySelector('#tiktok-4'); return !!t;})()`);
  check("dropdown keranjang Kunyit ada", keranjangOk === true);
  await evalJs(`[...document.querySelectorAll('button[type=submit]')].find(b=>b.textContent.includes('Simpan Pengaturan Keranjang') && b.closest('li').textContent.includes('Kunyit')).click()`);
  check("simpan keranjang Kunyit", await waitForText("Keranjang \"Kunyit Bubuk\" tersimpan", 8000));

  // 4. Buat 1 video (Kunyit, slot 07:00, tanpa foto -> placeholder)
  await goto(`${BASE}/video`);
  await evalJs(`(()=>{const s=document.querySelector('#productId'); s.value='4'; s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await evalJs(`document.querySelector('button[type=submit]').click()`);
  const videoOk = await waitForText("Video #", 30000);
  const videoBody = await bodyText();
  check("buat video -> hasil tampil", videoOk && videoBody.includes("siap"));
  check("video punya tautan MP4", videoBody.includes("Unduh MP4"));
  check("QC jujur placeholder/audio", videoBody.includes("placeholder") || videoBody.includes("tanpa audio"));

  // 5. Jadwal 1 hari penuh untuk Lada (produk 1)
  await goto(`${BASE}/jadwal`);
  await evalJs(`(()=>{const s=document.querySelector('#productId'); s.value='1'; s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await evalJs(`[...document.querySelectorAll('button[type=submit]')].find(b=>b.textContent.includes('Buat 5 video')).click()`);
  const jadwalOk = await waitForText("terjadwal (Shopee + TikTok)", 120000);
  check("jadwal 5 slot -> 10 antrean", jadwalOk);
  const jadwalBody = await bodyText();
  check("jadwal tampil 07.00-19.00", ["07:00", "10:00", "13:00", "16:00", "19:00"].every((t) => jadwalBody.includes(t)));

  // 6. Tandai sudah tayang (jadwal pertama)
  const marked = await evalJs(`(()=>{const b=[...document.querySelectorAll('button[type=submit]')].find(x=>x.textContent.includes('Tandai sudah tayang')); if(!b) return false; b.click(); return true;})()`);
  check("tombol tandai tayang ada & diklik", marked === true);
  check("status berubah jadi Tayang", await waitForText("Tayang", 8000));

  // 7. Pembayaran tanpa Midtrans -> pesan belum dikonfigurasi
  await goto(`${BASE}/pembayaran`);
  check("halaman pembayaran tampil", (await bodyText()).includes("Midtrans belum dikonfigurasi"));
  await evalJs(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Bayar via Midtrans — Reguler')).click()`);
  check("klik bayar tanpa kunci -> pesan belum dikonfigurasi", await waitForText("belum dikonfigurasi", 8000));

  // 8. Koneksi: simpan ID manual Shopee
  await goto(`${BASE}/koneksi`);
  await evalJs(`document.querySelector('#shopee-account').value='suparasa.id'`);
  await evalJs(`document.querySelector('#shopee-shop').value='100001'`);
  await evalJs(`[...document.querySelectorAll('button[type=submit]')].find(b=>b.textContent.includes('Simpan ID manual')).click()`);
  check("simpan ID manual Shopee", await waitForText("BUKAN koneksi API resmi", 8000));

  console.log(`\nHasil CDP: ${pass} lolos, ${fail} gagal.`);
} catch (e) {
  console.error("ERROR CDP:", e.message);
  fail++;
  console.log(`\nHasil CDP: ${pass} lolos, ${fail} gagal.`);
} finally {
  try { ws.close(); } catch { /* abaikan */ }
  chrome.kill("SIGKILL");
  process.exit(fail > 0 ? 1 : 0);
}
