import { NextResponse } from "next/server";
import { prisma, withDbRetry } from "@/lib/prisma";
import { getActiveUserId } from "@/lib/session";

/**
 * Create or upsert a cash (NAKIT) balance directly (e.g. from Budget Cash Editor card).
 */
export async function POST(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const institutionId = String(body.institutionId || "").trim();
    const currency = String(body.currency || "TRY").toUpperCase() === "USD" ? "USD" : "TRY";
    const quantity = Number(body.quantity ?? 0);
    const name =
      String(body.name || "").trim() ||
      (currency === "USD" ? "Vadesiz USD Nakit" : "Vadesiz TL Nakit");

    if (!institutionId || !Number.isFinite(quantity) || quantity < 0) {
      return NextResponse.json(
        { error: "Kurum ve geçerli bir nakit tutarı gereklidir" },
        { status: 400 }
      );
    }

    const symbol = currency;
    const asset = await withDbRetry(() =>
      prisma.asset.upsert({
        where: {
          userId_institutionId_symbol: {
            userId,
            institutionId,
            symbol,
          },
        },
        update: {
          name,
          quantity,
          avgCost: 1,
          lastPrice: 1,
          lastChangePct: 0,
          isSeeded: false,
          priceUpdatedAt: new Date(),
        },
        create: {
          userId,
          institutionId,
          symbol,
          name,
          category: "NAKIT",
          currency,
          quantity,
          avgCost: 1,
          lastPrice: 1,
          lastChangePct: 0,
          isSeeded: false,
        },
      })
    );

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    console.error("POST /api/assets error:", err);
    return NextResponse.json({ error: "Nakit hesabı kaydedilemedi" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const userId = await getActiveUserId();
    const body = await req.json();
    const { id, manualPrice, quantity, avgCost, institutionId, name } = body;
    if (!id) return NextResponse.json({ error: "Varlık id gerekli" }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (manualPrice !== undefined) {
      data.manualPrice = manualPrice === null || Number(manualPrice) <= 0 ? null : Number(manualPrice);
      if (Number(manualPrice) > 0) data.lastPrice = Number(manualPrice);
    }
    if (quantity !== undefined && Number.isFinite(Number(quantity)) && Number(quantity) >= 0) {
      data.quantity = Number(quantity);
    }
    if (avgCost !== undefined && Number.isFinite(Number(avgCost)) && Number(avgCost) >= 0) {
      data.avgCost = Number(avgCost);
    }
    if (institutionId) data.institutionId = String(institutionId);
    if (name !== undefined && String(name).trim()) data.name = String(name).trim();
    // Editing an asset promotes it to a user-owned record so demo clearing won't remove it!
    data.isSeeded = false;

    const updated = await withDbRetry(() =>
      prisma.asset.update({
        where: { id: String(id), userId },
        data,
      })
    );
    return NextResponse.json({ asset: updated });
  } catch (err) {
    console.error("PATCH /api/assets error:", err);
    return NextResponse.json({ error: "Varlık güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await getActiveUserId();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Varlık id gerekli" }, { status: 400 });
    await withDbRetry(() =>
      prisma.asset.delete({ where: { id, userId } })
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/assets error:", err);
    return NextResponse.json({ error: "Varlık silinemedi" }, { status: 500 });
  }
}
