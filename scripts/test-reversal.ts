/** Uji standar pembalikan transaksi AutoPostKu (lokal, tanpa DB live).
 * Jalankan: npx tsx scripts/test-reversal.ts */
import { activatePlan, consumeCredit, type Store } from "../src/lib/store";
import { refundPayment, manualActivate, cancelSchedule } from "../src/lib/reversal";

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, extra = "") {
  if (ok) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name} ${extra}`); }
}

function freshStore(): Store {
  const now = new Date().toISOString();
  return {
    users: [{ id: 1, username: "amir", passwordHash: "x", name: "Amir", active: true }],
    sessions: [],
    connectedAccounts: [],
    products: [],
    basketSettings: [],
    videos: [],
    schedules: [],
    credits: { userId: 1, balance: 0 },
    subscription: { userId: 1, plan: "trial", status: "habis", startsAt: now, endsAt: now, sourcePaymentId: null },
    payments: [],
    creditLots: [],
    reversals: [],
    auditLogs: [],
    settings: { mayar_link: "", refund_approval_threshold: "200000" },
    seq: { user: 2, account: 3, product: 4, basket: 4, video: 1, schedule: 1, payment: 1, audit: 1, lot: 1, reversal: 1 },
  };
}
const actor = { id: 1, name: "Amir" };

// --- Skenario utama: bayar lunas -> paket/kredit aktif -> pakai sebagian -> refund
{
  const s = freshStore();
  // pembayaran Midtrans lunas (seperti webhook settlement)
  s.payments.unshift({ id: s.seq.payment++, userId: 1, method: "midtrans", orderId: "APK-TES-0001", plan: "reguler", amount: 149000, status: "lunas", payUrl: "", rawNotification: "", createdAt: new Date().toISOString(), paidAt: new Date().toISOString(), refundedAmount: 0, creditsPulled: 0 });
  activatePlan(s, "reguler", "APK-TES-0001", 1);
  check("lunas: paket aktif", s.subscription.status === "aktif" && s.subscription.plan === "reguler");
  check("lunas: kredit +150 saldo 150", s.credits.balance === 150, `saldo=${s.credits.balance}`);
  check("snapshot creditsGranted=150", s.payments[0].creditsGranted === 150);

  for (let i = 0; i < 10; i++) consumeCredit(s);
  check("pakai 10 video: saldo 140", s.credits.balance === 140, `saldo=${s.credits.balance}`);

  const over = refundPayment(s, 1, { amount: 200000, reason: "tes melebihi", actor });
  check("refund melebihi sisa ditolak", !over.ok && s.credits.balance === 140 && s.payments[0].status === "lunas", over.error);

  const noReason = refundPayment(s, 1, { amount: 149000, reason: "  ", actor });
  check("refund tanpa alasan ditolak", !noReason.ok && s.credits.balance === 140);

  const r = refundPayment(s, 1, { amount: 149000, reason: "Pelanggan batal langganan", actor });
  check("refund penuh ok", r.ok, r.error);
  check("refund: sisa kredit ditarik persis 140, saldo 0", r.reversal?.creditsPulled === 140 && s.credits.balance === 0, `pulled=${r.reversal?.creditsPulled} saldo=${s.credits.balance}`);
  check("refund: status pembayaran REFUND", s.payments[0].status === "refund");
  check("refund: paket batal", s.subscription.status === "batal");
  check("refund: dokumen pembalik terhubung pembayaran asal", r.reversal?.paymentId === 1 && r.reversal?.orderId === "APK-TES-0001" && r.reversal?.amount === 149000);
  check("refund: audit log alasan+pelaku", s.auditLogs.some((a) => a.action === "bayar_refund" && a.detail.includes("Pelanggan batal") && a.detail.includes("Amir")));

  const again = refundPayment(s, 1, { amount: 149000, reason: "klik kedua", actor });
  check("refund kedua ditolak (anti dobel), saldo tetap 0", !again.ok && s.credits.balance === 0, again.error);
  check("hanya satu dokumen pembalik", s.reversals.length === 1);
}

// --- Refund sebagian kumulatif + approval refund besar
{
  const s = freshStore();
  s.payments.unshift({ id: s.seq.payment++, userId: 1, method: "midtrans", orderId: "APK-TES-0002", plan: "pro", amount: 299000, status: "lunas", payUrl: "", rawNotification: "", createdAt: new Date().toISOString(), paidAt: new Date().toISOString(), refundedAmount: 0, creditsPulled: 0 });
  activatePlan(s, "pro", "APK-TES-0002", 1);
  for (let i = 0; i < 50; i++) consumeCredit(s);
  check("pro: saldo 250 setelah pakai 50", s.credits.balance === 250);

  const noApproval = refundPayment(s, 1, { amount: 299000, reason: "refund besar", actor });
  check("refund besar >200rb tanpa approval ditolak", !noApproval.ok && s.credits.balance === 250, noApproval.error);

  const half = refundPayment(s, 1, { amount: 149500, reason: "refund separuh", actor });
  check("refund separuh: kredit ditarik 150, saldo 100, status refund_sebagian",
    half.ok && half.reversal?.creditsPulled === 150 && s.credits.balance === 100 && s.payments[0].status === "refund_sebagian",
    `${half.error} pulled=${half.reversal?.creditsPulled} saldo=${s.credits.balance}`);
  check("refund separuh: paket masih aktif", s.subscription.status === "aktif");

  const overRest = refundPayment(s, 1, { amount: 149501, reason: "melebihi sisa", actor, approvedLarge: true });
  check("refund melebihi sisa kumulatif ditolak", !overRest.ok && s.credits.balance === 100);

  const rest = refundPayment(s, 1, { amount: 149500, reason: "refund sisa", actor });
  check("refund sisa: kredit ditarik 100, saldo 0, status refund, paket batal",
    rest.ok && rest.reversal?.creditsPulled === 100 && s.credits.balance === 0 && s.payments[0].status === "refund" && s.subscription.status === "batal",
    `${rest.error} pulled=${rest.reversal?.creditsPulled} saldo=${s.credits.balance}`);
  check("kumulatif refund = 299000 persis, kredit ditarik total 250",
    s.payments[0].refundedAmount === 299000 && s.payments[0].creditsPulled === 250);
}

// --- Aktivasi manual anti dobel + batal pembayaran manual salah catat
{
  const s = freshStore();
  const a1 = manualActivate(s, "reguler", { reference: "TRF-1", actor });
  check("manual: aktif, saldo 150, dokumen pembayaran manual lunas",
    a1.ok && s.credits.balance === 150 && s.payments[0].method === "manual" && s.payments[0].status === "lunas", a1.error);
  const a2 = manualActivate(s, "reguler", { reference: "TRF-2", actor });
  check("manual kedua paket sama ditolak jelas, saldo tetap 150", !a2.ok && s.credits.balance === 150 && s.payments.length === 1, a2.error);
  const a3 = manualActivate(s, "pro", { reference: "TRF-1", actor });
  check("manual referensi sama ditolak", !a3.ok && s.credits.balance === 150, a3.error);

  for (let i = 0; i < 5; i++) consumeCredit(s);
  const batal = refundPayment(s, s.payments[0].id, { reason: "Salah catat, transfer bukan untuk paket ini", actor });
  check("batal manual salah catat: kredit sisa 145 ditarik, saldo 0, status batal, paket batal",
    batal.ok && batal.reversal?.kind === "batal_pembayaran" && batal.reversal?.creditsPulled === 145 && s.credits.balance === 0 && s.payments[0].status === "batal" && s.subscription.status === "batal",
    `${batal.error} pulled=${batal.reversal?.creditsPulled} saldo=${s.credits.balance}`);
  const a4 = manualActivate(s, "reguler", { reference: "TRF-3", actor });
  check("sesudah batal, aktivasi manual lagi boleh (saldo 150)", a4.ok && s.credits.balance === 150, a4.error);
}

// --- Batal jadwal: kredit kembali hanya saat semua platform batal, satu kali
{
  const s = freshStore();
  manualActivate(s, "reguler", { actor }); // saldo 150
  const lotId = consumeCredit(s); // video render: saldo 149
  check("render video: saldo 149", s.credits.balance === 149);
  s.videos.unshift({ id: 1, productId: 1, slot: "07:00", date: "2026-12-30", hook: "h", script: "", narration: "", caption: "", hashtags: "", contentHash: "x", filePath: "/v.mp4", width: 1080, height: 1920, durationSec: 10, qcResult: "{}", status: "siap", renderNote: "", createdAt: new Date().toISOString(), creditLotId: lotId });
  s.schedules.push(
    { id: 1, videoId: 1, platform: "shopee", date: "2026-12-30", slot: "07:00", status: "terjadwal", note: "", postedAt: null },
    { id: 2, videoId: 1, platform: "tiktok", date: "2026-12-30", slot: "07:00", status: "terjadwal", note: "", postedAt: null }
  );
  const c1 = cancelSchedule(s, 1, { reason: "Ganti produk", actor });
  check("batal jadwal Shopee: status batal, kredit belum kembali (TikTok masih jalan), saldo 149",
    c1.ok && s.schedules[0].status === "batal" && c1.reversal?.creditsReturned === 0 && s.credits.balance === 149, c1.error);
  const c1b = cancelSchedule(s, 1, { reason: "klik kedua", actor });
  check("batal jadwal kedua ditolak", !c1b.ok && s.credits.balance === 149);
  const c2 = cancelSchedule(s, 2, { reason: "Ganti produk", actor });
  check("batal jadwal TikTok (semua batal): kredit kembali +1, saldo 150, video batal",
    c2.ok && c2.reversal?.creditsReturned === 1 && s.credits.balance === 150 && s.videos[0].status === "batal", c2.error);
  check("history jadwal tetap ada (2 baris, tidak dihapus)", s.schedules.length === 2);
  check("audit jadwal_batal tercatat", s.auditLogs.filter((a) => a.action === "jadwal_batal").length === 2);
}

// --- Batal order menunggu + pembayaran gagal tidak bisa direfund
{
  const s = freshStore();
  s.payments.unshift({ id: s.seq.payment++, userId: 1, method: "midtrans", orderId: "APK-TES-0003", plan: "reguler", amount: 149000, status: "menunggu", payUrl: "", rawNotification: "", createdAt: new Date().toISOString(), paidAt: null });
  const b = refundPayment(s, 1, { reason: "Salah pilih paket", actor });
  check("batal order menunggu: status batal, kredit tidak bergerak", b.ok && s.payments[0].status === "batal" && s.credits.balance === 0);
  s.payments.unshift({ id: s.seq.payment++, userId: 1, method: "midtrans", orderId: "APK-TES-0004", plan: "reguler", amount: 149000, status: "gagal", payUrl: "", rawNotification: "", createdAt: new Date().toISOString(), paidAt: null });
  const g = refundPayment(s, 2, { reason: "tes", actor });
  check("pembayaran gagal sebelum lunas: refund ditolak (tidak ada yang berbalik)", !g.ok);
}

console.log(`\nHasil: ${pass} lolos, ${fail} gagal.`);
process.exit(fail > 0 ? 1 : 0);
