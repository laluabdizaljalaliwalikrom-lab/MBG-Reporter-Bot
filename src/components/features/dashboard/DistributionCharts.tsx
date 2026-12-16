"use client";

import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useTheme } from "@/context/ThemeContext";
import ComponentCard from "@/components/common/ComponentCard";
import type { Report } from "@/types/report";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
  loading: () => (
    <div className="h-[280px] w-full animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800/60" />
  ),
});

interface DistributionChartsProps {
  reports: Report[];
  largeTotal: number;
  smallTotal: number;
  b3Totals: { balita: number; bumil: number; busui: number };
}

export default function DistributionCharts({
  reports,
  largeTotal,
  smallTotal,
  b3Totals,
}: DistributionChartsProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  // Aggregate last 7 distinct dates from reports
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

    const sortedDates = Array.from(byDate.keys())
      .sort((a, b) => a.localeCompare(b))
      .slice(-7);

    return {
      categories: sortedDates.map((d) => {
        const parts = d.split("-");
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d;
      }),
      besar: sortedDates.map((d) => byDate.get(d)?.besar || 0),
      kecil: sortedDates.map((d) => byDate.get(d)?.kecil || 0),
      b3: sortedDates.map((d) => byDate.get(d)?.b3 || 0),
    };
  }, [reports]);

  const barOptions: ApexOptions = {
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "bar",
      height: 280,
      toolbar: { show: false },
      background: "transparent",
    },
    colors: ["#0e357a", "#92d05d", "#d1b06c"],
    plotOptions: {
      bar: {
        horizontal: false,
        columnWidth: "48%",
        borderRadius: 6,
        borderRadiusApplication: "end",
      },
    },
    dataLabels: { enabled: false },
    stroke: { show: true, width: 3, colors: ["transparent"] },
    xaxis: {
      categories: dailyTrend.categories.length > 0 ? dailyTrend.categories : ["Belum ada data"],
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: {
        style: {
          colors: isDark ? "#98a2b3" : "#667085",
          fontSize: "12px",
        },
      },
    },
    yaxis: {
      labels: {
        style: {
          colors: isDark ? "#98a2b3" : "#667085",
          fontSize: "12px",
        },
        formatter: (val) => (val >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${Math.round(val)}`),
      },
    },
    grid: {
      borderColor: isDark ? "#1d2939" : "#e4e7ec",
      strokeDashArray: 4,
      yaxis: { lines: { show: true } },
    },
    legend: {
      show: true,
      position: "top",
      horizontalAlign: "left",
      fontFamily: "Outfit, sans-serif",
      labels: { colors: isDark ? "#d0d5dd" : "#475467" },
    },
    tooltip: {
      theme: isDark ? "dark" : "light",
      y: { formatter: (val) => `${(val ?? 0).toLocaleString("id-ID")} porsi` },
    },
  };

  const barSeries = [
    { name: "Porsi Besar", data: dailyTrend.besar.length > 0 ? dailyTrend.besar : [0] },
    { name: "Porsi Kecil", data: dailyTrend.kecil.length > 0 ? dailyTrend.kecil : [0] },
    { name: "PMT B3", data: dailyTrend.b3.length > 0 ? dailyTrend.b3 : [0] },
  ];

  const donutSeries = [
    largeTotal,
    smallTotal,
    b3Totals.balita,
    b3Totals.bumil,
    b3Totals.busui,
  ];
  const hasDonutData = donutSeries.some((v) => v > 0);

  const donutOptions: ApexOptions = {
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "donut",
      height: 280,
      background: "transparent",
    },
    labels: ["Porsi Besar", "Porsi Kecil", "Balita", "Bumil", "Busui"],
    colors: ["#0e357a", "#92d05d", "#d1b06c", "#f04438", "#0ba5ec"],
    legend: {
      position: "bottom",
      fontFamily: "Outfit, sans-serif",
      labels: { colors: isDark ? "#d0d5dd" : "#475467" },
    },
    stroke: {
      colors: [isDark ? "#101828" : "#ffffff"],
      width: 2,
    },
    dataLabels: { enabled: false },
    plotOptions: {
      pie: {
        donut: {
          size: "68%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "Total PM",
              color: isDark ? "#98a2b3" : "#667085",
              formatter: (w) => {
                const sum = w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0);
                return sum.toLocaleString("id-ID");
              },
            },
            value: {
              color: isDark ? "#ffffff" : "#101828",
              fontWeight: 700,
              formatter: (val) => Number(val).toLocaleString("id-ID"),
            },
          },
        },
      },
    },
    tooltip: {
      theme: isDark ? "dark" : "light",
      y: { formatter: (val) => `${(val ?? 0).toLocaleString("id-ID")} penerima` },
    },
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 md:gap-6">
      <div className="xl:col-span-8">
        <ComponentCard
          title="Tren Distribusi Harian"
          desc="Akumulasi porsi makanan per tanggal (7 hari laporan terakhir)"
        >
          <div className="w-full overflow-x-auto no-scrollbar">
            <div className="min-w-[420px]">
              <ReactApexChart options={barOptions} series={barSeries} type="bar" height={280} />
            </div>
          </div>
        </ComponentCard>
      </div>

      <div className="xl:col-span-4">
        <ComponentCard
          title="Proporsi Penerima Manfaat"
          desc="Komposisi kelompok sasaran MBG"
        >
          {hasDonutData ? (
            <ReactApexChart options={donutOptions} series={donutSeries} type="donut" height={280} />
          ) : (
            <div className="h-[280px] flex items-center justify-center text-xs text-gray-400">
              Belum ada data penerima manfaat untuk ditampilkan.
            </div>
          )}
        </ComponentCard>
      </div>
    </div>
  );
}
