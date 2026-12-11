/**
 * Data contoh AutoPostKu — produk demo SupaRasa dari story @marbot_99.
 * Harga-harga ini adalah harga PRODUK contoh, bukan harga layanan.
 * Foto: belum ada foto asli — kolom photoUrl kosong; saat membuat video,
 * pengguna mengunggah foto produk sendiri (atau pakai foto placeholder
 * yang dibuat otomatis saat render, ditandai jelas di video).
 */

export const DEMO_PRODUCTS = [
  { name: "Lada Putih Bubuk", price: 21750, source: "shopee" as const, shopId: "100001", shopeeItemId: "100001001", tiktokProductId: "", commissionPercent: 5 },
  { name: "Oregano Flakes", price: 20800, source: "shopee" as const, shopId: "100001", shopeeItemId: "100001002", tiktokProductId: "", commissionPercent: 5 },
  { name: "Bawang Merah Bubuk", price: 21000, source: "shopee" as const, shopId: "100001", shopeeItemId: "100001003", tiktokProductId: "", commissionPercent: 5 },
];

export const PLANS = {
  trial: { label: "Trial 7 Hari", price: 0, days: 7, maxProducts: 1, maxVideosPerDay: 1, maxVideosTotal: 7, credits: 7 },
  reguler: { label: "Reguler", price: 149000, days: 30, maxProducts: 5, maxVideosPerDay: 5, maxVideosTotal: 150, credits: 150 },
  pro: { label: "Pro", price: 299000, days: 30, maxProducts: 10, maxVideosPerDay: 10, maxVideosTotal: 300, credits: 300 },
} as const;

export type PlanId = keyof typeof PLANS;
