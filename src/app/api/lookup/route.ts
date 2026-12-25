import { NextResponse } from "next/server";
import { searchSymbolsLive } from "@/lib/prices";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") || "";
    const category = url.searchParams.get("category") || undefined;
    if (q.trim().length < 1) {
      return NextResponse.json({ exact: null, matches: [] });
    }
    const result = await searchSymbolsLive(q, category);
    return NextResponse.json(result);
  } catch (err) {
    console.error("GET /api/lookup error:", err);
    return NextResponse.json({ exact: null, matches: [] });
  }
}
