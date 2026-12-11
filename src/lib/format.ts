export function rupiah(n: number): string {
  return "Rp" + n.toLocaleString("id-ID");
}

export function todayIso(d = new Date()): string {
  // WIB (Asia/Jakarta)
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return dt.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const SLOTS = ["07:00", "10:00", "13:00", "16:00", "19:00"] as const;
export type Slot = (typeof SLOTS)[number];
