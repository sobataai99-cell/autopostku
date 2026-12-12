import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// DATABASE_URL diisi dari .env.local (lokal) / Vercel Environment Variables.
// Runtime aplikasi (src/lib/store.ts) membaca DATABASE_URL yang sama:
// ada = Store persisten di Neon (tabel KV app_store), tidak ada = file
// lokal data/store.json untuk uji lokal. Klien Drizzle di sini dipakai
// seed (src/db/seed.ts); kalau DATABASE_URL kosong, db = null.
const url = process.env.DATABASE_URL;

export const db = url ? drizzle(neon(url), { schema }) : null;
export const hasDb = Boolean(url);
export { schema };
