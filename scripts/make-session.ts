/** Buat token sesi untuk akun amir (hanya untuk uji HTTP lokal). Cetak token ke stdout. */
import { randomBytes } from "crypto";
import { getStore, saveStore } from "../src/lib/store";

const s = getStore();
const token = randomBytes(32).toString("hex");
s.sessions.push({ token, userId: 1, createdAt: new Date().toISOString() });
saveStore(s);
console.log(token);
