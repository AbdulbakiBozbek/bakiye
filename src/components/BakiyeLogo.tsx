"use client";

import React, { useEffect, useId, useState } from "react";

export type BakiyeTheme = "gece" | "indigo" | "lavanta";
export type BakiyeLogoVariant = "wordmark" | "mark" | "badge";

export interface BakiyeLogoProps {
  /** "wordmark": tam BAKİYE birleşik logosu | "mark": sadece B amblemi | "badge": koyu kare rozet ikonu */
  variant?: BakiyeLogoVariant;
  /** "auto" seçiliyken <html data-theme="lavanta|indigo|gece"> değerini canlı takip eder */
  theme?: "auto" | BakiyeTheme;
  /** Yükseklik (px). Varsayılan: wordmark=34, mark=36, badge=36 */
  height?: number;
  className?: string;
}

const THEME_TOKENS: Record<
  BakiyeTheme,
  {
    pri0: string;
    pri1: string;
    sec0: string;
    sec1: string;
    sec2: string;
    text: string;
    stroke: number;
    maskStroke: number;
    tickW: number;
    dart: string;
  }
> = {
  gece: {
    pri0: "#FFFFFF",
    pri1: "#F8FAFC",
    sec0: "#907AD6",
    sec1: "#7A61C6",
    sec2: "#6448B5",
    text: "#F8FAFC",
    stroke: 2.65,
    maskStroke: 5.3,
    tickW: 2.15,
    dart: "M 49.6 18.2 L 42.2 20.4 L 45.7 22.3 L 47.7 25.9 Z",
  },
  indigo: {
    pri0: "#FFFFFF",
    pri1: "#F0EEF8",
    sec0: "#B4A3EC",
    sec1: "#9B86DE",
    sec2: "#8269D1",
    text: "#F0EEF8",
    stroke: 2.75,
    maskStroke: 5.4,
    tickW: 2.2,
    dart: "M 49.8 18.0 L 42.1 20.3 L 45.7 22.3 L 47.8 26.0 Z",
  },
  lavanta: {
    pri0: "#171530",
    pri1: "#171530",
    sec0: "#5A3194",
    sec1: "#492C87",
    sec2: "#37267A",
    text: "#171530",
    stroke: 2.85,
    maskStroke: 5.6,
    tickW: 2.25,
    dart: "M 49.9 17.9 L 41.9 20.3 L 45.7 22.3 L 47.9 26.2 Z",
  },
};

function readDomTheme(): BakiyeTheme {
  if (typeof document === "undefined") return "lavanta";
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "gece" || attr === "indigo" || attr === "lavanta") return attr;
  return "lavanta";
}

export function BakiyeLogo({
  variant = "wordmark",
  theme = "auto",
  height,
  className = "",
}: BakiyeLogoProps) {
  const uid = useId().replace(/:/g, "");
  const [resolvedTheme, setResolvedTheme] = useState<BakiyeTheme>(
    theme === "auto" ? "lavanta" : theme
  );

  useEffect(() => {
    if (theme !== "auto") {
      setResolvedTheme(theme);
      return;
    }

    const sync = () => setResolvedTheme(readDomTheme());
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, [theme]);

  const t = THEME_TOKENS[resolvedTheme];
  const priId = `bakiye-pri-${uid}`;
  const secId = `bakiye-sec-${uid}`;
  const maskId = `bakiye-mask-${uid}`;
  const bgId = `bakiye-bg-${uid}`;

  if (variant === "badge") {
    const h = height ?? 36;
    const isLightBadge = resolvedTheme === "lavanta";
    const glowId = `bakiye-glow-${uid}`;
    const rimId = `bakiye-rim-${uid}`;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={h}
        height={h}
        fill="none"
        role="img"
        aria-label="BAKİYE"
        className={className}
      >
        <defs>
          <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isLightBadge ? "#F6F5FB" : "#070A13"} />
            <stop offset="100%" stopColor={isLightBadge ? "#E4E2F0" : "#111528"} />
          </linearGradient>
          {!isLightBadge && (
            <>
              <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#6448B5" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#070A13" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#B4A3EC" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#8269D1" stopOpacity="0.28" />
              </linearGradient>
            </>
          )}
          <linearGradient id={priId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isLightBadge ? "#171530" : "#FFFFFF"} />
            <stop offset="100%" stopColor={isLightBadge ? "#171530" : "#F1EEFF"} />
          </linearGradient>
          <linearGradient id={secId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={isLightBadge ? "#5A3194" : "#B4A3EC"} />
            <stop offset="100%" stopColor={isLightBadge ? "#37267A" : "#8269D1"} />
          </linearGradient>
          <mask id={maskId}>
            <rect x="0" y="0" width="64" height="64" fill="#FFFFFF" />
            <path
              d="M 14.0 48.4 L 28.2 32.0 L 32.6 36.6 L 35.4 33.6"
              fill="none"
              stroke="#000000"
              strokeWidth={isLightBadge ? 6.0 : 5.6}
              strokeLinejoin="miter"
              strokeLinecap="butt"
            />
          </mask>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
        {!isLightBadge && <circle cx="32" cy="34" r="24" fill={`url(#${glowId})`} opacity="0.4" />}
        <rect
          x="0.75"
          y="0.75"
          width="62.5"
          height="62.5"
          rx="15.25"
          stroke={isLightBadge ? "#5A3194" : `url(#${rimId})`}
          strokeOpacity={isLightBadge ? 0.28 : 1}
          strokeWidth={isLightBadge ? 1.4 : 1.3}
        />
        <g transform="translate(5.5, 1.5) scale(0.84)">
          <rect x="21.8" y="8.4" width={isLightBadge ? 2.3 : 2.2} height="6.8" fill={`url(#${secId})`} />
          <rect x="27.8" y="8.4" width={isLightBadge ? 2.3 : 2.2} height="6.8" fill={`url(#${secId})`} />
          <rect x="21.8" y="56.8" width={isLightBadge ? 2.3 : 2.2} height="6.8" fill={`url(#${secId})`} />
          <rect x="27.8" y="56.8" width={isLightBadge ? 2.3 : 2.2} height="6.8" fill={`url(#${secId})`} />
          <path
            d="M 14.0 48.4 L 28.2 32.0 L 32.6 36.6 L 46.2 21.8"
            fill="none"
            stroke={`url(#${secId})`}
            strokeWidth={isLightBadge ? 3.1 : 2.9}
            strokeLinejoin="miter"
            strokeLinecap="square"
          />
          <path
            d={isLightBadge ? "M 49.9 17.9 L 41.9 20.3 L 45.7 22.3 L 47.9 26.2 Z" : "M 49.8 18.0 L 42.1 20.3 L 45.7 22.3 L 47.8 26.0 Z"}
            fill={`url(#${secId})`}
          />
          <path
            fillRule="evenodd"
            fill={`url(#${priId})`}
            mask={`url(#${maskId})`}
            d="M 12.5 15 H 32.2 C 39.4 15 43.8 18.4 43.8 24.6 C 43.8 29.8 40.4 33.4 34.8 34.8 C 42.2 35.9 46.8 40 46.8 46.2 C 46.8 52.8 41.8 57 34 57 H 12.5 V 55.5 L 18 54.4 V 17.6 L 12.5 16.5 Z M 23.8 16.6 V 34.3 H 30.8 C 35.3 34.3 37.8 31.3 37.8 25.4 C 37.8 19.6 35.2 16.6 30.6 16.6 Z M 23.8 35.8 V 55.4 H 32.4 C 37.6 55.4 40.4 52 40.4 45.8 C 40.4 39.6 37.4 35.8 32 35.8 Z"
          />
          <path
            d="M 14.0 48.4 L 28.2 32.0 L 32.6 36.6 L 35.4 33.6"
            fill="none"
            stroke={`url(#${secId})`}
            strokeWidth={isLightBadge ? 3.1 : 2.9}
            strokeLinejoin="miter"
            strokeLinecap="square"
          />
        </g>
      </svg>
    );
  }

  const isMark = variant === "mark";
  const h = height ?? (isMark ? 36 : 34);
  const viewBox = isMark ? "6 4 50 64" : "6 4 244 65";
  const aspectWidth = isMark ? Math.round((h * 50) / 64) : Math.round((h * 244) / 65);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      width={aspectWidth}
      height={h}
      fill="none"
      role="img"
      aria-label="BAKİYE"
      className={className}
    >
      <defs>
        <linearGradient id={priId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={t.pri0} />
          <stop offset="100%" stopColor={t.pri1} />
        </linearGradient>
        <linearGradient id={secId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={t.sec0} />
          <stop offset="55%" stopColor={t.sec1} />
          <stop offset="100%" stopColor={t.sec2} />
        </linearGradient>
        <mask id={maskId}>
          <rect x="0" y="0" width="260" height="74" fill="#FFFFFF" />
          <path
            d="M 14.0 48.4 L 28.2 32.0 L 32.6 36.6 L 35.4 33.6"
            fill="none"
            stroke="#000000"
            strokeWidth={t.maskStroke}
            strokeLinejoin="miter"
            strokeLinecap="butt"
          />
        </mask>
      </defs>

      <rect x="21.8" y="8.4" width={t.tickW} height="6.8" fill={`url(#${secId})`} />
      <rect x="27.8" y="8.4" width={t.tickW} height="6.8" fill={`url(#${secId})`} />
      <rect x="21.8" y="56.8" width={t.tickW} height="6.8" fill={`url(#${secId})`} />
      <rect x="27.8" y="56.8" width={t.tickW} height="6.8" fill={`url(#${secId})`} />

      <path
        d="M 14.0 48.4 L 28.2 32.0 L 32.6 36.6 L 46.2 21.8"
        fill="none"
        stroke={`url(#${secId})`}
        strokeWidth={t.stroke}
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <path d={t.dart} fill={`url(#${secId})`} />

      <path
        fillRule="evenodd"
        fill={`url(#${priId})`}
        mask={`url(#${maskId})`}
        d="M 12.5 15 H 32.2 C 39.4 15 43.8 18.4 43.8 24.6 C 43.8 29.8 40.4 33.4 34.8 34.8 C 42.2 35.9 46.8 40 46.8 46.2 C 46.8 52.8 41.8 57 34 57 H 12.5 V 55.5 L 18 54.4 V 17.6 L 12.5 16.5 Z M 23.8 16.6 V 34.3 H 30.8 C 35.3 34.3 37.8 31.3 37.8 25.4 C 37.8 19.6 35.2 16.6 30.6 16.6 Z M 23.8 35.8 V 55.4 H 32.4 C 37.6 55.4 40.4 52 40.4 45.8 C 40.4 39.6 37.4 35.8 32 35.8 Z"
      />

      <path
        d="M 14.0 48.4 L 28.2 32.0 L 32.6 36.6 L 35.4 33.6"
        fill="none"
        stroke={`url(#${secId})`}
        strokeWidth={t.stroke}
        strokeLinejoin="miter"
        strokeLinecap="square"
      />

      {!isMark && (
        <g fill={t.text} transform="translate(2, 0)">
          <polygon points="70.2,14.6 72.1,14.6 58,56 55.8,56" />
          <polygon points="69.8,14.6 75.2,14.6 88.2,56 82.4,56" />
          <rect x="60.8" y="43" width="19.6" height="1.5" />
          <rect x="52" y="55.5" width="10.4" height="1.5" />
          <rect x="77.2" y="55.5" width="14" height="1.5" />
          <rect x="102" y="15" width="5.6" height="42" />
          <rect x="97.4" y="15" width="14.8" height="1.5" />
          <rect x="97.4" y="55.5" width="14.8" height="1.5" />
          <polygon points="107.2,37.8 128,16.2 130.6,16.2 107.2,40.4" />
          <rect x="123.6" y="15" width="10.4" height="1.5" />
          <polygon points="112.4,32.6 118,31 133.4,56 127.2,56" />
          <rect x="123.8" y="55.5" width="13.2" height="1.5" />
          <rect x="148.2" y="15" width="5.6" height="42" />
          <rect x="143.6" y="15" width="14.8" height="1.5" />
          <rect x="143.6" y="55.5" width="14.8" height="1.5" />
          <circle cx="151" cy="8.4" r="2.9" />
          <polygon points="168.4,16.2 174.4,16.2 186.6,36.8 181.8,37.8" />
          <polygon points="196.8,16.2 199.2,16.2 185.6,37.8 183.6,36.8" />
          <rect x="181.6" y="36.2" width="5.6" height="20.8" />
          <rect x="164" y="15" width="14.2" height="1.5" />
          <rect x="192" y="15" width="11" height="1.5" />
          <rect x="176.8" y="55.5" width="15.2" height="1.5" />
          <rect x="214.2" y="15" width="5.6" height="42" />
          <rect x="209.6" y="15" width="33.4" height="1.55" />
          <polygon points="241.3,15 243,15 243,23.2 241.3,23.2" />
          <rect x="219.8" y="34.8" width="18" height="1.5" />
          <rect x="236.3" y="31.5" width="1.5" height="8" />
          <rect x="209.6" y="55.45" width="34.8" height="1.55" />
          <polygon points="242.7,48.2 244.4,48.2 244.4,57 242.7,57" />
        </g>
      )}
    </svg>
  );
}

export default BakiyeLogo;
