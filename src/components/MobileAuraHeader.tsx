"use client";

import { Eye, EyeOff, TrendingUp, TrendingDown } from "lucide-react";
import { AuraCanvas } from "./AuraCanvas";
import { AnimatedMoney } from "./AnimatedMoney";
import { useBakiye } from "./BakiyeProvider";
import { formatPercent } from "@/lib/format";

interface MobileAuraHeaderProps {
  title: string;
  subtitle?: string;
  amount: number;
  signed?: boolean;
  badgeText?: string;
  badgePositive?: boolean;
  seed?: number;
  footer?: React.ReactNode;
}

export function MobileAuraHeader({
  title,
  subtitle,
  amount,
  signed = false,
  badgeText,
  badgePositive = true,
  seed = 1.4,
  footer,
}: MobileAuraHeaderProps) {
  const { currency, setCurrency, privacy, togglePrivacy, theme } = useBakiye();

  return (
    <section className="aura-card p-5 lg:hidden">
      <AuraCanvas theme={theme} momentum={badgePositive ? 1 : -1} seed={seed} />
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-white/75">{title}</p>
            {subtitle && <p className="text-[11px] text-white/60">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrency(currency === "TRY" ? "USD" : "TRY")}
              className="flex h-10 items-center rounded-full bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-sm active:scale-95"
            >
              {currency === "TRY" ? "₺ TRY" : "$ USD"}
            </button>
            <button
              type="button"
              onClick={togglePrivacy}
              aria-pressed={privacy}
              aria-label={privacy ? "Bakiyeleri göster" : "Bakiyeleri gizle"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm active:scale-95"
            >
              {privacy ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-2">
          <AnimatedMoney
            value={amount}
            currency={currency}
            signed={signed}
            className="font-display text-[30px] font-bold leading-tight tracking-tight text-white"
          />
          {badgeText && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums backdrop-blur-sm"
              style={{
                backgroundColor: badgePositive
                  ? "rgba(52, 211, 153, 0.2)"
                  : "rgba(248, 113, 113, 0.22)",
                color: badgePositive ? "#6EE7B7" : "#FDA4AF",
              }}
            >
              {badgePositive ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {badgeText}
            </span>
          )}
        </div>

        {footer && <div className="mt-4 border-t border-white/12 pt-3">{footer}</div>}
      </div>
    </section>
  );
}

export function formatDeltaBadge(pct: number, suffix?: string) {
  return suffix ? `${formatPercent(pct)} ${suffix}` : formatPercent(pct);
}
