import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId } from "@/lib/session";

export async function POST(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const title = String(body.title || "").trim();
    const category = String(body.category || "Birikim").trim();
    const targetAmount = Number(body.targetAmount || 0);
    const currentAmount = Math.max(0, Number(body.currentAmount || 0));
    const currency = String(body.currency || "TRY").toUpperCase() === "USD" ? "USD" : "TRY";
    const targetDateLabel = String(body.targetDateLabel || "Ara 2027").trim();
    const color = String(body.color || "#4338CA").trim();

    if (!title || targetAmount <= 0) {
      return NextResponse.json({ error: "Hedef adı ve hedef tutar zorunludur" }, { status: 400 });
    }

    const reached = currentAmount >= targetAmount;
    const goal = await withDbRetry(() =>
      prisma.savingsGoal.create({
        data: {
          userId,
          institutionId: body.institutionId ? String(body.institutionId) : null,
          title,
          category,
          targetAmount,
          currentAmount,
          currency,
          targetDateLabel,
          color,
          isCompleted: reached,
          completedAt: reached ? new Date() : null,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ goal }, { status: 201 });
  } catch (err) {
    console.error("POST /api/goals error:", err);
    return NextResponse.json({ error: "Kumbara hedefi eklenemedi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Hedef id gerekli" }, { status: 400 });

    const goal = await withDbRetry(() => prisma.savingsGoal.findUnique({ where: { id } }));
    if (!goal) return NextResponse.json({ error: "Hedef bulunamadı" }, { status: 404 });

    // Mode 1: Transfer money into goal (+ Para Aktar)
    if (body.addAmount !== undefined && Number(body.addAmount) > 0) {
      const addAmount = Number(body.addAmount);
      const nextAmount = goal.currentAmount + addAmount;
      const reached = nextAmount >= goal.targetAmount;

      const updated = await withDbRetry(async () => {
        const res = await prisma.savingsGoal.update({
          where: { id },
          data: {
            currentAmount: nextAmount,
            isCompleted: reached,
            completedAt: reached ? new Date() : goal.completedAt,
          },
        });

        await prisma.transaction.create({
          data: {
            userId,
            institutionId: goal.institutionId,
            goalId: id,
            kind: "KUMBARA_AKTARIM",
            title: `Kumbara: ${goal.title}`,
            category: "Kumbara",
            amount: addAmount,
            currency: goal.currency,
            date: new Date(),
            note: reached ? "Hedef tamamlandı!" : "Kumbara aktarımı",
            isSeeded: false,
          },
        });
        return res;
      });

      return NextResponse.json({ goal: updated });
    }

    // Mode 2: Full Goal Edit
    const targetAmount =
      body.targetAmount !== undefined && Number(body.targetAmount) > 0
        ? Number(body.targetAmount)
        : goal.targetAmount;
    const currentAmount =
      body.currentAmount !== undefined && Number(body.currentAmount) >= 0
        ? Number(body.currentAmount)
        : goal.currentAmount;
    const reached = currentAmount >= targetAmount;

    const updated = await withDbRetry(() =>
      prisma.savingsGoal.update({
        where: { id, userId },
        data: {
          title: body.title !== undefined ? String(body.title).trim() : goal.title,
          category: body.category !== undefined ? String(body.category).trim() : goal.category,
          targetAmount,
          currentAmount,
          currency:
            body.currency !== undefined
              ? String(body.currency).toUpperCase() === "USD"
                ? "USD"
                : "TRY"
              : goal.currency,
          targetDateLabel:
            body.targetDateLabel !== undefined
              ? String(body.targetDateLabel).trim()
              : goal.targetDateLabel,
          color: body.color !== undefined ? String(body.color).trim() : goal.color,
          isCompleted: reached,
          completedAt: reached ? goal.completedAt ?? new Date() : null,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ goal: updated });
  } catch (err) {
    console.error("PATCH /api/goals error:", err);
    return NextResponse.json({ error: "Hedef güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await getActiveUserId();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });
    await withDbRetry(() =>
      prisma.savingsGoal.delete({ where: { id, userId } })
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/goals error:", err);
    return NextResponse.json({ error: "Hedef silinemedi" }, { status: 500 });
  }
}
