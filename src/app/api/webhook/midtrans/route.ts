import { NextResponse } from "next/server";
import { getStore, saveStore, addAudit, activatePlan } from "@/lib/store";
import { verifyMidtransSignature } from "@/lib/midtrans";
import { PLANS, type PlanId } from "@/lib/seed-data";

/**
 * Webhook Midtrans — POST /api/webhook/midtrans
 * Dipanggil server Midtrans saat status pembayaran berubah.
 * 1. Verifikasi signature SHA512 (order_id + status_code + gross_amount + serverKey).
 *    Gagal verifikasi -> 401, tidak ada yang diaktifkan.
 * 2. transaction_status settlement/capture -> pembayaran "lunas", paket aktif otomatis.
 * 3. deny/cancel/expire -> pembayaran "gagal"/"kedaluwarsa", paket tidak berubah.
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
    if (pay.status !== "lunas") {
      pay.status = "lunas";
      pay.paidAt = new Date().toISOString();
      const plan = pay.plan as PlanId;
      if (plan === "reguler" || plan === "pro") {
        activatePlan(s, plan, orderId);
      } else {
        addAudit(s, pay.userId, "bayar_lunas", `Order ${orderId} lunas (${PLANS[plan]?.label ?? plan}) — bukan paket berbayar, tidak ada aktivasi.`);
      }
    }
  } else if (txStatus === "deny" || txStatus === "cancel") {
    pay.status = "gagal";
    addAudit(s, pay.userId, "bayar_gagal", `Order ${orderId} status Midtrans: ${txStatus}.`);
  } else if (txStatus === "expire") {
    pay.status = "kedaluwarsa";
    addAudit(s, pay.userId, "bayar_kedaluwarsa", `Order ${orderId} kedaluwarsa.`);
  } else {
    pay.status = "menunggu";
  }
  await saveStore(s);
  return NextResponse.json({ ok: true });
}
