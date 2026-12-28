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
  primary: "bg-lightprimary text-primary",
  info: "bg-lightsecondary text-secondary",
  success: "bg-lightsuccess text-success",
  warning: "bg-lightwarning text-warning",
  danger: "bg-lighterror text-error",
  default: "bg-muted text-foreground",
};

const accentDotToneClass: Record<string, string> = {
  primary: "bg-primary",
  info: "bg-secondary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-error",
  default: "bg-muted-foreground",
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
        "rounded-[7px] border border-border bg-card p-6 transition-colors",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        {icon ? (
          <div className={cn("flex h-12 w-12 items-center justify-center rounded-[7px] shrink-0", iconTone)}>
            {icon}
          </div>
        ) : (
          <div className="h-12 w-12 rounded-[7px] bg-muted shrink-0" />
        )}
        <span className={cn("h-2.5 w-2.5 rounded-full", dotTone)} />
      </div>

      <div className="mt-5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <span className="text-sm font-medium text-muted-foreground block truncate">
            {label}
          </span>
          <h4 className="mt-1 text-2xl font-semibold text-foreground tracking-tight truncate">
            {value}
          </h4>
        </div>
        {badge && <div className="shrink-0">{badge}</div>}
      </div>
    </div>
  );
}
