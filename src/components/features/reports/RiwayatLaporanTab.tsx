"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  X,
  ArrowUpDown,
  UtensilsCrossed,
  Calendar,
  Eye,
  Printer,
  Edit,
  Trash2,
  FileText,
  Plus,
  LayoutGrid,
  List,
  Users,
  CheckCircle2,
  Clock,
  ImageIcon,
  Flame,
} from "lucide-react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import type { Report } from "@/types/report";
import type { MBGReport } from "@/lib/hooks/useLaporanRealtime";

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

  const statusTabs = [
    { id: "All", label: "Semua", count: stats.total },
    { id: "Sent", label: "Sent", count: stats.sent },
    { id: "Approved", label: "Approved", count: stats.approved },
    { id: "Draft", label: "Draft", count: stats.draft },
  ];

  return (
    <div className="space-y-6">
      <PageBreadCrumb pageTitle="Riwayat Laporan" />

      {/* SUMMARY STATS STRIP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">
              Total Laporan
            </span>
            <span className="text-lg font-bold text-gray-800 dark:text-white">
              {stats.total.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-bgn-green">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">
              Terkirim (Sent)
            </span>
            <span className="text-lg font-bold text-gray-800 dark:text-white">
              {stats.sent.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-bgn-gold-50 text-bgn-gold-600 dark:bg-bgn-gold/15 dark:text-bgn-gold">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">
              Draft Tersimpan
            </span>
            <span className="text-lg font-bold text-gray-800 dark:text-white">
              {stats.draft.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-light-50 text-blue-light-600 dark:bg-blue-light-500/15 dark:text-bgn-sky">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 block">
              Akumulasi Penerima
            </span>
            <span className="text-lg font-bold text-gray-800 dark:text-white">
              {stats.totalPortions.toLocaleString("id-ID")}
            </span>
          </div>
        </div>
      </div>

      {/* MAIN REPORTS CARD */}
      <ComponentCard
        title="Daftar Riwayat Laporan"
        desc="Kelola poster, caption WhatsApp, stiker ompreng, atau revisi laporan distribusi harian."
        actions={
          <Button
            type="button"
            variant="primary"
            size="sm"
            startIcon={<Plus className="w-4 h-4" />}
            onClick={onAddNewReport}
          >
            Buat Laporan Baru
          </Button>
        }
      >
        {/* FILTER & VIEW TOOLBAR */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-gray-800">
          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-brand-50 text-brand-700 border-brand-300 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-600"
                      : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100 dark:bg-gray-800/60 dark:text-gray-300 dark:border-gray-700"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none ${
                      active
                        ? "bg-brand-700 text-white dark:bg-brand-500"
                        : "bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search, Sort & Grid/Table Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={14}
              />
              <input
                type="text"
                placeholder="Cari menu atau tanggal..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-8 pr-7 w-full sm:w-56 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs text-gray-800 dark:text-gray-100 placeholder:text-gray-400 outline-none focus:border-brand-400 focus:bg-white dark:focus:bg-gray-900 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={toggleSort}
              className="h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 transition-colors"
              title="Urutkan Tanggal"
            >
              <ArrowUpDown size={13} />
              <span>{sortDirection === "asc" ? "Terlama" : "Terbaru"}</span>
            </button>

            <div className="inline-flex h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                title="Tampilan Kartu"
                className={`px-2.5 rounded-md flex items-center justify-center transition-colors ${
                  viewMode === "grid"
                    ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                    : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
                }`}
              >
                <LayoutGrid size={14} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                title="Tampilan Tabel"
                className={`px-2.5 rounded-md flex items-center justify-center transition-colors ${
                  viewMode === "table"
                    ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                    : "text-gray-500 hover:text-gray-700 dark:text-gray-400"
                }`}
              >
                <List size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* CONTENT: EMPTY STATE, GRID, OR TABLE */}
        {filteredReports.length === 0 ? (
          <div className="py-14 px-6 flex flex-col items-center justify-center text-center space-y-3 bg-gray-50/70 dark:bg-gray-800/30 rounded-xl border border-dashed border-gray-300 dark:border-gray-700">
            <div className="w-12 h-12 rounded-full bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-bgn-gold flex items-center justify-center">
              <FileText size={22} />
            </div>
            <div>
              <h6 className="text-sm font-bold text-gray-800 dark:text-gray-100">
                Belum Ada Laporan
              </h6>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm">
                {searchQuery || statusFilter !== "All"
                  ? "Tidak ada laporan yang sesuai dengan filter atau kata kunci pencarian."
                  : "Belum ada riwayat distribusi makanan harian. Buat laporan pertama Anda sekarang."}
              </p>
            </div>
            {searchQuery || statusFilter !== "All" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("All");
                }}
              >
                Reset Filter
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                startIcon={<Plus size={14} />}
                onClick={onAddNewReport}
              >
                Buat Laporan Baru
              </Button>
            )}
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredReports.map((report) => {
              const dbRow = dbReports.find((r) => r.id === report.id);
              const photoUrl = dbRow?.photo_url || report.photoUrl;
              const posterUrl = dbRow?.poster_url || report.posterUrl;
              const energi = report.giziBesar?.Energi || 0;

              return (
                <div
                  key={report.id}
                  className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.02] hover:border-brand-300 dark:hover:border-brand-600 transition-all p-4 flex flex-col justify-between space-y-3.5"
                >
                  {/* Image Frame */}
                  <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 flex items-center justify-center">
                    {photoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={photoUrl}
                        alt={`Foto ${report.menu}`}
                        loading="lazy"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-gray-400">
                        <UtensilsCrossed size={24} />
                        <span className="text-[11px] font-medium italic">
                          Tidak ada foto
                        </span>
                      </div>
                    )}

                    {/* Status Badge Top Right */}
                    <div className="absolute top-2.5 right-2.5">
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
                    </div>

                    {/* Poster Ready Tag Bottom Left */}
                    {posterUrl && (
                      <div className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-gray-900/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                        <ImageIcon size={10} className="text-bgn-gold" />
                        <span>Poster Siap</span>
                      </div>
                    )}
                  </div>

                  {/* Date, Menu & Metrics */}
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-bgn-gold">
                        <Calendar size={13} className="shrink-0" />
                        <span>{formatTanggalPendek(report.date)}</span>
                      </div>
                      {energi > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                          <Flame size={12} className="text-bgn-gold" />
                          {energi} kkal
                        </span>
                      )}
                    </div>

                    <h6
                      className="font-bold text-gray-800 dark:text-white/90 text-sm leading-snug line-clamp-2"
                      title={report.menu}
                    >
                      {toTitleCase(report.menu || "-")}
                    </h6>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-500 dark:text-gray-400">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Users size={12} />
                        {report.totalBeneficiaries.toLocaleString("id-ID")} penerima
                      </span>
                      {report.largePortions > 0 && (
                        <span>Besar: {report.largePortions.toLocaleString("id-ID")}</span>
                      )}
                      {report.smallPortions > 0 && (
                        <span>Kecil: {report.smallPortions.toLocaleString("id-ID")}</span>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectReport(report)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-bgn-navy hover:bg-brand-800 text-white rounded-lg text-xs font-semibold transition-colors"
                      title="Lihat Detail & Poster"
                    >
                      <Eye size={13} />
                      <span>Lihat Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSticker(report)}
                      className="p-2 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-lg transition-colors"
                      title="Cetak Stiker Ompreng"
                    >
                      <Printer size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditReport(report)}
                      className="p-2 bg-gray-50 dark:bg-gray-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-gray-200 dark:border-gray-700 rounded-lg transition-colors"
                      title="Edit / Revisi Laporan"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReport(report.id)}
                      className="p-2 bg-gray-50 dark:bg-gray-800 hover:bg-error-50 dark:hover:bg-error-500/10 text-error-600 dark:text-error-400 border border-gray-200 dark:border-gray-700 rounded-lg transition-colors"
                      title="Hapus Laporan"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* TABLE VIEW */
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50/80 dark:bg-gray-800/50 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Menu Makanan</th>
                  <th className="px-4 py-3">Penerima &amp; Gizi</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 text-xs">
                {filteredReports.map((report) => {
                  const dbRow = dbReports.find((r) => r.id === report.id);
                  const photoUrl = dbRow?.photo_url || report.photoUrl;
                  const energi = report.giziBesar?.Energi || 0;

                  return (
                    <tr
                      key={report.id}
                      className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap font-semibold text-gray-800 dark:text-gray-200">
                        {formatTanggalPendek(report.date)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {photoUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={photoUrl}
                              alt=""
                              className="w-10 h-10 rounded-lg object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-400 shrink-0">
                              <UtensilsCrossed size={14} />
                            </div>
                          )}
                          <span className="font-semibold text-gray-800 dark:text-white line-clamp-2">
                            {toTitleCase(report.menu || "-")}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-600 dark:text-gray-300">
                        <div className="font-semibold">
                          {report.totalBeneficiaries.toLocaleString("id-ID")} penerima
                        </div>
                        {energi > 0 && (
                          <div className="text-[11px] text-gray-400">{energi} kkal</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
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
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectReport(report)}
                            className="px-2.5 py-1.5 bg-bgn-navy hover:bg-brand-800 text-white rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center gap-1"
                            title="Lihat Detail"
                          >
                            <Eye size={12} />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenSticker(report)}
                            className="p-1.5 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 rounded-lg"
                            title="Cetak Stiker"
                          >
                            <Printer size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditReport(report)}
                            className="p-1.5 bg-gray-50 dark:bg-gray-800 hover:bg-amber-50 text-amber-600 dark:text-amber-400 border border-gray-200 dark:border-gray-700 rounded-lg"
                            title="Edit Laporan"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteReport(report.id)}
                            className="p-1.5 bg-gray-50 dark:bg-gray-800 hover:bg-error-50 text-error-600 dark:text-error-400 border border-gray-200 dark:border-gray-700 rounded-lg"
                            title="Hapus Laporan"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ComponentCard>
    </div>
  );
}
