import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId } from "@/lib/session";

export async function GET() {
  const userId = await getActiveUserId();
  const institutions = await prisma.institution.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ institutions });
}

export async function POST(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const name = String(body.name || "").trim();
    const type = String(body.type || "BANKA").trim();
    const color = String(body.color || "#4338CA").trim();
    if (!name) {
      return NextResponse.json({ error: "Kurum adı boş olamaz" }, { status: 400 });
    }
    const shortCode =
      String(body.shortCode || "")
        .trim()
        .toUpperCase()
        .slice(0, 2) ||
      name
        .split(/\s+/)
        .map((w: string) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

    const created = await withDbRetry(() =>
      prisma.institution.create({
        data: {
          userId,
          name,
          type,
          shortCode,
          color,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ institution: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/institutions error:", err);
    return NextResponse.json({ error: "Kurum eklenemedi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });

    const existing = await withDbRetry(() => prisma.institution.findUnique({ where: { id } }));
    if (!existing) return NextResponse.json({ error: "Kurum bulunamadı" }, { status: 404 });

    const name = body.name !== undefined ? String(body.name).trim() : existing.name;
    const shortCode =
      body.shortCode !== undefined && String(body.shortCode).trim()
        ? String(body.shortCode).trim().toUpperCase().slice(0, 2)
        : name
            .split(/\s+/)
            .map((w: string) => w[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);

    const updated = await withDbRetry(() =>
      prisma.institution.update({
        where: { id, userId },
        data: {
          name,
          type: body.type !== undefined ? String(body.type).trim() : existing.type,
          color: body.color !== undefined ? String(body.color).trim() : existing.color,
          shortCode,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ institution: updated });
  } catch (err) {
    console.error("PATCH /api/institutions error:", err);
    return NextResponse.json({ error: "Kurum güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await getActiveUserId();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });
    await withDbRetry(() => prisma.institution.delete({ where: { id, userId } }));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/institutions error:", err);
    return NextResponse.json({ error: "Kurum silinemedi" }, { status: 500 });
  }
}
