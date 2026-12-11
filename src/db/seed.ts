/**
 * Seed AutoPostKu ke Neon.
 * Jalankan:  npx drizzle-kit migrate && npm run db:seed
 * Membutuhkan DATABASE_URL dan SEED_ADMIN_PASSWORD di .env.local.
 * Seed ini HANYA untuk Neon — mode lokal memakai data/store.json.
 */
import "dotenv/config";
import { db } from "./index";
import * as schema from "./schema";
import { DEMO_PRODUCTS, PLANS } from "@/lib/seed-data";
import { hashPassword } from "@/lib/store";

async function main() {
  if (!db) throw new Error("DATABASE_URL belum diisi di .env.local");
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) throw new Error("SEED_ADMIN_PASSWORD belum diisi di .env.local");

  const [user] = await db
    .insert(schema.users)
    .values({ username: "amir", passwordHash: hashPassword(password), name: "Amir" })
    .onConflictDoNothing()
    .returning({ id: schema.users.id });
  const userId = user?.id ?? 1;

  for (const platform of ["shopee", "tiktok"] as const) {
    await db.insert(schema.connectedAccounts).values({ platform, status: "belum_terhubung" }).onConflictDoNothing();
  }
  for (const p of DEMO_PRODUCTS) {
    await db
      .insert(schema.products)
      .values({
        source: p.source,
        name: p.name,
        price: p.price,
        productUrl: `https://shopee.co.id/product/${p.shopId}/${p.shopeeItemId}`,
        shopId: p.shopId,
        shopeeItemId: p.shopeeItemId,
        tiktokProductId: p.tiktokProductId,
        commissionPercent: p.commissionPercent,
        isExample: true,
      })
      .onConflictDoNothing();
  }
  await db.insert(schema.credits).values({ userId, balance: PLANS.trial.credits }).onConflictDoNothing();
  await db
    .insert(schema.subscriptions)
    .values({ userId, plan: "trial", status: "aktif", endsAt: new Date(Date.now() + 7 * 24 * 3600 * 1000) })
    .onConflictDoNothing();
  await db.insert(schema.auditLogs).values({ userId, action: "seed", detail: "Seed Neon AutoPostKu (produk demo SupaRasa, trial 7 hari)." });
  console.log("Seed Neon selesai. Login: amir (kata sandi dari SEED_ADMIN_PASSWORD).");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
