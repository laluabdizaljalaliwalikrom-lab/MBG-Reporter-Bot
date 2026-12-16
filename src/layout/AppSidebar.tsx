"use client";

import React from "react";
import Link from "next/link";
import {
  Boxes,
  ChefHat,
  ClipboardList,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Printer,
  Settings,
  Shield,
  ShoppingCart,
  UserCheck,
  Users,
  Utensils,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { cn } from "@/utils/cn";
import type { DashboardTab } from "@/types/dashboard";

interface NavItem {
  id: DashboardTab;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  badgeTone?: "gold" | "green";
}

const MENU_UTAMA: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-[18px] h-[18px]" /> },
  { id: "laporan", label: "Laporan Harian", icon: <ClipboardList className="w-[18px] h-[18px]" /> },
  { id: "mingguan", label: "Laporan Mingguan", icon: <FileText className="w-[18px] h-[18px]" /> },
  { id: "riwayat", label: "Riwayat Laporan", icon: <Clock className="w-[18px] h-[18px]" /> },
];

const DAPUR_LOGISTIK: NavItem[] = [
  { id: "menu", label: "Menu Planner", icon: <ChefHat className="w-[18px] h-[18px]" />, badge: "AI", badgeTone: "gold" },
  { id: "po", label: "Preorder Bahan (PO)", icon: <ShoppingCart className="w-[18px] h-[18px]" />, badge: "SPPG", badgeTone: "green" },
  { id: "operasional", label: "Operasional Dapur", icon: <Utensils className="w-[18px] h-[18px]" /> },
  { id: "stok", label: "Manajemen Stok", icon: <Boxes className="w-[18px] h-[18px]" /> },
  { id: "stiker", label: "Stiker Ompreng", icon: <Printer className="w-[18px] h-[18px]" /> },
];

const PENERIMA_SDM: NavItem[] = [
  { id: "penerima", label: "Penerima Manfaat", icon: <Users className="w-[18px] h-[18px]" /> },
  { id: "absensi", label: "Absensi & Ompreng", icon: <UserCheck className="w-[18px] h-[18px]" /> },
  { id: "keuangan", label: "Keuangan & LPDH", icon: <Wallet className="w-[18px] h-[18px]" /> },
  { id: "rekap", label: "Rekap Distribusi", icon: <FileSpreadsheet className="w-[18px] h-[18px]" /> },
];

const SISTEM_NAV: NavItem[] = [
  { id: "sistem", label: "Manajemen Sistem", icon: <Shield className="w-[18px] h-[18px]" /> },
  { id: "pengaturan", label: "Pengaturan", icon: <Settings className="w-[18px] h-[18px]" /> },
];

interface AppSidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
}

export default function AppSidebar({ activeTab, onSelectTab }: AppSidebarProps) {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered, closeMobileSidebar } = useSidebar();

  const showFull = isExpanded || isHovered || isMobileOpen;

  const handleNavClick = (tab: DashboardTab) => {
    onSelectTab(tab);
    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const renderGroup = (title: string, items: NavItem[]) => (
    <div>
      <h2
        className={cn(
          "mb-2 text-[10px] font-bold uppercase tracking-wider flex leading-4 text-gray-400 dark:text-gray-500",
          !showFull ? "lg:justify-center" : "px-3"
        )}
      >
        {showFull ? title : "•••"}
      </h2>
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                className={cn(
                  "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-all duration-150",
                  !showFull && "lg:justify-center lg:px-0",
                  isActive
                    ? "bg-brand-50/90 text-brand-700 font-semibold dark:bg-brand-500/15 dark:text-brand-300"
                    : "text-gray-700 hover:bg-gray-100/80 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white"
                )}
              >
                {/* BGN Gold active indicator bar */}
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-bgn-gold" />
                )}

                <span
                  className={cn(
                    "shrink-0 transition-colors",
                    isActive
                      ? "text-brand-700 dark:text-bgn-gold"
                      : "text-gray-500 group-hover:text-gray-700 dark:text-gray-400 dark:group-hover:text-gray-200"
                  )}
                >
                  {item.icon}
                </span>

                {showFull && (
                  <span className="flex-1 truncate text-left">{item.label}</span>
                )}

                {showFull && item.badge && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 text-[9px] font-bold uppercase rounded-full leading-none",
                      item.badgeTone === "gold"
                        ? "bg-bgn-gold-50 text-bgn-gold-600 border border-bgn-gold/40 dark:bg-bgn-gold/15 dark:text-bgn-gold"
                        : "bg-success-50 text-success-700 border border-success-500/25 dark:bg-success-500/15 dark:text-bgn-green"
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

  return (
    <aside
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        "fixed top-0 left-0 z-50 flex h-screen flex-col border-r border-gray-200 bg-white text-gray-900 transition-all duration-300 ease-in-out dark:border-gray-800 dark:bg-gray-900 select-none print:hidden",
        showFull ? "w-[268px]" : "w-[82px]",
        isMobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
    >
      {/* Brand Header (BGN Official Identity) */}
      <div
        className={cn(
          "flex h-[70px] items-center border-b border-gray-100 dark:border-gray-800 px-5 shrink-0",
          !showFull ? "lg:justify-center lg:px-0" : "justify-between"
        )}
      >
        <button
          type="button"
          onClick={() => handleNavClick("dashboard")}
          className="flex items-center gap-3 text-left overflow-hidden group"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bgn-navy text-bgn-gold shadow-theme-xs ring-2 ring-bgn-gold/30 group-hover:scale-105 transition-transform">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          {showFull && (
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-tight text-bgn-navy dark:text-white truncate">
                  MBG Reporter
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-bgn-gold shrink-0" />
              </div>
              <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block truncate">
                Badan Gizi Nasional
              </span>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={closeMobileSidebar}
          className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
          aria-label="Tutup Menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex flex-1 flex-col overflow-y-auto px-3.5 py-4 space-y-5 no-scrollbar">
        {renderGroup("Menu Utama", MENU_UTAMA)}
        {renderGroup("Perencanaan & Dapur", DAPUR_LOGISTIK)}
        {renderGroup("Penerima & SDM", PENERIMA_SDM)}
        {renderGroup("Sistem", SISTEM_NAV)}
      </div>

      {/* Sidebar Bottom Card (Public Menu Link) */}
      {showFull && (
        <div className="p-4 border-t border-gray-100 dark:border-gray-800">
          <Link
            href="/menu"
            target="_blank"
            className="flex items-center justify-between gap-2 rounded-xl bg-brand-25 dark:bg-white/[0.04] border border-brand-100 dark:border-gray-800 px-3.5 py-2.5 text-xs font-semibold text-brand-700 dark:text-gray-200 hover:bg-brand-50 dark:hover:bg-white/[0.08] transition-colors"
          >
            <div className="min-w-0">
              <span className="block font-bold text-bgn-navy dark:text-white truncate">Portal Menu Publik</span>
              <span className="text-[10px] text-gray-500 dark:text-gray-400 block truncate">Lihat halaman /menu</span>
            </div>
            <ExternalLink className="w-4 h-4 text-bgn-gold shrink-0" />
          </Link>
        </div>
      )}
    </aside>
  );
}
