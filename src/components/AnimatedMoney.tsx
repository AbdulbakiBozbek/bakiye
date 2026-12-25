"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { formatMoney, type CurrencyCode } from "@/lib/format";
import { prefersReducedMotion } from "@/engine/env";

interface AnimatedMoneyProps {
  value: number;
  currency: CurrencyCode;
  signed?: boolean;
  compact?: boolean;
  decimals?: number;
  className?: string;
}

export function AnimatedMoney({
  value,
  currency,
  signed = false,
  compact = false,
  decimals,
  className = "",
}: AnimatedMoneyProps) {
  const [displayed, setDisplayed] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    if (prefersReducedMotion()) {
      currentRef.current = value;
      setDisplayed(value);
      return;
    }

    const state = { v: currentRef.current };
    const tween = gsap.to(state, {
      v: value,
      duration: 0.58,
      ease: "expo.out",
      onUpdate: () => {
        currentRef.current = state.v;
        setDisplayed(state.v);
      },
      onComplete: () => {
        currentRef.current = value;
        setDisplayed(value);
      },
    });

    return () => {
      tween.kill();
    };
  }, [value]);

  return (
    <span className={`privacy-value tabular-nums whitespace-nowrap ${className}`}>
      {formatMoney(displayed, currency, { signed, compact, decimals })}
    </span>
  );
}
