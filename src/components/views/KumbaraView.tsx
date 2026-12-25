"use client";

import { useState } from "react";
import {
  PiggyBank,
  CheckCircle2,
  Plus,
  Target,
  Pencil,
  Trash2,
  ShieldCheck,
  Plane,
  Sparkles,
} from "lucide-react";
import { useBakiye } from "../BakiyeProvider";
import { AuraCanvas } from "../AuraCanvas";
import { AnimatedMoney } from "../AnimatedMoney";
import { BentoSpotlightCard } from "../BentoSpotlightCard";
import { MobileAuraHeader } from "../MobileAuraHeader";
import { CategoryPicker } from "../CategoryPicker";
import { ModalFrame } from "../ModalFrame";
import { mutateJson, parseTrNumber } from "@/lib/client-api";
import { convertCurrency, formatMoney, type CurrencyCode } from "@/lib/format";
import { GOAL_CATEGORIES } from "@/lib/months";

export function KumbaraView() {
  const { data, currency, theme, openQuickModal, refreshData, notify } = useBakiye();
  const usdTry = data.market.usdTry;
  const { kumbara } = data;

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Birikim");
  const [targetAmount, setTargetAmount] = useState("");
  const [currentAmount, setCurrentAmount] = useState("0");
  const [goalCurrency, setGoalCurrency] = useState<CurrencyCode>("TRY");
  const [targetDateLabel, setTargetDateLabel] = useState("Ara 2027");
  const [color, setColor] = useState("#4338CA");
  const [saving, setSaving] = useState(false);

  const activeGoals = kumbara.goals.filter((g) => !g.isCompleted);
  const completedGoals = kumbara.goals.filter((g) => g.isCompleted);

  const totalSaved = convertCurrency(kumbara.totalActiveSavedTRY, "TRY", currency, usdTry);
  const totalCompleted = convertCurrency(kumbara.totalCompletedTRY, "TRY", currency, usdTry);

  const openNewGoal = () => {
    setEditingGoalId(null);
    setTitle("");
    setCategory("Birikim");
    setTargetAmount("");
    setCurrentAmount("0");
    setGoalCurrency("TRY");
    setTargetDateLabel("Ara 2027");
    setColor("#4338CA");
    setGoalModalOpen(true);
  };

  const openEditGoal = (g: (typeof kumbara.goals)[number]) => {
    setEditingGoalId(g.id);
    setTitle(g.title);
    setCategory(g.category);
    setTargetAmount(String(g.targetAmount));
    setCurrentAmount(String(g.currentAmount));
    setGoalCurrency(g.currency);
    setTargetDateLabel(g.targetDateLabel);
    setColor(g.color);
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = Boolean(editingGoalId);
      await mutateJson(
        "/api/goals",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(isEdit ? { id: editingGoalId } : {}),
            title,
            category,
            targetAmount: parseTrNumber(targetAmount),
            currentAmount: parseTrNumber(currentAmount || 0) || 0,
            targetDateLabel,
            color,
            currency: goalCurrency,
          }),
        },
        "Hedef kaydedilemedi"
      );
      await refreshData(false);
      notify(isEdit ? `${title} hedefi güncellendi` : `${title} hedefi kumbaraya eklendi`);
      setEditingGoalId(null);
      setGoalModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Hedef kaydedilemedi", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    try {
      await mutateJson(
        `/api/goals?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
        "Hedef silinemedi"
      );
      await refreshData(false);
      notify("Kumbara hedefi silindi");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Hedef silinemedi", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* MOBILE AURA HEADER */}
      <MobileAuraHeader
        title="Toplam Kumbara Birikimi"
        subtitle={`${kumbara.activeCount} aktif hedef · ${kumbara.completedCount} tamamlanan`}
        amount={totalSaved}
        badgeText={
          kumbara.nearestGoal
            ? `${kumbara.nearestGoal.title} %${Math.round(kumbara.nearestGoal.progressPct)}`
            : "Hedef belirle"
        }
        badgePositive
        seed={4.1}
      />

      {/* DESKTOP HEADER (single <h1> on page; clean 24px breathing room above KPIs) */}
      <div
        data-reveal
        data-intro
        className="mobile-sr-only flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            BİRİKİM & İSTEK LİSTESİ
          </p>
          <h1 className="mt-1 font-display text-[28px] font-bold tracking-[-0.03em] text-[var(--text)]">
            Kumbara & Hedefler
          </h1>
        </div>
        <button
          type="button"
          onClick={openNewGoal}
          data-fill
          className="bakiye-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
        >
          <span className="cta-fill" aria-hidden="true" />
          <Plus className="h-3.5 w-3.5" />
          Yeni Hedef Oluştur
        </button>
      </div>

      {/* DESKTOP 3 KPI BENTO CARDS */}
      <section aria-label="Kumbara özeti" className="hidden gap-4 lg:grid lg:grid-cols-3">
        <article className="aura-card flex flex-col justify-between p-5">
          <AuraCanvas theme={theme} momentum={1} seed={4.2} />
          <div className="relative z-10 flex items-start justify-between">
            <span className="text-[13px] font-medium text-white/80">Toplam Kumbara Birikimi</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11.5px] font-semibold text-white">
              {kumbara.activeCount} Aktif Hedef
            </span>
          </div>
          <div className="relative z-10 mt-5">
            <AnimatedMoney
              value={totalSaved}
              currency={currency}
              className="font-display text-[clamp(1.45rem,1.9vw,1.95rem)] font-bold leading-none text-white"
            />
            <p className="mt-2.5 text-xs text-white/75">
              Aktif hedeflerinizde biriken toplam tutar
            </p>
          </div>
        </article>

        <BentoSpotlightCard className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-medium text-[var(--muted)]">En Yakın Hedef</span>
            {kumbara.nearestGoal && (
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-mono-num text-[11.5px] font-bold text-[var(--accent)]">
                %{Math.round(kumbara.nearestGoal.progressPct)}
              </span>
            )}
          </div>
          <div className="mt-5">
            <div className="font-display text-xl font-bold text-[var(--text)]">
              {kumbara.nearestGoal ? kumbara.nearestGoal.title : "Henüz hedef yok"}
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">
              {kumbara.nearestGoal ? (
                <>
                  Hedefe kalan:{" "}
                  <AnimatedMoney
                    value={convertCurrency(
                      kumbara.nearestGoal.remainingTRY,
                      "TRY",
                      currency,
                      usdTry
                    )}
                    currency={currency}
                    decimals={0}
                    className="font-semibold text-[var(--text)]"
                  />
                </>
              ) : (
                "Yeni bir birikim hedefi ekleyin"
              )}
            </p>
          </div>
        </BentoSpotlightCard>

        <BentoSpotlightCard className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-medium text-[var(--muted)]">Tamamlanan Hedefler</span>
            <span
              className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
            >
              {kumbara.completedCount} arşiv
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={totalCompleted}
              currency={currency}
              className="font-display text-[clamp(1.35rem,1.75vw,1.8rem)] font-bold leading-none text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Başarıyla ulaşılan birikim hedefleri
            </p>
          </div>
        </BentoSpotlightCard>
      </section>

      {/* ACTIVE GOALS HAIRLINE LIST (with Para Aktar + Edit + Delete!) */}
      <section aria-label="Aktif hedefler">
        <div className="flex items-center justify-between border-b border-[var(--border-strong)] pb-3">
          <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
            Aktif Hedefler & İstek Listesi
          </h2>
          <button
            type="button"
            onClick={openNewGoal}
            className="ghost-pill inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--accent)] lg:hidden"
          >
            <Plus className="h-3.5 w-3.5" />
            Yeni Hedef
          </button>
        </div>

        {activeGoals.length === 0 ? (
          <p className="py-10 text-center text-sm text-[var(--muted)]">
            Henüz aktif birikim hedefi bulunmuyor.
          </p>
        ) : (
          <ul className="editorial-list" role="list">
            {activeGoals.map((goal) => {
              const currVal = convertCurrency(goal.currentAmountTRY, "TRY", currency, usdTry);
              const targVal = convertCurrency(goal.targetAmountTRY, "TRY", currency, usdTry);
              const remVal = Math.max(0, targVal - currVal);

              return (
                <li
                  key={goal.id}
                  className="editorial-row flex flex-col gap-4 px-2 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-3"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-white"
                      style={{ backgroundColor: goal.color }}
                    >
                      {goal.category === "Güvence" ? (
                        <ShieldCheck className="h-5 w-5" />
                      ) : goal.category === "Seyahat" ? (
                        <Plane className="h-5 w-5" />
                      ) : goal.category === "İstek Listesi" ? (
                        <Sparkles className="h-5 w-5" />
                      ) : (
                        <PiggyBank className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-display text-[15.5px] font-bold text-[var(--text)]">
                            {goal.title}
                          </span>
                          <span className="hidden shrink-0 whitespace-nowrap rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)] sm:inline-block">
                            {goal.category}
                          </span>
                        </div>
                        <span
                          className="shrink-0 font-mono-num text-sm font-bold"
                          style={{ color: goal.color }}
                        >
                          %{Math.round(goal.progressPct)}
                        </span>
                      </div>

                      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                        <div
                          className="h-full rounded-full transition-all duration-700 ease-out"
                          style={{
                            width: `${Math.min(100, goal.progressPct)}%`,
                            backgroundColor: goal.color,
                          }}
                        />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                        <span className="privacy-value tabular-nums">
                          <strong className="text-[var(--text)]">
                            {formatMoney(currVal, currency, { decimals: 0 })}
                          </strong>{" "}
                          / {formatMoney(targVal, currency, { decimals: 0 })}
                        </span>
                        <span className="tabular-nums">
                          Kalan: {formatMoney(remVal, currency, { decimals: 0 })} · Hedef:{" "}
                          <strong className="text-[var(--text)]">{goal.targetDateLabel}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 sm:pl-4">
                    <button
                      type="button"
                      onClick={() =>
                        openQuickModal({ tab: "KUMBARA", prefillGoalId: goal.id })
                      }
                      data-fill
                      className="bakiye-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                    >
                      <span className="cta-fill" aria-hidden="true" />
                      <Plus className="h-3.5 w-3.5" />
                      Para Aktar
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`${goal.title} hedefini düzenle`}
                      title="Hedefi düzenle"
                      className="ghost-pill flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      aria-label={`${goal.title} hedefini sil`}
                      title="Hedefi sil"
                      className="ghost-pill flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--negative)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* COMPLETED ARCHIVE (with Edit + Delete too!) */}
      {completedGoals.length > 0 && (
        <section aria-label="Tamamlanan hedefler arşivi" className="pt-2">
          <div className="border-b border-[var(--border-strong)] pb-3">
            <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
              Tamamlanan Hedefler Arşivi
            </h2>
          </div>
          <ul className="editorial-list" role="list">
            {completedGoals.map((goal) => {
              const targVal = convertCurrency(goal.targetAmountTRY, "TRY", currency, usdTry);
              return (
                <li
                  key={goal.id}
                  className="editorial-row flex items-center justify-between gap-3 px-2 py-3.5 sm:px-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                      style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
                    >
                      <CheckCircle2 className="h-[18px] w-[18px]" />
                    </div>
                    <div>
                      <div className="text-[14px] font-semibold text-[var(--text)]">
                        {goal.title}
                      </div>
                      <div className="text-xs text-[var(--muted)]">
                        {goal.category} · Tamamlandı ({goal.targetDateLabel})
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <AnimatedMoney
                      value={targVal}
                      currency={currency}
                      decimals={0}
                      className="text-[14px] font-bold text-[var(--positive)]"
                    />
                    <span className="rounded-full bg-[var(--positive-bg)] px-2 py-0.5 font-mono-num text-[11px] font-bold text-[var(--positive)]">
                      %100
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`${goal.title} hedefini düzenle`}
                      title="Düzenle"
                      className="ghost-pill flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--accent)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal.id)}
                      aria-label={`${goal.title} hedefini sil`}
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
      )}

      {/* CREATE / EDIT GOAL MODAL (ModalFrame) */}
      <ModalFrame
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        titleId="new-goal-title"
        maxWidthClass="max-w-[460px]"
        title={
          <span className="inline-flex items-center gap-2">
            <Target className="h-5 w-5 text-[var(--accent)]" />
            {editingGoalId ? "Kumbara Hedefini Düzenle" : "Yeni Kumbara Hedefi"}
          </span>
        }
      >
        <form onSubmit={handleSaveGoal} className="space-y-3.5">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Hedef Adı</span>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn. Yaz Tatili, Yeni Kamera, Ev Peşinatı"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>

              <CategoryPicker
                value={category}
                onChange={setCategory}
                presets={GOAL_CATEGORIES}
              />

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Hedef Tutar</span>
                  <input
                    required
                    type="number"
                    min="1"
                    step="any"
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="75000"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Biriken</span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 tabular-nums text-sm text-[var(--text)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Birim</span>
                  <select
                    value={goalCurrency}
                    onChange={(e) => setGoalCurrency(e.target.value as CurrencyCode)}
                    className="bakiye-select w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                  >
                    <option value="TRY">₺ TRY</option>
                    <option value="USD">$ USD</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-[var(--muted)]">Hedef Tarih</span>
                <input
                  required
                  value={targetDateLabel}
                  onChange={(e) => setTargetDateLabel(e.target.value)}
                  placeholder="Eyl 2027"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--text)]"
                />
              </label>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-[var(--muted)]">İlerleme Rengi</span>
                <div className="flex gap-2">
                  {["#4338CA", "#03664A", "#7C3AED", "#9A3F06", "#2563EB"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Renk ${c}`}
                      className={`h-8 w-8 rounded-full transition-transform ${
                        color === c ? "scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]" : ""
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="ghost-pill rounded-full px-4 py-2 text-sm text-[var(--muted)]"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bakiye-cta rounded-full px-5 py-2 text-sm font-semibold"
                >
                  {saving ? "Kaydediliyor..." : editingGoalId ? "Güncelle" : "Hedefi Ekle"}
                </button>
              </div>
            </form>
      </ModalFrame>
    </div>
  );
}
