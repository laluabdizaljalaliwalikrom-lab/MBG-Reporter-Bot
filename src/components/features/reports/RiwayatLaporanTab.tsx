"use client";

import React, { useMemo } from "react";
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
} from "lucide-react";
import SbCard from "@/components/ui/SbCard";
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

function toTitleCase(str: string): string {
  if (!str) return "";
  return str.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase());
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

  return (
    <div className="space-y-6">
      <SbCard
        title="Riwayat Laporan SPPG"
        subtitle={`Total ${reports.length} laporan (${
          reports.filter((r) => r.status === "Sent" || r.status === "Approved").length
        } terkirim, ${reports.filter((r) => r.status === "Draft").length} draft)`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
              <input
                type="text"
                placeholder="Cari SPPG / menu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-7 py-1.5 w-40 sm:w-52 bg-white dark:bg-gray-800 border border-[#d0d5dd] dark:border-gray-700 rounded text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-[#0e357a] focus:ring-1 focus:ring-[#0e357a]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 bg-white dark:bg-gray-800 border border-[#d0d5dd] dark:border-gray-700 rounded text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-[#0e357a] cursor-pointer"
            >
              <option value="All">Semua Status</option>
              <option value="Draft">Draft</option>
              <option value="Approved">Approved</option>
              <option value="Sent">Sent</option>
            </select>
            <button
              onClick={toggleSort}
              className="px-2.5 py-1.5 bg-[#f9fafb] dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 border border-[#d0d5dd] dark:border-gray-700 rounded text-gray-700 dark:text-gray-300 transition-colors flex items-center gap-1.5 text-xs font-medium"
              title="Urutkan Tanggal"
            >
              <ArrowUpDown size={13} />
              <span className="hidden sm:inline">{sortDirection === "asc" ? "Terlama" : "Terbaru"}</span>
            </button>
          </div>
        }
      >
        {/* Card Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredReports.length > 0 ? (
            filteredReports.map((report) => {
              const dbRow = dbReports.find((r) => r.id === report.id);
              const photoUrl = dbRow?.photo_url || report.photoUrl;

              return (
                <div
                  key={report.id}
                  className="bg-white dark:bg-gray-800 border border-[#e4e7ec] dark:border-gray-700 rounded shadow-sm hover:shadow-md transition-shadow p-3.5 flex flex-col justify-between space-y-3"
                >
                  {/* Image Frame */}
                  <div className="relative w-full aspect-[16/10] rounded overflow-hidden bg-gray-100 dark:bg-gray-900 border border-[#e4e7ec] dark:border-gray-700 shadow-inner flex items-center justify-center">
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
                        <UtensilsCrossed size={26} />
                        <span className="text-[10px] font-medium italic">Tidak ada foto</span>
                      </div>
                    )}

                    {/* Status Badge Top Right */}
                    <div className="absolute top-2 right-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shadow-xs ${
                          report.status === "Draft"
                            ? "bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700"
                            : report.status === "Approved"
                            ? "bg-blue-100 text-blue-800 border border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700"
                            : "bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700"
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        <span>{report.status}</span>
                      </span>
                    </div>
                  </div>

                  {/* Date & Menu Title */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0e357a]">
                      <Calendar size={13} className="shrink-0" />
                      <span>{report.date}</span>
                    </div>

                    <h6
                      className="font-bold text-gray-800 dark:text-gray-100 text-sm leading-snug line-clamp-2"
                      title={report.menu}
                    >
                      {toTitleCase(report.menu || "-")}
                    </h6>

                    {report.sppgName && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 font-medium truncate">
                        {report.sppgName}
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-2 border-t border-[#e4e7ec] dark:border-gray-700 flex items-center justify-between gap-1.5">
                    <button
                      onClick={() => onSelectReport(report)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-[#0e357a] hover:bg-[#071e49] text-white rounded text-xs font-bold transition-colors shadow-sm"
                      title="Lihat Detail"
                    >
                      <Eye size={13} />
                      <span>Lihat</span>
                    </button>
                    <button
                      onClick={() => onOpenSticker(report)}
                      className="p-1.5 bg-[#f9fafb] dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 border border-[#d0d5dd] dark:border-gray-600 rounded text-xs transition-colors"
                      title="Cetak Stiker Ompreng"
                    >
                      <Printer size={13} />
                    </button>
                    <button
                      onClick={() => onEditReport(report)}
                      className="p-1.5 bg-[#f9fafb] dark:bg-gray-700 hover:bg-amber-100 dark:hover:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-[#d0d5dd] dark:border-gray-600 rounded text-xs transition-colors"
                      title="Edit Laporan"
                    >
                      <Edit size={13} />
                    </button>
                    <button
                      onClick={() => onDeleteReport(report.id)}
                      className="p-1.5 bg-[#f9fafb] dark:bg-gray-700 hover:bg-rose-100 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-[#d0d5dd] dark:border-gray-600 rounded text-xs transition-colors"
                      title="Hapus Laporan"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full py-16 px-6 flex flex-col items-center justify-center text-center space-y-3 bg-[#f9fafb] dark:bg-gray-800/50 rounded border border-dashed border-[#d0d5dd] dark:border-gray-700 my-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#0e357a] border border-blue-200 dark:border-blue-800 flex items-center justify-center">
                <FileText size={24} />
              </div>
              <div>
                <h6 className="text-sm font-bold text-gray-800 dark:text-gray-100">Belum Ada Laporan</h6>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm">
                  {searchQuery || statusFilter !== "All"
                    ? "Tidak ada laporan yang sesuai dengan filter atau kata kunci pencarian."
                    : "Belum ada riwayat distribusi makanan harian. Buat laporan pertama Anda sekarang."}
                </p>
              </div>
              <button
                onClick={onAddNewReport}
                className="mt-2 px-4 py-2 bg-[#0e357a] hover:bg-[#071e49] text-white rounded text-xs font-bold shadow-sm transition-all flex items-center gap-1.5"
              >
                <Plus size={14} />
                <span>Buat Laporan Baru</span>
              </button>
            </div>
          )}
        </div>
      </SbCard>
    </div>
  );
}
