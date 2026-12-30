"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions";
import { Card, btnPrimary, inputCls, labelCls } from "@/components/ui";
import PasswordInput from "@/components/PasswordInput";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <div>
      <div className="mb-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0a0f38] text-2xl font-black text-white">A</div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#0a0f38]">AutoPostKu</h1>
        <p className="mt-1 text-sm text-slate-500">1 foto produk · 2 keranjang · tayang terjadwal</p>
        <p className="mt-2 text-xs text-slate-400">by Rancang Alur — Rancang Sistem Sesuai Alurmu</p>
      </div>
      <Card>
        <form action={action} className="space-y-4">
          <div>
            <label htmlFor="username" className={labelCls}>Username</label>
            <input id="username" name="username" autoComplete="username" required className={inputCls} placeholder="amir" />
          </div>
          <div>
            <label htmlFor="password" className={labelCls}>Kata sandi</label>
            <PasswordInput id="password" name="password" autoComplete="current-password" required placeholder="••••••••" />
          </div>
          {state?.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{state.error}</p>}
          <button type="submit" disabled={pending} className={`${btnPrimary} w-full py-2.5`}>
            {pending ? "Masuk…" : "Masuk"}
          </button>
        </form>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          Akun awal: <strong>amir</strong>. Kata sandi awal dicatat di <code>DEPLOY_CHECKLIST.md</code> di
          folder proyek — ganti setelah login pertama. Aplikasi ini self-use: hanya dipakai sendiri dulu.
        </p>
      </Card>
    </div>
  );
}
