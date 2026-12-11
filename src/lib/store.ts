import { randomBytes, scryptSync } from "crypto";
import fs from "fs";
import path from "path";
import { DEMO_PRODUCTS, PLANS, type PlanId } from "./seed-data";

/**
 * Penyimpanan Tahap 1 (self-use).
 *
 * Runtime memakai file JSON lokal (data/store.json) — BUKAN Neon — karena
 * proyek Neon memang belum dibuat (sesuai instruksi: jangan buat proyek
 * Neon/Vercel di Tahap 1). Skema Drizzle di src/db/schema.ts + migrasi di
 * drizzle/ + seed Neon di src/db/seed.ts sudah siap untuk saat Neon dibuat;
 * bentuk datanya sama persis dengan tipe di bawah ini.
 */

export type User = { id: number; username: string; passwordHash: string; name: string; active: boolean };
export type ConnectedAccount = { id: number; platform: string; accountId: string; status: string; shopId: string; affiliateId: string; note: string };
export type Product = { id: number; source: string; name: string; price: number; photoUrl: string; productUrl: string; shopId: string; shopeeItemId: string; tiktokProductId: string; commissionPercent: number; active: boolean; isExample: boolean };
export type BasketSetting = { id: number; productId: number; shopeeItemId: string; tiktokProductId: string; active: boolean };
export type Video = { id: number; productId: number; slot: string; date: string; hook: string; script: string; narration: string; caption: string; hashtags: string; contentHash: string; filePath: string; width: number; height: number; durationSec: number; qcResult: string; status: string; renderNote: string; createdAt: string };
export type Schedule = { id: number; videoId: number; platform: string; date: string; slot: string; status: string; note: string; postedAt: string | null };
export type Payment = { id: number; userId: number; method: string; orderId: string; plan: string; amount: number; status: string; payUrl: string; rawNotification: string; createdAt: string; paidAt: string | null };
export type AuditLog = { id: number; userId: number | null; action: string; detail: string; createdAt: string };

export type Store = {
  users: User[];
  sessions: { token: string; userId: number; createdAt: string }[];
  connectedAccounts: ConnectedAccount[];
  products: Product[];
  basketSettings: BasketSetting[];
  videos: Video[];
  schedules: Schedule[];
  credits: { userId: number; balance: number };
  subscription: { userId: number; plan: PlanId; status: string; startsAt: string; endsAt: string | null };
  payments: Payment[];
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
    fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
    fs.writeFileSync(
      path.join(process.cwd(), "data", "initial-password.txt"),
      `AutoPostKu — kata sandi awal akun amir (dibuat otomatis saat seed pertama).\nSegera ganti setelah login pertama.\n\nUsername: amir\nPassword: ${initial}\n`,
      "utf8"
    );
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
    subscription: { userId: 1, plan: "trial", status: "aktif", startsAt: now.toISOString(), endsAt: ends.toISOString() },
    payments: [],
    auditLogs: [{ id: 1, userId: 1, action: "seed", detail: "Data awal AutoPostKu dibuat (produk demo SupaRasa, trial 7 hari).", createdAt: now.toISOString() }],
    settings: { mayar_link: "" },
    seq: { user: 2, account: 3, product: 4, basket: 4, video: 1, schedule: 1, payment: 1, audit: 2 },
  };
}

export function getStore(): Store {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  if (!fs.existsSync(STORE_PATH)) {
    const s = seedStore();
    saveStore(s);
    return s;
  }
  return JSON.parse(fs.readFileSync(STORE_PATH, "utf8")) as Store;
}

export function saveStore(s: Store): void {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(s, null, 2), "utf8");
}

function nextId(s: Store, key: string): number {
  const id = s.seq[key] ?? 1;
  s.seq[key] = id + 1;
  return id;
}

export function addAudit(s: Store, userId: number | null, action: string, detail: string): void {
  s.auditLogs.unshift({ id: nextId(s, "audit"), userId, action, detail, createdAt: new Date().toISOString() });
  s.auditLogs = s.auditLogs.slice(0, 200);
}

export function getUserByUsername(username: string): User | undefined {
  return getStore().users.find((u) => u.username === username && u.active);
}

export function getBasketFor(productId: number): BasketSetting | undefined {
  return getStore().basketSettings.find((b) => b.productId === productId);
}

export function getProduct(id: number): Product | undefined {
  return getStore().products.find((p) => p.id === id);
}

export function activatePlan(s: Store, plan: PlanId, orderId?: string): void {
  const p = PLANS[plan];
  const now = new Date();
  const ends = new Date(now.getTime() + p.days * 24 * 3600 * 1000);
  s.subscription = { userId: 1, plan, status: "aktif", startsAt: now.toISOString(), endsAt: ends.toISOString() };
  s.credits = { userId: 1, balance: s.credits.balance + p.credits };
  addAudit(s, 1, "langganan_aktif", `Paket ${p.label} aktif sampai ${ends.toISOString().slice(0, 10)}${orderId ? ` (order ${orderId})` : ""}. Kredit +${p.credits}.`);
}
