"use client";

import React from "react";
import { cn } from "@/utils/cn";

interface CardBoxProps {
  children: React.ReactNode;
  className?: string;
}

const CardBox: React.FC<CardBoxProps> = ({ children, className }) => {
  return (
    <div
      className={cn(
        "rounded-[7px] border border-border bg-card text-card-foreground w-full",
        className
      )}
    >
      {children}
    </div>
  );
};

export default CardBox;
