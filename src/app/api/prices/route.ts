import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLiveQuote, getMarketOverview } from "@/lib/prices";
import { DEFAULT_USER_ID } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const force = url.searchParams.get("refresh") === "1";
    const assets = await prisma.asset.findMany({ where: { userId: DEFAULT_USER_ID } });

    // Refresh unique asset quotes in parallel
    const seen = new Map<string, { symbol: string; category: string; currency: "TRY" | "USD" }>();
    for (const a of assets) {
      const sym = a.symbol.toUpperCase();
      if (!seen.has(sym) && a.category !== "NAKIT") {
        seen.set(sym, {
          symbol: sym,
          category: a.category,
          currency: (a.currency as "TRY" | "USD") || "TRY",
        });
      }
    }

    const [market, quotes] = await Promise.all([
      getMarketOverview(force),
      Promise.all(
        [...seen.values()].map((item) =>
          getLiveQuote(item.symbol, item.category, item.currency, force)
        )
      ),
    ]);

    return NextResponse.json({
      market,
      quotes,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("GET /api/prices error:", err);
    return NextResponse.json({ error: "Fiyatlar güncellenemedi" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { assetId, manualPrice } = body as { assetId?: string; manualPrice?: number | null };
    if (!assetId) {
      return NextResponse.json({ error: "assetId gerekli" }, { status: 400 });
    }
    const parsedPrice =
      manualPrice === null || manualPrice === undefined || manualPrice <= 0
        ? null
        : Number(manualPrice);

    const updated = await prisma.asset.update({
      where: { id: assetId },
      data: {
        manualPrice: parsedPrice,
        ...(parsedPrice ? { lastPrice: parsedPrice, priceUpdatedAt: new Date() } : {}),
      },
    });
    return NextResponse.json({ asset: updated });
  } catch (err) {
    console.error("POST /api/prices error:", err);
    return NextResponse.json({ error: "Manuel fiyat kaydedilemedi" }, { status: 500 });
  }
}
