"use client";

import React, { useMemo, useState } from "react";
import { Copy, ExternalLink, FileCheck2, Plus, Printer, Save, Search } from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import type { PeriodItem } from "@/context/PeriodContext";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";
import {
  formatRupiah,
  formatTanggalIndo,
  terbilangRupiah,
  type LpdhRow,
  type PayrollRow,
  type TransactionRow,
} from "./finance-utils";

interface KeuanganLpdhKuitansiSubTabProps {
  mode: "kuitansi" | "lpdh";
  activeSppg: SppgData | null;
  activePeriod: PeriodItem | null;
  transactions: TransactionRow[];
  payroll: PayrollRow[];
  lpdhRows: LpdhRow[];
  onRefresh: () => Promise<void>;
  showToast: ToastCallback;
}

const LPDH_SHEETS = [
  "1. Identitas SPPG",
  "2. Penerima Manfaat",
  "3. Belanja Bahan Baku",
  "4. Pengeluaran Operasional",
  "5. Insentif Fasilitas",
  "6. Saldo VA & Top-Up",
  "7. Ketepatan Unggah SIPGN",
  "8. Penandatangan 3 Pihak",
];

export default function KeuanganLpdhKuitansiSubTab({
  mode,
  activeSppg,
  activePeriod,
  transactions,
  payroll,
  lpdhRows,
  onRefresh,
  showToast,
}: KeuanganLpdhKuitansiSubTabProps) {
  const today = new Date().toISOString().split("T")[0];

  // Kuitansi state
  const [kuitansiMode, setKuitansiMode] = useState<"biasa" | "gaji">("biasa");
  const [kuitansiSearch, setKuitansiSearch] = useState("");
  const [showNewKuitansi, setShowNewKuitansi] = useState(false);
  const [selectedPrintKuitansi, setSelectedPrintKuitansi] = useState<{
    nomor: string;
    tanggal: string;
    diterimaDari: string;
    uraian: string;
    nominal: number;
    penerima: string;
    kota: string;
    mengetahuiNama: string;
    mengetahuiJabatan: string;
    penerimaJabatan: string;
  } | null>(null);

  const [kwtForm, setKwtForm] = useState({
    nomor: `001/KWT/LOMBOKTI/XII/2026`,
    tanggal: today,
    diterimaDari: activeSppg?.kepala_sppg || "Kepala SPPG",
    kota: activeSppg?.address_city || "Lombok Timur",
    nominal: 0,
    terbilang: "",
    uraian: "",
    mengetahuiNama: activeSppg?.akuntan || "",
    mengetahuiJabatan: "Pengawas Keuangan / Akuntan",
    penerimaNama: "",
    penerimaJabatan: "Penerima / Supplier",
  });

  // LPDH state
  const [gdriveUrl, setGdriveUrl] = useState(activeSppg?.gdrive_lpdh_folder_url || "");
  const [lpdhFilter, setLpdhFilter] = useState<"all" | "filled" | "empty">("all");
  const [lpdhSearch, setLpdhSearch] = useState("");
  const [activeLpdhDate, setActiveLpdhDate] = useState<string | null>(null);
  const [lpdhSheetIdx, setLpdhSheetIdx] = useState(0);
  const [savingLpdh, setSavingLpdh] = useState(false);
  const [lpdhForm, setLpdhForm] = useState({
    nomor_lpdh: `LPDH/${activeSppg?.sppg_code || "SPPG"}/${today.replace(/-/g, "")}`,
    total_bahan: 0,
    total_operasional: 0,
    total_relawan: 0,
    saldo_va: 0,
    usulan_topup: 0,
    catatan: "",
    status: "Tervalidasi",
  });

  const periodDays = useMemo(() => {
    const start = activePeriod?.start_date ? new Date(activePeriod.start_date) : new Date();
    const end = activePeriod?.end_date ? new Date(activePeriod.end_date) : new Date();
    const list: { date: string; dayName: string; isWeekend: boolean; hpe: number }[] = [];
    const cur = new Date(start);
    let hpe = 0;
    let safety = 0;
    while (cur <= end && safety < 45) {
      const iso = cur.toISOString().split("T")[0];
      const day = cur.getDay();
      const isWeekend = day === 0 || day === 6;
      if (!isWeekend) hpe += 1;
      list.push({
        date: iso,
        dayName: cur.toLocaleDateString("id-ID", { weekday: "long" }),
        isWeekend,
        hpe: isWeekend ? 0 : hpe,
      });
      cur.setDate(cur.getDate() + 1);
      safety++;
    }
    return list;
  }, [activePeriod]);

  const lpdhMap = useMemo(() => new Map(lpdhRows.map((r) => [r.tanggal, r])), [lpdhRows]);

  const handleSaveNewKuitansi = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/keuangan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sppg_id: activeSppg?.id || null,
          tanggal: kwtForm.tanggal,
          nomor_bukti: kwtForm.nomor,
          buku_pembantu: "bp_petty",
          tipe: "KELUAR",
          uraian: kwtForm.uraian,
          penerima_dana: kwtForm.penerimaNama,
          nominal: Number(kwtForm.nominal) || 0,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Kuitansi baru berhasil disimpan!", "success");
        setShowNewKuitansi(false);
        await onRefresh();
      } else {
        showToast(json.message || "Gagal menyimpan kuitansi.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan kuitansi.", "error");
    }
  };

  const handleSaveLpdh = async () => {
    if (!activeLpdhDate) return;
    setSavingLpdh(true);
    try {
      const res = await fetch("/api/keuangan/lpdh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sppg_id: activeSppg?.id || null,
          tanggal: activeLpdhDate,
          total_bahan: Number(lpdhForm.total_bahan) || 0,
          total_operasional: Number(lpdhForm.total_operasional) || 0,
          total_relawan: Number(lpdhForm.total_relawan) || 0,
          status: lpdhForm.status,
          catatan: `${lpdhForm.nomor_lpdh} | ${lpdhForm.catatan}`.trim(),
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(`LPDH tanggal ${activeLpdhDate} berhasil disimpan!`, "success");
        setActiveLpdhDate(null);
        await onRefresh();
      } else {
        showToast(json.message || "Gagal menyimpan LPDH.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan LPDH.", "error");
    } finally {
      setSavingLpdh(false);
    }
  };

  if (mode === "kuitansi") {
    const rows =
      kuitansiMode === "biasa"
        ? transactions.map((t) => ({
            id: t.id,
            nomor: t.nomor_bukti || `KW-${t.id.slice(0, 6)}`,
            tanggal: t.tanggal,
            diterimaDari: activeSppg?.kepala_sppg || "Kepala SPPG",
            uraian: t.uraian,
            nominal: Number(t.nominal) || 0,
            penerima: t.penerima_dana || "-",
          }))
        : payroll.map((p) => ({
            id: p.id,
            nomor: `KW-GJ-${p.id.slice(0, 6)}`,
            tanggal: today,
            diterimaDari: activeSppg?.kepala_sppg || "Kepala SPPG",
            uraian: `Honorarium Relawan (${p.jabatan}) - ${p.hari_hadir} hari hadir`,
            nominal: Number(p.total_insentif) || 0,
            penerima: p.nama_relawan,
          }));

    const filtered = rows.filter((r) =>
      !kuitansiSearch.trim()
        ? true
        : r.nomor.toLowerCase().includes(kuitansiSearch.toLowerCase()) ||
          r.uraian.toLowerCase().includes(kuitansiSearch.toLowerCase()) ||
          r.penerima.toLowerCase().includes(kuitansiSearch.toLowerCase())
    );

    return (
      <div className="space-y-6">
        <div className="print:hidden space-y-5">
          <ComponentCard
            title="Manajemen Kuitansi Pembayaran"
            desc="Kuitansi pembayaran umum dan kuitansi gaji relawan dengan konversi Terbilang otomatis."
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg bg-gray-100 dark:bg-gray-800 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setKuitansiMode("biasa")}
                    className={`px-3 py-1.5 rounded-md ${
                      kuitansiMode === "biasa" ? "bg-white dark:bg-gray-700 shadow-xs" : "text-gray-500"
                    }`}
                  >
                    Kuitansi Biasa
                  </button>
                  <button
                    type="button"
                    onClick={() => setKuitansiMode("gaji")}
                    className={`px-3 py-1.5 rounded-md ${
                      kuitansiMode === "gaji" ? "bg-white dark:bg-gray-700 shadow-xs" : "text-gray-500"
                    }`}
                  >
                    Kuitansi Gaji Relawan
                  </button>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  startIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setShowNewKuitansi((v) => !v)}
                >
                  Buat Kuitansi Baru
                </Button>
              </div>
            }
          >
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={kuitansiSearch}
                onChange={(e) => setKuitansiSearch(e.target.value)}
                placeholder="Cari nomor, uraian, atau penerima..."
                className="h-9 w-full pl-9 pr-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
              />
            </div>

            {showNewKuitansi && (
              <form
                onSubmit={handleSaveNewKuitansi}
                className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-25/50 dark:bg-brand-500/10 p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    required
                    placeholder="Nomor Kuitansi *"
                    value={kwtForm.nomor}
                    onChange={(e) => setKwtForm({ ...kwtForm, nomor: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    type="date"
                    required
                    value={kwtForm.tanggal}
                    onChange={(e) => setKwtForm({ ...kwtForm, tanggal: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Telah Diterima Dari"
                    value={kwtForm.diterimaDari}
                    onChange={(e) => setKwtForm({ ...kwtForm, diterimaDari: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="Nominal (Rp) *"
                    value={kwtForm.nominal}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setKwtForm({ ...kwtForm, nominal: v, terbilang: terbilangRupiah(v) });
                    }}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs font-mono font-bold"
                  />
                  <div className="sm:col-span-2 flex gap-2">
                    <input
                      readOnly
                      placeholder="Uang Sejumlah (Terbilang)"
                      value={kwtForm.terbilang || terbilangRupiah(kwtForm.nominal)}
                      className="flex-1 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 px-3 py-2 text-xs italic"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Untuk Pembayaran *"
                    value={kwtForm.uraian}
                    onChange={(e) => setKwtForm({ ...kwtForm, uraian: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Nama Penerima Dana *"
                    value={kwtForm.penerimaNama}
                    onChange={(e) => setKwtForm({ ...kwtForm, penerimaNama: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button type="submit" variant="primary" size="sm">
                    Simpan Kuitansi Baru
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowNewKuitansi(false)}>
                    Batal
                  </Button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                    <th className="px-3 py-3 w-10">No</th>
                    <th className="px-4 py-3">Nomor &amp; Tanggal</th>
                    <th className="px-4 py-3">Diterima Dari</th>
                    <th className="px-4 py-3">Untuk Pembayaran</th>
                    <th className="px-4 py-3 text-right">Jumlah (Rp)</th>
                    <th className="px-4 py-3">Penerima</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filtered.map((r, i) => (
                    <tr key={r.id} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-3 py-3 text-center">{i + 1}</td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold block">{r.nomor}</span>
                        <span className="text-[11px] text-gray-500">{formatTanggalIndo(r.tanggal)}</span>
                      </td>
                      <td className="px-4 py-3">{r.diterimaDari}</td>
                      <td className="px-4 py-3">{r.uraian}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold">{formatRupiah(r.nominal)}</td>
                      <td className="px-4 py-3 font-semibold">{r.penerima}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPrintKuitansi({
                              nomor: r.nomor,
                              tanggal: r.tanggal,
                              diterimaDari: r.diterimaDari,
                              uraian: r.uraian,
                              nominal: r.nominal,
                              penerima: r.penerima,
                              kota: activeSppg?.address_city || "Lombok Timur",
                              mengetahuiNama: activeSppg?.akuntan || "",
                              mengetahuiJabatan: "Pengawas Keuangan / Akuntan",
                              penerimaJabatan: kuitansiMode === "gaji" ? "Relawan SPPG" : "Penerima",
                            });
                            setTimeout(() => window.print(), 150);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold"
                        >
                          <Printer size={12} /> Cetak
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ComponentCard>
        </div>

        {selectedPrintKuitansi && (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-black max-w-[820px] mx-auto print:border-none">
            <div className="border-2 border-black p-6 space-y-4 font-serif text-xs">
              <div className="flex justify-between items-start border-b border-black pb-2">
                <div>
                  <h3 className="text-base font-bold uppercase">KUITANSI PEMBAYARAN</h3>
                  <p>{activeSppg?.nama_sppg || "SPPG"}</p>
                </div>
                <div className="text-right font-mono">
                  <p>No: {selectedPrintKuitansi.nomor}</p>
                  <p>Tgl: {formatTanggalIndo(selectedPrintKuitansi.tanggal)}</p>
                </div>
              </div>
              <div className="space-y-2">
                <p><strong>Telah Terima Dari:</strong> {selectedPrintKuitansi.diterimaDari}</p>
                <p><strong>Uang Sejumlah:</strong> <span className="italic font-bold">{terbilangRupiah(selectedPrintKuitansi.nominal)}</span></p>
                <p><strong>Untuk Pembayaran:</strong> {selectedPrintKuitansi.uraian}</p>
              </div>
              <div className="border border-black bg-slate-100 px-4 py-2 inline-block font-mono text-base font-bold">
                {formatRupiah(selectedPrintKuitansi.nominal)}
              </div>
              <div className="grid grid-cols-2 gap-8 pt-6 text-center">
                <div>
                  <p className="mb-12">Mengetahui, {selectedPrintKuitansi.mengetahuiJabatan}</p>
                  <p className="font-bold border-b border-black inline-block px-4">
                    {selectedPrintKuitansi.mengetahuiNama || "....................."}
                  </p>
                </div>
                <div>
                  <p className="mb-12">{selectedPrintKuitansi.kota}, {formatTanggalIndo(selectedPrintKuitansi.tanggal)}<br />Yang Menerima</p>
                  <p className="font-bold border-b border-black inline-block px-4">
                    {selectedPrintKuitansi.penerima || "....................."}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── MODE: LPDH (LAPORAN PENGGUNAAN DANA HARIAN) ──────────────────────────
  const filledCount = periodDays.filter((d) => lpdhMap.has(d.date)).length;
  const emptyCount = periodDays.length - filledCount;

  return (
    <div className="space-y-6">
      {/* GOOGLE DRIVE INTEGRATION CARD */}
      <ComponentCard
        title="Integrasi Google Drive (Tautan Bukti SIPGN)"
        desc="Bagikan folder Google Drive SPPG Anda ke Service Account Bot agar dokumen LPDH tersinkronisasi."
      >
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-800 p-3 text-xs">
          <span className="font-semibold text-gray-600 dark:text-gray-300">Service Account Bot:</span>
          <code className="font-mono text-brand-700 dark:text-bgn-gold">
            dapur-online-drive@arta-prameska-digital.iam.gserviceaccount.com
          </code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText("dapur-online-drive@arta-prameska-digital.iam.gserviceaccount.com");
              showToast("Email bot disalin!", "success");
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 text-[11px] font-semibold"
          >
            <Copy size={11} /> Salin Email Bot
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={gdriveUrl}
            onChange={(e) => setGdriveUrl(e.target.value)}
            placeholder="Tautan / URL Folder Google Drive Utama..."
            className="flex-1 h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs"
          />
          {gdriveUrl && (
            <a
              href={gdriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-semibold text-brand-700 dark:text-bgn-gold"
            >
              <ExternalLink size={13} /> Buka di Drive
            </a>
          )}
          <Button
            type="button"
            variant="primary"
            size="sm"
            startIcon={<Save className="w-3.5 h-3.5" />}
            onClick={() => showToast("Tautan folder Google Drive LPDH disimpan!", "success")}
          >
            Simpan Pengaturan
          </Button>
        </div>
      </ComponentCard>

      {/* WIZARD FORMULIR LPDH (8 SHEETS) */}
      {activeLpdhDate && (
        <ComponentCard
          title={`Formulir LPDH — ${formatTanggalIndo(activeLpdhDate)}`}
          desc={`Navigasi 8 Sheet (${lpdhSheetIdx + 1} / 8 - ${LPDH_SHEETS[lpdhSheetIdx]})`}
          actions={
            <div className="flex items-center gap-2">
              <select
                value={lpdhSheetIdx}
                onChange={(e) => setLpdhSheetIdx(Number(e.target.value))}
                className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-2.5 text-xs font-semibold"
              >
                {LPDH_SHEETS.map((s, idx) => (
                  <option key={s} value={idx}>
                    {s}
                  </option>
                ))}
              </select>
              <Button type="button" variant="outline" size="sm" onClick={() => setActiveLpdhDate(null)}>
                Tutup
              </Button>
            </div>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">Nomor LPDH</label>
              <input
                value={lpdhForm.nomor_lpdh}
                onChange={(e) => setLpdhForm({ ...lpdhForm, nomor_lpdh: e.target.value })}
                className="w-full h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">Realisasi Bahan Baku (Rp)</label>
              <input
                type="number"
                value={lpdhForm.total_bahan}
                onChange={(e) => setLpdhForm({ ...lpdhForm, total_bahan: Number(e.target.value) })}
                className="w-full h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">Operasional (Rp)</label>
              <input
                type="number"
                value={lpdhForm.total_operasional}
                onChange={(e) => setLpdhForm({ ...lpdhForm, total_operasional: Number(e.target.value) })}
                className="w-full h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">Insentif Relawan (Rp)</label>
              <input
                type="number"
                value={lpdhForm.total_relawan}
                onChange={(e) => setLpdhForm({ ...lpdhForm, total_relawan: Number(e.target.value) })}
                className="w-full h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={lpdhSheetIdx <= 0}
                onClick={() => setLpdhSheetIdx((i) => Math.max(0, i - 1))}
              >
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={lpdhSheetIdx >= 7}
                onClick={() => setLpdhSheetIdx((i) => Math.min(7, i + 1))}
              >
                Selanjutnya
              </Button>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={savingLpdh}
              startIcon={<FileCheck2 className="w-4 h-4" />}
              onClick={handleSaveLpdh}
            >
              {savingLpdh ? "Menyimpan..." : "Simpan Formulir LPDH"}
            </Button>
          </div>
        </ComponentCard>
      )}

      {/* DAFTAR HARI PERIODE LPDH */}
      <ComponentCard
        title="Daftar Hari Periode LPDH"
        desc={`Periode aktif: ${activePeriod?.name || "-"}`}
        actions={
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: `Semua Hari (${periodDays.length})` },
              { id: "filled", label: `Sudah Diisi (${filledCount})` },
              { id: "empty", label: `Belum Diisi (${emptyCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLpdhFilter(f.id as typeof lpdhFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  lpdhFilter === f.id
                    ? "bg-brand-50 text-brand-700 border-brand-300 dark:bg-brand-500/15 dark:text-brand-300"
                    : "bg-gray-50 text-gray-600 border-gray-200 dark:bg-gray-800/60 dark:text-gray-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        <input
          type="text"
          value={lpdhSearch}
          onChange={(e) => setLpdhSearch(e.target.value)}
          placeholder="Cari tanggal, hari..."
          className="h-9 w-full sm:w-64 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
        />

        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                <th className="px-3 py-3 w-10">No</th>
                <th className="px-4 py-3">Tanggal Layanan</th>
                <th className="px-4 py-3">Hari / HPE</th>
                <th className="px-4 py-3 text-right">Realisasi Belanja</th>
                <th className="px-4 py-3 text-center">Status LPDH</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {periodDays
                .filter((d) => {
                  const has = lpdhMap.has(d.date);
                  if (lpdhFilter === "filled" && !has) return false;
                  if (lpdhFilter === "empty" && has) return false;
                  if (lpdhSearch.trim()) {
                    return (
                      d.date.includes(lpdhSearch) ||
                      d.dayName.toLowerCase().includes(lpdhSearch.toLowerCase())
                    );
                  }
                  return true;
                })
                .map((d, idx) => {
                  const row = lpdhMap.get(d.date);
                  const totalRow =
                    (Number(row?.total_bahan) || 0) +
                    (Number(row?.total_operasional) || 0) +
                    (Number(row?.total_relawan) || 0);
                  return (
                    <tr key={d.date} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-3 py-2.5 text-center">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-semibold">{formatTanggalIndo(d.date)}</td>
                      <td className="px-4 py-2.5">
                        {d.isWeekend ? (
                          <Badge color="warning">Libur Akhir Pekan</Badge>
                        ) : (
                          <span>{d.dayName} (HPE Ke-{d.hpe})</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold">
                        {formatRupiah(totalRow)}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <Badge color={row ? "success" : "warning"}>
                          {row ? row.status || "SUDAH DIISI" : "BELUM DIISI"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveLpdhDate(d.date);
                            setLpdhSheetIdx(0);
                            setLpdhForm({
                              nomor_lpdh: `LPDH/${activeSppg?.sppg_code || "SPPG"}/${d.date.replace(/-/g, "")}`,
                              total_bahan: Number(row?.total_bahan) || 0,
                              total_operasional: Number(row?.total_operasional) || 0,
                              total_relawan: Number(row?.total_relawan) || 0,
                              saldo_va: 0,
                              usulan_topup: 0,
                              catatan: row?.catatan || "",
                              status: row?.status || "Tervalidasi",
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold"
                        >
                          Isi Formulir LPDH
                        </button>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </ComponentCard>
    </div>
  );
}
