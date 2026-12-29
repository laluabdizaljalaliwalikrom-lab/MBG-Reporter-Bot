"use client";

import React from "react";

interface TailwindSpinnerProps {
  fullScreen?: boolean;
  label?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Authentic TailwindAdmin minimalist circular spinner.
 */
export default function TailwindSpinner({
  fullScreen = false,
  label,
  size = "md",
}: TailwindSpinnerProps) {
  const dim =
    size === "lg"
      ? "h-12 w-12 border-[3.5px]"
      : size === "sm"
      ? "h-6 w-6 border-2"
      : "h-10 w-10 border-[3px]";

  return (
    <div
      className={
        fullScreen
          ? "fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/80 backdrop-blur-[1px]"
          : "flex min-h-[260px] w-full flex-col items-center justify-center gap-3 py-12"
      }
      role="status"
      aria-live="polite"
      aria-label={label || "Memuat..."}
    >
      <div
        className={`${dim} animate-spin rounded-full border-primary/20 border-t-primary`}
      />
      {label && (
        <span className="text-xs font-medium text-muted-foreground tracking-wide">
          {label}
        </span>
      )}
    </div>
  );
}
