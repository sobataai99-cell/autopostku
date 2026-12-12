export const instant = false;
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { manualActivateAction } from "@/app/actions";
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
        <form action={manualActivateAction} className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="plan" className="mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase">Aktivasi manual (admin, setelah transfer terverifikasi)</label>
            <select id="plan" name="plan" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="reguler">Reguler — Rp149.000 / 30 hari</option>
              <option value="pro">Pro — Rp299.000 / 30 hari</option>
            </select>
          </div>
          <button type="submit" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-blue-100">Aktifkan manual</button>
        </form>
      </Card>

      <Card className="mt-4">
        <h2 className="mb-3 text-lg font-bold">Riwayat pembayaran ({s.payments.length})</h2>
        {s.payments.length === 0 && <p className="text-sm text-slate-500">Belum ada pembayaran.</p>}
        <ul className="divide-y divide-slate-100">
          {s.payments.map((pay) => (
            <li key={pay.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-semibold">{pay.orderId} — {pay.plan} — <Money value={pay.amount} /></p>
                <p className="text-xs text-slate-500">{pay.method} · dibuat {new Date(pay.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</p>
              </div>
              <StatusBadge status={pay.status} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
