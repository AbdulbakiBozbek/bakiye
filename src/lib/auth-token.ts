export const SESSION_COOKIE = "bakiye_session";
export const SESSION_MAX_AGE_REMEMBER = 60 * 60 * 24 * 30; // 30 days
export const SESSION_MAX_AGE_SHORT = 60 * 60 * 12; // 12 hours

function getSecret(): string {
  const s = process.env.BAKIYE_AUTH_SECRET || process.env.DATABASE_URL || "";
  if (!s) {
    throw new Error("BAKIYE_AUTH_SECRET environment variable is not configured");
  }
  return s;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacHex(payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

export async function signSessionToken(
  sessionVersion: number,
  maxAgeSeconds = SESSION_MAX_AGE_REMEMBER
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + maxAgeSeconds;
  const payload = `v1.${sessionVersion}.${exp}`;
  const sig = await hmacHex(payload);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<{ valid: boolean; version?: number }> {
  if (!token) return { valid: false };
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return { valid: false };

  const version = Number(parts[1]);
  const exp = Number(parts[2]);
  const providedSig = parts[3];

  if (!Number.isInteger(version) || version < 1 || !Number.isFinite(exp)) {
    return { valid: false };
  }
  if (exp <= Math.floor(Date.now() / 1000)) {
    return { valid: false };
  }

  try {
    const expectedSig = await hmacHex(`v1.${version}.${exp}`);
    if (!constantTimeEqualHex(expectedSig, providedSig)) {
      return { valid: false };
    }
    return { valid: true, version };
  } catch {
    return { valid: false };
  }
}
