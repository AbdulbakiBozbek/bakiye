import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma, withDbRetry } from "./prisma";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_REMEMBER,
  SESSION_MAX_AGE_SHORT,
  signSessionToken,
  verifySessionToken,
} from "./auth-token";

export {
  SESSION_COOKIE,
  SESSION_MAX_AGE_REMEMBER,
  SESSION_MAX_AGE_SHORT,
  signSessionToken,
  verifySessionToken,
};

const globalAuth = globalThis as unknown as {
  __bakiyeSessionVersionCache?: { version: number; expiresAt: number };
  __bakiyeLoginAttempts?: Map<string, { count: number; lockedUntil: number }>;
};

const loginAttempts =
  globalAuth.__bakiyeLoginAttempts ?? (globalAuth.__bakiyeLoginAttempts = new Map());

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hex] = parts;
  const expected = Buffer.from(hex, "hex");
  const actual = crypto.scryptSync(plain, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const entry = loginAttempts.get(ip);
  const now = Date.now();
  if (entry && entry.lockedUntil > now) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  return { allowed: true };
}

export function recordLoginFailure(ip: string) {
  const now = Date.now();
  const prev = loginAttempts.get(ip) ?? { count: 0, lockedUntil: 0 };
  const nextCount = prev.lockedUntil > now ? prev.count + 1 : prev.count + 1;
  // Lock for 60s after 5 consecutive failures
  const lockedUntil = nextCount >= 5 ? now + 60_000 : 0;
  loginAttempts.set(ip, { count: lockedUntil ? 0 : nextCount, lockedUntil });
}

export function clearLoginFailures(ip: string) {
  loginAttempts.delete(ip);
}

export async function getCurrentSessionVersion(force = false): Promise<number> {
  const now = Date.now();
  const cached = globalAuth.__bakiyeSessionVersionCache;
  if (!force && cached && cached.expiresAt > now) {
    return cached.version;
  }
  const row = await withDbRetry(() =>
    prisma.appAuth.findUnique({
      where: { id: "global" },
      select: { sessionVersion: true },
    })
  );
  const version = row?.sessionVersion ?? 1;
  globalAuth.__bakiyeSessionVersionCache = { version, expiresAt: now + 5_000 };
  return version;
}

/**
 * Verifies BOTH the signed HttpOnly cookie AND that its sessionVersion
 * has not been revoked by a password change.
 */
export async function verifyActiveSession(): Promise<boolean> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    const check = await verifySessionToken(token);
    if (!check.valid || !check.version) return false;
    const currentVersion = await getCurrentSessionVersion();
    return check.version === currentVersion;
  } catch {
    return false;
  }
}

export async function authenticateWithPassword(
  plainPassword: string
): Promise<{ ok: boolean; sessionVersion?: number }> {
  const row = await withDbRetry(() =>
    prisma.appAuth.findUnique({ where: { id: "global" } })
  );
  if (!row) return { ok: false };
  const match = verifyPassword(plainPassword, row.passwordHash);
  if (!match) return { ok: false };
  return { ok: true, sessionVersion: row.sessionVersion };
}

export async function changeAppPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string; sessionVersion?: number }> {
  if (newPassword.length < 4) {
    return { ok: false, error: "Yeni şifre en az 4 karakter olmalıdır" };
  }
  if (newPassword.length > 72) {
    return { ok: false, error: "Şifre en fazla 72 karakter olabilir" };
  }

  const row = await withDbRetry(() =>
    prisma.appAuth.findUnique({ where: { id: "global" } })
  );
  if (!row) {
    return { ok: false, error: "Güvenlik kaydı bulunamadı" };
  }
  if (!verifyPassword(currentPassword, row.passwordHash)) {
    return { ok: false, error: "Mevcut şifre hatalı" };
  }

  const nextHash = hashPassword(newPassword);
  const updated = await withDbRetry(() =>
    prisma.appAuth.update({
      where: { id: "global" },
      data: {
        passwordHash: nextHash,
        sessionVersion: row.sessionVersion + 1,
      },
    })
  );

  globalAuth.__bakiyeSessionVersionCache = {
    version: updated.sessionVersion,
    expiresAt: Date.now() + 5_000,
  };

  return { ok: true, sessionVersion: updated.sessionVersion };
}
