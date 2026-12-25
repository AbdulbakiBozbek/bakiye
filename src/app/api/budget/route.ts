import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId } from "@/lib/session";

export async function POST(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const title = String(body.title || "").trim();
    const type = String(body.type || "SABIT_GIDER").toUpperCase();
    const category = String(body.category || "Genel").trim();
    const amount = Number(body.amount || 0);
    const currency = String(body.currency || "TRY").toUpperCase() === "USD" ? "USD" : "TRY";

    if (!title || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Başlık ve geçerli bir tutar zorunludur" }, { status: 400 });
    }

    const item = await withDbRetry(() =>
      prisma.budgetItem.create({
        data: {
          userId,
          institutionId: body.institutionId ? String(body.institutionId) : null,
          type,
          title,
          category,
          amount,
          currency,
          dayOfMonth: body.dayOfMonth ? Number(body.dayOfMonth) : null,
          dueDateLabel: body.dueDateLabel ? String(body.dueDateLabel).trim() : null,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("POST /api/budget error:", err);
    return NextResponse.json({ error: "Bütçe kalemi eklenemedi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });

    const updated = await withDbRetry(async () => {
      const existing = await prisma.budgetItem.findUnique({ where: { id } });
      if (!existing) return null;

      const type = body.type ? String(body.type).toUpperCase() : existing.type;
      const currency =
        body.currency !== undefined
          ? String(body.currency).toUpperCase() === "USD"
            ? "USD"
            : "TRY"
          : existing.currency;

      return prisma.budgetItem.update({
        where: { id, userId },
        data: {
          type,
          title: body.title !== undefined ? String(body.title).trim() : existing.title,
          category: body.category !== undefined ? String(body.category).trim() : existing.category,
          amount:
            body.amount !== undefined && Number.isFinite(Number(body.amount)) && Number(body.amount) > 0
              ? Number(body.amount)
              : existing.amount,
          currency,
          dayOfMonth:
            type === "PLANLI_GIDER"
              ? null
              : body.dayOfMonth !== undefined
              ? Number(body.dayOfMonth) || null
              : existing.dayOfMonth,
          dueDateLabel:
            type === "PLANLI_GIDER"
              ? body.dueDateLabel !== undefined
                ? String(body.dueDateLabel).trim()
                : existing.dueDateLabel
              : null,
          institutionId:
            body.institutionId !== undefined
              ? body.institutionId
                ? String(body.institutionId)
                : null
              : existing.institutionId,
          isSeeded: false,
        },
      });
    });
    if (!updated) return NextResponse.json({ error: "Kayıt bulunamadı" }, { status: 404 });
    return NextResponse.json({ item: updated });
  } catch (err) {
    console.error("PATCH /api/budget error:", err);
    return NextResponse.json({ error: "Bütçe kalemi güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await getActiveUserId();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });
    await withDbRetry(() =>
      prisma.budgetItem.delete({ where: { id, userId } })
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/budget error:", err);
    return NextResponse.json({ error: "Bütçe kalemi silinemedi" }, { status: 500 });
  }
}
