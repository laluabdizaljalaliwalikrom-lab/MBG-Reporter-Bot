"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";
import TailwindSpinner from "@/components/shared/TailwindSpinner";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import { useTheme } from "@/context/ThemeContext";
import { fetchCachedJson } from "@/lib/client-cache";
import {
  computeBpkSummary,
  extractTrxMeta,
  filterTransactionsByPeriod,
  formatRupiah,
  getBukuPembantuLabel,
  type BalanceRow,
  type PoSummaryRow,
  type TransactionRow,
} from "@/components/features/keuangan/finance-utils";
import type { Report } from "@/types/report";
import type { DashboardMetrics, DashboardTab } from "@/types/dashboard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), {
  ssr: false,
  loading: () => <TailwindSpinner size="sm" />,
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

interface PeriodBalanceEntry {
  bku?: number;
  petty?: number;
  bank?: number;
  banper?: number;
  diajukan_bahan_baku?: number;
  diajukan_operasional?: number;
  diajukan_sewa?: number;
}

interface StockBalanceMini {
  id: string;
  nama_barang: string;
  satuan: string;
  qty_saldo: number;
}

interface TodayMenuInfo {
  id: string;
  nama_menu: string;
}

function formatCompactRp(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2)} M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)} Jt`;
  if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(0)} Rb`;
  return `${sign}Rp ${abs}`;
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
  const [chartScope, setChartScope] = useState<"period" | "all">("period");

  // Live ERP state
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [periodBalances, setPeriodBalances] = useState<Record<string, PeriodBalanceEntry>>({});
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [poList, setPoList] = useState<PoSummaryRow[]>([]);
  const [stockItems, setStockItems] = useState<StockBalanceMini[]>([]);
  const [kpmTotals, setKpmTotals] = useState<{ kecil: number; besar: number; b3: number } | null>(null);
  const [erpLoading, setErpLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      const now = new Date();
      const todayIso = now.toISOString().split("T")[0];
      setTodayLabel(
        now.toLocaleDateString("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      );

      const menuUrl = activePeriodId
        ? `/api/menus?period_id=${encodeURIComponent(activePeriodId)}`
        : "/api/menus";

      Promise.allSettled([
        fetchCachedJson<{ status?: string; data?: { balances?: BalanceRow[]; periodBalances?: Record<string, PeriodBalanceEntry>; transactions?: TransactionRow[] } }>("/api/keuangan"),
        fetchCachedJson<{ status?: string; data?: PoSummaryRow[] }>("/api/purchase-orders?summary=1"),
        fetchCachedJson<{ status?: string; data?: { balances?: StockBalanceMini[] } }>("/api/stok?balances_only=1"),
        fetchCachedJson<{ status?: string; data?: Array<{ id: string; nama_menu: string; tanggal?: string }> }>(menuUrl),
        fetchCachedJson<{ status?: string; data?: Array<Record<string, unknown>> }>("/api/kelompok-penerima-manfaat"),
      ]).then(([finRes, poRes, stkRes, menuRes, kpmRes]) => {
        if (!active) return;

        if (finRes.status === "fulfilled" && finRes.value?.status === "success" && finRes.value?.data) {
          setBalances(finRes.value.data.balances || []);
          setPeriodBalances(finRes.value.data.periodBalances || {});
          setTransactions(finRes.value.data.transactions || []);
        }

        if (poRes.status === "fulfilled" && poRes.value?.status === "success") {
          setPoList(poRes.value.data || []);
        }

        if (stkRes.status === "fulfilled" && stkRes.value?.status === "success" && stkRes.value?.data) {
          setStockItems(stkRes.value.data.balances || []);
        }

        if (menuRes.status === "fulfilled" && menuRes.value?.status === "success" && Array.isArray(menuRes.value.data)) {
          const list = menuRes.value.data as Array<{ id: string; nama_menu: string; tanggal?: string }>;
          const exact = list.find((m) => (m.tanggal || "").slice(0, 10) === todayIso);
          setTodayMenu(exact || list[0] || null);
        }

        if (kpmRes.status === "fulfilled" && kpmRes.value?.status === "success" && Array.isArray(kpmRes.value.data)) {
          let kecil = 0;
          let besar = 0;
          let b3 = 0;
          for (const u of kpmRes.value.data) {
            kecil += Number(u.porsi_kecil || 0);
            besar += Number(u.porsi_besar || 0) + Number(u.guru || 0);
            b3 += Number(u.balita || 0) + Number(u.bumil || 0) + Number(u.busui || 0);
          }
          if (kecil + besar + b3 > 0) setKpmTotals({ kecil, besar, b3 });
        }

        setErpLoading(false);
      });
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activePeriodId]);

  const activePeriodKey =
    activePeriod?.start_date && activePeriod?.end_date
      ? `${activePeriod.start_date.slice(0, 10)}|${activePeriod.end_date.slice(0, 10)}`
      : "";

  const effectiveBalances = useMemo<BalanceRow[]>(() => {
    if (!activePeriodKey || !periodBalances[activePeriodKey]) return balances;
    const pb = periodBalances[activePeriodKey];
    const map: Record<string, number> = {
      bku: Number(pb.bku ?? 0),
      petty: Number(pb.petty ?? 0),
      bank: Number(pb.bank ?? 0),
      banper: Number(pb.banper ?? 0),
    };
    const merged = balances.map((b) =>
      b.akun in map ? { ...b, saldo_awal: map[b.akun] } : b
    );
    const seen = new Set(merged.map((b) => b.akun));
    for (const [akun, val] of Object.entries(map)) {
      if (!seen.has(akun)) merged.push({ id: `pb-${akun}`, akun, saldo_awal: val, keterangan: "" });
    }
    return merged;
  }, [balances, periodBalances, activePeriodKey]);

  const periodTransactions = useMemo(
    () =>
      activePeriod
        ? filterTransactionsByPeriod(transactions, activePeriod.start_date, activePeriod.end_date)
        : transactions,
    [transactions, activePeriod]
  );

  const bpk = useMemo(
    () => computeBpkSummary(effectiveBalances, periodTransactions),
    [effectiveBalances, periodTransactions]
  );

  // Target pagu periode (from Dapur Online periodBalances if available, else Dana Tersedia)
  const paguPeriode = useMemo(() => {
    const pb = activePeriodKey ? periodBalances[activePeriodKey] : null;
    if (pb) {
      const sum =
        Number(pb.diajukan_bahan_baku || 0) +
        Number(pb.diajukan_operasional || 0) +
        Number(pb.diajukan_sewa || 0);
      if (sum > 0) return sum;
    }
    return Math.max(1, bpk.saldoAwalBku + bpk.totalPenerimaan);
  }, [activePeriodKey, periodBalances, bpk]);

  const serapanPct = Math.min(100, Math.round((bpk.totalPengeluaran / Math.max(1, paguPeriode)) * 100));

  // Beneficiary totals
  const totalB3 = kpmTotals ? kpmTotals.b3 : b3Totals.balita + b3Totals.bumil + b3Totals.busui;
  const totalKecil = kpmTotals ? kpmTotals.kecil : metrics.small;
  const totalBesar = kpmTotals ? kpmTotals.besar : metrics.large;
  const totalPorsiHarian = totalKecil + totalBesar + totalB3;

  // Warehouse & PO alerts
  const stockStats = useMemo(() => {
    const available = stockItems.filter((s) => Number(s.qty_saldo) > 0);
    const low = stockItems.filter((s) => Number(s.qty_saldo) > 0 && Number(s.qty_saldo) <= 5);
    const empty = stockItems.filter((s) => Number(s.qty_saldo) <= 0);
    return {
      total: stockItems.length,
      availableCount: available.length,
      lowCount: low.length,
      emptyCount: empty.length,
      lowPreview: low.slice(0, 3),
    };
  }, [stockItems]);

  const poStats = useMemo(() => {
    const draft = poList.filter((p) => p.status === "DRAFT").length;
    const ordered = poList.filter((p) => p.status === "ORDERED").length;
    const received = poList.filter((p) => p.status === "RECEIVED").length;
    return { total: poList.length, draft, ordered, received, openCount: draft + ordered };
  }, [poList]);

  // Chart 1: Daily Cashflow Trend (Period vs All)
  const cashflowSeries = useMemo(() => {
    const src = chartScope === "period" ? periodTransactions : transactions;
    const byKey = new Map<string, { keluar: number; masuk: number }>();

    for (const t of src) {
      const iso = (t.tanggal || "").slice(0, 10);
      if (!iso) continue;
      // Group by day for single period, or by YYYY-MM for all-time
      const bucket = chartScope === "period" ? iso : iso.slice(0, 7);
      const cur = byKey.get(bucket) || { keluar: 0, masuk: 0 };
      if (t.tipe === "MASUK") cur.masuk += Number(t.nominal || 0);
      else cur.keluar += Number(t.nominal || 0);
      byKey.set(bucket, cur);
    }

    const sortedKeys = Array.from(byKey.keys()).sort();
    const labels = sortedKeys.map((k) => {
      if (chartScope === "all") {
        const [y, m] = k.split("-");
        const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
        return `${months[parseInt(m, 10) - 1] || m} ${y?.slice(2) || ""}`;
      }
      return `${k.slice(8, 10)}/${k.slice(5, 7)}`;
    });

    return {
      labels,
      keluar: sortedKeys.map((k) => Math.round((byKey.get(k)?.keluar || 0) / 1_000_000 * 100) / 100),
      masuk: sortedKeys.map((k) => Math.round((byKey.get(k)?.masuk || 0) / 1_000_000 * 100) / 100),
    };
  }, [chartScope, periodTransactions, transactions]);

  const cashflowOptions: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "area",
        toolbar: { show: false },
        fontFamily: "inherit",
        background: "transparent",
      },
      colors: ["#5d87ff", "#13deb9"],
      dataLabels: { enabled: false },
      stroke: { curve: "smooth", width: 2.2 },
      fill: {
        type: "gradient",
        gradient: {
          shadeIntensity: 1,
          opacityFrom: 0.32,
          opacityTo: 0.04,
          stops: [0, 95, 100],
        },
      },
      grid: {
        borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
        strokeDashArray: 4,
      },
      xaxis: {
        categories: cashflowSeries.labels,
        labels: {
          style: { colors: isDark ? "#94a3b8" : "#64748b", fontSize: "11px" },
        },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { colors: isDark ? "#94a3b8" : "#64748b", fontSize: "11px" },
          formatter: (val: number) => `${val.toFixed(0)} Jt`,
        },
      },
      tooltip: {
        theme: isDark ? "dark" : "light",
        y: { formatter: (val: number) => `Rp ${val.toFixed(2)} Juta` },
      },
      legend: {
        position: "top",
        horizontalAlign: "right",
        labels: { colors: isDark ? "#cbd5e1" : "#475569" },
      },
    }),
    [cashflowSeries.labels, isDark]
  );

  // Chart 2: Donut Komposisi Pengeluaran BPK
  const donutValues = [bpk.totalBahanBaku, bpk.totalOperasional, bpk.totalFasilitas];
  const hasDonutData = donutValues.some((v) => v > 0);
  const donutOptions: ApexOptions = useMemo(
    () => ({
      chart: {
        type: "donut",
        fontFamily: "inherit",
        background: "transparent",
      },
      labels: ["Bahan Baku", "Operasional", "Insentif Fasilitas"],
      colors: ["#5d87ff", "#49beff", "#13deb9"],
      stroke: { width: 0 },
      dataLabels: { enabled: false },
      legend: { show: false },
      plotOptions: {
        pie: {
          donut: {
            size: "70%",
            labels: {
              show: true,
              name: { show: true, fontSize: "11px", color: isDark ? "#94a3b8" : "#64748b" },
              value: {
                show: true,
                fontSize: "13px",
                fontWeight: 700,
                color: isDark ? "#f8fafc" : "#0f172a",
                formatter: (v: string) => formatCompactRp(Number(v) || 0),
              },
              total: {
                show: true,
                label: "Total Keluar",
                fontSize: "11px",
                color: isDark ? "#94a3b8" : "#64748b",
                formatter: () => formatCompactRp(bpk.totalPengeluaran),
              },
            },
          },
        },
      },
      tooltip: {
        theme: isDark ? "dark" : "light",
        y: { formatter: (val: number) => formatRupiah(val) },
      },
    }),
    [bpk.totalPengeluaran, isDark]
  );

  const recentTransactions = useMemo(
    () => (periodTransactions.length > 0 ? periodTransactions : transactions).slice(0, 5),
    [periodTransactions, transactions]
  );

  const recentReports = useMemo(() => reports.slice(0, 5), [reports]);

  return (
    <div className="space-y-5">
      {/* =====================================================================
          ROW 1: COMPACT SIGIZI COMMAND HEADER
         ===================================================================== */}
      <CardBox className="p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                Pusat Kendali <span className="text-primary">MyGizi</span>
              </h1>
              {activePeriod && (
                <Badge color="primary" size="sm">
                  {activePeriod.name}
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1" suppressHydrationWarning>
                <Icon icon="solar:calendar-linear" width={14} height={14} className="text-primary" />
                {todayLabel || "Hari ini"}
              </span>
              {todayMenu && (
                <button
                  type="button"
                  onClick={() => onNavigateTab?.("menu")}
                  className="inline-flex items-center gap-1 text-foreground hover:text-primary font-medium transition-colors truncate max-w-md"
                >
                  <Icon icon="solar:chef-hat-linear" width={14} height={14} className="text-secondary shrink-0" />
                  <span className="truncate">Menu: {todayMenu.nama_menu}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab?.("laporan")}
              className="inline-flex items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <Icon icon="solar:document-add-linear" width={15} height={15} />
              <span>+ Laporan Harian</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.("keuangan")}
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary hover:border-primary/30 px-3 py-2 text-xs font-semibold text-foreground transition-colors"
            >
              <Icon icon="solar:wallet-money-linear" width={15} height={15} />
              <span>+ Transaksi BKU</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab?.("po")}
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary hover:border-primary/30 px-3 py-2 text-xs font-semibold text-foreground transition-colors"
            >
              <Icon icon="solar:cart-large-minimalistic-linear" width={15} height={15} />
              <span>+ Buat PO</span>
            </button>
          </div>
        </div>
      </CardBox>

      {/* =====================================================================
          ROW 2: 4 COMPACT EXECUTIVE KPI CARDS (1 BARIS)
         ===================================================================== */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {/* KPI 1: Saldo Kas BKU */}
        <button
          type="button"
          onClick={() => onNavigateTab?.("keuangan")}
          className="text-left rounded-[7px] border border-border bg-card p-3.5 hover:border-primary/40 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 group min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Saldo Kas BKU</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightprimary text-primary">
              <Icon icon="solar:wallet-money-bold-duotone" width={16} height={16} />
            </span>
          </div>
          <p className="mt-1.5 text-base sm:text-lg font-bold text-foreground tabular-nums tracking-tight truncate">
            {erpLoading ? "..." : formatRupiah(bpk.saldoAkhirBku)}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1.5 text-[11px]">
            <span className="text-muted-foreground truncate">
              Bank {formatCompactRp(bpk.saldoAkhirBank)} · Petty {formatCompactRp(bpk.saldoAkhirPetty)}
            </span>
            <Badge color={bpk.isKasBalanced && bpk.isBanperBalanced ? "success" : "warning"} size="sm">
              {bpk.isKasBalanced && bpk.isBanperBalanced ? "BPK OK" : "Cek"}
            </Badge>
          </div>
        </button>

        {/* KPI 2: Realisasi Belanja Periode */}
        <button
          type="button"
          onClick={() => onNavigateTab?.("keuangan")}
          className="text-left rounded-[7px] border border-border bg-card p-3.5 hover:border-primary/40 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 group min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Realisasi Belanja</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightsecondary text-secondary">
              <Icon icon="solar:chart-2-bold-duotone" width={16} height={16} />
            </span>
          </div>
          <p className="mt-1.5 text-base sm:text-lg font-bold text-foreground tabular-nums tracking-tight truncate">
            {erpLoading ? "..." : formatRupiah(bpk.totalPengeluaran)}
          </p>
          <div className="mt-1.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] gap-1">
              <span className="text-muted-foreground truncate">{periodTransactions.length} trx</span>
              <span className="font-semibold text-primary shrink-0">{serapanPct}% pagu</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${serapanPct}%` }}
              />
            </div>
          </div>
        </button>

        {/* KPI 3: Penerima Manfaat & Distribusi */}
        <button
          type="button"
          onClick={() => onNavigateTab?.("penerima")}
          className="text-left rounded-[7px] border border-border bg-card p-3.5 hover:border-primary/40 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 group min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Penerima Manfaat</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightsuccess text-success">
              <Icon icon="solar:users-group-rounded-bold-duotone" width={16} height={16} />
            </span>
          </div>
          <p className="mt-1.5 text-base sm:text-lg font-bold text-foreground tabular-nums tracking-tight truncate">
            {totalPorsiHarian.toLocaleString("id-ID")}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">porsi/hari</span>
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1.5 text-[11px] text-muted-foreground">
            <span className="truncate">
              B:{totalBesar.toLocaleString("id-ID")} · K:{totalKecil.toLocaleString("id-ID")} · B3:{totalB3.toLocaleString("id-ID")}
            </span>
            {todayCount > 0 && (
              <Badge color="success" size="sm">
                +{todayCount}
              </Badge>
            )}
          </div>
        </button>

        {/* KPI 4: Gudang & Purchase Order */}
        <button
          type="button"
          onClick={() => onNavigateTab?.("stok")}
          className="text-left rounded-[7px] border border-border bg-card p-3.5 hover:border-primary/40 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 group min-w-0"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground truncate">Gudang &amp; PO</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-lightwarning text-warning">
              <Icon icon="solar:box-bold-duotone" width={16} height={16} />
            </span>
          </div>
          <p className="mt-1.5 text-base sm:text-lg font-bold text-foreground tabular-nums tracking-tight truncate">
            {stockStats.availableCount}{" "}
            <span className="text-[11px] font-medium text-muted-foreground">
              / {stockStats.total} item
            </span>
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-1.5 text-[11px]">
            <span className="text-muted-foreground truncate">
              {poStats.total} PO ({poStats.received} ok)
            </span>
            {stockStats.lowCount > 0 ? (
              <Badge color="warning" size="sm">
                {stockStats.lowCount} menipis
              </Badge>
            ) : (
              <Badge color="info" size="sm">
                {poStats.openCount} PO aktif
              </Badge>
            )}
          </div>
        </button>
      </div>

      {/* =====================================================================
          ROW 3: VISUAL ANALYTICS (8 : 4)
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 cols: Cashflow Trend */}
        <CardBox className="lg:col-span-8 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Tren Arus Kas BKU (Dalam Juta Rupiah)
              </h2>
              <p className="text-xs text-muted-foreground">
                {chartScope === "period"
                  ? `Pengeluaran & penerimaan harian pada periode ${activePeriod?.name || "aktif"}`
                  : `Rekap bulanan seluruh ${transactions.length} transaksi lintas 16 periode`}
              </p>
            </div>
            <div className="inline-flex rounded-md border border-border bg-muted/40 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartScope("period")}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  chartScope === "period"
                    ? "bg-card text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Periode Aktif
              </button>
              <button
                type="button"
                onClick={() => setChartScope("all")}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  chartScope === "all"
                    ? "bg-card text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Semua Periode
              </button>
            </div>
          </div>

          {cashflowSeries.labels.length > 0 ? (
            <ReactApexChart
              type="area"
              height={255}
              options={cashflowOptions}
              series={[
                { name: "Pengeluaran", data: cashflowSeries.keluar },
                { name: "Penerimaan", data: cashflowSeries.masuk },
              ]}
            />
          ) : (
            <div className="h-[255px] flex flex-col items-center justify-center text-xs text-muted-foreground">
              <Icon icon="solar:chart-linear" width={32} height={32} className="mb-2 opacity-40" />
              Belum ada transaksi pada rentang ini.
            </div>
          )}
        </CardBox>

        {/* Right 4 cols: Komposisi BPK + Peringatan Cepat */}
        <CardBox className="lg:col-span-4 p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-foreground">Komposisi Belanja BPK</h2>
            <p className="text-xs text-muted-foreground">Proporsi realisasi periode aktif</p>

            {hasDonutData ? (
              <div className="mt-2">
                <ReactApexChart
                  type="donut"
                  height={180}
                  options={donutOptions}
                  series={donutValues}
                />
              </div>
            ) : (
              <div className="h-[160px] flex items-center justify-center text-xs text-muted-foreground">
                Belum ada pengeluaran periode ini.
              </div>
            )}

            <div className="mt-2 space-y-1.5 text-xs">
              {[
                { label: "Bahan Baku", val: bpk.totalBahanBaku, dot: "bg-primary" },
                { label: "Operasional", val: bpk.totalOperasional, dot: "bg-secondary" },
                { label: "Insentif Fasilitas", val: bpk.totalFasilitas, dot: "bg-success" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-muted-foreground">
                    <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                    {item.label}
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {formatRupiah(item.val)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Operational Alerts */}
          <div className="pt-3 border-t border-border space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Perlu Perhatian
            </p>
            <div className="flex flex-wrap gap-1.5">
              {stockStats.lowCount > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab?.("stok")}
                  className="inline-flex items-center gap-1 rounded-md bg-lightwarning px-2 py-1 text-[11px] font-medium text-warning hover:opacity-80"
                >
                  <Icon icon="solar:danger-triangle-linear" width={13} height={13} />
                  {stockStats.lowCount} stok menipis
                </button>
              )}
              {poStats.openCount > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab?.("po")}
                  className="inline-flex items-center gap-1 rounded-md bg-lightprimary px-2 py-1 text-[11px] font-medium text-primary hover:opacity-80"
                >
                  <Icon icon="solar:cart-large-minimalistic-linear" width={13} height={13} />
                  {poStats.openCount} PO belum diterima
                </button>
              )}
              {stockStats.lowCount === 0 && poStats.openCount === 0 && (
                <span className="text-xs text-success inline-flex items-center gap-1">
                  <Icon icon="solar:check-circle-linear" width={14} height={14} />
                  Operasional &amp; gudang terkendali
                </span>
              )}
            </div>
          </div>
        </CardBox>
      </div>

      {/* =====================================================================
          ROW 4: RECENT ACTIVITY (6 : 6)
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 6 cols: 5 Transaksi BKU Terbaru */}
        <CardBox className="lg:col-span-6 p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">Transaksi BKU Terbaru</h2>
              <p className="text-xs text-muted-foreground">5 jurnal kas terakhir</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab?.("keuangan")}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Buka Keuangan &rarr;
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Belum ada transaksi tercatat.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {recentTransactions.map((trx) => {
                const meta = extractTrxMeta(trx);
                const isMasuk = trx.tipe === "MASUK";
                return (
                  <div
                    key={trx.id}
                    onClick={() => onNavigateTab?.("keuangan")}
                    className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-muted/30 -mx-2 px-2 rounded-md transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {trx.uraian}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span>{(trx.tanggal || "").slice(0, 10)}</span>
                        <span>&middot;</span>
                        <span>{getBukuPembantuLabel(trx.buku_pembantu)}</span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[11px]">
                          {meta.kasAkun === "bp_petty" ? "Petty" : "Bank"}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold tabular-nums shrink-0 ${
                        isMasuk ? "text-success" : "text-foreground"
                      }`}
                    >
                      {isMasuk ? "+" : "-"}
                      {formatRupiah(Number(trx.nominal || 0))}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardBox>

        {/* Right 6 cols: 5 Laporan Distribusi / Poster Terbaru */}
        <CardBox className="lg:col-span-6 p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">Laporan &amp; Poster Terbaru</h2>
              <p className="text-xs text-muted-foreground">Klik untuk pratinjau atau unduh poster</p>
            </div>
            <button
              type="button"
              onClick={onNavigateToRiwayat}
              className="text-xs font-semibold text-primary hover:underline"
            >
              Riwayat &rarr;
            </button>
          </div>

          {reportsLoading ? (
            <TailwindSpinner size="sm" />
          ) : recentReports.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              Belum ada laporan harian. Klik <strong>+ Laporan Harian</strong> untuk membuat.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentReports.map((rep) => {
                const thumb = rep.posterUrl || rep.photoUrl || "";
                const totalPorsi = Number(rep.largePortions || 0) + Number(rep.smallPortions || 0);
                return (
                  <div
                    key={rep.id}
                    onClick={() => onSelectReport(rep)}
                    className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-muted/30 -mx-2 px-2 rounded-md transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt={rep.menu || "Poster"}
                          className="h-10 w-10 rounded-md object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-md bg-lightprimary text-primary flex items-center justify-center shrink-0">
                          <Icon icon="solar:document-text-linear" width={18} height={18} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {rep.menu || "Laporan Distribusi Harian"}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {(rep.date || "").slice(0, 10)} &middot; {totalPorsi.toLocaleString("id-ID")} porsi
                        </p>
                      </div>
                    </div>
                    <Badge
                      color={rep.status === "Sent" || rep.status === "Approved" ? "success" : "warning"}
                      size="sm"
                    >
                      {rep.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardBox>
      </div>
    </div>
  );
}
