import React from "react";
import { cn } from "@/utils/cn";

interface ComponentCardProps {
  title: string;
  children: React.ReactNode;
  className?: string;
  desc?: string;
  actions?: React.ReactNode;
}

const ComponentCard: React.FC<ComponentCardProps> = ({
  title,
  children,
  className = "",
  desc = "",
  actions,
}) => {
  return (
    <div
      className={cn(
        "rounded-[7px] border border-border bg-card text-card-foreground w-full",
        className
      )}
    >
      {/* Card Header */}
      <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="card-title">{title}</h3>
          {desc && (
            <p className="mt-1 text-sm text-muted-foreground font-normal">{desc}</p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="border-t border-border p-6">
        <div className="space-y-5">{children}</div>
      </div>
    </div>
  );
};

export default ComponentCard;
