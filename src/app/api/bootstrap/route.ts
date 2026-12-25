import { NextResponse } from "next/server";
import { getBootstrapData } from "@/lib/dashboard";
import { getActiveUserId } from "@/lib/session";
import { verifyActiveSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const authed = await verifyActiveSession();
    if (!authed) {
      return NextResponse.json({ error: "Oturum geçersiz" }, { status: 401 });
    }
    const url = new URL(req.url);
    const refresh = url.searchParams.get("refresh") === "1";
    const userId = await getActiveUserId();
    const data = await getBootstrapData(userId, refresh);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/bootstrap error:", err);
    return NextResponse.json({ error: "Veriler yüklenemedi" }, { status: 500 });
  }
}
