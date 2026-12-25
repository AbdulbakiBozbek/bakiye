"use client";

import React from "react";
import SpotlightCard from "./SpotlightCard";
import { useBakiye } from "./BakiyeProvider";

interface BentoSpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export function BentoSpotlightCard({
  children,
  className = "",
  style,
  ...rest
}: BentoSpotlightCardProps) {
  const { theme } = useBakiye();
  const isLight = theme === "lavanta";

  return (
    <SpotlightCard
      theme={isLight ? "light" : "dark"}
      spotlightColor={isLight ? "#4338CA" : "#A78BFA"}
      intensity={isLight ? 0.24 : 0.16}
      spotlightSize={260}
      borderGlow={isLight ? 0.55 : 0.65}
      proximity={72}
      smoothing={0.28}
      flare={false}
      className={`!rounded-[20px] !p-5 transition-transform duration-300 ease-out hover:-translate-y-0.5 ${className}`}
      style={
        {
          "--spotlight-card-surface": "var(--surface)",
          "--spotlight-card-border": "var(--border)",
          "--spotlight-card-shadow": "var(--shadow-card)",
          ...style,
        } as React.CSSProperties
      }
      {...rest}
    >
      {children}
    </SpotlightCard>
  );
}
