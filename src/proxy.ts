import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Gerbang login AutoPostKu (Next 16: "proxy", pengganti "middleware").
 * Proxy hanya mengecek KEBERADAAN cookie sesi; validasi penuh dilakukan
 * getSessionUser() di tiap halaman/server action.
 */
const SESSION_COOKIE = "autopostku_session";

export function proxy(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Lindungi semua route kecuali: /login, webhook Midtrans (dipanggil
  // server Midtrans, tanpa cookie), aset _next, favicon, file statis.
  matcher: ["/((?!login|api/webhook|_next|favicon.ico|.*\\..*).*)"],
};
