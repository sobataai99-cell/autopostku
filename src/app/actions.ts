"use server";

import fs from "fs";
import path from "path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getStore, saveStore, addAudit, getProduct, consumeCredit, hashPassword, verifyPassword, type Video } from "@/lib/store";
import { refundPayment, manualActivate, cancelSchedule } from "@/lib/reversal";
import { login as doLogin, logout as doLogout, requireUser, getSessionUser } from "@/lib/auth";
import { parseShopeeUrl } from "@/lib/shopee";
import { generateContent } from "@/lib/generator";
import { renderVideo } from "@/lib/video";
import { SLOTS, todayIso, type Slot } from "@/lib/format";
import { PLANS, type PlanId } from "@/lib/seed-data";
import { createSnapTransaction, midtransConfigured, nextOrderId } from "@/lib/midtrans";

export async function loginAction(_prev: { error?: string } | null, form: FormData) {
  const r = await doLogin(String(form.get("username") || ""), String(form.get("password") || ""));
  if (!r.ok) return { error: r.error };
  redirect("/");
}

export async function logoutAction() {
  await doLogout();
  redirect("/login");
}

export async function changePasswordAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return { error: "Sesi login sudah habis. Silakan login ulang dulu, lalu coba lagi." };
  const currentPassword = String(form.get("currentPassword") || "");
  const newPassword = String(form.get("newPassword") || "");
  const confirmPassword = String(form.get("confirmPassword") || "");
  if (!currentPassword) return { error: "Kata sandi saat ini wajib diisi." };
  if (newPassword.length < 8) return { error: "Kata sandi baru minimal 8 karakter." };
  if (newPassword !== confirmPassword) return { error: "Ulangan kata sandi baru tidak sama. Periksa lagi, lalu coba simpan." };
  const s = await getStore();
  const user = s.users.find((u) => u.id === sessionUser.id && u.active);
  if (!user) return { error: "Akun tidak ditemukan. Silakan login ulang dulu." };
  if (!verifyPassword(currentPassword, user.passwordHash)) {
    return { error: "Kata sandi saat ini salah. Periksa lagi, lalu coba simpan." };
  }
  user.passwordHash = hashPassword(newPassword);
  addAudit(s, user.id, "kata_sandi_ganti", "Kata sandi akun diganti dari halaman Pengaturan.");
  await saveStore(s);
  revalidatePath("/pengaturan");
  return { ok: "Kata sandi berhasil diganti. Mulai sekarang login pakai kata sandi yang baru." };
}

export async function addProductAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const name = String(form.get("name") || "").trim();
  // Number(), bukan parseInt(): input type=number bisa mengirim notasi
  // ilmiah ("1e5") dan parseInt("1e5") = 1 — harga tersimpan Rp1 diam-diam.
  const priceRaw = String(form.get("price") || "").trim();
  const price = priceRaw === "" ? 0 : Number(priceRaw);
  const source = String(form.get("source") || "manual");
  const productUrl = String(form.get("productUrl") || "").trim();
  const photoUrl = String(form.get("photoUrl") || "").trim();
  const commissionRaw = String(form.get("commission") || "").trim();
  const commission = commissionRaw === "" ? 0 : Number(commissionRaw);
  if (!name) return { error: "Nama produk wajib diisi." };
  if (!Number.isFinite(price) || price < 0) return { error: "Harga harus angka Rp0 atau lebih." };
  if (!Number.isFinite(commission) || commission < 0 || commission > 100) return { error: "Komisi affiliate harus angka 0–100 (%)." };
  const parsed = productUrl ? parseShopeeUrl(productUrl) : null;
  if (productUrl && source === "shopee" && !parsed) {
    return { error: "Link Shopee tidak dikenali. Tempel link panjang (…-i.<shopid>.<itemid> atau /product/<shopid>/<itemid>). Link pendek shope.ee tidak bisa di-parse." };
  }
  const manualItemId = String(form.get("shopeeItemId") || "").trim();
  if (parsed && manualItemId && manualItemId !== parsed.itemId) {
    // Jangan diam-diam membuang isian manual: pengguna harus memilih salah satu.
    return { error: `Shopee Item ID manual (${manualItemId}) berbeda dari Item ID di link (${parsed.itemId}). Kosongkan salah satu, lalu simpan lagi.` };
  }
  const s = await getStore();
  const id = s.seq.product++;
  const product = {
    id,
    source,
    name,
    price: Math.round(price),
    photoUrl,
    productUrl,
    shopId: parsed?.shopId ?? String(form.get("shopId") || ""),
    shopeeItemId: parsed?.itemId ?? manualItemId,
    tiktokProductId: String(form.get("tiktokProductId") || "").trim(),
    commissionPercent: Math.round(commission),
    active: true,
    isExample: false,
  };
  s.products.unshift(product);
  s.basketSettings.unshift({ id: s.seq.basket++, productId: id, shopeeItemId: product.shopeeItemId, tiktokProductId: product.tiktokProductId, active: true });
  addAudit(s, user.id, "produk_tambah", `Produk "${name}" ditambahkan (${source}${parsed ? `, shop ${parsed.shopId} / item ${parsed.itemId}` : ""}).`);
  await saveStore(s);
  revalidatePath("/katalog");
  revalidatePath("/keranjang");
  return { ok: `Produk "${name}" tersimpan${parsed ? ` — Shop ID ${parsed.shopId}, Item ID ${parsed.itemId} ter-parse dari link.` : "."}` };
}

export async function deleteProductAction(form: FormData) {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const s = await getStore();
  const p = s.products.find((x) => x.id === id);
  if (!p) return;
  s.products = s.products.filter((x) => x.id !== id);
  s.basketSettings = s.basketSettings.filter((x) => x.productId !== id);
  addAudit(s, user.id, "produk_hapus", `Produk "${p.name}" dihapus.`);
  await saveStore(s);
  revalidatePath("/katalog");
  revalidatePath("/keranjang");
}

export async function saveBasketAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const productId = Number(form.get("productId"));
  const shopeeItemId = String(form.get("shopeeItemId") || "").trim();
  const tiktokProductId = String(form.get("tiktokProductId") || "").trim();
  const s = await getStore();
  const p = s.products.find((x) => x.id === productId);
  if (!p) return { error: "Produk tidak ditemukan." };
  let b = s.basketSettings.find((x) => x.productId === productId);
  if (!b) {
    b = { id: s.seq.basket++, productId, shopeeItemId, tiktokProductId, active: true };
    s.basketSettings.push(b);
  } else {
    b.shopeeItemId = shopeeItemId;
    b.tiktokProductId = tiktokProductId;
  }
  addAudit(s, user.id, "keranjang_simpan", `Keranjang "${p.name}": Oranye=${shopeeItemId || "—"}, Kuning=${tiktokProductId || "—"}.`);
  await saveStore(s);
  revalidatePath("/keranjang");
  return { ok: `Keranjang "${p.name}" tersimpan.` };
}

export async function saveAccountAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const platform = String(form.get("platform") || "");
  const accountId = String(form.get("accountId") || "").trim();
  const shopId = String(form.get("shopId") || "").trim();
  const affiliateId = String(form.get("affiliateId") || "").trim();
  const s = await getStore();
  const a = s.connectedAccounts.find((x) => x.platform === platform);
  if (!a) return { error: "Platform tidak dikenal." };
  a.accountId = accountId;
  a.shopId = shopId;
  a.affiliateId = affiliateId;
  a.status = accountId || shopId || affiliateId ? "manual" : "belum_terhubung";
  a.note = "ID disimpan manual. OAuth resmi belum tersambung — posting otomatis penuh menunggu koneksi API resmi.";
  addAudit(s, user.id, "akun_simpan", `${platform}: ID manual disimpan (${accountId || shopId || affiliateId || "kosong"}). Status tetap MANUAL, bukan terhubung API.`);
  await saveStore(s);
  revalidatePath("/koneksi");
  return { ok: `Data ${platform} tersimpan sebagai ID manual. Ini BUKAN koneksi API resmi.` };
}

async function savePhoto(file: File | null, tag: string): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (!file.type.startsWith("image/")) throw new Error("File foto harus gambar (JPG/PNG).");
  if (file.size > 10 * 1024 * 1024) throw new Error("Foto maksimal 10 MB.");
  const dir = path.join(process.cwd(), "public", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const name = `${tag}-${Date.now()}.${ext === "png" ? "png" : "jpg"}`;
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(dir, name), buf);
  return path.join(dir, name);
}

async function createOneVideo(userId: number, productId: number, date: string, slot: Slot, photoFile: File | null): Promise<{ ok: boolean; message: string; videoId?: number }> {
  const s = await getStore();
  const product = await getProduct(productId);
  if (!product) return { ok: false, message: "Produk tidak ditemukan." };
  if (!product.active) return { ok: false, message: "Produk tidak aktif." };
  if (s.credits.balance < 1) return { ok: false, message: "Kredit habis. Aktifkan paket dulu di Pembayaran." };
  const taken = new Set(s.videos.filter((v) => v.date === date).map((v) => v.contentHash));
  const gen = generateContent(product.name, product.price, slot, date, taken);
  if (gen.variant === -1) return { ok: false, message: `Semua varian hook untuk slot ${slot} tanggal ${date} sudah dipakai. Pilih slot lain.` };
  let photoPath: string | null = null;
  try {
    photoPath = await savePhoto(photoFile, `p${productId}`);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Gagal menyimpan foto." };
  }
  if (!photoPath && product.photoUrl.startsWith("/uploads/")) photoPath = path.join(process.cwd(), "public", product.photoUrl);
  if (!photoPath && product.photoUrl.startsWith("http")) {
    try {
      const res = await fetch(product.photoUrl);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const dir = path.join(process.cwd(), "public", "uploads");
        fs.mkdirSync(dir, { recursive: true });
        photoPath = path.join(dir, `remote-${productId}-${Date.now()}.jpg`);
        fs.writeFileSync(photoPath, buf);
      }
    } catch {
      photoPath = null; // gagal unduh foto -> render pakai placeholder, dicatat di renderNote
    }
  }
  const id = s.seq.video++;
  const video: Video = {
    id, productId, slot, date,
    hook: gen.hook, script: gen.script, narration: gen.narration,
    caption: gen.caption, hashtags: gen.hashtags, contentHash: gen.contentHash,
    filePath: "", width: 0, height: 0, durationSec: 0, qcResult: "{}", status: "draft", renderNote: "", createdAt: new Date().toISOString(),
  };
  s.videos.unshift(video);
  await saveStore(s);
  const rendered = await renderVideo({ videoId: id, photoPath, productName: product.name, hook: gen.hook });
  const s2 = await getStore();
  const v = s2.videos.find((x) => x.id === id);
  if (!v) return { ok: false, message: "Video hilang setelah dibuat." };
  if (rendered.ok) {
    v.filePath = rendered.filePath;
    v.width = rendered.width;
    v.height = rendered.height;
    v.durationSec = rendered.durationSec;
    v.qcResult = JSON.stringify(rendered.qc);
    v.status = "siap";
    v.renderNote = rendered.note;
    v.creditLotId = consumeCredit(s2);
    addAudit(s2, userId, "video_buat", `Video #${id} "${product.name}" slot ${slot} ${date} siap (1080x1920, 10 dtk). Kredit -1, sisa ${s2.credits.balance}.`);
    await saveStore(s2);
    return { ok: true, message: `Video #${id} siap — ${rendered.note}`, videoId: id };
  }
  v.status = "gagal";
  v.renderNote = rendered.note;
  addAudit(s2, userId, "video_gagal", `Video #${id} "${product.name}" gagal render: ${rendered.note}`);
  await saveStore(s2);
  return { ok: false, message: rendered.note };
}

export async function createVideoAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const productId = Number(form.get("productId"));
  const date = String(form.get("date") || todayIso());
  const slot = String(form.get("slot") || "07:00") as Slot;
  const photo = form.get("photo") as File | null;
  const r = await createOneVideo(user.id, productId, date, slot, photo);
  revalidatePath("/video");
  revalidatePath("/jadwal");
  revalidatePath("/");
  return r.ok ? { ok: r.message } : { error: r.message };
}

export async function autoScheduleTodayAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const productId = Number(form.get("productId"));
  const date = String(form.get("date") || todayIso());
  const results: string[] = [];
  for (const slot of SLOTS) {
    const r = await createOneVideo(user.id, productId, date, slot, null);
    if (!r.ok || !r.videoId) {
      results.push(`${slot}: gagal — ${r.message}`);
      continue;
    }
    const s = await getStore();
    for (const platform of ["shopee", "tiktok"] as const) {
      s.schedules.push({
        id: s.seq.schedule++,
        videoId: r.videoId,
        platform,
        date,
        slot,
        status: "terjadwal",
        note: "Posting otomatis penuh menunggu koneksi API resmi. Unduh video & buka aplikasi untuk tayang manual, atau tandai sudah tayang.",
        postedAt: null,
      });
    }
    addAudit(s, user.id, "jadwal_buat", `Video #${r.videoId} dijadwalkan ${date} ${slot} (Shopee + TikTok).`);
    await saveStore(s);
    results.push(`${slot}: video #${r.videoId} terjadwal (Shopee + TikTok).`);
  }
  revalidatePath("/jadwal");
  revalidatePath("/video");
  revalidatePath("/");
  return { ok: results.join(" ") };
}

export async function markPostedAction(form: FormData) {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const s = await getStore();
  const sch = s.schedules.find((x) => x.id === id);
  if (!sch || sch.status === "batal" || sch.status === "tayang") return;
  sch.status = "tayang";
  sch.postedAt = new Date().toISOString();
  sch.note = "Ditandai sudah tayang secara manual oleh pengguna.";
  const v = s.videos.find((x) => x.id === sch.videoId);
  if (v) v.status = "tayang";
  addAudit(s, user.id, "jadwal_tayang", `Jadwal #${id} (${sch.platform} ${sch.date} ${sch.slot}) ditandai sudah tayang.`);
  await saveStore(s);
  revalidatePath("/jadwal");
  revalidatePath("/");
}

export async function createPaymentAction(plan: PlanId): Promise<{ ok: boolean; redirectUrl?: string; error?: string }> {
  const user = await requireUser();
  if (!midtransConfigured()) {
    return { ok: false, error: "Midtrans belum dikonfigurasi (MIDTRANS_SERVER_KEY / CLIENT_KEY kosong). Pembayaran otomatis belum bisa dipakai — isi kunci di .env.local atau pakai link Mayar di Pengaturan." };
  }
  const p = PLANS[plan];
  if (plan === "trial") return { ok: false, error: "Trial gratis — tidak perlu bayar. Trial sudah aktif sejak akun dibuat." };
  const s = await getStore();
  const orderId = nextOrderId(s.seq.payment);
  const snap = await createSnapTransaction(orderId, p.price, p.label);
  if (!snap.ok) return { ok: false, error: snap.error };
  s.payments.unshift({ id: s.seq.payment++, userId: user.id, method: "midtrans", orderId, plan, amount: p.price, status: "menunggu", payUrl: snap.redirectUrl ?? "", rawNotification: "", createdAt: new Date().toISOString(), paidAt: null });
  addAudit(s, user.id, "bayar_buat", `Order ${orderId} (${p.label}, Rp${p.price.toLocaleString("id-ID")}) dibuat via Midtrans Snap.`);
  await saveStore(s);
  revalidatePath("/pembayaran");
  return { ok: true, redirectUrl: snap.redirectUrl };
}

export async function saveMayarAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const link = String(form.get("mayarLink") || "").trim();
  if (link && !/^https:\/\//.test(link)) return { error: "Link Mayar harus diawali https://" };
  const s = await getStore();
  s.settings.mayar_link = link;
  // Mengosongkan dari Pengaturan harus benar-benar mematikan fallback,
  // termasuk MAYAR_LINK dari env — tanpa penanda ini halaman memakai
  // settings || env sehingga link env muncul lagi sesudah dikosongkan.
  s.settings.mayar_link_disabled = link ? "0" : "1";
  addAudit(s, user.id, "pengaturan_mayar", link ? "Link Mayar fallback disimpan." : "Link Mayar fallback dikosongkan (fallback env ikut dimatikan).");
  await saveStore(s);
  revalidatePath("/pengaturan");
  revalidatePath("/pembayaran");
  return { ok: link ? "Link Mayar tersimpan." : "Link Mayar dikosongkan. Halaman Pembayaran tidak lagi menampilkan link Mayar." };
}

export async function manualActivateAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  // Dipakai saat pembayaran manual (transfer) sudah diverifikasi admin.
  // Membuat dokumen pembayaran manual lunas (bisa dibatalkan bila salah
  // catat) dan menolak aktivasi kedua paket yang sama yang masih aktif.
  const user = await requireUser();
  const plan = String(form.get("plan") || "reguler") as PlanId;
  const reference = String(form.get("reference") || "").trim();
  const s = await getStore();
  const r = manualActivate(s, plan, { reference, actor: { id: user.id, name: user.name } });
  if (!r.ok) return { error: r.error };
  await saveStore(s);
  revalidatePath("/pembayaran");
  revalidatePath("/");
  return { ok: r.message };
}

export async function refundPaymentAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const paymentId = Number(form.get("paymentId"));
  const amountRaw = form.get("amount");
  const s = await getStore();
  const r = refundPayment(s, paymentId, {
    amount: amountRaw === null || amountRaw === "" ? undefined : Number(amountRaw),
    reason: String(form.get("reason") || ""),
    actor: { id: user.id, name: user.name },
    approvedLarge: String(form.get("approvedLarge") || "") === "1",
  });
  if (!r.ok) return { error: r.error };
  await saveStore(s);
  revalidatePath("/pembayaran");
  revalidatePath("/");
  return { ok: r.message };
}

export async function cancelScheduleAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const scheduleId = Number(form.get("scheduleId"));
  const s = await getStore();
  const r = cancelSchedule(s, scheduleId, {
    reason: String(form.get("reason") || ""),
    actor: { id: user.id, name: user.name },
  });
  if (!r.ok) return { error: r.error };
  await saveStore(s);
  revalidatePath("/jadwal");
  revalidatePath("/");
  return { ok: r.message };
}

export async function saveRefundRuleAction(_prev: { error?: string; ok?: string } | null, form: FormData) {
  const user = await requireUser();
  const raw = String(form.get("refundApprovalThreshold") || "").trim();
  // Number(), bukan parseInt(): "1e6" dari input type=number harus jadi
  // 1000000, bukan 1.
  const value = raw === "" ? NaN : Math.round(Number(raw));
  if (!Number.isFinite(value) || value < 0) return { error: "Batas approval refund harus angka Rp0 atau lebih (0 = tanpa approval khusus)." };
  const s = await getStore();
  const old = s.settings.refund_approval_threshold ?? "200000";
  s.settings.refund_approval_threshold = String(value);
  addAudit(s, user.id, "pengaturan_refund", `Batas approval refund diubah ${old} → ${value} oleh ${user.name}.`);
  await saveStore(s);
  revalidatePath("/pengaturan");
  revalidatePath("/pembayaran");
  return { ok: `Batas approval refund tersimpan: Rp${value.toLocaleString("id-ID")}.` };
}
