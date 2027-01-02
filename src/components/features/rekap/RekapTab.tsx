"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { Icon } from "@iconify/react";
import type { SppgData } from "@/types/sppg";
import type { KelompokData, BeneficiaryData } from "@/types/penerima";
import { fetchKelompokListApi } from "@/lib/api/kelompok";
import { fetchBeneficiaryListApi } from "@/lib/api/penerima";
import CardBox from "@/components/shared/CardBox";
import { fetchCachedJson, invalidateCache } from "@/lib/client-cache";

interface RekapRow {
  key: string;
  sppgNama: string;
  kelompokNama: string;
  jenis: string;
  total: number;
  aktif: number;
  nonaktif: number;
  l: number;
  p: number;
}

interface KategoriRow {
  kategori: string;
  total: number;
  aktif: number;
  nonaktif: number;
}

interface PembelianRekapRow {
  nama_barang: string;
  satuan: string;
  total_qty: number;
  total_nominal: number;
  min_harga: number;
  max_harga: number;
  variasi_count: number;
}

interface RekapTabProps {
  sppgList: SppgData[];
}

export default function RekapTab({ sppgList }: RekapTabProps) {
  const [rekapSubTab, setRekapSubTab] = useState<"penerima" | "pembelian">("penerima");
  const [pembelianRows, setPembelianRows] = useState<PembelianRekapRow[]>([]);
  const [pembelianSearch, setPembelianSearch] = useState("");
  const [loadingPembelian, setLoadingPembelian] = useState(false);

  const [rekapKelompokList, setRekapKelompokList] = useState<KelompokData[]>([]);
  const [rekapBeneficiaryList, setRekapBeneficiaryList] = useState<BeneficiaryData[]>([]);
  const [loadingRekap, setLoadingRekap] = useState(false);
  const [rekapError, setRekapError] = useState<string | null>(null);

  const fetchPembelianSummary = useCallback(async (force = false) => {
    setLoadingPembelian(true);
    try {
      if (force) invalidateCache("/api/rekapan/summary");
      const json = await fetchCachedJson<{ status?: string; data?: { pembelian?: PembelianRekapRow[] } }>(
        "/api/rekapan/summary",
        { force }
      );
      if (json.status === "success" && json.data) {
        setPembelianRows(json.data.pembelian || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingPembelian(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void fetchPembelianSummary(), 0);
    return () => clearTimeout(t);
  }, [fetchPembelianSummary]);

  const fetchRekapData = useCallback(async () => {
    setLoadingRekap(true);
    setRekapError(null);
    try {
      const [kData, bData] = await Promise.all([
        fetchKelompokListApi(""),
        fetchBeneficiaryListApi({ sppgId: "" }),
      ]);
      setRekapKelompokList(kData);
      setRekapBeneficiaryList(bData);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal memuat rekap penerima manfaat.";
      setRekapError(msg);
      console.error("Gagal memuat rekap penerima manfaat:", err);
    } finally {
      setLoadingRekap(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void fetchRekapData(), 0);
    return () => clearTimeout(t);
  }, [fetchRekapData]);

  const rekapRows = useMemo<RekapRow[]>(() => {
    const groups = rekapKelompokList;
    const membersAll = rekapBeneficiaryList;
    const rows: RekapRow[] = groups.map((k) => {
      const members = membersAll.filter((b) => b.kelompok_id === k.id);
      const sppg = sppgList.find((s) => s.id === k.sppg_id);
      return {
        key: k.id || k.nama_kelompok,
        sppgNama: sppg?.nama_sppg || "-",
        kelompokNama: k.nama_kelompok,
        jenis: k.jenis || "-",
        total: members.length,
        aktif: members.filter((m) => m.status === "Aktif").length,
        nonaktif: members.filter((m) => m.status !== "Aktif").length,
        l: members.filter((m) => m.gender === "L").length,
        p: members.filter((m) => m.gender === "P").length,
      };
    });
    const assignedIds = new Set(groups.map((g) => g.id).filter(Boolean));
    const unassigned = membersAll.filter((b) => !b.kelompok_id || !assignedIds.has(b.kelompok_id));
    if (unassigned.length > 0) {
      rows.push({
        key: "tanpa-kelompok",
        sppgNama: "-",
        kelompokNama: "Tanpa Kelompok",
        jenis: "-",
        total: unassigned.length,
        aktif: unassigned.filter((m) => m.status === "Aktif").length,
        nonaktif: unassigned.filter((m) => m.status !== "Aktif").length,
        l: unassigned.filter((m) => m.gender === "L").length,
        p: unassigned.filter((m) => m.gender === "P").length,
      });
    }
    return rows;
  }, [rekapKelompokList, rekapBeneficiaryList, sppgList]);

  const rekapKategoriRows = useMemo<KategoriRow[]>(() => {
    const map = new Map<string, KategoriRow>();
    for (const b of rekapBeneficiaryList) {
      const key = b.kategori || "Tanpa Kategori";
      const cur = map.get(key) || { kategori: key, total: 0, aktif: 0, nonaktif: 0 };
      cur.total += 1;
      if (b.status === "Aktif") cur.aktif += 1;
      else cur.nonaktif += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [rekapBeneficiaryList]);

  const rekapSummary = useMemo(() => {
    return rekapRows.reduce(
      (acc, r) => {
        acc.kelompok += 1;
        acc.total += r.total;
        acc.aktif += r.aktif;
        acc.nonaktif += r.nonaktif;
        acc.l += r.l;
        acc.p += r.p;
        return acc;
      },
      { kelompok: 0, total: 0, aktif: 0, nonaktif: 0, l: 0, p: 0 }
    );
  }, [rekapRows]);

  const totalBelanjaRekap = useMemo(
    () => pembelianRows.reduce((s, r) => s + Number(r.total_nominal || 0), 0),
    [pembelianRows]
  );

  const handleExportPembelianCsv = () => {
    const header = "Nama Barang,Satuan,Total Qty,Harga Min,Harga Max,Total Nominal\n";
    const body = pembelianRows
      .map((r) => `"${r.nama_barang}","${r.satuan}",${r.total_qty},${r.min_harga},${r.max_harga},${r.total_nominal}`)
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-pembelian-mbg-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredPembelianRows = useMemo(() => {
    const q = pembelianSearch.trim().toLowerCase();
    if (!q) return pembelianRows;
    return pembelianRows.filter((r) => r.nama_barang.toLowerCase().includes(q));
  }, [pembelianRows, pembelianSearch]);

  return (
    <div className="space-y-5">
      {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Rekap Distribusi &amp; Belanja
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {rekapSubTab === "pembelian" ? (
            <>
              <button
                type="button"
                onClick={() => void fetchPembelianSummary(true)}
                title="Muat ulang"
                className="inline-flex h-10 sm:h-9 w-10 sm:w-9 items-center justify-center rounded-[7px] border border-border bg-card text-muted-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.98]"
              >
                <Icon icon="solar:refresh-linear" width={16} height={16} className={loadingPembelian ? "animate-spin" : ""} />
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-3.5 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98]"
              >
                <Icon icon="solar:printer-linear" width={16} height={16} />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                onClick={handleExportPembelianCsv}
                disabled={pembelianRows.length === 0}
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-3.5 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
              >
                <Icon icon="solar:download-linear" width={16} height={16} />
                <span>Export CSV</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={fetchRekapData}
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-3.5 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98]"
            >
              <Icon icon="solar:refresh-linear" width={16} height={16} className={loadingRekap ? "animate-spin" : ""} />
              <span>Muat Ulang</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Kelompok</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
              <Icon icon="solar:buildings-2-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {rekapSummary.kelompok.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Sekolah &amp; posyandu</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Penerima</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsecondary text-secondary shrink-0">
              <Icon icon="solar:users-group-rounded-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {rekapSummary.total.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Terdaftar di sistem</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Penerima Aktif</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
              <Icon icon="solar:user-check-rounded-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-success">
              {rekapSummary.aktif.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Menerima distribusi</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Belanja PO</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
              <Icon icon="solar:bag-4-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-base sm:text-lg font-bold tabular-nums text-foreground truncate">
              Rp {totalBelanjaRekap.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">{pembelianRows.length} jenis bahan</p>
          </div>
        </div>
      </div>

      {/* CLEAN UNDERLINE TAB NAVIGATION */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setRekapSubTab("penerima")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            rekapSubTab === "penerima"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:users-group-rounded-linear" width={16} height={16} />
          <span>Penerima &amp; Distribusi</span>
        </button>
        <button
          type="button"
          onClick={() => setRekapSubTab("pembelian")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            rekapSubTab === "pembelian"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:bag-4-linear" width={16} height={16} />
          <span>Pembelian &amp; Variasi Harga</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
              rekapSubTab === "pembelian" ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {pembelianRows.length}
          </span>
        </button>
      </div>

      {/* TAB: PEMBELIAN */}
      {rekapSubTab === "pembelian" && (
        <div className="animate-ui-enter rounded-[7px] border border-border bg-card overflow-hidden">
          <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h5 className="text-sm font-semibold text-foreground">
                Rekap Pembelian Bahan &amp; Variasi Harga (PO)
              </h5>
              <p className="text-xs text-muted-foreground">
                Menampilkan {filteredPembelianRows.length} dari {pembelianRows.length} item bahan
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Icon
                icon="solar:magnifer-linear"
                width={15}
                height={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="text"
                value={pembelianSearch}
                onChange={(e) => setPembelianSearch(e.target.value)}
                placeholder="Cari nama bahan..."
                className="h-10 sm:h-9 w-full pl-9 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="py-3 px-4">Nama Bahan / Barang</th>
                  <th className="py-3 px-4 text-right">Total Qty</th>
                  <th className="py-3 px-4 text-right">Harga Min</th>
                  <th className="py-3 px-4 text-right">Harga Max</th>
                  <th className="py-3 px-4 text-right">Total Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredPembelianRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-muted-foreground">
                      Belum ada data pembelian pada filter ini.
                    </td>
                  </tr>
                ) : (
                  filteredPembelianRows.map((row) => (
                    <tr key={`${row.nama_barang}-${row.satuan}`} className="hover:bg-lightprimary/25 transition-colors">
                      <td className="py-3 px-4 font-semibold text-foreground">{row.nama_barang}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-muted-foreground">
                        {row.total_qty.toLocaleString("id-ID")} {row.satuan}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-muted-foreground">
                        Rp {row.min_harga.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-muted-foreground">
                        Rp {row.max_harga.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-primary">
                        Rp {row.total_nominal.toLocaleString("id-ID")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: PENERIMA */}
      {rekapSubTab === "penerima" && (
        <div className="space-y-4">
          {rekapError && (
            <div className="rounded-[7px] border border-error/30 bg-lighterror px-4 py-2.5 text-xs font-medium text-error">
              {rekapError}
            </div>
          )}

          <CardBox className="p-4 space-y-3">
            <div className="pb-3 border-b border-border">
              <h5 className="text-sm font-semibold text-foreground">
                Rekap Penerima Manfaat per Kelompok
              </h5>
              <p className="text-xs text-muted-foreground">
                Distribusi data penerima per sekolah &amp; posyandu
              </p>
            </div>
            {loadingRekap ? (
              <p className="text-muted-foreground text-xs py-8 text-center">Memuat rekap...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-xs font-semibold text-foreground">
                      <th className="py-2.5 px-3 ps-0">#</th>
                      <th className="py-2.5 px-3">Kelompok</th>
                      <th className="py-2.5 px-3">Jenis</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-right">Aktif</th>
                      <th className="py-2.5 px-3 text-right">Nonaktif</th>
                      <th className="py-2.5 px-3 text-right">L</th>
                      <th className="py-2.5 px-3 pe-0 text-right">P</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rekapRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-muted-foreground">
                          Belum ada data kelompok/penerima.
                        </td>
                      </tr>
                    ) : (
                      rekapRows.map((r, idx) => (
                        <tr key={r.key} className="hover:bg-lightprimary/40 transition-colors">
                          <td className="py-2.5 px-3 ps-0 text-muted-foreground">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-semibold text-foreground">{r.kelompokNama}</td>
                          <td className="py-2.5 px-3 text-muted-foreground">{r.jenis}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-foreground">{r.total}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-success">{r.aktif}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-error">{r.nonaktif}</td>
                          <td className="py-2.5 px-3 text-right text-muted-foreground">{r.l}</td>
                          <td className="py-2.5 px-3 pe-0 text-right text-muted-foreground">{r.p}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {rekapRows.length > 0 && (
                    <tfoot className="bg-muted/40 text-xs font-semibold text-foreground border-t border-border">
                      <tr>
                        <td className="py-2.5 px-3 ps-0" colSpan={3}>Total</td>
                        <td className="py-2.5 px-3 text-right">{rekapSummary.total}</td>
                        <td className="py-2.5 px-3 text-right text-success">{rekapSummary.aktif}</td>
                        <td className="py-2.5 px-3 text-right text-error">{rekapSummary.nonaktif}</td>
                        <td className="py-2.5 px-3 text-right">{rekapSummary.l}</td>
                        <td className="py-2.5 px-3 pe-0 text-right">{rekapSummary.p}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </CardBox>

          <CardBox className="p-4 space-y-3">
            <div className="pb-3 border-b border-border">
              <h5 className="text-sm font-semibold text-foreground">Breakdown per Kategori</h5>
              <p className="text-xs text-muted-foreground">
                Rincian status penerima per kategori gizi &amp; sekolah
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-xs font-semibold text-foreground">
                    <th className="py-2.5 px-3 ps-0">Kategori</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Aktif</th>
                    <th className="py-2.5 px-3 pe-0 text-right">Nonaktif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rekapKategoriRows.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-muted-foreground">
                        Belum ada data.
                      </td>
                    </tr>
                  ) : (
                    rekapKategoriRows.map((r) => (
                      <tr key={r.kategori} className="hover:bg-lightprimary/40 transition-colors">
                        <td className="py-2.5 px-3 ps-0 font-medium text-foreground">{r.kategori}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-foreground">{r.total}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-success">{r.aktif}</td>
                        <td className="py-2.5 px-3 pe-0 text-right font-semibold text-error">{r.nonaktif}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardBox>
        </div>
      )}
    </div>
  );
}
