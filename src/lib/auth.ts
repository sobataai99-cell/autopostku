import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes } from "crypto";
import { getStore, saveStore, verifyPassword, type User } from "./store";

export const SESSION_COOKIE = "autopostku_session";

export async function login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const s = await getStore();
  const user = s.users.find((u) => u.username === username && u.active);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { ok: false, error: "Username atau kata sandi salah." };
  }
  const token = randomBytes(32).toString("hex");
  s.sessions.push({ token, userId: user.id, createdAt: new Date().toISOString() });
  await saveStore(s);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, { httpOnly: true, path: "/", maxAge: 7 * 24 * 3600, sameSite: "lax" });
  return { ok: true };
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const s = await getStore();
    s.sessions = s.sessions.filter((x) => x.token !== token);
    await saveStore(s);
  }
  jar.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await getStore();
  const sess = s.sessions.find((x) => x.token === token);
  if (!sess) return null;
  return s.users.find((u) => u.id === sess.userId && u.active) ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}
