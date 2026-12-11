import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// DATABASE_URL diisi dari .env.local (lokal) / Vercel Environment Variables.
// Kalau belum diisi, db = null dan aplikasi memakai penyimpanan lokal
// (data/store.json) sehingga `npm run build` dan uji lokal tetap jalan
// tanpa Neon — pola yang sama seperti OperationKu tanpa DATABASE_URL.
// Skema Drizzle + migrasi tetap disiapkan untuk saat Neon dibuat.
const url = process.env.DATABASE_URL;

export const db = url ? drizzle(neon(url), { schema }) : null;
export const hasDb = Boolean(url);
export { schema };
