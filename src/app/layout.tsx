import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import { getSessionUser } from "@/lib/auth";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AutoPostKu — 1 Foto, 2 Keranjang",
  description: "AutoPostKu: 1 foto produk jadi video jualan, terjadwal otomatis ke TikTok (Keranjang Kuning) dan Shopee Video (Keranjang Oranye). Self-use Tahap 1.",
};

/**
 * Shell membaca cookie sesi — dibungkus Suspense supaya layout tetap bisa
 * di-prerender (pola yang sama seperti SidebarLoader di OperationKu).
 */
async function Shell({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) {
    return <main className="mx-auto w-full max-w-md px-4 py-10">{children}</main>;
  }
  return (
    <div className="flex min-h-screen">
      <Sidebar username={user.username} />
      <div className="min-w-0 flex-1 pt-14 lg:pt-0">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
        <footer className="print:hidden mx-auto w-full max-w-6xl px-4 pb-8 text-xs leading-relaxed text-slate-400 sm:px-6">
          AutoPostKu — Tahap 1, self-use. Posting otomatis penuh menunggu koneksi API resmi Shopee &amp;
          TikTok; antrean Tahap 1 disiapkan untuk diunduh dan ditandai tayang manual. Komisi affiliate
          dibayar oleh Shopee / TikTok, bukan oleh aplikasi ini. by Rancang Alur.
        </footer>
      </div>
    </div>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-ivory text-slate-900">
        <Suspense fallback={<main className="mx-auto w-full max-w-6xl px-4 py-6"><p className="text-sm text-slate-500">Memuat AutoPostKu…</p></main>}>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}
