"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";

interface SbModalProps {
  open: boolean;
  onClose?: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  widthClassName?: string;
  className?: string;
}

export default function SbModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  widthClassName = "max-w-2xl",
  className = "",
}: SbModalProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  useEffect(() => {
    if (open && mounted) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [open, mounted]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px] transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={cn(
          "relative z-10 w-full bg-card border border-border rounded-[12px] shadow-lg overflow-hidden animate-modal-enter",
          widthClassName,
          className
        )}
      >
        {(title || subtitle) && (
          <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
            <div>
              {title && (
                <h3 className="text-base font-bold text-foreground">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                aria-label="Tutup"
              >
                <X size={17} />
              </button>
            )}
          </div>
        )}
        <div className="p-5 sm:p-6 text-foreground">{children}</div>
      </div>
    </div>,
    document.body
  );
}
