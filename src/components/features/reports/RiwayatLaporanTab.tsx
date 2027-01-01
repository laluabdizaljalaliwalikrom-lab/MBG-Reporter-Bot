"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";
import Badge from "@/components/ui/Badge";
import type { Report } from "@/types/report";
import type { MBGReport } from "@/lib/hooks/useLaporanRealtime";

const PAGE_SIZE = 12;

function isOptimizableImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

function ReportThumb({
  src,
  alt,
  sizes,
  className = "",
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex flex-col items-center justify-center gap-0.5 text-muted-foreground w-full h-full">
        <Icon icon="solar:chef-hat-linear" width={20} height={20} />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-muted">
      {!loaded && (
        <div className="absolute inset-0 animate-pulse bg-muted-foreground/15" />
      )}
      {isOptimizableImageUrl(src) ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          quality={65}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`object-cover transition-opacity duration-300 ${
            loaded ? "opacity-100" : "opacity-0"
          } ${className}`}
        />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            loaded ? "opacity-100" : "opacity-0"
          } ${className}`}
        />
      )}
    </div>
  );
}

interface RiwayatLaporanTabProps {
  reports: Report[];
  dbReports: MBGReport[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  sortDirection: "asc" | "desc";
  toggleSort: () => void;
  onSelectReport: (report: Report) => void;
  onOpenSticker: (report: Report) => void;
  onEditReport: (report: Report) => void;
  onDeleteReport: (reportId: string) => Promise<void>;
  onAddNewReport: () => void;
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

function formatTanggalPendek(dateStr?: string): string {
  if (!dateStr) return "-";
  const parts = dateStr.split("T")[0].split("-");
  if (parts.length === 3) {
    const year = parts[0];
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(monthIndex) && monthIndex >= 0 && monthIndex < 12 && !isNaN(day)) {
      return `${day} ${SHORT_MONTHS[monthIndex]} ${year}`;
    }
  }
  return dateStr;
}

function toTitleCase(str: string): string {
  if (!str) return "";
  return str.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase()
  );
}

export default function RiwayatLaporanTab({
  reports,
  dbReports,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  sortDirection,
  toggleSort,
  onSelectReport,
  onOpenSticker,
  onEditReport,
  onDeleteReport,
  onAddNewReport,
}: RiwayatLaporanTabProps) {
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  const dbReportMap = useMemo(() => {
    const map = new Map<string, MBGReport>();
    for (const r of dbReports) {
      map.set(r.id, r);
    }
    return map;
  }, [dbReports]);

  const stats = useMemo(() => {
    const sent = reports.filter((r) => r.status === "Sent").length;
    const approved = reports.filter((r) => r.status === "Approved").length;
    const draft = reports.filter((r) => r.status === "Draft").length;
    const totalPortions = reports.reduce(
      (sum, r) => sum + (Number(r.totalBeneficiaries) || 0),
      0
    );
    return {
      total: reports.length,
      sent,
      approved,
      draft,
      totalPortions,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => {
        if (statusFilter !== "All" && r.status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const matchSppg = r.sppgName?.toLowerCase().includes(query);
          const matchMenu = r.menu?.toLowerCase().includes(query);
          const matchDate = r.date?.toLowerCase().includes(query);
          if (!matchSppg && !matchMenu && !matchDate) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dateA = new Date(a.date).getTime() || 0;
        const dateB = new Date(b.date).getTime() || 0;
        return sortDirection === "asc" ? dateA - dateB : dateB - dateA;
      });
  }, [reports, statusFilter, searchQuery, sortDirection]);

  const displayedReports = useMemo(
    () => filteredReports.slice(0, visibleCount),
    [filteredReports, visibleCount]
  );
  const remainingCount = Math.max(0, filteredReports.length - displayedReports.length);

  const statusTabs = [
    { id: "All", label: "Semua", count: stats.total },
    { id: "Sent", label: "Sent", count: stats.sent },
    { id: "Approved", label: "Approved", count: stats.approved },
    { id: "Draft", label: "Draft", count: stats.draft },
  ];

  const getStatusColor = (status: string): "warning" | "primary" | "success" =>
    status === "Draft" ? "warning" : status === "Approved" ? "primary" : "success";

  return (
    <div className="space-y-5">
      {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Riwayat Laporan
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAddNewReport}
            className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98]"
          >
            <Icon icon="solar:add-circle-linear" width={16} height={16} />
            <span>Buat Laporan Baru</span>
          </button>
        </div>
      </div>

      {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Laporan</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
              <Icon icon="solar:documents-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {stats.total.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Laporan tersimpan</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Terkirim (Sent)</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
              <Icon icon="solar:check-circle-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-success">
              {stats.sent.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Sudah dipublikasikan</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Draft Tersimpan</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
              <Icon icon="solar:clock-circle-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-warning">
              {stats.draft.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Belum disetujui</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Akumulasi Penerima</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsecondary text-secondary shrink-0">
              <Icon icon="solar:users-group-rounded-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {stats.totalPortions.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Total porsi terlapor</p>
          </div>
        </div>
      </div>

      {/* MAIN REPORTS CARD */}
      <CardBox className="animate-ui-enter p-5 space-y-4">
        {/* FILTER & VIEW TOOLBAR */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-border">
          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "bg-muted text-foreground hover:bg-lightprimary hover:text-primary"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                      active ? "bg-white/25 text-white" : "bg-card text-muted-foreground"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search, Sort & View Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Icon
                icon="solar:magnifer-linear"
                width={15}
                height={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                placeholder="Cari menu atau tanggal..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="h-9 w-full sm:w-56 rounded-md border border-border bg-transparent pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <Icon icon="solar:close-circle-linear" width={14} height={14} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={toggleSort}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-3 text-xs font-medium text-foreground transition-colors"
              title="Urutkan Tanggal"
            >
              <Icon icon="solar:sort-vertical-linear" width={15} height={15} />
              <span>{sortDirection === "asc" ? "Terlama" : "Terbaru"}</span>
            </button>

            <div className="inline-flex h-9 rounded-md border border-border bg-muted p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                title="Tampilan Kartu"
                className={`px-2.5 rounded flex items-center justify-center transition-colors ${
                  viewMode === "grid"
                    ? "bg-card text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon icon="solar:widget-4-linear" width={16} height={16} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                title="Tampilan Tabel"
                className={`px-2.5 rounded flex items-center justify-center transition-colors ${
                  viewMode === "table"
                    ? "bg-card text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon icon="solar:list-linear" width={16} height={16} />
              </button>
            </div>
          </div>
        </div>

        {/* CONTENT: EMPTY STATE, GRID, OR TABLE */}
        {filteredReports.length === 0 ? (
          <div className="py-12 px-6 flex flex-col items-center justify-center text-center space-y-3 rounded-[7px] border border-dashed border-border bg-muted/30">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-lightprimary text-primary">
              <Icon icon="solar:document-text-linear" width={24} height={24} />
            </div>
            <div>
              <h6 className="text-sm font-semibold text-foreground">Belum Ada Laporan</h6>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                {searchQuery || statusFilter !== "All"
                  ? "Tidak ada laporan yang sesuai dengan filter atau kata kunci pencarian."
                  : "Belum ada riwayat distribusi makanan harian. Buat laporan pertama Anda sekarang."}
              </p>
            </div>
            {searchQuery || statusFilter !== "All" ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("All");
                }}
                className="inline-flex h-8 items-center rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-3.5 text-xs font-medium text-foreground transition-colors"
              >
                Reset Filter
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddNewReport}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-3.5 text-xs font-medium text-white transition-colors"
              >
                <Icon icon="solar:add-circle-linear" width={15} height={15} />
                <span>Buat Laporan Baru</span>
              </button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {displayedReports.map((report) => {
              const dbRow = dbReportMap.get(report.id);
              const photoUrl = dbRow?.photo_url || report.photoUrl;
              const posterUrl = dbRow?.poster_url || report.posterUrl;
              const energi = report.giziBesar?.Energi || 0;

              return (
                <div
                  key={report.id}
                  className="rounded-[7px] border border-border bg-card hover:border-primary/40 transition-colors p-2.5 flex flex-col justify-between gap-2"
                >
                  {/* Image Frame */}
                  <div className="relative w-full h-32 rounded-md overflow-hidden bg-muted border border-border flex items-center justify-center">
                    {photoUrl ? (
                      <ReportThumb
                        src={photoUrl}
                        alt={`Foto ${report.menu}`}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-0.5 text-muted-foreground">
                        <Icon icon="solar:chef-hat-linear" width={22} height={22} />
                        <span className="text-[11px]">Tidak ada foto</span>
                      </div>
                    )}

                    <div className="absolute top-1.5 right-1.5">
                      <Badge
                        variant="solid"
                        color={getStatusColor(report.status)}
                        className="text-[11px] px-2 py-0.5"
                      >
                        {report.status}
                      </Badge>
                    </div>

                    {posterUrl && (
                      <div className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-medium text-white">
                        <Icon icon="solar:gallery-check-linear" width={11} height={11} className="text-warning" />
                        <span>Poster</span>
                      </div>
                    )}
                  </div>

                  {/* Date, Menu & Metrics */}
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                        <Icon icon="solar:calendar-linear" width={12} height={12} />
                        {formatTanggalPendek(report.date)}
                      </span>
                      {energi > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground">
                          <Icon icon="solar:flame-linear" width={11} height={11} className="text-warning" />
                          {energi} kkal
                        </span>
                      )}
                    </div>

                    <h6
                      className="text-xs font-semibold text-foreground leading-snug line-clamp-1"
                      title={report.menu}
                    >
                      {toTitleCase(report.menu || "-")}
                    </h6>

                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-0.5 font-medium">
                        <Icon icon="solar:users-group-rounded-linear" width={11} height={11} />
                        {report.totalBeneficiaries.toLocaleString("id-ID")}
                      </span>
                      {report.largePortions > 0 && (
                        <span>B:{report.largePortions.toLocaleString("id-ID")}</span>
                      )}
                      {report.smallPortions > 0 && (
                        <span>K:{report.smallPortions.toLocaleString("id-ID")}</span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 border-t border-border flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectReport(report)}
                      className="flex-1 inline-flex h-7 items-center justify-center gap-1 rounded-md bg-primary hover:bg-primaryemphasis text-[11px] font-medium text-white transition-colors"
                      title="Lihat Detail & Poster"
                    >
                      <Icon icon="solar:eye-linear" width={13} height={13} />
                      <span>Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSticker(report)}
                      className="flex h-7 w-7 items-center justify-center rounded-md bg-lightsecondary text-secondary hover:bg-secondary hover:text-white transition-colors"
                      title="Cetak Stiker Ompreng"
                    >
                      <Icon icon="solar:printer-linear" width={13} height={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditReport(report)}
                      className="flex h-7 w-7 items-center justify-center rounded-md bg-lightwarning text-warning hover:bg-warning hover:text-white transition-colors"
                      title="Edit / Revisi Laporan"
                    >
                      <Icon icon="solar:pen-2-linear" width={13} height={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReport(report.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-md bg-lighterror text-error hover:bg-error hover:text-white transition-colors"
                      title="Hapus Laporan"
                    >
                      <Icon icon="solar:trash-bin-trash-linear" width={13} height={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {remainingCount > 0 && (
            <div className="flex items-center justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="inline-flex h-9 items-center gap-2 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-4 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98]"
              >
                <Icon icon="solar:alt-arrow-down-linear" width={15} height={15} />
                <span>
                  Tampilkan {Math.min(PAGE_SIZE, remainingCount)} Lainnya ({remainingCount} tersisa)
                </span>
              </button>
            </div>
          )}
          </div>
        ) : (
          /* TABLE VIEW (TailwindAdmin ProductPerformance style) */
          <div className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-foreground">
                  <th className="py-2.5 px-3 ps-0">Tanggal</th>
                  <th className="py-2.5 px-3">Menu Makanan</th>
                  <th className="py-2.5 px-3">Penerima &amp; Gizi</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 pe-0 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {displayedReports.map((report) => {
                  const dbRow = dbReportMap.get(report.id);
                  const photoUrl = dbRow?.photo_url || report.photoUrl;
                  const energi = report.giziBesar?.Energi || 0;

                  return (
                    <tr
                      key={report.id}
                      className="hover:bg-lightprimary/40 transition-colors"
                    >
                      <td className="py-3 px-3 ps-0 whitespace-nowrap font-medium text-foreground">
                        {formatTanggalPendek(report.date)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          {photoUrl ? (
                            <div className="h-9 w-9 rounded-md overflow-hidden border border-border shrink-0">
                              <ReportThumb
                                src={photoUrl}
                                alt=""
                                sizes="36px"
                              />
                            </div>
                          ) : (
                            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-lightprimary text-primary shrink-0">
                              <Icon icon="solar:chef-hat-linear" width={16} height={16} />
                            </div>
                          )}
                          <span className="font-semibold text-foreground line-clamp-2 max-w-[260px]">
                            {toTitleCase(report.menu || "-")}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-semibold text-foreground">
                          {report.totalBeneficiaries.toLocaleString("id-ID")} penerima
                        </div>
                        {energi > 0 && (
                          <div className="text-[11px] text-muted-foreground">{energi} kkal</div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <Badge
                          variant="solid"
                          color={getStatusColor(report.status)}
                          className="text-[11px] px-2.5 py-0.5"
                        >
                          {report.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 pe-0 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectReport(report)}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-primary hover:bg-primaryemphasis px-2.5 text-[11px] font-medium text-white transition-colors"
                            title="Lihat Detail"
                          >
                            <Icon icon="solar:eye-linear" width={13} height={13} />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenSticker(report)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-lightsecondary text-secondary hover:bg-secondary hover:text-white transition-colors"
                            title="Cetak Stiker"
                          >
                            <Icon icon="solar:printer-linear" width={14} height={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditReport(report)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-lightwarning text-warning hover:bg-warning hover:text-white transition-colors"
                            title="Edit Laporan"
                          >
                            <Icon icon="solar:pen-2-linear" width={14} height={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteReport(report.id)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-lighterror text-error hover:bg-error hover:text-white transition-colors"
                            title="Hapus Laporan"
                          >
                            <Icon icon="solar:trash-bin-trash-linear" width={14} height={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {remainingCount > 0 && (
            <div className="flex items-center justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="inline-flex h-9 items-center gap-2 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-4 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98]"
              >
                <Icon icon="solar:alt-arrow-down-linear" width={15} height={15} />
                <span>
                  Tampilkan {Math.min(PAGE_SIZE, remainingCount)} Lainnya ({remainingCount} tersisa)
                </span>
              </button>
            </div>
          )}
          </div>
        )}
      </CardBox>
    </div>
  );
}
