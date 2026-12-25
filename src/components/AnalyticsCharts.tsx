"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPercent } from "@/lib/format";
import type { PerformancePoint } from "@/lib/dashboard";

export function BenchmarkAreaChart({ data }: { data: PerformancePoint[] }) {
  return (
    <div className="mt-4 h-[230px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="anaPortFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="4 4" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            padding={{ left: 12, right: 12 }}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            tickFormatter={(v) => `%${v}`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as PerformancePoint;
              return (
                <div
                  className="rounded-xl px-3 py-2 text-xs text-white shadow-lg"
                  style={{ background: "var(--hero-start)" }}
                >
                  <div className="text-white/70">{p.dateLabel}</div>
                  <div className="mt-1 font-mono-num font-bold text-[#A78BFA]">
                    Portföy: {formatPercent(p.portfolioPct)}
                  </div>
                  <div className="font-mono-num font-semibold text-[#6EE7B7]">
                    BIST 100: {formatPercent(p.bistIndexPct)}
                  </div>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="portfolioPct"
            stroke="var(--accent)"
            strokeWidth={2.4}
            fill="url(#anaPortFill)"
            animationDuration={420}
          />
          <Area
            type="monotone"
            dataKey="bistIndexPct"
            stroke="var(--positive)"
            strokeWidth={2}
            strokeDasharray="5 4"
            fill="none"
            animationDuration={420}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SavingsTrendBarChart({
  data,
}: {
  data: Array<{ month: string; ratePct: number }>;
}) {
  return (
    <div className="mt-4 h-[210px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 4, left: -22, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="4 4" vertical={false} />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted)", fontSize: 12 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            tickFormatter={(v) => `%${v}`}
          />
          <Tooltip
            cursor={{ fill: "var(--surface-2)", opacity: 0.45 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload as { month: string; ratePct: number };
              return (
                <div
                  className="rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                  style={{ background: "var(--hero-start)" }}
                >
                  {row.month}: %{row.ratePct}
                </div>
              );
            }}
          />
          <Bar dataKey="ratePct" radius={[10, 10, 4, 4]} maxBarSize={36}>
            {data.map((entry, idx) => (
              <Cell
                key={entry.month}
                fill={idx === data.length - 1 ? "var(--accent)" : "var(--surface-2)"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
