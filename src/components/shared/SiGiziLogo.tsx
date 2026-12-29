"use client";

import React from "react";

interface SiGiziLogoProps {
  compact?: boolean;
  showSubtitle?: boolean;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
}

export default function SiGiziLogo({
  compact = false,
  showSubtitle = false,
  subtitle = "SPPG • Badan Gizi Nasional",
  size = "md",
  inverted = false,
}: SiGiziLogoProps) {
  const iconDim = size === "lg" ? 42 : size === "sm" ? 32 : 36;
  const titleCls =
    size === "lg"
      ? "text-2xl font-extrabold tracking-tight"
      : size === "sm"
      ? "text-base font-bold tracking-tight"
      : "text-[19px] font-extrabold tracking-tight";

  return (
    <div className="inline-flex items-center gap-2.5 min-w-0">
      {/* Custom SiGizi Brand Mark */}
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label="Logo SiGizi"
      >
        <defs>
          <linearGradient id="sigiziGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={inverted ? "#FFFFFF" : "#5D87FF"} />
            <stop offset="100%" stopColor={inverted ? "#DCE7FF" : "#49BEFF"} />
          </linearGradient>
        </defs>
        <rect
          width="40"
          height="40"
          rx="11"
          fill={inverted ? "rgba(255,255,255,0.16)" : "url(#sigiziGrad)"}
          stroke={inverted ? "rgba(255,255,255,0.35)" : "none"}
          strokeWidth={inverted ? "1.2" : "0"}
        />
        {/* Stylized Nutrition Bowl + Sprout Leaf */}
        <path
          d="M11 21.5C11 26.75 15.03 31 20 31C24.97 31 29 26.75 29 21.5H11Z"
          fill="#FFFFFF"
        />
        <path
          d="M20 19.5C20 14.5 23.2 10.8 28.2 10.5C27.9 15.4 24.7 19.5 20 19.5Z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
        <path
          d="M19.5 19.5C16.2 19.5 13.5 16.9 13.2 13.2C16.8 13.4 19.5 16 19.5 19.5Z"
          fill="#FFFFFF"
          fillOpacity="0.65"
        />
        <circle cx="20" cy="25.5" r="1.6" fill={inverted ? "#5D87FF" : "#5D87FF"} />
      </svg>

      {!compact && (
        <div className="leading-tight min-w-0">
          <span className={`${titleCls} block truncate ${inverted ? "text-white" : "text-foreground"}`}>
            Si<span className={inverted ? "text-white/90" : "text-primary"}>Gizi</span>
          </span>
          {showSubtitle && (
            <span
              className={`text-[11px] block truncate ${
                inverted ? "text-white/75" : "text-muted-foreground"
              }`}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
