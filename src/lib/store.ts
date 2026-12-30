import { randomBytes, scryptSync } from "crypto";
import fs from "fs";
import path from "path";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { DEMO_PRODUCTS, PLANS, type PlanId } from "./seed-data";

/**
 * Penyimpanan AutoPostKu.
 *
 * - Kalau DATABASE_URL ada (live di Vercel): seluruh Store disimpan permanen
 *   di Neon sebagai satu baris JSONB di tabel KV `app_store` (id = "main").
 *   Tabel dibuat otomatis (CREATE TABLE IF NOT EXISTS) dan barisnya di-seed
 *   otomatis kalau masih kosong. Ini wajib di Vercel karena filesystem
 *   serverless tidak persisten.
 * - Kalau DATABASE_URL tidak ada (uji lokal): tetap memakai file JSON lokal
 *   data/store.json seperti sebelumnya.
 *
 * Bentuk datanya sama persis dengan tipe Store di bawah ini di kedua mode.
 */

export type User = { id: number; username: string; passwordHash: string; name: string; active: boolean };
export type ConnectedAccount = { id: number; platform: string; accountId: string; status: string; shopId: string; affiliateId: string; note: string };
export type Product = { id: number; source: string; name: string; price: number; photoUrl: string; productUrl: string; shopId: string; shopeeItemId: string; tiktokProductId: string; commissionPercent: number; active: boolean; isExample: boolean };
export type BasketSetting = { id: number; productId: number; shopeeItemId: string; tiktokProductId: string; active: boolean };
export type Video = { id: number; productId: number; slot: string; date: string; hook: string; script: string; narration: string; caption: string; hashtags: string; contentHash: string; filePath: string; width: number; height: number; durationSec: number; qcResult: string; status: string; renderNote: string; createdAt: string; creditLotId?: number | null; creditReturned?: boolean };
export type Schedule = { id: number; videoId: number; platform: string; date: string; slot: string; status: string; note: string; postedAt: string | null; cancelledAt?: string | null; cancelReason?: string };
export type Payment = { id: number; userId: number; method: string; orderId: string; plan: string; amount: number; status: string; payUrl: string; rawNotification: string; createdAt: string; paidAt: string | null; creditsGranted?: number; creditsPulled?: number; refundedAmount?: number; reference?: string };
export type AuditLog = { id: number; userId: number | null; action: string; detail: string; createdAt: string };
/** Lot kredit: kredit yang lahir dari satu pembayaran/aktivasi, supaya refund
 * hanya menarik sisa yang belum terpakai dari pembayaran itu (snapshot). */
export type CreditLot = { id: number; source: string; paymentId: number | null; plan: string; granted: number; remaining: number; createdAt: string };
/** Dokumen pembalik (standar pembalikan transaksi): batal/refund tidak menghapus
 * dokumen asal, melainkan membuat dokumen baru bertanggal baru yang terhubung. */
export type Reversal = { id: number; code: string; kind: string; paymentId: number | null; orderId: string; scheduleId: number | null; amount: number; creditsPulled: number; creditsReturned: number; reason: string; actorId: number | null; actorName: string; approvedBy: string; createdAt: string };

export type Store = {
  users: User[];
  sessions: { token: string; userId: number; createdAt: string }[];
  connectedAccounts: ConnectedAccount[];
  products: Product[];
  basketSettings: BasketSetting[];
  videos: Video[];
  schedules: Schedule[];
  credits: { userId: number; balance: number };
  subscription: { userId: number; plan: PlanId; status: string; startsAt: string; endsAt: string | null; sourcePaymentId?: number | null };
  payments: Payment[];
  creditLots: CreditLot[];
  reversals: Reversal[];
  auditLogs: AuditLog[];
  settings: Record<string, string>;
  seq: Record<string, number>;
};

const STORE_PATH = path.join(process.cwd(), "data", "store.json");

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const hash = scryptSync(password, parts[1], 64).toString("hex");
  return hash === parts[2];
}

function seedStore(): Store {
  // Kata sandi awal: dari env SEED_ADMIN_PASSWORD; kalau tidak ada, dibuat
  // acak dan ditulis ke data/initial-password.txt (file lokal, jangan dibagikan).
  let initial = process.env.SEED_ADMIN_PASSWORD || "";
  if (!initial) {
    initial = randomBytes(9).toString("base64url");
    try {
      fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
      fs.writeFileSync(
        path.join(process.cwd(), "data", "initial-password.txt"),
        `AutoPostKu — kata sandi awal akun amir (dibuat otomatis saat seed pertama).\nSegera ganti setelah login pertama.\n\nUsername: amir\nPassword: ${initial}\n`,
        "utf8"
      );
    } catch {
      // Di Vercel filesystem tidak persisten / bisa gagal tulis. Seed tidak
      // boleh ikut gagal hanya karena file catatan ini; di live kata sandi
      // awal harus datang dari env SEED_ADMIN_PASSWORD.
    }
  }
  const now = new Date();
  const ends = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
  const products: Product[] = DEMO_PRODUCTS.map((p, i) => ({
    id: i + 1,
    source: p.source,
    name: p.name,
    price: p.price,
    photoUrl: "",
    productUrl: p.shopId && p.shopeeItemId ? `https://shopee.co.id/product/${p.shopId}/${p.shopeeItemId}` : "",
    shopId: p.shopId,
    shopeeItemId: p.shopeeItemId,
    tiktokProductId: p.tiktokProductId,
    commissionPercent: p.commissionPercent,
    active: true,
    isExample: true,
  }));
  return {
    users: [{ id: 1, username: "amir", passwordHash: hashPassword(initial), name: "Amir", active: true }],
    sessions: [],
    connectedAccounts: [
      { id: 1, platform: "shopee", accountId: "", status: "belum_terhubung", shopId: "", affiliateId: "", note: "Isi Shop ID / Affiliate ID manual, atau hubungkan OAuth resmi setelah kredensial Shopee diisi." },
      { id: 2, platform: "tiktok", accountId: "", status: "belum_terhubung", shopId: "", affiliateId: "", note: "Isi username TikTok / Shop ID manual, atau hubungkan OAuth resmi setelah kredensial TikTok diisi." },
    ],
    products,
    basketSettings: products.map((p, i) => ({ id: i + 1, productId: p.id, shopeeItemId: p.shopeeItemId, tiktokProductId: p.tiktokProductId, active: true })),
    videos: [],
    schedules: [],
    credits: { userId: 1, balance: PLANS.trial.credits },
    subscription: { userId: 1, plan: "trial", status: "aktif", startsAt: now.toISOString(), endsAt: ends.toISOString(), sourcePaymentId: null },
    payments: [],
    creditLots: [{ id: 1, source: "trial", paymentId: null, plan: "trial", granted: PLANS.trial.credits, remaining: PLANS.trial.credits, createdAt: now.toISOString() }],
    reversals: [],
    auditLogs: [{ id: 1, userId: 1, action: "seed", detail: "Data awal AutoPostKu dibuat (produk demo SupaRasa, trial 7 hari).", createdAt: now.toISOString() }],
    settings: { mayar_link: "", refund_approval_threshold: "200000" },
    seq: { user: 2, account: 3, product: 4, basket: 4, video: 1, schedule: 1, payment: 1, audit: 2, lot: 2, reversal: 1 },
  };
}

const APP_STORE_ID = "main";

// Klien Neon + janji pembuatan tabel di-cache per DATABASE_URL supaya
// CREATE TABLE tidak dijalankan di setiap baca/tulis dalam satu proses.
// Di serverless cache ini hanya hidup selama instance hangat; instance
// dingin berikutnya menjalankan CREATE TABLE IF NOT EXISTS lagi (aman).
let cachedSql: NeonQueryFunction<false, false> | null = null;
let cachedUrl = "";
let ensureTablePromise: Promise<void> | null = null;

function neonSql(): NeonQueryFunction<false, false> | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (!cachedSql || cachedUrl !== url) {
    cachedSql = neon(url);
    cachedUrl = url;
    ensureTablePromise = null;
  }
  return cachedSql;
}

async function ensureAppStoreTable(sql: NeonQueryFunction<false, false>): Promise<void> {
  if (!ensureTablePromise) {
    ensureTablePromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS app_store (
          id text PRIMARY KEY,
          data jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now()
        )
      `;
    })().catch((e) => {
      // Jangan cache kegagalan: panggilan berikutnya harus mencoba lagi.
      ensureTablePromise = null;
      throw e;
    });
  }
  return ensureTablePromise;
}

/**
 * Data live lama belum punya creditLots/reversals. Lengkapi di memori setiap
 * dibaca (tanpa mengubah arti data lama): saldo kredit yang sudah ada jadi
 * satu lot "saldo_awal", supaya pemakaian/refund berikutnya tercatat per lot.
 * Tersimpan permanen pada saveStore berikutnya.
 */
export function ensureStoreShape(s: Store): Store {
  if (!Array.isArray(s.creditLots)) s.creditLots = [];
  if (!Array.isArray(s.reversals)) s.reversals = [];
  if (!s.settings) s.settings = {};
  if (s.settings.refund_approval_threshold === undefined) s.settings.refund_approval_threshold = "200000";
  if (!s.seq) s.seq = {};
  if (!s.seq.lot) s.seq.lot = s.creditLots.reduce((m, l) => Math.max(m, l.id), 0) + 1;
  if (!s.seq.reversal) s.seq.reversal = s.reversals.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  const lotSum = s.creditLots.reduce((a, l) => a + l.remaining, 0);
  if (s.credits.balance > lotSum) {
    // Saldo lama yang belum tercatat lot-nya (atau selisih warisan).
    s.creditLots.push({ id: s.seq.lot++, source: "saldo_awal", paymentId: null, plan: s.subscription?.plan ?? "trial", granted: s.credits.balance - lotSum, remaining: s.credits.balance - lotSum, createdAt: new Date().toISOString() });
  }
  return s;
}

function getStoreFromFile(): Store {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  if (!fs.existsSync(STORE_PATH)) {
    const s = seedStore();
    saveStoreToFile(s);
    return s;
  }
  return ensureStoreShape(JSON.parse(fs.readFileSync(STORE_PATH, "utf8")) as Store);
}

function saveStoreToFile(s: Store): void {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(s, null, 2), "utf8");
}

export async function getStore(): Promise<Store> {
  const sql = neonSql();
  if (!sql) return getStoreFromFile();

  await ensureAppStoreTable(sql);
  const rows = (await sql`SELECT data FROM app_store WHERE id = ${APP_STORE_ID}`) as { data: Store }[];
  if (rows.length > 0 && rows[0].data) return ensureStoreShape(rows[0].data);

  // Baris masih kosong: seed otomatis. ON CONFLICT DO NOTHING menjaga dua
  // instance yang seed bersamaan tidak saling menimpa; yang kalah balapan
  // membaca ulang baris pemenang.
  const seeded = seedStore();
  const inserted = (await sql`
    INSERT INTO app_store (id, data, updated_at)
    VALUES (${APP_STORE_ID}, ${JSON.stringify(seeded)}::jsonb, now())
    ON CONFLICT (id) DO NOTHING
    RETURNING data
  `) as { data: Store }[];
  if (inserted.length > 0) return ensureStoreShape(inserted[0].data);

  const reread = (await sql`SELECT data FROM app_store WHERE id = ${APP_STORE_ID}`) as { data: Store }[];
  if (reread.length > 0 && reread[0].data) return ensureStoreShape(reread[0].data);
  return seeded;
}

export async function saveStore(s: Store): Promise<void> {
  const sql = neonSql();
  if (!sql) {
    saveStoreToFile(s);
    return;
  }

  await ensureAppStoreTable(sql);
  await sql`
    INSERT INTO app_store (id, data, updated_at)
    VALUES (${APP_STORE_ID}, ${JSON.stringify(s)}::jsonb, now())
    ON CONFLICT (id) DO UPDATE
      SET data = EXCLUDED.data,
          updated_at = now()
  `;
}

export function nextId(s: Store, key: string): number {
  const id = s.seq[key] ?? 1;
  s.seq[key] = id + 1;
  return id;
}

/**
 * Link Mayar efektif: isian Pengaturan menang; env MAYAR_LINK hanya fallback
 * selama pengguna belum pernah mengosongkan dari Pengaturan
 * (mayar_link_disabled = "1" mematikan fallback env juga).
 */
export function mayarLink(s: Store): string {
  if (s.settings?.mayar_link_disabled === "1") return "";
  return s.settings?.mayar_link || process.env.MAYAR_LINK || "";
}

export function addAudit(s: Store, userId: number | null, action: string, detail: string): void {
  s.auditLogs.unshift({ id: nextId(s, "audit"), userId, action, detail, createdAt: new Date().toISOString() });
  s.auditLogs = s.auditLogs.slice(0, 200);
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  return (await getStore()).users.find((u) => u.username === username && u.active);
}

export async function getBasketFor(productId: number): Promise<BasketSetting | undefined> {
  return (await getStore()).basketSettings.find((b) => b.productId === productId);
}

export async function getProduct(id: number): Promise<Product | undefined> {
  return (await getStore()).products.find((p) => p.id === id);
}

/** Tambah kredit sebagai lot baru yang terhubung ke pembayaran asalnya. */
export function grantCredits(s: Store, plan: PlanId, credits: number, paymentId: number | null, source: string): CreditLot {
  ensureStoreShape(s);
  const lot: CreditLot = { id: nextId(s, "lot"), source, paymentId, plan, granted: credits, remaining: credits, createdAt: new Date().toISOString() };
  s.creditLots.push(lot);
  s.credits.balance += credits;
  return lot;
}

/**
 * Pakai 1 kredit render. Diambil dari lot terbaru dulu (paket yang sedang
 * aktif), supaya sisa lot pembayaran terakhir = yang belum terpakai dari
 * pembayaran itu dan refund menarik angka yang persis.
 * Mengembalikan id lot asal, atau null kalau saldo kosong.
 */
export function consumeCredit(s: Store): number | null {
  ensureStoreShape(s);
  if (s.credits.balance < 1) return null;
  for (let i = s.creditLots.length - 1; i >= 0; i--) {
    if (s.creditLots[i].remaining > 0) {
      s.creditLots[i].remaining -= 1;
      s.credits.balance -= 1;
      return s.creditLots[i].id;
    }
  }
  // Saldo ada tapi lot kosong (data warisan tak sinkron): tetap kurangi saldo.
  s.credits.balance -= 1;
  return null;
}

export function activatePlan(s: Store, plan: PlanId, orderId?: string, paymentId?: number | null): void {
  const p = PLANS[plan];
  const now = new Date();
  const ends = new Date(now.getTime() + p.days * 24 * 3600 * 1000);
  s.subscription = { userId: 1, plan, status: "aktif", startsAt: now.toISOString(), endsAt: ends.toISOString(), sourcePaymentId: paymentId ?? null };
  grantCredits(s, plan, p.credits, paymentId ?? null, paymentId ? "pembayaran" : "manual");
  const pay = paymentId ? s.payments.find((x) => x.id === paymentId) : undefined;
  if (pay) pay.creditsGranted = p.credits; // snapshot: master berubah tidak mengubah transaksi lama
  addAudit(s, 1, "langganan_aktif", `Paket ${p.label} aktif sampai ${ends.toISOString().slice(0, 10)}${orderId ? ` (order ${orderId})` : ""}. Kredit +${p.credits}.`);
}
