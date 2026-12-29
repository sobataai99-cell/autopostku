import { NextResponse } from "next/server";
import { getStore, saveStore, addAudit, activatePlan } from "@/lib/store";
import { refundPayment } from "@/lib/reversal";
import { verifyMidtransSignature } from "@/lib/midtrans";
import { PLANS, type PlanId } from "@/lib/seed-data";

/**
 * Webhook Midtrans — POST /api/webhook/midtrans
 * Dipanggil server Midtrans saat status pembayaran berubah.
 * 1. Verifikasi signature SHA512 (order_id + status_code + gross_amount + serverKey).
 *    Gagal verifikasi -> 401, tidak ada yang diaktifkan.
 * 2. transaction_status settlement/capture -> pembayaran "lunas", paket aktif otomatis.
 *    Hanya dari status menunggu/gagal/kedaluwarsa: notifikasi dobel atau
 *    settlement yang datang sesudah refund/batal TIDAK mengaktifkan lagi.
 * 3. deny/cancel/expire -> pembayaran "gagal"/"kedaluwarsa" (hanya dari
 *    menunggu; status lunas/refund/batal tidak pernah ditimpa).
 * 4. refund/partial_refund -> dokumen pembalik: sisa kredit yang belum
 *    terpakai ditarik, status refund/refund_sebagian (anti dobel).
 * Kalau MIDTRANS_SERVER_KEY kosong -> 503 (belum dikonfigurasi).
 */
export async function POST(req: Request) {
  if (!process.env.MIDTRANS_SERVER_KEY) {
    return NextResponse.json({ error: "Midtrans belum dikonfigurasi." }, { status: 503 });
  }
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body bukan JSON." }, { status: 400 });
  }
  const orderId = String(body.order_id || "");
  const statusCode = String(body.status_code || "");
  const grossAmount = String(body.gross_amount || "");
  const signatureKey = String(body.signature_key || "");
  const txStatus = String(body.transaction_status || "");
  if (!orderId || !verifyMidtransSignature(orderId, statusCode, grossAmount, signatureKey)) {
    return NextResponse.json({ error: "Signature tidak valid." }, { status: 401 });
  }
  const s = await getStore();
  const pay = s.payments.find((p) => p.orderId === orderId);
  if (!pay) return NextResponse.json({ error: "Order tidak ditemukan." }, { status: 404 });
  pay.rawNotification = JSON.stringify(body).slice(0, 4000);
  if (txStatus === "settlement" || txStatus === "capture") {
    if (pay.status === "menunggu" || pay.status === "gagal" || pay.status === "kedaluwarsa") {
      pay.status = "lunas";
      pay.paidAt = new Date().toISOString();
      pay.refundedAmount = pay.refundedAmount ?? 0;
      const plan = pay.plan as PlanId;
      if (plan === "reguler" || plan === "pro") {
        activatePlan(s, plan, orderId, pay.id);
      } else {
        addAudit(s, pay.userId, "bayar_lunas", `Order ${orderId} lunas (${PLANS[plan]?.label ?? plan}) — bukan paket berbayar, tidak ada aktivasi.`);
      }
    } else {
      addAudit(s, pay.userId, "bayar_webhook_abaikan", `Notifikasi ${txStatus} order ${orderId} diabaikan: status sudah ${pay.status} (anti aktivasi dobel).`);
    }
  } else if (txStatus === "deny" || txStatus === "cancel" || txStatus === "expire") {
    if (pay.status === "menunggu") {
      pay.status = txStatus === "expire" ? "kedaluwarsa" : "gagal";
      addAudit(s, pay.userId, txStatus === "expire" ? "bayar_kedaluwarsa" : "bayar_gagal", `Order ${orderId} status Midtrans: ${txStatus}.`);
    } else {
      addAudit(s, pay.userId, "bayar_webhook_abaikan", `Notifikasi ${txStatus} order ${orderId} diabaikan: status sudah ${pay.status}, tidak ditimpa.`);
    }
  } else if (txStatus === "refund" || txStatus === "partial_refund") {
    const amount = Math.round(Number(body.refund_amount ?? grossAmount) || 0);
    const r = refundPayment(s, pay.id, {
      amount: amount > 0 ? amount : undefined,
      reason: `Refund dari Midtrans (webhook ${txStatus})`,
      actor: { id: null, name: "Midtrans (webhook)" },
      skipApproval: true,
    });
    if (!r.ok) {
      addAudit(s, pay.userId, "bayar_webhook_abaikan", `Notifikasi ${txStatus} order ${orderId} tidak diterapkan: ${r.error}`);
    }
  } else if (pay.status === "menunggu") {
    pay.status = "menunggu";
  }
  await saveStore(s);
  return NextResponse.json({ ok: true });
}
