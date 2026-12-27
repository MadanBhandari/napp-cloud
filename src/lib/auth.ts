import crypto from "node:crypto";
import {
  getCookie,
  setCookie,
  deleteCookie,
} from "@tanstack/react-start/server";

const SESSION_COOKIE = "napp_session";
const SESSION_SECRET =
  process.env.SESSION_SECRET ?? "napp-dev-session-secret-change-in-prod";

export interface SessionUser {
  id: string;
  businessId: string | null;
  fullName: string;
  email: string;
  role: "SUPER_ADMIN" | "OWNER" | "STAFF" | "CASHIER";
  exp: number; // Unix ms
}

export function hashPassword(secret: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(secret, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(secret: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(secret, salt, 32);
  const stored = Buffer.from(keyHex, "hex");
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function signToken(payload: string): string {
  return crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
}

export function createSessionCookie(user: Omit<SessionUser, "exp">) {
  const session: SessionUser = {
    ...user,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  const sig = signToken(payload);

  setCookie(SESSION_COOKIE, `${payload}.${sig}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return session;
}

export function getSessionUser(): SessionUser | null {
  const raw = getCookie(SESSION_COOKIE);
  if (!raw) return null;

  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;

  const expected = signToken(payload);
  if (sig !== expected) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as SessionUser;

    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSessionCookie() {
  deleteCookie(SESSION_COOKIE, { path: "/" });
}
