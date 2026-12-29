export const instant = false;
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { autoScheduleTodayAction, markPostedAction, cancelScheduleAction } from "@/app/actions";
import ReversalButton from "@/components/ReversalButton";
import ActionForm from "@/components/ActionForm";
import { Card, PageTitle, StatusBadge, inputCls, labelCls, Money } from "@/components/ui";
import { SLOTS, formatDate, todayIso } from "@/lib/format";


export default async function JadwalPage() {
  await requireUser();
  const s = await getStore();
  const products = s.products.filter((p) => p.active);
  const today = todayIso();

  return (
    <div>
      <PageTitle title="Jadwal Otomatis" sub="5 slot/hari — 07.00, 10.00, 13.00, 16.00, 19.00 WIB — masing-masing untuk Shopee Video dan TikTok." />

      <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
        <strong>Posting otomatis penuh menunggu koneksi API resmi.</strong> Yang sudah otomatis di Tahap 1:
        pembuatan 5 video + caption anti-duplikat + antrean per platform. Yang masih manual: mengunggah
        video ke Shopee Video / TikTok dan menempel keranjangnya — lalu tandai “sudah tayang” di bawah.
      </div>

      <Card className="mb-5">
        <h2 className="mb-3 text-lg font-bold">Buat jadwal 1 hari penuh (1 produk, 5 video)</h2>
        <p className="mb-4 text-sm leading-relaxed text-slate-600">
          Sekali klik: 5 video dibuat (satu per slot, hook/caption berbeda) dan masing-masing dijadwalkan ke
          Shopee Video + TikTok — total 10 baris antrean. Butuh 5 kredit. Kredit tersisa: <strong>{s.credits.balance}</strong>.
        </p>
        <ActionForm action={autoScheduleTodayAction} submitLabel="Buat 5 video & jadwalkan">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="productId" className={labelCls}>Produk</label>
              <select id="productId" name="productId" className={`${inputCls} w-64`} defaultValue={products[0]?.id ?? ""}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — <Money value={p.price} /></option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="date" className={labelCls}>Tanggal</label>
              <input id="date" name="date" type="date" defaultValue={today} className={inputCls} />
            </div>
          </div>
        </ActionForm>
        <p className="mt-3 text-xs text-slate-500">Slot: {SLOTS.join(" · ")} WIB. Video yang gagal (mis. semua varian hook sudah dipakai / kredit habis) dilaporkan per slot — tidak diam-diam dilewati.</p>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Antrean jadwal ({s.schedules.length})</h2>
        {s.schedules.length === 0 && <p className="text-sm text-slate-500">Belum ada jadwal. Buat dari form di atas.</p>}
        <ul className="divide-y divide-slate-100">
          {s.schedules.map((sch) => {
            const v = s.videos.find((x) => x.id === sch.videoId);
            const p = v ? s.products.find((x) => x.id === v.productId) : undefined;
            const openUrl = sch.platform === "shopee" ? "https://shopee.co.id/" : "https://www.tiktok.com/tiktokstudio/upload";
            return (
              <li key={sch.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{formatDate(sch.date)} · {sch.slot} WIB — {sch.platform === "shopee" ? "Shopee Video 🧡" : "TikTok 💛"}</p>
                  <p className="text-xs text-slate-500">{p?.name ?? "—"} — {v?.hook ?? ""}</p>
                  <p className="text-xs text-slate-500">{sch.note}</p>
                  <p className="mt-1 flex flex-wrap gap-3 text-xs">
                    {v?.filePath && <a href={v.filePath} download className="font-semibold text-blue-800 underline">Unduh video</a>}
                    <a href={openUrl} target="_blank" rel="noreferrer" className="font-semibold text-blue-800 underline">
                      Buka {sch.platform === "shopee" ? "Shopee" : "TikTok Studio"} ↗
                    </a>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={sch.status} />
                  {sch.status !== "tayang" && sch.status !== "batal" && (
                    <form action={markPostedAction}>
                      <input type="hidden" name="id" value={sch.id} />
                      <button type="submit" className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800">
                        Tandai sudah tayang
                      </button>
                    </form>
                  )}
                  {sch.status === "terjadwal" && (
                    <ReversalButton
                      label="Batalkan jadwal"
                      title={`Batalkan jadwal ${sch.platform === "shopee" ? "Shopee Video" : "TikTok"} ${sch.date} ${sch.slot}`}
                      action={cancelScheduleAction}
                      hidden={{ scheduleId: String(sch.id) }}
                      summary={[
                        "Status jadwal jadi BATAL, history tetap terbaca (tidak dihapus).",
                        "Kredit render (1 per video) kembali hanya bila semua jadwal video ini batal dan belum ada yang tayang — satu kali.",
                      ]}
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
