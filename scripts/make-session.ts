/** Buat token sesi untuk akun amir (hanya untuk uji HTTP lokal). Cetak token ke stdout. */
import { randomBytes } from "crypto";
import { getStore, saveStore } from "../src/lib/store";

async function main() {
  const s = await getStore();
  const token = randomBytes(32).toString("hex");
  s.sessions.push({ token, userId: 1, createdAt: new Date().toISOString() });
  await saveStore(s);
  console.log(token);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
