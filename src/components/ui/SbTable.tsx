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
        "overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]",
        className
      )}
    >
      {children}
    </div>
  );
}
