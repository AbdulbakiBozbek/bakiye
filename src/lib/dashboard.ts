import { prisma, ensureSqlitePragmas } from "./prisma";
import { convertCurrency, type AssetCategory, type CurrencyCode } from "./format";
import { getLiveQuote, getMarketOverview, FALLBACK_QUOTES, type MarketTickerItem, type PeriodChangeMap } from "./prices";
import { getAssetPeriodChanges, deltaFromPct, HORIZON_KEYS } from "./history";
import { seedDemoData } from "../../prisma/seed";

export const DEFAULT_USER_ID = "default-user";

export interface EnrichedAsset {
  id: string;
  institutionId: string;
  institutionName: string;
  institutionShortCode: string;
  institutionColor: string;
  institutionType: string;
  symbol: string;
  name: string;
  category: AssetCategory;
  currency: CurrencyCode;
  quantity: number;
  avgCost: number;
  manualPrice: number | null;
  livePrice: number;
  priceSource: "live" | "cache" | "manual" | "fallback";
  dailyChangePct: number;
  nativeValue: number;
  nativeCost: number;
  nativePnL: number;
  valueTRY: number;
  costTRY: number;
  pnlTRY: number;
  pnlPct: number;
  dailyDeltaTRY: number;
  periodChanges: PeriodChangeMap;
  periodDeltaTRY: PeriodChangeMap;
  sharePct: number;
}

export interface InstitutionSummary {
  id: string;
  name: string;
  type: string;
  shortCode: string;
  color: string;
  totalValueTRY: number;
  totalCostTRY: number;
  pnlTRY: number;
  pnlPct: number;
  sharePct: number;
  assetCount: number;
  assets: EnrichedAsset[];
}

export interface AllocationSlice {
  category: AssetCategory;
  label: string;
  valueTRY: number;
  sharePct: number;
  color: string;
  count: number;
}

export interface PerformancePoint {
  label: string;
  dateLabel: string;
  portfolioTRY: number;
  bistIndexPct: number;
  portfolioPct: number;
}

export interface ProfileSummary {
  id: string;
  ownerName: string;
  portfolioLabel: string;
  avatarColor: string;
  isDemo: boolean;
  assetCount: number;
  userRecordCount: number;
  demoRecordCount: number;
}

export interface BootstrapPayload {
  user: {
    id: string;
    name: string;
    ownerName: string;
    portfolioLabel: string;
    avatarColor: string;
    email: string;
    defaultCurrency: CurrencyCode;
    theme: "lavanta" | "indigo" | "gece";
    privacyMode: boolean;
    isDemo: boolean;
    demoRecordCount: number;
    userRecordCount: number;
  };
  profiles: ProfileSummary[];
  market: {
    usdTry: number;
    tickers: MarketTickerItem[];
    source: "live" | "cache" | "fallback";
    updatedAt: string;
  };
  summary: {
    totalNetWorthTRY: number;
    totalCostTRY: number;
    totalPnLTRY: number;
    totalPnLPct: number;
    dailyDeltaTRY: number;
    dailyDeltaPct: number;
    freeCashTRY: number;
    freeCashSharePct: number;
    usdLinkedPct: number;
    tryLinkedPct: number;
    activeAssetCount: number;
  };
  allocation: AllocationSlice[];
  institutions: InstitutionSummary[];
  assets: EnrichedAsset[];
  performanceByRange: Record<"1G" | "1H" | "1A" | "3A" | "6A" | "1Y" | "Tümü", PerformancePoint[]>;
  budget: {
    monthlyIncomeTRY: number;
    fixedExpensesTRY: number;
    plannedExpensesTRY: number;
    monthlyInstallmentsTRY: number;
    totalRemainingDebtTRY: number;
    remainingFreeCashTRY: number;
    savingsRatePct: number;
    activeInstallmentCount: number;
    items: Array<{
      id: string;
      institutionId: string | null;
      institutionName: string | null;
      type: "GELIR" | "SABIT_GIDER" | "PLANLI_GIDER";
      title: string;
      category: string;
      amount: number;
      currency: CurrencyCode;
      amountTRY: number;
      dayOfMonth: number | null;
      dueDateLabel: string | null;
      isActive: boolean;
    }>;
    installments: Array<{
      id: string;
      institutionId: string | null;
      institutionName: string | null;
      title: string;
      category: string;
      totalAmount: number;
      monthlyAmount: number;
      currency: CurrencyCode;
      totalAmountTRY: number;
      monthlyAmountTRY: number;
      paidAmountTRY: number;
      remainingAmountTRY: number;
      paidCount: number;
      totalCount: number;
      startMonthLabel: string;
      endMonthLabel: string;
      isActive: boolean;
    }>;
    spendingByCategory: Array<{
      category: string;
      amountTRY: number;
      sharePct: number;
      color: string;
    }>;
    savingsTrend: Array<{
      month: string;
      ratePct: number;
    }>;
  };
  kumbara: {
    totalActiveSavedTRY: number;
    totalCompletedTRY: number;
    activeCount: number;
    completedCount: number;
    nearestGoal: {
      id: string;
      title: string;
      progressPct: number;
      remainingTRY: number;
    } | null;
    goals: Array<{
      id: string;
      institutionId: string | null;
      institutionName: string | null;
      title: string;
      category: string;
      targetAmount: number;
      currentAmount: number;
      currency: CurrencyCode;
      targetAmountTRY: number;
      currentAmountTRY: number;
      progressPct: number;
      targetDateLabel: string;
      color: string;
      isCompleted: boolean;
      completedAt: string | null;
    }>;
  };
  transactions: Array<{
    id: string;
    institutionId: string | null;
    institutionName: string | null;
    assetId: string | null;
    goalId: string | null;
    installmentId: string | null;
    kind: string;
    title: string;
    symbol: string | null;
    category: string;
    amount: number;
    currency: CurrencyCode;
    amountTRY: number;
    quantity: number | null;
    unitPrice: number | null;
    date: string;
    note: string | null;
  }>;
}

const ALLOCATION_META: Record<AssetCategory, { label: string; color: string }> = {
  BIST: { label: "BIST Hisseleri", color: "#A78BFA" },
  ABD: { label: "ABD Hisseleri", color: "#34D399" },
  FON: { label: "TEFAS Fonları", color: "#FBBF24" },
  KRIPTO: { label: "Kripto", color: "#60A5FA" },
  NAKIT: { label: "Nakit", color: "#F472B6" },
};

const SPENDING_COLORS = ["#4338CA", "#7C3AED", "#047857", "#D97706", "#2563EB", "#BE123C"];

function buildPerformanceSeries(
  currentTotal: number,
  totalPnLPct: number
): BootstrapPayload["performanceByRange"] {
  const safeTotal = currentTotal > 0 ? currentTotal : 100000;
  const makeSeries = (
    labels: Array<{ label: string; dateLabel: string }>,
    startFactor: number,
    bistEndPct: number,
    waveSeed: number
  ): PerformancePoint[] => {
    const n = labels.length;
    const startVal = safeTotal * startFactor;
    return labels.map((item, idx) => {
      const t = n <= 1 ? 1 : idx / (n - 1);
      const easeT = Math.pow(t, 0.92);
      const wave =
        idx === 0 || idx === n - 1
          ? 0
          : Math.sin((idx + waveSeed) * 1.65) * 0.018 * (1 - t * 0.25) +
            Math.cos((idx + waveSeed) * 0.95) * 0.01;
      const val = Math.max(0, startVal + (safeTotal - startVal) * easeT + safeTotal * wave);
      const portfolioPct = startVal > 0 ? ((val - startVal) / startVal) * 100 : 0;
      const bistWave =
        idx === 0 || idx === n - 1 ? 0 : Math.sin((idx + waveSeed + 2) * 1.3) * 1.1;
      const bistIndexPct = Number((bistEndPct * easeT + bistWave).toFixed(2));
      return {
        label: item.label,
        dateLabel: item.dateLabel,
        portfolioTRY: Math.round(val * 100) / 100,
        portfolioPct: Number(portfolioPct.toFixed(2)),
        bistIndexPct,
      };
    });
  };

  const baseReturnRatio = Math.max(-0.4, Math.min(0.85, totalPnLPct / 100));

  return {
    "1G": makeSeries(
      [
        { label: "10:00", dateLabel: "Bugün 10:00" },
        { label: "11:30", dateLabel: "Bugün 11:30" },
        { label: "13:00", dateLabel: "Bugün 13:00" },
        { label: "14:30", dateLabel: "Bugün 14:30" },
        { label: "16:00", dateLabel: "Bugün 16:00" },
        { label: "17:30", dateLabel: "Bugün 17:30" },
        { label: "Şimdi", dateLabel: "Canlı Kapanış" },
      ],
      0.981,
      1.24,
      1
    ),
    "1H": makeSeries(
      [
        { label: "Pzt", dateLabel: "Pazartesi" },
        { label: "Sal", dateLabel: "Salı" },
        { label: "Çar", dateLabel: "Çarşamba" },
        { label: "Per", dateLabel: "Perşembe" },
        { label: "Cum", dateLabel: "Cuma" },
        { label: "Cmt", dateLabel: "Cumartesi" },
        { label: "Paz", dateLabel: "Bugün" },
      ],
      0.968,
      2.15,
      2
    ),
    "1A": makeSeries(
      [
        { label: "25 Kas", dateLabel: "25 Kasım 2026" },
        { label: "30 Kas", dateLabel: "30 Kasım 2026" },
        { label: "5 Ara", dateLabel: "5 Aralık 2026" },
        { label: "10 Ara", dateLabel: "10 Aralık 2026" },
        { label: "15 Ara", dateLabel: "15 Aralık 2026" },
        { label: "19 Ara", dateLabel: "19 Aralık 2026" },
        { label: "23 Ara", dateLabel: "23 Aralık 2026" },
      ],
      0.946,
      3.4,
      3
    ),
    "3A": makeSeries(
      [
        { label: "Eki B", dateLabel: "1 Ekim 2026" },
        { label: "Eki O", dateLabel: "15 Ekim 2026" },
        { label: "Kas B", dateLabel: "1 Kasım 2026" },
        { label: "Kas O", dateLabel: "15 Kasım 2026" },
        { label: "Ara B", dateLabel: "1 Aralık 2026" },
        { label: "Ara O", dateLabel: "12 Aralık 2026" },
        { label: "Bugün", dateLabel: "23 Aralık 2026" },
      ],
      0.905,
      6.8,
      4
    ),
    "6A": makeSeries(
      [
        { label: "Tem", dateLabel: "Temmuz 2026" },
        { label: "Ağu", dateLabel: "Ağustos 2026" },
        { label: "Eyl", dateLabel: "Eylül 2026" },
        { label: "Eki", dateLabel: "Ekim 2026" },
        { label: "Kas", dateLabel: "Kasım 2026" },
        { label: "Ara", dateLabel: "23 Aralık 2026" },
      ],
      1 / (1 + Math.max(0.08, baseReturnRatio * 0.72)),
      11.8,
      5
    ),
    "1Y": makeSeries(
      [
        { label: "Oca", dateLabel: "Ocak 2026" },
        { label: "Mar", dateLabel: "Mart 2026" },
        { label: "May", dateLabel: "Mayıs 2026" },
        { label: "Tem", dateLabel: "Temmuz 2026" },
        { label: "Eyl", dateLabel: "Eylül 2026" },
        { label: "Kas", dateLabel: "Kasım 2026" },
        { label: "Ara", dateLabel: "23 Aralık 2026" },
      ],
      1 / (1 + Math.max(0.12, baseReturnRatio)),
      12.1,
      6
    ),
    Tümü: makeSeries(
      [
        { label: "2024 Q1", dateLabel: "2024 İlk Çeyrek" },
        { label: "2024 Q3", dateLabel: "2024 Üçüncü Çeyrek" },
        { label: "2025 Q1", dateLabel: "2025 İlk Çeyrek" },
        { label: "2025 Q3", dateLabel: "2025 Üçüncü Çeyrek" },
        { label: "2026 Q1", dateLabel: "2026 İlk Çeyrek" },
        { label: "2026 Q3", dateLabel: "2026 Üçüncü Çeyrek" },
        { label: "Bugün", dateLabel: "23 Aralık 2026" },
      ],
      0.54,
      52.4,
      7
    ),
  };
}

export async function getBootstrapData(
  userId = DEFAULT_USER_ID,
  forceRefreshPrices = false
): Promise<BootstrapPayload> {
  await ensureSqlitePragmas();
  let user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    await seedDemoData(prisma, userId);
    user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  }

  const [market, institutionsRaw, assetsRaw, transactionsRaw, budgetItemsRaw, installmentsRaw, goalsRaw, cachedPrices, allUsersRaw] =
    await Promise.all([
      getMarketOverview(forceRefreshPrices),
      prisma.institution.findMany({
        where: { userId },
        orderBy: { createdAt: "asc" },
      }),
      prisma.asset.findMany({
        where: { userId },
        include: { institution: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.transaction.findMany({
        where: { userId },
        include: { institution: true },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      prisma.budgetItem.findMany({
        where: { userId },
        include: { institution: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.installment.findMany({
        where: { userId },
        include: { institution: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.savingsGoal.findMany({
        where: { userId },
        include: { institution: true },
        orderBy: [{ isCompleted: "asc" }, { createdAt: "asc" }],
      }),
      prisma.priceCache.findMany(),
      prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        include: {
          assets: { select: { isSeeded: true } },
          transactions: { select: { isSeeded: true } },
          budgetItems: { select: { isSeeded: true } },
          installments: { select: { isSeeded: true } },
          savingsGoals: { select: { isSeeded: true } },
        },
      }),
    ]);

  // Automatically keep every user asset's live price fresh (60s server cache + parallel refresh)
  const uniqueAssetsToRefresh = new Map<
    string,
    { symbol: string; category: string; currency: "TRY" | "USD" }
  >();
  for (const a of assetsRaw) {
    const sym = a.symbol.toUpperCase();
    if (a.category !== "NAKIT" && !uniqueAssetsToRefresh.has(sym)) {
      uniqueAssetsToRefresh.set(sym, {
        symbol: sym,
        category: a.category,
        currency: (a.currency as "TRY" | "USD") || "TRY",
      });
    }
  }

  const freshQuotes = await Promise.all(
    [...uniqueAssetsToRefresh.values()].map((item) =>
      getLiveQuote(item.symbol, item.category, item.currency, forceRefreshPrices)
    )
  );
  const priceMap = new Map(
    cachedPrices.map((p) => [
      p.symbol.toUpperCase(),
      { price: p.price, changePct: p.changePct, source: p.source },
    ])
  );
  for (const q of freshQuotes) {
    if (q.price > 0) {
      priceMap.set(q.symbol.toUpperCase(), {
        price: q.price,
        changePct: q.changePct,
        source: q.source,
      });
    }
  }
  const usdTry = market.usdTry;

  // Fetch live 1G / 1H / 1A / 3A / 6A / 1Y returns for unique non-cash assets in parallel (15m TTL cache)
  const periodMap = new Map<string, PeriodChangeMap>();
  await Promise.all(
    [...uniqueAssetsToRefresh.values()].map(async (item) => {
      const pEntry = priceMap.get(item.symbol);
      const sampleAsset = assetsRaw.find((a) => a.symbol.toUpperCase() === item.symbol);
      const approxPnLPct =
        sampleAsset && sampleAsset.avgCost > 0 && pEntry?.price
          ? ((pEntry.price - sampleAsset.avgCost) / sampleAsset.avgCost) * 100
          : 0;
      const changes = await getAssetPeriodChanges(
        item.symbol,
        item.category,
        pEntry?.changePct ?? sampleAsset?.lastChangePct ?? 0,
        approxPnLPct,
        forceRefreshPrices
      );
      periodMap.set(`${item.category}:${item.symbol}`, changes);
    })
  );

  // Enrich every asset with live/cached/manual price + live period returns (1G..1Y)
  const prelimAssets: EnrichedAsset[] = assetsRaw.map((a) => {
    const sym = a.symbol.toUpperCase();
    const cached = priceMap.get(sym);
    const fallback = FALLBACK_QUOTES[sym];
    const currency = (a.currency as CurrencyCode) || "TRY";
    const category = a.category as AssetCategory;

    let livePrice = a.lastPrice;
    let dailyChangePct = a.lastChangePct;
    let priceSource: EnrichedAsset["priceSource"] = "cache";

    if (category === "NAKIT") {
      livePrice = 1;
      dailyChangePct = 0;
      priceSource = "live";
    } else if (a.manualPrice !== null && a.manualPrice > 0) {
      livePrice = a.manualPrice;
      priceSource = "manual";
      dailyChangePct = cached?.changePct ?? a.lastChangePct;
    } else if (cached && cached.price > 0) {
      livePrice = cached.price;
      dailyChangePct = cached.changePct;
      priceSource = cached.source === "live" ? "live" : "cache";
    } else if (fallback) {
      livePrice = fallback.price;
      dailyChangePct = fallback.changePct;
      priceSource = "fallback";
    }

    const nativeValue = a.quantity * livePrice;
    const nativeCost = a.quantity * a.avgCost;
    const nativePnL = nativeValue - nativeCost;
    const valueTRY = convertCurrency(nativeValue, currency, "TRY", usdTry);
    const costTRY = convertCurrency(nativeCost, currency, "TRY", usdTry);
    const pnlTRY = valueTRY - costTRY;
    const pnlPct = costTRY > 0 ? (pnlTRY / costTRY) * 100 : 0;
    const periodChanges: PeriodChangeMap =
      category === "NAKIT"
        ? { "1G": 0, "1H": 0, "1A": 0, "3A": 0, "6A": 0, "1Y": 0 }
        : periodMap.get(`${category}:${sym}`) ?? {
            "1G": dailyChangePct,
            "1H": dailyChangePct,
            "1A": dailyChangePct,
            "3A": pnlPct,
            "6A": pnlPct,
            "1Y": pnlPct,
          };

    const periodDeltaTRY = {} as PeriodChangeMap;
    for (const k of HORIZON_KEYS) {
      periodDeltaTRY[k] = category === "NAKIT" ? 0 : deltaFromPct(valueTRY, periodChanges[k]);
    }
    const dailyDeltaTRY = periodDeltaTRY["1G"];

    return {
      id: a.id,
      institutionId: a.institutionId,
      institutionName: a.institution.name,
      institutionShortCode: a.institution.shortCode,
      institutionColor: a.institution.color,
      institutionType: a.institution.type,
      symbol: sym,
      name: a.name,
      category,
      currency,
      quantity: a.quantity,
      avgCost: a.avgCost,
      manualPrice: a.manualPrice,
      livePrice,
      priceSource,
      dailyChangePct,
      nativeValue,
      nativeCost,
      nativePnL,
      valueTRY,
      costTRY,
      pnlTRY,
      pnlPct,
      dailyDeltaTRY,
      periodChanges,
      periodDeltaTRY,
      sharePct: 0,
    };
  });

  const totalNetWorthTRY = prelimAssets.reduce((sum, a) => sum + a.valueTRY, 0);
  const totalCostTRY = prelimAssets.reduce((sum, a) => sum + a.costTRY, 0);
  const totalPnLTRY = totalNetWorthTRY - totalCostTRY;
  const totalPnLPct = totalCostTRY > 0 ? (totalPnLTRY / totalCostTRY) * 100 : 0;
  const dailyDeltaTRY = prelimAssets.reduce((sum, a) => sum + a.dailyDeltaTRY, 0);
  const dailyDeltaPct =
    totalNetWorthTRY - dailyDeltaTRY > 0
      ? (dailyDeltaTRY / (totalNetWorthTRY - dailyDeltaTRY)) * 100
      : 0;

  const assets = prelimAssets.map((a) => ({
    ...a,
    sharePct: totalNetWorthTRY > 0 ? (a.valueTRY / totalNetWorthTRY) * 100 : 0,
  }));

  const freeCashTRY = assets
    .filter((a) => a.category === "NAKIT")
    .reduce((sum, a) => sum + a.valueTRY, 0);
  const freeCashSharePct = totalNetWorthTRY > 0 ? (freeCashTRY / totalNetWorthTRY) * 100 : 0;

  const usdLinkedTRY = assets
    .filter((a) => a.currency === "USD" || a.symbol === "AFT")
    .reduce((sum, a) => sum + a.valueTRY, 0);
  const usdLinkedPct = totalNetWorthTRY > 0 ? (usdLinkedTRY / totalNetWorthTRY) * 100 : 0;
  const tryLinkedPct = totalNetWorthTRY > 0 ? Math.max(0, 100 - usdLinkedPct) : 0;

  // Allocation by Asset Category
  const categories: AssetCategory[] = ["BIST", "ABD", "FON", "KRIPTO", "NAKIT"];
  const allocation: AllocationSlice[] = categories
    .map((cat) => {
      const subset = assets.filter((a) => a.category === cat);
      const val = subset.reduce((s, x) => s + x.valueTRY, 0);
      return {
        category: cat,
        label: ALLOCATION_META[cat].label,
        color: ALLOCATION_META[cat].color,
        valueTRY: val,
        sharePct: totalNetWorthTRY > 0 ? (val / totalNetWorthTRY) * 100 : 0,
        count: subset.length,
      };
    })
    .filter((slice) => slice.valueTRY > 0 || slice.count > 0);

  // Allocation by Institution
  const institutions: InstitutionSummary[] = institutionsRaw
    .map((inst) => {
      const subset = assets.filter((a) => a.institutionId === inst.id);
      const totalVal = subset.reduce((s, x) => s + x.valueTRY, 0);
      const totalCst = subset.reduce((s, x) => s + x.costTRY, 0);
      const pnl = totalVal - totalCst;
      return {
        id: inst.id,
        name: inst.name,
        type: inst.type,
        shortCode: inst.shortCode,
        color: inst.color,
        totalValueTRY: totalVal,
        totalCostTRY: totalCst,
        pnlTRY: pnl,
        pnlPct: totalCst > 0 ? (pnl / totalCst) * 100 : 0,
        sharePct: totalNetWorthTRY > 0 ? (totalVal / totalNetWorthTRY) * 100 : 0,
        assetCount: subset.length,
        assets: subset,
      };
    })
    .sort((a, b) => b.totalValueTRY - a.totalValueTRY);

  // Budget & Installments
  const budgetItems = budgetItemsRaw.map((b) => {
    const curr = (b.currency as CurrencyCode) || "TRY";
    return {
      id: b.id,
      institutionId: b.institutionId,
      institutionName: b.institution?.name ?? null,
      type: b.type as "GELIR" | "SABIT_GIDER" | "PLANLI_GIDER",
      title: b.title,
      category: b.category,
      amount: b.amount,
      currency: curr,
      amountTRY: convertCurrency(b.amount, curr, "TRY", usdTry),
      dayOfMonth: b.dayOfMonth,
      dueDateLabel: b.dueDateLabel,
      isActive: b.isActive,
    };
  });

  const monthlyIncomeTRY = budgetItems
    .filter((b) => b.type === "GELIR" && b.isActive)
    .reduce((s, b) => s + b.amountTRY, 0);
  const fixedExpensesTRY = budgetItems
    .filter((b) => b.type === "SABIT_GIDER" && b.isActive)
    .reduce((s, b) => s + b.amountTRY, 0);
  const plannedExpensesTRY = budgetItems
    .filter((b) => b.type === "PLANLI_GIDER" && b.isActive)
    .reduce((s, b) => s + b.amountTRY, 0);

  const installments = installmentsRaw.map((inst) => {
    const curr = (inst.currency as CurrencyCode) || "TRY";
    const remainingCount = Math.max(0, inst.totalCount - inst.paidCount);
    const totalAmountTRY = convertCurrency(inst.totalAmount, curr, "TRY", usdTry);
    const monthlyAmountTRY = convertCurrency(inst.monthlyAmount, curr, "TRY", usdTry);
    const paidAmountTRY = Math.min(totalAmountTRY, inst.paidCount * monthlyAmountTRY);
    const remainingAmountTRY = remainingCount * monthlyAmountTRY;
    return {
      id: inst.id,
      institutionId: inst.institutionId,
      institutionName: inst.institution?.name ?? null,
      title: inst.title,
      category: inst.category,
      totalAmount: inst.totalAmount,
      monthlyAmount: inst.monthlyAmount,
      currency: curr,
      totalAmountTRY,
      monthlyAmountTRY,
      paidAmountTRY,
      remainingAmountTRY,
      paidCount: inst.paidCount,
      totalCount: inst.totalCount,
      startMonthLabel: inst.startMonthLabel || "Eyl 2026",
      endMonthLabel: inst.endMonthLabel,
      isActive: inst.isActive && remainingCount > 0,
    };
  });

  const activeInstallments = installments.filter((i) => i.isActive);
  const monthlyInstallmentsTRY = activeInstallments.reduce((s, i) => s + i.monthlyAmountTRY, 0);
  const totalRemainingDebtTRY = activeInstallments.reduce((s, i) => s + i.remainingAmountTRY, 0);
  const remainingFreeCashTRY = monthlyIncomeTRY - fixedExpensesTRY - monthlyInstallmentsTRY;
  const savingsRatePct =
    monthlyIncomeTRY > 0 ? Math.max(0, (remainingFreeCashTRY / monthlyIncomeTRY) * 100) : 0;

  // Spending breakdown by category (Fixed + Installments)
  const spendMap = new Map<string, number>();
  for (const item of budgetItems.filter((b) => b.type === "SABIT_GIDER" && b.isActive)) {
    spendMap.set(item.category, (spendMap.get(item.category) ?? 0) + item.amountTRY);
  }
  for (const inst of activeInstallments) {
    spendMap.set(inst.category, (spendMap.get(inst.category) ?? 0) + inst.monthlyAmountTRY);
  }
  const totalMonthlySpendingTRY = [...spendMap.values()].reduce((s, v) => s + v, 0);
  const spendingByCategory = [...spendMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, amountTRY], idx) => ({
      category,
      amountTRY,
      sharePct: totalMonthlySpendingTRY > 0 ? (amountTRY / totalMonthlySpendingTRY) * 100 : 0,
      color: SPENDING_COLORS[idx % SPENDING_COLORS.length],
    }));

  const currentRate = Number(savingsRatePct.toFixed(1));
  const savingsTrend = [
    { month: "Tem", ratePct: Math.max(4, Number((currentRate - 5.2).toFixed(1))) },
    { month: "Ağu", ratePct: Math.max(4, Number((currentRate - 3.8).toFixed(1))) },
    { month: "Eyl", ratePct: Math.max(4, Number((currentRate - 4.4).toFixed(1))) },
    { month: "Eki", ratePct: Math.max(4, Number((currentRate - 2.1).toFixed(1))) },
    { month: "Kas", ratePct: Math.max(4, Number((currentRate - 1.3).toFixed(1))) },
    { month: "Ara", ratePct: currentRate },
  ];

  // Kumbara Goals
  const goals = goalsRaw.map((g) => {
    const curr = (g.currency as CurrencyCode) || "TRY";
    const targetAmountTRY = convertCurrency(g.targetAmount, curr, "TRY", usdTry);
    const currentAmountTRY = convertCurrency(g.currentAmount, curr, "TRY", usdTry);
    const progressPct =
      targetAmountTRY > 0 ? Math.min(100, (currentAmountTRY / targetAmountTRY) * 100) : 0;
    return {
      id: g.id,
      institutionId: g.institutionId,
      institutionName: g.institution?.name ?? null,
      title: g.title,
      category: g.category,
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      currency: curr,
      targetAmountTRY,
      currentAmountTRY,
      progressPct,
      targetDateLabel: g.targetDateLabel,
      color: g.color,
      isCompleted: g.isCompleted,
      completedAt: g.completedAt ? g.completedAt.toISOString() : null,
    };
  });

  const activeGoals = goals.filter((g) => !g.isCompleted);
  const completedGoals = goals.filter((g) => g.isCompleted);
  const totalActiveSavedTRY = activeGoals.reduce((s, g) => s + g.currentAmountTRY, 0);
  const totalCompletedTRY = completedGoals.reduce((s, g) => s + g.targetAmountTRY, 0);
  const nearest = [...activeGoals].sort((a, b) => b.progressPct - a.progressPct)[0] ?? null;

  const transactions = transactionsRaw.map((t) => {
    const curr = (t.currency as CurrencyCode) || "TRY";
    return {
      id: t.id,
      institutionId: t.institutionId,
      institutionName: t.institution?.name ?? null,
      assetId: t.assetId,
      goalId: t.goalId,
      installmentId: t.installmentId,
      kind: t.kind,
      title: t.title,
      symbol: t.symbol,
      category: t.category,
      amount: t.amount,
      currency: curr,
      amountTRY: convertCurrency(t.amount, curr, "TRY", usdTry),
      quantity: t.quantity,
      unitPrice: t.unitPrice,
      date: t.date.toISOString(),
      note: t.note,
    };
  });

  const profiles: ProfileSummary[] = allUsersRaw.map((u) => {
    const allRecs = [
      ...u.assets,
      ...u.transactions,
      ...u.budgetItems,
      ...u.installments,
      ...u.savingsGoals,
    ];
    const demoRecordCount = allRecs.filter((r) => r.isSeeded).length;
    const userRecordCount = allRecs.length - demoRecordCount;
    return {
      id: u.id,
      ownerName: u.ownerName || u.name,
      portfolioLabel: u.portfolioLabel || "Kişisel Portföy",
      avatarColor: u.avatarColor || "#4338CA",
      isDemo: u.isDemo,
      assetCount: u.assets.length,
      userRecordCount,
      demoRecordCount,
    };
  });

  const activeProfileMeta = profiles.find((p) => p.id === user.id);

  return {
    user: {
      id: user.id,
      name: user.name,
      ownerName: user.ownerName || user.name,
      portfolioLabel: user.portfolioLabel || "Kişisel Portföy",
      avatarColor: user.avatarColor || "#4338CA",
      email: user.email,
      defaultCurrency: (user.defaultCurrency as CurrencyCode) || "TRY",
      theme: (user.theme as "lavanta" | "indigo" | "gece") || "lavanta",
      privacyMode: user.privacyMode,
      isDemo: user.isDemo,
      demoRecordCount: activeProfileMeta?.demoRecordCount ?? 0,
      userRecordCount: activeProfileMeta?.userRecordCount ?? 0,
    },
    profiles,
    market: {
      usdTry,
      tickers: market.tickers,
      source: market.source,
      updatedAt: new Date().toISOString(),
    },
    summary: {
      totalNetWorthTRY,
      totalCostTRY,
      totalPnLTRY,
      totalPnLPct,
      dailyDeltaTRY,
      dailyDeltaPct,
      freeCashTRY,
      freeCashSharePct,
      usdLinkedPct,
      tryLinkedPct,
      activeAssetCount: assets.length,
    },
    allocation,
    institutions,
    assets,
    performanceByRange: buildPerformanceSeries(totalNetWorthTRY, totalPnLPct),
    budget: {
      monthlyIncomeTRY,
      fixedExpensesTRY,
      plannedExpensesTRY,
      monthlyInstallmentsTRY,
      totalRemainingDebtTRY,
      remainingFreeCashTRY,
      savingsRatePct,
      activeInstallmentCount: activeInstallments.length,
      items: budgetItems,
      installments,
      spendingByCategory,
      savingsTrend,
    },
    kumbara: {
      totalActiveSavedTRY,
      totalCompletedTRY,
      activeCount: activeGoals.length,
      completedCount: completedGoals.length,
      nearestGoal: nearest
        ? {
            id: nearest.id,
            title: nearest.title,
            progressPct: nearest.progressPct,
            remainingTRY: Math.max(0, nearest.targetAmountTRY - nearest.currentAmountTRY),
          }
        : null,
      goals,
    },
    transactions,
  };
}
