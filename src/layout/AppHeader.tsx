"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, ChevronDown, LogOut, Menu, Moon, Search, Sun, X } from "lucide-react";
import { useSidebar } from "@/context/SidebarContext";
import { useTheme } from "@/context/ThemeContext";
import { usePeriod } from "@/context/PeriodContext";
import type { DashboardTab } from "@/types/dashboard";

const QUICK_TABS: { id: DashboardTab; label: string; group: string }[] = [
  { id: "dashboard", label: "Dashboard Utama", group: "Menu Utama" },
  { id: "laporan", label: "Input Laporan Harian", group: "Menu Utama" },
  { id: "mingguan", label: "Laporan Mingguan", group: "Menu Utama" },
  { id: "riwayat", label: "Riwayat Laporan", group: "Menu Utama" },
  { id: "menu", label: "Menu Planner (Ahli Gizi)", group: "Perencanaan & Dapur" },
  { id: "po", label: "Preorder Bahan Baku (PO)", group: "Perencanaan & Dapur" },
  { id: "operasional", label: "Operasional Dapur & Mutu", group: "Perencanaan & Dapur" },
  { id: "stok", label: "Manajemen Stok & Kartu Stok", group: "Perencanaan & Dapur" },
  { id: "stiker", label: "Cetak Stiker Ompreng", group: "Perencanaan & Dapur" },
  { id: "penerima", label: "Data Penerima Manfaat", group: "Penerima & SDM" },
  { id: "absensi", label: "Absensi Relawan & Ompreng", group: "Penerima & SDM" },
  { id: "keuangan", label: "Keuangan, BKU, LPDH & Payroll", group: "Penerima & SDM" },
  { id: "rekap", label: "Rekap Distribusi", group: "Penerima & SDM" },
  { id: "sistem", label: "Manajemen Sistem, SPPG & Periode", group: "Sistem" },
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
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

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
    <header className="sticky top-0 z-30 flex h-[70px] w-full border-b border-gray-200 bg-white/95 backdrop-blur-sm dark:border-gray-800 dark:bg-gray-900/95 print:hidden">
      <div className="flex grow items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Sidebar Toggle + Quick Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={handleToggle}
            aria-label="Toggle Sidebar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-200 transition-colors"
          >
            {isMobileOpen ? <X className="w-[18px] h-[18px]" /> : <Menu className="w-[18px] h-[18px]" />}
          </button>

          {/* Quick Jump Search Bar (TailAdmin Cmd+K style) */}
          <div className="relative hidden md:block w-full max-w-xs lg:max-w-sm">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchQuery("");
                  setSearchFocused(false);
                  inputRef.current?.blur();
                }
              }}
              placeholder="Cari menu atau modul..."
              className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50/70 pl-9 pr-14 text-xs font-medium text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-800 dark:bg-white/[0.03] dark:text-white/90 dark:placeholder:text-gray-500 dark:focus:border-brand-600 transition-all"
            />
            {searchQuery ? (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setSearchQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:bg-gray-200/70 hover:text-gray-600 dark:hover:bg-gray-700 dark:hover:text-gray-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-gray-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400">
                Ctrl K
              </span>
            )}

            {searchFocused && filteredTabs.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-gray-200 bg-white p-1.5 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900 z-50">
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
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {periods.length > 0 && (
            <div className="hidden md:flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/70 px-2.5">
              <Calendar className="w-3.5 h-3.5 text-brand-700 dark:text-bgn-gold shrink-0" />
              <select
                value={activePeriodId}
                onChange={(e) => setActivePeriodId(e.target.value)}
                title="Periode Operasional Aktif (Dapur Online)"
                className="bg-transparent text-xs font-semibold text-gray-800 dark:text-gray-100 outline-none max-w-[175px] cursor-pointer"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Dark/Light Mode"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white transition-colors"
            title={theme === "dark" ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}
          >
            {theme === "dark" ? <Sun className="w-4 h-4 text-bgn-gold" /> : <Moon className="w-4 h-4" />}
          </button>

          <div className="h-5 w-px bg-gray-200 dark:bg-gray-800 hidden sm:block mx-0.5" />

          {/* User Account Dropdown */}
          <div ref={userMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-xl px-1.5 py-1 hover:bg-gray-100/80 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-bgn-navy text-bgn-gold font-bold text-xs shadow-theme-xs ring-2 ring-bgn-gold/25">
                {(userName || "P").charAt(0).toUpperCase()}
              </div>
              <div className="hidden sm:block text-left leading-tight max-w-[140px]">
                <span className="block text-xs font-semibold text-gray-800 dark:text-white/90 truncate">
                  {userName}
                </span>
                <span className="block text-[10px] text-gray-500 dark:text-gray-400 truncate">
                  {userRole}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-150 ${
                  userMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-gray-200 bg-white p-1.5 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900 z-50"
              >
                <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-800">
                  <span className="block text-xs font-bold text-gray-800 dark:text-white truncate">
                    {userName}
                  </span>
                  <span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">
                    {userRole}
                  </span>
                </div>
                {onLogout && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-500/10 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Keluar</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
