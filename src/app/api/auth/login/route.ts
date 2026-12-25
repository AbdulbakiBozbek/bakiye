import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_REMEMBER,
  SESSION_MAX_AGE_SHORT,
  authenticateWithPassword,
  checkLoginRateLimit,
  clearLoginFailures,
  recordLoginFailure,
  signSessionToken,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local";

    const rate = checkLoginRateLimit(ip);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Çok fazla hatalı deneme. Lütfen ${rate.retryAfterSec} saniye bekleyin.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const password = String(body.password ?? "");
    const remember = body.remember !== false;

    if (!password) {
      return NextResponse.json({ error: "Lütfen şifrenizi girin" }, { status: 400 });
    }

    const auth = await authenticateWithPassword(password);
    if (!auth.ok || !auth.sessionVersion) {
      recordLoginFailure(ip);
      return NextResponse.json({ error: "Şifre hatalı" }, { status: 401 });
    }

    clearLoginFailures(ip);
    const maxAge = remember ? SESSION_MAX_AGE_REMEMBER : SESSION_MAX_AGE_SHORT;
    const token = await signSessionToken(auth.sessionVersion, maxAge);

    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      ...(remember ? { maxAge } : {}),
    });
    return res;
  } catch (err) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ error: "Giriş sırasında bir hata oluştu" }, { status: 500 });
  }
}
