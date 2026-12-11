# AutoPostKu — 1 Foto, 2 Keranjang (Tahap 1, Self-Use)

1 foto produk jadi video jualan, terjadwal otomatis ke TikTok (Keranjang Kuning)
dan Shopee Video (Keranjang Oranye). Konsep dari blueprint Pabrik AutoPost AI
(story @marbot_99, 10 Des 2026) — dibangun sendiri dengan nama AutoPostKu.

**Dipakai sendiri dulu sampai terbukti works. Sistem penjualan dipikirkan belakangan.**

## Yang sudah jalan di Tahap 1

- Login sederhana (username/password, akun awal `amir`).
- Dashboard: video hari ini, sisa kredit, produk aktif, paket, status akun Shopee/TikTok, jadwal hari ini.
- Katalog produk Shopee & TikTok: tempel link Shopee (Shop ID + Item ID ter-parse otomatis),
  tambah manual, filter + pagination 10/halaman.
- Atur Keranjang: per produk pilih Keranjang Oranye (Shopee Item ID) dan Keranjang Kuning
  (TikTok Product ID) dari dropdown, tombol Simpan.
- Buat Video: dari 1 foto → hook 3 detik, naskah 10 detik, narasi, caption + hashtag
  (template anti-duplikat per slot), render MP4 vertikal 1080x1920 10 detik pakai ffmpeg
  (zoom halus + teks hook), QC resolusi/durasi/caption/hash. Tanpa audio di Tahap 1.
- Jadwal Otomatis: 5 slot/hari 07.00/10.00/13.00/16.00/19.00 WIB, antrean per platform
  (Shopee Video + TikTok), status Draft/Terjadwal/Siap/Tayang/Gagal, tombol "Tandai sudah tayang".
- Hubungkan Akun: status koneksi, simpan Shop ID / Affiliate ID manual. **Tanpa password Shopee/TikTok.**
- Pembayaran otomatis: Midtrans Snap + webhook (aktivasi paket otomatis saat lunas).
  Kalau kunci Midtrans kosong, halaman menampilkan "belum dikonfigurasi" — tidak pura-pura berhasil.
  Fallback link Mayar bisa diisi di Pengaturan.

## Yang JUJUR belum otomatis di Tahap 1

- **Posting ke TikTok/Shopee belum otomatis penuh** — API resmi belum terhubung (butuh
  kredensial Shopee Open Platform / TikTok for Developers). Antrean menyiapkan video +
  caption + keranjang; pengguna mengunggah lewat aplikasi Shopee/TikTok lalu menandai tayang.
- **Shopee di situs aslinya belum terverifikasi** — di story diklaim ada, di situs
  pabrikautopost.my.id (dicek 11 Des 2026) kata "Shopee" tidak ditemukan. Integrasi Shopee
  di sini memakai ID manual + antrean; jalur API resmi diverifikasi di Tahap 2.
- **Video AI Google Flow belum dipakai** — Tahap 1 memakai render slideshow ffmpeg.
  Narasi hanya teks (belum ada TTS/audio).
- **Komisi affiliate** dibayar Shopee/TikTok, bukan aplikasi ini. Aplikasi ini belum
  menampilkan angka komisi (belum ada API) — jangan mengarangnya.

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # isi SEED_ADMIN_PASSWORD (kata sandi awal amir)
npm run dev                  # http://localhost:3000
npm run build                # uji build
```

Kata sandi awal akun `amir` dicatat di `DEPLOY_CHECKLIST.md`. Ganti setelah login pertama.

## Database

- Tanpa `DATABASE_URL`, aplikasi memakai penyimpanan lokal `data/store.json`
  (pola yang sama seperti OperationKu tanpa Neon). File ini jangan dibagikan.
- Skema Drizzle + migrasi sudah siap di `src/db/schema.ts` dan `drizzle/`.
  Saat proyek Neon dibuat:
  ```bash
  npx drizzle-kit migrate
  npm run db:seed
  ```

## Stack

Next.js 16 + TypeScript + Tailwind 4 + Drizzle ORM + Neon Postgres (siap) + ffmpeg.
Sidebar navy #0a0f38, "by Rancang Alur". Angka besar memakai `clamp`, bukan `text-3xl`.
