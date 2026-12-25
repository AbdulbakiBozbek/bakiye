"use client";

import { useState } from "react";
import { AuraCanvas } from "./AuraCanvas";
import { AnimatedMoney } from "./AnimatedMoney";
import { convertCurrency, formatPercent, type CurrencyCode, type ThemeName } from "@/lib/format";
import type { AllocationSlice } from "@/lib/dashboard";

interface AssetDonutCardProps {
  allocation: AllocationSlice[];
  totalTRY: number;
  currency: CurrencyCode;
  usdTry: number;
  theme: ThemeName;
  momentum: number;
}

export function AssetDonutCard({
  allocation,
  totalTRY,
  currency,
  usdTry,
  theme,
  momentum,
}: AssetDonutCardProps) {
  const [activeCat, setActiveCat] = useState<string | null>(null);

  // Merge Crypto & Nakit into a 4th row ONLY if 5 items exist, or display all up to 5 cleanly
  const slices = allocation.length > 0
    ? allocation
    : [{ category: "NAKIT" as const, label: "Nakit", valueTRY: 0, sharePct: 100, color: "#A78BFA", count: 0 }];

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

  const focused = activeCat ? arcs.find((a) => a.category === activeCat) ?? null : null;
  const centerAmount = convertCurrency(
    focused ? focused.valueTRY : totalTRY,
    "TRY",
    currency,
    usdTry
  );

  return (
    <section
      aria-label="Varlık Dağılımı"
      className="aura-card flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <AuraCanvas theme={theme} momentum={momentum} seed={2.7} />

      <div className="relative z-10 flex items-center justify-between">
        <div>
          <h2 className="font-display text-[17px] font-semibold tracking-tight text-white">
            Varlık Dağılımı
          </h2>
          <p className="mt-0.5 text-xs text-white/65">
            Sınıfa dokun veya üzerine gel
          </p>
        </div>
        <span className="rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-sm">
          {slices.length} Sınıf
        </span>
      </div>

      {/* Center Interactive Donut */}
      <div className="relative z-10 my-5 flex items-center justify-center">
        <div className="relative flex h-[176px] w-[176px] items-center justify-center">
          <svg
            viewBox="0 0 168 168"
            className="h-full w-full -rotate-90 overflow-visible"
            role="img"
            aria-label="Varlık sınıflarına göre portföy dağılım grafiği"
          >
            <circle
              cx="84"
              cy="84"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.10)"
              strokeWidth="16"
            />
            {arcs.map((arc) => {
              const isSelected = activeCat === arc.category;
              const isDimmed = activeCat !== null && !isSelected;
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
                  onMouseEnter={() => setActiveCat(arc.category)}
                  onMouseLeave={() => setActiveCat(null)}
                  onClick={() =>
                    setActiveCat((prev) => (prev === arc.category ? null : arc.category))
                  }
                />
              );
            })}
          </svg>

          {/* Center Readout */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/65">
              {focused ? focused.label.split(" ")[0] : "TOPLAM"}
            </span>
            <AnimatedMoney
              value={centerAmount}
              currency={currency}
              compact={!focused}
              className="mt-0.5 font-display text-[20px] font-bold tracking-tight text-white"
            />
            {focused && (
              <span
                className="mt-0.5 text-xs font-semibold tabular-nums"
                style={{ color: focused.color }}
              >
                {formatPercent(focused.sharePct, false)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Translucent Glass Rows (Stitch signature motif) */}
      <ul className="relative z-10 flex flex-col gap-2" role="list">
        {arcs.map((arc) => {
          const isSelected = activeCat === arc.category;
          const amount = convertCurrency(arc.valueTRY, "TRY", currency, usdTry);
          return (
            <li key={arc.category}>
              <button
                type="button"
                onMouseEnter={() => setActiveCat(arc.category)}
                onMouseLeave={() => setActiveCat(null)}
                onFocus={() => setActiveCat(arc.category)}
                onBlur={() => setActiveCat(null)}
                onClick={() =>
                  setActiveCat((prev) => (prev === arc.category ? null : arc.category))
                }
                aria-pressed={isSelected}
                className={`flex w-full items-center justify-between rounded-[12px] px-3.5 py-2.5 text-left transition-all duration-250 ${
                  isSelected
                    ? "bg-white/20 translate-x-1 shadow-sm"
                    : "bg-white/10 hover:bg-white/16"
                }`}
              >
                <span className="flex items-center gap-2.5 text-[13px] font-medium text-white">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: arc.color }}
                  />
                  {arc.label}
                </span>
                <span className="flex items-center gap-3 text-[13px] tabular-nums">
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
    </section>
  );
}
