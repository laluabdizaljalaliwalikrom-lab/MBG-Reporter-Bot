"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  ShoppingCart,
  Truck,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Badge from "@/components/ui/Badge";
import DistributionCharts from "@/components/features/dashboard/DistributionCharts";
import { usePeriod } from "@/context/PeriodContext";
import type { Report } from "@/types/report";
import type { DashboardMetrics, DashboardTab } from "@/types/dashboard";

interface DashboardOverviewTabProps {
  metrics: DashboardMetrics;
  todayCount: number;
  activeSppgCount?: number;
  b3Totals: { balita: number; bumil: number; busui: number };
  reports: Report[];
  reportsLoading: boolean;
  onSelectReport: (report: Report) => void;
  onNavigateToRiwayat: () => void;
  onNavigateTab?: (tab: DashboardTab) => void;
}

interface TodayMenuInfo {
  id: string;
  nama_menu: string;
  status_po?: string;
}

export default function DashboardOverviewTab({
  metrics,
  todayCount,
  b3Totals,
  reports,
  reportsLoading,
  onSelectReport,
  onNavigateToRiwayat,
  onNavigateTab,
}: DashboardOverviewTabProps) {
  const { activePeriod, activePeriodId } = usePeriod();
  const [todayLabel, setTodayLabel] = useState<string>("");
  const [todayMenu, setTodayMenu] = useState<TodayMenuInfo | null>(null);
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
    const now = new Date();
    const today = now.toISOString().split("T")[0];
    const formattedToday = now.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const menuUrl = activePeriodId
      ? `/api/menus?period_id=${encodeURIComponent(activePeriodId)}`
      : "/api/menus";

    Promise.allSettled([
      fetch("/api/keuangan").then((r) => r.json()),
      fetch("/api/stok").then((r) => r.json()),
      fetch(`/api/absensi/ompreng?tanggal=${today}`).then((r) => r.json()),
      fetch(menuUrl).then((r) => r.json()),
    ]).then(([kRes, sRes, oRes, mRes]) => {
      let saldoKas: number | null = null;
      if (
        kRes.status === "fulfilled" &&
        kRes.value?.status === "success" &&
        !kRes.value.needsMigration
      ) {
        const bals = kRes.value.data?.balances || [];
        const trxs = kRes.value.data?.transactions || [];
        const awal = bals.reduce(
          (a: number, b: { saldo_awal?: number }) => a + (Number(b.saldo_awal) || 0),
          0
        );
        const masuk = trxs
          .filter((t: { tipe: string }) => t.tipe === "MASUK")
          .reduce(
            (a: number, b: { nominal?: number }) => a + (Number(b.nominal) || 0),
            0
          );
        const keluar = trxs
          .filter((t: { tipe: string }) => t.tipe === "KELUAR")
          .reduce(
            (a: number, b: { nominal?: number }) => a + (Number(b.nominal) || 0),
            0
          );
        saldoKas = awal + masuk - keluar;
      }

      let lowStockCount = 0;
      if (
        sRes.status === "fulfilled" &&
        sRes.value?.status === "success" &&
        Array.isArray(sRes.value.data?.balances)
      ) {
        lowStockCount = sRes.value.data.balances.filter(
          (b: { qty_saldo?: number; min_stok?: number }) =>
            Number(b.qty_saldo) <= Number(b.min_stok || 5)
        ).length;
      }

      let omprengTerkirim = 0;
      let omprengTotal = 0;
      if (
        oRes.status === "fulfilled" &&
        oRes.value?.status === "success" &&
        Array.isArray(oRes.value.data)
      ) {
        omprengTotal = oRes.value.data.length;
        omprengTerkirim = oRes.value.data.filter(
          (o: { status: string }) => o.status !== "Belum Dikirim"
        ).length;
      }

      let matchedMenu: TodayMenuInfo | null = null;
      if (mRes.status === "fulfilled" && mRes.value?.status === "success") {
        const rows = Array.isArray(mRes.value.data) ? mRes.value.data : [];
        const found = rows.find(
          (m: { tanggal?: string | null; is_template?: boolean }) =>
            m.tanggal === today && !m.is_template
        );
        if (found) {
          matchedMenu = {
            id: found.id,
            nama_menu: found.nama_menu,
            status_po: found.menu_data?.status_po,
          };
        }
      }

      setTodayLabel(formattedToday);
      setTodayMenu(matchedMenu);
      setErpSummary({ saldoKas, lowStockCount, omprengTerkirim, omprengTotal });
    });
  }, [activePeriodId]);

  const totalPortions = metrics.large + metrics.small;
  const totalB3 = b3Totals.balita + b3Totals.bumil + b3Totals.busui;
  const largePercent = totalPortions > 0 ? (metrics.large / totalPortions) * 100 : 0;
  const smallPercent = totalPortions > 0 ? (metrics.small / totalPortions) * 100 : 0;

  const go = (tab: DashboardTab) => {
    if (onNavigateTab) {
      onNavigateTab(tab);
    } else if (tab === "riwayat") {
      onNavigateToRiwayat();
    }
  };

  const quickActions: {
    tab: DashboardTab;
    label: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      tab: "laporan",
      label: "Input Laporan Harian",
      desc: "Buat poster & caption WA",
      icon: <ClipboardList className="w-4 h-4" />,
      accent: "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300",
    },
    {
      tab: "menu",
      label: "Menu Planner",
      desc: "Susun menu & hitung gizi",
      icon: <ChefHat className="w-4 h-4" />,
      accent: "bg-bgn-gold-50 text-bgn-gold-600 dark:bg-bgn-gold/15 dark:text-bgn-gold",
    },
    {
      tab: "po",
      label: "Buat Preorder (PO)",
      desc: "Order bahan baku ke supplier",
      icon: <ShoppingCart className="w-4 h-4" />,
      accent: "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-bgn-green",
    },
    {
      tab: "absensi",
      label: "Absensi Ompreng",
      desc: "Catat distribusi & relawan",
      icon: <UserCheck className="w-4 h-4" />,
      accent: "bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-bgn-sky",
    },
  ];

  return (
    <div className="space-y-6">
      <PageBreadCrumb pageTitle="Dashboard Utama" />

      {/* WELCOME & ACTIVE PERIOD STRIP */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-bold text-gray-800 dark:text-white/95">
            Ringkasan Operasional SPPG Hari Ini
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400" suppressHydrationWarning>
            {todayLabel || "Memuat tanggal..."} &middot; Pantau distribusi, menu, stok, dan keuangan dalam satu tampilan.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-50/80 dark:bg-brand-500/10 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:text-brand-300">
            <Calendar className="w-3.5 h-3.5 text-bgn-gold" />
            {activePeriod ? activePeriod.name : "Periode Belum Diset"}
          </span>
        </div>
      </div>

      {/* ROW 1: 4 CORE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
        <button
          type="button"
          onClick={() => go("penerima")}
          className="text-left rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] hover:border-brand-300 dark:hover:border-brand-600 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
              <Users className="w-5 h-5" />
            </div>
            <Badge color="primary">BGN</Badge>
          </div>
          <div className="mt-4">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Total Penerima Manfaat
            </span>
            <h4 className="mt-1 text-2xl font-bold text-gray-800 dark:text-white/90">
              {metrics.total.toLocaleString("id-ID")}
            </h4>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
              Sekolah {totalPortions.toLocaleString("id-ID")} &middot; PMT B3{" "}
              {totalB3.toLocaleString("id-ID")}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => go("absensi")}
          className="text-left rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] hover:border-brand-300 dark:hover:border-brand-600 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-bgn-sky">
              <Truck className="w-5 h-5" />
            </div>
            <Badge color={todayCount > 0 ? "success" : "info"}>
              {todayCount} Laporan
            </Badge>
          </div>
          <div className="mt-4">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Ompreng Terkirim Hari Ini
            </span>
            <h4 className="mt-1 text-2xl font-bold text-gray-800 dark:text-white/90">
              {erpSummary.omprengTerkirim}{" "}
              <span className="text-sm font-semibold text-gray-400">
                / {erpSummary.omprengTotal} Unit
              </span>
            </h4>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
              Klik untuk kelola absensi &amp; pengiriman
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => go("keuangan")}
          className="text-left rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] hover:border-brand-300 dark:hover:border-brand-600 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-bgn-green">
              <Wallet className="w-5 h-5" />
            </div>
            <Badge color="success">Kas</Badge>
          </div>
          <div className="mt-4">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Saldo Kas SPPG
            </span>
            <h4 className="mt-1 text-2xl font-bold text-gray-800 dark:text-white/90 font-mono truncate">
              {erpSummary.saldoKas !== null
                ? `Rp ${erpSummary.saldoKas.toLocaleString("id-ID")}`
                : "Rp 0"}
            </h4>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
              Buka BKU, LPDH &amp; Payroll
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => go("stok")}
          className="text-left rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] hover:border-brand-300 dark:hover:border-brand-600 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                erpSummary.lowStockCount > 0
                  ? "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-400"
                  : "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-bgn-green"
              }`}
            >
              {erpSummary.lowStockCount > 0 ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
            <Badge color={erpSummary.lowStockCount > 0 ? "warning" : "success"}>
              {erpSummary.lowStockCount > 0 ? "Perlu Restock" : "Aman"}
            </Badge>
          </div>
          <div className="mt-4">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Kesehatan Stok Dapur
            </span>
            <h4 className="mt-1 text-2xl font-bold text-gray-800 dark:text-white/90">
              {erpSummary.lowStockCount > 0
                ? `${erpSummary.lowStockCount} Item Menipis`
                : "Stok Aman"}
            </h4>
            <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
              Klik untuk cek kartu stok bahan
            </p>
          </div>
        </button>
      </div>

      {/* ROW 2: TODAY MENU & QUICK ACTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
        <div className="lg:col-span-6">
          <ComponentCard
            title="Menu Dapur Hari Ini"
            desc="Sinkron otomatis dari Menu Planner periode aktif"
            actions={
              <button
                type="button"
                onClick={() => go("menu")}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:text-bgn-gold hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
              >
                <span>Buka Planner</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          >
            {todayMenu ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-brand-100 dark:border-brand-500/20 bg-brand-25 dark:bg-brand-500/10 p-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bgn-navy text-bgn-gold">
                    <ChefHat className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-bgn-gold block">
                      Jadwal Hari Ini
                    </span>
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate mt-0.5">
                      {todayMenu.nama_menu}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => go("laporan")}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-bgn-navy hover:bg-brand-800 px-3.5 py-2 text-xs font-bold text-white transition-colors"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  Laporkan Sekarang
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800/40 p-4">
                <div>
                  <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                    Belum ada menu terjadwal untuk hari ini
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    Susun menu harian terlebih dahulu agar PO dan laporan harian terhubung otomatis.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => go("menu")}
                  className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 px-3.5 py-2 text-xs font-bold text-white transition-colors"
                >
                  <ChefHat className="w-3.5 h-3.5" />
                  Susun Menu
                </button>
              </div>
            )}
          </ComponentCard>
        </div>

        <div className="lg:col-span-6">
          <ComponentCard
            title="Aksi Cepat Operasional"
            desc="Pintasan tugas harian petugas SPPG"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quickActions.map((act) => (
                <button
                  key={act.tab}
                  type="button"
                  onClick={() => go(act.tab)}
                  className="flex items-center gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-white/[0.02] p-3 text-left hover:border-brand-300 hover:bg-white dark:hover:border-brand-600 dark:hover:bg-white/[0.05] transition-all"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${act.accent}`}
                  >
                    {act.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-gray-800 dark:text-white truncate">
                      {act.label}
                    </span>
                    <span className="block text-[11px] text-gray-500 dark:text-gray-400 truncate">
                      {act.desc}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </ComponentCard>
        </div>
      </div>

      {/* ROW 3: INTERACTIVE APEXCHARTS */}
      <DistributionCharts
        reports={reports}
        largeTotal={metrics.large}
        smallTotal={metrics.small}
        b3Totals={b3Totals}
      />

      {/* ROW 4: TARGET BREAKDOWN & RECENT REPORTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
        <div className="lg:col-span-5">
          <ComponentCard
            title="Ringkasan Sasaran Aktif"
            desc="Distribusi porsi sekolah dan kelompok PMT B3"
          >
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-brand-700 dark:text-brand-300">
                    Porsi Besar (SD 4–6, SMP, SMA)
                  </span>
                  <span className="text-xs font-bold text-gray-800 dark:text-white font-mono">
                    {metrics.large.toLocaleString("id-ID")} ({largePercent.toFixed(0)}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-500 rounded-full transition-all duration-500"
                    style={{ width: `${largePercent}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-success-600 dark:text-bgn-green">
                    Porsi Kecil (PAUD-TK, SD 1–3)
                  </span>
                  <span className="text-xs font-bold text-gray-800 dark:text-white font-mono">
                    {metrics.small.toLocaleString("id-ID")} ({smallPercent.toFixed(0)}%)
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-bgn-green rounded-full transition-all duration-500"
                    style={{ width: `${smallPercent}%` }}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 dark:border-gray-800 grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-bgn-gold-50 dark:bg-bgn-gold/10 border border-bgn-gold/30 text-center">
                  <span className="text-[11px] font-semibold text-bgn-gold-600 dark:text-bgn-gold block">
                    Balita
                  </span>
                  <span className="text-base font-bold text-gray-800 dark:text-white mt-0.5 block">
                    {b3Totals.balita.toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-error-50 dark:bg-error-500/10 border border-error-500/20 text-center">
                  <span className="text-[11px] font-semibold text-error-600 dark:text-error-400 block">
                    Bumil
                  </span>
                  <span className="text-base font-bold text-gray-800 dark:text-white mt-0.5 block">
                    {b3Totals.bumil.toLocaleString("id-ID")}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-blue-light-50 dark:bg-blue-light-500/10 border border-blue-light-500/20 text-center">
                  <span className="text-[11px] font-semibold text-blue-light-600 dark:text-bgn-sky block">
                    Busui
                  </span>
                  <span className="text-base font-bold text-gray-800 dark:text-white mt-0.5 block">
                    {b3Totals.busui.toLocaleString("id-ID")}
                  </span>
                </div>
              </div>
            </div>
          </ComponentCard>
        </div>

        {/* RECENT REPORTS */}
        <div className="lg:col-span-7">
          <ComponentCard
            title="Laporan Terbaru"
            desc="5 aktivitas pelaporan SPPG terkini"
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
                      className="w-full flex items-center justify-between py-3 px-2 -mx-2 rounded-xl hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors text-left"
                    >
                      <div className="min-w-0 flex-1 pr-3">
                        <p className="text-sm font-semibold text-gray-800 dark:text-white/90 truncate">
                          {report.sppgName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                          {report.date} &middot;{" "}
                          {report.totalBeneficiaries.toLocaleString("id-ID")} penerima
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
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Belum ada laporan tersedia.
                </p>
              </div>
            )}
          </ComponentCard>
        </div>
      </div>
    </div>
  );
}
