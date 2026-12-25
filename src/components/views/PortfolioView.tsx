"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  Layers,
  Plus,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronRight,
  Pencil,
  Trash2,
  ArrowUpDown,
} from "lucide-react";
import { useBakiye } from "../BakiyeProvider";
import { AuraCanvas } from "../AuraCanvas";
import { AnimatedMoney } from "../AnimatedMoney";
import { MobileAuraHeader, formatDeltaBadge } from "../MobileAuraHeader";
import { ModalFrame } from "../ModalFrame";
import { mutateJson, parseTrNumber } from "@/lib/client-api";
import {
  CATEGORY_SHORT,
  INSTITUTION_TYPE_LABELS,
  convertCurrency,
  formatMoney,
  formatPercent,
  formatQuantity,
  type AssetCategory,
  type InstitutionType,
} from "@/lib/format";
import type { EnrichedAsset } from "@/lib/dashboard";
import type { HorizonKey } from "@/lib/prices";

type GroupAxis = "CATEGORY" | "INSTITUTION";
type SortMode = "TOP_GAINERS" | "TOP_LOSERS" | "HIGHEST_VALUE";
type PortfolioPeriod = "TOPLAM" | HorizonKey;

const PORTFOLIO_PERIODS: Array<{ id: PortfolioPeriod; label: string; shortDesc: string }> = [
  { id: "TOPLAM", label: "Toplam", shortDesc: "toplam" },
  { id: "1G", label: "1G", shortDesc: "bugün" },
  { id: "1H", label: "1H", shortDesc: "haftalık" },
  { id: "1A", label: "1A", shortDesc: "aylık" },
  { id: "3A", label: "3A", shortDesc: "3 aylık" },
  { id: "6A", label: "6A", shortDesc: "6 aylık" },
  { id: "1Y", label: "1Y", shortDesc: "yıllık" },
];

const CATEGORIES: Array<"ALL" | AssetCategory> = ["ALL", "BIST", "ABD", "KRIPTO", "FON", "NAKIT"];

export function PortfolioView() {
  const { data, currency, theme, openQuickModal, refreshData, notify } = useBakiye();
  const usdTry = data.market.usdTry;

  const [axis, setAxis] = useState<GroupAxis>("CATEGORY");
  const [period, setPeriod] = useState<PortfolioPeriod>("TOPLAM");
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | AssetCategory>("ALL");
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("ALL");
  const [consolidateSymbols, setConsolidateSymbols] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<SortMode>("HIGHEST_VALUE");
  const [expandedInstIds, setExpandedInstIds] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(data.institutions.map((i) => [i.id, true]))
  );

  // Position editor modal (edit Quantity, Average Cost, and optional Manual Price override!)
  const [editingAsset, setEditingAsset] = useState<EnrichedAsset | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editAvgCost, setEditAvgCost] = useState("");
  const [editManualPrice, setEditManualPrice] = useState("");
  const [savingAsset, setSavingAsset] = useState(false);

  const openAssetEditor = (asset: EnrichedAsset) => {
    setEditingAsset(asset);
    setEditQty(String(asset.quantity));
    setEditAvgCost(String(asset.avgCost));
    setEditManualPrice(asset.manualPrice ? String(asset.manualPrice) : "");
  };

  const handleSaveAssetEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAsset) return;
    setSavingAsset(true);
    try {
      const manualVal = editManualPrice.trim() ? parseTrNumber(editManualPrice) : null;
      await mutateJson(
        "/api/assets",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingAsset.id,
            quantity: parseTrNumber(editQty),
            avgCost: parseTrNumber(editAvgCost),
            manualPrice: manualVal && manualVal > 0 ? manualVal : null,
          }),
        },
        "Pozisyon güncellenemedi"
      );
      await refreshData(false);
      notify(`${editingAsset.symbol} pozisyon ve ortalama maliyeti güncellendi`);
      setEditingAsset(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Pozisyon güncellenemedi", "error");
    } finally {
      setSavingAsset(false);
    }
  };

  // Add / Edit Institution Modal
  const [instModalOpen, setInstModalOpen] = useState(false);
  const [editingInstId, setEditingInstId] = useState<string | null>(null);
  const [instName, setInstName] = useState("");
  const [instType, setInstType] = useState<InstitutionType>("BANKA");
  const [instColor, setInstColor] = useState("#4338CA");
  const [savingInst, setSavingInst] = useState(false);

  const openNewInstitution = () => {
    setEditingInstId(null);
    setInstName("");
    setInstType("BANKA");
    setInstColor("#4338CA");
    setInstModalOpen(true);
  };

  const openEditInstitution = (inst: { id: string; name: string; type: string; color: string }) => {
    setEditingInstId(inst.id);
    setInstName(inst.name);
    setInstType((inst.type as InstitutionType) || "BANKA");
    setInstColor(inst.color || "#4338CA");
    setInstModalOpen(true);
  };

  const handleDeleteAsset = async (id: string, sym: string) => {
    try {
      await mutateJson(
        `/api/assets?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "Pozisyon silinemedi"
      );
      await refreshData(false);
      notify(`${sym} pozisyonu silindi`);
      setEditingAsset(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Pozisyon silinemedi", "error");
    }
  };

  const totalPortfolio = convertCurrency(data.summary.totalNetWorthTRY, "TRY", currency, usdTry);
  const periodMeta = PORTFOLIO_PERIODS.find((p) => p.id === period) ?? PORTFOLIO_PERIODS[0];

  // Helper: get an asset's return % and TRY delta for the active period (TOPLAM or 1G..1Y)
  const getAssetMetric = (asset: EnrichedAsset) => {
    if (period === "TOPLAM") {
      return { pct: asset.pnlPct, deltaTRY: asset.pnlTRY };
    }
    return {
      pct: asset.periodChanges?.[period] ?? asset.dailyChangePct,
      deltaTRY: asset.periodDeltaTRY?.[period] ?? asset.dailyDeltaTRY,
    };
  };

  // Portfolio-wide period delta & percentage
  const { activePortfolioDeltaTRY, activePortfolioPct } = useMemo(() => {
    if (period === "TOPLAM") {
      return {
        activePortfolioDeltaTRY: data.summary.totalPnLTRY,
        activePortfolioPct: data.summary.totalPnLPct,
      };
    }
    const delta = data.assets.reduce(
      (sum, a) => sum + (a.periodDeltaTRY?.[period] ?? a.dailyDeltaTRY),
      0
    );
    const base = data.summary.totalNetWorthTRY - delta;
    return {
      activePortfolioDeltaTRY: delta,
      activePortfolioPct: base > 0 ? (delta / base) * 100 : 0,
    };
  }, [data.assets, data.summary, period]);

  const activeDeltaDisplay = convertCurrency(activePortfolioDeltaTRY, "TRY", currency, usdTry);

  const topGainer = useMemo(() => {
    const nonCash = data.assets.filter((a) => a.category !== "NAKIT");
    return (
      [...nonCash].sort((a, b) => {
        const aPct = period === "TOPLAM" ? a.pnlPct : a.periodChanges?.[period] ?? a.dailyChangePct;
        const bPct = period === "TOPLAM" ? b.pnlPct : b.periodChanges?.[period] ?? b.dailyChangePct;
        return bPct - aPct;
      })[0] ?? null
    );
  }, [data.assets, period]);

  // Cross-filter assets by both category and institution
  const filteredAssets = useMemo(() => {
    let list = data.assets.filter((a) => {
      if (selectedCategory !== "ALL" && a.category !== selectedCategory) return false;
      if (selectedInstitutionId !== "ALL" && a.institutionId !== selectedInstitutionId) return false;
      return true;
    });

    // Optional symbol consolidation in Category view when the same symbol sits in multiple institutions
    if (axis === "CATEGORY" && consolidateSymbols) {
      const map = new Map<string, EnrichedAsset & { institutionCount: number }>();
      for (const item of list) {
        const key = `${item.category}:${item.symbol}`;
        const existing = map.get(key);
        if (!existing) {
          map.set(key, { ...item, institutionCount: 1 });
        } else {
          const totalQty = existing.quantity + item.quantity;
          const newAvg =
            totalQty > 0
              ? (existing.quantity * existing.avgCost + item.quantity * item.avgCost) / totalQty
              : existing.avgCost;
          const valueTRY = existing.valueTRY + item.valueTRY;
          const costTRY = existing.costTRY + item.costTRY;
          const pnlTRY = valueTRY - costTRY;
          const mergedPeriodDelta = { ...existing.periodDeltaTRY };
          const mergedPeriodPct = { ...existing.periodChanges };
          (["1G", "1H", "1A", "3A", "6A", "1Y"] as HorizonKey[]).forEach((k) => {
            const d = (existing.periodDeltaTRY?.[k] ?? 0) + (item.periodDeltaTRY?.[k] ?? 0);
            mergedPeriodDelta[k] = d;
            const b = valueTRY - d;
            mergedPeriodPct[k] = b > 0 ? (d / b) * 100 : 0;
          });
          map.set(key, {
            ...existing,
            quantity: totalQty,
            avgCost: newAvg,
            nativeValue: existing.nativeValue + item.nativeValue,
            nativeCost: existing.nativeCost + item.nativeCost,
            nativePnL: existing.nativePnL + item.nativePnL,
            valueTRY,
            costTRY,
            pnlTRY,
            pnlPct: costTRY > 0 ? (pnlTRY / costTRY) * 100 : 0,
            periodDeltaTRY: mergedPeriodDelta,
            periodChanges: mergedPeriodPct,
            sharePct: existing.sharePct + item.sharePct,
            institutionName: `${existing.institutionCount + 1} Kurumda Konsolide`,
            institutionCount: existing.institutionCount + 1,
          });
        }
      }
      list = [...map.values()];
    }

    const sorted = [...list].sort((a, b) => {
      const aPct = period === "TOPLAM" ? a.pnlPct : a.periodChanges?.[period] ?? a.dailyChangePct;
      const bPct = period === "TOPLAM" ? b.pnlPct : b.periodChanges?.[period] ?? b.dailyChangePct;
      if (sortMode === "TOP_GAINERS") return bPct - aPct;
      if (sortMode === "TOP_LOSERS") return aPct - bPct;
      return b.valueTRY - a.valueTRY;
    });
    return sorted;
  }, [data.assets, selectedCategory, selectedInstitutionId, axis, consolidateSymbols, sortMode, period]);

  const filteredInstitutions = useMemo(() => {
    return data.institutions
      .map((inst) => {
        const assets = inst.assets
          .filter((a) => selectedCategory === "ALL" || a.category === selectedCategory)
          .sort((a, b) => {
            const aPct = period === "TOPLAM" ? a.pnlPct : a.periodChanges?.[period] ?? a.dailyChangePct;
            const bPct = period === "TOPLAM" ? b.pnlPct : b.periodChanges?.[period] ?? b.dailyChangePct;
            if (sortMode === "TOP_GAINERS") return bPct - aPct;
            if (sortMode === "TOP_LOSERS") return aPct - bPct;
            return b.valueTRY - a.valueTRY;
          });
        const totalValueTRY = assets.reduce((s, x) => s + x.valueTRY, 0);
        const totalCostTRY = assets.reduce((s, x) => s + x.costTRY, 0);
        const pnlTRY =
          period === "TOPLAM"
            ? totalValueTRY - totalCostTRY
            : assets.reduce((s, x) => s + (x.periodDeltaTRY?.[period] ?? x.dailyDeltaTRY), 0);
        const denom = period === "TOPLAM" ? totalCostTRY : totalValueTRY - pnlTRY;
        return {
          ...inst,
          assets,
          totalValueTRY,
          pnlTRY,
          pnlPct: denom > 0 ? (pnlTRY / denom) * 100 : 0,
          sharePct:
            data.summary.totalNetWorthTRY > 0
              ? (totalValueTRY / data.summary.totalNetWorthTRY) * 100
              : 0,
        };
      })
      .filter((inst) => selectedCategory === "ALL" || inst.assets.length > 0);
  }, [data.institutions, data.summary.totalNetWorthTRY, selectedCategory, sortMode, period]);

  const handleSaveInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instName.trim()) return;
    setSavingInst(true);
    try {
      const isEdit = Boolean(editingInstId);
      await mutateJson(
        "/api/institutions",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(isEdit ? { id: editingInstId } : {}),
            name: instName,
            type: instType,
            color: instColor,
          }),
        },
        "Kurum kaydedilemedi"
      );
      await refreshData(false);
      notify(isEdit ? `${instName} kurumu güncellendi` : `${instName} kurum listesine eklendi`);
      setInstName("");
      setEditingInstId(null);
      setInstModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Kurum kaydedilemedi", "error");
    } finally {
      setSavingInst(false);
    }
  };

  const renderAssetRow = (asset: EnrichedAsset, hideInstitution = false) => {
    const metric = getAssetMetric(asset);
    const isPos = metric.deltaTRY >= 0;
    const displayValue = convertCurrency(asset.valueTRY, "TRY", currency, usdTry);
    const displayPnL = convertCurrency(metric.deltaTRY, "TRY", currency, usdTry);

    return (
      <li
        key={asset.id}
        className="editorial-row flex flex-col gap-3 px-2 py-4 sm:px-3 md:grid md:grid-cols-[2.2fr_1fr_1.15fr_1.2fr_1.15fr_auto] md:items-center md:gap-4"
      >
        {/* 1. Symbol + Name + Institution Tag */}
        <div className="flex min-w-0 items-center justify-between gap-3 md:justify-start">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] font-mono-num text-xs font-bold text-white"
              style={{ backgroundColor: asset.institutionColor }}
            >
              {asset.symbol.slice(0, 2)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-[14px] font-bold text-[var(--text)]">
                  {asset.symbol}
                </span>
                <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--muted)]">
                  {CATEGORY_SHORT[asset.category]}
                </span>
              </div>
              <div className="truncate text-xs text-[var(--muted)]">
                {asset.name}
                {!hideInstitution && (
                  <>
                    {" · "}
                    <span className="font-medium text-[var(--text)]/80">
                      {asset.institutionName}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Mobile Right Total + P/L */}
          <div className="text-right md:hidden">
            <AnimatedMoney
              value={displayValue}
              currency={currency}
              className="font-display text-[15px] font-bold text-[var(--text)]"
            />
            <div
              className="mt-0.5 text-xs font-semibold tabular-nums"
              style={{ color: isPos ? "var(--positive)" : "var(--negative)" }}
            >
              {asset.category === "NAKIT"
                ? "Likit Nakit"
                : `${formatPercent(metric.pct)} (${formatMoney(displayPnL, currency, {
                    signed: true,
                    decimals: 0,
                  })})`}
            </div>
          </div>
        </div>

        {/* Mobile Meta Strip */}
        <div className="flex items-center justify-between border-t border-[var(--border)]/60 pt-2.5 text-xs text-[var(--muted)] md:hidden">
          <span className="tabular-nums">
            Adet: <strong className="text-[var(--text)]">{formatQuantity(asset.quantity, asset.category)}</strong>
          </span>
          <span className="tabular-nums">
            Fiyat:{" "}
            <strong className="text-[var(--text)]">
              {formatMoney(asset.livePrice, asset.currency)}
            </strong>
          </span>
          <div className="flex items-center gap-1.5">
            {asset.category !== "NAKIT" && (
              <button
                type="button"
                onClick={() => openAssetEditor(asset)}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)]"
              >
                <Pencil className="h-3 w-3" />
                Düzenle
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openQuickModal({
                  tab: "ALIM_SATIM",
                  prefillSymbol: asset.symbol,
                  prefillCategory: asset.category,
                  prefillInstitutionId: asset.institutionId,
                })
              }
              className="inline-flex min-h-[32px] items-center rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--accent)]"
            >
              + İşlem
            </button>
          </div>
        </div>

        {/* 2. Quantity (Desktop) */}
        <div className="hidden text-right text-[13.5px] tabular-nums text-[var(--text)] md:block">
          {formatQuantity(asset.quantity, asset.category)}
        </div>

        {/* 3. Live Price & Avg Cost (click pencil to edit Avg Cost, Qty, or Manual Price) */}
        <div className="hidden text-right md:block">
          <div className="group inline-flex flex-col items-end">
            <div className="flex items-center gap-1 text-[13.5px] font-semibold tabular-nums text-[var(--text)]">
              {asset.priceSource === "live" && asset.category !== "NAKIT" && (
                <span
                  title="Canlı piyasa fiyatı akıyor"
                  className="h-1.5 w-1.5 rounded-full bg-[var(--positive)]"
                />
              )}
              <span>{formatMoney(asset.livePrice, asset.currency)}</span>
              {asset.category !== "NAKIT" && (
                <button
                  type="button"
                  onClick={() => openAssetEditor(asset)}
                  title="Ortalama maliyet, adet veya fiyatı düzenle"
                  aria-label={`${asset.symbol} ortalama maliyet ve fiyatını düzenle`}
                  className="ghost-pill flex h-7 w-7 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="text-[11px] tabular-nums text-[var(--muted)]">
              Ort: {formatMoney(asset.avgCost, asset.currency)}
              {asset.priceSource === "manual" ? " · Manuel" : ""}
            </div>
          </div>
        </div>

        {/* 4. Native & Global Converted Value */}
        <div className="hidden text-right md:block">
          <AnimatedMoney
            value={displayValue}
            currency={currency}
            className="font-display text-[14.5px] font-bold text-[var(--text)]"
          />
          {asset.currency !== currency && (
            <div className="privacy-value text-[11px] tabular-nums text-[var(--muted)]">
              {formatMoney(asset.nativeValue, asset.currency)}
            </div>
          )}
        </div>

        {/* 5. P/L */}
        <div className="hidden text-right md:block">
          {asset.category === "NAKIT" ? (
            <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)]">
              Pay: {formatPercent(asset.sharePct, false)}
            </span>
          ) : (
            <>
              <span
                className="inline-block rounded-full px-2 py-0.5 text-[11.5px] font-semibold tabular-nums"
                style={{
                  backgroundColor: isPos ? "var(--positive-bg)" : "var(--negative-bg)",
                  color: isPos ? "var(--positive)" : "var(--negative)",
                }}
              >
                {formatPercent(metric.pct)}
              </span>
              <div
                className="privacy-value mt-0.5 text-xs font-medium tabular-nums"
                style={{ color: isPos ? "var(--positive)" : "var(--negative)" }}
              >
                {formatMoney(displayPnL, currency, { signed: true, decimals: 0 })}
              </div>
            </>
          )}
        </div>

        {/* 6. Quick Trade Action */}
        <div className="hidden justify-end md:flex">
          <button
            type="button"
            onClick={() =>
              openQuickModal({
                tab: "ALIM_SATIM",
                prefillSymbol: asset.symbol,
                prefillCategory: asset.category,
                prefillInstitutionId: asset.institutionId,
              })
            }
            className="ghost-pill rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
          >
            + Alım/Satım
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {/* MOBILE AURA BANNER (reflects active horizon: Toplam / 1G / 1H / 1A / 3A / 6A / 1Y!) */}
      <MobileAuraHeader
        title={`Portföyüm · ${data.summary.activeAssetCount} Aktif Varlık`}
        subtitle={`${data.institutions.length} kurumda takip ediliyor`}
        amount={totalPortfolio}
        badgeText={formatDeltaBadge(activePortfolioPct, periodMeta.shortDesc)}
        badgePositive={activePortfolioPct >= 0}
        seed={2.1}
        footer={
          <div className="flex items-center justify-between text-xs text-white/85">
            <span>{periodMeta.label} kazanç</span>
            <span className="font-mono-num font-semibold text-white">
              <AnimatedMoney value={activeDeltaDisplay} currency={currency} signed decimals={0} />
              {topGainer ? (
                <span className="ml-2 text-[#A7F3D0]">
                  · Lider: {topGainer.symbol} ({formatPercent(getAssetMetric(topGainer).pct)})
                </span>
              ) : null}
            </span>
          </div>
        }
      />

      {/* DESKTOP FULL-WIDTH AURA HERO BANNER (semantic <h1> = "Portföyüm", instant arrival) */}
      <section
        className="aura-card mobile-sr-only flex flex-wrap items-center justify-between gap-6 p-6 xl:p-7"
      >
        <AuraCanvas theme={theme} momentum={activePortfolioPct} seed={2.2} />
        <div className="relative z-10">
          <div className="flex items-center gap-2.5">
            <h1 className="font-mono-num text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/85">
              Portföyüm
            </h1>
            <span className="font-mono-num text-[11px] text-white/65">
              · {data.summary.activeAssetCount} AKTİF VARLIK · {data.institutions.length} KURUM
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-3.5">
            <p className="font-display text-[36px] font-bold leading-none tracking-[-0.03em] text-white">
              <AnimatedMoney value={totalPortfolio} currency={currency} />
            </p>
            <span
              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold tabular-nums backdrop-blur-sm"
              style={{
                backgroundColor:
                  activePortfolioPct >= 0
                    ? "rgba(6, 78, 59, 0.55)"
                    : "rgba(136, 19, 55, 0.55)",
                color: activePortfolioPct >= 0 ? "#A7F3D0" : "#FECDD3",
              }}
            >
              {activePortfolioPct >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {formatPercent(activePortfolioPct)} {periodMeta.shortDesc}
            </span>
          </div>
        </div>

        {/* Right Glass Stat Pills (high-contrast backdrop, syncs with active period!) */}
        <div className="relative z-10 flex flex-wrap items-center gap-3">
          {topGainer && (
            <div className="rounded-[14px] bg-black/28 px-4 py-2.5 backdrop-blur-md">
              <div className="text-[11px] text-white/75">
                En Çok Kazandıran ({periodMeta.label})
              </div>
              <div className="mt-0.5 flex items-center gap-2 font-mono-num text-sm font-bold text-white">
                <span>{topGainer.symbol}</span>
                <span className="text-[#A7F3D0]">
                  ({formatPercent(getAssetMetric(topGainer).pct)})
                </span>
              </div>
            </div>
          )}
          <div className="rounded-[14px] bg-black/28 px-4 py-2.5 backdrop-blur-md">
            <div className="text-[11px] text-white/75">
              {period === "TOPLAM" ? "Toplam Kâr / Zarar" : `${periodMeta.label} Fark`}
            </div>
            <div className="mt-0.5 text-sm font-bold text-white">
              <AnimatedMoney value={activeDeltaDisplay} currency={currency} signed />
            </div>
          </div>
        </div>
      </section>

      {/* DUAL-AXIS SWITCHER + PERIOD SELECTOR (Toplam / 1G / 1H / 1A / 3A / 6A / 1Y) + FILTERS */}
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Dual Axis Toggle: Kategoriye Göre | Kuruma Göre */}
          <div
            className="seg-track inline-flex items-center"
            role="group"
            aria-label="Portföy gruplama ekseni"
          >
            <button
              type="button"
              onClick={() => setAxis("CATEGORY")}
              aria-pressed={axis === "CATEGORY"}
              className="seg-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-[13px]"
            >
              <Layers className="h-3.5 w-3.5" />
              Kategoriye Göre
            </button>
            <button
              type="button"
              onClick={() => setAxis("INSTITUTION")}
              aria-pressed={axis === "INSTITUTION"}
              className="seg-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-[13px]"
            >
              <Building2 className="h-3.5 w-3.5" />
              Kuruma Göre
            </button>
          </div>

          {/* Per-Asset Return Horizon Switcher (Desktop & Mobile) */}
          <div
            className="no-scrollbar max-w-full overflow-x-auto pb-0.5"
            role="group"
            aria-label="Hisse getiri vadesi"
          >
            <div className="seg-track inline-flex items-center gap-0.5">
              {PORTFOLIO_PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  aria-pressed={period === p.id}
                  className="seg-btn whitespace-nowrap px-2.5 py-1.5 text-xs"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {axis === "CATEGORY" && (
              <button
                type="button"
                onClick={() => setConsolidateSymbols((v) => !v)}
                aria-pressed={consolidateSymbols}
                className={`ghost-pill rounded-full border px-3 py-1.5 text-xs font-medium ${
                  consolidateSymbols
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                }`}
              >
                {consolidateSymbols ? "Semboller Birleştirildi" : "Aynı Sembolleri Birleştir"}
              </button>
            )}

            <button
              type="button"
              onClick={openNewInstitution}
              className="ghost-pill inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text)]"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
              Kurum Ekle
            </button>
          </div>
        </div>

        {/* Category Filter Tabs + Cross-Filter Institution + Sort Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="no-scrollbar scroll-fade-x flex items-center gap-1.5 overflow-x-auto pb-0.5 pr-6 sm:pr-0"
            role="tablist"
            aria-label="Varlık kategorisi filtreleri"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                  selectedCategory === cat
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm"
                    : "bg-[var(--surface)] text-[var(--muted)] border border-[var(--border)] hover:text-[var(--text)]"
                }`}
              >
                {cat === "ALL" ? "Tümü" : CATEGORY_SHORT[cat]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {axis === "CATEGORY" && (
              <select
                value={selectedInstitutionId}
                onChange={(e) => setSelectedInstitutionId(e.target.value)}
                aria-label="Kuruma göre çapraz filtrele"
                className="bakiye-select rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)]"
              >
                <option value="ALL">Tüm Kurumlar</option>
                {data.institutions.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            )}

            <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1">
              <ArrowUpDown className="ml-2 h-3.5 w-3.5 text-[var(--muted)]" />
              {(
                [
                  { id: "HIGHEST_VALUE", label: "Tutar" },
                  { id: "TOP_GAINERS", label: "En Çok Kazandıran" },
                  { id: "TOP_LOSERS", label: "Kaybettiren" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSortMode(s.id)}
                  className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                    sortMode === s.id
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* VIEW 1: CATEGORY HAIRLINE TABLE */}
      {axis === "CATEGORY" ? (
        <section aria-label="Varlık listesi" className="pt-1">
          <div className="hidden grid-cols-[2.2fr_1fr_1.15fr_1.2fr_1.15fr_auto] items-center gap-4 border-b border-[var(--border-strong)] px-3 pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)] md:grid">
            <span>Varlık & Kurum</span>
            <span className="text-right">Adet / Pay</span>
            <span className="text-right">Canlı Fiyat / Ort.</span>
            <span className="text-right">Toplam Değer</span>
            <span className="text-right">
              {period === "TOPLAM" ? "Kâr / Zarar" : `${periodMeta.label} Getiri`}
            </span>
            <span className="text-right">İşlem</span>
          </div>

          {filteredAssets.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[var(--muted)]">Seçili filtrede varlık bulunamadı.</p>
              <button
                type="button"
                onClick={() => openQuickModal({ tab: "ALIM_SATIM" })}
                className="bakiye-cta mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                İlk Varlığını Ekle
              </button>
            </div>
          ) : (
            <ul className="editorial-list" role="list">
              {filteredAssets.map((asset) => renderAssetRow(asset))}
            </ul>
          )}
        </section>
      ) : (
        /* VIEW 2: INSTITUTION GROUPED EXPANDABLE VIEW */
        <section aria-label="Kurum bazlı portföy" className="space-y-4">
          {filteredInstitutions.map((inst) => {
            const isOpen = expandedInstIds[inst.id] ?? true;
            const instVal = convertCurrency(inst.totalValueTRY, "TRY", currency, usdTry);
            const instPnL = convertCurrency(inst.pnlTRY, "TRY", currency, usdTry);
            const pos = inst.pnlTRY >= 0;

            return (
              <div key={inst.id} className="border-b border-[var(--border-strong)] pb-4">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedInstIds((prev) => ({ ...prev, [inst.id]: !isOpen }))
                  }
                  aria-expanded={isOpen}
                  className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface)] px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-hover)]"
                >
                  <div className="flex items-center gap-3">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-[var(--muted)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--muted)]" />
                    )}
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-[12px] text-xs font-bold text-white"
                      style={{ backgroundColor: inst.color }}
                    >
                      {inst.shortCode}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-[15px] font-bold text-[var(--text)]">
                          {inst.name}
                        </span>
                        <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--muted)]">
                          {INSTITUTION_TYPE_LABELS[inst.type as InstitutionType] ?? inst.type}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--muted)]">
                        {inst.assets.length} varlık · Portföy payı:{" "}
                        <strong className="tabular-nums text-[var(--text)]">
                          {formatPercent(inst.sharePct, false)}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 text-right">
                    <div>
                      <AnimatedMoney
                        value={instVal}
                        currency={currency}
                        className="font-display text-base font-bold text-[var(--text)]"
                      />
                      <div
                        className="privacy-value text-xs font-semibold tabular-nums"
                        style={{ color: pos ? "var(--positive)" : "var(--negative)" }}
                      >
                        {formatMoney(instPnL, currency, { signed: true, decimals: 0 })} (
                        {formatPercent(inst.pnlPct)})
                      </div>
                    </div>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditInstitution(inst);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          e.stopPropagation();
                          openEditInstitution(inst);
                        }
                      }}
                      aria-label={`${inst.name} kurumunu düzenle`}
                      title="Kurumu düzenle"
                      className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>

                {isOpen && inst.assets.length > 0 && (
                  <div className="mt-2.5 pl-2 sm:pl-4">
                    <div className="hidden grid-cols-[2.2fr_1fr_1.15fr_1.2fr_1.15fr_auto] items-center gap-4 border-b border-[var(--border)] px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--muted)] md:grid">
                      <span>Varlık</span>
                      <span className="text-right">Adet / Pay</span>
                      <span className="text-right">Canlı Fiyat / Ort.</span>
                      <span className="text-right">Toplam Değer</span>
                      <span className="text-right">
              {period === "TOPLAM" ? "Kâr / Zarar" : `${periodMeta.label} Getiri`}
            </span>
                      <span className="text-right">İşlem</span>
                    </div>
                    <ul className="editorial-list" role="list">
                      {inst.assets.map((asset) => renderAssetRow(asset, true))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* MOBILE BOTTOM QUICK TRADE CTA */}
      <div className="pt-2 lg:hidden">
        <button
          type="button"
          onClick={() => openQuickModal({ tab: "ALIM_SATIM" })}
          className="bakiye-cta flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" />
          Alım / Satım Ekle
        </button>
      </div>

      {/* EDIT POSITION / AVERAGE COST MODAL (ModalFrame with Lenis-free smooth scroll) */}
      <ModalFrame
        open={Boolean(editingAsset)}
        onClose={() => setEditingAsset(null)}
        titleId="edit-asset-title"
        maxWidthClass="max-w-[440px]"
        title={editingAsset ? `${editingAsset.symbol} Pozisyonunu Düzenle` : ""}
        subtitle={
          editingAsset ? `${editingAsset.name} · ${editingAsset.institutionName}` : undefined
        }
      >
        {editingAsset && (
          <form onSubmit={handleSaveAssetEdit} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Toplam Adet / Pay
                </span>
                <input
                  required
                  type="number"
                  step="any"
                  min="0"
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--accent)]">
                  Ortalama Maliyet ({editingAsset.currency === "USD" ? "$" : "₺"})
                </span>
                <input
                  required
                  type="number"
                  step="any"
                  min="0.0001"
                  value={editAvgCost}
                  onChange={(e) => setEditAvgCost(e.target.value)}
                  className="w-full rounded-xl border border-[var(--accent)]/60 bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 flex items-center justify-between text-xs font-medium text-[var(--muted)]">
                <span>Manuel Fiyat (Opsiyonel · boş bırakılırsa canlı akar)</span>
                {editManualPrice && (
                  <button
                    type="button"
                    onClick={() => setEditManualPrice("")}
                    className="font-semibold text-[var(--accent)] hover:underline"
                  >
                    Canlı fiyata dön
                  </button>
                )}
              </span>
              <input
                type="number"
                step="any"
                min="0"
                value={editManualPrice}
                onChange={(e) => setEditManualPrice(e.target.value)}
                placeholder={`Otomatik canlı: ${formatMoney(editingAsset.livePrice, editingAsset.currency)}`}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
              />
            </label>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDeleteAsset(editingAsset.id, editingAsset.symbol)}
                className="ghost-pill inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-[var(--negative)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Pozisyonu Sil
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAsset(null)}
                  className="ghost-pill rounded-full px-4 py-2 text-sm text-[var(--muted)]"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={savingAsset}
                  className="bakiye-cta rounded-full px-5 py-2 text-sm font-semibold"
                >
                  {savingAsset ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}
                </button>
              </div>
            </div>
          </form>
        )}
      </ModalFrame>

      {/* ADD / EDIT INSTITUTION MODAL (ModalFrame) */}
      <ModalFrame
        open={instModalOpen}
        onClose={() => setInstModalOpen(false)}
        titleId="add-inst-title"
        maxWidthClass="max-w-[420px]"
        title={editingInstId ? "Kurum Bilgilerini Düzenle" : "Yeni Kurum / Hesap Ekle"}
      >
        <form onSubmit={handleSaveInstitution} className="space-y-3.5">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Kurum Adı</span>
            <input
              required
              value={instName}
              onChange={(e) => setInstName(e.target.value)}
              placeholder="Örn. Yapı Kredi, Paribu, Ledger Cüzdan"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Kurum Türü</span>
            <select
              value={instType}
              onChange={(e) => setInstType(e.target.value as InstitutionType)}
              className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
            >
              <option value="BANKA">Banka</option>
              <option value="ARACI_KURUM">Aracı Kurum</option>
              <option value="KRIPTO_BORSA">Kripto Borsası</option>
              <option value="CUZDAN">Soğuk Cüzdan</option>
              <option value="NAKIT">Nakit Kasa</option>
            </select>
          </label>
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--muted)]">Rozet Rengi</span>
            <div className="flex gap-2">
              {["#4338CA", "#1D4ED8", "#03664A", "#9A3F06", "#7C3AED", "#BE123C"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setInstColor(c)}
                  aria-label={`Renk ${c}`}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    instColor === c ? "scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInstModalOpen(false)}
              className="ghost-pill rounded-full px-4 py-2 text-sm text-[var(--muted)]"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={savingInst}
              className="bakiye-cta rounded-full px-5 py-2 text-sm font-semibold"
            >
              {savingInst ? "Kaydediliyor..." : editingInstId ? "Kurumu Güncelle" : "Kurumu Kaydet"}
            </button>
          </div>
        </form>
      </ModalFrame>
    </div>
  );
}
