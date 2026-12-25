"use client";

import { useEffect, useRef, useState } from "react";
import {
  TrendingUp,
  ArrowLeftRight,
  CreditCard,
  PiggyBank,
  CheckCircle2,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useBakiye, type QuickTab } from "./BakiyeProvider";
import { CategoryPicker } from "./CategoryPicker";
import { ModalFrame } from "./ModalFrame";
import { mutateJson, parseTrNumber } from "@/lib/client-api";
import { formatMoney, formatPercent, type AssetCategory, type CurrencyCode } from "@/lib/format";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INSTALLMENT_CATEGORIES,
  buildMonthYearOptions,
  calculateEndMonthTR,
  getCurrentMonthYearLabel,
} from "@/lib/months";
import type { LookupMatch } from "@/lib/prices";

const MONTH_OPTIONS = buildMonthYearOptions(2024, 2030);

const SYMBOL_PRESETS: Record<
  AssetCategory,
  Array<{ symbol: string; name: string; price: number; currency: CurrencyCode }>
> = {
  BIST: [
    { symbol: "THYAO", name: "Türk Hava Yolları", price: 318.5, currency: "TRY" },
    { symbol: "TUPRS", name: "Tüpraş", price: 168.2, currency: "TRY" },
    { symbol: "FROTO", name: "Ford Otomotiv Sanayi", price: 95.0, currency: "TRY" },
    { symbol: "ASELS", name: "Aselsan", price: 76.4, currency: "TRY" },
  ],
  ABD: [
    { symbol: "NVDA", name: "NVIDIA Corp.", price: 138.0, currency: "USD" },
    { symbol: "VOO", name: "Vanguard S&P 500 ETF", price: 556.4, currency: "USD" },
    { symbol: "AAPL", name: "Apple Inc.", price: 248.5, currency: "USD" },
    { symbol: "TSLA", name: "Tesla, Inc.", price: 250.0, currency: "USD" },
  ],
  KRIPTO: [
    { symbol: "BTC", name: "Bitcoin", price: 97850, currency: "USD" },
    { symbol: "ETH", name: "Ethereum", price: 3410, currency: "USD" },
    { symbol: "SOL", name: "Solana", price: 180.0, currency: "USD" },
    { symbol: "XRP", name: "Ripple (XRP)", price: 2.2, currency: "USD" },
  ],
  FON: [
    { symbol: "AFT", name: "Ak Portföy Yeni Teknolojiler", price: 0.692, currency: "TRY" },
    { symbol: "MAC", name: "Marmara Capital Hisse Senedi", price: 0.378, currency: "TRY" },
    { symbol: "NNF", name: "Hedef Portföy Birinci Hisse", price: 42.15, currency: "TRY" },
  ],
  NAKIT: [
    { symbol: "TRY", name: "Vadesiz TL Nakit", price: 1, currency: "TRY" },
    { symbol: "USD", name: "Vadesiz USD Nakit", price: 1, currency: "USD" },
  ],
};

type TradeMode = "ALIM" | "SATIM" | "POZISYON";

export function QuickEntryModal() {
  const { data, quickModal, closeQuickModal, refreshData, notify } = useBakiye();
  const [tab, setTab] = useState<QuickTab>("ALIM_SATIM");
  const [saving, setSaving] = useState(false);

  // Trade / Position fields
  const [tradeMode, setTradeMode] = useState<TradeMode>("ALIM");
  const [category, setCategory] = useState<AssetCategory>("BIST");
  const [institutionId, setInstitutionId] = useState("");
  const [symbol, setSymbol] = useState("THYAO");
  const [assetName, setAssetName] = useState("Türk Hava Yolları");
  const [quantity, setQuantity] = useState("10");
  const [unitPrice, setUnitPrice] = useState("318.5");
  const [avgCostInput, setAvgCostInput] = useState("");
  const [tradeCurrency, setTradeCurrency] = useState<CurrencyCode>("TRY");

  // Live symbol auto-recognition state
  const [lookupLoading, setLookupLoading] = useState(false);
  const [liveMatch, setLiveMatch] = useState<LookupMatch | null>(null);
  const [suggestions, setSuggestions] = useState<LookupMatch[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const userEditedNameRef = useRef(false);

  // Cashflow fields
  const [cashKind, setCashKind] = useState<"GIDER" | "GELIR" | "TEMETTU">("GIDER");
  const [cashTitle, setCashTitle] = useState("");
  const [cashCategory, setCashCategory] = useState("Market");
  const [cashAmount, setCashAmount] = useState("");
  const [cashCurrency, setCashCurrency] = useState<CurrencyCode>("TRY");

  // Installment fields (enter Total Amount + Count -> auto Monthly; Start Month -> auto End Month!)
  const [instTitle, setInstTitle] = useState("");
  const [instCategory, setInstCategory] = useState("Teknoloji");
  const [instTotalAmount, setInstTotalAmount] = useState("");
  const [instCurrency, setInstCurrency] = useState<CurrencyCode>("TRY");
  const [instTotalCount, setInstTotalCount] = useState("6");
  const [instPaidCount, setInstPaidCount] = useState("0");
  const [instStartMonth, setInstStartMonth] = useState(() => getCurrentMonthYearLabel());
  const [instEndMonth, setInstEndMonth] = useState(() =>
    calculateEndMonthTR(getCurrentMonthYearLabel(), 6)
  );

  // Kumbara transfer fields
  const activeGoals = data.kumbara.goals.filter((g) => !g.isCompleted);
  const [goalId, setGoalId] = useState("");
  const [goalAmount, setGoalAmount] = useState("5000");

  useEffect(() => {
    if (!quickModal.open) return;
    setTab(quickModal.tab);
    setInstitutionId(quickModal.prefillInstitutionId || data.institutions[0]?.id || "");
    userEditedNameRef.current = false;
    setSuggestions([]);
    setShowSuggestions(false);
    setAvgCostInput("");

    if (quickModal.prefillCategory) {
      const cat = quickModal.prefillCategory as AssetCategory;
      setCategory(cat);
      setTradeCurrency(cat === "ABD" || cat === "KRIPTO" ? "USD" : "TRY");
    }
    if (quickModal.prefillSymbol) {
      setSymbol(quickModal.prefillSymbol);
      const found = data.assets.find((a) => a.symbol === quickModal.prefillSymbol);
      if (found) {
        setAssetName(found.name);
        setUnitPrice(String(found.livePrice));
        setAvgCostInput(String(found.avgCost));
        setTradeCurrency(found.currency);
      }
    }
    if (quickModal.prefillGoalId) {
      setGoalId(quickModal.prefillGoalId);
    } else if (activeGoals[0]) {
      setGoalId(activeGoals[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickModal.open, quickModal.tab, quickModal.prefillSymbol, quickModal.prefillGoalId]);

  // Debounced live symbol/name auto-recognition (BIST, US, Crypto, TEFAS)
  useEffect(() => {
    if (!quickModal.open || tab !== "ALIM_SATIM") return;
    const clean = symbol.trim();
    if (clean.length < 2 || category === "NAKIT") {
      setLiveMatch(null);
      setSuggestions([]);
      setLookupLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLookupLoading(true);
      try {
        const res = await fetch(
          `/api/lookup?q=${encodeURIComponent(clean)}&category=${encodeURIComponent(category)}`,
          { signal: controller.signal, cache: "no-store" }
        );
        if (!res.ok) return;
        const json = (await res.json()) as { exact: LookupMatch | null; matches: LookupMatch[] };
        setLiveMatch(json.exact);
        setSuggestions(json.matches || []);

        if (json.exact) {
          if (!userEditedNameRef.current) {
            setAssetName(json.exact.name);
          }
          setTradeCurrency(json.exact.currency);
          // If price input is empty or matches previous preset, pre-fill live price for ALIM/SATIM
          if (json.exact.livePrice && (!unitPrice || Number(unitPrice) <= 0)) {
            setUnitPrice(String(json.exact.livePrice));
          }
        }
      } catch {
        // ignore abort
      } finally {
        setLookupLoading(false);
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, category, quickModal.open, tab]);

  const applyLookupSelection = (m: LookupMatch) => {
    userEditedNameRef.current = false;
    setSymbol(m.symbol);
    setAssetName(m.name);
    setCategory(m.category);
    setTradeCurrency(m.currency);
    if (m.livePrice && m.livePrice > 0) {
      setUnitPrice(String(m.livePrice));
      if (!avgCostInput) setAvgCostInput(String(m.livePrice));
    }
    setLiveMatch(m);
    setShowSuggestions(false);
  };

  const handleCategoryChange = (cat: AssetCategory) => {
    userEditedNameRef.current = false;
    setCategory(cat);
    setLiveMatch(null);
    setSuggestions([]);
    const preset = SYMBOL_PRESETS[cat][0];
    if (preset) {
      setSymbol(preset.symbol);
      setAssetName(preset.name);
      setUnitPrice(String(preset.price));
      setAvgCostInput("");
      setTradeCurrency(preset.currency);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (tab === "ALIM_SATIM") {
        const parsedAvgVal = avgCostInput.trim() ? parseTrNumber(avgCostInput) : NaN;
        const parsedAvg = Number.isFinite(parsedAvgVal) && parsedAvgVal > 0 ? parsedAvgVal : undefined;
        const parsedUnit = parseTrNumber(unitPrice);
        const effectivePrice =
          category === "NAKIT"
            ? 1
            : tradeMode === "POZISYON"
            ? parsedAvg ?? parsedUnit
            : parsedUnit;

        await mutateJson(
          "/api/transactions",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind: tradeMode,
              institutionId: institutionId || data.institutions[0]?.id,
              category,
              symbol,
              name: assetName || liveMatch?.name || symbol,
              quantity: parseTrNumber(quantity),
              unitPrice: effectivePrice,
              avgCost: parsedAvg,
              currency: tradeCurrency,
            }),
          },
          "İşlem kaydedilemedi"
        );
        const label =
          tradeMode === "POZISYON"
            ? "pozisyon ve ortalama maliyeti"
            : tradeMode === "ALIM"
            ? "alımı"
            : "satımı";
        notify(`${symbol.toUpperCase()} ${label} kaydedildi, canlı fiyat bağlandı`);
      } else if (tab === "GELIR_GIDER") {
        await mutateJson(
          "/api/transactions",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              kind: cashKind,
              institutionId: institutionId || null,
              title: cashTitle,
              category: cashCategory,
              amount: parseTrNumber(cashAmount),
              currency: cashCurrency,
            }),
          },
          "Kayıt oluşturulamadı"
        );
        notify(`${cashTitle} kaydedildi`);
      } else if (tab === "TAKSIT") {
        const totalAmt = parseTrNumber(instTotalAmount);
        const totalCnt = Math.max(1, Math.round(parseTrNumber(instTotalCount) || 1));
        const monthly = Math.round((totalAmt / totalCnt) * 100) / 100;
        await mutateJson(
          "/api/installments",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              institutionId: institutionId || null,
              title: instTitle,
              category: instCategory,
              monthlyAmount: monthly,
              totalAmount: totalAmt,
              totalCount: totalCnt,
              paidCount: Math.max(0, Math.round(parseTrNumber(instPaidCount) || 0)),
              startMonthLabel: instStartMonth,
              endMonthLabel: instEndMonth,
              currency: instCurrency,
            }),
          },
          "Taksit eklenemedi"
        );
        notify(`${instTitle} taksit planı eklendi`);
      } else if (tab === "KUMBARA") {
        await mutateJson(
          "/api/goals",
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: goalId,
              addAmount: parseTrNumber(goalAmount),
            }),
          },
          "Aktarım yapılamadı"
        );
        notify("Kumbara aktarımı tamamlandı");
      }

      await refreshData(false);
      closeQuickModal();
      setCashTitle("");
      setCashAmount("");
      setInstTitle("");
      setInstTotalAmount("");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Bir hata oluştu", "error");
    } finally {
      setSaving(false);
    }
  };

  const qtyNum = Number(quantity) || 0;
  const costUnit =
    category === "NAKIT"
      ? 1
      : tradeMode === "POZISYON"
      ? Number(avgCostInput) || Number(unitPrice) || 0
      : Number(unitPrice) || 0;
  const estimatedCostTotal = qtyNum * costUnit;
  const liveMarketVal =
    liveMatch?.livePrice && qtyNum > 0 ? qtyNum * liveMatch.livePrice : null;
  const previewPnL =
    liveMarketVal !== null && estimatedCostTotal > 0 ? liveMarketVal - estimatedCostTotal : null;
  const previewPnLPct =
    previewPnL !== null && estimatedCostTotal > 0 ? (previewPnL / estimatedCostTotal) * 100 : null;

  return (
    <ModalFrame
      open={quickModal.open}
      onClose={closeQuickModal}
      titleId="quick-entry-title"
      maxWidthClass="max-w-[540px]"
      title="Hızlı İşlem Ekle"
      subtitle="Sembol yazdığınızda şirket adı ve canlı piyasa fiyatı otomatik tanınır"
    >
      {/* 4 Tabs */}
      <div className="seg-track grid grid-cols-4 gap-1" role="tablist">
          {(
            [
              { id: "ALIM_SATIM", label: "Alım/Satım", icon: TrendingUp },
              { id: "GELIR_GIDER", label: "Gelir/Gider", icon: ArrowLeftRight },
              { id: "TAKSIT", label: "Taksit", icon: CreditCard },
              { id: "KUMBARA", label: "Kumbara", icon: PiggyBank },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                data-active={tab === t.id}
                onClick={() => setTab(t.id)}
                className="seg-btn flex items-center justify-center gap-1.5 px-2 py-2 text-xs"
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {tab === "ALIM_SATIM" && (
            <>
              {/* 3 Trade/Position Modes */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "ALIM", label: "Alım (+)", activeBg: "var(--positive-bg)", activeColor: "var(--positive)" },
                    { id: "SATIM", label: "Satım (-)", activeBg: "var(--negative-bg)", activeColor: "var(--negative)" },
                    { id: "POZISYON", label: "Ort. Maliyet Gir", activeBg: "var(--accent-soft)", activeColor: "var(--accent)" },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setTradeMode(mode.id)}
                    style={
                      tradeMode === mode.id
                        ? { backgroundColor: mode.activeBg, color: mode.activeColor, borderColor: "transparent" }
                        : undefined
                    }
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                      tradeMode === mode.id
                        ? "shadow-xs"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {/* Asset Categories */}
              <div className="flex flex-wrap gap-1.5">
                {(["BIST", "ABD", "KRIPTO", "FON", "NAKIT"] as AssetCategory[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleCategoryChange(c)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      category === c
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {c === "FON" ? "TEFAS Fon" : c === "NAKIT" ? "Nakit" : c === "KRIPTO" ? "Kripto" : c}
                  </button>
                ))}
              </div>

              {/* Quick Symbol Presets */}
              <div className="flex flex-wrap gap-1.5">
                {SYMBOL_PRESETS[category].map((p) => (
                  <button
                    key={p.symbol}
                    type="button"
                    onClick={() => {
                      userEditedNameRef.current = false;
                      setSymbol(p.symbol);
                      setAssetName(p.name);
                      setUnitPrice(String(p.price));
                      setTradeCurrency(p.currency);
                      setShowSuggestions(false);
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-mono-num text-[11px] font-medium text-[var(--text)] hover:border-[var(--accent)]"
                  >
                    {p.symbol}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="relative">
                  <label className="block">
                    <span className="mb-1 flex items-center justify-between text-xs font-medium text-[var(--muted)]">
                      <span>Sembol veya Şirket</span>
                      {lookupLoading && (
                        <Loader2 className="h-3 w-3 animate-spin text-[var(--accent)]" />
                      )}
                    </span>
                    <input
                      required
                      value={symbol}
                      onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                      onChange={(e) => {
                        userEditedNameRef.current = false;
                        setSymbol(e.target.value.toUpperCase());
                        setShowSuggestions(true);
                      }}
                      placeholder="FROTO, EREGL, TSLA, SOL..."
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-mono-num text-sm text-[var(--text)]"
                    />
                  </label>

                  {/* Live Autocomplete Dropdown */}
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1 shadow-xl">
                      {suggestions.map((m) => (
                        <button
                          key={`${m.category}:${m.symbol}`}
                          type="button"
                          onClick={() => applyLookupSelection(m)}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[var(--surface-2)]"
                        >
                          <div className="min-w-0">
                            <span className="font-mono-num font-bold text-[var(--text)]">
                              {m.symbol}
                            </span>
                            <span className="ml-1.5 rounded bg-[var(--accent-soft)] px-1 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                              {m.category}
                            </span>
                            <div className="truncate text-[11px] text-[var(--muted)]">{m.name}</div>
                          </div>
                          {m.livePrice ? (
                            <span className="shrink-0 font-mono-num font-semibold text-[var(--text)]">
                              {formatMoney(m.livePrice, m.currency)}
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Kurum / Hesap</span>
                  <select
                    value={institutionId}
                    onChange={(e) => setInstitutionId(e.target.value)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    {data.institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Live Recognition Banner */}
              {liveMatch && category !== "NAKIT" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--accent-soft)]/55 px-3.5 py-2.5 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--positive)]" />
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--text)]">
                        {liveMatch.name}
                      </span>
                      {liveMatch.livePrice ? (
                        <span className="ml-1.5 font-mono-num font-bold text-[var(--accent)]">
                          Canlı: {formatMoney(liveMatch.livePrice, liveMatch.currency)}
                        </span>
                      ) : null}
                      {liveMatch.changePct !== undefined && (
                        <span
                          className="ml-1 font-mono-num font-semibold"
                          style={{
                            color:
                              liveMatch.changePct >= 0
                                ? "var(--positive)"
                                : "var(--negative)",
                          }}
                        >
                          ({formatPercent(liveMatch.changePct)})
                        </span>
                      )}
                    </div>
                  </div>
                  {liveMatch.livePrice && (
                    <button
                      type="button"
                      onClick={() => {
                        if (tradeMode === "POZISYON") {
                          setAvgCostInput(String(liveMatch.livePrice));
                        } else {
                          setUnitPrice(String(liveMatch.livePrice));
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] shadow-xs hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
                    >
                      <Sparkles className="h-3 w-3" />
                      Canlı fiyatı doldur
                    </button>
                  )}
                </div>
              )}

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Varlık Adı (Otomatik doldurulur, dilerseniz düzenleyin)
                </span>
                <input
                  required
                  value={assetName}
                  onChange={(e) => {
                    userEditedNameRef.current = true;
                    setAssetName(e.target.value);
                  }}
                  placeholder="Türk Hava Yolları"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>

              {/* Quantity + Price + Average Cost inputs */}
              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    {category === "NAKIT"
                      ? "Tutar"
                      : tradeMode === "POZISYON"
                      ? "Toplam Adet"
                      : "Adet / Pay"}
                  </span>
                  <input
                    required
                    type="number"
                    step="any"
                    min="0.0001"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>

                {tradeMode === "POZISYON" ? (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-[var(--accent)]">
                      Ortalama Maliyet
                    </span>
                    <input
                      required
                      type="number"
                      step="any"
                      min="0.0001"
                      disabled={category === "NAKIT"}
                      value={category === "NAKIT" ? "1" : avgCostInput || unitPrice}
                      onChange={(e) => setAvgCostInput(e.target.value)}
                      placeholder="Örn. 84.50"
                      className="w-full rounded-xl border border-[var(--accent)]/60 bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)] disabled:opacity-50"
                    />
                  </label>
                ) : (
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                      {tradeMode === "ALIM" ? "Alım Fiyatı" : "Satış Fiyatı"}
                    </span>
                    <input
                      required
                      type="number"
                      step="any"
                      min="0.0001"
                      disabled={category === "NAKIT"}
                      value={category === "NAKIT" ? "1" : unitPrice}
                      onChange={(e) => setUnitPrice(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)] disabled:opacity-50"
                    />
                  </label>
                )}

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Para Birimi</span>
                  <select
                    value={tradeCurrency}
                    onChange={(e) => setTradeCurrency(e.target.value as CurrencyCode)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    <option value="TRY">₺ TRY</option>
                    <option value="USD">$ USD</option>
                  </select>
                </label>
              </div>

              {/* Optional Average Cost Override in ALIM mode too! */}
              {tradeMode === "ALIM" && category !== "NAKIT" && (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    Özel Ortalama Maliyet (İsteğe bağlı · boş bırakılırsa otomatik hesaplanır)
                  </span>
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    value={avgCostInput}
                    onChange={(e) => setAvgCostInput(e.target.value)}
                    placeholder="Örn. kurumunuzdaki ortalama maliyetiniz"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
              )}

              {/* Live Cost + Live Valuation + Instant P/L Preview */}
              <div className="space-y-1 rounded-xl bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">
                    {tradeMode === "POZISYON" ? "Toplam Maliyet" : "İşlem Toplamı"}
                  </span>
                  <span className="font-display text-sm font-bold tabular-nums text-[var(--text)]">
                    {formatMoney(estimatedCostTotal, tradeCurrency)}
                  </span>
                </div>
                {liveMarketVal !== null && previewPnL !== null && previewPnLPct !== null && (
                  <div className="flex items-center justify-between border-t border-[var(--border)] pt-1.5">
                    <span className="text-[var(--muted)]">
                      Canlı Değer:{" "}
                      <strong className="tabular-nums text-[var(--text)]">
                        {formatMoney(liveMarketVal, tradeCurrency)}
                      </strong>
                    </span>
                    <span
                      className="font-mono-num font-bold"
                      style={{
                        color: previewPnL >= 0 ? "var(--positive)" : "var(--negative)",
                      }}
                    >
                      {formatMoney(previewPnL, tradeCurrency, { signed: true })} (
                      {formatPercent(previewPnLPct)})
                    </span>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "GELIR_GIDER" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "GIDER", label: "Gider" },
                    { id: "GELIR", label: "Gelir" },
                    { id: "TEMETTU", label: "Temettü" },
                  ] as const
                ).map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setCashKind(k.id)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                      cashKind === k.id
                        ? "border-transparent bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]"
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Açıklama</span>
                <input
                  required
                  value={cashTitle}
                  onChange={(e) => setCashTitle(e.target.value)}
                  placeholder="Örn. Haftalık Market Alışverişi"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>
              <CategoryPicker
                value={cashCategory}
                onChange={setCashCategory}
                presets={cashKind === "GIDER" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES}
                label="Kategori (Seçin veya özel yazın)"
              />
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Hesap</span>
                <select
                  value={institutionId}
                  onChange={(e) => setInstitutionId(e.target.value)}
                  className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                >
                  {data.institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-2.5">
                <label className="col-span-2 block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Tutar</span>
                  <input
                    required
                    type="number"
                    step="any"
                    min="1"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    placeholder="2500"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Birim</span>
                  <select
                    value={cashCurrency}
                    onChange={(e) => setCashCurrency(e.target.value as CurrencyCode)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    <option value="TRY">₺ TRY</option>
                    <option value="USD">$ USD</option>
                  </select>
                </label>
              </div>
            </>
          )}

          {tab === "TAKSIT" && (
            <>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Taksit Başlığı</span>
                <input
                  required
                  value={instTitle}
                  onChange={(e) => setInstTitle(e.target.value)}
                  placeholder="Örn. Uçak Bileti, Telefon veya Yeni Kulaklık"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>

              <CategoryPicker
                value={instCategory}
                onChange={setInstCategory}
                presets={INSTALLMENT_CATEGORIES}
                label="Kategori (Seçin veya özel yazın)"
              />

              <div className="grid grid-cols-3 gap-2.5">
                <label className="col-span-2 block">
                  <span className="mb-1 block text-xs font-semibold text-[var(--accent)]">
                    Toplam Ücret ({instCurrency === "USD" ? "$" : "₺"})
                  </span>
                  <input
                    required
                    type="number"
                    step="any"
                    min="1"
                    value={instTotalAmount}
                    onChange={(e) => setInstTotalAmount(e.target.value)}
                    placeholder="Örn. 36000"
                    className="w-full rounded-xl border border-[var(--accent)]/60 bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Ödeme Cinsi</span>
                  <select
                    value={instCurrency}
                    onChange={(e) => setInstCurrency(e.target.value as CurrencyCode)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    <option value="TRY">₺ TRY</option>
                    <option value="USD">$ USD</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Taksit Sayısı</span>
                  <input
                    required
                    type="number"
                    min="1"
                    max="120"
                    value={instTotalCount}
                    onChange={(e) => {
                      const cnt = e.target.value;
                      setInstTotalCount(cnt);
                      setInstEndMonth(calculateEndMonthTR(instStartMonth, Number(cnt) || 1));
                    }}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Ödenen</span>
                  <input
                    type="number"
                    min="0"
                    max={Number(instTotalCount) || 120}
                    value={instPaidCount}
                    onChange={(e) => setInstPaidCount(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Kurum / Kart</span>
                  <select
                    value={institutionId}
                    onChange={(e) => setInstitutionId(e.target.value)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    {data.institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Başlangıç Ayı</span>
                  <select
                    value={instStartMonth}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setInstStartMonth(nextStart);
                      setInstEndMonth(calculateEndMonthTR(nextStart, Number(instTotalCount) || 1));
                    }}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    Bitiş Ayı (Otomatik)
                  </span>
                  <select
                    value={instEndMonth}
                    onChange={(e) => setInstEndMonth(e.target.value)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    {!MONTH_OPTIONS.includes(instEndMonth) && (
                      <option value={instEndMonth}>{instEndMonth}</option>
                    )}
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Live Auto-Calculated Monthly Payment Summary */}
              {Number(instTotalAmount) > 0 && Number(instTotalCount) > 0 && (
                <div className="flex items-center justify-between rounded-xl bg-[var(--accent-soft)]/60 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-[var(--text)]">
                    Otomatik Aylık Ödeme ({instStartMonth} → {instEndMonth})
                  </span>
                  <span className="font-display text-sm font-bold tabular-nums text-[var(--accent)]">
                    {formatMoney(
                      Number(instTotalAmount) / Math.max(1, Number(instTotalCount)),
                      instCurrency
                    )}{" "}
                    / ay
                  </span>
                </div>
              )}
            </>
          )}

          {tab === "KUMBARA" && (
            <>
              {activeGoals.length === 0 ? (
                <p className="rounded-xl bg-[var(--surface-2)] p-4 text-sm text-[var(--muted)]">
                  Henüz aktif kumbara hedefi yok. Kumbara sayfasından yeni hedef oluşturabilirsiniz.
                </p>
              ) : (
                <>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Hedef Seç</span>
                    <select
                      value={goalId}
                      onChange={(e) => setGoalId(e.target.value)}
                      className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                    >
                      {activeGoals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title} ({Math.round(g.progressPct)}%)
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[2500, 5000, 10000, 20000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setGoalAmount(String(preset))}
                        className="rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold tabular-nums text-[var(--text)] hover:border-[var(--accent)]"
                      >
                        +{formatMoney(preset, "TRY", { decimals: 0 })}
                      </button>
                    ))}
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Aktarılacak Tutar (₺)</span>
                    <input
                      required
                      type="number"
                      step="any"
                      min="1"
                      value={goalAmount}
                      onChange={(e) => setGoalAmount(e.target.value)}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                    />
                  </label>
                </>
              )}
            </>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeQuickModal}
              className="ghost-pill rounded-full px-4 py-2.5 text-sm font-medium text-[var(--muted)]"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={saving || (tab === "KUMBARA" && activeGoals.length === 0)}
              data-fill
              className="bakiye-cta rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <span className="cta-fill" aria-hidden="true" />
              {saving ? "Kaydediliyor..." : "İşlemi Kaydet"}
            </button>
          </div>
        </form>
    </ModalFrame>
  );
}
