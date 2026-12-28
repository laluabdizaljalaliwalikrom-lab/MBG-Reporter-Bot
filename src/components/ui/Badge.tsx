import React from "react";
import { cn } from "@/utils/cn";

type BadgeColor = "primary" | "success" | "error" | "warning" | "info" | "light" | "gold";

const colorClasses: Record<BadgeColor, string> = {
  primary: "bg-lightprimary text-primary",
  success: "bg-lightsuccess text-success",
  error: "bg-lighterror text-error",
  warning: "bg-lightwarning text-warning",
  info: "bg-lightinfo text-info",
  light: "bg-muted text-foreground",
  gold: "bg-lightwarning text-warning",
};

const solidColorClasses: Record<BadgeColor, string> = {
  primary: "bg-primary text-white",
  success: "bg-success text-white",
  error: "bg-error text-white",
  warning: "bg-warning text-white",
  info: "bg-info text-white",
  light: "bg-muted text-foreground",
  gold: "bg-warning text-white",
};

interface BadgeProps {
  children: React.ReactNode;
  color?: BadgeColor;
  variant?: "light" | "solid";
  size?: "sm" | "md";
  className?: string;
}

export default function Badge({
  children,
  color = "primary",
  variant = "light",
  size = "sm",
  className = "",
}: BadgeProps) {
  const palette = variant === "solid" ? solidColorClasses : colorClasses;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center gap-1 rounded-full font-medium",
        size === "sm" ? "px-3 py-0.5 text-xs" : "px-3 py-1 text-[13px]",
        palette[color],
        className
      )}
    >
      {children}
    </span>
  );
}
