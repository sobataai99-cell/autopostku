export const instant = false;
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { manualActivateAction, refundPaymentAction } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import ReversalButton from "@/components/ReversalButton";
import { refundApprovalThreshold, refundableAmount } from "@/lib/reversal";
import BayarButton from "@/components/BayarButton";
import { Card, PageTitle, StatusBadge, Money } from "@/components/ui";
import { PLANS, type PlanId } from "@/lib/seed-data";
import { midtransConfigured } from "@/lib/midtrans";
import { formatDate } from "@/lib/format";


export default async function PembayaranPage() {
  await requireUser();
  const s = await getStore();
  const configured = midtransConfigured();
  const mayar = s.settings.mayar_link || process.env.MAYAR_LINK || "";
  const plans: PlanId[] = ["trial", "reguler", "pro"];
  const approvalThreshold = refundApprovalThreshold(s);

  return (
    <div>
      <PageTitle title="Pembayaran" sub="Paket langganan AutoPostKu. Pembayaran otomatis via Midtrans Snap — begitu lunas, paket aktif sendiri lewat webhook." />

      {!configured && (
        <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
          <strong>Midtrans belum dikonfigurasi</strong> (MIDTRANS_SERVER_KEY / CLIENT_KEY kosong di .env.local).
          Tombol bayar di bawah tidak akan pura-pura berhasil — tombol tetap ada, tapi begitu diklik akan
          menampilkan pesan belum dikonfigurasi. Isi kunci Sandbox dulu untuk menguji, kunci Production untuk jualan.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {plans.map((id) => {
          const p = PLANS[id];
          const active = s.subscription.plan === id && s.subscription.status === "aktif";
          return (
            <Card key={id}>
              <h2 className="text-lg font-bold">{p.label}</h2>
              <p className="mt-1 text-[clamp(1.25rem,5vw,1.875rem)] leading-tight font-bold break-words">
                {p.price === 0 ? "Gratis" : <Money value={p.price} />}
                {p.price > 0 && <span className="text-sm font-normal text-slate-500"> / {p.days} hari</span>}
              </p>
              <ul className="mt-3 space-y-1 text-sm text-slate-600">
                <li>• Maks {p.maxProducts} produk prioritas aktif</li>
                <li>• Maks {p.maxVideosPerDay} video / hari</li>
                <li>• Total maks {p.maxVideosTotal} video</li>
                <li>• Kredit render: {p.credits}</li>
              </ul>
              <div className="mt-4">
                {active ? (
                  <StatusBadge status="aktif" />
                ) : id === "trial" ? (
                  <p className="text-sm text-slate-500">Trial sudah dipakai saat akun dibuat.</p>
                ) : (
                  <BayarButton plan={id} label={`Bayar via Midtrans — ${p.label}`} />
                )}
              </div>
              {active && s.subscription.endsAt && <p className="mt-2 text-xs text-slate-500">Aktif sampai {formatDate(s.subscription.endsAt.slice(0, 10))}.</p>}
            </Card>
          );
        })}
      </div>

      <Card className="mt-4">
        <h2 className="mb-2 text-lg font-bold">Fallback: Mayar</h2>
        {mayar ? (
          <p className="text-sm">Link Mayar: <a href={mayar} target="_blank" rel="noreferrer" className="font-semibold text-blue-800 underline">Buka link pembayaran ↗</a> — setelah bayar, hubungi admin untuk aktivasi, atau aktifkan manual di bawah setelah transfer terverifikasi.</p>
        ) : (
          <p className="text-sm text-slate-500">Link Mayar belum diisi. Isi di Pengaturan — dipakai kalau Midtrans belum aktif.</p>
        )}
        <div className="mt-4">
          <ActionForm action={manualActivateAction} submitLabel="Aktifkan manual">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="plan" className="mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase">Aktivasi manual (admin, setelah transfer terverifikasi)</label>
                <select id="plan" name="plan" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="reguler">Reguler — Rp149.000 / 30 hari</option>
                  <option value="pro">Pro — Rp299.000 / 30 hari</option>
                </select>
              </div>
              <div>
                <label htmlFor="reference" className="mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase">Referensi bukti transfer (opsional)</label>
                <input id="reference" name="reference" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" placeholder="mis. TRF-12345" />
              </div>
            </div>
            <p className="text-xs text-slate-500">Aktivasi membuat dokumen pembayaran manual yang bisa dibatalkan bila salah catat. Aktivasi kedua paket yang sama yang masih aktif ditolak agar kredit tidak dobel.</p>
          </ActionForm>
        </div>
      </Card>

      <Card className="mt-4">
        <h2 className="mb-3 text-lg font-bold">Riwayat pembayaran ({s.payments.length})</h2>
        {s.payments.length === 0 && <p className="text-sm text-slate-500">Belum ada pembayaran.</p>}
        <ul className="divide-y divide-slate-100">
          {s.payments.map((pay) => {
            const docs = (s.reversals ?? []).filter((r) => r.paymentId === pay.id);
            const sisa = refundableAmount(pay);
            const lot = (s.creditLots ?? []).find((l) => l.paymentId === pay.id);
            const canReverse = pay.status === "lunas" || pay.status === "refund_sebagian" || pay.status === "menunggu";
            return (
            <li key={pay.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-semibold">{pay.orderId} — {pay.plan} — <Money value={pay.amount} /></p>
                <p className="text-xs text-slate-500">{pay.method}{pay.reference ? ` · ref ${pay.reference}` : ""} · dibuat {new Date(pay.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</p>
                {(pay.refundedAmount ?? 0) > 0 && (
                  <p className="text-xs text-slate-500">Sudah direfund <Money value={pay.refundedAmount ?? 0} /> · sisa bisa direfund <Money value={sisa} /> · kredit ditarik {pay.creditsPulled ?? 0}</p>
                )}
                {docs.map((d) => (
                  <p key={d.id} className="text-xs text-red-700">{d.code} · {new Date(d.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB · {d.actorName} · {d.reason}{d.amount > 0 ? <> · <Money value={d.amount} /></> : ""}{d.creditsPulled > 0 ? ` · kredit ditarik ${d.creditsPulled}` : ""}</p>
                ))}
              </div>
              <div className="flex flex-col items-end gap-2">
                <StatusBadge status={pay.status} />
                {canReverse && (
                  <ReversalButton
                    label={pay.method === "manual" || pay.status === "menunggu" ? "Batalkan" : "Refund"}
                    title={pay.method === "manual" ? `Batalkan pembayaran manual ${pay.orderId}` : pay.status === "menunggu" ? `Batalkan order ${pay.orderId}` : `Refund ${pay.orderId}`}
                    action={refundPaymentAction}
                    hidden={{ paymentId: String(pay.id) }}
                    amountDefault={pay.method !== "manual" && pay.status !== "menunggu" ? sisa : undefined}
                    approvalThreshold={approvalThreshold}
                    summary={
                      pay.status === "menunggu"
                        ? [`Order ${pay.orderId} (${pay.plan}) belum lunas — dibatalkan sebagai dokumen pembalik, history tetap terbaca.`, "Paket dan kredit tidak berubah karena belum pernah aktif dari order ini."]
                        : [
                            `Dokumen pembalik terhubung ke ${pay.orderId}; pembayaran asal tetap terbaca di history.`,
                            `Sisa yang bisa direfund: Rp${sisa.toLocaleString("id-ID")} (batas kumulatif, tidak bisa melebihi).`,
                            `Kredit belum terpakai dari pembayaran ini: ${lot ? lot.remaining : "—"} — ditarik sebanding nominal, refund penuh menarik seluruh sisanya.`,
                            "Refund penuh membatalkan paket bila paket aktif lahir dari pembayaran ini.",
                            "Uang dikembalikan mengikuti cara bayar asal di luar aplikasi.",
                          ]
                    }
                  />
                )}
              </div>
            </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
