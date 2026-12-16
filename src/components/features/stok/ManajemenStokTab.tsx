"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ChefHat,
  ClipboardCheck,
  Download,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Save,
} from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Button from "@/components/ui/button/Button";
import SbPageHeader from "@/components/ui/SbPageHeader";
import SbStatCard from "@/components/ui/SbStatCard";
import SbCard from "@/components/ui/SbCard";
import SbTable from "@/components/ui/SbTable";
import Badge from "@/components/ui/Badge";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";

interface StockBalance {
  id: string;
  item_type: "bahan_baku" | "operasional";
  item_code: string;
  nama_barang: string;
  satuan: string;
  qty_saldo: number;
  harga_terakhir: number;
  min_stok: number;
}

interface StockLedger {
  id: string;
  tanggal: string;
  tipe_mutasi: string;
  qty_perubahan: number;
  saldo_sesudah: number;
  referensi: string;
  petugas: string;
  mbg_stock_balances?: {
    nama_barang?: string;
    satuan?: string;
    item_type?: string;
  };
}

interface MenuOption {
  id: string;
  nama_menu: string;
  tanggal: string | null;
}

interface PurchaseOrderOption {
  id: string;
  nomor_po: string;
  tanggal_po: string;
  kepada: string;
  status: string;
  items?: Array<{
    uraian: string;
    banyaknya: number;
    satuan: string;
    harga_satuan: number;
  }>;
}

interface ReceiveRow {
  uraian: string;
  qty_po: number;
  qty_diterima: number;
  satuan: string;
  harga_satuan: number;
  kondisi: string;
  catatan: string;
}

interface ManajemenStokTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
}

export default function ManajemenStokTab({ sppgList, showToast }: ManajemenStokTabProps) {
  const [itemType, setItemType] = useState<"bahan_baku" | "operasional">("bahan_baku");
  const [viewMode, setViewMode] = useState<"saldo" | "ledger" | "penerimaan">("saldo");
  const [loading, setLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);

  const [balances, setBalances] = useState<StockBalance[]>([]);
  const [ledger, setLedger] = useState<StockLedger[]>([]);
  const [menus, setMenus] = useState<MenuOption[]>([]);
  const [poList, setPoList] = useState<PurchaseOrderOption[]>([]);
  const [selectedPoId, setSelectedPoId] = useState("");
  const [receiveDate, setReceiveDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [receivePetugas, setReceivePetugas] = useState("Petugas Gudang SPPG");
  const [receiveRows, setReceiveRows] = useState<ReceiveRow[]>([]);
  const [receivingPo, setReceivingPo] = useState(false);
  const [selectedMenuId, setSelectedMenuId] = useState("");
  const [deducting, setDeducting] = useState(false);
  const [seedingOps, setSeedingOps] = useState(false);

  const [form, setForm] = useState({
    nama_barang: "",
    satuan: "kg",
    tipe_mutasi: "IN_RECEIVE",
    qty: 0,
    harga_satuan: 0,
    tanggal: new Date().toISOString().split("T")[0],
    referensi: "",
    petugas: "",
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, mRes, poRes] = await Promise.all([
        fetch("/api/stok").then((r) => r.json()),
        fetch("/api/menus").then((r) => r.json()),
        fetch("/api/purchase-orders").then((r) => r.json()),
      ]);
      setNeedsMigration(Boolean(sRes.needsMigration));
      if (sRes.status === "success" && sRes.data) {
        setBalances(sRes.data.balances || []);
        setLedger(sRes.data.ledger || []);
      }
      if (mRes.status === "success" && Array.isArray(mRes.data)) {
        setMenus(mRes.data.filter((m: { is_template?: boolean }) => !m.is_template));
      }
      if (poRes.status === "success" && Array.isArray(poRes.data)) {
        setPoList(poRes.data);
      }
    } catch {
      showToast("Gagal memuat data stok.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(() => void fetchAll(), 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const filteredBalances = balances.filter((b) => b.item_type === itemType);
  const filteredLedger = ledger.filter(
    (l) => !l.mbg_stock_balances?.item_type || l.mbg_stock_balances.item_type === itemType
  );
  const lowStockCount = filteredBalances.filter((b) => Number(b.qty_saldo) <= Number(b.min_stok || 5)).length;

  const handleSubmitMutation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/stok", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        item_type: itemType,
        sppg_id: sppgList[0]?.id || null,
      }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Mutasi stok berhasil dicatat!", "success");
      setForm((p) => ({ ...p, nama_barang: "", qty: 0, referensi: "" }));
      void fetchAll();
    } else {
      showToast(json.message || "Gagal mencatat mutasi stok.", "error");
    }
  };

  const handleSeedOperasional = async () => {
    setSeedingOps(true);
    try {
      const res = await fetch("/api/stok/seed-operasional", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sppg_id: sppgList[0]?.id || null }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(json.message, "success");
        void fetchAll();
      } else {
        showToast(json.message || "Gagal mengimpor stok operasional.", "error");
      }
    } finally {
      setSeedingOps(false);
    }
  };

  const handleDeductFromMenu = async () => {
    if (!selectedMenuId) return;
    setDeducting(true);
    try {
      const res = await fetch("/api/stok/deduct-from-menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menu_id: selectedMenuId, sppg_id: sppgList[0]?.id || null }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(json.message, "success");
        void fetchAll();
      } else {
        showToast(json.message || "Gagal memotong stok dari menu.", "error");
      }
    } finally {
      setDeducting(false);
    }
  };

  return (
    <div className="space-y-6">
      <SbPageHeader
        title="Manajemen Stok & Kartu Stok"
        subtitle="Kontrol saldo stok bahan baku & barang operasional, mutasi masuk/keluar, dan pemotongan otomatis dari menu."
        icon={<Boxes className="w-5 h-5" />}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleSeedOperasional}
              disabled={seedingOps}
              className="inline-flex items-center gap-1.5 rounded-xl bg-bgn-gold hover:bg-bgn-gold-600 px-3.5 py-2 text-xs font-bold text-bgn-navy transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{seedingOps ? "Mengimpor..." : "Import Saldo Stok Operasional"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Kartu Stok</span>
            </button>
            <button
              type="button"
              onClick={fetchAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        }
      />

      {needsMigration && (
        <div className="rounded-2xl border border-bgn-gold/50 bg-bgn-gold-50 dark:bg-bgn-gold/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-bgn-gold-600 dark:text-bgn-gold shrink-0 mt-0.5" />
          <div className="text-xs text-gray-700 dark:text-gray-200">
            <p className="font-bold text-bgn-navy dark:text-bgn-gold">Tabel Fase 4 Belum Dibuat di Supabase</p>
            <p>Jalankan blok SQL <code className="font-mono font-bold">FASE 4: Manajemen Stok</code> pada <code className="font-mono font-bold">schema.sql</code> di Supabase SQL Editor (pilih Run without RLS).</p>
          </div>
        </div>
      )}

      {/* Type & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1">
          <button
            type="button"
            onClick={() => setItemType("bahan_baku")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              itemType === "bahan_baku" ? "bg-brand-500 text-white" : "text-gray-500"
            }`}
          >
            Stok Bahan Baku (Makanan)
          </button>
          <button
            type="button"
            onClick={() => setItemType("operasional")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              itemType === "operasional" ? "bg-brand-500 text-white" : "text-gray-500"
            }`}
          >
            Stok Barang Operasional
          </button>
        </div>

        <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1">
          <button
            type="button"
            onClick={() => setViewMode("saldo")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              viewMode === "saldo" ? "bg-bgn-navy text-bgn-gold" : "text-gray-500"
            }`}
          >
            Saldo Stok Terkini
          </button>
          <button
            type="button"
            onClick={() => setViewMode("ledger")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
              viewMode === "ledger" ? "bg-bgn-navy text-bgn-gold" : "text-gray-500"
            }`}
          >
            Kartu Stok (Buku Mutasi)
          </button>
          <button
            type="button"
            onClick={() => setViewMode("penerimaan")}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all inline-flex items-center gap-1.5 ${
              viewMode === "penerimaan" ? "bg-bgn-navy text-bgn-gold" : "text-gray-500"
            }`}
          >
            <ClipboardCheck size={13} /> Terima Bahan dari PO
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SbStatCard label="Total Item Terdaftar" value={filteredBalances.length} tone="primary" icon={<Package className="w-6 h-6" />} />
        <SbStatCard label="Stok Menipis (Alert)" value={lowStockCount} tone={lowStockCount > 0 ? "danger" : "success"} icon={<AlertTriangle className="w-6 h-6" />} />
        <SbStatCard label="Mutasi Masuk" value={filteredLedger.filter((l) => l.qty_perubahan > 0).length} tone="success" icon={<ArrowDownLeft className="w-6 h-6" />} />
        <SbStatCard label="Mutasi Keluar" value={filteredLedger.filter((l) => l.qty_perubahan < 0).length} tone="warning" icon={<ArrowUpRight className="w-6 h-6" />} />
      </div>

      {/* Potong Stok Otomatis dari Menu */}
      {itemType === "bahan_baku" && menus.length > 0 && (
        <div className="rounded-2xl border border-brand-200 dark:border-gray-700 bg-brand-25 dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ChefHat className="w-5 h-5 text-brand-700 dark:text-bgn-gold shrink-0" />
            <div>
              <span className="font-bold text-gray-800 dark:text-white block">Potong Stok Otomatis dari Menu Harian</span>
              <span className="text-gray-500 dark:text-gray-400">Kurangi saldo stok bahan baku secara otomatis sesuai komposisi menu terencana.</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedMenuId}
              onChange={(e) => setSelectedMenuId(e.target.value)}
              className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs max-w-xs"
            >
              <option value="">-- Pilih Menu --</option>
              {menus.map((m) => (
                <option key={m.id} value={m.id}>{m.tanggal ? `[${m.tanggal}] ` : ""}{m.nama_menu}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleDeductFromMenu}
              disabled={!selectedMenuId || deducting}
              className="px-3.5 py-2 rounded-xl bg-brand-500 hover:bg-brand-700 text-white text-xs font-bold disabled:opacity-50"
            >
              {deducting ? "Memproses..." : "Potong Stok"}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Mutasi */}
        <div className="lg:col-span-4">
          <SbCard title="Catat Mutasi Stok" subtitle="Barang masuk, keluar manual, atau opname">
            <form onSubmit={handleSubmitMutation} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Jenis Mutasi</label>
                <select
                  value={form.tipe_mutasi}
                  onChange={(e) => setForm({ ...form, tipe_mutasi: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold"
                >
                  <option value="IN_RECEIVE">Barang Masuk (+)</option>
                  <option value="OUT_MANUAL">Barang Keluar (-)</option>
                  <option value="ADJUST_OPNAME">Penyesuaian / Opname (=)</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Nama Barang</label>
                <input
                  type="text"
                  required
                  value={form.nama_barang}
                  onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
                  placeholder="Contoh: Beras Premium / Sabun Cuci"
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Qty</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={form.qty}
                    onChange={(e) => setForm({ ...form, qty: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Satuan</label>
                  <input
                    type="text"
                    value={form.satuan}
                    onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Referensi</label>
                  <input
                    type="text"
                    value={form.referensi}
                    onChange={(e) => setForm({ ...form, referensi: e.target.value })}
                    placeholder="No. PO / Keterangan"
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white transition-colors"
              >
                <Plus className="w-4 h-4" /> Simpan Mutasi Stok
              </button>
            </form>
          </SbCard>
        </div>

        {/* Table Saldo / Ledger */}
        <div className="lg:col-span-8">
          {viewMode === "saldo" ? (
            <SbCard title="Saldo Stok Terkini" subtitle={`${filteredBalances.length} item`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Nama Barang</th>
                      <th className="px-4 py-3 text-right">Saldo Stok</th>
                      <th className="px-4 py-3">Satuan</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {filteredBalances.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada saldo stok tercatat.</td></tr>
                    ) : filteredBalances.map((b) => {
                      const isLow = Number(b.qty_saldo) <= Number(b.min_stok || 5);
                      return (
                        <tr key={b.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{b.nama_barang}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-sm">{Number(b.qty_saldo).toLocaleString("id-ID")}</td>
                          <td className="px-4 py-3 text-gray-500">{b.satuan}</td>
                          <td className="px-4 py-3">
                            <Badge color={isLow ? "error" : "success"}>{isLow ? "Menipis" : "Aman"}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          ) : (
            <SbCard title="Kartu Stok (Buku Mutasi)" subtitle={`${filteredLedger.length} riwayat mutasi`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Tanggal & Barang</th>
                      <th className="px-4 py-3">Tipe</th>
                      <th className="px-4 py-3 text-right">Mutasi</th>
                      <th className="px-4 py-3 text-right">Saldo Akhir</th>
                      <th className="px-4 py-3">Referensi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {filteredLedger.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Belum ada riwayat mutasi stok.</td></tr>
                    ) : filteredLedger.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-gray-900 dark:text-white block">{l.mbg_stock_balances?.nama_barang || "-"}</span>
                          <span className="text-[11px] font-mono text-gray-400">{l.tanggal}</span>
                        </td>
                        <td className="px-4 py-3"><Badge color={l.qty_perubahan >= 0 ? "success" : "warning"}>{l.tipe_mutasi}</Badge></td>
                        <td className={`px-4 py-3 text-right font-mono font-bold ${l.qty_perubahan >= 0 ? "text-success-600" : "text-error-500"}`}>
                          {l.qty_perubahan >= 0 ? `+${l.qty_perubahan}` : l.qty_perubahan}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold">{l.saldo_sesudah} {l.mbg_stock_balances?.satuan || ""}</td>
                        <td className="px-4 py-3 text-gray-500">{l.referensi || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          )}
        </div>
      </div>

      {/* PANEL PENERIMAAN BAHAN BAKU ONLINE DARI PO */}
      {viewMode === "penerimaan" && (
        <ComponentCard
          title="Input Penerimaan Bahan Baku Online (Dari Nota PO)"
          desc="Pilih Nota PO, verifikasi qty fisik yang diterima, lalu simpan langsung ke saldo stok & kartu mutasi"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="md:col-span-2">
              <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Pilih Nota PO</label>
              <select
                value={selectedPoId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedPoId(id);
                  const chosen = poList.find((p) => p.id === id);
                  if (chosen && Array.isArray(chosen.items)) {
                    setReceiveRows(
                      chosen.items.map((it) => ({
                        uraian: it.uraian || "",
                        qty_po: Number(it.banyaknya) || 0,
                        qty_diterima: Number(it.banyaknya) || 0,
                        satuan: it.satuan || "KG",
                        harga_satuan: Number(it.harga_satuan) || 0,
                        kondisi: "Baik",
                        catatan: "",
                      }))
                    );
                  } else {
                    setReceiveRows([]);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 font-semibold"
              >
                <option value="">-- Pilih Nota PO untuk Diterima --</option>
                {poList.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.status}] {p.nomor_po} — {p.kepada} ({p.tanggal_po})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Tanggal Terima</label>
              <input
                type="date"
                value={receiveDate}
                onChange={(e) => setReceiveDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Petugas Penerima</label>
              <input
                type="text"
                value={receivePetugas}
                onChange={(e) => setReceivePetugas(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700"
              />
            </div>
          </div>

          {receiveRows.length > 0 && (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
                <div className="max-w-full overflow-x-auto">
                  <Table className="text-xs text-left">
                    <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                      <TableRow>
                        <TableCell isHeader className="px-4 py-3 font-medium text-gray-500">Uraian Bahan</TableCell>
                        <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 text-right">Qty PO</TableCell>
                        <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 w-28">Qty Diterima</TableCell>
                        <TableCell isHeader className="px-3 py-3 font-medium text-gray-500">Satuan</TableCell>
                        <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 w-32">Kondisi</TableCell>
                        <TableCell isHeader className="px-4 py-3 font-medium text-gray-500">Catatan</TableCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                      {receiveRows.map((row, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="px-4 py-2.5 font-semibold text-gray-900 dark:text-white/90">{row.uraian}</TableCell>
                          <TableCell className="px-3 py-2.5 text-right font-mono">{row.qty_po}</TableCell>
                          <TableCell className="px-3 py-2.5">
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={row.qty_diterima}
                              onChange={(e) =>
                                setReceiveRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, qty_diterima: Number(e.target.value) || 0 } : r))
                                )
                              }
                              className="w-full px-2 py-1 rounded-lg border border-gray-300 dark:border-gray-700 text-right font-bold"
                            />
                          </TableCell>
                          <TableCell className="px-3 py-2.5 uppercase">{row.satuan}</TableCell>
                          <TableCell className="px-3 py-2.5">
                            <select
                              value={row.kondisi}
                              onChange={(e) =>
                                setReceiveRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, kondisi: e.target.value } : r))
                                )
                              }
                              className="w-full px-2 py-1 rounded-lg border border-gray-300 dark:border-gray-700"
                            >
                              <option value="Baik">Baik</option>
                              <option value="Sebagian">Kurang / Sebagian</option>
                              <option value="Rusak">Rusak / Ditolak</option>
                            </select>
                          </TableCell>
                          <TableCell className="px-4 py-2.5">
                            <input
                              type="text"
                              value={row.catatan}
                              onChange={(e) =>
                                setReceiveRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, catatan: e.target.value } : r))
                                )
                              }
                              placeholder="Catatan..."
                              className="w-full px-2 py-1 rounded-lg border border-gray-300 dark:border-gray-700"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={receivingPo}
                  startIcon={<Save size={14} />}
                  onClick={async () => {
                    setReceivingPo(true);
                    try {
                      const res = await fetch("/api/stok/receive-po", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          po_id: selectedPoId,
                          sppg_id: sppgList[0]?.id || null,
                          tanggal_terima: receiveDate,
                          petugas: receivePetugas,
                          items: receiveRows,
                        }),
                      });
                      const json = await res.json();
                      if (!res.ok || json.status !== "success") {
                        throw new Error(json.message || "Gagal menyimpan penerimaan.");
                      }
                      showToast(json.message || "Penerimaan bahan baku berhasil disimpan!", "success");
                      setSelectedPoId("");
                      setReceiveRows([]);
                      void fetchAll();
                      setViewMode("saldo");
                    } catch (err: unknown) {
                      showToast(err instanceof Error ? err.message : "Gagal menyimpan penerimaan.", "error");
                    } finally {
                      setReceivingPo(false);
                    }
                  }}
                >
                  {receivingPo ? "Menyimpan..." : "Konfirmasi & Tambah ke Stok"}
                </Button>
              </div>
            </div>
          )}
        </ComponentCard>
      )}
    </div>
  );
}
