"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import { useTheme } from "@/context/ThemeContext";
import type { Report } from "@/types/report";
import type { DashboardMetrics, DashboardTab } from "@/types/dashboard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
  loading: () => (
    <div className="h-[220px] w-full animate-pulse rounded-md bg-muted" />
  ),
});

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
  const { theme } = useTheme();
  const isDark = theme === "dark";

  const [todayLabel, setTodayLabel] = useState("");
  const [todayMenu, setTodayMenu] = useState<TodayMenuInfo | null>(null);
  const [chartRange, setChartRange] = useState<"7" | "14" | "all">("7");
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
          .reduce((a: number, b: { nominal?: number }) => a + (Number(b.nominal) || 0), 0);
        const keluar = trxs
          .filter((t: { tipe: string }) => t.tipe === "KELUAR")
          .reduce((a: number, b: { nominal?: number }) => a + (Number(b.nominal) || 0), 0);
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
        if (found) matchedMenu = { id: found.id, nama_menu: found.nama_menu };
      }

      setTodayLabel(formattedToday);
      setTodayMenu(matchedMenu);
      setErpSummary({ saldoKas, lowStockCount, omprengTerkirim, omprengTotal });
    });
  }, [activePeriodId]);

  const totalPortions = metrics.large + metrics.small;
  const totalB3 = b3Totals.balita + b3Totals.bumil + b3Totals.busui;

  const go = (tab: DashboardTab) => {
    if (onNavigateTab) onNavigateTab(tab);
    else if (tab === "riwayat") onNavigateToRiwayat();
  };

  // Trend by selected range (matches TailwindAdmin Revenue Updates selector)
  const dailyTrend = useMemo(() => {
    const byDate = new Map<string, { besar: number; kecil: number; b3: number }>();
    for (const r of reports) {
      if (!r.date) continue;
      const cur = byDate.get(r.date) || { besar: 0, kecil: 0, b3: 0 };
      cur.besar += r.largePortions || 0;
      cur.kecil += r.smallPortions || 0;
      cur.b3 += (r.balita || 0) + (r.bumil || 0) + (r.busui || 0);
      byDate.set(r.date, cur);
    }
    const allSorted = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
    const sorted =
      chartRange === "all"
        ? allSorted.slice(-12)
        : allSorted.slice(-Number(chartRange));
    return {
      categories: sorted.map((d) => {
        const p = d.split("-");
        return p.length === 3 ? `${p[2]}/${p[1]}` : d;
      }),
      besar: sorted.map((d) => byDate.get(d)?.besar || 0),
      kecil: sorted.map((d) => byDate.get(d)?.kecil || 0),
      total: sorted.map((d) => {
        const v = byDate.get(d);
        return (v?.besar || 0) + (v?.kecil || 0) + (v?.b3 || 0);
      }),
    };
  }, [reports, chartRange]);

  const omprengPct =
    erpSummary.omprengTotal > 0
      ? Math.round((erpSummary.omprengTerkirim / erpSummary.omprengTotal) * 100)
      : 0;
  const sekolahPct =
    metrics.total > 0 ? Math.round((totalPortions / metrics.total) * 100) : 0;

  // 1. TailwindAdmin TopCards (6 pastel soft cards with original SVG icons)
  const topCards: {
    key: string;
    title: string;
    value: string;
    bg: string;
    text: string;
    svg: string;
    tab: DashboardTab;
  }[] = [
    {
      key: "total",
      title: "Total Penerima",
      value: metrics.total.toLocaleString("id-ID"),
      bg: "bg-primary/10 dark:bg-primary/15",
      text: "text-primary",
      svg: "/images/svgs/icon-user-male.svg",
      tab: "penerima",
    },
    {
      key: "besar",
      title: "Porsi Besar",
      value: metrics.large.toLocaleString("id-ID"),
      bg: "bg-secondary/10 dark:bg-secondary/15",
      text: "text-secondary",
      svg: "/images/svgs/icon-briefcase.svg",
      tab: "penerima",
    },
    {
      key: "kecil",
      title: "Porsi Kecil",
      value: metrics.small.toLocaleString("id-ID"),
      bg: "bg-success/10 dark:bg-success/15",
      text: "text-success",
      svg: "/images/svgs/icon-speech-bubble.svg",
      tab: "laporan",
    },
    {
      key: "b3",
      title: "PMT B3",
      value: totalB3.toLocaleString("id-ID"),
      bg: "bg-info/10 dark:bg-info/15",
      text: "text-info",
      svg: "/images/svgs/icon-connect.svg",
      tab: "penerima",
    },
    {
      key: "kas",
      title: "Saldo Kas SPPG",
      value:
        erpSummary.saldoKas !== null
          ? `Rp ${(erpSummary.saldoKas / 1000000).toFixed(1)}jt`
          : "Rp 0",
      bg: "bg-warning/10 dark:bg-warning/15",
      text: "text-warning",
      svg: "/images/svgs/icon-mailbox.svg",
      tab: "keuangan",
    },
    {
      key: "stok",
      title: "Stok Kritis",
      value: `${erpSummary.lowStockCount} Item`,
      bg: "bg-error/10 dark:bg-error/15",
      text: "text-error",
      svg: "/images/svgs/icon-favorites.svg",
      tab: "stok",
    },
  ];

  // 2. SalesOverview Stacked Bar Chart (exact TailwindAdmin Revenue Updates style)
  const salesOptions: ApexOptions = {
    colors: ["#5d87ff", "#49beff"],
    chart: {
      fontFamily: "inherit",
      foreColor: "#7C8FAC",
      type: "bar",
      height: 310,
      stacked: true,
      width: "100%",
      offsetX: -12,
      toolbar: { show: false },
      background: "transparent",
    },
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: "24%",
        borderRadius: 6,
        borderRadiusApplication: "end",
        borderRadiusWhenStacked: "all",
      },
    },
    dataLabels: { enabled: false },
    xaxis: {
      categories: dailyTrend.categories.length > 0 ? dailyTrend.categories : ["-"],
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { colors: isDark ? "#7c8fac" : "#5a6a85" } },
    },
    yaxis: {
      labels: {
        style: { colors: isDark ? "#7c8fac" : "#5a6a85" },
        formatter: (val) => (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${Math.round(val)}`),
      },
    },
    grid: {
      borderColor: isDark ? "#333f55" : "rgba(0,0,0,0.08)",
      strokeDashArray: 3,
    },
    legend: { show: false },
    tooltip: {
      theme: isDark ? "dark" : "light",
      y: { formatter: (v) => `${(v ?? 0).toLocaleString("id-ID")} porsi` },
    },
  };

  // 3. YearlyBreakup Donut Chart (exact TailwindAdmin YearlyBreakup style)
  const donutOptions: ApexOptions = {
    colors: ["#5d87ff", "#49beff", "#13deb9"],
    labels: ["Porsi Besar", "Porsi Kecil", "PMT B3"],
    chart: {
      fontFamily: "inherit",
      foreColor: "#adb0bb",
      type: "donut",
      height: 185,
      toolbar: { show: false },
      background: "transparent",
    },
    plotOptions: {
      pie: {
        startAngle: 0,
        endAngle: 360,
        donut: { size: "75%" },
      },
    },
    dataLabels: { enabled: false },
    stroke: { show: false },
    legend: { show: false },
    tooltip: {
      theme: "dark",
      fillSeriesColor: false,
      y: { formatter: (val: number) => `${val.toLocaleString("id-ID")} porsi` },
    },
  };
  const donutSeries = [metrics.large || 1, metrics.small || 1, totalB3 || 0];

  // 4. MonthlyEarning Sparkline Area Chart (exact TailwindAdmin style)
  const sparkOptions: ApexOptions = {
    colors: ["#49beff"],
    chart: {
      id: "ompreng-sparkline",
      type: "area",
      height: 60,
      sparkline: { enabled: true },
      fontFamily: "inherit",
      foreColor: "#adb0bb",
      background: "transparent",
    },
    stroke: { curve: "smooth", width: 2 },
    fill: {
      type: "gradient",
      gradient: {
        shadeIntensity: 0,
        inverseColors: false,
        opacityFrom: 0.14,
        opacityTo: 0,
        stops: [20, 180],
      },
    },
    markers: { size: 0 },
    tooltip: {
      theme: "dark",
      x: { show: false },
      y: { formatter: (v) => `${(v ?? 0).toLocaleString("id-ID")} porsi` },
    },
  };

  // 5. RecentTransaction Timeline items
  const timelineItems: {
    dot: string;
    time: string;
    title: string;
    desc: string;
    tab: DashboardTab;
  }[] = [
    {
      dot: "border-primary",
      time: "Hari Ini",
      title: todayMenu ? todayMenu.nama_menu : "Belum ada menu terjadwal",
      desc: todayMenu ? "Jadwal aktif di Menu Planner" : "Klik untuk menyusun menu",
      tab: "menu",
    },
    {
      dot: "border-secondary",
      time: `${todayCount} Laporan`,
      title: "Input Laporan Harian",
      desc: "Buat poster otomatis & caption WA",
      tab: "laporan",
    },
    {
      dot: "border-success",
      time: "Pengadaan",
      title: "Buat Preorder (PO)",
      desc: "Order bahan baku ke supplier",
      tab: "po",
    },
    {
      dot: "border-warning",
      time: `${erpSummary.omprengTerkirim}/${erpSummary.omprengTotal}`,
      title: "Absensi & Ompreng",
      desc: "Catat distribusi ke sekolah/posyandu",
      tab: "absensi",
    },
    {
      dot: "border-info",
      time: "Keuangan",
      title: "BKU, LPDH & Kuitansi",
      desc: "Pantau kas & laporan periode",
      tab: "keuangan",
    },
  ];

  return (
    <div className="grid grid-cols-12 gap-4">
      {/* 1. PROFILE WELCOME BANNER */}
      <div className="col-span-12">
        <div className="relative flex items-center justify-between rounded-[7px] bg-lightsecondary px-5 py-3.5 overflow-hidden">
          <div className="flex items-center gap-3 min-w-0 z-10">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
              <Icon icon="solar:bowl-spoon-bold-duotone" className="w-5 h-5" />
            </div>
            <div className="flex flex-col min-w-0">
              <h5 className="text-base font-semibold text-foreground truncate">
                Selamat Datang di MBG Reporter! 👋
              </h5>
              <p className="text-xs text-muted-foreground" suppressHydrationWarning>
                {todayLabel || "Operasional SPPG"} &middot; Periode:{" "}
                <strong className="font-semibold text-foreground">
                  {activePeriod ? activePeriod.name : "Belum dipilih"}
                </strong>
              </p>
            </div>
          </div>
          <div className="hidden sm:block absolute right-6 bottom-0 pointer-events-none">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/dashboard/customer-support-img.png"
              alt=""
              className="h-[68px] w-auto object-contain"
            />
          </div>
        </div>
      </div>

      {/* 2. TOP CARDS (6 COMPACT PASTEL CARDS) */}
      <div className="col-span-12">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {topCards.map((card) => (
            <button
              key={card.key}
              type="button"
              onClick={() => go(card.tab)}
              className={`rounded-[7px] px-3 py-3.5 text-center transition-transform hover:scale-[1.02] flex flex-col items-center ${card.bg}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={card.svg} alt="" width={34} height={34} className="mb-2" />
              <p className={`text-xs font-medium ${card.text} leading-tight`}>{card.title}</p>
              <h5 className={`mt-0.5 text-base font-semibold ${card.text} leading-tight`}>{card.value}</h5>
            </button>
          ))}
        </div>
      </div>

      {/* 3. SALES OVERVIEW (8 COLS) + YEARLY BREAKUP & MONTHLY EARNING (4 COLS) */}
      <div className="lg:col-span-8 col-span-12">
        <CardBox className="p-4 pb-0 h-full w-full">
          <div className="sm:flex items-center justify-between mb-3">
            <div>
              <h5 className="text-base font-semibold text-foreground">Distribusi Porsi Harian</h5>
              <p className="text-xs text-muted-foreground font-normal">
                Perbandingan porsi besar &amp; kecil ({totalPortions.toLocaleString("id-ID")} sekolah)
              </p>
            </div>
            <div className="sm:mt-0 mt-2">
              <select
                value={chartRange}
                onChange={(e) => setChartRange(e.target.value as "7" | "14" | "all")}
                aria-label="Rentang grafik"
                className="w-[125px] rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="7">7 Hari</option>
                <option value="14">14 Hari</option>
                <option value="all">Semua (12)</option>
              </select>
            </div>
          </div>
          <ReactApexChart
            options={salesOptions}
            series={[
              { name: "Porsi Besar", data: dailyTrend.besar.length > 0 ? dailyTrend.besar : [0] },
              { name: "Porsi Kecil", data: dailyTrend.kecil.length > 0 ? dailyTrend.kecil : [0] },
            ]}
            type="bar"
            height={235}
            width="100%"
          />
        </CardBox>
      </div>

      <div className="lg:col-span-4 col-span-12">
        <div className="grid grid-cols-12 gap-4 h-full">
          <div className="col-span-12">
            <CardBox className="p-4">
              <div className="grid grid-cols-12 items-center">
                <div className="flex flex-col lg:col-span-7 md:col-span-6 col-span-7">
                  <div>
                    <h5 className="text-sm font-semibold text-foreground mb-1.5 lg:whitespace-nowrap">
                      Proporsi Sasaran
                    </h5>
                    <h4 className="text-lg font-semibold text-foreground mb-1">
                      {metrics.total.toLocaleString("id-ID")}
                    </h4>
                    <div className="flex items-center mb-2 gap-1.5">
                      <span className="rounded-full p-0.5 bg-lightsuccess flex items-center justify-center">
                        <Icon icon="tabler:arrow-up-left" className="text-success w-3 h-3" />
                      </span>
                      <p className="text-xs text-muted-foreground mb-0">{sekolahPct}% sekolah</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2.5 items-center mt-1">
                    <div className="flex items-center">
                      <Icon icon="tabler:point-filled" className="text-primary text-base me-0.5" />
                      <span className="text-[11px] text-muted-foreground">Besar</span>
                    </div>
                    <div className="flex items-center">
                      <Icon icon="tabler:point-filled" className="text-secondary text-base me-0.5" />
                      <span className="text-[11px] text-muted-foreground">Kecil</span>
                    </div>
                    <div className="flex items-center">
                      <Icon icon="tabler:point-filled" className="text-success text-base me-0.5" />
                      <span className="text-[11px] text-muted-foreground">B3</span>
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-5 md:col-span-6 col-span-5">
                  <div className="flex justify-center">
                    <ReactApexChart
                      options={donutOptions}
                      series={donutSeries}
                      type="donut"
                      height={125}
                      width={125}
                    />
                  </div>
                </div>
              </div>
            </CardBox>
          </div>

          <div className="col-span-12">
            <CardBox className="p-0! mt-0 overflow-hidden">
              <div className="px-4 pt-4">
                <div className="flex items-center justify-between mb-1">
                  <h5 className="text-sm font-semibold text-foreground mb-0">Ompreng Terkirim</h5>
                  <div className="text-white bg-secondary rounded-full h-8 w-8 flex items-center justify-center shrink-0">
                    <Icon icon="solar:delivery-linear" className="w-4 h-4" />
                  </div>
                </div>
                <div className="mb-2">
                  <h4 className="text-lg font-semibold text-foreground mb-1">
                    {erpSummary.omprengTerkirim}{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      / {erpSummary.omprengTotal}
                    </span>
                  </h4>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full p-0.5 flex items-center justify-center ${
                        omprengPct >= 50 ? "bg-lightsuccess" : "bg-lighterror"
                      }`}
                    >
                      <Icon
                        icon={
                          omprengPct >= 50
                            ? "tabler:arrow-up-left"
                            : "tabler:arrow-down-right"
                        }
                        className={`w-3 h-3 ${
                          omprengPct >= 50 ? "text-success" : "text-error"
                        }`}
                      />
                    </span>
                    <p className="text-xs text-muted-foreground mb-0">{omprengPct}% hari ini</p>
                  </div>
                </div>
              </div>
              <ReactApexChart
                options={sparkOptions}
                series={[{ name: "Total Porsi", data: dailyTrend.total.length > 0 ? dailyTrend.total : [0, 0] }]}
                type="area"
                height={46}
                width="100%"
              />
            </CardBox>
          </div>
        </div>
      </div>

      {/* 4. RECENT TRANSACTION TIMELINE (4 COLS) + PRODUCT PERFORMANCE TABLE (8 COLS) */}
      <div className="lg:col-span-4 col-span-12">
        <CardBox className="p-4 h-full">
          <div className="flex flex-col">
            <h5 className="text-base font-semibold text-foreground">
              Jadwal &amp; Aksi Cepat
            </h5>
            <p className="text-xs text-muted-foreground font-normal">
              Pintasan operasional harian SPPG
            </p>
          </div>

          <div className="mt-4">
            {timelineItems.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => go(item.tab)}
                className="flex w-full gap-x-2.5 text-left group"
              >
                <div className="w-1/4 shrink-0 text-end">
                  <span className="text-xs font-medium text-foreground dark:text-muted-foreground">
                    {item.time}
                  </span>
                </div>
                <div
                  className={`relative ${
                    idx === timelineItems.length - 1 ? "after:hidden" : ""
                  } after:absolute after:top-5 after:bottom-0 after:start-3 after:w-px after:-translate-x-[0.5px] after:bg-border`}
                >
                  <div className="relative z-1 w-6 h-5 flex justify-center items-center">
                    <div
                      className={`h-2.5 w-2.5 rounded-full bg-transparent border-2 ${item.dot}`}
                    />
                  </div>
                </div>
                <div className="grow pb-3.5 min-w-0">
                  <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {item.desc}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </CardBox>
      </div>

      <div className="col-span-12 lg:col-span-8">
        <CardBox className="p-4 h-full">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h5 className="text-base font-semibold text-foreground">
                Laporan Harian Terbaru
              </h5>
              <p className="text-xs text-muted-foreground font-normal">
                5 aktivitas pelaporan SPPG terkini
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToRiwayat}
              className="inline-flex items-center gap-1 rounded-md border border-primary px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-white transition-colors"
            >
              <span>Lihat Semua</span>
              <Icon icon="solar:arrow-right-linear" className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-foreground">
                  <th className="py-2.5 px-3 ps-0">Menu Makanan</th>
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3 text-right">Penerima</th>
                  <th className="py-2.5 px-3 pe-0 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {reportsLoading ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-muted-foreground">
                      Memuat laporan...
                    </td>
                  </tr>
                ) : reports.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-muted-foreground">
                      Belum ada laporan harian tersedia.
                    </td>
                  </tr>
                ) : (
                  [...reports]
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .slice(0, 5)
                    .map((report) => (
                      <tr
                        key={report.id}
                        onClick={() => onSelectReport(report)}
                        className="cursor-pointer hover:bg-lightprimary/40 transition-colors"
                      >
                        <td className="py-2.5 px-3 ps-0 min-w-[200px]">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 shrink-0 rounded-md overflow-hidden bg-lightprimary flex items-center justify-center text-primary">
                              {report.photoUrl ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={report.photoUrl}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Icon icon="solar:chef-hat-linear" className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <h6 className="text-xs font-semibold text-foreground truncate max-w-[240px]">
                                {report.menu || "-"}
                              </h6>
                              <p className="text-[11px] font-medium text-muted-foreground">
                                Besar: {report.largePortions} · Kecil: {report.smallPortions}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-muted-foreground font-medium">
                          {report.date}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                          {report.totalBeneficiaries.toLocaleString("id-ID")}
                        </td>
                        <td className="py-2.5 px-3 pe-0 text-right">
                          <Badge
                            variant="solid"
                            color={
                              report.status === "Draft"
                                ? "warning"
                                : report.status === "Approved"
                                ? "primary"
                                : "success"
                            }
                            className="text-[11px] px-2.5 py-0.5"
                          >
                            {report.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </CardBox>
      </div>
    </div>
  );
}
