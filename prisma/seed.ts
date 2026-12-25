import { PrismaClient } from "@prisma/client";

const DEFAULT_USER_ID = "default-user";

async function ensureAtLeastOneInstitution(prisma: PrismaClient, userId: string) {
  const count = await prisma.institution.count({ where: { userId } });
  if (count === 0) {
    await prisma.institution.createMany({
      data: [
        { userId, name: "Ana Banka Hesabı", type: "BANKA", shortCode: "AB", color: "#4338CA", isSeeded: false },
        { userId, name: "Yatırım Hesabı", type: "ARACI_KURUM", shortCode: "YH", color: "#047857", isSeeded: false },
      ],
    });
  }
}

/**
 * Remove ONLY seeded demo records (`isSeeded: true`) for this profile.
 * User-created records (`isSeeded: false`) are NEVER deleted!
 * Any seeded institution still referenced by a user record is promoted to `isSeeded: false`.
 */
export async function clearDemoData(prisma: PrismaClient, userId = DEFAULT_USER_ID) {
  await prisma.transaction.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.asset.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.budgetItem.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.installment.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.savingsGoal.deleteMany({ where: { userId, isSeeded: true } });

  // Protect seeded institutions that are still referenced by user-created records
  const seededInsts = await prisma.institution.findMany({
    where: { userId, isSeeded: true },
    include: {
      _count: {
        select: {
          assets: true,
          transactions: true,
          budgetItems: true,
          installments: true,
          savingsGoals: true,
        },
      },
    },
  });

  for (const inst of seededInsts) {
    const refs =
      inst._count.assets +
      inst._count.transactions +
      inst._count.budgetItems +
      inst._count.installments +
      inst._count.savingsGoals;
    if (refs > 0) {
      await prisma.institution.update({
        where: { id: inst.id },
        data: { isSeeded: false },
      });
    } else {
      await prisma.institution.delete({ where: { id: inst.id } });
    }
  }

  await ensureAtLeastOneInstitution(prisma, userId);

  await prisma.user.update({
    where: { id: userId },
    data: { isDemo: false },
  });
}

/**
 * Remove ONLY user-created records (`isSeeded: false`) for this profile.
 * Seeded demo records (if any) are left untouched.
 */
export async function clearUserData(prisma: PrismaClient, userId = DEFAULT_USER_ID) {
  await prisma.transaction.deleteMany({ where: { userId, isSeeded: false } });
  await prisma.asset.deleteMany({ where: { userId, isSeeded: false } });
  await prisma.budgetItem.deleteMany({ where: { userId, isSeeded: false } });
  await prisma.installment.deleteMany({ where: { userId, isSeeded: false } });
  await prisma.savingsGoal.deleteMany({ where: { userId, isSeeded: false } });

  // Delete unreferenced non-seeded institutions
  const userInsts = await prisma.institution.findMany({
    where: { userId, isSeeded: false },
    include: {
      _count: {
        select: {
          assets: true,
          transactions: true,
          budgetItems: true,
          installments: true,
          savingsGoals: true,
        },
      },
    },
  });
  for (const inst of userInsts) {
    const refs =
      inst._count.assets +
      inst._count.transactions +
      inst._count.budgetItems +
      inst._count.installments +
      inst._count.savingsGoals;
    if (refs === 0) {
      await prisma.institution.delete({ where: { id: inst.id } });
    }
  }

  await ensureAtLeastOneInstitution(prisma, userId);
}

/**
 * Seed / refresh ONLY demo records (`isSeeded: true`) for a profile.
 * Never deletes user-created records (`isSeeded: false`)!
 */
export async function seedDemoData(
  prisma: PrismaClient,
  userId = DEFAULT_USER_ID,
  userName?: string,
  opts?: { ownerName?: string; portfolioLabel?: string; avatarColor?: string }
) {
  const existingUser = await prisma.user.findUnique({ where: { id: userId } });
  const ownerName = opts?.ownerName?.trim() || userName?.trim() || existingUser?.ownerName || existingUser?.name || "Baki";
  const portfolioLabel = opts?.portfolioLabel?.trim() || existingUser?.portfolioLabel || "Demo Portföy";
  const avatarColor = opts?.avatarColor?.trim() || existingUser?.avatarColor || "#4338CA";

  await prisma.user.upsert({
    where: { id: userId },
    update: { name: ownerName, ownerName, portfolioLabel, avatarColor, isDemo: true },
    create: {
      id: userId,
      name: ownerName,
      ownerName,
      portfolioLabel,
      avatarColor,
      email: `${userId}@bakiye.app`,
      defaultCurrency: "TRY",
      theme: "lavanta",
      privacyMode: false,
      isDemo: true,
    },
  });

  // Clear ONLY existing seeded demo rows so user-entered rows remain untouched!
  await prisma.transaction.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.asset.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.budgetItem.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.installment.deleteMany({ where: { userId, isSeeded: true } });
  await prisma.savingsGoal.deleteMany({ where: { userId, isSeeded: true } });

  // Helper: reuse existing institution by name (if user kept it) or create seeded one
  const getOrCreateInst = async (
    name: string,
    type: string,
    shortCode: string,
    color: string
  ) => {
    const existing = await prisma.institution.findFirst({ where: { userId, name } });
    if (existing) return existing;
    return prisma.institution.create({
      data: { userId, name, type, shortCode, color, isSeeded: true },
    });
  };

  // 1. Institutions
  const midas = await getOrCreateInst("Midas", "ARACI_KURUM", "MD", "#4338CA");
  const isBank = await getOrCreateInst("İş Bankası", "BANKA", "İŞ", "#1D4ED8");
  const garanti = await getOrCreateInst("Garanti BBVA", "BANKA", "GB", "#047857");
  const binanceTr = await getOrCreateInst("Binance TR", "KRIPTO_BORSA", "BN", "#9A3F06");
  const enpara = await getOrCreateInst("Enpara", "BANKA", "EN", "#7C3AED");

  // 2. Assets across all 5 categories & 5 institutions
  const assetRecords = [
    {
      institutionId: midas.id,
      symbol: "THYAO",
      name: "Türk Hava Yolları",
      category: "BIST",
      currency: "TRY",
      quantity: 540,
      avgCost: 274.0,
      lastPrice: 318.5,
      lastChangePct: 2.34,
    },
    {
      institutionId: midas.id,
      symbol: "TUPRS",
      name: "Tüpraş",
      category: "BIST",
      currency: "TRY",
      quantity: 960,
      avgCost: 146.5,
      lastPrice: 168.2,
      lastChangePct: 1.48,
    },
    {
      institutionId: isBank.id,
      symbol: "AKBNK",
      name: "Akbank",
      category: "BIST",
      currency: "TRY",
      quantity: 2720,
      avgCost: 55.4,
      lastPrice: 67.8,
      lastChangePct: 1.92,
    },
    {
      institutionId: midas.id,
      symbol: "NVDA",
      name: "NVIDIA Corp.",
      category: "ABD",
      currency: "USD",
      quantity: 38,
      avgCost: 110.75,
      lastPrice: 138.0,
      lastChangePct: 3.12,
    },
    {
      institutionId: midas.id,
      symbol: "VOO",
      name: "Vanguard S&P 500 ETF",
      category: "ABD",
      currency: "USD",
      quantity: 6.2,
      avgCost: 482.0,
      lastPrice: 556.4,
      lastChangePct: 0.68,
    },
    {
      institutionId: midas.id,
      symbol: "AAPL",
      name: "Apple Inc.",
      category: "ABD",
      currency: "USD",
      quantity: 8,
      avgCost: 208.0,
      lastPrice: 248.5,
      lastChangePct: 0.94,
    },
    {
      institutionId: isBank.id,
      symbol: "AFT",
      name: "Ak Portföy Yeni Teknolojiler",
      category: "FON",
      currency: "TRY",
      quantity: 182000,
      avgCost: 0.58,
      lastPrice: 0.692,
      lastChangePct: 1.35,
    },
    {
      institutionId: garanti.id,
      symbol: "MAC",
      name: "Marmara Capital Hisse Senedi",
      category: "FON",
      currency: "TRY",
      quantity: 195000,
      avgCost: 0.31,
      lastPrice: 0.378,
      lastChangePct: 1.62,
    },
    {
      institutionId: binanceTr.id,
      symbol: "BTC",
      name: "Bitcoin",
      category: "KRIPTO",
      currency: "USD",
      quantity: 0.022,
      avgCost: 78400,
      lastPrice: 97850,
      lastChangePct: 2.4,
    },
    {
      institutionId: binanceTr.id,
      symbol: "ETH",
      name: "Ethereum",
      category: "KRIPTO",
      currency: "USD",
      quantity: 0.34,
      avgCost: 3680,
      lastPrice: 3410,
      lastChangePct: -1.18,
    },
    {
      institutionId: enpara.id,
      symbol: "TRY",
      name: "Günlük Vadesiz TL",
      category: "NAKIT",
      currency: "TRY",
      quantity: 62450,
      avgCost: 1,
      lastPrice: 1,
      lastChangePct: 0,
    },
    {
      institutionId: isBank.id,
      symbol: "TRY",
      name: "Vadesiz TL Hesabı",
      category: "NAKIT",
      currency: "TRY",
      quantity: 30000,
      avgCost: 1,
      lastPrice: 1,
      lastChangePct: 0,
    },
  ];

  const createdAssets: Record<string, string> = {};
  for (const rec of assetRecords) {
    // Skip if user already has a non-seeded asset for the same (institutionId, symbol)
    const conflict = await prisma.asset.findUnique({
      where: {
        userId_institutionId_symbol: {
          userId,
          institutionId: rec.institutionId,
          symbol: rec.symbol,
        },
      },
    });
    if (conflict) {
      createdAssets[rec.symbol] = conflict.id;
      continue;
    }
    const created = await prisma.asset.create({
      data: { userId, ...rec, isSeeded: true },
    });
    createdAssets[`${rec.institutionId}:${rec.symbol}`] = created.id;
    createdAssets[rec.symbol] = created.id;
  }

  // 3. Budget items
  await prisma.budgetItem.createMany({
    data: [
      {
        userId,
        institutionId: garanti.id,
        type: "GELIR",
        title: "Aylık Maaş Ödemesi",
        category: "Maaş",
        amount: 86500,
        currency: "TRY",
        dayOfMonth: 1,
        isSeeded: true,
      },
      {
        userId,
        institutionId: enpara.id,
        type: "GELIR",
        title: "Danışmanlık & Ek Gelir",
        category: "Serbest Gelir",
        amount: 8500,
        currency: "TRY",
        dayOfMonth: 15,
        isSeeded: true,
      },
      {
        userId,
        institutionId: garanti.id,
        type: "SABIT_GIDER",
        title: "Kira & Site Aidatı",
        category: "Barınma",
        amount: 28000,
        currency: "TRY",
        dayOfMonth: 5,
        isSeeded: true,
      },
      {
        userId,
        institutionId: isBank.id,
        type: "SABIT_GIDER",
        title: "Market & Mutfak Bütçesi",
        category: "Market",
        amount: 8400,
        currency: "TRY",
        dayOfMonth: 10,
        isSeeded: true,
      },
      {
        userId,
        institutionId: enpara.id,
        type: "SABIT_GIDER",
        title: "Elektrik, Doğalgaz & Fiber İnternet",
        category: "Faturalar",
        amount: 3150,
        currency: "TRY",
        dayOfMonth: 18,
        isSeeded: true,
      },
      {
        userId,
        institutionId: enpara.id,
        type: "SABIT_GIDER",
        title: "Dijital Abonelikler & Spor",
        category: "Abonelik",
        amount: 2200,
        currency: "TRY",
        dayOfMonth: 20,
        isSeeded: true,
      },
      {
        userId,
        institutionId: garanti.id,
        type: "PLANLI_GIDER",
        title: "Araç Yıllık Bakım & Muayene",
        category: "Ulaşım",
        amount: 14500,
        currency: "TRY",
        dueDateLabel: "Ocak 2027",
        isSeeded: true,
      },
      {
        userId,
        institutionId: isBank.id,
        type: "PLANLI_GIDER",
        title: "Tamamlayıcı Sağlık Sigortası",
        category: "Sağlık",
        amount: 18200,
        currency: "TRY",
        dueDateLabel: "Mart 2027",
        isSeeded: true,
      },
    ],
  });

  // 4. Active Installments
  const macInst = await prisma.installment.create({
    data: {
      userId,
      institutionId: garanti.id,
      title: 'MacBook Pro M4 14"',
      category: "Teknoloji",
      totalAmount: 94200,
      monthlyAmount: 7850,
      currency: "TRY",
      paidCount: 4,
      totalCount: 12,
      startMonthLabel: "Eyl 2026",
      endMonthLabel: "Ağu 2027",
      isSeeded: true,
    },
  });
  await prisma.installment.create({
    data: {
      userId,
      institutionId: isBank.id,
      title: "Klinik Diş Tedavisi",
      category: "Sağlık",
      totalAmount: 108000,
      monthlyAmount: 12000,
      currency: "TRY",
      paidCount: 7,
      totalCount: 9,
      startMonthLabel: "Haz 2026",
      endMonthLabel: "Şub 2027",
      isSeeded: true,
    },
  });
  await prisma.installment.create({
    data: {
      userId,
      institutionId: garanti.id,
      title: "Çalışma Koltuğu & 4K Monitör",
      category: "Ev & Ofis",
      totalAmount: 51300,
      monthlyAmount: 8550,
      currency: "TRY",
      paidCount: 2,
      totalCount: 6,
      startMonthLabel: "Kas 2026",
      endMonthLabel: "Nis 2027",
      isSeeded: true,
    },
  });

  // 5. Kumbara Savings Goals
  const emergencyGoal = await prisma.savingsGoal.create({
    data: {
      userId,
      institutionId: enpara.id,
      title: "Acil Durum Fonu",
      category: "Güvence",
      targetAmount: 150000,
      currentAmount: 114000,
      currency: "TRY",
      targetDateLabel: "Nis 2027",
      color: "#4338CA",
      isCompleted: false,
      isSeeded: true,
    },
  });
  await prisma.savingsGoal.create({
    data: {
      userId,
      institutionId: enpara.id,
      title: "Japonya Tatili",
      category: "Seyahat",
      targetAmount: 120000,
      currentAmount: 62400,
      currency: "TRY",
      targetDateLabel: "Eyl 2027",
      color: "#047857",
      isCompleted: false,
      isSeeded: true,
    },
  });
  await prisma.savingsGoal.create({
    data: {
      userId,
      institutionId: isBank.id,
      title: "Elektrikli Bisiklet & Ekipman",
      category: "İstek Listesi",
      targetAmount: 65000,
      currentAmount: 38000,
      currency: "TRY",
      targetDateLabel: "Haz 2027",
      color: "#7C3AED",
      isCompleted: false,
      isSeeded: true,
    },
  });
  await prisma.savingsGoal.create({
    data: {
      userId,
      institutionId: enpara.id,
      title: "iPhone 16 Pro",
      category: "Teknoloji",
      targetAmount: 64000,
      currentAmount: 64000,
      currency: "TRY",
      targetDateLabel: "Kas 2026",
      color: "#047857",
      isCompleted: true,
      completedAt: new Date("2026-11-14T10:00:00Z"),
      isSeeded: true,
    },
  });
  await prisma.savingsGoal.create({
    data: {
      userId,
      institutionId: garanti.id,
      title: "Yıllık Kasko & Sigorta Fonu",
      category: "Güvence",
      targetAmount: 20000,
      currentAmount: 20000,
      currency: "TRY",
      targetDateLabel: "Eki 2026",
      color: "#4338CA",
      isCompleted: true,
      completedAt: new Date("2026-10-08T10:00:00Z"),
      isSeeded: true,
    },
  });

  // 6. Chronological Transactions
  const now = new Date();
  const daysAgo = (d: number, hour = 14) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 20, 0, 0);
    return dt;
  };

  await prisma.transaction.createMany({
    data: [
      {
        userId,
        institutionId: midas.id,
        assetId: createdAssets["NVDA"] ?? null,
        kind: "ALIM",
        title: "NVDA Alım (5 Adet)",
        symbol: "NVDA",
        category: "ABD",
        amount: 690,
        currency: "USD",
        quantity: 5,
        unitPrice: 138,
        date: daysAgo(0, 14),
        note: "ABD Borsası düzenli ekleme",
        isSeeded: true,
      },
      {
        userId,
        institutionId: enpara.id,
        goalId: emergencyGoal.id,
        kind: "KUMBARA_AKTARIM",
        title: "Kumbara: Acil Durum Fonu",
        category: "Kumbara",
        amount: 10000,
        currency: "TRY",
        date: daysAgo(1, 18),
        note: "Aylık düzenli aktarım",
        isSeeded: true,
      },
      {
        userId,
        institutionId: garanti.id,
        installmentId: macInst.id,
        kind: "TAKSIT_ODEME",
        title: "MacBook Pro Taksit Ödemesi (4/12)",
        category: "Teknoloji",
        amount: 7850,
        currency: "TRY",
        date: daysAgo(2, 11),
        note: "Bitiş: Ağu 2027",
        isSeeded: true,
      },
      {
        userId,
        institutionId: midas.id,
        assetId: createdAssets["THYAO"] ?? null,
        kind: "ALIM",
        title: "THYAO Alım (40 Adet)",
        symbol: "THYAO",
        category: "BIST",
        amount: 12740,
        currency: "TRY",
        quantity: 40,
        unitPrice: 318.5,
        date: daysAgo(4, 15),
        note: "Midas BIST pozisyon artışı",
        isSeeded: true,
      },
      {
        userId,
        institutionId: midas.id,
        assetId: createdAssets["TUPRS"] ?? null,
        kind: "TEMETTU",
        title: "TUPRS Temettü Ödemesi",
        symbol: "TUPRS",
        category: "BIST",
        amount: 6420,
        currency: "TRY",
        date: daysAgo(6, 10),
        note: "Net nakit temettü",
        isSeeded: true,
      },
      {
        userId,
        institutionId: midas.id,
        assetId: createdAssets["VOO"] ?? null,
        kind: "ALIM",
        title: "VOO S&P 500 ETF Alım (1,2 Adet)",
        symbol: "VOO",
        category: "ABD",
        amount: 667.68,
        currency: "USD",
        quantity: 1.2,
        unitPrice: 556.4,
        date: daysAgo(9, 17),
        note: "Uzun vadeli endeks birikimi",
        isSeeded: true,
      },
      {
        userId,
        institutionId: garanti.id,
        kind: "GIDER",
        title: "Kira & Site Aidatı",
        category: "Barınma",
        amount: 28000,
        currency: "TRY",
        date: daysAgo(15, 9),
        note: "Aralık ayı sabit ödeme",
        isSeeded: true,
      },
      {
        userId,
        institutionId: garanti.id,
        kind: "GELIR",
        title: "Aylık Maaş Ödemesi",
        category: "Maaş",
        amount: 86500,
        currency: "TRY",
        date: daysAgo(20, 8),
        note: "Garanti BBVA maaş hesabı",
        isSeeded: true,
      },
      {
        userId,
        institutionId: enpara.id,
        kind: "GELIR",
        title: "Danışmanlık & Ek Gelir",
        category: "Serbest Gelir",
        amount: 8500,
        currency: "TRY",
        date: daysAgo(12, 16),
        note: "Proje danışmanlık ödemesi",
        isSeeded: true,
      },
    ],
  });

  // Seed initial PriceCache so first load is instant even offline
  const initialPrices = [
    { symbol: "USDTRY", category: "FX", price: 35.4, changePct: 0.12, currency: "TRY", source: "cache" },
    { symbol: "XU100", category: "INDEX", price: 9842.1, changePct: 1.24, currency: "TRY", source: "cache" },
    { symbol: "SPX", category: "INDEX", price: 5984.2, changePct: 0.65, currency: "USD", source: "cache" },
    { symbol: "THYAO", category: "BIST", price: 318.5, changePct: 2.34, currency: "TRY", source: "cache" },
    { symbol: "TUPRS", category: "BIST", price: 168.2, changePct: 1.48, currency: "TRY", source: "cache" },
    { symbol: "AKBNK", category: "BIST", price: 67.8, changePct: 1.92, currency: "TRY", source: "cache" },
    { symbol: "NVDA", category: "ABD", price: 138.0, changePct: 3.12, currency: "USD", source: "cache" },
    { symbol: "VOO", category: "ABD", price: 556.4, changePct: 0.68, currency: "USD", source: "cache" },
    { symbol: "AAPL", category: "ABD", price: 248.5, changePct: 0.94, currency: "USD", source: "cache" },
    { symbol: "BTC", category: "KRIPTO", price: 97850, changePct: 2.4, currency: "USD", source: "cache" },
    { symbol: "ETH", category: "KRIPTO", price: 3410, changePct: -1.18, currency: "USD", source: "cache" },
    { symbol: "AFT", category: "FON", price: 0.692, changePct: 1.35, currency: "TRY", source: "cache" },
    { symbol: "MAC", category: "FON", price: 0.378, changePct: 1.62, currency: "TRY", source: "cache" },
  ];

  for (const p of initialPrices) {
    await prisma.priceCache.upsert({
      where: { symbol: p.symbol },
      update: {},
      create: p,
    });
  }
}

export async function resetToEmpty(
  prisma: PrismaClient,
  userId = DEFAULT_USER_ID,
  userName?: string,
  opts?: { ownerName?: string; portfolioLabel?: string; avatarColor?: string }
) {
  const existingUser = await prisma.user.findUnique({ where: { id: userId } });
  const ownerName = opts?.ownerName?.trim() || userName?.trim() || existingUser?.ownerName || existingUser?.name || "Baki";
  const portfolioLabel = opts?.portfolioLabel?.trim() || existingUser?.portfolioLabel || "Kişisel Portföy";
  const avatarColor = opts?.avatarColor?.trim() || existingUser?.avatarColor || "#4338CA";

  await prisma.user.upsert({
    where: { id: userId },
    update: { name: ownerName, ownerName, portfolioLabel, avatarColor, isDemo: false },
    create: {
      id: userId,
      name: ownerName,
      ownerName,
      portfolioLabel,
      avatarColor,
      email: `${userId}@bakiye.app`,
      defaultCurrency: "TRY",
      theme: "lavanta",
      privacyMode: false,
      isDemo: false,
    },
  });

  await prisma.transaction.deleteMany({ where: { userId } });
  await prisma.asset.deleteMany({ where: { userId } });
  await prisma.budgetItem.deleteMany({ where: { userId } });
  await prisma.installment.deleteMany({ where: { userId } });
  await prisma.savingsGoal.deleteMany({ where: { userId } });
  await prisma.institution.deleteMany({ where: { userId } });

  await ensureAtLeastOneInstitution(prisma, userId);
}

// Allow direct CLI execution via `npx tsx prisma/seed.ts`
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, "/").endsWith("prisma/seed.ts");

if (isDirectRun) {
  const client = new PrismaClient();
  seedDemoData(client)
    .then(() => {
      console.log("Bakiye demo verileri başarıyla yüklendi.");
    })
    .catch((err) => {
      console.error("Seed hatası:", err);
      process.exit(1);
    })
    .finally(async () => {
      await client.$disconnect();
    });
}
