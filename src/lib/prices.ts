import { prisma, ensureSqlitePragmas } from "./prisma";

interface MemQuoteEntry {
  quote: QuoteResult;
  expiresAt: number;
}

const gPrices = globalThis as unknown as {
  __bakiyeQuoteMemCache?: Map<string, MemQuoteEntry>;
  __bakiyePriceWriteQueue?: Promise<void>;
};

const quoteMemCache =
  gPrices.__bakiyeQuoteMemCache ?? (gPrices.__bakiyeQuoteMemCache = new Map());

/**
 * Serialize priceCache writes onto a single background queue so parallel market
 * refreshes NEVER contend with user CRUD writes in SQLite.
 */
function persistPriceCacheAsync(data: {
  symbol: string;
  category: string;
  price: number;
  changePct: number;
  currency: "TRY" | "USD";
  source: string;
}) {
  const prev = gPrices.__bakiyePriceWriteQueue ?? Promise.resolve();
  gPrices.__bakiyePriceWriteQueue = prev
    .then(async () => {
      await ensureSqlitePragmas();
      await prisma.priceCache.upsert({
        where: { symbol: data.symbol },
        update: {
          price: data.price,
          changePct: data.changePct,
          currency: data.currency,
          category: data.category,
          source: data.source,
          updatedAt: new Date(),
        },
        create: {
          symbol: data.symbol,
          category: data.category,
          price: data.price,
          changePct: data.changePct,
          currency: data.currency,
          source: data.source,
        },
      });
    })
    .catch(() => {
      // Non-fatal: in-memory cache already holds the live quote
    });
}

export interface QuoteResult {
  symbol: string;
  name?: string;
  price: number;
  changePct: number;
  currency: "TRY" | "USD";
  source: "live" | "cache" | "fallback";
  updatedAt: string;
}

export interface MarketTickerItem {
  symbol: string;
  label: string;
  price: number;
  changePct: number;
  currency: "TRY" | "USD" | "PTS";
  source: "live" | "cache" | "fallback";
}

export type HorizonKey = "1G" | "1H" | "1A" | "3A" | "6A" | "1Y";
export type PeriodChangeMap = Record<HorizonKey, number>;

export interface LookupMatch {
  symbol: string;
  name: string;
  category: "BIST" | "ABD" | "KRIPTO" | "FON" | "NAKIT";
  currency: "TRY" | "USD";
  exchange?: string;
  livePrice?: number;
  changePct?: number;
  source?: "live" | "cache" | "fallback";
}

const CACHE_TTL_MS = 60 * 1000; // 60s cache for responsive live tracking

export const TEFAS_CATALOG: Record<string, { name: string; price: number; changePct: number }> = {
  AFT: { name: "Ak Portföy Yeni Teknolojiler Yabancı Hisse", price: 0.692, changePct: 1.35 },
  MAC: { name: "Marmara Capital Hisse Senedi Fonu", price: 0.378, changePct: 1.62 },
  TI2: { name: "İş Portföy BIST 30 Endeksi Hisse Fonu", price: 2.184, changePct: 0.42 },
  NNF: { name: "Hedef Portföy Birinci Hisse Senedi Fonu", price: 42.15, changePct: 1.18 },
  TCD: { name: "Tacirler Portföy Değişken Fon", price: 36.4, changePct: 0.95 },
  YAY: { name: "Yapı Kredi Portföy Yabancı Teknoloji Fonu", price: 1245.0, changePct: 1.24 },
  AFA: { name: "Ak Portföy Amerika Yabancı Hisse Fonu", price: 0.94, changePct: 0.88 },
  IIH: { name: "İstanbul Portföy Üçüncü Hisse Senedi Fonu", price: 28.9, changePct: 1.44 },
  GMR: { name: "Inveo Portföy İkinci Hisse Senedi Fonu", price: 5.42, changePct: 0.72 },
  IPJ: { name: "İş Portföy Elektrikli Araçlar Karma Fon", price: 4.18, changePct: 1.05 },
  TTE: { name: "İş Portföy BIST Teknoloji Ağırlıklı Fon", price: 1.64, changePct: 1.51 },
  PPZ: { name: "Azimut Portföy Para Piyasası Fonu", price: 0.148, changePct: 0.14 },
  HVT: { name: "Allbatross Portföy Para Piyasası Fonu", price: 1.92, changePct: 0.14 },
  KPC: { name: "Kuveyt Türk Portföy Katılım Hisse Fonu", price: 8.75, changePct: 0.83 },
};

export const CRYPTO_NAMES: Record<string, string> = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  SOL: "Solana",
  BNB: "BNB",
  XRP: "Ripple (XRP)",
  ADA: "Cardano",
  DOGE: "Dogecoin",
  AVAX: "Avalanche",
  DOT: "Polkadot",
  LINK: "Chainlink",
  MATIC: "Polygon",
  POL: "Polygon (POL)",
  SUI: "Sui",
  TON: "Toncoin",
  ARB: "Arbitrum",
  OP: "Optimism",
  LTC: "Litecoin",
  UNI: "Uniswap",
  NEAR: "NEAR Protocol",
  APT: "Aptos",
  RENDER: "Render",
  FET: "Artificial Superintelligence Alliance",
  USDT: "Tether USD",
};

export const FALLBACK_QUOTES: Record<
  string,
  { price: number; changePct: number; currency: "TRY" | "USD"; category: string }
> = {
  USDTRY: { price: 35.4, changePct: 0.12, currency: "TRY", category: "FX" },
  EURTRY: { price: 37.8, changePct: 0.18, currency: "TRY", category: "FX" },
  GOLD: { price: 2650.0, changePct: 0.45, currency: "USD", category: "INDEX" },
  XU100: { price: 9842.1, changePct: 1.24, currency: "TRY", category: "INDEX" },
  SPX: { price: 5984.2, changePct: 0.65, currency: "USD", category: "INDEX" },
  THYAO: { price: 318.5, changePct: 2.34, currency: "TRY", category: "BIST" },
  TUPRS: { price: 168.2, changePct: 1.48, currency: "TRY", category: "BIST" },
  AKBNK: { price: 67.8, changePct: 1.92, currency: "TRY", category: "BIST" },
  ASELS: { price: 76.4, changePct: 2.85, currency: "TRY", category: "BIST" },
  BIMAS: { price: 542.0, changePct: 0.74, currency: "TRY", category: "BIST" },
  NVDA: { price: 138.0, changePct: 3.12, currency: "USD", category: "ABD" },
  AAPL: { price: 248.5, changePct: 0.94, currency: "USD", category: "ABD" },
  VOO: { price: 556.4, changePct: 0.68, currency: "USD", category: "ABD" },
  MSFT: { price: 438.2, changePct: 1.15, currency: "USD", category: "ABD" },
  BTC: { price: 97850.0, changePct: 2.4, currency: "USD", category: "KRIPTO" },
  ETH: { price: 3410.0, changePct: -1.18, currency: "USD", category: "KRIPTO" },
  SOL: { price: 214.6, changePct: 4.15, currency: "USD", category: "KRIPTO" },
  AFT: { price: 0.692, changePct: 1.35, currency: "TRY", category: "FON" },
  MAC: { price: 0.378, changePct: 1.62, currency: "TRY", category: "FON" },
  TI2: { price: 2.184, changePct: 0.42, currency: "TRY", category: "FON" },
  TRY: { price: 1, changePct: 0, currency: "TRY", category: "NAKIT" },
  USD: { price: 1, changePct: 0, currency: "USD", category: "NAKIT" },
};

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

export async function fetchYahooQuote(
  yahooSymbol: string
): Promise<{ price: number; changePct: number; name?: string; currency?: "TRY" | "USD" } | null> {
  try {
    const res = await fetchWithTimeout(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=2d`,
      3200
    );
    if (!res.ok) return null;
    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    const price = Number(meta?.regularMarketPrice);
    const prev = Number(meta?.chartPreviousClose ?? meta?.previousClose ?? price);
    if (!Number.isFinite(price) || price <= 0) return null;
    const changePct = prev > 0 ? ((price - prev) / prev) * 100 : 0;
    const rawName = meta?.longName || meta?.shortName;
    const curr = meta?.currency === "USD" ? "USD" : meta?.currency === "TRY" ? "TRY" : undefined;
    return {
      price,
      changePct: Number(changePct.toFixed(2)),
      name: rawName ? String(rawName) : undefined,
      currency: curr,
    };
  } catch {
    return null;
  }
}

export async function fetchBinanceQuote(
  symbol: string
): Promise<{ price: number; changePct: number } | null> {
  try {
    const clean = symbol.toUpperCase().replace(/USDT$/, "");
    if (clean === "USDT" || clean === "USDC") {
      return { price: 1, changePct: 0 };
    }
    const pair = `${clean}USDT`;
    const res = await fetchWithTimeout(
      `https://api.binance.com/api/v3/ticker/24hr?symbol=${encodeURIComponent(pair)}`,
      3200
    );
    if (!res.ok) return null;
    const data = await res.json();
    const price = Number(data?.lastPrice);
    const changePct = Number(data?.priceChangePercent ?? 0);
    if (!Number.isFinite(price) || price <= 0) return null;
    return { price, changePct: Number(changePct.toFixed(2)) };
  } catch {
    return null;
  }
}

export async function searchSymbolsLive(
  rawQuery: string,
  preferredCategory?: string
): Promise<{ exact: LookupMatch | null; matches: LookupMatch[] }> {
  const q = rawQuery.trim();
  if (!q) return { exact: null, matches: [] };
  const upper = q.toUpperCase().replace(".IS", "");
  const matches: LookupMatch[] = [];

  // 1. Cash
  if (preferredCategory === "NAKIT" || upper === "TRY" || upper === "TL" || upper === "USD") {
    const isUsd = upper === "USD";
    const item: LookupMatch = {
      symbol: isUsd ? "USD" : "TRY",
      name: isUsd ? "Vadesiz USD Nakit" : "Vadesiz TL Nakit",
      category: "NAKIT",
      currency: isUsd ? "USD" : "TRY",
      livePrice: 1,
      changePct: 0,
      source: "live",
    };
    if (preferredCategory === "NAKIT") {
      return { exact: item, matches: [item] };
    }
  }

  // 2. TEFAS funds catalog lookup
  if (preferredCategory === "FON" || TEFAS_CATALOG[upper]) {
    const tefasHits = Object.entries(TEFAS_CATALOG)
      .filter(
        ([code, info]) =>
          code.includes(upper) ||
          info.name.toLocaleLowerCase("tr-TR").includes(q.toLocaleLowerCase("tr-TR"))
      )
      .slice(0, 5)
      .map(([code, info]) => ({
        symbol: code,
        name: info.name,
        category: "FON" as const,
        currency: "TRY" as const,
        exchange: "TEFAS",
        livePrice: info.price,
        changePct: info.changePct,
        source: "cache" as const,
      }));
    matches.push(...tefasHits);
    if (preferredCategory === "FON") {
      const exactTefas = tefasHits.find((m) => m.symbol === upper) ?? null;
      return { exact: exactTefas, matches };
    }
  }

  // 3. Crypto lookup via Binance live API
  if (preferredCategory === "KRIPTO" || CRYPTO_NAMES[upper]) {
    const cryptoHits = Object.entries(CRYPTO_NAMES)
      .filter(
        ([code, name]) =>
          code.includes(upper) || name.toLowerCase().includes(q.toLowerCase())
      )
      .slice(0, 5);

    const exactQuote = await fetchBinanceQuote(upper);
    let exact: LookupMatch | null = null;
    if (exactQuote) {
      exact = {
        symbol: upper,
        name: CRYPTO_NAMES[upper] || `${upper} (Kripto)`,
        category: "KRIPTO",
        currency: "USD",
        exchange: "Binance",
        livePrice: exactQuote.price,
        changePct: exactQuote.changePct,
        source: "live",
      };
      matches.unshift(exact);
    }

    for (const [code, name] of cryptoHits) {
      if (matches.some((m) => m.symbol === code && m.category === "KRIPTO")) continue;
      matches.push({
        symbol: code,
        name,
        category: "KRIPTO",
        currency: "USD",
        exchange: "Binance",
      });
    }

    if (preferredCategory === "KRIPTO") {
      return { exact, matches: matches.slice(0, 6) };
    }
  }

  // 4. BIST & US stocks/ETFs via Yahoo Finance live search + direct exact quote
  const yahooPromises: Array<Promise<void>> = [];
  let directExact: LookupMatch | null = null;

  // Direct exact lookup for typed ticker (fast, exact price + official longName!)
  if (/^[A-Z0-9.-]{1,10}$/.test(upper)) {
    const candidateSymbol =
      preferredCategory === "BIST" ? `${upper}.IS` : upper;
    yahooPromises.push(
      fetchYahooQuote(candidateSymbol).then((quote) => {
        if (quote) {
          const isBist =
            preferredCategory === "BIST" ||
            candidateSymbol.endsWith(".IS") ||
            quote.currency === "TRY";
          directExact = {
            symbol: upper,
            name: quote.name || upper,
            category: isBist ? "BIST" : "ABD",
            currency: isBist ? "TRY" : "USD",
            exchange: isBist ? "BIST" : "ABD",
            livePrice: quote.price,
            changePct: quote.changePct,
            source: "live",
          };
        }
      })
    );
  }

  // Yahoo search for fuzzy / company-name autocomplete (e.g. "Ford", "Tüpraş", "Apple", "EREGL")
  yahooPromises.push(
    (async () => {
      try {
        const res = await fetchWithTimeout(
          `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`,
          3000
        );
        if (!res.ok) return;
        const data = await res.json();
        const quotes = Array.isArray(data?.quotes) ? data.quotes : [];
        for (const item of quotes) {
          const sym = String(item.symbol || "");
          const qType = String(item.quoteType || "");
          if (!sym || (qType !== "EQUITY" && qType !== "ETF")) continue;
          const isBist = sym.endsWith(".IS") || item.exchange === "IST";
          const isUS = ["NMS", "NYQ", "NGM", "PCX", "ASE", "BTS", "NASDAQ", "NYSE"].includes(
            String(item.exchange || "")
          );
          if (preferredCategory === "BIST" && !isBist) continue;
          if (preferredCategory === "ABD" && isBist) continue;
          if (!isBist && !isUS) continue;

          const cleanSym = sym.replace(/\.IS$/, "").toUpperCase();
          const labelName = String(item.longname || item.shortname || cleanSym);
          if (!matches.some((m) => m.symbol === cleanSym && m.category === (isBist ? "BIST" : "ABD"))) {
            matches.push({
              symbol: cleanSym,
              name: labelName,
              category: isBist ? "BIST" : "ABD",
              currency: isBist ? "TRY" : "USD",
              exchange: isBist ? "BIST" : String(item.exchDisp || item.exchange || "ABD"),
            });
          }
        }
      } catch {
        // ignore search timeout
      }
    })()
  );

  await Promise.all(yahooPromises);

  // If Yahoo search found a match (e.g. user typed "Ford" -> FROTO) and we didn't have directExact, fetch quote for top match!
  if (!directExact && matches.length > 0 && (matches[0].category === "BIST" || matches[0].category === "ABD")) {
    const top = matches[0];
    const ySym = top.category === "BIST" ? `${top.symbol}.IS` : top.symbol;
    const qRes = await fetchYahooQuote(ySym);
    if (qRes) {
      top.livePrice = qRes.price;
      top.changePct = qRes.changePct;
      top.source = "live";
      if (qRes.name) top.name = qRes.name;
      if (top.symbol === upper) directExact = top;
    }
  }

  if (directExact) {
    const filtered = matches.filter(
      (m) => !(m.symbol === directExact!.symbol && m.category === directExact!.category)
    );
    return { exact: directExact, matches: [directExact, ...filtered].slice(0, 6) };
  }

  return { exact: null, matches: matches.slice(0, 6) };
}

function toYahooSymbol(symbol: string, category: string): string {
  const clean = symbol.toUpperCase();
  if (clean === "USDTRY") return "USDTRY=X";
  if (clean === "EURTRY") return "EURTRY=X";
  if (clean === "GOLD") return "GC=F";
  if (clean === "XU100") return "XU100.IS";
  if (clean === "SPX") return "^GSPC";
  if (category === "BIST" && !clean.endsWith(".IS")) return `${clean}.IS`;
  return clean;
}

export async function getLiveQuote(
  symbol: string,
  category: string,
  currency: "TRY" | "USD",
  forceRefresh = false
): Promise<QuoteResult> {
  const key = symbol.toUpperCase().replace(".IS", "");

  if (category === "NAKIT" || key === "TRY" || key === "USD") {
    return {
      symbol: key,
      price: 1,
      changePct: 0,
      currency,
      source: "live",
      updatedAt: new Date().toISOString(),
    };
  }

  const now = Date.now();
  const memHit = quoteMemCache.get(key);
  if (memHit && !forceRefresh && memHit.expiresAt > now) {
    return memHit.quote;
  }

  let cached: Awaited<ReturnType<typeof prisma.priceCache.findUnique>> = null;
  try {
    await ensureSqlitePragmas();
    cached = await prisma.priceCache.findUnique({ where: { symbol: key } });
  } catch {
    cached = null;
  }

  if (cached && !forceRefresh && now - cached.updatedAt.getTime() < CACHE_TTL_MS) {
    const result: QuoteResult = {
      symbol: key,
      price: cached.price,
      changePct: cached.changePct,
      currency: (cached.currency as "TRY" | "USD") || currency,
      source: cached.source === "live" ? "live" : "cache",
      updatedAt: cached.updatedAt.toISOString(),
    };
    quoteMemCache.set(key, { quote: result, expiresAt: now + CACHE_TTL_MS });
    return result;
  }

  let live: { price: number; changePct: number; name?: string } | null = null;
  if (category === "KRIPTO") {
    live = await fetchBinanceQuote(key);
  } else if (category === "BIST" || category === "ABD" || category === "FX" || category === "INDEX") {
    live = await fetchYahooQuote(toYahooSymbol(key, category));
  }

  if (live) {
    const result: QuoteResult = {
      symbol: key,
      name: live.name,
      price: live.price,
      changePct: live.changePct,
      currency,
      source: "live",
      updatedAt: new Date().toISOString(),
    };
    quoteMemCache.set(key, { quote: result, expiresAt: now + CACHE_TTL_MS });
    persistPriceCacheAsync({
      symbol: key,
      category,
      price: live.price,
      changePct: live.changePct,
      currency,
      source: "live",
    });
    return result;
  }

  if (cached) {
    const result: QuoteResult = {
      symbol: key,
      price: cached.price,
      changePct: cached.changePct,
      currency: (cached.currency as "TRY" | "USD") || currency,
      source: "cache",
      updatedAt: cached.updatedAt.toISOString(),
    };
    quoteMemCache.set(key, { quote: result, expiresAt: now + CACHE_TTL_MS });
    return result;
  }

  const tefas = TEFAS_CATALOG[key];
  if (tefas && category === "FON") {
    const result: QuoteResult = {
      symbol: key,
      name: tefas.name,
      price: tefas.price,
      changePct: tefas.changePct,
      currency: "TRY",
      source: "cache",
      updatedAt: new Date().toISOString(),
    };
    quoteMemCache.set(key, { quote: result, expiresAt: now + CACHE_TTL_MS });
    persistPriceCacheAsync({
      symbol: key,
      category: "FON",
      price: tefas.price,
      changePct: tefas.changePct,
      currency: "TRY",
      source: "cache",
    });
    return result;
  }

  const fallback = FALLBACK_QUOTES[key];
  if (fallback) {
    const result: QuoteResult = {
      symbol: key,
      price: fallback.price,
      changePct: fallback.changePct,
      currency: fallback.currency,
      source: "fallback",
      updatedAt: new Date().toISOString(),
    };
    quoteMemCache.set(key, { quote: result, expiresAt: now + CACHE_TTL_MS });
    persistPriceCacheAsync({
      symbol: key,
      category: fallback.category,
      price: fallback.price,
      changePct: fallback.changePct,
      currency: fallback.currency,
      source: "fallback",
    });
    return result;
  }

  return {
    symbol: key,
    price: 0,
    changePct: 0,
    currency,
    source: "fallback",
    updatedAt: new Date().toISOString(),
  };
}

export async function getMarketOverview(forceRefresh = false): Promise<{
  usdTry: number;
  tickers: MarketTickerItem[];
  source: "live" | "cache" | "fallback";
}> {
  const [fx, eur, bist, spx, gold, btc, eth] = await Promise.all([
    getLiveQuote("USDTRY", "FX", "TRY", forceRefresh),
    getLiveQuote("EURTRY", "FX", "TRY", forceRefresh),
    getLiveQuote("XU100", "INDEX", "TRY", forceRefresh),
    getLiveQuote("SPX", "INDEX", "USD", forceRefresh),
    getLiveQuote("GOLD", "INDEX", "USD", forceRefresh),
    getLiveQuote("BTC", "KRIPTO", "USD", forceRefresh),
    getLiveQuote("ETH", "KRIPTO", "USD", forceRefresh),
  ]);

  const usdTry = fx.price > 5 ? fx.price : 35.4;
  const anyLive = [fx, eur, bist, spx, gold, btc, eth].some((q) => q.source === "live");

  return {
    usdTry,
    source: anyLive ? "live" : fx.source,
    tickers: [
      {
        symbol: "XU100",
        label: "BIST 100",
        price: bist.price,
        changePct: bist.changePct,
        currency: "PTS",
        source: bist.source,
      },
      {
        symbol: "USDTRY",
        label: "USD/TRY",
        price: usdTry,
        changePct: fx.changePct,
        currency: "TRY",
        source: fx.source,
      },
      {
        symbol: "EURTRY",
        label: "EUR/TRY",
        price: eur.price,
        changePct: eur.changePct,
        currency: "TRY",
        source: eur.source,
      },
      {
        symbol: "GOLD",
        label: "ALTIN (ONS)",
        price: gold.price,
        changePct: gold.changePct,
        currency: "USD",
        source: gold.source,
      },
      {
        symbol: "SPX",
        label: "S&P 500",
        price: spx.price,
        changePct: spx.changePct,
        currency: "PTS",
        source: spx.source,
      },
      {
        symbol: "BTC",
        label: "BTC",
        price: btc.price,
        changePct: btc.changePct,
        currency: "USD",
        source: btc.source,
      },
      {
        symbol: "ETH",
        label: "ETH",
        price: eth.price,
        changePct: eth.changePct,
        currency: "USD",
        source: eth.source,
      },
    ],
  };
}
