import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId, PROFILE_COOKIE } from "@/lib/session";
import { seedDemoData, resetToEmpty } from "../../../../prisma/seed";

function attachProfileCookie(res: NextResponse, userId: string) {
  res.cookies.set(PROFILE_COOKIE, userId, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}

export async function GET() {
  try {
    const activeUserId = await getActiveUserId();
    const users = await withDbRetry(() =>
      prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          ownerName: true,
          portfolioLabel: true,
          avatarColor: true,
          isDemo: true,
          _count: { select: { assets: true } },
        },
      })
    );
    return NextResponse.json({ activeUserId, profiles: users });
  } catch (err) {
    console.error("GET /api/profiles error:", err);
    return NextResponse.json({ error: "Profiller yüklenemedi" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const ownerName = String(body.ownerName || "").trim() || "Baki";
    const portfolioLabel = String(body.portfolioLabel || "").trim() || "Yeni Portföy";
    const avatarColor = String(body.avatarColor || "#4338CA").trim();
    const startWithDemo = Boolean(body.startWithDemo);

    const newId = `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    await withDbRetry(async () => {
      if (startWithDemo) {
        await seedDemoData(prisma, newId, ownerName, {
          ownerName,
          portfolioLabel,
          avatarColor,
        });
      } else {
        await resetToEmpty(prisma, newId, ownerName, {
          ownerName,
          portfolioLabel,
          avatarColor,
        });
      }
    });

    const res = NextResponse.json(
      { ok: true, id: newId, ownerName, portfolioLabel },
      { status: 201 }
    );
    return attachProfileCookie(res, newId);
  } catch (err) {
    console.error("POST /api/profiles error:", err);
    return NextResponse.json({ error: "Yeni profil oluşturulamadı" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action || "switch");

    if (action === "switch") {
      const targetId = String(body.userId || "").trim();
      if (!targetId) {
        return NextResponse.json({ error: "Profil seçilmedi" }, { status: 400 });
      }
      const target = await withDbRetry(() =>
        prisma.user.findUnique({ where: { id: targetId }, select: { id: true, ownerName: true, portfolioLabel: true } })
      );
      if (!target) {
        return NextResponse.json({ error: "Profil bulunamadı" }, { status: 404 });
      }
      const res = NextResponse.json({ ok: true, activeUserId: target.id, profile: target });
      return attachProfileCookie(res, target.id);
    }

    if (action === "update") {
      const targetId = String(body.userId || (await getActiveUserId())).trim();
      const ownerName = body.ownerName !== undefined ? String(body.ownerName).trim() : undefined;
      const portfolioLabel =
        body.portfolioLabel !== undefined ? String(body.portfolioLabel).trim() : undefined;
      const avatarColor =
        body.avatarColor !== undefined ? String(body.avatarColor).trim() : undefined;

      const updated = await withDbRetry(() =>
        prisma.user.update({
          where: { id: targetId },
          data: {
            ...(ownerName ? { name: ownerName, ownerName } : {}),
            ...(portfolioLabel ? { portfolioLabel } : {}),
            ...(avatarColor ? { avatarColor } : {}),
          },
        })
      );
      return NextResponse.json({ ok: true, profile: updated });
    }

    return NextResponse.json({ error: "Geçersiz işlem" }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/profiles error:", err);
    return NextResponse.json({ error: "Profil güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id")?.trim();
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });

    const allUsers = await withDbRetry(() =>
      prisma.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true } })
    );
    if (allUsers.length <= 1) {
      return NextResponse.json(
        { error: "Son kalan profil silinemez" },
        { status: 400 }
      );
    }

    await withDbRetry(() => prisma.user.delete({ where: { id } }));
    const fallback = allUsers.find((u) => u.id !== id) ?? allUsers[0];
    const activeNow = await getActiveUserId();
    const nextActive = activeNow === id ? fallback.id : activeNow;

    const res = NextResponse.json({ ok: true, activeUserId: nextActive });
    return attachProfileCookie(res, nextActive);
  } catch (err) {
    console.error("DELETE /api/profiles error:", err);
    return NextResponse.json({ error: "Profil silinemedi" }, { status: 500 });
  }
}
