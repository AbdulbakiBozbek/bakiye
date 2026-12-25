import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId } from "@/lib/session";
import { getLiveQuote } from "@/lib/prices";

export async function POST(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const kind = String(body.kind || "GIDER").toUpperCase();
    const currency = String(body.currency || "TRY").toUpperCase() === "USD" ? "USD" : "TRY";
    const date = body.date ? new Date(body.date) : new Date();
    const note = body.note ? String(body.note).trim() : null;
    const institutionId = body.institutionId ? String(body.institutionId) : null;

    // 1. Trade or Existing Position: ALIM, SATIM, or POZISYON (direct average cost entry!)
    if (kind === "ALIM" || kind === "SATIM" || kind === "POZISYON") {
      const symbol = String(body.symbol || "").trim().toUpperCase().replace(/\.IS$/, "");
      const category = String(body.category || "BIST").toUpperCase();
      const quantity = Number(body.quantity || 0);
      const unitPrice = category === "NAKIT" ? 1 : Number(body.unitPrice || 0);
      const explicitAvgCost =
        body.avgCost !== undefined && Number(body.avgCost) > 0
          ? Number(body.avgCost)
          : unitPrice;

      if (!symbol || quantity <= 0 || explicitAvgCost <= 0 || !institutionId) {
        return NextResponse.json(
          { error: "Sembol, kurum, adet ve maliyet/fiyat zorunludur" },
          { status: 400 }
        );
      }

      // Automatically fetch real live market price & official name right on save!
      const liveQuote =
        category === "NAKIT"
          ? { price: 1, changePct: 0, name: undefined }
          : await getLiveQuote(symbol, category, currency, true);

      const resolvedName =
        String(body.name || "").trim() || liveQuote.name || symbol;
      const resolvedLivePrice =
        liveQuote.price > 0 ? liveQuote.price : unitPrice || explicitAvgCost;

      const tx = await withDbRetry(async () => {
        const existing = await prisma.asset.findUnique({
          where: {
            userId_institutionId_symbol: {
              userId,
              institutionId,
              symbol,
            },
          },
        });

        let assetId: string | null = existing?.id ?? null;

        if (kind === "POZISYON") {
          if (existing) {
            const updated = await prisma.asset.update({
              where: { id: existing.id },
              data: {
                name: resolvedName,
                quantity,
                avgCost: category === "NAKIT" ? 1 : explicitAvgCost,
                lastPrice: resolvedLivePrice,
                lastChangePct: liveQuote.changePct,
                isSeeded: false,
                priceUpdatedAt: new Date(),
              },
            });
            assetId = updated.id;
          } else {
            const created = await prisma.asset.create({
              data: {
                userId,
                institutionId,
                symbol,
                name: resolvedName,
                category,
                currency,
                quantity,
                avgCost: category === "NAKIT" ? 1 : explicitAvgCost,
                lastPrice: resolvedLivePrice,
                lastChangePct: liveQuote.changePct,
                isSeeded: false,
                priceUpdatedAt: new Date(),
              },
            });
            assetId = created.id;
          }
        } else if (kind === "ALIM") {
          if (existing) {
            const newQty = existing.quantity + quantity;
            const computedAvg =
              category === "NAKIT"
                ? 1
                : body.avgCost !== undefined && Number(body.avgCost) > 0
                ? Number(body.avgCost)
                : (existing.quantity * existing.avgCost + quantity * unitPrice) / newQty;
            const updated = await prisma.asset.update({
              where: { id: existing.id },
              data: {
                name: resolvedName,
                quantity: newQty,
                avgCost: computedAvg,
                lastPrice: resolvedLivePrice,
                lastChangePct: liveQuote.changePct,
                isSeeded: false,
                priceUpdatedAt: new Date(),
              },
            });
            assetId = updated.id;
          } else {
            const created = await prisma.asset.create({
              data: {
                userId,
                institutionId,
                symbol,
                name: resolvedName,
                category,
                currency,
                quantity,
                avgCost: category === "NAKIT" ? 1 : explicitAvgCost,
                lastPrice: resolvedLivePrice,
                lastChangePct: liveQuote.changePct,
                isSeeded: false,
                priceUpdatedAt: new Date(),
              },
            });
            assetId = created.id;
          }
        } else if (kind === "SATIM") {
          if (!existing || existing.quantity <= 0) {
            throw new Error("NOT_FOUND_SELL");
          }
          const remaining = existing.quantity - quantity;
          if (remaining <= 0.000001) {
            await prisma.asset.delete({ where: { id: existing.id } });
            assetId = null;
          } else {
            await prisma.asset.update({
              where: { id: existing.id },
              data: {
                quantity: remaining,
                lastPrice: resolvedLivePrice,
                lastChangePct: liveQuote.changePct,
                isSeeded: false,
              },
            });
          }
        }

        const txPrice = kind === "POZISYON" ? explicitAvgCost : unitPrice;
        const amount = quantity * txPrice;
        const title =
          String(body.title || "").trim() ||
          (kind === "POZISYON"
            ? `${symbol} Pozisyon Girişi (${quantity.toLocaleString("tr-TR")} Adet)`
            : `${symbol} ${kind === "ALIM" ? "Alım" : "Satım"} (${quantity.toLocaleString("tr-TR")} Adet)`);

        return prisma.transaction.create({
          data: {
            userId,
            institutionId,
            assetId,
            kind: kind === "POZISYON" ? "ALIM" : kind,
            title,
            symbol,
            category,
            amount,
            currency,
            quantity,
            unitPrice: txPrice,
            date,
            isSeeded: false,
            note:
              note ??
              (kind === "POZISYON"
                ? `Ort. maliyet: ${explicitAvgCost.toLocaleString("tr-TR")} ${currency}`
                : null),
          },
        });
      });
      return NextResponse.json({ transaction: tx, livePrice: resolvedLivePrice }, { status: 201 });
    }

    // 2. Kumbara transfer
    if (kind === "KUMBARA_AKTARIM") {
      const goalId = body.goalId ? String(body.goalId) : null;
      const amount = Number(body.amount || 0);
      if (!goalId || amount <= 0) {
        return NextResponse.json({ error: "Hedef ve tutar gerekli" }, { status: 400 });
      }
      const goal = await prisma.savingsGoal.findUnique({ where: { id: goalId } });
      if (!goal) {
        return NextResponse.json({ error: "Kumbara hedefi bulunamadı" }, { status: 404 });
      }
      const nextCurrent = goal.currentAmount + amount;
      const reached = nextCurrent >= goal.targetAmount;
      await prisma.savingsGoal.update({
        where: { id: goalId },
        data: {
          currentAmount: nextCurrent,
          isCompleted: reached,
          completedAt: reached ? new Date() : goal.completedAt,
        },
      });
      const tx = await withDbRetry(() =>
        prisma.transaction.create({
          data: {
            userId,
            institutionId: institutionId ?? goal.institutionId,
            goalId,
            kind: "KUMBARA_AKTARIM",
            title: String(body.title || `Kumbara: ${goal.title}`),
            category: "Kumbara",
            amount,
            currency: goal.currency,
            date,
            note: note ?? "Kumbara birikim aktarımı",
            isSeeded: false,
          },
        })
      );
      return NextResponse.json({ transaction: tx }, { status: 201 });
    }

    // 3. Installment payment or new installment
    if (kind === "TAKSIT_ODEME") {
      const installmentId = body.installmentId ? String(body.installmentId) : null;
      if (installmentId) {
        const inst = await prisma.installment.findUnique({ where: { id: installmentId } });
        if (!inst) {
          return NextResponse.json({ error: "Taksit bulunamadı" }, { status: 404 });
        }
        const nextPaid = Math.min(inst.totalCount, inst.paidCount + 1);
        await prisma.installment.update({
          where: { id: installmentId },
          data: {
            paidCount: nextPaid,
            isActive: nextPaid < inst.totalCount,
          },
        });
        const tx = await withDbRetry(() =>
          prisma.transaction.create({
            data: {
              userId,
              institutionId: inst.institutionId,
              installmentId,
              kind: "TAKSIT_ODEME",
              title: `${inst.title} Taksit Ödemesi (${nextPaid}/${inst.totalCount})`,
              category: inst.category,
              amount: inst.monthlyAmount,
              currency: inst.currency,
              date,
              note: `Bitiş: ${inst.endMonthLabel}`,
              isSeeded: false,
            },
          })
        );
        return NextResponse.json({ transaction: tx }, { status: 201 });
      }
    }

    // 4. General Income / Expense / Dividend (title optional for fast flat expense entry!)
    const category = String(body.category || "Genel").trim() || "Genel";
    const rawTitle = String(body.title || "").trim();
    const title =
      rawTitle ||
      (kind === "GIDER"
        ? category !== "Genel"
          ? `${category} Harcaması`
          : "Genel Harcama"
        : kind === "GELIR"
        ? category !== "Genel"
          ? category
          : "Gelir"
        : "İşlem");
    const amount = Number(body.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Geçerli bir tutar zorunludur" }, { status: 400 });
    }

    const tx = await withDbRetry(() =>
      prisma.transaction.create({
        data: {
          userId,
          institutionId,
          kind,
          title,
          category,
          amount,
          currency,
          date,
          note,
          isSeeded: false,
        },
      })
    );
    return NextResponse.json({ transaction: tx }, { status: 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND_SELL") {
      return NextResponse.json(
        { error: "Bu kurumda satılacak pozisyon bulunamadı" },
        { status: 400 }
      );
    }
    console.error("POST /api/transactions error:", err);
    return NextResponse.json({ error: "İşlem kaydedilemedi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "İşlem id gerekli" }, { status: 400 });

    const data: Record<string, unknown> = { isSeeded: false };
    if (body.title !== undefined && String(body.title).trim()) {
      data.title = String(body.title).trim();
    }
    if (body.category !== undefined) data.category = String(body.category).trim() || "Genel";
    if (body.amount !== undefined && Number.isFinite(Number(body.amount)) && Number(body.amount) > 0) {
      data.amount = Number(body.amount);
    }
    if (body.currency !== undefined) {
      data.currency = String(body.currency).toUpperCase() === "USD" ? "USD" : "TRY";
    }
    if (body.note !== undefined) data.note = body.note ? String(body.note).trim() : null;
    if (body.date !== undefined) data.date = new Date(body.date);
    if (body.institutionId !== undefined)
      data.institutionId = body.institutionId ? String(body.institutionId) : null;

    const updated = await withDbRetry(() =>
      prisma.transaction.update({
        where: { id, userId },
        data,
      })
    );
    return NextResponse.json({ transaction: updated });
  } catch (err) {
    console.error("PATCH /api/transactions error:", err);
    return NextResponse.json({ error: "İşlem güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await getActiveUserId();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id gerekli" }, { status: 400 });
    await withDbRetry(() =>
      prisma.transaction.delete({ where: { id, userId } })
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/transactions error:", err);
    return NextResponse.json({ error: "İşlem silinemedi" }, { status: 500 });
  }
}
