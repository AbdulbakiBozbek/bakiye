export type CurrencyCode = "TRY" | "USD";
export type ThemeName = "lavanta" | "indigo" | "gece";
export type AssetCategory = "BIST" | "ABD" | "KRIPTO" | "FON" | "NAKIT";
export type InstitutionType = "BANKA" | "ARACI_KURUM" | "KRIPTO_BORSA" | "CUZDAN" | "NAKIT";
export type TransactionKind =
  | "ALIM"
  | "SATIM"
  | "GELIR"
  | "GIDER"
  | "TAKSIT_ODEME"
  | "KUMBARA_AKTARIM"
  | "TEMETTU";

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  usdTry: number
): number {
  if (from === to) return amount;
  const rate = usdTry > 0 ? usdTry : 35.4;
  if (from === "USD" && to === "TRY") return amount * rate;
  if (from === "TRY" && to === "USD") return amount / rate;
  return amount;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode = "TRY",
  options?: { signed?: boolean; compact?: boolean; decimals?: number }
): string {
  const { signed = false, compact = false, decimals } = options ?? {};
  const symbol = currency === "USD" ? "$" : "₺";
  const sign = signed ? (amount > 0 ? "+" : amount < 0 ? "-" : "") : amount < 0 ? "-" : "";
  const abs = Math.abs(amount);

  if (compact) {
    if (abs >= 1_000_000) {
      const val = (abs / 1_000_000).toLocaleString("tr-TR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return `${sign}${symbol}${val}M`;
    }
    if (abs >= 100_000) {
      const val = (abs / 1_000).toLocaleString("tr-TR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
      return `${sign}${symbol}${val}B`;
    }
  }

  const maxDec = decimals ?? (abs < 1 && abs > 0 ? 4 : 2);
  const minDec = decimals ?? (abs < 1 && abs > 0 ? 2 : 2);
  const formatted = abs.toLocaleString("tr-TR", {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  });

  return `${sign}${symbol}${formatted}`;
}

export function formatPercent(value: number, signed = true): string {
  const sign = signed ? (value > 0 ? "+" : value < 0 ? "-" : "") : value < 0 ? "-" : "";
  const abs = Math.abs(value).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}%${abs}`;
}

export function formatQuantity(qty: number, category?: string): string {
  if (category === "KRIPTO") {
    return qty.toLocaleString("tr-TR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 4,
    });
  }
  if (category === "NAKIT") {
    return "Likit";
  }
  return qty.toLocaleString("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export function formatShortDateTR(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDayTimeTR(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const day = d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
  const time = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

export const CATEGORY_LABELS: Record<AssetCategory, string> = {
  BIST: "BIST Hisseleri",
  ABD: "ABD Hisseleri",
  KRIPTO: "Kripto",
  FON: "TEFAS Fonları",
  NAKIT: "Nakit",
};

export const CATEGORY_SHORT: Record<AssetCategory, string> = {
  BIST: "BIST",
  ABD: "ABD",
  KRIPTO: "Kripto",
  FON: "Fon",
  NAKIT: "Nakit",
};

export const CATEGORY_COLORS: Record<AssetCategory, string> = {
  BIST: "#A78BFA",
  ABD: "#34D399",
  FON: "#FBBF24",
  KRIPTO: "#60A5FA",
  NAKIT: "#F472B6",
};

export const INSTITUTION_TYPE_LABELS: Record<InstitutionType, string> = {
  BANKA: "Banka",
  ARACI_KURUM: "Aracı Kurum",
  KRIPTO_BORSA: "Kripto Borsası",
  CUZDAN: "Soğuk Cüzdan",
  NAKIT: "Nakit Kasa",
};

export const KIND_LABELS: Record<TransactionKind, string> = {
  ALIM: "Alım",
  SATIM: "Satım",
  GELIR: "Gelir",
  GIDER: "Gider",
  TAKSIT_ODEME: "Taksit Ödemesi",
  KUMBARA_AKTARIM: "Kumbara Aktarımı",
  TEMETTU: "Temettü",
};

export function getGreetingTR(): string {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hour12: false,
    timeZone: "Europe/Istanbul",
  }).format(new Date());
  const hour = Number(hourStr);
  if (hour >= 5 && hour < 12) return "Günaydın";
  if (hour >= 12 && hour < 18) return "İyi günler";
  return "İyi akşamlar";
}
