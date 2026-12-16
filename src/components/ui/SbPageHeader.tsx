import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/utils/cn";

interface SbPageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export default function SbPageHeader({
  title,
  subtitle,
  icon,
  actions,
  className = "",
}: SbPageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2",
        className
      )}
    >
      <div>
        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-400 dark:text-gray-500 mb-1">
          <span>MBG Reporter</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-brand-600 dark:text-bgn-gold font-semibold">{title}</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-gray-800 dark:text-white/90 flex items-center gap-2.5 tracking-tight">
          {icon && (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-bgn-gold shrink-0">
              {icon}
            </span>
          )}
          <span>{title}</span>
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>
      )}
    </div>
  );
}
