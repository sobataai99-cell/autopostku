export const instant = false;
import { requireUser } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { saveMayarAction, changePasswordAction, saveRefundRuleAction } from "@/app/actions";
import ActionForm from "@/components/ActionForm";
import { Card, PageTitle, inputCls, labelCls } from "@/components/ui";
import { envStatus } from "@/lib/env-status";


export default async function PengaturanPage() {
  await requireUser();
  const s = await getStore();
  const env = envStatus();

  return (
    <div>
      <PageTitle title="Pengaturan" sub="Ganti kata sandi, link Mayar fallback, dan status konfigurasi (kunci tidak pernah ditampilkan nilainya)." />
      <Card className="mb-4">
        <h2 className="mb-3 text-lg font-bold">Ganti Kata Sandi</h2>
        <ActionForm action={changePasswordAction} submitLabel="Simpan">
          <div>
            <label htmlFor="currentPassword" className={labelCls}>Kata sandi saat ini</label>
            <input id="currentPassword" name="currentPassword" type="password" required autoComplete="current-password" className={inputCls} placeholder="Kata sandi yang sekarang dipakai login" />
          </div>
          <div>
            <label htmlFor="newPassword" className={labelCls}>Kata sandi baru</label>
            <input id="newPassword" name="newPassword" type="password" required minLength={8} autoComplete="new-password" className={inputCls} placeholder="Minimal 8 karakter" />
            <p className="mt-1 text-xs text-slate-500">Minimal 8 karakter. Pakai yang mudah Amir ingat, tapi sulit ditebak orang lain.</p>
          </div>
          <div>
            <label htmlFor="confirmPassword" className={labelCls}>Ulangi kata sandi baru</label>
            <input id="confirmPassword" name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" className={inputCls} placeholder="Ketik ulang kata sandi baru" />
          </div>
        </ActionForm>
      </Card>
      <Card className="mb-4">
        <h2 className="mb-3 text-lg font-bold">Fallback pembayaran — Mayar</h2>
        <ActionForm action={saveMayarAction} submitLabel="Simpan link Mayar">
          <div>
            <label htmlFor="mayarLink" className={labelCls}>Link Mayar (payment link)</label>
            <input id="mayarLink" name="mayarLink" defaultValue={s.settings.mayar_link || process.env.MAYAR_LINK || ""} className={inputCls} placeholder="https://mayar.id/…" />
            <p className="mt-1 text-xs text-slate-500">Dipakai di halaman Pembayaran kalau Midtrans belum dikonfigurasi. Kosongkan kalau tidak dipakai.</p>
          </div>
        </ActionForm>
      </Card>
      <Card>
        <h2 className="mb-3 text-lg font-bold">Status konfigurasi (.env.local)</h2>
        <ul className="divide-y divide-slate-100">
          {env.map((e) => (
            <li key={e.key} className="flex flex-wrap items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div>
                <p className="text-sm font-semibold">{e.label} <span className="font-mono text-xs text-slate-400">{e.key}</span></p>
                <p className="text-xs text-slate-500">{e.hint}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${e.configured ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-600"}`}>
                {e.configured ? "Terisi" : "Kosong"}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Cara mengisi: salin <code>.env.example</code> ke <code>.env.local</code>, isi kunci yang perlu,
          lalu restart <code>npm run dev</code>. Jangan commit <code>.env.local</code>.
        </p>
      </Card>
      <Card className="mt-4">
        <h2 className="mb-3 text-lg font-bold">Aturan refund</h2>
        <ActionForm action={saveRefundRuleAction} submitLabel="Simpan aturan refund">
          <div>
            <label htmlFor="refundApprovalThreshold" className={labelCls}>Batas approval refund besar (Rp)</label>
            <input id="refundApprovalThreshold" name="refundApprovalThreshold" type="number" min={0} defaultValue={s.settings.refund_approval_threshold ?? "200000"} className={inputCls} />
            <p className="mt-1 text-xs text-slate-500">Refund di atas batas ini wajib centang persetujuan Owner di pop-up refund. Isi 0 untuk tanpa approval khusus. Perubahan tercatat di audit log.</p>
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}
