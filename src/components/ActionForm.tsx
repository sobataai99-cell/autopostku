"use client";

import { useActionState } from "react";
import { btnPrimary } from "./ui";

type ActionFn = (prev: { error?: string; ok?: string } | null, form: FormData) => Promise<{ error?: string; ok?: string } | null>;

export default function ActionForm({ action, submitLabel, children }: { action: ActionFn; submitLabel: string; children: React.ReactNode }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} encType="multipart/form-data" className="space-y-4">
      {children}
      {state?.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">{state.ok}</p>}
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? "Menyimpan…" : submitLabel}
      </button>
    </form>
  );
}
