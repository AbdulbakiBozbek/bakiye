"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowDownLeft,
  TrendingDown,
  PiggyBank,
  CreditCard,
  ArrowUpRight,
  Plus,
  Coins,
} from "lucide-react";
import { useBakiye } from "../BakiyeProvider";
import { AuraCanvas } from "../AuraCanvas";
import { AnimatedMoney } from "../AnimatedMoney";
import { BentoSpotlightCard } from "../BentoSpotlightCard";
import { AssetDonutCard } from "../AssetDonutCard";
import { MobileAuraHeader, formatDeltaBadge } from "../MobileAuraHeader";
import {
  convertCurrency,
  formatDayTimeTR,
  formatMoney,
  formatPercent,
  getGreetingTR,
} from "@/lib/format";

const PerformanceChartCard = dynamic(
  () => import("../PerformanceChartCard").then((m) => m.PerformanceChartCard),
  {
    ssr: false,
    loading: () => (
      <div className="bento-card flex h-[370px] flex-col justify-between p-5 sm:h-[410px] sm:p-6">
        <div className="h-5 w-44 rounded-lg bg-[var(--surface-2)]" />
        <div className="mt-6 h-[240px] w-full rounded-xl bg-[var(--surface-2)]/50 sm:h-[290px]" />
      </div>
    ),
  }
);

export function OverviewView() {
  const { data, currency, privacy, theme, openQuickModal } = useBakiye();
  const { summary, budget, kumbara, transactions, market, allocation } = data;
  const usdTry = market.usdTry;

  const netWorth = convertCurrency(summary.totalNetWorthTRY, "TRY", currency, usdTry);
  const dailyDelta = convertCurrency(summary.dailyDeltaTRY, "TRY", currency, usdTry);
  const totalPnL = convertCurrency(summary.totalPnLTRY, "TRY", currency, usdTry);
  const freeCash = convertCurrency(summary.freeCashTRY, "TRY", currency, usdTry);
  const monthlyObligations = convertCurrency(
    budget.monthlyInstallmentsTRY + budget.fixedExpensesTRY,
    "TRY",
    currency,
    usdTry
  );
  const monthlyInstallments = convertCurrency(
    budget.monthlyInstallmentsTRY,
    "TRY",
    currency,
    usdTry
  );
  const remainingFree = convertCurrency(budget.remainingFreeCashTRY, "TRY", currency, usdTry);

  const todayFormatted = new Date()
    .toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Europe/Istanbul",
    })
    .toLocaleUpperCase("tr-TR");

  const greeting = getGreetingTR();
  const recentTx = transactions.slice(0, 4);
  const activeGoals = kumbara.goals.filter((g) => !g.isCompleted).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* MOBILE AURA HEADER (designed for 390px) */}
      <MobileAuraHeader
        title="Genel Bakış · Toplam Net Varlık"
        subtitle={`${summary.activeAssetCount} aktif pozisyon · canlı kur`}
        amount={netWorth}
        badgeText={formatDeltaBadge(summary.dailyDeltaPct, "bugün")}
        badgePositive={summary.dailyDeltaPct >= 0}
        seed={1.1}
        footer={
          <div className="flex items-center justify-between text-xs text-white/80">
            <span>Günlük fark</span>
            <AnimatedMoney
              value={dailyDelta}
              currency={currency}
              signed
              className="font-semibold text-white"
            />
          </div>
        }
      />

      {/* MOBILE COMPACT 2-KPI STRIP */}
      <div className="grid grid-cols-2 gap-3 lg:hidden">
        <div className="bento-card p-4">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-medium text-[var(--muted)]">Toplam Kâr</span>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
              style={{
                backgroundColor:
                  summary.totalPnLTRY >= 0 ? "var(--positive-bg)" : "var(--negative-bg)",
                color: summary.totalPnLTRY >= 0 ? "var(--positive)" : "var(--negative)",
              }}
            >
              {formatPercent(summary.totalPnLPct)}
            </span>
          </div>
          <AnimatedMoney
            value={totalPnL}
            currency={currency}
            signed
            decimals={0}
            className="mt-2 font-display text-lg font-bold text-[var(--text)]"
          />
        </div>
        <div className="bento-card p-4">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-medium text-[var(--muted)]">Serbest Nakit</span>
            <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--muted)]">
              {formatPercent(summary.freeCashSharePct, false)}
            </span>
          </div>
          <AnimatedMoney
            value={freeCash}
            currency={currency}
            decimals={0}
            className="mt-2 font-display text-lg font-bold text-[var(--text)]"
          />
        </div>
      </div>

      {/* DESKTOP GREETING HEADER (single <h1> on page; clean 24px breathing room above KPIs) */}
      <div
        data-reveal
        data-intro
        className="mobile-sr-only flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            FİNANSAL ÖZET · {todayFormatted}
          </p>
          <h1 className="mt-1 font-display text-[30px] font-bold leading-tight tracking-[-0.03em] text-[var(--text)]">
            {greeting}, {data.user.name}
          </h1>
        </div>
        <p className="text-[13px] text-[var(--muted)]">
          Tüm varlıklar canlı kurla güncelleniyor · 1 USD ={" "}
          <span className="font-mono-num font-semibold text-[var(--text)]">
            ₺{usdTry.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </p>
      </div>

      {/* DESKTOP 4-COLUMN KPI BENTO ROW (1.28fr Hero ensures balance NEVER wraps!) */}
      <section
        aria-label="Temel finansal göstergeler"
        className="hidden gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-[1.28fr_1fr_1fr_1fr]"
      >
        {/* 1. Hero Net Worth Aura Card */}
        <article
          data-reveal
          data-intro
          className="aura-card flex flex-col justify-between p-5"
        >
          <AuraCanvas theme={theme} momentum={summary.dailyDeltaPct} seed={1.2} />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-white/80">Toplam Net Varlık</span>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11.5px] font-semibold tabular-nums text-white backdrop-blur-sm">
              {formatPercent(summary.dailyDeltaPct)} bugün
            </span>
          </div>
          <div className="relative z-10 mt-5">
            <AnimatedMoney
              value={netWorth}
              currency={currency}
              className="font-display text-[clamp(1.45rem,1.9vw,1.95rem)] font-bold leading-none tracking-[-0.03em] text-white"
            />
            <p className="mt-2.5 text-xs text-white/75">
              <AnimatedMoney value={dailyDelta} currency={currency} signed className="font-semibold text-white" />{" "}
              günlük kazanç
            </p>
          </div>
        </article>

        {/* 2. Total P/L Spotlight Card */}
        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--muted)]">Toplam Kâr / Zarar</span>
            <span
              className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold tabular-nums"
              style={{
                backgroundColor:
                  summary.totalPnLTRY >= 0 ? "var(--positive-bg)" : "var(--negative-bg)",
                color: summary.totalPnLTRY >= 0 ? "var(--positive)" : "var(--negative)",
              }}
            >
              {formatPercent(summary.totalPnLPct)}
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={totalPnL}
              currency={currency}
              signed
              className="font-display text-[clamp(1.3rem,1.65vw,1.7rem)] font-bold leading-none tracking-[-0.025em] text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Ortalama maliyet bazlı getiri
            </p>
          </div>
        </BentoSpotlightCard>

        {/* 3. Free Cash Spotlight Card */}
        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--muted)]">Serbest Nakit</span>
            <span className="shrink-0 rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11.5px] font-semibold tabular-nums text-[var(--muted)]">
              {formatPercent(summary.freeCashSharePct, false)} nakit
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={freeCash}
              currency={currency}
              className="font-display text-[clamp(1.3rem,1.65vw,1.7rem)] font-bold leading-none tracking-[-0.025em] text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Banka hesapları ve likit TL
            </p>
          </div>
        </BentoSpotlightCard>

        {/* 4. Installments & Fixed Obligations Spotlight Card */}
        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[13px] font-medium text-[var(--muted)]">Bu Ay Taksit & Sabit</span>
            <span
              className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold tabular-nums"
              style={{
                backgroundColor: "var(--warning-bg)",
                color: "var(--warning)",
              }}
            >
              {budget.activeInstallmentCount} aktif taksit
            </span>
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={monthlyObligations}
              currency={currency}
              className="font-display text-[clamp(1.3rem,1.65vw,1.7rem)] font-bold leading-none tracking-[-0.025em] text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Taksit:{" "}
              <AnimatedMoney value={monthlyInstallments} currency={currency} decimals={0} className="font-semibold text-[var(--text)]" />{" "}
              · Serbest:{" "}
              <AnimatedMoney value={remainingFree} currency={currency} decimals={0} className="font-semibold text-[var(--text)]" />
            </p>
          </div>
        </BentoSpotlightCard>
      </section>

      {/* MIDDLE BENTO ROW: 7 + 5 (Performance Area Chart + Dark Aura Donut Card) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div data-reveal data-intro className="lg:col-span-7">
          <PerformanceChartCard
            seriesByRange={data.performanceByRange}
            currency={currency}
            usdTry={usdTry}
            privacy={privacy}
          />
        </div>
        <div data-reveal data-intro className="lg:col-span-5">
          <AssetDonutCard
            allocation={allocation}
            totalTRY={summary.totalNetWorthTRY}
            currency={currency}
            usdTry={usdTry}
            theme={theme}
            momentum={summary.totalPnLPct}
          />
        </div>
      </div>

      {/* BOTTOM BORDERLESS HAIRLINE EDITORIAL ROW (Zero boxes-inside-boxes!) */}
      <div className="grid grid-cols-1 gap-8 pt-1 lg:grid-cols-12">
        {/* Left: Son İşlemler (7 cols) */}
        <section data-reveal aria-label="Son işlemler" className="lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="font-display text-[17px] font-semibold tracking-tight text-[var(--text)]">
              Son İşlemler
            </h2>
            <Link
              href="/islemler"
              className="ghost-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
            >
              Tümünü gör
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentTx.length === 0 ? (
            <p className="py-8 text-sm text-[var(--muted)]">
              Henüz işlem kaydı yok. Yeni bir alım, gelir veya harcama ekleyerek başlayabilirsiniz.
            </p>
          ) : (
            <ul className="editorial-list" role="list">
              {recentTx.map((tx) => {
                const isInflow =
                  tx.kind === "GELIR" || tx.kind === "TEMETTU" || tx.kind === "SATIM";
                const converted = convertCurrency(tx.amountTRY, "TRY", currency, usdTry);
                const signedVal = isInflow ? converted : -converted;

                const iconMeta =
                  tx.kind === "KUMBARA_AKTARIM"
                    ? { icon: PiggyBank, bg: "var(--accent-soft)", color: "var(--accent)" }
                    : tx.kind === "TAKSIT_ODEME"
                    ? { icon: CreditCard, bg: "var(--warning-bg)", color: "var(--warning)" }
                    : tx.kind === "ALIM" || tx.kind === "SATIM"
                    ? { icon: ArrowUpRight, bg: "var(--accent-soft)", color: "var(--accent)" }
                    : tx.kind === "GELIR" || tx.kind === "TEMETTU"
                    ? { icon: ArrowDownLeft, bg: "var(--positive-bg)", color: "var(--positive)" }
                    : { icon: TrendingDown, bg: "var(--negative-bg)", color: "var(--negative)" };

                const Icon = iconMeta.icon;

                return (
                  <li
                    key={tx.id}
                    className="editorial-row flex items-center justify-between gap-3 px-2 py-3.5 sm:px-3"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]"
                        style={{ backgroundColor: iconMeta.bg, color: iconMeta.color }}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-semibold text-[var(--text)]">
                          {tx.title}
                        </div>
                        <div className="truncate text-xs text-[var(--muted)]">
                          {tx.institutionName ? `${tx.institutionName} · ` : ""}
                          {tx.note || tx.category}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <AnimatedMoney
                        value={signedVal}
                        currency={currency}
                        signed
                        className="text-[14px] font-bold"
                      />
                      <div className="mt-0.5 text-[11px] tabular-nums text-[var(--muted)]">
                        {formatDayTimeTR(tx.date)}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Kumbara Özeti (5 cols) */}
        <section data-reveal aria-label="Kumbara özeti" className="lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="font-display text-[17px] font-semibold tracking-tight text-[var(--text)]">
              Kumbara Özeti
            </h2>
            <button
              type="button"
              onClick={() => openQuickModal({ tab: "KUMBARA" })}
              className="ghost-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--accent)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Para Aktar
            </button>
          </div>

          {activeGoals.length === 0 ? (
            <div className="py-8 text-sm text-[var(--muted)]">
              Aktif kumbara hedefiniz yok.{" "}
              <Link href="/kumbara" className="font-semibold text-[var(--accent)] underline">
                Hedef oluşturun
              </Link>
            </div>
          ) : (
            <ul className="editorial-list" role="list">
              {activeGoals.map((goal) => {
                const curr = convertCurrency(goal.currentAmountTRY, "TRY", currency, usdTry);
                const targ = convertCurrency(goal.targetAmountTRY, "TRY", currency, usdTry);
                return (
                  <li key={goal.id} className="editorial-row px-2 py-4 sm:px-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[14px] font-semibold text-[var(--text)]">
                        <Coins className="h-4 w-4 text-[var(--accent)]" />
                        {goal.title}
                      </span>
                      <span
                        className="font-mono-num text-xs font-bold"
                        style={{ color: goal.color }}
                      >
                        %{Math.round(goal.progressPct)}
                      </span>
                    </div>

                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                      <div
                        className="h-full rounded-full transition-all duration-700 ease-out"
                        style={{
                          width: `${Math.min(100, goal.progressPct)}%`,
                          backgroundColor: goal.color,
                        }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs text-[var(--muted)]">
                      <span className="privacy-value tabular-nums">
                        {formatMoney(curr, currency, { decimals: 0 })} /{" "}
                        {formatMoney(targ, currency, { decimals: 0 })}
                      </span>
                      <span>Hedef: {goal.targetDateLabel}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
