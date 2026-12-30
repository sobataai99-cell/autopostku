export const instant = false;
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { saveBasketAction } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import { Card, PageTitle, inputCls, labelCls, Money } from "@/components/ui";


export default async function KeranjangPage() {
  await requireUser();
  const s = await getStore();
  // Opsi dropdown dari katalog, didedupe per ID (dua produk bisa berbagi ID).
  const dedupe = (rows: { value: string; label: string }[]) => {
    const seen = new Set<string>();
    return rows.filter((r) => (seen.has(r.value) ? false : (seen.add(r.value), true)));
  };
  const shopeeOptions = dedupe(s.products.filter((p) => p.shopeeItemId).map((p) => ({ value: p.shopeeItemId, label: `${p.shopeeItemId} — ${p.name}` })));
  const tiktokOptions = dedupe(s.products.filter((p) => p.tiktokProductId).map((p) => ({ value: p.tiktokProductId, label: `${p.tiktokProductId} — ${p.name}` })));
  // Nilai keranjang yang sudah tersimpan WAJIB selalu ada sebagai opsi,
  // walaupun produk sumber ID-nya sudah dihapus dari katalog. Tanpa ini
  // dropdown tampil kosong dan klik Simpan menghapus nilai tersimpan.
  const withSaved = (options: { value: string; label: string }[], saved?: string) =>
    saved && !options.some((o) => o.value === saved)
      ? [{ value: saved, label: `${saved} — tersimpan (produk sumber ID sudah tidak di katalog)` }, ...options]
      : options;

  return (
    <div>
      <PageTitle title="Atur Keranjang" sub="Per produk, pilih Keranjang Oranye (Shopee) dan Keranjang Kuning (TikTok) dari dropdown — tanpa copy-paste. Lalu Simpan." />
      <Card>
        <p className="mb-4 text-sm leading-relaxed text-slate-600">
          Dropdown diisi dari katalog: Item ID Shopee yang sudah ada di katalog, dan Product ID TikTok yang
          sudah ada di katalog. Kalau ID yang dicari belum ada, tambahkan dulu produknya di{" "}
          <a href="/katalog" className="font-semibold text-blue-800 underline">Katalog Produk</a>.
        </p>
        {s.products.length === 0 && <p className="text-sm text-slate-500">Belum ada produk.</p>}
        <ul className="divide-y divide-slate-100">
          {s.products.map((p) => {
            const b = s.basketSettings.find((x) => x.productId === p.id);
            return (
              <li key={p.id} className="py-4 first:pt-0 last:pb-0">
                <p className="text-sm font-semibold">{p.name} — <Money value={p.price} /></p>
                <ActionForm action={saveBasketAction} submitLabel="Simpan Pengaturan Keranjang">
                  <input type="hidden" name="productId" value={p.id} />
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className={labelCls} htmlFor={`shopee-${p.id}`}>Keranjang Oranye — Shopee Item ID</label>
                      <select id={`shopee-${p.id}`} name="shopeeItemId" defaultValue={b?.shopeeItemId ?? ""} className={inputCls}>
                        <option value="">— Belum dipilih —</option>
                        {withSaved(shopeeOptions, b?.shopeeItemId).map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls} htmlFor={`tiktok-${p.id}`}>Keranjang Kuning — TikTok Product ID</label>
                      <select id={`tiktok-${p.id}`} name="tiktokProductId" defaultValue={b?.tiktokProductId ?? ""} className={inputCls}>
                        <option value="">— Belum dipilih —</option>
                        {withSaved(tiktokOptions, b?.tiktokProductId).map((o) => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </ActionForm>
                <p className="mt-2 text-xs text-slate-500">
                  Tersimpan saat ini: Oranye {b?.shopeeItemId || "—"} · Kuning {b?.tiktokProductId || "—"}
                  {(!b?.shopeeItemId || !b?.tiktokProductId) && " — lengkapi keduanya supaya 1 video bisa tayang di 2 platform."}
                </p>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
