"use client";

import React from "react";
import {
  ClipboardList,
  Database,
  LayoutDashboard,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import SbPageHeader from "@/components/ui/SbPageHeader";
import SbStatCard from "@/components/ui/SbStatCard";
import SbCard from "@/components/ui/SbCard";
import type { Report } from "@/types/report";
import type { DashboardMetrics } from "@/types/dashboard";

interface DashboardOverviewTabProps {
  metrics: DashboardMetrics;
  todayCount: number;
  activeSppgCount: number;
  b3Totals: { balita: number; bumil: number; busui: number };
  reports: Report[];
  reportsLoading: boolean;
  onSelectReport: (report: Report) => void;
  onNavigateToRiwayat: () => void;
}

export default function DashboardOverviewTab({
  metrics,
  todayCount,
  activeSppgCount,
  b3Totals,
  reports,
  reportsLoading,
  onSelectReport,
  onNavigateToRiwayat,
}: DashboardOverviewTabProps) {
  const totalPortions = metrics.large + metrics.small;
  const largePercent = totalPortions > 0 ? (metrics.large / totalPortions) * 100 : 0;
  const smallPercent = totalPortions > 0 ? (metrics.small / totalPortions) * 100 : 0;

  return (
    <>
      <SbPageHeader
        title="Dashboard Utama"
        subtitle="Ringkasan kinerja distribusi Makanan Bergizi Gratis (MBG) & SPPG hari ini."
        icon={<LayoutDashboard size={20} className="text-sb-primary" />}
      />

      {/* ROW 1: KEY METRICS - SB ADMIN 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SbStatCard
          label="Total Penerima"
          value={metrics.total.toLocaleString("id-ID")}
          tone="primary"
          icon={<Users size={28} />}
        />
        <SbStatCard
          label="Laporan Hari Ini"
          value={todayCount}
          tone="success"
          icon={<ClipboardList size={28} />}
        />
        <SbStatCard
          label="SPPG Aktif"
          value={activeSppgCount}
          tone="info"
          icon={<Database size={28} />}
        />
        <SbStatCard
          label="Total Porsi"
          value={totalPortions.toLocaleString("id-ID")}
          tone="warning"
          icon={<UtensilsCrossed size={28} />}
        />
      </div>

      {/* ROW 2: BREAKDOWN */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Portion breakdown */}
        <SbCard
          title="Distribusi Porsi Makanan"
          subtitle="Sekolah (PAUD - SMA)"
        >
          <div className="space-y-4 pt-1">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#4e73df] uppercase tracking-wide">
                  Porsi Besar (SD 4-6, SMP, SMA)
                </span>
                <span className="text-xs font-bold text-[#5a5c69] dark:text-gray-200 font-mono">
                  {metrics.large.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="w-full h-4 bg-[#eaecf4] dark:bg-gray-700 rounded-[0.35rem] overflow-hidden">
                <div
                  className="h-full bg-[#4e73df] transition-all duration-500"
                  style={{ width: `${largePercent}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#1cc88a] uppercase tracking-wide">
                  Porsi Kecil (PAUD-TK, SD 1-3)
                </span>
                <span className="text-xs font-bold text-[#5a5c69] dark:text-gray-200 font-mono">
                  {metrics.small.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="w-full h-4 bg-[#eaecf4] dark:bg-gray-700 rounded-[0.35rem] overflow-hidden">
                <div
                  className="h-full bg-[#1cc88a] transition-all duration-500"
                  style={{ width: `${smallPercent}%` }}
                />
              </div>
            </div>
          </div>
        </SbCard>

        {/* PMT B3 breakdown */}
        <SbCard
          title="Penerima PMT B3 (Ibu & Balita)"
          subtitle="B3 Rentan Gizi"
        >
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="p-3 bg-[#f8f9fc] dark:bg-gray-900 border-l-[0.25rem] border-l-[#f6c23e] border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] text-center shadow-sm">
              <span className="text-[10px] font-bold text-[#f6c23e] uppercase tracking-wider block">
                Balita
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#5a5c69] dark:text-gray-100 mt-0.5 block">
                {b3Totals.balita.toLocaleString("id-ID")}
              </span>
            </div>
            <div className="p-3 bg-[#f8f9fc] dark:bg-gray-900 border-l-[0.25rem] border-l-[#e74a3b] border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] text-center shadow-sm">
              <span className="text-[10px] font-bold text-[#e74a3b] uppercase tracking-wider block">
                Bumil
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#5a5c69] dark:text-gray-100 mt-0.5 block">
                {b3Totals.bumil.toLocaleString("id-ID")}
              </span>
            </div>
            <div className="p-3 bg-[#f8f9fc] dark:bg-gray-900 border-l-[0.25rem] border-l-[#36b9cc] border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] text-center shadow-sm">
              <span className="text-[10px] font-bold text-[#36b9cc] uppercase tracking-wider block">
                Busui
              </span>
              <span className="text-base sm:text-lg font-extrabold text-[#5a5c69] dark:text-gray-100 mt-0.5 block">
                {b3Totals.busui.toLocaleString("id-ID")}
              </span>
            </div>
          </div>
        </SbCard>
      </div>

      {/* ROW 3: RECENT REPORTS */}
      <SbCard title="Laporan Terbaru" subtitle="5 aktivitas SPPG terkini">
        <div className="flex items-center justify-between mb-3 -mt-2">
          <span className="text-xs text-[#858796] dark:text-gray-400">Ringkasan aktivitas hari ini</span>
          <button
            onClick={onNavigateToRiwayat}
            className="text-xs font-bold text-[#4e73df] hover:underline transition-colors"
          >
            Lihat Semua &rarr;
          </button>
        </div>
        {reportsLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-full p-3 bg-[#f8f9fc] dark:bg-gray-900 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] animate-pulse"
              >
                <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3 mb-2" />
                <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : reports.length > 0 ? (
          <div className="space-y-2">
            {[...reports]
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 5)
              .map((report) => (
                <button
                  key={report.id}
                  onClick={() => onSelectReport(report)}
                  className="w-full flex items-center justify-between p-3 bg-white hover:bg-[#f8f9fc] dark:bg-gray-900 dark:hover:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] transition-all text-left shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#4e73df] truncate">{report.sppgName}</p>
                    <p className="text-[11px] text-[#858796] dark:text-gray-400 mt-0.5">
                      {report.date} &middot; {report.totalBeneficiaries.toLocaleString("id-ID")} penerima
                    </p>
                  </div>
                  <span
                    className={`shrink-0 ml-3 inline-flex items-center px-2 py-0.5 rounded-[0.25rem] text-[10px] font-bold text-white ${
                      report.status === "Draft"
                        ? "bg-[#f6c23e]"
                        : report.status === "Approved"
                        ? "bg-[#4e73df]"
                        : "bg-[#1cc88a]"
                    }`}
                  >
                    {report.status}
                  </span>
                </button>
              ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-xs text-[#858796] dark:text-gray-400">Belum ada laporan tersedia.</p>
          </div>
        )}
      </SbCard>
    </>
  );
}
