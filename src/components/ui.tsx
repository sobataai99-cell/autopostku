import { rupiah } from "@/lib/format";

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_10px_rgba(10,15,56,0.07)] sm:p-5 ${className}`}>
      {children}
    </section>
  );
}

const STAT_TONES: Record<string, string> = {
  blue: "bg-gradient-to-br from-[#172554] to-[#1e3a8a]",
  green: "bg-gradient-to-br from-[#14532d] to-[#166534]",
  orange: "bg-gradient-to-br from-[#9a3412] to-[#c2410c]",
  red: "bg-gradient-to-br from-[#7f1d1d] to-[#991b1b]",
};

export function StatCard({ tone = "blue", label, value, sub }: { tone?: keyof typeof STAT_TONES; label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className={`rounded-2xl p-4 text-white shadow-[0_4px_14px_rgba(10,15,56,0.20)] sm:p-5 ${STAT_TONES[tone]}`}>
      <p className="text-xs font-semibold tracking-wide text-white/85 uppercase">{label}</p>
      {/* Angka lentur (clamp), bukan text-3xl — aturan tetap: tidak boleh keluar kartu di HP. */}
      <p className="mt-1 text-[clamp(1rem,5vw,1.875rem)] leading-tight font-bold break-words text-white">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-white/85">{sub}</p>}
    </div>
  );
}

export function SectionTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-lg font-bold text-slate-900">{title}</h2>
      {sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}
    </div>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-bold tracking-tight text-[#0a0f38]">{title}</h1>
      {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
    </div>
  );
}

export function Money({ value, className = "" }: { value: number; className?: string }) {
  return <span className={className}>{rupiah(value)}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    draft: { label: "Draft", cls: "bg-slate-100 text-slate-800" },
    siap: { label: "Siap", cls: "bg-sky-100 text-sky-900" },
    terjadwal: { label: "Terjadwal", cls: "bg-amber-100 text-amber-900" },
    siap_tayang: { label: "Siap Tayang", cls: "bg-sky-100 text-sky-900" },
    tayang: { label: "Tayang", cls: "bg-emerald-100 text-emerald-900" },
    gagal: { label: "Gagal", cls: "bg-red-100 text-red-900" },
    menunggu: { label: "Menunggu bayar", cls: "bg-amber-100 text-amber-900" },
    lunas: { label: "Lunas", cls: "bg-emerald-100 text-emerald-900" },
    refund: { label: "REFUND", cls: "bg-red-100 text-red-900" },
    refund_sebagian: { label: "Refund sebagian", cls: "bg-orange-100 text-orange-900" },
    batal: { label: "BATAL", cls: "bg-red-100 text-red-900" },
    kedaluwarsa: { label: "Kedaluwarsa", cls: "bg-slate-200 text-slate-700" },
    aktif: { label: "Aktif", cls: "bg-emerald-100 text-emerald-900" },
    manual: { label: "Manual (bukan API)", cls: "bg-amber-100 text-amber-900" },
    belum_terhubung: { label: "Belum terhubung API", cls: "bg-red-100 text-red-900" },
    terhubung: { label: "Terhubung", cls: "bg-emerald-100 text-emerald-900" },
  };
  const s = map[status] ?? { label: status, cls: "bg-slate-100 text-slate-800" };
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${s.cls}`}>{s.label}</span>;
}

export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-800 focus:ring-2 focus:ring-blue-800/20";
export const labelCls = "mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase";
export const btnPrimary =
  "rounded-xl bg-blue-800 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50";
export const btnGhost =
  "rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-blue-100 hover:text-blue-900";
export const btnDanger =
  "rounded-xl border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50";
