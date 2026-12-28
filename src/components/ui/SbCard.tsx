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
        "rounded-[7px] border border-border bg-card text-card-foreground w-full",
        className
      )}
    >
      {(title || subtitle || actions) && (
        <div className="px-6 py-5 border-b border-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h3 className="m-0 text-lg font-semibold text-foreground truncate">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={cn("p-6 text-foreground", contentClassName)}>
        {children}
      </div>
    </div>
  );
}
