"use client";

import { useMemo, useState } from "react";
import {
  Receipt,
  Plus,
  Pencil,
  Trash2,
  Calendar,
} from "lucide-react";
import { useBakiye } from "./BakiyeProvider";
import { AuraCanvas } from "./AuraCanvas";
import { AnimatedMoney } from "./AnimatedMoney";
import { CategoryPicker } from "./CategoryPicker";
import { ModalFrame } from "./ModalFrame";
import { convertCurrency, formatMoney, formatPercent, type CurrencyCode } from "@/lib/format";
import { mutateJson, parseTrNumber } from "@/lib/client-api";
import { EXPENSE_CATEGORIES } from "@/lib/months";

type SpendingPeriod = "1G" | "1H" | "1A" | "1Y" | "TUMU";

const PERIOD_OPTIONS: Array<{ id: SpendingPeriod; label: string; desc: string }> = [
  { id: "1G", label: "Günlük", desc: "Bugün yapılan harcamalar" },
  { id: "1H", label: "Haftalık", desc: "Bu hafta (Pazartesi'den bugüne)" },
  { id: "1A", label: "Aylık", desc: "Bu ay toplam harcamanız" },
  { id: "1Y", label: "Yıllık", desc: "Bu yıl toplam harcamanız" },
  { id: "TUMU", label: "Tümü", desc: "Kayıtlı tüm harcamalarınız" },
];

// Same luminous palette as AssetDonutCard ("Varlık Dağılımı") so dark Aura contrast matches 1:1
const DONUT_COLORS = [
  "#A78BFA",
  "#34D399",
  "#FBBF24",
  "#60A5FA",
  "#F472B6",
  "#2DD4BF",
  "#FB923C",
  "#C084FC",
];

const QUICK_CATEGORIES = EXPENSE_CATEGORIES.filter((c) => c !== "Genel");

function getIstanbulYMD(d: Date): { y: number; m: number; d: number; dow: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(d);
  const y = Number(parts.find((p) => p.type === "year")?.value ?? d.getFullYear());
  const m = Number(parts.find((p) => p.type === "month")?.value ?? d.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? d.getDate());
  const wdStr = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const wdMap: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  return { y, m, d: day, dow: wdMap[wdStr] ?? 0 };
}

function getTodayInputDate(): string {
  const { y, m, d } = getIstanbulYMD(new Date());
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function isInPeriod(isoDate: string, period: SpendingPeriod, now: Date): boolean {
  if (period === "TUMU") return true;
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return false;

  const n = getIstanbulYMD(now);
  const t = getIstanbulYMD(target);

  if (period === "1G") return t.y === n.y && t.m === n.m && t.d === n.d;
  if (period === "1A") return t.y === n.y && t.m === n.m;
  if (period === "1Y") return t.y === n.y;

  // 1H: Current week from Monday (Istanbul) through today
  const nUtcDay = Date.UTC(n.y, n.m - 1, n.d);
  const tUtcDay = Date.UTC(t.y, t.m - 1, t.d);
  const mondayUtc = nUtcDay - n.dow * 86_400_000;
  return tUtcDay >= mondayUtc && tUtcDay <= nUtcDay;
}

function formatShortDateTR(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Istanbul",
  });
}

export function SpendingTracker() {
  const { data, currency, theme, refreshData, notify } = useBakiye();
  const usdTry = data.market.usdTry;

  // Default period: Aylık (1A)
  const [period, setPeriod] = useState<SpendingPeriod>("1A");
  const [includeInstallments, setIncludeInstallments] = useState(false);

  // Selected / hovered category on the Aura Donut Card (also filters the list!)
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  // Unified quick expense form: clean native <select> dropdown ("" = Düz/Genel, or any category / __CUSTOM__)
  const [pickedCategory, setPickedCategory] = useState<string>("");
  const [customCategory, setCustomCategory] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [expCurrency, setExpCurrency] = useState<CurrencyCode>("TRY");
  const [titleInput, setTitleInput] = useState("");
  const [dateInput, setDateInput] = useState(() => getTodayInputDate());
  const [instInput, setInstInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Edit expense modal state
  const [editingTx, setEditingTx] = useState<{
    id: string;
    title: string;
    category: string;
    amount: string;
    currency: CurrencyCode;
    date: string;
    institutionId: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const now = useMemo(() => new Date(), [data.transactions.length]);

  const periodExpenses = useMemo(() => {
    return data.transactions.filter((tx) => {
      const isExpenseKind =
        tx.kind === "GIDER" || (includeInstallments && tx.kind === "TAKSIT_ODEME");
      if (!isExpenseKind) return false;
      return isInPeriod(tx.date, period, now);
    });
  }, [data.transactions, includeInstallments, period, now]);

  const totalPeriodTRY = useMemo(
    () => periodExpenses.reduce((s, tx) => s + tx.amountTRY, 0),
    [periodExpenses]
  );

  // Average metric for the active period
  const averageInfo = useMemo(() => {
    const n = getIstanbulYMD(now);
    if (period === "1G" || period === "TUMU") {
      const perTx = periodExpenses.length > 0 ? totalPeriodTRY / periodExpenses.length : 0;
      return {
        label: "Ort.",
        val: convertCurrency(perTx, "TRY", currency, usdTry),
        unit: "/ işlem",
      };
    }
    if (period === "1H") {
      const daysElapsed = Math.max(1, n.dow + 1);
      return {
        label: "Günlük ort.",
        val: convertCurrency(totalPeriodTRY / daysElapsed, "TRY", currency, usdTry),
        unit: "/ gün",
      };
    }
    if (period === "1A") {
      const daysElapsed = Math.max(1, n.d);
      return {
        label: "Günlük ort.",
        val: convertCurrency(totalPeriodTRY / daysElapsed, "TRY", currency, usdTry),
        unit: "/ gün",
      };
    }
    const monthsElapsed = Math.max(1, n.m);
    return {
      label: "Aylık ort.",
      val: convertCurrency(totalPeriodTRY / monthsElapsed, "TRY", currency, usdTry),
      unit: "/ ay",
    };
  }, [period, periodExpenses.length, totalPeriodTRY, currency, usdTry, now]);

  // Category slices for the Aura Donut Card
  const slices = useMemo(() => {
    const map = new Map<string, { category: string; valueTRY: number; count: number }>();
    for (const tx of periodExpenses) {
      const cat = tx.category && tx.category !== "Genel" ? tx.category : "Düz Harcama";
      const prev = map.get(cat) ?? { category: cat, valueTRY: 0, count: 0 };
      prev.valueTRY += tx.amountTRY;
      prev.count += 1;
      map.set(cat, prev);
    }
    return [...map.values()]
      .sort((a, b) => b.valueTRY - a.valueTRY)
      .map((item, idx) => ({
        ...item,
        sharePct: totalPeriodTRY > 0 ? (item.valueTRY / totalPeriodTRY) * 100 : 0,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      }));
  }, [periodExpenses, totalPeriodTRY]);

  // Donut geometry (exact match with AssetDonutCard)
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const gap = slices.length > 1 ? 8 : 0;
  let cumulative = 0;
  const arcs = slices.map((slice) => {
    const pct = Math.max(0, slice.sharePct) / 100;
    const rawLen = pct * circumference;
    const segLen = Math.max(4, rawLen - gap);
    const offset = -cumulative;
    cumulative += rawLen;
    return { ...slice, segLen, offset };
  });

  const activeFocusKey = hoveredCategory ?? selectedCategory;
  const focusedArc = activeFocusKey ? arcs.find((a) => a.category === activeFocusKey) ?? null : null;
  const centerAmount = convertCurrency(
    focusedArc ? focusedArc.valueTRY : totalPeriodTRY,
    "TRY",
    currency,
    usdTry
  );

  const visibleExpenses = useMemo(() => {
    if (!selectedCategory) return periodExpenses;
    return periodExpenses.filter((tx) => {
      const normalized = tx.category && tx.category !== "Genel" ? tx.category : "Düz Harcama";
      return normalized === selectedCategory;
    });
  }, [periodExpenses, selectedCategory]);

  const activePeriodMeta = PERIOD_OPTIONS.find((p) => p.id === period) ?? PERIOD_OPTIONS[2];

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseTrNumber(amountInput);
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Lütfen geçerli bir harcama tutarı girin", "error");
      return;
    }

    const chosenCat =
      pickedCategory === "__CUSTOM__"
        ? customCategory.trim() || "Genel"
        : pickedCategory || "Genel";
    const finalTitle =
      titleInput.trim() ||
      (chosenCat === "Genel" ? "Genel Harcama" : `${chosenCat} Harcaması`);

    const isoDate = dateInput
      ? new Date(`${dateInput}T12:00:00+03:00`).toISOString()
      : new Date().toISOString();

    setSubmitting(true);
    try {
      await mutateJson(
        "/api/transactions",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "GIDER",
            title: finalTitle,
            category: chosenCat,
            amount,
            currency: expCurrency,
            date: isoDate,
            institutionId: instInput || null,
          }),
        },
        "Harcama kaydedilemedi"
      );
      await refreshData(false);
      setAmountInput("");
      setTitleInput("");
      if (pickedCategory === "__CUSTOM__") setCustomCategory("");
      notify(`${formatMoney(amount, expCurrency, { decimals: 0 })} harcama eklendi`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Harcama kaydedilemedi", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const amount = parseTrNumber(editingTx.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      notify("Lütfen geçerli bir tutar girin", "error");
      return;
    }
    setSavingEdit(true);
    try {
      await mutateJson(
        "/api/transactions",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingTx.id,
            title: editingTx.title.trim() || "Genel Harcama",
            category: editingTx.category.trim() || "Genel",
            amount,
            currency: editingTx.currency,
            date: editingTx.date
              ? new Date(`${editingTx.date}T12:00:00+03:00`).toISOString()
              : undefined,
            institutionId: editingTx.institutionId || null,
          }),
        },
        "Harcama güncellenemedi"
      );
      await refreshData(false);
      setEditingTx(null);
      notify("Harcama güncellendi");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Harcama güncellenemedi", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await mutateJson(
        `/api/transactions?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "Harcama silinemedi"
      );
      await refreshData(false);
      notify("Harcama silindi");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Harcama silinemedi", "error");
    }
  };

  return (
    <section
      aria-label="Harcama takibi ve hızlı gider ekleme"
      className="grid grid-cols-1 gap-5 lg:grid-cols-12"
    >
      {/* LEFT (7 COLS): UNIFIED QUICK EXPENSE ENTRY + PERIOD SWITCHER + LIST */}
      <div className="bento-card flex flex-col justify-between space-y-5 p-4 sm:p-6 lg:col-span-7">
        {/* Header + Period Switcher */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-[18px] font-bold tracking-tight text-[var(--text)]">
                  Harcama Takibi
                </h2>
                <button
                  type="button"
                  onClick={() => setIncludeInstallments((v) => !v)}
                  aria-pressed={includeInstallments}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    includeInstallments
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]"
                  }`}
                >
                  {includeInstallments ? "Taksitler dahil" : "+ Taksitleri dahil et"}
                </button>
              </div>
              <p className="mt-0.5 text-xs text-[var(--muted)]">{activePeriodMeta.desc}</p>
            </div>

            <div
              className="no-scrollbar max-w-full overflow-x-auto pb-0.5"
              role="group"
              aria-label="Harcama dönemi"
            >
              <div className="seg-track inline-flex items-center gap-0.5">
                {PERIOD_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPeriod(p.id);
                      setSelectedCategory(null);
                    }}
                    aria-pressed={period === p.id}
                    className="seg-btn whitespace-nowrap px-2.5 py-1.5 text-xs"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* UNIFIED COMPACT EXPENSE FORM: Clean Native Dropdowns (matching Hesap seçilmedi) */}
          <form
            onSubmit={handleQuickAdd}
            className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-4"
          >
            {/* Row 1: Amount + Currency + Optional Description */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <div className="flex gap-1.5 sm:col-span-5">
                <input
                  required
                  type="number"
                  step="any"
                  min="0.01"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="Tutar (örn. 450)"
                  aria-label="Harcama tutarı"
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2.5 font-mono-num text-sm font-semibold text-[var(--text)]"
                />
                <select
                  value={expCurrency}
                  onChange={(e) => setExpCurrency(e.target.value as CurrencyCode)}
                  aria-label="Para birimi"
                  className="bakiye-select w-[76px] shrink-0 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-2.5 text-xs font-semibold text-[var(--text)]"
                >
                  <option value="TRY">₺ TRY</option>
                  <option value="USD">$ USD</option>
                </select>
              </div>

              <input
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder={
                  pickedCategory && pickedCategory !== "__CUSTOM__"
                    ? `${pickedCategory} açıklaması (isteğe bağlı)`
                    : "Açıklama (isteğe bağlı)"
                }
                aria-label="Harcama açıklaması"
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] sm:col-span-7"
              />
            </div>

            {/* Row 2: Date + Category Select + Account Select + Submit */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
                  <input
                    type="date"
                    value={dateInput}
                    onChange={(e) => setDateInput(e.target.value)}
                    aria-label="Harcama tarihi"
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2 pl-8 pr-2.5 text-xs font-medium text-[var(--text)]"
                  />
                </div>

                <select
                  value={pickedCategory}
                  onChange={(e) => setPickedCategory(e.target.value)}
                  aria-label="Harcama kategorisi"
                  className="bakiye-select rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs text-[var(--text)]"
                >
                  <option value="">Kategori: Düz (Genel)</option>
                  {QUICK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Özel Kategori...</option>
                </select>

                {data.institutions.length > 0 && (
                  <select
                    value={instInput}
                    onChange={(e) => setInstInput(e.target.value)}
                    aria-label="Harcama hesabı"
                    className="bakiye-select rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs text-[var(--text)]"
                  >
                    <option value="">Hesap seçilmedi</option>
                    {data.institutions.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="bakiye-cta inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {submitting ? "Ekleniyor..." : "Harcama Ekle"}
              </button>
            </div>

            {pickedCategory === "__CUSTOM__" && (
              <input
                required
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Özel kategori adı yazın (örn. Kahve, Spor, Evcil Hayvan)"
                aria-label="Özel kategori adı"
                className="w-full rounded-xl border border-[var(--accent)]/50 bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
              />
            )}
          </form>
        </div>

        {/* Period Expense List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2 text-xs">
            <span className="font-semibold text-[var(--muted)]">
              {selectedCategory
                ? `${selectedCategory} (${visibleExpenses.length} kayıt)`
                : `${activePeriodMeta.label} Harcamalar (${visibleExpenses.length})`}
            </span>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="font-semibold text-[var(--accent)] hover:underline"
              >
                Tümünü Göster
              </button>
            )}
          </div>

          {visibleExpenses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--bg)]/50 px-4 py-6 text-center text-xs text-[var(--muted)]">
              Bu dönem için kayıtlı harcama bulunmuyor. Yukarıdan hemen ekleyebilirsiniz.
            </div>
          ) : (
            <ul className="editorial-list max-h-[300px] overflow-y-auto pr-1" role="list">
              {visibleExpenses.slice(0, 25).map((tx) => {
                const val = convertCurrency(tx.amountTRY, "TRY", currency, usdTry);
                const isFlat = !tx.category || tx.category === "Genel";
                return (
                  <li
                    key={tx.id}
                    className="editorial-row flex items-center justify-between gap-2.5 px-1.5 py-2.5 sm:px-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]"
                        style={{
                          backgroundColor: isFlat ? "var(--surface-2)" : "var(--accent-soft)",
                          color: isFlat ? "var(--muted)" : "var(--accent)",
                        }}
                      >
                        <Receipt className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13.5px] font-semibold text-[var(--text)]">
                            {tx.title}
                          </span>
                          <span className="shrink-0 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                            {isFlat ? "Düz" : tx.category}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[var(--muted)]">
                          {formatShortDateTR(tx.date)}
                          {tx.institutionName ? ` · ${tx.institutionName}` : ""}
                          {tx.kind === "TAKSIT_ODEME" ? " · Taksit" : ""}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <div className="mr-1 text-right">
                        <AnimatedMoney
                          value={-Math.abs(val)}
                          currency={currency}
                          signed
                          decimals={0}
                          className="text-[13.5px] font-bold text-[var(--text)]"
                        />
                        {tx.currency !== currency && (
                          <div className="privacy-value text-[10px] tabular-nums text-[var(--muted)]">
                            {formatMoney(tx.amount, tx.currency, { decimals: 0 })}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const ymd = getIstanbulYMD(new Date(tx.date));
                          setEditingTx({
                            id: tx.id,
                            title: tx.title,
                            category: tx.category || "Genel",
                            amount: String(tx.amount),
                            currency: tx.currency,
                            date: `${ymd.y}-${String(ymd.m).padStart(2, "0")}-${String(ymd.d).padStart(2, "0")}`,
                            institutionId: tx.institutionId || "",
                          });
                        }}
                        aria-label={`${tx.title} harcamasını düzenle`}
                        title="Düzenle"
                        className="ghost-pill flex h-7 w-7 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tx.id)}
                        aria-label={`${tx.title} harcamasını sil`}
                        title="Sil"
                        className="ghost-pill flex h-7 w-7 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--negative)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* RIGHT (5 COLS): AURA DONUT CARD — EXACT VISUAL TWIN OF "VARLIK DAĞILIMI" */}
      <div className="aura-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
        <AuraCanvas theme={theme} momentum={-totalPeriodTRY} seed={4.2} />

        {/* Header */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-tight text-white">
              Harcama Dağılımı
            </h2>
            <p className="mt-0.5 text-xs text-white/65">
              Kategoriye dokun veya üzerine gel
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">
            {activePeriodMeta.label} · {slices.length} Grup
          </span>
        </div>

        {/* Center Interactive Donut */}
        <div className="relative z-10 my-5 flex flex-col items-center justify-center">
          <div className="relative flex h-[176px] w-[176px] items-center justify-center">
            <svg
              viewBox="0 0 168 168"
              className="h-full w-full -rotate-90 overflow-visible"
              role="img"
              aria-label="Kategorilere göre harcama dağılım grafiği"
            >
              <circle
                cx="84"
                cy="84"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="16"
              />
              {arcs.map((arc) => {
                const isSelected = activeFocusKey === arc.category;
                const isDimmed = activeFocusKey !== null && !isSelected;
                return (
                  <circle
                    key={arc.category}
                    cx="84"
                    cy="84"
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={isSelected ? 20 : 16}
                    strokeLinecap="round"
                    strokeDasharray={`${arc.segLen} ${circumference}`}
                    strokeDashoffset={arc.offset}
                    className="cursor-pointer transition-all duration-300 ease-out"
                    style={{
                      opacity: isDimmed ? 0.34 : 1,
                      filter: isSelected ? `drop-shadow(0 0 8px ${arc.color}88)` : "none",
                    }}
                    onMouseEnter={() => setHoveredCategory(arc.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onClick={() =>
                      setSelectedCategory((prev) => (prev === arc.category ? null : arc.category))
                    }
                  />
                );
              })}
            </svg>

            {/* Center Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
              <span className="max-w-[100px] truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-white/65">
                {focusedArc ? focusedArc.category : activePeriodMeta.label}
              </span>
              <AnimatedMoney
                value={centerAmount}
                currency={currency}
                compact={centerAmount >= 100000}
                decimals={centerAmount >= 1000 ? 0 : 2}
                className="mt-0.5 font-display text-[20px] font-bold tracking-tight text-white"
              />
              {focusedArc ? (
                <span
                  className="mt-0.5 text-xs font-semibold tabular-nums"
                  style={{ color: focusedArc.color }}
                >
                  {formatPercent(focusedArc.sharePct, false)}
                </span>
              ) : (
                <span className="mt-0.5 text-[10.5px] font-medium tabular-nums text-white/65">
                  {averageInfo.label}{" "}
                  {formatMoney(averageInfo.val, currency, { decimals: 0 })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Translucent Glass Category Rows (exact Varlık Dağılımı motif) */}
        {arcs.length === 0 ? (
          <div className="relative z-10 rounded-[12px] bg-white/10 px-4 py-3 text-center text-xs text-white/75">
            {activePeriodMeta.label} döneminde henüz harcama kaydı yok
          </div>
        ) : (
          <ul className="relative z-10 flex flex-col gap-2" role="list">
            {arcs.slice(0, 6).map((arc) => {
              const isSelected = selectedCategory === arc.category;
              const isHovered = hoveredCategory === arc.category;
              const amount = convertCurrency(arc.valueTRY, "TRY", currency, usdTry);
              return (
                <li key={arc.category}>
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredCategory(arc.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    onFocus={() => setHoveredCategory(arc.category)}
                    onBlur={() => setHoveredCategory(null)}
                    onClick={() =>
                      setSelectedCategory((prev) => (prev === arc.category ? null : arc.category))
                    }
                    aria-pressed={isSelected}
                    className={`flex w-full items-center justify-between rounded-[12px] px-3.5 py-2.5 text-left transition-all duration-250 ${
                      isSelected || isHovered
                        ? "translate-x-1 bg-white/20 shadow-sm"
                        : "bg-white/10 hover:bg-white/16"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5 text-[13px] font-medium text-white">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: arc.color }}
                      />
                      <span className="truncate">{arc.category}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3 text-[13px] tabular-nums">
                      <span className="text-white/70">
                        {formatPercent(arc.sharePct, false)}
                      </span>
                      <AnimatedMoney
                        value={amount}
                        currency={currency}
                        decimals={0}
                        className="font-semibold text-white"
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Edit Expense Modal */}
      <ModalFrame
        open={Boolean(editingTx)}
        onClose={() => setEditingTx(null)}
        titleId="edit-spending-title"
        maxWidthClass="max-w-[460px]"
        title="Harcamayı Düzenle"
      >
        {editingTx && (
          <form onSubmit={handleSaveEdit} className="space-y-3.5">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Açıklama</span>
              <input
                value={editingTx.title}
                onChange={(e) => setEditingTx({ ...editingTx, title: e.target.value })}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
              />
            </label>

            <CategoryPicker
              value={editingTx.category}
              onChange={(cat) => setEditingTx({ ...editingTx, category: cat })}
              presets={EXPENSE_CATEGORIES}
              label="Kategori (Düz harcama için Genel seçebilirsiniz)"
            />

            <div className="grid grid-cols-3 gap-2.5">
              <label className="col-span-2 block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Tutar</span>
                <input
                  required
                  type="number"
                  step="any"
                  min="0.01"
                  value={editingTx.amount}
                  onChange={(e) => setEditingTx({ ...editingTx, amount: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-mono-num text-sm text-[var(--text)]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Birim</span>
                <select
                  value={editingTx.currency}
                  onChange={(e) =>
                    setEditingTx({ ...editingTx, currency: e.target.value as CurrencyCode })
                  }
                  className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                >
                  <option value="TRY">₺ TRY</option>
                  <option value="USD">$ USD</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Tarih</span>
                <input
                  type="date"
                  value={editingTx.date}
                  onChange={(e) => setEditingTx({ ...editingTx, date: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Hesap</span>
                <select
                  value={editingTx.institutionId}
                  onChange={(e) => setEditingTx({ ...editingTx, institutionId: e.target.value })}
                  className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                >
                  <option value="">Seçilmedi</option>
                  {data.institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="ghost-pill rounded-full px-4 py-2 text-sm text-[var(--muted)]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="bakiye-cta rounded-full px-5 py-2 text-sm font-semibold"
              >
                {savingEdit ? "Kaydediliyor..." : "Güncelle"}
              </button>
            </div>
          </form>
        )}
      </ModalFrame>
    </section>
  );
}
