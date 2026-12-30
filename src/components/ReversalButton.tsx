"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { inputCls, labelCls } from "./ui";

type ActionFn = (prev: { error?: string; ok?: string } | null, form: FormData) => Promise<{ error?: string; ok?: string } | null>;

/**
 * Tombol Refund/Batalkan + pop-up konfirmasi gaya ERP: di tengah halaman
 * (portal ke body supaya tidak nempel header), kepala gradien biru, ringkasan
 * yang akan berbalik, alasan wajib, tombol Batal/Proses menempel di bawah,
 * tidak tertutup klik luar, gagal validasi pop-up tetap terbuka dengan isian
 * dipertahankan, tombol nonaktif selama proses (anti dobel klik).
 */
export default function ReversalButton({
  label,
  title,
  summary,
  action,
  hidden,
  amountDefault,
  amountLabel,
  approvalThreshold,
  buttonClassName,
}: {
  label: string;
  title: string;
  summary: string[];
  action: ActionFn;
  hidden: Record<string, string>;
  amountDefault?: number;
  amountLabel?: string;
  approvalThreshold?: number;
  buttonClassName?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState(amountDefault !== undefined ? String(amountDefault) : "");
  const [approved, setApproved] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  // Number(), bukan parseInt(): "1e5" dari input type=number = 100000, bukan 1.
  const amountNum = Math.round(Number(amount) || 0);
  const needsApproval = approvalThreshold !== undefined && approvalThreshold > 0 && amountNum > approvalThreshold;

  async function submit() {
    if (pending) return;
    setError("");
    if (!reason.trim()) {
      setError("Alasan wajib diisi.");
      return;
    }
    if (needsApproval && !approved) {
      setError(`Nominal di atas batas approval Rp${approvalThreshold!.toLocaleString("id-ID")} — centang persetujuan Owner dulu.`);
      return;
    }
    setPending(true);
    try {
      const fd = new FormData();
      for (const [k, v] of Object.entries(hidden)) fd.set(k, v);
      fd.set("reason", reason.trim());
      if (amountDefault !== undefined) fd.set("amount", String(amountNum));
      if (approved) fd.set("approvedLarge", "1");
      const r = await action(null, fd);
      if (r?.error) {
        setError(r.error);
        setPending(false);
        return;
      }
      setOk(r?.ok ?? "Berhasil.");
      setPending(false);
      router.refresh();
    } catch {
      setError("Gagal memproses. Periksa koneksi, lalu coba lagi.");
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setError(""); setOk(""); }}
        className={buttonClassName ?? "rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"}
      >
        {label}
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900/50 sm:items-center sm:p-4">
            <div className="flex max-h-[100dvh] w-full max-w-md flex-col bg-white shadow-xl sm:max-h-[90vh] sm:rounded-xl">
              <div className="rounded-t-xl bg-gradient-to-r from-[#172554] to-[#1e3a8a] px-4 py-3">
                <h3 className="text-base font-bold text-white">{title}</h3>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
                <ul className="space-y-1 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {summary.map((line, i) => (
                    <li key={i}>• {line}</li>
                  ))}
                </ul>
                {amountDefault !== undefined && (
                  <div>
                    <label htmlFor="reversal-amount" className={labelCls}>{amountLabel ?? "Nominal refund (Rp)"}</label>
                    <input
                      id="reversal-amount"
                      type="number"
                      min={1}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className={inputCls}
                      disabled={pending}
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="reversal-reason" className={labelCls}>Alasan (wajib)</label>
                  <textarea
                    id="reversal-reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    className={inputCls}
                    placeholder="Tulis alasan pembatalan/refund…"
                    disabled={pending}
                  />
                </div>
                {needsApproval && (
                  <label className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} disabled={pending} className="mt-0.5" />
                    <span>Refund besar (di atas Rp{approvalThreshold!.toLocaleString("id-ID")}). Saya Owner menyetujui refund ini.</span>
                  </label>
                )}
                {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
                {ok && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">{ok}</p>}
              </div>
              <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  disabled={pending}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-blue-100 disabled:opacity-50"
                >
                  {ok ? "Tutup" : "Batal"}
                </button>
                {!ok && (
                  <button
                    type="button"
                    onClick={submit}
                    disabled={pending}
                    className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {pending ? "Memproses…" : "Proses"}
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
