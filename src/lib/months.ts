export const TR_MONTHS = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
] as const;

export const INSTALLMENT_CATEGORIES = [
  "Teknoloji",
  "Sağlık",
  "Ev & Ofis",
  "Giyim",
  "Seyahat",
  "Eğitim",
  "Ulaşım",
  "Elektronik",
  "Mobilya",
  "Genel",
] as const;

export const EXPENSE_CATEGORIES = [
  "Market",
  "Yeme & İçme",
  "Ulaşım",
  "Faturalar",
  "Alışveriş",
  "Barınma",
  "Abonelik",
  "Sağlık",
  "Giyim",
  "Eğlence",
  "Eğitim",
  "Sigorta",
  "Genel",
] as const;

export const INCOME_CATEGORIES = [
  "Maaş",
  "Serbest Gelir",
  "Kira Geliri",
  "Temettü",
  "Prim / İkramiye",
  "Diğer Gelir",
] as const;

export const GOAL_CATEGORIES = [
  "Güvence",
  "Seyahat",
  "İstek Listesi",
  "Teknoloji",
  "Ev & Araç",
  "Eğitim",
  "Yatırım",
  "Birikim",
] as const;

export function getCurrentMonthYearLabel(): string {
  const d = new Date();
  return `${TR_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function buildMonthYearOptions(startYear = 2024, endYear = 2030): string[] {
  const out: string[] = [];
  for (let y = startYear; y <= endYear; y++) {
    for (const m of TR_MONTHS) {
      out.push(`${m} ${y}`);
    }
  }
  return out;
}

/**
 * Given a Turkish start month label like "Eyl 2026" and total installment count (e.g. 12),
 * calculates the inclusive end month label ("Ağu 2027").
 */
export function calculateEndMonthTR(startLabel: string, totalCount: number): string {
  const parts = startLabel.trim().split(/\s+/);
  const monthIdx = TR_MONTHS.findIndex(
    (m) => m.toLocaleLowerCase("tr-TR") === (parts[0] || "").slice(0, 3).toLocaleLowerCase("tr-TR")
  );
  const year = parseInt(parts[1] || "", 10);
  if (monthIdx < 0 || !Number.isFinite(year)) return startLabel;

  const count = Math.max(1, Math.round(totalCount || 1));
  const totalMonths = year * 12 + monthIdx + (count - 1);
  const endYear = Math.floor(totalMonths / 12);
  const endMonth = ((totalMonths % 12) + 12) % 12;
  return `${TR_MONTHS[endMonth]} ${endYear}`;
}
