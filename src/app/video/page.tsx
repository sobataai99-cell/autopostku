export const instant = false;
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { createVideoAction } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import { Card, PageTitle, StatusBadge, inputCls, labelCls, Money } from "@/components/ui";
import { SLOTS, todayIso } from "@/lib/format";


export default async function VideoPage() {
  const user = await requireUser();
  void user;
  const s = await getStore();
  const products = s.products.filter((p) => p.active);

  return (
    <div>
      <PageTitle title="Buat Video" sub="Dari 1 foto produk → hook 3 detik, naskah 10 detik, narasi, caption + hashtag anti-duplikat, lalu render MP4 vertikal 1080x1920 10 detik." />

      <Card className="mb-5">
        <h2 className="mb-3 text-lg font-bold">Buat 1 video</h2>
        <p className="mb-4 text-sm leading-relaxed text-slate-600">
          Kredit tersisa: <strong>{s.credits.balance}</strong> (1 video = 1 kredit). Tiap slot memakai varian
          hook/caption berbeda supaya video tidak duplikat. Video Tahap 1 adalah slideshow foto dengan zoom
          halus + teks hook — <strong>tanpa audio</strong> (narasi hanya teks; TTS menyusul). Kalau foto tidak
          diunggah, video memakai gambar placeholder dan itu ditulis jelas di hasilnya.
        </p>
        <ActionForm action={createVideoAction} submitLabel="Buat & render video">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="productId" className={labelCls}>Produk *</label>
              <select id="productId" name="productId" required className={inputCls} defaultValue={products[0]?.id ?? ""}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — <Money value={p.price} /></option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="date" className={labelCls}>Tanggal tayang</label>
              <input id="date" name="date" type="date" defaultValue={todayIso()} className={inputCls} />
            </div>
            <div>
              <label htmlFor="slot" className={labelCls}>Slot (WIB)</label>
              <select id="slot" name="slot" className={inputCls} defaultValue="07:00">
                {SLOTS.map((sl) => <option key={sl} value={sl}>{sl}</option>)}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="photo" className={labelCls}>Foto produk (JPG/PNG, maks 10 MB — kosongkan untuk pakai foto katalog / placeholder)</label>
              <input id="photo" name="photo" type="file" accept="image/*" className={inputCls} />
            </div>
          </div>
          <p className="text-xs text-slate-500">Render memakan waktu beberapa detik. Jangan tutup halaman sampai selesai.</p>
        </ActionForm>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Video yang sudah dibuat ({s.videos.length})</h2>
        {s.videos.length === 0 && <p className="text-sm text-slate-500">Belum ada video.</p>}
        <ul className="divide-y divide-slate-100">
          {s.videos.map((v) => {
            const p = s.products.find((x) => x.id === v.productId);
            let qc: Record<string, unknown> = {};
            try { qc = JSON.parse(v.qcResult || "{}"); } catch { qc = {}; }
            return (
              <li key={v.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">#{v.id} — {p?.name} · {v.date} {v.slot} WIB</p>
                    <p className="text-xs text-slate-500">Hook: “{v.hook}”</p>
                    <p className="mt-1 text-xs whitespace-pre-line text-slate-600">{v.caption}</p>
                    <p className="text-xs text-slate-500">{v.hashtags}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      QC: {v.width}x{v.height} · {v.durationSec} dtk · resolusi {qc.resolution ? "✓" : "✗"} · durasi {qc.duration ? "✓" : "✗"} · unik {qc.unique ? "✓" : "✗"} · audio: {String(qc.audio ?? "—")}
                    </p>
                    {v.renderNote && <p className="mt-1 text-xs leading-relaxed text-amber-800">{v.renderNote}</p>}
                    <p className="mt-1 text-xs text-slate-500">Narasi (teks): {v.narration}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={v.status} />
                    {v.filePath && <a href={v.filePath} download className="rounded-xl bg-blue-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-900">Unduh MP4</a>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
