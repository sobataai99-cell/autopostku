export const instant = false;
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { saveAccountAction } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import { Card, PageTitle, StatusBadge, inputCls, labelCls } from "@/components/ui";
import { envStatus } from "@/lib/env-status";


export default async function KoneksiPage() {
  await requireUser();
  const s = await getStore();
  const env = envStatus();
  const shopeeEnv = env.filter((e) => e.key.startsWith("SHOPEE"));
  const tiktokEnv = env.filter((e) => e.key.startsWith("TIKTOK"));

  const accountCard = (platform: "shopee" | "tiktok", title: string, desc: string, envRows: typeof env) => {
    const a = s.connectedAccounts.find((x) => x.platform === platform)!;
    const apiReady = envRows.every((e) => e.configured);
    return (
      <Card>
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <StatusBadge status={a.status} />
        </div>
        <p className="mb-4 text-sm leading-relaxed text-slate-600">{desc}</p>
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed">
          <p className="font-bold">Status API resmi: {apiReady ? "Kredensial terisi — OAuth bisa disiapkan (Tahap 2)." : "BELUM TERHUBUNG API — kredensial kosong."}</p>
          {envRows.map((e) => (
            <p key={e.key}>{e.configured ? "✓" : "✗"} {e.label}: {e.configured ? "terisi" : "kosong"} — {e.hint}</p>
          ))}
        </div>
        <ActionForm action={saveAccountAction} submitLabel="Simpan ID manual">
          <input type="hidden" name="platform" value={platform} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor={`${platform}-account`}>Username / ID akun</label>
              <input id={`${platform}-account`} name="accountId" defaultValue={a.accountId} className={inputCls} placeholder={platform === "shopee" ? "username Shopee" : "@username TikTok"} />
            </div>
            <div>
              <label className={labelCls} htmlFor={`${platform}-shop`}>Shop ID</label>
              <input id={`${platform}-shop`} name="shopId" defaultValue={a.shopId} className={inputCls} placeholder="Shop ID (angka)" />
            </div>
            <div>
              <label className={labelCls} htmlFor={`${platform}-aff`}>Affiliate ID</label>
              <input id={`${platform}-aff`} name="affiliateId" defaultValue={a.affiliateId} className={inputCls} placeholder="ID Affiliate (kalau ada)" />
            </div>
            <div className="flex items-end">
              <p className="text-xs leading-relaxed text-slate-500">
                Menyimpan ID manual <strong>bukan</strong> menghubungkan API. Tombol OAuth resmi di bawah
                sengaja dinonaktifkan sampai kredensial diisi di .env.local.
              </p>
            </div>
          </div>
        </ActionForm>
        <button type="button" disabled className="mt-4 rounded-xl bg-slate-300 px-4 py-2 text-sm font-semibold text-slate-500" title="Butuh kredensial OAuth resmi di .env.local">
          Hubungkan via OAuth resmi (belum tersedia)
        </button>
        <p className="mt-2 text-xs leading-relaxed text-red-700">
          Jangan pernah memasukkan password akun {platform === "shopee" ? "Shopee" : "TikTok"} ke aplikasi apa pun,
          termasuk aplikasi ini. Koneksi resmi hanya lewat login OAuth di situs {platform === "shopee" ? "Shopee" : "TikTok"} sendiri.
        </p>
      </Card>
    );
  };

  return (
    <div>
      <PageTitle title="Hubungkan Akun" sub="Shopee & TikTok — tanpa password. ID manual bisa disimpan sekarang; OAuth resmi menyusul setelah kredensial ada." />
      <div className="grid gap-4 lg:grid-cols-2">
        {accountCard("shopee", "Shopee — Keranjang Oranye", "Untuk affiliator Shopee: produk ditarik dari katalog Shopee Affiliate, keranjang oranye ditempel di Shopee Video. Komisi dibayar Shopee.", shopeeEnv)}
        {accountCard("tiktok", "TikTok — Keranjang Kuning", "Untuk affiliator TikTok: produk dari Etalase Affiliate, keranjang kuning ditempel di video TikTok. Komisi dibayar TikTok.", tiktokEnv)}
      </div>
      <Card className="mt-4">
        <h2 className="mb-2 text-lg font-bold">Google Flow (render video AI)</h2>
        <p className="text-sm leading-relaxed text-slate-600">
          Tahap 1 memakai render slideshow ffmpeg dari foto (bukan Google Flow). Kalau nanti memakai Google
          Flow, kredit render memakai akun Google Flow pengguna sendiri — tidak termasuk langganan.
          Status: <strong>belum dihubungkan</strong> (Tahap 2).
        </p>
      </Card>
    </div>
  );
}
