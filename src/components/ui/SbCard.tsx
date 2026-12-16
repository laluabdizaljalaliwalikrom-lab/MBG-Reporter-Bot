import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

interface SbCardProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
  contentClassName?: string;
}

export default function SbCard({
  children,
  title,
  subtitle,
  actions,
  className = "",
  contentClassName = "",
}: SbCardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-gray-200 bg-white shadow-theme-xs dark:border-gray-800 dark:bg-white/[0.03] transition-shadow",
        className
      )}
    >
      {(title || subtitle || actions) && (
        <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h3 className="m-0 text-base font-semibold text-gray-800 dark:text-white/90 truncate">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={cn("p-4 sm:p-6 text-gray-700 dark:text-gray-300", contentClassName)}>
        {children}
      </div>
    </div>
  );
}
