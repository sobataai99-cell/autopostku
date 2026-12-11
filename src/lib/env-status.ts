/** Status konfigurasi — hanya mengecek ADA/TIDAKNYA env, tidak pernah menampilkan nilainya. */
export type EnvStatus = { key: string; label: string; configured: boolean; hint: string };

export function envStatus(): EnvStatus[] {
  const has = (k: string) => Boolean(process.env[k]);
  return [
    { key: "DATABASE_URL", label: "Database Neon", configured: has("DATABASE_URL"), hint: "Kosong = mode lokal (data/store.json). Isi untuk memakai Neon." },
    { key: "SHOPEE_PARTNER_ID", label: "Shopee Partner ID", configured: has("SHOPEE_PARTNER_ID"), hint: "Daftar di Shopee Open Platform. Tanpa ini, Shopee BELUM TERHUBUNG API." },
    { key: "SHOPEE_PARTNER_KEY", label: "Shopee Partner Key", configured: has("SHOPEE_PARTNER_KEY"), hint: "Jangan pernah isi password akun Shopee." },
    { key: "TIKTOK_CLIENT_KEY", label: "TikTok Client Key", configured: has("TIKTOK_CLIENT_KEY"), hint: "Daftar di TikTok for Developers. Tanpa ini, TikTok BELUM TERHUBUNG API." },
    { key: "TIKTOK_CLIENT_SECRET", label: "TikTok Client Secret", configured: has("TIKTOK_CLIENT_SECRET"), hint: "Simpan di server saja, jangan diumbar." },
    { key: "MIDTRANS_SERVER_KEY", label: "Midtrans Server Key", configured: has("MIDTRANS_SERVER_KEY"), hint: "Tanpa ini, pembayaran menampilkan 'belum dikonfigurasi'." },
    { key: "MIDTRANS_CLIENT_KEY", label: "Midtrans Client Key", configured: has("MIDTRANS_CLIENT_KEY"), hint: "Dipakai halaman bayar (Snap.js)." },
    { key: "MAYAR_LINK", label: "Link Mayar (fallback)", configured: has("MAYAR_LINK"), hint: "Atau isi lewat Pengaturan. Dipakai kalau Midtrans belum aktif." },
  ];
}
