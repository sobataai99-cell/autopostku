import { addAudit, activatePlan, ensureStoreShape, nextId, type Reversal, type Store } from "./store";
import { PLANS, type PlanId } from "./seed-data";

/**
 * Standar pembalikan transaksi AutoPostKu (29 Des 2026):
 * batal/refund = dokumen pembalik bertanggal baru terhubung dokumen asal,
 * bukan hapus/edit diam-diam. Satu aksi membalik seluruh rantai:
 * status pembayaran + paket + sisa kredit yang belum terpakai + audit log.
 * Semua fungsi di sini murni mengutak-atik Store di memori dan memvalidasi
 * SEBELUM mengubah apa pun — gagal validasi = tidak ada yang setengah berbalik.
 * Penyimpanan (saveStore) dilakukan pemanggil sekali di akhir.
 */

export type Actor = { id: number | null; name: string };
export type ReversalResult = { ok: boolean; error?: string; message?: string; reversal?: Reversal };

export function refundApprovalThreshold(s: Store): number {
  const n = parseInt(String(s.settings?.refund_approval_threshold ?? "200000"), 10);
  return Number.isFinite(n) && n >= 0 ? n : 200000;
}

function newReversal(s: Store, r: Omit<Reversal, "id" | "code" | "createdAt">): Reversal {
  const id = nextId(s, "reversal");
  const prefix = r.kind === "refund" ? "RFD" : r.kind === "batal_jadwal" ? "BTJ" : "BTL";
  const doc: Reversal = { ...r, id, code: `${prefix}-${String(id).padStart(4, "0")}`, createdAt: new Date().toISOString() };
  s.reversals.unshift(doc);
  return doc;
}

/** Sisa nilai pembayaran yang masih bisa direfund (batas kumulatif). */
export function refundableAmount(pay: { amount: number; refundedAmount?: number }): number {
  return Math.max(0, pay.amount - (pay.refundedAmount ?? 0));
}

/**
 * Refund / batal pembayaran.
 * - Pembayaran lunas (Midtrans): refund, boleh sebagian; kredit yang belum
 *   terpakai dari pembayaran itu ditarik sebanding, tranche terakhir menarik
 *   seluruh sisa lot. Refund penuh membatalkan paket bila paket aktif lahir
 *   dari pembayaran ini.
 * - Pembayaran manual lunas salah catat: batal penuh (kind batal_pembayaran).
 * - Pembayaran menunggu (belum lunas): batal order, tidak ada kredit bergerak.
 * Ditolak jelas bila: alasan kosong, status sudah refund/batal (anti dobel),
 * nominal melebihi sisa yang bisa direfund, refund besar tanpa approval.
 */
export function refundPayment(
  s: Store,
  paymentId: number,
  opts: { amount?: number; reason: string; actor: Actor; approvedLarge?: boolean; skipApproval?: boolean }
): ReversalResult {
  ensureStoreShape(s);
  const reason = (opts.reason || "").trim();
  if (!reason) return { ok: false, error: "Alasan wajib diisi." };
  const pay = s.payments.find((p) => p.id === paymentId);
  if (!pay) return { ok: false, error: "Pembayaran tidak ditemukan." };
  if (pay.status === "refund" || pay.status === "batal") {
    return { ok: false, error: `Pembayaran ${pay.orderId} sudah berstatus ${pay.status.toUpperCase()} — pembalikan kedua ditolak agar tidak dobel.` };
  }
  if (pay.status === "gagal" || pay.status === "kedaluwarsa") {
    return { ok: false, error: `Pembayaran ${pay.orderId} berstatus ${pay.status} (belum pernah lunas) — tidak ada yang perlu direfund/dibatalkan.` };
  }

  // Belum lunas: batal order saja, paket/kredit tidak pernah bergerak.
  if (pay.status === "menunggu") {
    pay.status = "batal";
    const doc = newReversal(s, {
      kind: "batal_pembayaran", paymentId: pay.id, orderId: pay.orderId, scheduleId: null,
      amount: 0, creditsPulled: 0, creditsReturned: 0, reason,
      actorId: opts.actor.id, actorName: opts.actor.name, approvedBy: "",
    });
    addAudit(s, opts.actor.id, "bayar_batal", `${doc.code}: order ${pay.orderId} (${pay.plan}) dibatalkan sebelum lunas oleh ${opts.actor.name}. Alasan: ${reason}`);
    return { ok: true, reversal: doc, message: `Order ${pay.orderId} dibatalkan (${doc.code}). Paket dan kredit tidak berubah karena belum lunas.` };
  }

  if (pay.status !== "lunas" && pay.status !== "refund_sebagian") {
    return { ok: false, error: `Status pembayaran "${pay.status}" tidak bisa direfund.` };
  }

  const remaining = refundableAmount(pay);
  const isManual = pay.method === "manual";
  const amount = isManual ? remaining : Math.round(opts.amount ?? remaining);
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Nominal refund harus lebih dari Rp0." };
  if (amount > remaining) {
    return { ok: false, error: `Nominal refund Rp${amount.toLocaleString("id-ID")} melebihi sisa yang bisa direfund Rp${remaining.toLocaleString("id-ID")} dari order ${pay.orderId} — ditolak (batas kumulatif).` };
  }
  const threshold = refundApprovalThreshold(s);
  if (!opts.skipApproval && threshold > 0 && amount > threshold && !opts.approvedLarge) {
    return { ok: false, error: `Refund Rp${amount.toLocaleString("id-ID")} di atas batas approval Rp${threshold.toLocaleString("id-ID")} — centang persetujuan Owner di pop-up dulu.` };
  }

  // Kredit yang ditarik: sisa lot pembayaran ini yang belum terpakai.
  const granted = pay.creditsGranted ?? PLANS[pay.plan as PlanId]?.credits ?? 0;
  const lot = s.creditLots.find((l) => l.paymentId === pay.id);
  const isFinal = amount === remaining;
  let pull: number;
  if (lot) {
    pull = isFinal ? lot.remaining : Math.min(lot.remaining, Math.round((granted * amount) / Math.max(1, pay.amount)));
    pull = Math.max(0, Math.min(pull, lot.remaining, s.credits.balance));
  } else {
    // Pembayaran lama sebelum pencatatan lot: tarik sebanding dari saldo,
    // tidak pernah melebihi saldo (saldo tidak boleh minus).
    const proportional = isFinal ? granted - (pay.creditsPulled ?? 0) : Math.round((granted * amount) / Math.max(1, pay.amount));
    pull = Math.max(0, Math.min(proportional, s.credits.balance));
  }

  // --- semua validasi lolos, baru ubah (satu kesatuan) ---
  if (lot) {
    lot.remaining -= pull;
  } else if (pull > 0) {
    let left = pull;
    for (let i = s.creditLots.length - 1; i >= 0 && left > 0; i--) {
      const take = Math.min(s.creditLots[i].remaining, left);
      s.creditLots[i].remaining -= take;
      left -= take;
    }
  }
  s.credits.balance -= pull;
  pay.refundedAmount = (pay.refundedAmount ?? 0) + amount;
  pay.creditsPulled = (pay.creditsPulled ?? 0) + pull;
  pay.status = isFinal ? (isManual ? "batal" : "refund") : "refund_sebagian";

  let paketNote = "";
  if (isFinal && s.subscription.status === "aktif") {
    const fromThisPayment = s.subscription.sourcePaymentId === pay.id;
    const legacySamePlan = s.subscription.sourcePaymentId == null && s.subscription.plan === pay.plan;
    if (fromThisPayment || legacySamePlan) {
      s.subscription = { ...s.subscription, status: "batal", endsAt: new Date().toISOString() };
      paketNote = ` Paket ${PLANS[pay.plan as PlanId]?.label ?? pay.plan} dibatalkan.`;
    }
  }

  const doc = newReversal(s, {
    kind: isManual ? "batal_pembayaran" : "refund", paymentId: pay.id, orderId: pay.orderId, scheduleId: null,
    amount, creditsPulled: pull, creditsReturned: 0, reason,
    actorId: opts.actor.id, actorName: opts.actor.name,
    approvedBy: !opts.skipApproval && threshold > 0 && amount > threshold ? opts.actor.name : "",
  });
  addAudit(
    s, opts.actor.id, isManual ? "bayar_batal" : "bayar_refund",
    `${doc.code}: ${isManual ? "batal pembayaran manual" : "refund"} order ${pay.orderId} (${pay.plan}) Rp${amount.toLocaleString("id-ID")} oleh ${opts.actor.name}. Kredit belum terpakai ditarik ${pull}, sisa saldo ${s.credits.balance}.${paketNote} Alasan: ${reason}`
  );
  return {
    ok: true, reversal: doc,
    message: `${isManual ? "Pembayaran manual dibatalkan" : "Refund tercatat"} (${doc.code}): Rp${amount.toLocaleString("id-ID")}, kredit ditarik ${pull}, sisa saldo ${s.credits.balance}.${paketNote} Uang dikembalikan mengikuti cara bayar asal di luar aplikasi (Midtrans/transfer).`,
  };
}

/**
 * Aktivasi manual (transfer terverifikasi) — anti dobel & ber-dokumen:
 * membuat dokumen pembayaran manual lunas yang terhubung ke paket/kredit,
 * sehingga salah catat bisa dibatalkan lewat refundPayment. Aktivasi kedua
 * untuk paket yang sama yang masih aktif ditolak jelas (kredit tidak dobel),
 * begitu juga referensi bukti transfer yang sama dipakai dua kali.
 */
export function manualActivate(
  s: Store,
  plan: PlanId,
  opts: { reference?: string; actor: Actor }
): ReversalResult & { paymentId?: number } {
  ensureStoreShape(s);
  if (plan !== "reguler" && plan !== "pro") return { ok: false, error: "Paket manual hanya Reguler atau Pro." };
  const reference = (opts.reference || "").trim();
  if (reference) {
    const dup = s.payments.find((p) => p.method === "manual" && (p.reference || "") === reference && p.status !== "batal" && p.status !== "refund");
    if (dup) return { ok: false, error: `Referensi "${reference}" sudah dipakai aktivasi ${dup.orderId} — aktivasi kedua ditolak agar tidak dobel.` };
  }
  const sub = s.subscription;
  const stillActive = sub.status === "aktif" && (!sub.endsAt || new Date(sub.endsAt).getTime() > Date.now());
  if (stillActive && sub.plan === plan) {
    return { ok: false, error: `Paket ${PLANS[plan].label} sudah aktif${sub.endsAt ? ` sampai ${sub.endsAt.slice(0, 10)}` : ""} — aktivasi manual kedua ditolak agar kredit tidak dobel. Perpanjang setelah masa aktif habis, atau batalkan/refund pembayaran asal dulu bila salah catat.` };
  }
  const p = PLANS[plan];
  const id = nextId(s, "payment");
  const orderId = `MANUAL-${String(id).padStart(4, "0")}`;
  s.payments.unshift({
    id, userId: opts.actor.id ?? 1, method: "manual", orderId, plan, amount: p.price,
    status: "lunas", payUrl: "", rawNotification: "", createdAt: new Date().toISOString(),
    paidAt: new Date().toISOString(), reference, refundedAmount: 0, creditsPulled: 0,
  });
  activatePlan(s, plan, orderId, id);
  addAudit(s, opts.actor.id, "bayar_manual", `Aktivasi manual ${orderId} (${p.label}, Rp${p.price.toLocaleString("id-ID")}) oleh ${opts.actor.name}${reference ? `, referensi ${reference}` : ""}.`);
  return { ok: true, paymentId: id, message: `Paket ${p.label} aktif (${orderId}). Kredit +${p.credits}, saldo ${s.credits.balance}.` };
}

/**
 * Batalkan jadwal tayang. Status jadi BATAL, history tetap terbaca.
 * Kredit render (1 per video) kembali HANYA bila memang terpotong untuk
 * video itu dan semua jadwal video tersebut batal (tidak ada yang tayang/
 * terjadwal di platform lain) — dan hanya satu kali.
 */
export function cancelSchedule(s: Store, scheduleId: number, opts: { reason: string; actor: Actor }): ReversalResult {
  ensureStoreShape(s);
  const reason = (opts.reason || "").trim();
  if (!reason) return { ok: false, error: "Alasan wajib diisi." };
  const sch = s.schedules.find((x) => x.id === scheduleId);
  if (!sch) return { ok: false, error: "Jadwal tidak ditemukan." };
  if (sch.status === "batal") return { ok: false, error: `Jadwal #${sch.id} sudah BATAL — pembatalan kedua ditolak.` };
  if (sch.status === "tayang") return { ok: false, error: `Jadwal #${sch.id} sudah tayang — tidak bisa dibatalkan.` };

  sch.status = "batal";
  sch.cancelledAt = new Date().toISOString();
  sch.cancelReason = reason;
  sch.note = `Dibatalkan oleh ${opts.actor.name}. Alasan: ${reason}`;

  let returned = 0;
  const video = s.videos.find((v) => v.id === sch.videoId);
  const siblings = s.schedules.filter((x) => x.videoId === sch.videoId);
  const allBatal = siblings.every((x) => x.status === "batal");
  if (video && allBatal && video.status === "siap" && !video.creditReturned) {
    returned = 1;
    video.creditReturned = true;
    video.status = "batal";
    const lot = video.creditLotId ? s.creditLots.find((l) => l.id === video.creditLotId) : undefined;
    if (lot) lot.remaining += 1;
    else s.creditLots.push({ id: nextId(s, "lot"), source: "jadwal_batal", paymentId: null, plan: s.subscription.plan, granted: 1, remaining: 1, createdAt: new Date().toISOString() });
    s.credits.balance += 1;
  }

  const doc = newReversal(s, {
    kind: "batal_jadwal", paymentId: null, orderId: "", scheduleId: sch.id,
    amount: 0, creditsPulled: 0, creditsReturned: returned, reason,
    actorId: opts.actor.id, actorName: opts.actor.name, approvedBy: "",
  });
  addAudit(
    s, opts.actor.id, "jadwal_batal",
    `${doc.code}: jadwal #${sch.id} (${sch.platform} ${sch.date} ${sch.slot}) dibatalkan oleh ${opts.actor.name}. ${returned ? `Kredit render kembali +1, saldo ${s.credits.balance}.` : "Kredit tidak kembali (video masih terjadwal/tayang di platform lain atau kredit tidak terpotong untuk jadwal ini)."} Alasan: ${reason}`
  );
  return {
    ok: true, reversal: doc,
    message: `Jadwal ${sch.platform} ${sch.date} ${sch.slot} dibatalkan (${doc.code}). ${returned ? `Kredit kembali +1, saldo ${s.credits.balance}.` : "Kredit tidak kembali karena video masih dipakai jadwal platform lain."}`,
  };
}
