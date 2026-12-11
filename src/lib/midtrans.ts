import { createHash } from "crypto";

/**
 * Midtrans Snap — pembayaran otomatis Tahap 1.
 * Tanpa SDK tambahan: panggil REST API Snap langsung.
 * Kalau MIDTRANS_SERVER_KEY / CLIENT_KEY kosong, SEMUA fungsi pembayaran
 * mengembalikan "belum dikonfigurasi" — aplikasi tidak pernah pura-pura
 * berhasil menagih. Jangan isi kunci palsu.
 */

export function midtransConfigured(): boolean {
  return Boolean(process.env.MIDTRANS_SERVER_KEY && process.env.MIDTRANS_CLIENT_KEY);
}

export function midtransBaseUrl(): string {
  return process.env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";
}

export async function createSnapTransaction(orderId: string, amount: number, planLabel: string): Promise<{ ok: boolean; token?: string; redirectUrl?: string; error?: string }> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) return { ok: false, error: "Midtrans belum dikonfigurasi (MIDTRANS_SERVER_KEY kosong)." };
  try {
    const res = await fetch(`${midtransBaseUrl()}/snap/v1/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: "Basic " + Buffer.from(serverKey + ":").toString("base64"),
      },
      body: JSON.stringify({
        transaction_details: { order_id: orderId, gross_amount: amount },
        item_details: [{ id: planLabel, price: amount, quantity: 1, name: `AutoPostKu — ${planLabel}` }],
      }),
    });
    const data = (await res.json()) as { token?: string; redirect_url?: string; error_messages?: string[] };
    if (!res.ok || !data.token) {
      return { ok: false, error: data.error_messages?.join("; ") || `Midtrans menolak (HTTP ${res.status}).` };
    }
    return { ok: true, token: data.token, redirectUrl: data.redirect_url };
  } catch (e) {
    return { ok: false, error: `Tidak bisa menghubungi Midtrans: ${e instanceof Error ? e.message : String(e)}` };
  }
}

/** Verifikasi signature webhook Midtrans: SHA512(order_id + status_code + gross_amount + serverKey). */
export function verifyMidtransSignature(orderId: string, statusCode: string, grossAmount: string, signatureKey: string): boolean {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) return false;
  const expected = createHash("sha512").update(orderId + statusCode + grossAmount + serverKey).digest("hex");
  return expected === signatureKey;
}

export function nextOrderId(seq: number): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `APK-${ymd}-${String(seq).padStart(4, "0")}`;
}
