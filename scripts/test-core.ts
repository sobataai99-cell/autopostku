/** Uji logika inti AutoPostKu (tanpa HTTP). Jalankan: npx tsx scripts/test-core.ts */
import { parseShopeeUrl } from "../src/lib/shopee";
import { generateContent } from "../src/lib/generator";
import { renderVideo } from "../src/lib/video";
import { hashPassword, verifyPassword } from "../src/lib/store";
import { verifyMidtransSignature } from "../src/lib/midtrans";
import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";

const execFileAsync = promisify(execFile);
let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, extra = "") {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${extra}`); }
}

async function main() {
  // 1. Parse link Shopee
  const a = parseShopeeUrl("https://shopee.co.id/Lada-Putih-Bubuk-i.123456.789012");
  check("parse -i.shop.item", a?.shopId === "123456" && a?.itemId === "789012", JSON.stringify(a));
  const b = parseShopeeUrl("https://shopee.co.id/product/555/666?x=1");
  check("parse /product/shop/item", b?.shopId === "555" && b?.itemId === "666", JSON.stringify(b));
  check("parse link pendek ditolak", parseShopeeUrl("https://shope.ee/abc123") === null);
  check("parse link kosong ditolak", parseShopeeUrl("") === null);

  // 2. Generator anti-duplikat: 5 slot harus beda hash + beda hook/caption
  const hashes = new Set<string>();
  const hooks = new Set<string>();
  for (const slot of ["07:00", "10:00", "13:00", "16:00", "19:00"] as const) {
    const g = generateContent("Lada Putih Bubuk", 21750, slot, "2026-12-11", hashes);
    hashes.add(g.contentHash);
    hooks.add(g.hook);
    check(`generator slot ${slot} (varian ${g.variant})`, g.hook.length > 0 && g.caption.length > 0 && g.narration.length > 0);
  }
  check("5 slot hash unik", hashes.size === 5);
  check("5 slot hook unik", hooks.size === 5);
  const dup = generateContent("Lada Putih Bubuk", 21750, "07:00", "2026-12-11", hashes);
  check("hash yang sama ditolak / varian digeser", dup.variant !== 0 || !hashes.has(dup.contentHash), `variant=${dup.variant}`);

  // 3. Password scrypt
  const h = hashPassword("rahasia123");
  check("scrypt verify benar", verifyPassword("rahasia123", h));
  check("scrypt verify salah ditolak", !verifyPassword("salah", h));

  // 4. Signature Midtrans (kunci hanya di proses tes ini, bukan di file)
  process.env.MIDTRANS_SERVER_KEY = "tes-kunci-lokal-saja";
  const { createHash } = await import("crypto");
  const sig = createHash("sha512").update("APK-20261211-0001" + "200" + "149000" + "tes-kunci-lokal-saja").digest("hex");
  check("midtrans signature valid", verifyMidtransSignature("APK-20261211-0001", "200", "149000", sig));
  check("midtrans signature palsu ditolak", !verifyMidtransSignature("APK-20261211-0001", "200", "149000", "0".repeat(128)));

  // 5. Render video nyata (ffmpeg) — placeholder karena tanpa foto
  const r = await renderVideo({ videoId: 999, photoPath: null, productName: "Lada Putih Bubuk", hook: "Pagi-pagi nemu ini, langsung pengen coba!" });
  check("render ffmpeg ok", r.ok === true, JSON.stringify(r).slice(0, 300));
  if (r.ok) {
    check("render 1080x1920", r.width === 1080 && r.height === 1920, `${r.width}x${r.height}`);
    check("render durasi 10 dtk", r.durationSec === 10, String(r.durationSec));
    const qc = r.qc as Record<string, unknown>;
    check("QC resolusi+durasi lolos", qc.resolution === true && qc.duration === true);
    check("QC audio jujur tanpa-audio", qc.audio === "tanpa-audio");
    const probe = await execFileAsync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,duration", "-of", "json", path.join(process.cwd(), "public", r.filePath)]);
    const j = JSON.parse(probe.stdout) as { streams: { width: number; height: number }[] };
    check("ffprobe independen cocok", j.streams[0].width === 1080 && j.streams[0].height === 1920);
    fs.unlinkSync(path.join(process.cwd(), "public", r.filePath));
  }
  const ph = path.join(process.cwd(), "public", "uploads", "placeholder-999.png");
  if (fs.existsSync(ph)) fs.unlinkSync(ph);

  console.log(`\nHasil: ${pass} lolos, ${fail} gagal.`);
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
