export const instant = false;
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { Card, PageTitle, StatCard, StatusBadge } from "@/components/ui";
import { formatDate, rupiah, todayIso } from "@/lib/format";
import { PLANS } from "@/lib/seed-data";


export default async function DashboardPage() {
  await requireUser();
  const s = await getStore();
  const today = todayIso();
  const todaysSchedules = s.schedules.filter((x) => x.date === today);
  const todaysVideos = s.videos.filter((v) => v.date === today);
  const posted = todaysSchedules.filter((x) => x.status === "tayang").length;
  const activeProducts = s.products.filter((p) => p.active).length;
  const plan = PLANS[s.subscription.plan];
  const shopee = s.connectedAccounts.find((a) => a.platform === "shopee");
  const tiktok = s.connectedAccounts.find((a) => a.platform === "tiktok");

  return (
    <div>
      <PageTitle title="Dashboard" sub="Ringkasan hari ini. Semua angka dihitung dari data di aplikasi ini." />

      <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
        <strong>Jujur dulu:</strong> posting otomatis penuh masih menunggu koneksi API resmi Shopee &amp;
        TikTok. Antrean Tahap 1 menyiapkan video + caption + keranjang — videonya bisa diunduh, lalu
        ditayangkan lewat aplikasi Shopee / TikTok, dan ditandai “sudah tayang” di halaman Jadwal.
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="blue" label="Video hari ini" value={todaysVideos.length} sub={`${posted} dari ${todaysSchedules.length} jadwal sudah ditandai tayang`} />
        <StatCard tone="green" label="Sisa kredit" value={s.credits.balance} sub={`Paket ${plan.label} — 1 video = 1 kredit`} />
        <StatCard tone="orange" label="Produk aktif" value={activeProducts} sub={`${s.products.length} produk di katalog`} />
        <StatCard tone="red" label="Paket" value={plan.label} sub={s.subscription.endsAt ? `Aktif sampai ${formatDate(s.subscription.endsAt.slice(0, 10))}` : "—"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Akun terhubung</h2>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">Shopee — Keranjang Oranye</p>
                <p className="text-slate-500">{shopee?.accountId || shopee?.shopId || shopee?.affiliateId ? `ID: ${shopee.accountId || shopee.shopId || shopee.affiliateId}` : "Belum ada ID yang disimpan."}</p>
              </div>
              <StatusBadge status={shopee?.status ?? "belum_terhubung"} />
            </li>
            <li className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">TikTok — Keranjang Kuning</p>
                <p className="text-slate-500">{tiktok?.accountId || tiktok?.shopId ? `ID: ${tiktok.accountId || tiktok.shopId}` : "Belum ada ID yang disimpan."}</p>
              </div>
              <StatusBadge status={tiktok?.status ?? "belum_terhubung"} />
            </li>
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Status “Manual” artinya hanya ID yang disimpan — <strong>bukan</strong> koneksi API resmi.
            Atur di <Link href="/koneksi" className="font-semibold text-blue-800 underline">Hubungkan Akun</Link>.
            Aplikasi ini tidak pernah meminta password Shopee/TikTok.
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Jadwal hari ini ({formatDate(today)})</h2>
          {todaysSchedules.length === 0 && (
            <p className="text-sm text-slate-500">
              Belum ada jadwal hari ini. Buat dari{" "}
              <Link href="/jadwal" className="font-semibold text-blue-800 underline">Jadwal Otomatis</Link>{" "}
              — pilih produk, 5 video (jam 07.00–19.00) dibuat sekaligus, masing-masing untuk Shopee + TikTok.
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {todaysSchedules.map((sch) => {
              const v = s.videos.find((x) => x.id === sch.videoId);
              const p = v ? s.products.find((x) => x.id === v.productId) : undefined;
              return (
                <li key={sch.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{sch.slot} WIB — {sch.platform === "shopee" ? "Shopee Video 🧡" : "TikTok 💛"}</p>
                    <p className="truncate text-xs text-slate-500">{p?.name ?? "—"} — {v?.hook ?? ""}</p>
                  </div>
                  <StatusBadge status={sch.status} />
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Video terbaru</h2>
          {s.videos.length === 0 && <p className="text-sm text-slate-500">Belum ada video. Buat pertama dari <Link href="/video" className="font-semibold text-blue-800 underline">Buat Video</Link>.</p>}
          <ul className="divide-y divide-slate-100">
            {s.videos.slice(0, 5).map((v) => {
              const p = s.products.find((x) => x.id === v.productId);
              return (
                <li key={v.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold">#{v.id} — {p?.name} · {v.date} {v.slot}</p>
                  <p className="text-xs text-slate-500">{v.hook} · {v.filePath ? <a className="font-semibold text-blue-800 underline" href={v.filePath}>Unduh MP4</a> : "belum ada file"}</p>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-bold">Jejak audit (terbaru)</h2>
          <ul className="divide-y divide-slate-100">
            {s.auditLogs.slice(0, 5).map((a) => (
              <li key={a.id} className="py-2 text-sm first:pt-0 last:pb-0">
                <span className="font-semibold">{a.action}</span> — {a.detail}
                <span className="block text-xs text-slate-400">{new Date(a.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <p className="mt-4 text-xs text-slate-500">Paket {plan.label}: {rupiah(plan.price)}{plan.price === 0 ? "" : "/30 hari"} · maks {plan.maxProducts} produk · maks {plan.maxVideosPerDay} video/hari.</p>
    </div>
  );
}
