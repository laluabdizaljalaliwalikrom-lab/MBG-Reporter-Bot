import React from "react";
import { cn } from "@/utils/cn";

type BadgeColor = "primary" | "success" | "error" | "warning" | "info" | "light" | "gold";

interface BadgeProps {
  children: React.ReactNode;
  color?: BadgeColor;
  size?: "sm" | "md";
  className?: string;
}

const colorClasses: Record<BadgeColor, string> = {
  primary: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  success: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-bgn-green",
  error: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
  warning: "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-warning-400",
  info: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-bgn-sky",
  light: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300",
  gold: "bg-bgn-gold-50 text-bgn-gold-600 border border-bgn-gold/30 dark:bg-bgn-gold/15 dark:text-bgn-gold",
};

export default function Badge({
  children,
  color = "primary",
  size = "sm",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold",
        size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm",
        colorClasses[color],
        className
      )}
    >
      {children}
    </span>
  );
}
