"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { Icon } from "@iconify/react";
import type { SppgData } from "@/types/sppg";
import type { KelompokData, BeneficiaryData } from "@/types/penerima";
import { fetchKelompokListApi } from "@/lib/api/kelompok";
import { fetchBeneficiaryListApi } from "@/lib/api/penerima";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import CardBox from "@/components/shared/CardBox";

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
  const [loadingPembelian, setLoadingPembelian] = useState(false);

  const [rekapKelompokList, setRekapKelompokList] = useState<KelompokData[]>([]);
  const [rekapBeneficiaryList, setRekapBeneficiaryList] = useState<BeneficiaryData[]>([]);
  const [loadingRekap, setLoadingRekap] = useState(false);
  const [rekapError, setRekapError] = useState<string | null>(null);

  const fetchPembelianSummary = useCallback(async () => {
    setLoadingPembelian(true);
    try {
      const res = await fetch("/api/rekapan/summary");
      const json = await res.json();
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

  return (
    <div className="space-y-4">
      <PageBreadCrumb pageTitle="Rekap Distribusi" />

      {/* 4 COMPACT PASTEL KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] bg-lightprimary px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-primary">Total Kelompok</p>
            <h4 className="text-lg font-semibold text-primary mt-0.5">
              {rekapSummary.kelompok.toLocaleString("id-ID")}
            </h4>
          </div>
          <Icon icon="solar:buildings-2-linear" width={24} height={24} className="text-primary opacity-80" />
        </div>

        <div className="rounded-[7px] bg-lightsecondary px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-secondary">Total Penerima</p>
            <h4 className="text-lg font-semibold text-secondary mt-0.5">
              {rekapSummary.total.toLocaleString("id-ID")}
            </h4>
          </div>
          <Icon icon="solar:users-group-rounded-linear" width={24} height={24} className="text-secondary opacity-80" />
        </div>

        <div className="rounded-[7px] bg-lightsuccess px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-success">Penerima Aktif</p>
            <h4 className="text-lg font-semibold text-success mt-0.5">
              {rekapSummary.aktif.toLocaleString("id-ID")}
            </h4>
          </div>
          <Icon icon="solar:user-check-rounded-linear" width={24} height={24} className="text-success opacity-80" />
        </div>

        <div className="rounded-[7px] bg-lightwarning px-4 py-3 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-warning">Total Belanja PO</p>
            <h4 className="text-base font-semibold text-warning mt-0.5 truncate">
              Rp {totalBelanjaRekap.toLocaleString("id-ID")}
            </h4>
          </div>
          <Icon icon="solar:bag-4-linear" width={24} height={24} className="text-warning opacity-80 shrink-0" />
        </div>
      </div>

      {/* UNIFIED NAVIGATION & ACTION BAR */}
      <div className="rounded-[7px] border border-border bg-card px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-md bg-muted p-1 self-start">
          <button
            type="button"
            onClick={() => setRekapSubTab("penerima")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              rekapSubTab === "penerima"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon icon="solar:users-group-rounded-linear" width={15} height={15} />
            <span>Penerima &amp; Distribusi</span>
          </button>
          <button
            type="button"
            onClick={() => setRekapSubTab("pembelian")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              rekapSubTab === "pembelian"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon icon="solar:bag-4-linear" width={15} height={15} />
            <span>Pembelian &amp; Variasi Harga</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {rekapSubTab === "pembelian" ? (
            <>
              <button
                type="button"
                onClick={handleExportPembelianCsv}
                disabled={pembelianRows.length === 0}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-lightsuccess hover:bg-success hover:text-white px-3 text-xs font-medium text-success transition-colors disabled:opacity-50"
              >
                <Icon icon="solar:download-linear" width={14} height={14} />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-3 text-xs font-medium text-foreground transition-colors"
              >
                <Icon icon="solar:printer-linear" width={14} height={14} />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                onClick={fetchPembelianSummary}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-3 text-xs font-medium text-white transition-colors"
              >
                <Icon icon="solar:refresh-linear" width={14} height={14} className={loadingPembelian ? "animate-spin" : ""} />
                <span>Muat Ulang</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={fetchRekapData}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-3 text-xs font-medium text-white transition-colors"
            >
              <Icon icon="solar:refresh-linear" width={14} height={14} className={loadingRekap ? "animate-spin" : ""} />
              <span>Muat Ulang</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB: PEMBELIAN */}
      {rekapSubTab === "pembelian" && (
        <CardBox className="p-4 space-y-3">
          <div className="pb-3 border-b border-border">
            <h5 className="text-sm font-semibold text-foreground">
              Rekap Pembelian Bahan &amp; Variasi Harga (PO)
            </h5>
            <p className="text-xs text-muted-foreground">
              {pembelianRows.length} item bahan tercatat dari seluruh Purchase Order
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-foreground">
                  <th className="py-2.5 px-3 ps-0">Nama Bahan / Barang</th>
                  <th className="py-2.5 px-3 text-right">Total Qty</th>
                  <th className="py-2.5 px-3 text-right">Harga Min</th>
                  <th className="py-2.5 px-3 text-right">Harga Max</th>
                  <th className="py-2.5 px-3 pe-0 text-right">Total Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pembelianRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      Belum ada data pembelian pada Purchase Order.
                    </td>
                  </tr>
                ) : (
                  pembelianRows.map((row) => (
                    <tr key={`${row.nama_barang}-${row.satuan}`} className="hover:bg-lightprimary/40 transition-colors">
                      <td className="py-2.5 px-3 ps-0 font-semibold text-foreground">{row.nama_barang}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                        {row.total_qty.toLocaleString("id-ID")} {row.satuan}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                        Rp {row.min_harga.toLocaleString("id-ID")}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                        Rp {row.max_harga.toLocaleString("id-ID")}
                      </td>
                      <td className="py-2.5 px-3 pe-0 text-right font-mono font-semibold text-primary">
                        Rp {row.total_nominal.toLocaleString("id-ID")}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardBox>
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
