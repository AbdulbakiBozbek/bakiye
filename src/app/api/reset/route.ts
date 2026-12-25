import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId } from "@/lib/session";
import {
  seedDemoData,
  clearDemoData,
  clearUserData,
  resetToEmpty,
} from "../../../../prisma/seed";

export async function POST(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const mode = String(body.mode || "clear_demo");
    const ownerName = body.ownerName ? String(body.ownerName).trim() : undefined;
    const portfolioLabel = body.portfolioLabel ? String(body.portfolioLabel).trim() : undefined;

    if (mode === "clear_demo") {
      // Deletes ONLY seeded demo rows (`isSeeded: true`); preserves ALL user-added records!
      await withDbRetry(() => clearDemoData(prisma, userId));
      return NextResponse.json({ ok: true, mode });
    }

    if (mode === "load_demo" || mode === "demo") {
      // Reloads ONLY seeded demo rows (`isSeeded: true`); preserves ALL user-added records!
      await withDbRetry(() => seedDemoData(prisma, userId, ownerName));
      return NextResponse.json({ ok: true, mode: "load_demo" });
    }

    if (mode === "clear_user") {
      // Separate explicit action: deletes ONLY user-added records (`isSeeded: false`)!
      await withDbRetry(() => clearUserData(prisma, userId));
      return NextResponse.json({ ok: true, mode });
    }

    if (mode === "clear_all" || mode === "empty") {
      await withDbRetry(() => resetToEmpty(prisma, userId, ownerName));
      return NextResponse.json({ ok: true, mode: "clear_all" });
    }

    if (mode === "profile") {
      await withDbRetry(() =>
        prisma.user.update({
          where: { id: userId },
          data: {
            ...(ownerName ? { name: ownerName, ownerName } : {}),
            ...(portfolioLabel ? { portfolioLabel } : {}),
          },
        })
      );
      return NextResponse.json({ ok: true, mode: "profile" });
    }

    return NextResponse.json({ error: "Geçersiz sıfırlama modu" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/reset error:", err);
    return NextResponse.json({ error: "İşlem gerçekleştirilemedi" }, { status: 500 });
  }
}
