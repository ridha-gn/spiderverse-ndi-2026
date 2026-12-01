import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Demo login for the jury: username "jury" + ADMIN_PASSWORD (env).
// The password is shown on the Jury Hub on purpose; this gate only keeps
// search engines and casual visitors out of the admin pages.

export const ADMIN_USERNAME = "jury";
export const SESSION_COOKIE = "ndi_admin";
const SESSION_SECONDS = 8 * 60 * 60;

function key(): Buffer | null {
  const password = process.env.ADMIN_PASSWORD;
  return password ? createHash("sha256").update(`ndi-admin-v1:${password}`).digest() : null;
}

function sign(expiresAt: number, secret: Buffer): string {
  return createHmac("sha256", secret).update(`${ADMIN_USERNAME}.${expiresAt}`).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function isLoginConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function checkCredentials(username: string, password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  // Evaluate both comparisons to keep timing independent of which one fails.
  const userOk = safeEqual(username.trim().toLowerCase(), ADMIN_USERNAME);
  const passOk = safeEqual(password, expected);
  return userOk && passOk;
}

export async function startSession(): Promise<void> {
  const secret = key();
  if (!secret) return;
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  (await cookies()).set(SESSION_COOKIE, `${expiresAt}.${sign(expiresAt, secret)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const secret = key();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!secret || !token) return false;
  const [expRaw, signature] = token.split(".");
  const expiresAt = Number(expRaw);
  if (!signature || !Number.isFinite(expiresAt) || expiresAt < Date.now() / 1000) return false;
  return safeEqual(signature, sign(expiresAt, secret));
}

/** Call at the top of every protected page / action. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/logs/connexion");
}
