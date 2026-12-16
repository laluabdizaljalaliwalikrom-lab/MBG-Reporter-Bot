"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, LogOut, Menu, Moon, Search, Sun, X } from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { useTheme } from "@/context/ThemeContext";
import { usePeriod } from "@/context/PeriodContext";
import type { DashboardTab } from "@/types/dashboard";

const QUICK_TABS: { id: DashboardTab; label: string; group: string }[] = [
  { id: "dashboard", label: "Dashboard Utama", group: "Menu Utama" },
  { id: "laporan", label: "Input Laporan Harian", group: "Menu Utama" },
  { id: "mingguan", label: "Laporan Mingguan", group: "Menu Utama" },
  { id: "riwayat", label: "Riwayat Laporan", group: "Menu Utama" },
  { id: "sppg", label: "Master Data SPPG", group: "Master Data" },
  { id: "penerima", label: "Data Penerima Manfaat", group: "Master Data" },
  { id: "menu", label: "Menu Planner (Ahli Gizi)", group: "Fitur Pendukung" },
  { id: "po", label: "Preorder Bahan Baku (PO)", group: "Fitur Pendukung" },
  { id: "operasional", label: "Operasional Dapur & Mutu", group: "Fitur Pendukung" },
  { id: "stok", label: "Manajemen Stok & Kartu Stok", group: "Fitur Pendukung" },
  { id: "absensi", label: "Absensi Relawan & Ompreng", group: "Fitur Pendukung" },
  { id: "keuangan", label: "Keuangan, BKU, LPDH & Payroll", group: "Fitur Pendukung" },
  { id: "rekap", label: "Rekap Distribusi", group: "Fitur Pendukung" },
  { id: "stiker", label: "Cetak Stiker Ompreng", group: "Fitur Pendukung" },
  { id: "sistem", label: "Manajemen Sistem & Periode", group: "Sistem" },
  { id: "pengaturan", label: "Pengaturan Sistem & AI", group: "Sistem" },
];

interface AppHeaderProps {
  userName: string;
  userRole?: string;
  onSelectTab: (tab: DashboardTab) => void;
  onLogout?: () => void;
}

export default function AppHeader({ userName, userRole = "Admin SPPG • BGN", onSelectTab, onLogout }: AppHeaderProps) {
  const { isMobileOpen, toggleSidebar, toggleMobileSidebar } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const { periods, activePeriodId, setActivePeriodId } = usePeriod();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleToggle = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      toggleSidebar();
    } else {
      toggleMobileSidebar();
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filteredTabs = searchQuery.trim()
    ? QUICK_TABS.filter(
        (t) =>
          t.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.group.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  return (
    <header className="sticky top-0 z-30 flex w-full border-b border-gray-200 bg-white/95 backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900/95 print:hidden">
      <div className="flex grow items-center justify-between px-4 py-3 sm:px-6">
        {/* Left: Sidebar Toggle + Quick Search */}
        <div className="flex items-center gap-3 flex-1">
          <button
            type="button"
            onClick={handleToggle}
            aria-label="Toggle Sidebar"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200 transition-colors"
          >
            {isMobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          {/* Quick Jump Search Bar (TailAdmin Cmd+K style) */}
          <div className="relative hidden md:block w-full max-w-sm">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Cari menu atau modul..."
              className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50/70 pl-10 pr-14 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-800 dark:bg-white/[0.03] dark:text-white/90 dark:placeholder:text-gray-500 dark:focus:border-brand-600 transition-all"
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 rounded-md border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-gray-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
              Ctrl K
            </span>

            {searchFocused && filteredTabs.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-gray-200 bg-white p-1.5 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900 z-50">
                {filteredTabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelectTab(item.id);
                      setSearchQuery("");
                      setSearchFocused(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-brand-50 dark:hover:bg-white/5 transition-colors"
                  >
                    <span className="font-semibold text-gray-800 dark:text-gray-100">{item.label}</span>
                    <span className="text-[10px] text-gray-400">{item.group}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Global Period Selector + BGN Badge + Theme Toggle + User Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          {periods.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80 px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand-700 dark:text-bgn-gold shrink-0" />
              <select
                value={activePeriodId}
                onChange={(e) => setActivePeriodId(e.target.value)}
                title="Periode Operasional Aktif (Dapur Online)"
                className="bg-transparent text-xs font-semibold text-gray-800 dark:text-gray-100 outline-none max-w-[185px] cursor-pointer"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-bgn-gold/40 bg-bgn-gold-50 dark:bg-bgn-gold/10 px-3 py-1 text-[11px] font-semibold text-bgn-gold-600 dark:text-bgn-gold">
            <span className="h-1.5 w-1.5 rounded-full bg-bgn-green animate-pulse" />
            <span>SPPG Live</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Dark/Light Mode"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white transition-colors"
            title={theme === "dark" ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}
          >
            {theme === "dark" ? <Sun className="w-4 h-4 text-bgn-gold" /> : <Moon className="w-4 h-4" />}
          </button>

          <div className="h-6 w-px bg-gray-200 dark:bg-gray-800 hidden sm:block" />

          <div className="flex items-center gap-2.5 pl-0.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-bgn-navy text-bgn-gold font-bold text-sm shadow-theme-xs ring-2 ring-bgn-gold/25">
              {(userName || "P").charAt(0).toUpperCase()}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <span className="block text-sm font-semibold text-gray-800 dark:text-white/90">
                {userName}
              </span>
              <span className="block text-[11px] text-gray-500 dark:text-gray-400">
                {userRole}
              </span>
            </div>
          </div>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Keluar dari Akun"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-800 px-2.5 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-error-50 hover:text-error-600 hover:border-error-200 dark:hover:bg-error-500/10 dark:hover:text-error-400 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Keluar</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
