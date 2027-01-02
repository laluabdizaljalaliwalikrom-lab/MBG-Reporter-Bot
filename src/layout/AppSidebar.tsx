"use client";

import React from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import { useSidebar } from "@/context/SidebarContext";
import { cn } from "@/utils/cn";
import SiGiziLogo from "@/components/shared/SiGiziLogo";
import { prefetchJson } from "@/lib/client-cache";
import { canAccessTab } from "@/lib/rbac";
import type { DashboardTab } from "@/types/dashboard";

interface NavItem {
  id: DashboardTab;
  label: string;
  icon: string;
  badge?: string;
}

const MENU_UTAMA: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: "solar:widget-2-linear" },
  { id: "laporan", label: "Laporan Harian", icon: "solar:document-add-linear" },
  { id: "mingguan", label: "Laporan Mingguan", icon: "solar:documents-linear" },
  { id: "riwayat", label: "Riwayat Laporan", icon: "solar:history-linear" },
];

const DAPUR_LOGISTIK: NavItem[] = [
  { id: "menu", label: "Menu Planner", icon: "solar:chef-hat-linear", badge: "AI" },
  { id: "po", label: "Preorder Bahan (PO)", icon: "solar:cart-large-minimalistic-linear" },
  { id: "operasional", label: "Operasional Dapur", icon: "solar:plate-linear" },
  { id: "stok", label: "Manajemen Stok", icon: "solar:box-linear" },
  { id: "stiker", label: "Stiker Ompreng", icon: "solar:printer-linear" },
];

const PENERIMA_SDM: NavItem[] = [
  { id: "penerima", label: "Penerima Manfaat", icon: "solar:users-group-rounded-linear" },
  { id: "absensi", label: "Absensi & Ompreng", icon: "solar:user-check-rounded-linear" },
  { id: "keuangan", label: "Keuangan BPK", icon: "solar:wallet-money-linear" },
  { id: "rekap", label: "Rekap Distribusi", icon: "solar:chart-square-linear" },
];

const SISTEM_NAV: NavItem[] = [
  { id: "sistem", label: "Manajemen Sistem", icon: "solar:shield-keyhole-linear" },
  { id: "pengaturan", label: "Pengaturan", icon: "solar:settings-linear" },
];

interface AppSidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  permissions?: string[];
  roleName?: string;
}

function AppSidebar({ activeTab, onSelectTab, permissions, roleName }: AppSidebarProps) {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, closeMobileSidebar } = useSidebar();

  const showFull = isExpanded || isHovered || isMobileOpen;

  const handleNavClick = (tab: DashboardTab) => {
    onSelectTab(tab);
    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleNavHover = (tab: DashboardTab) => {
    if (tab === "keuangan") {
      prefetchJson("/api/keuangan");
      prefetchJson("/api/purchase-orders?summary=1");
    } else if (tab === "po") {
      prefetchJson("/api/purchase-orders");
      prefetchJson("/api/sistem/suppliers");
    } else if (tab === "operasional") {
      prefetchJson("/api/purchase-orders");
      prefetchJson("/api/sistem/suppliers");
      prefetchJson("/api/keuangan");
      prefetchJson("/api/sistem/users");
    } else if (tab === "stok") {
      prefetchJson("/api/stok?item_type=bahan_baku&limit=1000");
    } else if (tab === "penerima") {
      prefetchJson("/api/kelompok-penerima-manfaat");
    } else if (tab === "menu") {
      prefetchJson("/api/menus");
      prefetchJson("/api/menus/holidays");
    } else if (tab === "rekap") {
      prefetchJson("/api/rekapan/summary");
    } else if (tab === "sistem") {
      prefetchJson("/api/sistem/users");
      prefetchJson("/api/sistem/roles");
      prefetchJson("/api/sistem/positions");
      prefetchJson("/api/sistem/suppliers");
    } else if (tab === "dashboard") {
      prefetchJson("/api/keuangan");
      prefetchJson("/api/purchase-orders?summary=1");
      prefetchJson("/api/stok?balances_only=1");
    }
  };

  const renderGroup = (title: string, items: NavItem[]) => {
    const allowedItems = permissions
      ? items.filter((it) => canAccessTab(permissions, it.id, roleName))
      : items;
    if (allowedItems.length === 0) return null;
    return (
    <div>
      <h5
        className={cn(
          "mb-1.5 text-xs font-bold uppercase leading-[21px] text-sidebar-foreground",
          !showFull ? "lg:text-center" : "px-2"
        )}
      >
        {showFull ? title : "•••"}
      </h5>
      <ul className="flex flex-col gap-0.5">
        {allowedItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleNavClick(item.id)}
                onMouseEnter={() => handleNavHover(item.id)}
                title={item.label}
                className={cn(
                  "flex w-full items-center gap-3 rounded-[7px] px-3 py-2.5 text-sm font-normal transition-colors duration-150",
                  !showFull && "lg:justify-center lg:px-0",
                  isActive
                    ? "bg-primary text-white font-medium"
                    : "text-sidebar-foreground hover:bg-lightprimary hover:text-primary"
                )}
              >
                <Icon icon={item.icon} width={21} height={21} className="shrink-0" />
                {showFull && (
                  <span className="flex-1 truncate text-left">{item.label}</span>
                )}
                {showFull && item.badge && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase leading-none",
                      isActive
                        ? "bg-white/25 text-white"
                        : "bg-lightsecondary text-secondary"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
    );
  };

  return (
    <aside
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        "fixed top-0 left-0 z-50 flex h-screen flex-col border-r border-border bg-card text-foreground shadow-xl lg:shadow-none transition-all duration-300 ease-in-out select-none print:hidden",
        showFull ? "w-[270px]" : "w-[82px]",
        isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
    >
      {/* TailwindAdmin Brand Logo */}
      <div
        className={cn(
          "flex h-[70px] items-center px-6 shrink-0",
          !showFull ? "lg:justify-center lg:px-0" : "justify-between"
        )}
      >
        <button
          type="button"
          onClick={() => handleNavClick("dashboard")}
          className="flex items-center text-left overflow-hidden"
        >
          <SiGiziLogo compact={!showFull} />
        </button>

        <button
          type="button"
          onClick={closeMobileSidebar}
          className="lg:hidden p-1.5 rounded-full text-muted-foreground hover:bg-lightprimary hover:text-primary"
          aria-label="Tutup Menu"
        >
          <Icon icon="solar:close-circle-linear" width={20} height={20} />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex flex-1 flex-col overflow-y-auto px-5 py-2 space-y-5">
        {renderGroup("Home", MENU_UTAMA)}
        {renderGroup("Dapur & Logistik", DAPUR_LOGISTIK)}
        {renderGroup("Penerima & Keuangan", PENERIMA_SDM)}
        {renderGroup("Sistem", SISTEM_NAV)}
      </div>

      {/* TailwindAdmin Bottom Card & Copyright */}
      {showFull && (
        <div className="px-5 py-4 space-y-3">
          <Link
            href="/menu"
            target="_blank"
            className="flex items-center justify-between gap-2 rounded-lg bg-lightprimary px-4 py-3 text-xs hover:bg-primary/15 transition-colors"
          >
            <div className="min-w-0">
              <span className="block text-sm font-semibold text-foreground truncate">
                Portal Menu Publik
              </span>
              <span className="text-[11px] text-muted-foreground block truncate">
                Buka halaman /menu
              </span>
            </div>
            <Icon icon="solar:square-top-down-linear" width={18} height={18} className="text-primary shrink-0" />
          </Link>
          <p className="text-center text-[11px] text-muted-foreground">
            &copy; 2026 MyGizi &middot; <span className="font-semibold text-foreground">tanpaharta007</span>
          </p>
        </div>
      )}
    </aside>
  );
}

export default React.memo(AppSidebar);
