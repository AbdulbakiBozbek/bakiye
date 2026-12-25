"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowUpRight, Building2, Layers } from "lucide-react";
import { useBakiye } from "../BakiyeProvider";
import { AuraCanvas } from "../AuraCanvas";
import { AnimatedMoney } from "../AnimatedMoney";
import { BentoSpotlightCard } from "../BentoSpotlightCard";
import { MobileAuraHeader, formatDeltaBadge } from "../MobileAuraHeader";
import { convertCurrency, formatMoney, formatPercent } from "@/lib/format";

const BenchmarkAreaChart = dynamic(
  () => import("../AnalyticsCharts").then((m) => m.BenchmarkAreaChart),
  {
    ssr: false,
    loading: () => <div className="mt-4 h-[230px] w-full rounded-xl bg-[var(--surface-2)]/50" />,
  }
);

const SavingsTrendBarChart = dynamic(
  () => import("../AnalyticsCharts").then((m) => m.SavingsTrendBarChart),
  {
    ssr: false,
    loading: () => <div className="mt-4 h-[210px] w-full rounded-xl bg-[var(--surface-2)]/50" />,
  }
);

type PeriodKey = "1A" | "3A" | "1Y" | "Tümü";
const PERIODS: PeriodKey[] = ["1A", "3A", "1Y", "Tümü"];

export function AnalyticsView() {
  const { data, currency, theme } = useBakiye();
  const usdTry = data.market.usdTry;
  const { summary, budget, allocation, institutions } = data;

  const [period, setPeriod] = useState<PeriodKey>("1Y");
  const [distMode, setDistMode] = useState<"CLASS" | "INSTITUTION">("CLASS");

  const netReturn = convertCurrency(summary.totalPnLTRY, "TRY", currency, usdTry);
  const topExpense = budget.spendingByCategory[0] ?? null;
  const topExpenseVal = topExpense
    ? convertCurrency(topExpense.amountTRY, "TRY", currency, usdTry)
    : 0;
  const totalSpendingVal = convertCurrency(
    budget.spendingByCategory.reduce((s, c) => s + c.amountTRY, 0),
    "TRY",
    currency,
    usdTry
  );

  const series = data.performanceByRange[period] ?? data.performanceByRange["1Y"];
  const lastPt = series[series.length - 1];
  const shortTerm = data.performanceByRange["1A"];
  const midTerm = data.performanceByRange["6A"];
  const longTerm = data.performanceByRange["Tümü"];

  return (
    <div className="space-y-6">
      {/* MOBILE AURA SUMMARY */}
      <MobileAuraHeader
        title="Finansal Analiz · Net Portföy Getirisi"
        subtitle={`Tasarruf Oranı ${formatPercent(budget.savingsRatePct, false)} · Döviz %${Math.round(summary.usdLinkedPct)}`}
        amount={netReturn}
        signed
        badgeText={formatDeltaBadge(summary.totalPnLPct)}
        badgePositive={summary.totalPnLTRY >= 0}
        seed={5.1}
        footer={
          <div className="flex items-center justify-between text-xs text-white/85">
            <span>Döviz %{Math.round(summary.usdLinkedPct)} · TL %{Math.round(summary.tryLinkedPct)}</span>
            <Link
              href="/islemler"
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-[11.5px] font-semibold text-white"
            >
              İşlem Geçmişi
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        }
      />

      {/* DESKTOP HEADER + PERIOD SELECTOR (single <h1> on page; 24px breathing room above KPIs) */}
      <div
        data-reveal
        data-intro
        className="mobile-sr-only flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <p className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
            DERİNLEMESİNE İÇGÖRÜLER
          </p>
          <h1 className="mt-1 font-display text-[28px] font-bold tracking-[-0.03em] text-[var(--text)]">
            Finansal Analiz
          </h1>
        </div>
        <div className="seg-track inline-flex items-center" role="group" aria-label="Analiz dönemi">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              aria-pressed={period === p}
              className="seg-btn px-3.5 py-1.5 text-xs"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* DESKTOP 4 KPI CARDS */}
      <section
        aria-label="Analiz göstergeleri"
        className="hidden gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-4"
      >
        <article data-reveal data-intro className="aura-card flex flex-col justify-between p-5">
          <AuraCanvas theme={theme} momentum={summary.totalPnLPct} seed={5.2} />
          <div className="relative z-10 flex items-start justify-between">
            <span className="text-[13px] font-medium text-white/80">Net Portföy Getirisi</span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11.5px] font-semibold tabular-nums text-[#6EE7B7]">
              {formatPercent(summary.totalPnLPct)}
            </span>
          </div>
          <div className="relative z-10 mt-5">
            <AnimatedMoney
              value={netReturn}
              currency={currency}
              signed
              className="font-display text-[clamp(1.35rem,1.75vw,1.8rem)] font-bold leading-none text-white"
            />
            <p className="mt-2.5 text-xs text-white/75">Tüm varlık sınıfları toplam getirisi</p>
          </div>
        </article>

        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-medium text-[var(--muted)]">Aylık Tasarruf Oranı</span>
            <span
              className="rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
            >
              Hedef üstü
            </span>
          </div>
          <div className="mt-5">
            <div className="font-display text-[28px] font-bold leading-none tabular-nums text-[var(--text)]">
              {formatPercent(budget.savingsRatePct, false)}
            </div>
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              Aylık gelirin serbest kalan bölümü
            </p>
          </div>
        </BentoSpotlightCard>

        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-medium text-[var(--muted)]">Döviz / TL Pozisyonu</span>
            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 font-mono-num text-[11.5px] font-semibold text-[var(--accent)]">
              Dengeli
            </span>
          </div>
          <div className="mt-5">
            <div className="font-display text-[26px] font-bold leading-none tabular-nums text-[var(--text)]">
              %{Math.round(summary.usdLinkedPct)} USD
            </div>
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              TL bazlı ağırlık: %{Math.round(summary.tryLinkedPct)}
            </p>
          </div>
        </BentoSpotlightCard>

        <BentoSpotlightCard data-reveal data-intro className="flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <span className="text-[13px] font-medium text-[var(--muted)]">En Yüksek Gider Kalemi</span>
            {topExpense && (
              <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--muted)]">
                {topExpense.category}
              </span>
            )}
          </div>
          <div className="mt-5">
            <AnimatedMoney
              value={topExpenseVal}
              currency={currency}
              decimals={0}
              className="font-display text-[26px] font-bold leading-none text-[var(--text)]"
            />
            <p className="mt-2.5 text-xs text-[var(--muted)]">
              {topExpense
                ? `Toplam giderin %${Math.round(topExpense.sharePct)} payı`
                : "Kayıtlı gider bulunmuyor"}
            </p>
          </div>
        </BentoSpotlightCard>
      </section>

      {/* BENTO ROW: DUAL-SERIES BENCHMARK CHART (7) + CLASS & INSTITUTION & FX BREAKDOWN (5) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section
          aria-label="Vadeli getiri kıyaslaması"
          className="bento-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
                Kısa, Orta ve Uzun Vadeli Getiri
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Portföy getirisi ile BIST 100 endeks kıyaslaması ({period})
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
              <span className="flex items-center gap-1.5 text-[var(--accent)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
                Portföy {lastPt ? formatPercent(lastPt.portfolioPct) : ""}
              </span>
              <span className="flex items-center gap-1.5 text-[var(--muted)]">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--positive)]" />
                BIST 100 {lastPt ? formatPercent(lastPt.bistIndexPct) : ""}
              </span>
            </div>
          </div>

          {/* Short / Mid / Long Horizon Callouts */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {[
              { label: "Kısa Vade (1A)", val: shortTerm[shortTerm.length - 1]?.portfolioPct ?? 0 },
              { label: "Orta Vade (6A)", val: midTerm[midTerm.length - 1]?.portfolioPct ?? 0 },
              { label: "Uzun Vade (Tümü)", val: longTerm[longTerm.length - 1]?.portfolioPct ?? 0 },
            ].map((h) => (
              <div
                key={h.label}
                className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5"
              >
                <div className="text-[11px] leading-snug text-[var(--muted)]">{h.label}</div>
                <div
                  className="mt-1.5 font-mono-num text-sm font-bold"
                  style={{ color: h.val >= 0 ? "var(--positive)" : "var(--negative)" }}
                >
                  {formatPercent(h.val)}
                </div>
              </div>
            ))}
          </div>

          <BenchmarkAreaChart data={series} />
        </section>

        {/* Right: Asset Class + Institution Density + FX Exposure */}
        <section
          aria-label="Varlık ve kurum yoğunluğu"
          className="bento-card flex flex-col justify-between gap-5 p-5 sm:p-6 lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
                Dağılım & Yoğunluk
              </h2>
              <div className="seg-track inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setDistMode("CLASS")}
                  aria-pressed={distMode === "CLASS"}
                  className="seg-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                >
                  <Layers className="h-3 w-3" />
                  Sınıf
                </button>
                <button
                  type="button"
                  onClick={() => setDistMode("INSTITUTION")}
                  aria-pressed={distMode === "INSTITUTION"}
                  className="seg-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                >
                  <Building2 className="h-3 w-3" />
                  Kurum
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {distMode === "CLASS"
                ? allocation.map((slice) => (
                    <div key={slice.category}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text)]">{slice.label}</span>
                        <span className="privacy-value tabular-nums text-[var(--muted)]">
                          <strong className="text-[var(--text)]">
                            {formatPercent(slice.sharePct, false)}
                          </strong>{" "}
                          ·{" "}
                          {formatMoney(
                            convertCurrency(slice.valueTRY, "TRY", currency, usdTry),
                            currency,
                            { decimals: 0 }
                          )}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${slice.sharePct}%`, backgroundColor: slice.color }}
                        />
                      </div>
                    </div>
                  ))
                : institutions.map((inst) => (
                    <div key={inst.id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text)]">{inst.name}</span>
                        <span className="privacy-value tabular-nums text-[var(--muted)]">
                          <strong className="text-[var(--text)]">
                            {formatPercent(inst.sharePct, false)}
                          </strong>{" "}
                          ·{" "}
                          {formatMoney(
                            convertCurrency(inst.totalValueTRY, "TRY", currency, usdTry),
                            currency,
                            { decimals: 0 }
                          )}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${inst.sharePct}%`, backgroundColor: inst.color }}
                        />
                      </div>
                    </div>
                  ))}
            </div>
          </div>

          {/* FX Split Bar: Döviz Endeksli vs TL Bazlı */}
          <div className="border-t border-[var(--border)] pt-4">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[var(--accent)]">
                Döviz Endeksli (%{Math.round(summary.usdLinkedPct)})
              </span>
              <span className="text-[var(--positive)]">
                TL Bazlı (%{Math.round(summary.tryLinkedPct)})
              </span>
            </div>
            <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${summary.usdLinkedPct}%`,
                  backgroundColor: "var(--accent)",
                }}
              />
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${summary.tryLinkedPct}%`,
                  backgroundColor: "var(--positive)",
                }}
              />
            </div>
            <p className="mt-2 text-[11.5px] text-[var(--muted)]">
              ABD hisseleri, kripto ve yabancı teknoloji fonları döviz ağırlığına dahildir
            </p>
          </div>
        </section>
      </div>

      {/* BOTTOM ROW: SPENDING BY CATEGORY (Hairline 7) + SAVINGS TREND BARS (Bento 5, items-start!) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section aria-label="Kategori bazlı harcamalar" className="lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border-strong)] pb-3">
            <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
              Kategori Bazlı Harcamalar
            </h2>
            <AnimatedMoney
              value={totalSpendingVal}
              currency={currency}
              decimals={0}
              className="font-display text-sm font-bold text-[var(--text)]"
            />
          </div>

          <ul className="editorial-list" role="list">
            {budget.spendingByCategory.map((cat) => {
              const val = convertCurrency(cat.amountTRY, "TRY", currency, usdTry);
              return (
                <li key={cat.category} className="editorial-row px-2 py-3.5 sm:px-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2.5 font-semibold text-[var(--text)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.category}
                    </span>
                    <span className="flex items-center gap-3 tabular-nums">
                      <span className="text-xs text-[var(--muted)]">
                        %{Math.round(cat.sharePct)}
                      </span>
                      <AnimatedMoney
                        value={val}
                        currency={currency}
                        decimals={0}
                        className="font-bold text-[var(--text)]"
                      />
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${cat.sharePct}%`, backgroundColor: cat.color }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-label="Tasarruf oranı trendi"
          className="bento-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[var(--text)]">
                Tasarruf Oranı Trendi
              </h2>
              <p className="mt-0.5 text-xs text-[var(--muted)]">Son 6 ayın gelir tasarruf oranı</p>
            </div>
            <span
              className="rounded-full px-2.5 py-1 font-mono-num text-xs font-semibold"
              style={{ backgroundColor: "var(--positive-bg)", color: "var(--positive)" }}
            >
              +2,4 puan
            </span>
          </div>

          <SavingsTrendBarChart data={budget.savingsTrend} />
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3.5 text-xs">
            <div>
              <span className="block text-[11px] text-[var(--muted)]">6 Aylık Ortalama</span>
              <span className="font-mono-num text-sm font-bold text-[var(--text)]">
                %{(
                  budget.savingsTrend.reduce((s, r) => s + r.ratePct, 0) /
                  Math.max(1, budget.savingsTrend.length)
                ).toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              </span>
            </div>
            <div className="text-right">
              <span className="block text-[11px] text-[var(--muted)]">En Yüksek Ay</span>
              <span className="font-mono-num text-sm font-bold text-[var(--positive)]">
                Ara · %{budget.savingsTrend[budget.savingsTrend.length - 1]?.ratePct.toLocaleString("tr-TR")}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
