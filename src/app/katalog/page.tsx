export const instant = false;
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { addProductAction, deleteProductAction } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import { Card, PageTitle, StatusBadge, btnGhost, inputCls, labelCls, Money } from "@/components/ui";
import { shopeeProductUrl } from "@/lib/shopee";

const PER_PAGE = 10;

export default async function KatalogPage({ searchParams }: { searchParams: Promise<{ q?: string; sumber?: string; page?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const q = (sp.q || "").trim().toLowerCase();
  const sumber = sp.sumber || "";
  const page = Math.max(1, parseInt(sp.page || "1", 10) || 1);
  const s = await getStore();
  const filtered = s.products.filter((p) => {
    if (sumber && p.source !== sumber) return false;
    if (q && !p.name.toLowerCase().includes(q) && !p.shopeeItemId.includes(q)) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const items = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const qs = (p: number) => `/katalog?q=${encodeURIComponent(sp.q || "")}&sumber=${sumber}&page=${p}`;

  return (
    <div>
      <PageTitle title="Katalog Produk" sub="Produk Shopee & TikTok yang dipromosi. Tempel link Shopee — Shop ID dan Item ID ter-parse otomatis." />

      <Card className="mb-5">
        <h2 className="mb-3 text-lg font-bold">Tambah produk</h2>
        <ActionForm action={addProductAction} submitLabel="Simpan produk">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className={labelCls}>Nama produk *</label>
              <input id="name" name="name" required className={inputCls} placeholder="Lada Putih Bubuk" />
            </div>
            <div>
              <label htmlFor="price" className={labelCls}>Harga (Rp)</label>
              <input id="price" name="price" type="number" min="0" className={inputCls} placeholder="21750" />
            </div>
            <div>
              <label htmlFor="source" className={labelCls}>Sumber</label>
              <select id="source" name="source" className={inputCls} defaultValue="shopee">
                <option value="shopee">Shopee</option>
                <option value="tiktok">TikTok</option>
                <option value="manual">Manual</option>
              </select>
            </div>
            <div>
              <label htmlFor="commission" className={labelCls}>Komisi affiliate (%)</label>
              <input id="commission" name="commission" type="number" min="0" max="100" className={inputCls} placeholder="5" />
              <p className="mt-1 text-xs text-slate-500">Diisi dari dashboard Shopee/TikTok Affiliate — jangan dikarang.</p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="productUrl" className={labelCls}>Link produk Shopee (opsional)</label>
              <input id="productUrl" name="productUrl" className={inputCls} placeholder="https://shopee.co.id/nama-produk-i.123456.789012" />
              <p className="mt-1 text-xs text-slate-500">Format yang dikenali: …-i.&lt;shopid&gt;.&lt;itemid&gt; atau /product/&lt;shopid&gt;/&lt;itemid&gt;. Link pendek shope.ee tidak bisa di-parse — tempel link panjangnya.</p>
            </div>
            <div>
              <label htmlFor="shopeeItemId" className={labelCls}>Shopee Item ID (Keranjang Oranye)</label>
              <input id="shopeeItemId" name="shopeeItemId" className={inputCls} placeholder="Diisi otomatis dari link, atau isi manual" />
            </div>
            <div>
              <label htmlFor="tiktokProductId" className={labelCls}>TikTok Product ID (Keranjang Kuning)</label>
              <input id="tiktokProductId" name="tiktokProductId" className={inputCls} placeholder="Diisi dari Etalase TikTok" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="photoUrl" className={labelCls}>URL foto HD (opsional)</label>
              <input id="photoUrl" name="photoUrl" className={inputCls} placeholder="https://…/foto-produk.jpg — atau kosongkan, lalu unggah foto saat Buat Video" />
            </div>
          </div>
        </ActionForm>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-bold">Daftar produk ({filtered.length})</h2>
        <form method="get" className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={sp.q || ""} className={`${inputCls} w-56`} placeholder="Cari nama / item ID…" />
          <select name="sumber" defaultValue={sumber} className={`${inputCls} w-40`}>
            <option value="">Semua sumber</option>
            <option value="shopee">Shopee</option>
            <option value="tiktok">TikTok</option>
            <option value="manual">Manual</option>
          </select>
          <button type="submit" className={btnGhost}>Filter</button>
        </form>
        {items.length === 0 && <p className="text-sm text-slate-500">Tidak ada produk yang cocok.</p>}
        <ul className="divide-y divide-slate-100">
          {items.map((p) => (
            <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{p.name} {p.isExample && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">CONTOH</span>}</p>
                <p className="text-xs text-slate-500">
                  <Money value={p.price} /> · {p.source} · Shop {p.shopId || "—"} · Item {p.shopeeItemId || "—"} · TikTok {p.tiktokProductId || "—"} · Komisi {p.commissionPercent}%
                </p>
                <p className="text-xs">
                  {p.productUrl ? <a href={shopeeProductUrl(p.shopId, p.shopeeItemId) || p.productUrl} target="_blank" rel="noreferrer" className="font-semibold text-blue-800 underline">Buka di Shopee</a> : "Tanpa link produk"}
                  {" · "}
                  {p.photoUrl ? <a href={p.photoUrl} target="_blank" rel="noreferrer" className="font-semibold text-blue-800 underline">Foto produk</a> : "Tanpa URL foto"}
                  {" · "}
                  <Link href="/keranjang" className="font-semibold text-blue-800 underline">Atur keranjang</Link>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={p.active ? "aktif" : "gagal"} />
                <form action={deleteProductAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" className="rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Hapus</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-center gap-2 text-sm">
          {page > 1 && <Link href={qs(page - 1)} className={btnGhost}>← Sebelumnya</Link>}
          <span className="text-slate-500">Halaman {page} dari {totalPages}</span>
          {page < totalPages && <Link href={qs(page + 1)} className={btnGhost}>Berikutnya →</Link>}
        </div>
      </Card>
    </div>
  );
}
