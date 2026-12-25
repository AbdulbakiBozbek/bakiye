"use client";

import { useState } from "react";
import {
  CreditCard,
  CalendarClock,
  ArrowDownLeft,
  Plus,
  CheckCircle2,
  RotateCcw,
  Pencil,
  Trash2,
  Wallet,
  Check,
} from "lucide-react";
import { useBakiye } from "../BakiyeProvider";
import { AuraCanvas } from "../AuraCanvas";
import { AnimatedMoney } from "../AnimatedMoney";
import { BentoSpotlightCard } from "../BentoSpotlightCard";
import { MobileAuraHeader } from "../MobileAuraHeader";
import { CategoryPicker } from "../CategoryPicker";
import { ModalFrame } from "../ModalFrame";
import { SpendingTracker } from "../SpendingTracker";
import { convertCurrency, formatMoney, formatPercent, type CurrencyCode } from "@/lib/format";
import { mutateJson, parseTrNumber } from "@/lib/client-api";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INSTALLMENT_CATEGORIES,
  buildMonthYearOptions,
  calculateEndMonthTR,
} from "@/lib/months";

type MobileTab = "HARCAMA" | "TAKSIT" | "SABIT" | "GELIR";
type CardEditorKind = "NAKIT" | "GELIR" | "GIDER" | "TAKSIT" | null;
const MONTH_OPTIONS = buildMonthYearOptions(2024, 2030);

export function BudgetView() {
  const { data, currency, theme, openQuickModal, refreshData, notify } = useBakiye();
  const usdTry = data.market.usdTry;
  const { budget } = data;

  const [mobileTab, setMobileTab] = useState<MobileTab>("HARCAMA");

  // Clickable KPI card quick-editor state
  const [cardEditor, setCardEditor] = useState<CardEditorKind>(null);
  const [cashDrafts, setCashDrafts] = useState<Record<string, string>>({});
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [newCashInstId, setNewCashInstId] = useState("");
  const [newCashName, setNewCashName] = useState("Vadesiz TL Nakit");
  const [newCashCurrency, setNewCashCurrency] = useState<CurrencyCode>("TRY");
  const [newCashAmount, setNewCashAmount] = useState("");
  const [savingNewCash, setSavingNewCash] = useState(false);

  // Budget Item Create/Edit modal state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [itemType, setItemType] = useState<"GELIR" | "SABIT_GIDER" | "PLANLI_GIDER">("SABIT_GIDER");
  const [itemTitle, setItemTitle] = useState("");
  const [itemCategory, setItemCategory] = useState("Barınma");
  const [itemAmount, setItemAmount] = useState("");
  const [itemCurrency, setItemCurrency] = useState<CurrencyCode>("TRY");
  const [itemDay, setItemDay] = useState("5");
  const [itemDue, setItemDue] = useState("Ocak 2027");
  const [saving, setSaving] = useState(false);

  // Installment Edit modal state
  const [editingInstId, setEditingInstId] = useState<string | null>(null);
  const [instTitle, setInstTitle] = useState("");
  const [instCategory, setInstCategory] = useState("Teknoloji");
  const [instTotalAmount, setInstTotalAmount] = useState("");
  const [instCurrency, setInstCurrency] = useState<CurrencyCode>("TRY");
  const [instTotalCount, setInstTotalCount] = useState("12");
  const [instPaidCount, setInstPaidCount] = useState("0");
  const [instStartMonth, setInstStartMonth] = useState("Eyl 2026");
  const [instEndMonth, setInstEndMonth] = useState("Ağu 2027");
  const [instInstitutionId, setInstInstitutionId] = useState("");
  const [savingInst, setSavingInst] = useState(false);

  const liquidCash = convertCurrency(data.summary.freeCashTRY, "TRY", currency, usdTry);
  const freeCash = convertCurrency(budget.remainingFreeCashTRY, "TRY", currency, usdTry);
  const monthlyIncome = convertCurrency(budget.monthlyIncomeTRY, "TRY", currency, usdTry);
  const fixedExpenses = convertCurrency(budget.fixedExpensesTRY, "TRY", currency, usdTry);
  const monthlyInst = convertCurrency(budget.monthlyInstallmentsTRY, "TRY", currency, usdTry);
  const remainingDebt = convertCurrency(budget.totalRemainingDebtTRY, "TRY", currency, usdTry);

  const cashAssets = data.assets.filter((a) => a.category === "NAKIT");
  const incomes = budget.items.filter((i) => i.type === "GELIR");
  const fixedAndPlanned = budget.items.filter((i) => i.type !== "GELIR");

  const openCardEditor = (kind: Exclude<CardEditorKind, null>) => {
    if (kind === "NAKIT") {
      const next: Record<string, string> = {};
      for (const c of cashAssets) {
        next[c.id] = String(c.quantity);
      }
      setCashDrafts(next);
      setNewCashInstId(data.institutions[0]?.id || "");
      setNewCashName("Vadesiz TL Nakit");
      setNewCashCurrency("TRY");
      setNewCashAmount("");
    } else if (kind === "GELIR" || kind === "GIDER") {
      const next: Record<string, string> = {};
      for (const item of budget.items) {
        next[item.id] = String(item.amount);
      }
      setBudgetDrafts(next);
    }
    setCardEditor(kind);
  };

  const handleSaveCashRow = async (assetId: string, label: string) => {
    const val = parseTrNumber(cashDrafts[assetId]);
    if (!Number.isFinite(val) || val < 0) {
      notify("Lütfen geçerli bir nakit tutarı girin", "error");
      return;
    }
    setSavingRowId(assetId);
    try {
      await mutateJson(
        "/api/assets",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: assetId, quantity: val }),
        },
        "Nakit miktarı güncellenemedi"
      );
      await refreshData(false);
      notify(`${label} nakit bakiyesi güncellendi`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Nakit miktarı güncellenemedi", "error");
    } finally {
      setSavingRowId(null);
    }
  };

  const handleAddCashAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseTrNumber(newCashAmount);
    const instId = newCashInstId || data.institutions[0]?.id;
    if (!instId || !Number.isFinite(val) || val < 0) {
      notify("Lütfen kurum ve geçerli bir tutar girin", "error");
      return;
    }
    setSavingNewCash(true);
    try {
      await mutateJson(
        "/api/assets",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            institutionId: instId,
            name: newCashName.trim() || (newCashCurrency === "USD" ? "Vadesiz USD Nakit" : "Vadesiz TL Nakit"),
            currency: newCashCurrency,
            quantity: val,
          }),
        },
        "Nakit hesabı eklenemedi"
      );
      await refreshData(false);
      setNewCashAmount("");
      notify("Nakit hesabı güncellendi");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Nakit hesabı eklenemedi", "error");
    } finally {
      setSavingNewCash(false);
    }
  };

  const handleQuickSaveBudgetAmount = async (id: string, title: string) => {
    const val = parseTrNumber(budgetDrafts[id]);
    if (!Number.isFinite(val) || val <= 0) {
      notify("Lütfen 0'dan büyük geçerli bir tutar girin", "error");
      return;
    }
    setSavingRowId(id);
    try {
      await mutateJson(
        "/api/budget",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, amount: val }),
        },
        "Tutar güncellenemedi"
      );
      await refreshData(false);
      notify(`${title} tutarı güncellendi`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Tutar güncellenemedi", "error");
    } finally {
      setSavingRowId(null);
    }
  };

  const openNewBudgetModal = (type: "GELIR" | "SABIT_GIDER" | "PLANLI_GIDER") => {
    setEditingBudgetId(null);
    setItemType(type);
    setItemTitle("");
    setItemCategory(type === "GELIR" ? "Maaş" : "Barınma");
    setItemAmount("");
    setItemCurrency("TRY");
    setItemDay("5");
    setItemDue("Ocak 2027");
    setItemModalOpen(true);
  };

  const openEditBudgetModal = (item: (typeof budget.items)[number]) => {
    setEditingBudgetId(item.id);
    setItemType(item.type);
    setItemTitle(item.title);
    setItemCategory(item.category);
    setItemAmount(String(item.amount));
    setItemCurrency(item.currency);
    setItemDay(String(item.dayOfMonth ?? 5));
    setItemDue(item.dueDateLabel || "Ocak 2027");
    setItemModalOpen(true);
  };

  const openEditInstallmentModal = (inst: (typeof budget.installments)[number]) => {
    setEditingInstId(inst.id);
    setInstTitle(inst.title);
    setInstCategory(inst.category);
    setInstTotalAmount(String(inst.totalAmount));
    setInstCurrency(inst.currency);
    setInstTotalCount(String(inst.totalCount));
    setInstPaidCount(String(inst.paidCount));
    setInstStartMonth(inst.startMonthLabel);
    setInstEndMonth(inst.endMonthLabel);
    setInstInstitutionId(inst.institutionId || "");
  };

  const handleInstallmentAction = async (
    id: string,
    title: string,
    action: "pay" | "undo"
  ) => {
    try {
      await mutateJson(
        "/api/installments",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, action }),
        },
        "Taksit güncellenemedi"
      );
      await refreshData(false);
      notify(
        action === "pay"
          ? `${title} için 1 taksit ödendi olarak işlendi`
          : `${title} için son taksit ödemesi geri alındı`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Taksit güncellenemedi", "error");
    }
  };

  const handleSaveInstallmentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstId) return;
    setSavingInst(true);
    try {
      const totalAmt = parseTrNumber(instTotalAmount);
      const totalCnt = Math.max(1, Math.round(parseTrNumber(instTotalCount) || 1));
      const monthly = Math.round((totalAmt / totalCnt) * 100) / 100;
      await mutateJson(
        "/api/installments",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingInstId,
            title: instTitle,
            category: instCategory,
            totalAmount: totalAmt,
            monthlyAmount: monthly,
            currency: instCurrency,
            totalCount: totalCnt,
            paidCount: Math.max(0, Math.round(parseTrNumber(instPaidCount) || 0)),
            startMonthLabel: instStartMonth,
            endMonthLabel: instEndMonth,
            institutionId: instInstitutionId || null,
          }),
        },
        "Taksit güncellenemedi"
      );
      await refreshData(false);
      notify(`${instTitle} taksit planı güncellendi`);
      setEditingInstId(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Taksit güncellenemedi", "error");
    } finally {
      setSavingInst(false);
    }
  };

  const handleDeleteInstallment = async (id: string) => {
    try {
      await mutateJson(
        `/api/installments?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "Taksit silinemedi"
      );
      await refreshData(false);
      notify("Taksit kaydı silindi");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Silinemedi", "error");
    }
  };

  const handleDeleteBudgetItem = async (id: string) => {
    try {
      await mutateJson(
        `/api/budget?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "Bütçe kalemi silinemedi"
      );
      await refreshData(false);
      notify("Bütçe kalemi silindi");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Silinemedi", "error");
    }
  };

  const handleSaveBudgetItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = Boolean(editingBudgetId);
      await mutateJson(
        "/api/budget",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(isEdit ? { id: editingBudgetId } : {}),
            type: itemType,
            title: itemTitle,
            category: itemCategory,
            amount: parseTrNumber(itemAmount),
            currency: itemCurrency,
            dueDateLabel: itemType === "PLANLI_GIDER" ? itemDue : null,
            dayOfMonth: itemType !== "PLANLI_GIDER" ? Math.round(parseTrNumber(itemDay) || 5) : null,
          }),
        },
        "Bütçe kalemi kaydedilemedi"
      );
      await refreshData(false);
      notify(isEdit ? `${itemTitle} güncellendi` : `${itemTitle} bütçeye eklendi`);
      setItemTitle("");
      setItemAmount("");
      setEditingBudgetId(null);
      setItemModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Bütçe kalemi kaydedilemedi", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* MOBILE AURA HEADER */}
      <MobileAuraHeader
        title="Bu Ay Kalan Serbest Nakit"
        subtitle="Aylık gelir ve yükümlülük dengesi"
        amount={freeCash}
        badgeText={`${formatPercent(budget.savingsRatePct, false)} kaldı`}
        badgePositive={budget.remainingFreeCashTRY >= 0}
        seed={3.1}
        footer={
          <div className="flex items-center justify-between gap-2 text-xs text-white/85">
            <div>
              <span className="block text-[10.5px] text-white/65">Mevcut Nakit</span>
              <AnimatedMoney value={liquidCash} currency={currency} decimals={0} className="font-semibold text-white" />
            </div>
            <button
              type="button"
              onClick={() => openCardEditor("NAKIT")}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-white/18 px-3 py-1.5 text-[11.5px] font-semibold text-white active:scale-[0.98]"
            >
              <Pencil className="h-3 w-3" />
              Nakdi Düzenle
            </button>
          </div>
        }
      />

      {/* MOBILE CLICKABLE 2x2 KPI QUICK-EDIT GRID */}
      <section aria-label="Hızlı düzenleme kartları" className="grid grid-cols-2 gap-2.5 lg:hidden">
        <button
          type="button"
          onClick={() => openCardEditor("NAKIT")}
          className="flex min-h-[82px] flex-col justify-between rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-xs transition-transform active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1 text-[11.5px] font-medium text-[var(--muted)]">
            <span className="truncate">Mevcut Nakit</span>
            <Pencil className="h-3 w-3 shrink-0 text-[var(--accent)]" />
          </div>
          <AnimatedMoney
            value={liquidCash}
            currency={currency}
            decimals={0}
            className="mt-2 font-display text-[17px] font-bold text-[var(--text)]"
          />
        </button>

        <button
          type="button"
          onClick={() => openCardEditor("GELIR")}
          className="flex min-h-[82px] flex-col justify-between rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-xs transition-transform active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1 text-[11.5px] font-medium text-[var(--muted)]">
            <span className="truncate">Aylık Gelir</span>
            <Pencil className="h-3 w-3 shrink-0 text-[var(--positive)]" />
          </div>
          <AnimatedMoney
            value={monthlyIncome}
            currency={currency}
            decimals={0}
            className="mt-2 font-display text-[17px] font-bold text-[var(--text)]"
          />
        </button>

        <button
          type="button"
          onClick={() => openCardEditor("GIDER")}
          className="flex min-h-[82px] flex-col justify-between rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-xs transition-transform active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1 text-[11.5px] font-medium text-[var(--muted)]">
            <span className="truncate">Sabit Gider</span>
            <Pencil className="h-3 w-3 shrink-0 text-[var(--accent)]" />
          </div>
          <AnimatedMoney
            value={fixedExpenses}
            currency={currency}
            decimals={0}
            className="mt-2 font-display text-[17px] font-bold text-[var(--text)]"
          />
        </button>

        <button
          type="button"
          onClick={() => openCardEditor("TAKSIT")}
          className="flex min-h-[82px] flex-col justify-between rounded-[18px] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-xs transition-transform active:scale-[0.98]"
        >
          <div className="flex items-center justify-between gap-1 text-[11.5px] font-medium text-[var(--muted)]">
            <span className="truncate">Aylık Taksit</span>
            <Pencil className="h-3 w-3 shrink-0 text-[var(--warning)]" />
          </div>
          <AnimatedMoney
            value={monthlyInst}
            currency={currency}
            decimals={0}
            className="mt-2 font-display text-[17px] font-bold text-[var(--text)]"
          />
        </button>
      </section>

      {/* DESKTOP HEADER (single <h1> on page; clean 24px breathing room above KPIs) */}
      <div
        data-reveal
        data-intro
        className="mobile-sr-only flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            NAKİT AKIŞI · AYLIK DENGE
          </p>
          <h1 className="mt-1 font-display text-[28px] font-bold tracking-[-0.03em] text-[var(--text)]">
            Bütçe & Taksitler
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openNewBudgetModal("SABIT_GIDER")}
            className="ghost-pill inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
            Gelir / Sabit Gider Ekle
          </button>
          <button
            type="button"
            onClick={() => openQuickModal({ tab: "TAKSIT" })}
            data-fill
            className="bakiye-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <span className="cta-fill" aria-hidden="true" />
            <Plus className="h-3.5 w-3.5" />
            Yeni Taksit
          </button>
        </div>
      </div>

      {/* DESKTOP 4 CLICKABLE KPI CARDS */}
      <section
        aria-label="Bütçe özeti"
        className="hidden gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-[1.26fr_1fr_1fr_1fr]"
      >
        <article
          role="button"
          tabIndex={0}
          aria-label="Mevcut nakit miktarını düzenle"
          onClick={() => openCardEditor("NAKIT")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openCardEditor("NAKIT");
            }
          }}
          className="aura-card group flex cursor-pointer flex-col justify-between p-5 transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <AuraCanvas theme={theme} momentum={budget.remainingFreeCashTRY} seed={3.3} />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-white/85">Mevcut Nakit</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors group-hover:bg-white/28">
              <Pencil className="h-3 w-3" />
              Düzenle
            </span>
          </div>
          <div className="relative z-10 mt-5">
            <AnimatedMoney
              value={liquidCash}
              currency={currency}
              className="font-display text-[clamp(1.4rem,1.8vw,1.85rem)] font-bold leading-none text-white"
            />
            <p className="mt-2.5 text-xs text-white/80">
              Bu ay serbest:{" "}
              <AnimatedMoney value={freeCash} currency={currency} decimals={0} signed className="font-semibold text-white" />
              {" · "}
              {formatPercent(budget.savingsRatePct, false)} oran
            </p>
          </div>
        </article>

        <BentoSpotlightCard
          role="button"
          tabIndex={0}
          aria-label="Aylık gelirleri düzenle"
          onClick={() => openCardEditor("GELIR")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openCardEditor("GELIR");
            }
          }}
          className="group flex cursor-pointer flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--muted)]">Aylık Gelirler</span>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
            >
              {incomes.length} kaynak
              <Pencil className="h-3 w-3 opacity-75 transition-opacity group-hover:opacity-100" />
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={monthlyIncome}
              currency={currency}
              className="font-display text-[clamp(1.3rem,1.6vw,1.65rem)] font-bold leading-none text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Düzenlemek için karta tıklayın
            </p>
          </div>
        </BentoSpotlightCard>

        <BentoSpotlightCard
          role="button"
          tabIndex={0}
          aria-label="Sabit giderleri düzenle"
          onClick={() => openCardEditor("GIDER")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openCardEditor("GIDER");
            }
          }}
          className="group flex cursor-pointer flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--muted)]">Sabit Giderler</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--muted)] group-hover:text-[var(--accent)]">
              Tekrarlayan
              <Pencil className="h-3 w-3 opacity-75 transition-opacity group-hover:opacity-100" />
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={fixedExpenses}
              currency={currency}
              className="font-display text-[clamp(1.3rem,1.6vw,1.65rem)] font-bold leading-none text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Kira, market, fatura · Tıkla düzenle
            </p>
          </div>
        </BentoSpotlightCard>

        <BentoSpotlightCard
          role="button"
          tabIndex={0}
          aria-label="Aylık taksitleri yönet"
          onClick={() => openCardEditor("TAKSIT")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openCardEditor("TAKSIT");
            }
          }}
          className="group flex cursor-pointer flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--muted)]">Aylık Taksit Yükü</span>
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning)" }}
            >
              {budget.activeInstallmentCount} aktif
              <Pencil className="h-3 w-3 opacity-75 transition-opacity group-hover:opacity-100" />
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={monthlyInst}
              currency={currency}
              className="font-display text-[clamp(1.3rem,1.6vw,1.65rem)] font-bold leading-none text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Kalan borç:{" "}
              <AnimatedMoney value={remainingDebt} currency={currency} decimals={0} className="font-semibold text-[var(--text)]" />
              {" · Tıkla yönet"}
            </p>
          </div>
        </BentoSpotlightCard>
      </section>

      {/* MOBILE SEGMENTED SWITCHER (Harcamalar default + Taksitler / Sabit / Gelir) */}
      <div className="seg-track grid grid-cols-4 gap-1 lg:hidden" role="tablist">
        {(
          [
            { id: "HARCAMA", label: "Harcama" },
            { id: "TAKSIT", label: "Taksit" },
            { id: "SABIT", label: "Sabit" },
            { id: "GELIR", label: "Gelir" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={mobileTab === t.id}
            data-active={mobileTab === t.id}
            onClick={() => setMobileTab(t.id)}
            className="seg-btn py-2 text-xs"
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION 0: HARCAMA TAKİBİ & HIZLI GİDER EKLE (Günlük / Haftalık / Aylık [varsayılan] / Yıllık + Düz/Kategorili) */}
      <div className={mobileTab === "HARCAMA" ? "block" : "hidden lg:block"}>
        <SpendingTracker />
      </div>

      {/* SECTION 1: AKTİF TAKSİTLER (Paid, Remaining, Total + Start→End + Pay/Undo/Edit/Delete!) */}
      <section
        aria-label="Aktif taksitler"
        className={mobileTab === "TAKSIT" ? "block" : "hidden lg:block"}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-strong)] pb-3">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
              Aktif Taksitler
            </h2>
            <p className="text-xs text-[var(--muted)]">
              Ödeme işleyin, yanlışlıkla yapılan ödemeyi geri alın veya planı düzenleyin
            </p>
          </div>
          <button
            type="button"
            onClick={() => openQuickModal({ tab: "TAKSIT" })}
            className="ghost-pill inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
          >
            <Plus className="h-3.5 w-3.5" />
            Taksit Ekle
          </button>
        </div>

        <ul className="editorial-list" role="list">
          {budget.installments.map((inst) => {
            const pct = inst.totalCount > 0 ? (inst.paidCount / inst.totalCount) * 100 : 100;
            const monthlyVal = convertCurrency(inst.monthlyAmountTRY, "TRY", currency, usdTry);
            const paidVal = convertCurrency(inst.paidAmountTRY, "TRY", currency, usdTry);
            const remVal = convertCurrency(inst.remainingAmountTRY, "TRY", currency, usdTry);
            const totalVal = convertCurrency(inst.totalAmountTRY, "TRY", currency, usdTry);

            return (
              <li
                key={inst.id}
                className="editorial-row flex flex-col gap-3.5 px-2 py-4 sm:px-3 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <div
                    className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]"
                    style={{ backgroundColor: "var(--warning-bg)", color: "var(--warning)" }}
                  >
                    <CreditCard className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-[14.5px] font-semibold text-[var(--text)]">
                        {inst.title}
                      </span>
                      <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono-num text-[11.5px] font-bold text-[var(--accent)]">
                        {inst.paidCount}/{inst.totalCount}
                      </span>
                      <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--muted)]">
                        {inst.category}
                      </span>
                      {inst.currency === "USD" && (
                        <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 font-mono-num text-[10.5px] font-semibold text-[var(--text)]">
                          $ USD
                        </span>
                      )}
                      {!inst.isActive && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
                        >
                          Tamamlandı
                        </span>
                      )}
                    </div>

                    {/* Start → End + Paid / Remaining / Total Breakdown */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                      <span className="font-medium text-[var(--text)]/80">
                        {inst.startMonthLabel} → {inst.endMonthLabel}
                      </span>
                      <span className="privacy-value tabular-nums">
                        Ödenen:{" "}
                        <strong className="text-[var(--positive)]">
                          {formatMoney(paidVal, currency, { decimals: 0 })}
                        </strong>
                      </span>
                      <span className="privacy-value tabular-nums">
                        Kalan:{" "}
                        <strong className="text-[var(--text)]">
                          {formatMoney(remVal, currency, { decimals: 0 })}
                        </strong>
                      </span>
                      <span className="privacy-value tabular-nums">
                        Toplam:{" "}
                        <strong className="text-[var(--text)]">
                          {formatMoney(totalVal, currency, { decimals: 0 })}
                        </strong>
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 max-w-md overflow-hidden rounded-full bg-[var(--surface-2)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Monthly Amount + Pay / Undo / Edit / Delete Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 lg:justify-end">
                  <div className="text-left lg:mr-2 lg:text-right">
                    <AnimatedMoney
                      value={monthlyVal}
                      currency={currency}
                      decimals={0}
                      className="font-display text-[15px] font-bold text-[var(--text)]"
                    />
                    <span className="ml-1 text-xs text-[var(--muted)]">/ ay</span>
                    {inst.currency !== currency && (
                      <div className="privacy-value text-[11px] tabular-nums text-[var(--muted)]">
                        {formatMoney(inst.monthlyAmount, inst.currency)} / ay
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {inst.paidCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleInstallmentAction(inst.id, inst.title, "undo")}
                        title="Son taksit ödemesini geri al"
                        className="ghost-pill inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--muted)]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Geri Al</span>
                      </button>
                    )}
                    {inst.isActive && (
                      <button
                        type="button"
                        onClick={() => handleInstallmentAction(inst.id, inst.title, "pay")}
                        className="ghost-pill inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--positive)]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Öde</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditInstallmentModal(inst)}
                      aria-label={`${inst.title} taksitini düzenle`}
                      title="Taksiti düzenle"
                      className="ghost-pill flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteInstallment(inst.id)}
                      aria-label={`${inst.title} taksitini sil`}
                      title="Taksiti sil"
                      className="ghost-pill flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--negative)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* SECTION 2 & 3: SABİT & PLANLI GİDERLER + GELİRLER (Each row has Edit + Delete!) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section
          aria-label="Sabit ve planlı giderler"
          className={`lg:col-span-7 ${mobileTab === "SABIT" ? "block" : "hidden lg:block"}`}
        >
          <div className="flex items-center justify-between border-b border-[var(--border-strong)] pb-3">
            <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
              Sabit & Planlı Giderler
            </h2>
            <button
              type="button"
              onClick={() => openNewBudgetModal("SABIT_GIDER")}
              className="ghost-pill inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Gider Ekle
            </button>
          </div>

          <ul className="editorial-list" role="list">
            {fixedAndPlanned.map((item) => {
              const val = convertCurrency(item.amountTRY, "TRY", currency, usdTry);
              const isPlanned = item.type === "PLANLI_GIDER";
              return (
                <li
                  key={item.id}
                  className="editorial-row flex items-center justify-between gap-3 px-2 py-3.5 sm:px-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                      style={{
                        backgroundColor: isPlanned ? "var(--accent-soft)" : "var(--surface-2)",
                        color: isPlanned ? "var(--accent)" : "var(--muted)",
                      }}
                    >
                      <CalendarClock className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[14px] font-semibold text-[var(--text)]">
                          {item.title}
                        </span>
                        {isPlanned && (
                          <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent)]">
                            Planlı · {item.dueDateLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--muted)]">
                        {item.category}
                        {!isPlanned && item.dayOfMonth ? ` · Her ayın ${item.dayOfMonth}. günü` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="mr-1 text-right">
                      <AnimatedMoney
                        value={val}
                        currency={currency}
                        decimals={0}
                        className="text-[14px] font-bold text-[var(--text)]"
                      />
                      {item.currency !== currency && (
                        <div className="privacy-value text-[10.5px] tabular-nums text-[var(--muted)]">
                          {formatMoney(item.amount, item.currency, { decimals: 0 })}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditBudgetModal(item)}
                      aria-label={`${item.title} giderini düzenle`}
                      title="Düzenle"
                      className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBudgetItem(item.id)}
                      aria-label={`${item.title} kalemini sil`}
                      title="Sil"
                      className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--negative)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-label="Aylık gelirler"
          className={`lg:col-span-5 ${mobileTab === "GELIR" ? "block" : "hidden lg:block"}`}
        >
          <div className="flex items-center justify-between border-b border-[var(--border-strong)] pb-3">
            <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
              Aylık Gelirler
            </h2>
            <button
              type="button"
              onClick={() => openNewBudgetModal("GELIR")}
              className="ghost-pill inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--positive)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Gelir Ekle
            </button>
          </div>

          <ul className="editorial-list" role="list">
            {incomes.map((inc) => {
              const val = convertCurrency(inc.amountTRY, "TRY", currency, usdTry);
              return (
                <li
                  key={inc.id}
                  className="editorial-row flex items-center justify-between gap-3 px-2 py-3.5 sm:px-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                      style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
                    >
                      <ArrowDownLeft className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-semibold text-[var(--text)]">
                        {inc.title}
                      </div>
                      <div className="text-xs text-[var(--muted)]">
                        {inc.institutionName ? `${inc.institutionName} · ` : ""}
                        {inc.category}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <AnimatedMoney
                      value={val}
                      currency={currency}
                      signed
                      decimals={0}
                      className="mr-1 text-[14px] font-bold text-[var(--positive)]"
                    />
                    <button
                      type="button"
                      onClick={() => openEditBudgetModal(inc)}
                      aria-label={`${inc.title} gelirini düzenle`}
                      title="Düzenle"
                      className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBudgetItem(inc.id)}
                      aria-label={`${inc.title} gelirini sil`}
                      title="Sil"
                      className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--negative)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* ADD / EDIT BUDGET ITEM MODAL (ModalFrame with smooth wheel & touch scroll) */}
      <ModalFrame
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        titleId="budget-modal-title"
        maxWidthClass="max-w-[460px]"
        title={editingBudgetId ? "Bütçe Kalemini Düzenle" : "Bütçe Kalemi Ekle"}
      >
        <form onSubmit={handleSaveBudgetItem} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "GELIR", label: "Gelir" },
                    { id: "SABIT_GIDER", label: "Sabit Gider" },
                    { id: "PLANLI_GIDER", label: "Planlı Gider" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setItemType(t.id)}
                    className={`rounded-xl py-2 text-xs font-semibold ${
                      itemType === t.id
                        ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                        : "border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Başlık</span>
                <input
                  required
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="Örn. Kira, Maaş veya Araç Bakımı"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>

              <CategoryPicker
                value={itemCategory}
                onChange={setItemCategory}
                presets={itemType === "GELIR" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES}
              />

              <div className="grid grid-cols-3 gap-2.5">
                <label className="col-span-2 block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Tutar</span>
                  <input
                    required
                    type="number"
                    min="1"
                    step="any"
                    value={itemAmount}
                    onChange={(e) => setItemAmount(e.target.value)}
                    placeholder="12000"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Birim</span>
                  <select
                    value={itemCurrency}
                    onChange={(e) => setItemCurrency(e.target.value as CurrencyCode)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    <option value="TRY">₺ TRY</option>
                    <option value="USD">$ USD</option>
                  </select>
                </label>
              </div>

              {itemType === "PLANLI_GIDER" ? (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Planlanan Tarih</span>
                  <input
                    required
                    value={itemDue}
                    onChange={(e) => setItemDue(e.target.value)}
                    placeholder="Ocak 2027"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  />
                </label>
              ) : (
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    Ayın Kaçında (1-31)
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={itemDay}
                    onChange={(e) => setItemDay(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="ghost-pill rounded-full px-4 py-2 text-sm text-[var(--muted)]"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bakiye-cta rounded-full px-5 py-2 text-sm font-semibold"
                >
                  {saving ? "Kaydediliyor..." : editingBudgetId ? "Güncelle" : "Kaydet"}
                </button>
              </div>
            </form>
      </ModalFrame>

      {/* EDIT INSTALLMENT MODAL (ModalFrame) */}
      <ModalFrame
        open={Boolean(editingInstId)}
        onClose={() => setEditingInstId(null)}
        titleId="edit-inst-modal-title"
        maxWidthClass="max-w-[480px]"
        title="Taksit Planını Düzenle"
      >
        <form onSubmit={handleSaveInstallmentEdit} className="space-y-3.5">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Taksit Başlığı</span>
                <input
                  required
                  value={instTitle}
                  onChange={(e) => setInstTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>

              <CategoryPicker
                value={instCategory}
                onChange={setInstCategory}
                presets={INSTALLMENT_CATEGORIES}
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
                    className="w-full rounded-xl border border-[var(--accent)]/60 bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Birim</span>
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
                      setInstTotalCount(e.target.value);
                      setInstEndMonth(calculateEndMonthTR(instStartMonth, Number(e.target.value) || 1));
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
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Kurum</span>
                  <select
                    value={instInstitutionId}
                    onChange={(e) => setInstInstitutionId(e.target.value)}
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

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Başlangıç Ayı</span>
                  <select
                    value={instStartMonth}
                    onChange={(e) => {
                      setInstStartMonth(e.target.value);
                      setInstEndMonth(calculateEndMonthTR(e.target.value, Number(instTotalCount) || 1));
                    }}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    {!MONTH_OPTIONS.includes(instStartMonth) && (
                      <option value={instStartMonth}>{instStartMonth}</option>
                    )}
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Bitiş Ayı</span>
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

              {Number(instTotalAmount) > 0 && Number(instTotalCount) > 0 && (
                <div className="flex items-center justify-between rounded-xl bg-[var(--accent-soft)]/60 px-3.5 py-2.5 text-xs">
                  <span className="font-medium text-[var(--text)]">Hesaplanan Aylık Ödeme</span>
                  <span className="font-display text-sm font-bold tabular-nums text-[var(--accent)]">
                    {formatMoney(
                      Number(instTotalAmount) / Math.max(1, Number(instTotalCount)),
                      instCurrency
                    )}{" "}
                    / ay
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingInstId(null)}
                  className="ghost-pill rounded-full px-4 py-2 text-sm text-[var(--muted)]"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={savingInst}
                  className="bakiye-cta rounded-full px-5 py-2 text-sm font-semibold"
                >
                  {savingInst ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}
                </button>
              </div>
            </form>
      </ModalFrame>

      {/* CARD QUICK-EDITOR 1: MEVCUT NAKİT MİKTARINI DÜZENLE */}
      <ModalFrame
        open={cardEditor === "NAKIT"}
        onClose={() => setCardEditor(null)}
        titleId="cash-editor-title"
        maxWidthClass="max-w-[520px]"
        title="Nakit Miktarını Düzenle"
        subtitle="Banka ve cüzdanlardaki nakit bakiyelerinizi doğrudan güncelleyin"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-[var(--accent-soft)]/60 px-4 py-3">
            <div>
              <div className="text-[11px] font-medium text-[var(--muted)]">Toplam Mevcut Nakit</div>
              <AnimatedMoney
                value={liquidCash}
                currency={currency}
                className="font-display text-lg font-bold text-[var(--text)]"
              />
            </div>
            <div className="text-right">
              <div className="text-[11px] font-medium text-[var(--muted)]">Bu Ay Serbest Nakit</div>
              <AnimatedMoney
                value={freeCash}
                currency={currency}
                signed
                decimals={0}
                className="font-display text-sm font-bold text-[var(--accent)]"
              />
            </div>
          </div>

          {cashAssets.length > 0 ? (
            <div className="space-y-2.5">
              {cashAssets.map((c) => {
                const draftVal = cashDrafts[c.id] ?? String(c.quantity);
                const isSaving = savingRowId === c.id;
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                          style={{ backgroundColor: c.institutionColor }}
                        >
                          <Wallet className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-[var(--text)]">
                            {c.institutionName}
                          </div>
                          <div className="truncate text-[11.5px] text-[var(--muted)]">
                            {c.name} · {c.currency}
                          </div>
                        </div>
                      </div>
                      <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[var(--muted)]">
                        {c.currency === "USD" ? "$ USD" : "₺ TRY"}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={draftVal}
                        onChange={(e) =>
                          setCashDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                        }
                        aria-label={`${c.institutionName} ${c.currency} nakit bakiyesi`}
                        className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm font-semibold text-[var(--text)]"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveCashRow(c.id, c.institutionName)}
                        className="bakiye-cta inline-flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {isSaving ? "..." : "Kaydet"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-2xl bg-[var(--surface-2)] p-4 text-xs text-[var(--muted)]">
              Henüz kayıtlı bir nakit hesabı yok. Aşağıdan hemen ekleyebilirsiniz.
            </p>
          )}

          {/* Add New Cash Account */}
          <form
            onSubmit={handleAddCashAccount}
            className="space-y-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)]/60 p-3.5"
          >
            <div className="text-xs font-semibold text-[var(--text)]">
              Yeni Nakit Hesabı Ekle / Üzerine Yaz
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="mb-1 block text-[11px] text-[var(--muted)]">Kurum / Banka</span>
                <select
                  value={newCashInstId}
                  onChange={(e) => setNewCashInstId(e.target.value)}
                  className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs text-[var(--text)]"
                >
                  {data.institutions.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] text-[var(--muted)]">Para Birimi</span>
                <select
                  value={newCashCurrency}
                  onChange={(e) => {
                    const next = e.target.value as CurrencyCode;
                    setNewCashCurrency(next);
                    setNewCashName(next === "USD" ? "Vadesiz USD Nakit" : "Vadesiz TL Nakit");
                  }}
                  className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 text-xs text-[var(--text)]"
                >
                  <option value="TRY">₺ TRY</option>
                  <option value="USD">$ USD</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-5 gap-2">
              <input
                value={newCashName}
                onChange={(e) => setNewCashName(e.target.value)}
                placeholder="Hesap adı"
                className="col-span-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)]"
              />
              <input
                required
                type="number"
                step="any"
                min="0"
                value={newCashAmount}
                onChange={(e) => setNewCashAmount(e.target.value)}
                placeholder="Tutar"
                className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono-num text-xs text-[var(--text)]"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingNewCash}
                className="ghost-pill inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent)]"
              >
                <Plus className="h-3.5 w-3.5" />
                {savingNewCash ? "Ekleniyor..." : "Nakit Hesabı Ekle"}
              </button>
            </div>
          </form>
        </div>
      </ModalFrame>

      {/* CARD QUICK-EDITOR 2 & 3: AYLIK GELİRLER / SABİT GİDERLER */}
      <ModalFrame
        open={cardEditor === "GELIR" || cardEditor === "GIDER"}
        onClose={() => setCardEditor(null)}
        titleId="card-budget-editor-title"
        maxWidthClass="max-w-[520px]"
        title={cardEditor === "GELIR" ? "Aylık Gelirleri Düzenle" : "Sabit & Planlı Giderleri Düzenle"}
        subtitle="Tutarları doğrudan değiştirip kaydedebilir veya yeni kalem ekleyebilirsiniz"
      >
        <div className="space-y-3">
          {(cardEditor === "GELIR" ? incomes : fixedAndPlanned).length === 0 ? (
            <p className="rounded-2xl bg-[var(--surface-2)] p-4 text-xs text-[var(--muted)]">
              Henüz kayıt bulunmuyor. Aşağıdaki butondan hemen ekleyebilirsiniz.
            </p>
          ) : (
            (cardEditor === "GELIR" ? incomes : fixedAndPlanned).map((item) => {
              const draft = budgetDrafts[item.id] ?? String(item.amount);
              const isSaving = savingRowId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--text)]">
                        {item.title}
                      </div>
                      <div className="text-[11.5px] text-[var(--muted)]">
                        {item.category} · {item.currency}
                        {item.dayOfMonth ? ` · Ayın ${item.dayOfMonth}. günü` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCardEditor(null);
                          openEditBudgetModal(item);
                        }}
                        title="Tüm alanları düzenle"
                        className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBudgetItem(item.id)}
                        title="Sil"
                        className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--negative)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="number"
                      step="any"
                      min="1"
                      value={draft}
                      onChange={(e) =>
                        setBudgetDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      aria-label={`${item.title} tutarı`}
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm font-semibold text-[var(--text)]"
                    />
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleQuickSaveBudgetAmount(item.id, item.title)}
                      className="bakiye-cta inline-flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {isSaving ? "..." : "Kaydet"}
                    </button>
                  </div>
                </div>
              );
            })
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setCardEditor(null)}
              className="ghost-pill rounded-full px-4 py-2 text-xs font-medium text-[var(--muted)]"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => {
                const nextType = cardEditor === "GELIR" ? "GELIR" : "SABIT_GIDER";
                setCardEditor(null);
                openNewBudgetModal(nextType);
              }}
              className="bakiye-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              {cardEditor === "GELIR" ? "Yeni Gelir Ekle" : "Yeni Sabit Gider Ekle"}
            </button>
          </div>
        </div>
      </ModalFrame>

      {/* CARD QUICK-EDITOR 4: AKTİF TAKSİTLERİ YÖNET */}
      <ModalFrame
        open={cardEditor === "TAKSIT"}
        onClose={() => setCardEditor(null)}
        titleId="card-inst-editor-title"
        maxWidthClass="max-w-[520px]"
        title="Aylık Taksitleri Yönet"
        subtitle="Taksit ödeyin, geri alın veya plan detaylarını düzenleyin"
      >
        <div className="space-y-3">
          {budget.installments.length === 0 ? (
            <p className="rounded-2xl bg-[var(--surface-2)] p-4 text-xs text-[var(--muted)]">
              Aktif taksit kaydı bulunmuyor.
            </p>
          ) : (
            budget.installments.map((inst) => (
              <div
                key={inst.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-[var(--text)]">
                        {inst.title}
                      </span>
                      <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-[var(--accent)]">
                        {inst.paidCount}/{inst.totalCount}
                      </span>
                    </div>
                    <div className="mt-1 text-[11.5px] text-[var(--muted)]">
                      Aylık {formatMoney(inst.monthlyAmount, inst.currency, { decimals: 0 })} · Kalan{" "}
                      {formatMoney(
                        Math.max(0, inst.totalCount - inst.paidCount) * inst.monthlyAmount,
                        inst.currency,
                        { decimals: 0 }
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {inst.paidCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleInstallmentAction(inst.id, inst.title, "undo")}
                        title="Son ödemeyi geri al"
                        className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {inst.isActive && (
                      <button
                        type="button"
                        onClick={() => handleInstallmentAction(inst.id, inst.title, "pay")}
                        title="1 taksit öde"
                        className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--positive)]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCardEditor(null);
                        openEditInstallmentModal(inst);
                      }}
                      title="Taksiti düzenle"
                      className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setCardEditor(null)}
              className="ghost-pill rounded-full px-4 py-2 text-xs font-medium text-[var(--muted)]"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => {
                setCardEditor(null);
                openQuickModal({ tab: "TAKSIT" });
              }}
              className="bakiye-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Taksit Ekle
            </button>
          </div>
        </div>
      </ModalFrame>
    </div>
  );
}
