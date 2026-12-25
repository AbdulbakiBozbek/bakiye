import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_REMEMBER,
  changeAppPassword,
  signSessionToken,
  verifyActiveSession,
} from "@/lib/auth";

export async function PATCH(req: Request) {
  try {
    const authed = await verifyActiveSession();
    if (!authed) {
      return NextResponse.json({ error: "Oturum geçersiz" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { error: "Mevcut şifre ve yeni şifre gereklidir" },
        { status: 400 }
      );
    }

    const result = await changeAppPassword(currentPassword, newPassword);
    if (!result.ok || !result.sessionVersion) {
      return NextResponse.json(
        { error: result.error || "Şifre değiştirilemedi" },
        { status: 400 }
      );
    }

    // Re-sign this device's cookie with the new sessionVersion so current device stays logged in
    // while all other devices are automatically logged out!
    const token = await signSessionToken(result.sessionVersion, SESSION_MAX_AGE_REMEMBER);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_REMEMBER,
    });
    return res;
  } catch (err) {
    console.error("PATCH /api/auth/password error:", err);
    return NextResponse.json({ error: "Şifre güncellenemedi" }, { status: 500 });
  }
}
