import type { HorizonKey, PeriodChangeMap } from "./prices";

const PERIOD_CACHE_TTL_MS = 15 * 60 * 1000;

type CachedPeriodEntry = {
  changes: PeriodChangeMap;
  updatedAt: number;
};

const globalPeriodCache = globalThis as unknown as {
  __bakiyePeriodCache?: Map<string, CachedPeriodEntry>;
};

const periodCache =
  globalPeriodCache.__bakiyePeriodCache ??
  (globalPeriodCache.__bakiyePeriodCache = new Map<string, CachedPeriodEntry>());

async function fetchWithTimeout(url: string, timeoutMs = 3500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

function pctFromBack(closes: number[], daysBack: number): number {
  if (closes.length < 2) return 0;
  const latest = closes[closes.length - 1];
  const idx = Math.max(0, closes.length - 1 - daysBack);
  const ref = closes[idx];
  if (!ref || ref <= 0) return 0;
  return Number((((latest - ref) / ref) * 100).toFixed(2));
}

function buildFallbackPeriods(dailyPct: number, totalPnLPct: number): PeriodChangeMap {
  const d = Number.isFinite(dailyPct) ? dailyPct : 0;
  const t = Number.isFinite(totalPnLPct) ? totalPnLPct : 0;
  return {
    "1G": Number(d.toFixed(2)),
    "1H": Number((d * 1.9 + t * 0.08).toFixed(2)),
    "1A": Number((d * 2.4 + t * 0.25).toFixed(2)),
    "3A": Number((t * 0.55).toFixed(2)),
    "6A": Number((t * 0.85).toFixed(2)),
    "1Y": Number((t * 1.25).toFixed(2)),
  };
}

export async function getAssetPeriodChanges(
  symbol: string,
  category: string,
  dailyPct: number,
  totalPnLPct: number,
  forceRefresh = false
): Promise<PeriodChangeMap> {
  const clean = symbol.toUpperCase().replace(/\.IS$/, "");
  if (category === "NAKIT" || clean === "TRY" || clean === "USD") {
    return { "1G": 0, "1H": 0, "1A": 0, "3A": 0, "6A": 0, "1Y": 0 };
  }

  const cacheKey = `${category}:${clean}`;
  const cached = periodCache.get(cacheKey);
  if (cached && !forceRefresh && Date.now() - cached.updatedAt < PERIOD_CACHE_TTL_MS) {
    return { ...cached.changes, "1G": Number((dailyPct || cached.changes["1G"]).toFixed(2)) };
  }

  let closes: number[] = [];

  try {
    if (category === "KRIPTO") {
      if (clean === "USDT" || clean === "USDC") {
        closes = [1, 1];
      } else {
        const res = await fetchWithTimeout(
          `https://api.binance.com/api/v3/klines?symbol=${encodeURIComponent(clean)}USDT&interval=1d&limit=366`,
          3200
        );
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows)) {
            closes = rows
              .map((r: unknown[]) => Number(r?.[4]))
              .filter((v: number) => Number.isFinite(v) && v > 0);
          }
        }
      }
      if (closes.length >= 2) {
        const changes: PeriodChangeMap = {
          "1G": Number((dailyPct || pctFromBack(closes, 1)).toFixed(2)),
          "1H": pctFromBack(closes, 7),
          "1A": pctFromBack(closes, 30),
          "3A": pctFromBack(closes, 90),
          "6A": pctFromBack(closes, 180),
          "1Y": pctFromBack(closes, 365),
        };
        periodCache.set(cacheKey, { changes, updatedAt: Date.now() });
        return changes;
      }
    } else if (category === "BIST" || category === "ABD") {
      const ySym = category === "BIST" ? `${clean}.IS` : clean;
      const res = await fetchWithTimeout(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySym)}?interval=1d&range=1y`,
        3200
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data?.chart?.result?.[0]?.indicators?.quote?.[0]?.close;
        if (Array.isArray(raw)) {
          closes = raw.filter((v: unknown): v is number => typeof v === "number" && v > 0);
        }
      }
      if (closes.length >= 2) {
        // Trading-day windows for equities (BIST / US): 1G=1, 1H=5, 1A=21, 3A=63, 6A=126, 1Y=252
        const changes: PeriodChangeMap = {
          "1G": Number((dailyPct || pctFromBack(closes, 1)).toFixed(2)),
          "1H": pctFromBack(closes, 5),
          "1A": pctFromBack(closes, 21),
          "3A": pctFromBack(closes, 63),
          "6A": pctFromBack(closes, 126),
          "1Y": pctFromBack(closes, 252),
        };
        periodCache.set(cacheKey, { changes, updatedAt: Date.now() });
        return changes;
      }
    }
  } catch {
    // Graceful fallback when offline or rate-limited
  }

  const fallback = buildFallbackPeriods(dailyPct, totalPnLPct);
  periodCache.set(cacheKey, { changes: fallback, updatedAt: Date.now() });
  return fallback;
}

export function deltaFromPct(valueTRY: number, changePct: number): number {
  if (!Number.isFinite(valueTRY) || !Number.isFinite(changePct) || changePct === 0) return 0;
  const denom = 1 + changePct / 100;
  if (denom <= 0.01) return 0;
  return valueTRY - valueTRY / denom;
}

export const HORIZON_KEYS: HorizonKey[] = ["1G", "1H", "1A", "3A", "6A", "1Y"];
