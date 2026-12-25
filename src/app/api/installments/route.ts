import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId } from "@/lib/session";

export async function POST(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const title = String(body.title || "").trim();
    const category = String(body.category || "Genel").trim();
    const totalCount = Math.max(1, Number(body.totalCount || 1));
    const paidCount = Math.max(0, Math.min(totalCount, Number(body.paidCount || 0)));

    // Accept totalAmount (preferred) OR monthlyAmount and compute the other automatically!
    const rawTotal = Number(body.totalAmount || 0);
    const rawMonthly = Number(body.monthlyAmount || 0);
    const totalAmount = rawTotal > 0 ? rawTotal : rawMonthly * totalCount;
    const monthlyAmount =
      rawTotal > 0 ? Math.round((rawTotal / totalCount) * 100) / 100 : rawMonthly;

    const currency = String(body.currency || "TRY").toUpperCase() === "USD" ? "USD" : "TRY";
    const startMonthLabel = String(body.startMonthLabel || "Ara 2026").trim();
    const endMonthLabel = String(body.endMonthLabel || "Ara 2027").trim();

    if (!title || totalAmount <= 0 || monthlyAmount <= 0) {
      return NextResponse.json({ error: "Başlık ve toplam tutar gerekli" }, { status: 400 });
    }

    const installment = await withDbRetry(() =>
      prisma.installment.create({
        data: {
          userId,
          institutionId: body.institutionId ? String(body.institutionId) : null,
          title,
          category,
          totalAmount,
          monthlyAmount,
          currency,
          paidCount,
          totalCount,
          startMonthLabel,
          endMonthLabel,
          isActive: paidCount < totalCount,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ installment }, { status: 201 });
  } catch (err) {
    console.error("POST /api/installments error:", err);
    return NextResponse.json({ error: "Taksit eklenemedi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });

    const existing = await withDbRetry(() => prisma.installment.findUnique({ where: { id } }));
    if (!existing) return NextResponse.json({ error: "Taksit bulunamadı" }, { status: 404 });

    // Action 1: Pay next installment (+1)
    if (body.action === "pay") {
      const paidCount = Math.min(existing.totalCount, existing.paidCount + 1);
      const updated = await withDbRetry(async () => {
        const res = await prisma.installment.update({
          where: { id },
          data: {
            paidCount,
            isActive: paidCount < existing.totalCount,
          },
        });
        await prisma.transaction.create({
          data: {
            userId,
            institutionId: existing.institutionId,
            installmentId: id,
            kind: "TAKSIT_ODEME",
            title: `${existing.title} Taksit Ödemesi (${paidCount}/${existing.totalCount})`,
            category: existing.category,
            amount: existing.monthlyAmount,
            currency: existing.currency,
            date: new Date(),
            note: `Bitiş: ${existing.endMonthLabel}`,
            isSeeded: false,
          },
        });
        return res;
      });
      return NextResponse.json({ installment: updated });
    }

    // Action 2: Undo last installment payment (-1)
    if (body.action === "undo") {
      if (existing.paidCount <= 0) {
        return NextResponse.json({ error: "Geri alınacak ödeme bulunmuyor" }, { status: 400 });
      }
      const paidCount = Math.max(0, existing.paidCount - 1);
      const updated = await withDbRetry(async () => {
        const res = await prisma.installment.update({
          where: { id },
          data: {
            paidCount,
            isActive: true,
          },
        });
        const lastTx = await prisma.transaction.findFirst({
          where: {
            userId,
            installmentId: id,
            kind: "TAKSIT_ODEME",
          },
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        });
        if (lastTx) {
          await prisma.transaction.delete({ where: { id: lastTx.id } });
        }
        return res;
      });
      return NextResponse.json({ installment: updated });
    }

    // Action 3: Full Edit of Installment fields
    const totalCount = Math.max(1, Number(body.totalCount ?? existing.totalCount));
    const paidCount = Math.max(
      0,
      Math.min(totalCount, Number(body.paidCount ?? existing.paidCount))
    );
    const totalAmount =
      body.totalAmount !== undefined && Number(body.totalAmount) > 0
        ? Number(body.totalAmount)
        : existing.totalAmount;
    const monthlyAmount =
      body.monthlyAmount !== undefined && Number(body.monthlyAmount) > 0
        ? Number(body.monthlyAmount)
        : Math.round((totalAmount / totalCount) * 100) / 100;

    const updated = await withDbRetry(() =>
      prisma.installment.update({
        where: { id, userId },
        data: {
          title: body.title !== undefined ? String(body.title).trim() : existing.title,
          category: body.category !== undefined ? String(body.category).trim() : existing.category,
          totalAmount,
          monthlyAmount,
          currency:
            body.currency !== undefined
              ? String(body.currency).toUpperCase() === "USD"
                ? "USD"
                : "TRY"
              : existing.currency,
          totalCount,
          paidCount,
          startMonthLabel:
            body.startMonthLabel !== undefined
              ? String(body.startMonthLabel).trim()
              : existing.startMonthLabel,
          endMonthLabel:
            body.endMonthLabel !== undefined
              ? String(body.endMonthLabel).trim()
              : existing.endMonthLabel,
          institutionId:
            body.institutionId !== undefined
              ? body.institutionId
                ? String(body.institutionId)
                : null
              : existing.institutionId,
          isActive: paidCount < totalCount,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ installment: updated });
  } catch (err) {
    console.error("PATCH /api/installments error:", err);
    return NextResponse.json({ error: "Taksit güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await getActiveUserId();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });
    await withDbRetry(() =>
      prisma.installment.delete({ where: { id, userId } })
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/installments error:", err);
    return NextResponse.json({ error: "Taksit silinemedi" }, { status: 500 });
  }
}
