import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";

const COOKIE = "ss_session";

function token(): string {
  const pw = process.env.APP_PASSWORD || "";
  return createHmac("sha256", pw).update("silent-stock-session-v1").digest("hex");
}

export function checkPassword(input: string): boolean {
  const pw = process.env.APP_PASSWORD || "";
  if (!pw) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(pw);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function isLoggedIn(): Promise<boolean> {
  if (!process.env.APP_PASSWORD) return false;
  const c = (await cookies()).get(COOKIE)?.value;
  return c === token();
}

export async function requireAuth() {
  if (!(await isLoggedIn())) redirect("/login");
}

export async function startSession() {
  (await cookies()).set(COOKIE, token(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}
