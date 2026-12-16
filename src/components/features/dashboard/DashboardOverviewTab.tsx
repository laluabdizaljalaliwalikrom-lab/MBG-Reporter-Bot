"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ClipboardList,
  Database,
  LayoutDashboard,
  Truck,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import SbPageHeader from "@/components/ui/SbPageHeader";
import SbStatCard from "@/components/ui/SbStatCard";
import SbCard from "@/components/ui/SbCard";
import Badge from "@/components/ui/Badge";
import DistributionCharts from "@/components/features/dashboard/DistributionCharts";
import { usePeriod } from "@/context/PeriodContext";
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
  const { activePeriod } = usePeriod();
  const [erpSummary, setErpSummary] = useState<{
    saldoKas: number | null;
    lowStockCount: number;
    omprengTerkirim: number;
    omprengTotal: number;
  }>({
    saldoKas: null,
    lowStockCount: 0,
    omprengTerkirim: 0,
    omprengTotal: 0,
  });

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    Promise.allSettled([
      fetch("/api/keuangan").then((r) => r.json()),
      fetch("/api/stok").then((r) => r.json()),
      fetch(`/api/absensi/ompreng?tanggal=${today}`).then((r) => r.json()),
    ]).then(([kRes, sRes, oRes]) => {
      let saldoKas: number | null = null;
      if (kRes.status === "fulfilled" && kRes.value?.status === "success" && !kRes.value.needsMigration) {
        const bals = kRes.value.data?.balances || [];
        const trxs = kRes.value.data?.transactions || [];
        const awal = bals.reduce((a: number, b: { saldo_awal?: number }) => a + (Number(b.saldo_awal) || 0), 0);
        const masuk = trxs.filter((t: { tipe: string }) => t.tipe === "MASUK").reduce((a: number, b: { nominal?: number }) => a + (Number(b.nominal) || 0), 0);
        const keluar = trxs.filter((t: { tipe: string }) => t.tipe === "KELUAR").reduce((a: number, b: { nominal?: number }) => a + (Number(b.nominal) || 0), 0);
        saldoKas = awal + masuk - keluar;
      }

      let lowStockCount = 0;
      if (sRes.status === "fulfilled" && sRes.value?.status === "success" && Array.isArray(sRes.value.data?.balances)) {
        lowStockCount = sRes.value.data.balances.filter((b: { qty_saldo?: number; min_stok?: number }) => Number(b.qty_saldo) <= Number(b.min_stok || 5)).length;
      }

      let omprengTerkirim = 0;
      let omprengTotal = 0;
      if (oRes.status === "fulfilled" && oRes.value?.status === "success" && Array.isArray(oRes.value.data)) {
        omprengTotal = oRes.value.data.length;
        omprengTerkirim = oRes.value.data.filter((o: { status: string }) => o.status !== "Belum Dikirim").length;
      }

      setErpSummary({ saldoKas, lowStockCount, omprengTerkirim, omprengTotal });
    });
  }, []);

  const totalPortions = metrics.large + metrics.small;
  const largePercent = totalPortions > 0 ? (metrics.large / totalPortions) * 100 : 0;
  const smallPercent = totalPortions > 0 ? (metrics.small / totalPortions) * 100 : 0;

  return (
    <div className="space-y-6">
      <SbPageHeader
        title="Dashboard Utama"
        subtitle="Ringkasan kinerja distribusi Makanan Bergizi Gratis (MBG) & SPPG hari ini."
        icon={<LayoutDashboard className="w-5 h-5" />}
      />

      {/* ROW 1: TAILADMIN ECOMMERCE METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <SbStatCard
          label="Total Penerima Manfaat"
          value={metrics.total.toLocaleString("id-ID")}
          tone="primary"
          icon={<Users className="w-6 h-6" />}
          badge={<Badge color="primary">BGN</Badge>}
        />
        <SbStatCard
          label="Laporan Hari Ini"
          value={todayCount}
          tone="success"
          icon={<ClipboardList className="w-6 h-6" />}
          badge={<Badge color="success">Aktif</Badge>}
        />
        <SbStatCard
          label="SPPG Terdaftar"
          value={activeSppgCount}
          tone="info"
          icon={<Database className="w-6 h-6" />}
          badge={<Badge color="info">Unit</Badge>}
        />
        <SbStatCard
          label="Total Porsi Sekolah"
          value={totalPortions.toLocaleString("id-ID")}
          tone="warning"
          icon={<UtensilsCrossed className="w-6 h-6" />}
          badge={<Badge color="gold">Porsi</Badge>}
        />
      </div>

      {/* ROW 1.5: STATUS OPERASIONAL & KEUANGAN TERPADU (DAPUR ONLINE) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-bgn-gold shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">Periode Operasional</span>
            <span className="text-xs font-bold text-gray-800 dark:text-white truncate block">
              {activePeriod ? activePeriod.name : "Belum diset di Sistem"}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-bgn-green shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">Saldo Kas SPPG</span>
            <span className="text-sm font-bold text-gray-800 dark:text-white truncate block font-mono">
              {erpSummary.saldoKas !== null ? `Rp ${erpSummary.saldoKas.toLocaleString("id-ID")}` : "Rp 0"}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${erpSummary.lowStockCount > 0 ? "bg-error-50 text-error-600" : "bg-success-50 text-success-600"}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">Alert Stok Menipis</span>
            <span className="text-sm font-bold text-gray-800 dark:text-white truncate block">
              {erpSummary.lowStockCount} Item
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-bgn-sky shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">Ompreng Terkirim Hari Ini</span>
            <span className="text-sm font-bold text-gray-800 dark:text-white truncate block">
              {erpSummary.omprengTerkirim} / {erpSummary.omprengTotal} Unit
            </span>
          </div>
        </div>
      </div>

      {/* ROW 2: INTERACTIVE APEXCHARTS */}
      <DistributionCharts
        reports={reports}
        largeTotal={metrics.large}
        smallTotal={metrics.small}
        b3Totals={b3Totals}
      />

      {/* ROW 3: BREAKDOWN & RECENT REPORTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
        <div className="lg:col-span-5 space-y-4 md:space-y-6">
          <SbCard
            title="Distribusi Porsi Makanan"
            subtitle="Sekolah (PAUD - SMA)"
          >
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-brand-700 dark:text-brand-300">
                    Porsi Besar (SD 4–6, SMP, SMA)
                  </span>
                  <span className="text-xs font-bold text-gray-800 dark:text-white font-mono">
                    {metrics.large.toLocaleString("id-ID")} ({largePercent.toFixed(0)}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-500 rounded-full transition-all duration-500"
                    style={{ width: `${largePercent}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-success-600 dark:text-bgn-green">
                    Porsi Kecil (PAUD-TK, SD 1–3)
                  </span>
                  <span className="text-xs font-bold text-gray-800 dark:text-white font-mono">
                    {metrics.small.toLocaleString("id-ID")} ({smallPercent.toFixed(0)}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-bgn-green rounded-full transition-all duration-500"
                    style={{ width: `${smallPercent}%` }}
                  />
                </div>
              </div>
            </div>
          </SbCard>

          <SbCard
            title="Penerima PMT B3 (Ibu & Balita)"
            subtitle="Kelompok B3 Rentan Gizi"
          >
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-bgn-gold-50 dark:bg-bgn-gold/10 border border-bgn-gold/30 text-center">
                <span className="text-[11px] font-semibold text-bgn-gold-600 dark:text-bgn-gold block">
                  Balita
                </span>
                <span className="text-lg font-bold text-gray-800 dark:text-white mt-1 block">
                  {b3Totals.balita.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-error-50 dark:bg-error-500/10 border border-error-500/20 text-center">
                <span className="text-[11px] font-semibold text-error-600 dark:text-error-400 block">
                  Bumil
                </span>
                <span className="text-lg font-bold text-gray-800 dark:text-white mt-1 block">
                  {b3Totals.bumil.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-blue-light-50 dark:bg-blue-light-500/10 border border-blue-light-500/20 text-center">
                <span className="text-[11px] font-semibold text-blue-light-600 dark:text-bgn-sky block">
                  Busui
                </span>
                <span className="text-lg font-bold text-gray-800 dark:text-white mt-1 block">
                  {b3Totals.busui.toLocaleString("id-ID")}
                </span>
              </div>
            </div>
          </SbCard>
        </div>

        {/* RECENT REPORTS */}
        <div className="lg:col-span-7">
          <SbCard
            title="Laporan Terbaru"
            subtitle="5 aktivitas pelaporan SPPG terkini"
            actions={
              <button
                type="button"
                onClick={onNavigateToRiwayat}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:text-bgn-gold hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          >
            {reportsLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="w-full p-3.5 bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800 rounded-xl animate-pulse"
                  >
                    <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mb-2" />
                    <div className="h-2.5 bg-gray-200 dark:bg-gray-700 rounded w-1/3" />
                  </div>
                ))}
              </div>
            ) : reports.length > 0 ? (
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {[...reports]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 5)
                  .map((report) => (
                    <button
                      key={report.id}
                      type="button"
                      onClick={() => onSelectReport(report)}
                      className="w-full flex items-center justify-between py-3.5 px-2 -mx-2 rounded-xl hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors text-left"
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <p className="text-sm font-semibold text-gray-800 dark:text-white/90 truncate">
                          {report.sppgName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                          {report.date} &middot; {report.totalBeneficiaries.toLocaleString("id-ID")} penerima
                          {report.menu ? ` · ${report.menu}` : ""}
                        </p>
                      </div>
                      <Badge
                        color={
                          report.status === "Draft"
                            ? "warning"
                            : report.status === "Approved"
                            ? "primary"
                            : "success"
                        }
                      >
                        {report.status}
                      </Badge>
                    </button>
                  ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <p className="text-sm text-gray-500 dark:text-gray-400">Belum ada laporan tersedia.</p>
              </div>
            )}
          </SbCard>
        </div>
      </div>
    </div>
  );
}
