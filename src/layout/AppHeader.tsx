"use client";

import React, { useEffect, useRef, useState } from "react";
import { Icon } from "@iconify/react";
import { useSidebar } from "@/context/SidebarContext";
import { useTheme } from "@/context/ThemeContext";
import { usePeriod } from "@/context/PeriodContext";
import { canAccessTab } from "@/lib/rbac";
import type { DashboardTab } from "@/types/dashboard";

const QUICK_TABS: { id: DashboardTab; label: string; group: string }[] = [
  { id: "dashboard", label: "Dashboard Utama", group: "Home" },
  { id: "laporan", label: "Input Laporan Harian", group: "Home" },
  { id: "mingguan", label: "Laporan Mingguan", group: "Home" },
  { id: "riwayat", label: "Riwayat Laporan", group: "Home" },
  { id: "menu", label: "Menu Planner (Ahli Gizi)", group: "Dapur & Logistik" },
  { id: "po", label: "Preorder Bahan Baku (PO)", group: "Dapur & Logistik" },
  { id: "operasional", label: "Operasional Dapur", group: "Dapur & Logistik" },
  { id: "stok", label: "Manajemen Stok", group: "Dapur & Logistik" },
  { id: "stiker", label: "Cetak Stiker Ompreng", group: "Dapur & Logistik" },
  { id: "penerima", label: "Data Penerima Manfaat", group: "Penerima & Keuangan" },
  { id: "absensi", label: "Absensi Relawan & Ompreng", group: "Penerima & Keuangan" },
  { id: "keuangan", label: "Keuangan, BKU, LPDH & Triwulan", group: "Penerima & Keuangan" },
  { id: "rekap", label: "Rekap Distribusi", group: "Penerima & Keuangan" },
  { id: "sistem", label: "Manajemen Sistem, SPPG & Periode", group: "Sistem" },
  { id: "pengaturan", label: "Pengaturan Sistem & AI", group: "Sistem" },
  { id: "profil", label: "Profil Saya", group: "Akun" },
];

interface AppHeaderProps {
  userName: string;
  userRole?: string;
  permissions?: string[];
  roleName?: string;
  onSelectTab: (tab: DashboardTab) => void;
  onOpenChangePassword?: () => void;
  onLogout?: () => void;
}

function AppHeader({
  userName,
  userRole = "Admin SPPG • BGN",
  permissions,
  roleName,
  onSelectTab,
  onOpenChangePassword,
  onLogout,
}: AppHeaderProps) {
  const { isMobileOpen, toggleSidebar, toggleMobileSidebar } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const { periods, activePeriodId, setActivePeriodId } = usePeriod();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [isSticky, setIsSticky] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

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
      if (event.key === "Escape") setUserMenuOpen(false);
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleScroll = () => setIsSticky(window.scrollY > 24);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const allowedQuickTabs = permissions
    ? QUICK_TABS.filter((t) => canAccessTab(permissions, t.id, roleName))
    : QUICK_TABS;

  const filteredTabs = searchQuery.trim()
    ? allowedQuickTabs.filter(
        (t) =>
          t.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          t.group.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  return (
    <header
      className={`sticky top-0 z-30 flex h-[70px] w-full transition-shadow duration-200 print:hidden ${
        isSticky ? "bg-background shadow-md" : "bg-background"
      }`}
    >
      <div className="flex grow items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Toggle + Search */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            type="button"
            onClick={handleToggle}
            aria-label="Toggle Sidebar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
          >
            <Icon
              icon={isMobileOpen ? "solar:close-circle-linear" : "tabler:menu-2"}
              width={20}
              height={20}
            />
          </button>

          <div className="relative hidden md:block w-full max-w-[280px]">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <Icon icon="solar:magnifer-linear" width={18} height={18} />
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
              placeholder="Search..."
              className="h-9 w-full rounded-md border border-border bg-transparent pl-9 pr-12 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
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
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <Icon icon="solar:close-circle-linear" width={15} height={15} />
              </button>
            ) : (
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-lightprimary px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                Ctrl K
              </span>
            )}

            {searchFocused && filteredTabs.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 max-h-72 overflow-y-auto rounded-[7px] border border-border bg-popover p-1.5 shadow-lg z-50">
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
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs hover:bg-lightprimary hover:text-primary transition-colors"
                  >
                    <span className="font-semibold">{item.label}</span>
                    <span className="text-[11px] text-muted-foreground">{item.group}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Period + Theme + User Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {(() => {
            const activePeriods = periods.filter((p) => p.status === "active");
            const visiblePeriods = activePeriods.length > 0 ? activePeriods : periods;
            if (visiblePeriods.length === 0) return null;
            return (
              <div className="flex h-9 items-center gap-1.5 rounded-[7px] border border-border bg-lightprimary/60 px-2 sm:px-3">
                <Icon icon="solar:calendar-linear" width={15} height={15} className="text-primary shrink-0" />
                <select
                  value={activePeriodId}
                  onChange={(e) => setActivePeriodId(e.target.value)}
                  title="Periode Operasional Aktif"
                  aria-label="Pilih Periode Operasional"
                  className="bg-transparent text-[11px] sm:text-xs font-semibold text-foreground outline-none max-w-[130px] sm:max-w-[180px] truncate cursor-pointer"
                >
                  {visiblePeriods.map((p) => (
                    <option key={p.id} value={p.id} className="bg-card text-foreground">
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            );
          })()}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Dark/Light Mode"
            className="flex h-10 w-10 items-center justify-center rounded-full text-foreground dark:text-muted-foreground hover:bg-lightprimary hover:text-primary dark:hover:text-primary transition-colors"
            title={theme === "dark" ? "Beralih ke Mode Terang" : "Beralih ke Mode Gelap"}
          >
            <Icon
              icon={theme === "dark" ? "solar:sun-bold-duotone" : "tabler:moon"}
              width={20}
              height={20}
            />
          </button>

          {/* Profile Dropdown (compact circular avatar like TailwindAdmin) */}
          <div ref={userMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              title={`${userName} — ${userRole}`}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-lightprimary transition-colors"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white font-semibold text-sm">
                {(userName || "P").charAt(0).toUpperCase()}
              </div>
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-56 rounded-[7px] border border-border bg-popover p-1.5 shadow-lg z-50"
              >
                <div className="px-3 py-2 border-b border-border">
                  <span className="block text-xs font-bold text-foreground truncate">
                    {userName}
                  </span>
                  <span className="block text-[11px] text-muted-foreground truncate">
                    {userRole}
                  </span>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setUserMenuOpen(false);
                    onSelectTab("profil");
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                >
                  <Icon icon="solar:user-circle-linear" width={16} height={16} />
                  <span>Profil Saya</span>
                </button>
                {onOpenChangePassword && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onOpenChangePassword();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                  >
                    <Icon icon="solar:lock-password-linear" width={16} height={16} />
                    <span>Ganti Password</span>
                  </button>
                )}
                {onLogout && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setUserMenuOpen(false);
                      onLogout();
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold text-error hover:bg-lighterror transition-colors"
                  >
                    <Icon icon="solar:logout-2-linear" width={16} height={16} />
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

export default React.memo(AppHeader);
