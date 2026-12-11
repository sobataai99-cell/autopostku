"use client";

import { useState } from "react";
import { createPaymentAction } from "@/app/actions";
import type { PlanId } from "@/lib/seed-data";
import { btnPrimary } from "./ui";

export default function BayarButton({ plan, label, disabled }: { plan: PlanId; label: string; disabled?: boolean }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <button
        type="button"
        disabled={disabled || busy}
        className={btnPrimary}
        onClick={async () => {
          setBusy(true);
          setMsg("");
          const r = await createPaymentAction(plan);
          if (r.ok && r.redirectUrl) {
            window.location.href = r.redirectUrl;
            return;
          }
          setMsg(r.error ?? "Gagal membuat pembayaran.");
          setBusy(false);
        }}
      >
        {busy ? "Membuat pembayaran…" : label}
      </button>
      {msg && <p className="mt-2 text-xs leading-relaxed text-red-700">{msg}</p>}
    </div>
  );
}
