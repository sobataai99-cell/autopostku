"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Dashboard", icon: "▦" },
  { href: "/katalog", label: "Katalog Produk", icon: "▤" },
  { href: "/keranjang", label: "Atur Keranjang", icon: "◈" },
  { href: "/video", label: "Buat Video", icon: "▶" },
  { href: "/jadwal", label: "Jadwal Otomatis", icon: "◷" },
  { href: "/koneksi", label: "Hubungkan Akun", icon: "🔗" },
  { href: "/pembayaran", label: "Pembayaran", icon: "₍₎" },
  { href: "/pengaturan", label: "Pengaturan", icon: "⚙" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

export default function Sidebar({ username }: { username: string }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const nav = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-4 pt-5 pb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-lg font-black text-[#0a0f38]">A</div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight text-white">AutoPostKu</p>
            <p className="truncate text-xs text-blue-200">1 foto · 2 keranjang</p>
          </div>
        )}
      </div>
      {!collapsed && (
        <div className="px-4 pb-3">
          <p className="rounded-xl border border-blue-800/60 bg-blue-950/70 px-3 py-2 text-xs font-semibold text-blue-100">
            Masuk sebagai: {username}
          </p>
          <p className="mt-1.5 text-[11px] leading-snug text-blue-200/80">Self-use — dipakai sendiri dulu sampai terbukti works.</p>
        </div>
      )}
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Menu utama">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setMobileOpen(false)}
              className={`mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                active ? "bg-blue-800 text-white shadow-[0_2px_8px_rgba(0,0,0,0.35)]" : "text-blue-100 hover:bg-blue-900/60 hover:text-white"
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center text-base">{n.icon}</span>
              {!collapsed && <span className="min-w-0 flex-1 truncate">{n.label}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="hidden w-full rounded-xl border border-blue-800/60 px-3 py-2 text-xs font-semibold text-blue-100 hover:bg-blue-900/60 lg:block"
        >
          {collapsed ? "Perbesar menu" : "Ciutkan menu"}
        </button>
        {!collapsed && (
          <div className="mt-3 rounded-xl bg-white px-3 py-2 text-center">
            <p className="text-[10px] leading-none text-slate-500">by</p>
            <p className="text-sm font-black tracking-tight text-[#0a0f38]">Rancang Alur</p>
            <p className="mt-0.5 text-[10px] leading-snug text-slate-500">Rancang Sistem Sesuai Alurmu</p>
          </div>
        )}
        <form action="/api/logout" method="post" className="mt-3">
          <button type="submit" className="w-full rounded-xl border border-blue-800/60 px-3 py-2 text-xs font-semibold text-blue-100 hover:bg-blue-900/60">
            Keluar
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-40 flex items-center justify-between bg-[#0a0f38] px-4 py-3 lg:hidden">
        <p className="text-base font-bold text-white">AutoPostKu <span className="text-xs font-normal text-blue-200">by Rancang Alur</span></p>
        <button type="button" onClick={() => setMobileOpen(!mobileOpen)} className="rounded-lg bg-blue-800 px-3 py-1.5 text-sm font-semibold text-white" aria-label="Buka menu">
          {mobileOpen ? "✕" : "☰"}
        </button>
      </div>
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0a0f38] transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        {nav}
      </aside>
      {mobileOpen && <button type="button" aria-label="Tutup menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/40 lg:hidden" />}
      <div className="hidden lg:block lg:w-64 lg:shrink-0" aria-hidden="true" />
    </>
  );
}
