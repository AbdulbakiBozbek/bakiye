"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  convertCurrency,
  formatMoney,
  formatPercent,
  type CurrencyCode,
} from "@/lib/format";
import type { PerformancePoint } from "@/lib/dashboard";

type RangeKey = "1G" | "1H" | "1A" | "3A" | "6A" | "1Y" | "Tümü";
const RANGES: RangeKey[] = ["1G", "1H", "1A", "3A", "6A", "1Y", "Tümü"];
const MOBILE_RANGES: RangeKey[] = ["1G", "1A", "6A", "1Y", "Tümü"];

interface PerformanceChartCardProps {
  seriesByRange: Record<RangeKey, PerformancePoint[]>;
  currency: CurrencyCode;
  usdTry: number;
  privacy: boolean;
}

export function PerformanceChartCard({
  seriesByRange,
  currency,
  usdTry,
  privacy,
}: PerformanceChartCardProps) {
  const [range, setRange] = useState<RangeKey>("6A");

  const chartData = useMemo(() => {
    const raw = seriesByRange[range] ?? [];
    return raw.map((pt) => ({
      ...pt,
      value: Number(convertCurrency(pt.portfolioTRY, "TRY", currency, usdTry).toFixed(2)),
    }));
  }, [seriesByRange, range, currency, usdTry]);

  const rangeDeltaPct = useMemo(() => {
    if (chartData.length < 2) return 0;
    const first = chartData[0].value;
    const last = chartData[chartData.length - 1].value;
    return first > 0 ? ((last - first) / first) * 100 : 0;
  }, [chartData]);

  const isPositive = rangeDeltaPct >= 0;

  return (
    <section
      aria-label="Portföy Performansı"
      className="bento-card flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="whitespace-nowrap font-display text-[17px] font-semibold tracking-tight text-[var(--text)]">
              Portföy Performansı
            </h2>
            <span
              className="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
              style={{
                backgroundColor: isPositive ? "var(--positive-bg)" : "var(--negative-bg)",
                color: isPositive ? "var(--positive)" : "var(--negative)",
              }}
            >
              {formatPercent(rangeDeltaPct)}
            </span>
          </div>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">
            Seçili vade boyunca net varlık gelişimi
          </p>
        </div>

        {/* Desktop Timeframe Segmented Control */}
        <div
          className="seg-track hidden items-center gap-0.5 sm:inline-flex"
          role="group"
          aria-label="Performans vade seçimi"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className="seg-btn px-2.5 py-1.5 text-xs"
            >
              {r}
            </button>
          ))}
        </div>

        {/* Mobile Compact Timeframe Segmented Control */}
        <div
          className="seg-track inline-flex w-full justify-between sm:hidden"
          role="group"
          aria-label="Mobil performans vade seçimi"
        >
          {MOBILE_RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className="seg-btn flex-1 py-2 text-xs"
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Smooth Area Chart filling card cleanly without wasted top headroom */}
      <div className="mt-4 h-[265px] w-full sm:h-[330px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 12, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="bakiyeAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.26} />
                <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--border)"
              strokeDasharray="4 4"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              padding={{ left: 12, right: 12 }}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              dy={8}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={privacy ? 0 : 62}
              hide={privacy}
              tickCount={4}
              domain={["dataMin * 0.992", "dataMax * 1.008"]}
              tick={{ fill: "var(--muted)", fontSize: 11 }}
              tickFormatter={(v) => formatMoney(Number(v), currency, { compact: true })}
            />
            <Tooltip
              cursor={{
                stroke: "var(--accent)",
                strokeWidth: 1,
                strokeDasharray: "4 4",
              }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const pt = payload[0].payload as PerformancePoint & { value: number };
                return (
                  <div
                    className="rounded-[14px] px-3.5 py-2.5 text-white shadow-xl"
                    style={{
                      background: "var(--hero-start)",
                      border: "1px solid rgba(255,255,255,0.14)",
                    }}
                  >
                    <div className="text-[11px] font-medium text-white/70">
                      {pt.dateLabel}
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-xs text-white/75">Portföy:</span>
                      <span
                        className={`font-display text-sm font-bold tabular-nums text-white ${
                          privacy ? "blur-[6px]" : ""
                        }`}
                      >
                        {formatMoney(pt.value, currency)}
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke="var(--accent)"
              strokeWidth={2.6}
              fill="url(#bakiyeAreaFill)"
              animationDuration={650}
              activeDot={{
                r: 5.5,
                fill: "var(--hero-start)",
                stroke: "var(--surface)",
                strokeWidth: 2.5,
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
