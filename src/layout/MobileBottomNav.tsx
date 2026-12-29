"use client";

import React from "react";
import { Icon } from "@iconify/react";
import { useSidebar } from "@/context/SidebarContext";
import { prefetchJson } from "@/lib/client-cache";
import { canAccessTab } from "@/lib/rbac";
import type { DashboardTab } from "@/types/dashboard";

interface MobileBottomNavProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  permissions?: string[];
  roleName?: string;
}

const THUMB_ITEMS: Array<{
  id: DashboardTab;
  label: string;
  icon: string;
  activeIcon: string;
}> = [
  {
    id: "dashboard",
    label: "Home",
    icon: "solar:widget-2-linear",
    activeIcon: "solar:widget-2-bold",
  },
  {
    id: "laporan",
    label: "Laporan",
    icon: "solar:document-add-linear",
    activeIcon: "solar:document-add-bold",
  },
  {
    id: "keuangan",
    label: "Keuangan",
    icon: "solar:wallet-money-linear",
    activeIcon: "solar:wallet-money-bold",
  },
  {
    id: "po",
    label: "PO",
    icon: "solar:cart-large-minimalistic-linear",
    activeIcon: "solar:cart-large-minimalistic-bold",
  },
];

/**
 * Ergonomic Mobile Thumb-Zone Bottom Navigation Bar (lg:hidden).
 * Targets >= 44px height for comfortable one-handed mobile operation.
 */
export default function MobileBottomNav({ activeTab, onSelectTab, permissions, roleName }: MobileBottomNavProps) {
  const { isMobileOpen, toggleMobileSidebar } = useSidebar();
  const visibleItems = permissions
    ? THUMB_ITEMS.filter((it) => canAccessTab(permissions, it.id, roleName))
    : THUMB_ITEMS;

  const handlePrefetch = (tab: DashboardTab) => {
    if (tab === "keuangan") {
      prefetchJson("/api/keuangan");
      prefetchJson("/api/purchase-orders?summary=1");
    } else if (tab === "po") {
      prefetchJson("/api/purchase-orders");
    } else if (tab === "dashboard") {
      prefetchJson("/api/keuangan");
      prefetchJson("/api/purchase-orders?summary=1");
      prefetchJson("/api/stok?balances_only=1");
    }
  };

  return (
    <nav
      aria-label="Navigasi Cepat Mobile"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden border-t border-border bg-card/95 backdrop-blur-md print:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div
        className="grid h-[60px] max-w-lg mx-auto px-1"
        style={{ gridTemplateColumns: `repeat(${visibleItems.length + 1}, minmax(0, 1fr))` }}
      >
        {visibleItems.map((item) => {
          const isActive = activeTab === item.id && !isMobileOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onTouchStart={() => handlePrefetch(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-[7px] transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                isActive ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive ? "bg-lightprimary text-primary" : ""
                }`}
              >
                <Icon icon={isActive ? item.activeIcon : item.icon} width={20} height={20} />
              </span>
              <span className="text-[11px] leading-none">{item.label}</span>
            </button>
          );
        })}

        {/* 5th Button: Open Full Sidebar Drawer */}
        <button
          type="button"
          onClick={toggleMobileSidebar}
          aria-expanded={isMobileOpen}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-[7px] transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
            isMobileOpen ? "text-primary font-semibold" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <span
            className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
              isMobileOpen ? "bg-lightprimary text-primary" : ""
            }`}
          >
            <Icon
              icon={isMobileOpen ? "solar:close-circle-bold" : "solar:hamburger-menu-linear"}
              width={20}
              height={20}
            />
          </span>
          <span className="text-[11px] leading-none">Menu</span>
        </button>
      </div>
    </nav>
  );
}
