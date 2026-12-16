"use client";

import React from "react";
import { useSidebar } from "@/context/SidebarContext";

export default function Backdrop() {
  const { isMobileOpen, closeMobileSidebar } = useSidebar();

  if (!isMobileOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-gray-900/50 backdrop-blur-xs lg:hidden"
      onClick={closeMobileSidebar}
      aria-hidden="true"
    />
  );
}
