import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

interface SbTableProps {
  children: ReactNode;
  className?: string;
}

export default function SbTable({ children, className = "" }: SbTableProps) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-[7px] border border-border bg-card text-card-foreground",
        className
      )}
    >
      {children}
    </div>
  );
}
