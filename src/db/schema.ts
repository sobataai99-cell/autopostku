import { integer, jsonb, pgTable, serial, text, timestamp, boolean } from "drizzle-orm/pg-core";

/**
 * AutoPostKu — skema Postgres (Neon, region Singapore), Tahap 1 (self-use).
 * Uang disimpan sebagai integer rupiah. Status video:
 *   draft | siap | terjadwal | tayang | gagal
 * Status jadwal:
 *   terjadwal | siap_tayang | tayang | gagal
 * Status koneksi akun:
 *   manual | belum_terhubung | terhubung
 * Mode pemakaian: self-use dulu — satu pengguna (amir) sampai terbukti works.
 */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  /** Hash kata sandi (scrypt, format salt:hash). Jangan pernah simpan plaintext. */
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull().default(""),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const connectedAccounts = pgTable("connected_accounts", {
  id: serial("id").primaryKey(),
  /** "shopee" | "tiktok" | "google_flow" */
  platform: text("platform").notNull(),
  /** ID akun di platform itu (username / shop id / affiliate id) — diisi manual dulu. */
  accountId: text("account_id").notNull().default(""),
  /** "manual" = hanya ID yang disimpan, OAuth resmi belum tersambung. */
  status: text("status").notNull().default("manual"),
  /** Token OAuth terenkripsi — KOSONG sampai OAuth resmi dihubungkan. */
  accessToken: text("access_token").notNull().default(""),
  shopId: text("shop_id").notNull().default(""),
  affiliateId: text("affiliate_id").notNull().default(""),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  /** "shopee" | "tiktok" | "manual" */
  source: text("source").notNull().default("manual"),
  name: text("name").notNull(),
  price: integer("price").notNull().default(0), // rupiah
  /** URL foto produk (bisa URL Shopee HD atau /uploads/xxx). */
  photoUrl: text("photo_url").notNull().default(""),
  /** Link asli produk (untuk parse shopid/itemid Shopee). */
  productUrl: text("product_url").notNull().default(""),
  shopId: text("shop_id").notNull().default(""),
  /** Shopee itemID — dipakai sebagai Keranjang Oranye. */
  shopeeItemId: text("shopee_item_id").notNull().default(""),
  /** TikTok product ID — dipakai sebagai Keranjang Kuning. */
  tiktokProductId: text("tiktok_product_id").notNull().default(""),
  commissionPercent: integer("commission_percent").notNull().default(0),
  active: boolean("active").notNull().default(true),
  isExample: boolean("is_example").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const basketSettings = pgTable("basket_settings", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  /** Keranjang Oranye (Shopee itemID) yang dipilih dari dropdown katalog. */
  shopeeItemId: text("shopee_item_id").notNull().default(""),
  /** Keranjang Kuning (TikTok product ID) yang dipilih dari dropdown katalog. */
  tiktokProductId: text("tiktok_product_id").notNull().default(""),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const videos = pgTable("videos", {
  id: serial("id").primaryKey(),
  productId: integer("product_id")
    .notNull()
    .references(() => products.id),
  /** Jam slot 07:00 | 10:00 | 13:00 | 16:00 | 19:00 */
  slot: text("slot").notNull(),
  /** Tanggal tayang YYYY-MM-DD */
  date: text("date").notNull(),
  hook: text("hook").notNull(),
  script: text("script").notNull(),
  narration: text("narration").notNull(),
  caption: text("caption").notNull(),
  hashtags: text("hashtags").notNull(),
  /** Hash anti-duplikat dari hook+caption+slot+tanggal. */
  contentHash: text("content_hash").notNull(),
  /** Path file MP4 di /videos/xxx.mp4, kosong bila render gagal / belum. */
  filePath: text("file_path").notNull().default(""),
  width: integer("width").notNull().default(0),
  height: integer("height").notNull().default(0),
  durationSec: integer("duration_sec").notNull().default(0),
  /** Hasil QC sebagai JSON teks: {"resolution":true,"duration":true,"caption":true,"unique":true,"audio":"tanpa-audio"} */
  qcResult: text("qc_result").notNull().default("{}"),
  status: text("status").notNull().default("draft"), // draft | siap | tayang | gagal
  renderNote: text("render_note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const schedules = pgTable("schedules", {
  id: serial("id").primaryKey(),
  videoId: integer("video_id")
    .notNull()
    .references(() => videos.id),
  /** "shopee" | "tiktok" */
  platform: text("platform").notNull(),
  /** Tanggal tayang YYYY-MM-DD */
  date: text("date").notNull(),
  /** Jam slot "07:00" dst */
  slot: text("slot").notNull(),
  status: text("status").notNull().default("terjadwal"), // terjadwal | siap_tayang | tayang | gagal
  /** Alasan gagal / catatan (mis. "API resmi belum terhubung"). */
  note: text("note").notNull().default(""),
  postedAt: timestamp("posted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const credits = pgTable("credits", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  /** Sisa kredit render video. 1 video = 1 kredit. */
  balance: integer("balance").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  /** "trial" | "reguler" | "pro" */
  plan: text("plan").notNull().default("trial"),
  status: text("status").notNull().default("aktif"), // aktif | habis | batal
  startsAt: timestamp("starts_at").defaultNow().notNull(),
  endsAt: timestamp("ends_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  /** "midtrans" | "mayar" | "manual" */
  method: text("method").notNull(),
  /** Nomor order internal, mis. APK-20261211-0001 */
  orderId: text("order_id").notNull().unique(),
  plan: text("plan").notNull(),
  amount: integer("amount").notNull(), // rupiah
  /** "menunggu" | "lunas" | "gagal" | "kedaluwarsa" */
  status: text("status").notNull().default("menunggu"),
  /** Token / URL bayar dari Midtrans Snap, atau link Mayar. */
  payUrl: text("pay_url").notNull().default(""),
  rawNotification: text("raw_notification").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  paidAt: timestamp("paid_at"),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  action: text("action").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * Tabel KV runtime: seluruh Store (src/lib/store.ts) disimpan sebagai satu
 * baris JSONB (id = "main") supaya data persisten di Neon saat live di
 * Vercel. Dibuat otomatis oleh getStore/saveStore (CREATE TABLE IF NOT
 * EXISTS) dan di-seed otomatis kalau barisnya kosong; definisi Drizzle ini
 * + migrasinya hanya supaya skema tercatat rapi.
 */
export const appStore = pgTable("app_store", {
  id: text("id").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
