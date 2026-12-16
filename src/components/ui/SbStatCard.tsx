import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

interface SbStatCardProps {
  label: string;
  value: number | string;
  tone?: "default" | "primary" | "success" | "danger" | "info" | "warning";
  icon?: ReactNode;
  badge?: ReactNode;
  className?: string;
}

const iconBgToneClass: Record<string, string> = {
  primary: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
  info: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-bgn-sky",
  success: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-bgn-green",
  warning: "bg-bgn-gold-50 text-bgn-gold-600 dark:bg-bgn-gold/15 dark:text-bgn-gold",
  danger: "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400",
  default: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200",
};

const accentDotToneClass: Record<string, string> = {
  primary: "bg-bgn-navy dark:bg-brand-400",
  info: "bg-blue-light-500",
  success: "bg-success-500",
  warning: "bg-bgn-gold",
  danger: "bg-error-500",
  default: "bg-gray-400",
};

export default function SbStatCard({
  label,
  value,
  tone = "primary",
  icon,
  badge,
  className = "",
}: SbStatCardProps) {
  const iconTone = iconBgToneClass[tone] || iconBgToneClass.primary;
  const dotTone = accentDotToneClass[tone] || accentDotToneClass.primary;

  return (
    <div
      className={cn(
        "rounded-2xl border border-gray-200 bg-white p-5 md:p-6 shadow-theme-xs hover:shadow-theme-sm transition-all dark:border-gray-800 dark:bg-white/[0.03]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        {icon ? (
          <div className={cn("flex h-12 w-12 items-center justify-center rounded-xl shrink-0", iconTone)}>
            {icon}
          </div>
        ) : (
          <div className="h-12 w-12 rounded-xl bg-gray-100 dark:bg-gray-800 shrink-0" />
        )}
        <span className={cn("h-2 w-2 rounded-full", dotTone)} />
      </div>

      <div className="mt-5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <span className="text-sm font-medium text-gray-500 dark:text-gray-400 block truncate">
            {label}
          </span>
          <h4 className="mt-1.5 text-2xl sm:text-title-sm font-bold text-gray-800 dark:text-white/90 tracking-tight truncate">
            {value}
          </h4>
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>
    </div>
  );
}
