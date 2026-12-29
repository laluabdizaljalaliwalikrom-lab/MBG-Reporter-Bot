"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  Calendar,
  CheckCircle2,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Database,
  Printer,
  RefreshCw,
  Save,
  Search,
} from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import { fetchCachedJson, invalidateCache } from "@/lib/client-cache";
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
  updated_at?: string;
  created_at?: string;
}

interface StockLedger {
  id: string;
  stock_id?: string;
  tanggal: string;
  tipe_mutasi: string;
  qty_perubahan: number;
  saldo_sesudah: number;
  referensi: string;
  petugas: string;
  created_at?: string;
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

interface PoRawItem {
  uraian?: string;
  nama_bahan?: string;
  banyaknya?: number;
  qty?: number;
  satuan?: string;
  harga_satuan?: number;
}

interface PurchaseOrderOption {
  id: string;
  nomor_po: string;
  tanggal_po: string;
  waktu_drop?: string;
  id_sppg?: string;
  kepada: string;
  status: string;
  total?: number;
  items?: PoRawItem[];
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

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function getMondayOfWeek(offsetWeeks: number): Date {
  const now = new Date();
  const day = now.getDay();
  const distToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(now);
  mon.setDate(now.getDate() + distToMon + offsetWeeks * 7);
  return mon;
}

function formatIso(d: Date): string {
  return d.toISOString().split("T")[0];
}

function formatDayPill(d: Date): string {
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
}

function formatDateTimeShort(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function formatKabupaten(raw?: string | null): string {
  const s = (raw || "").trim().toUpperCase();
  if (!s) return "";
  const commaMatch = s.match(/^(.+?),\s*(KABUPATEN|KAB\.?|KOTA)$/i);
  if (commaMatch) {
    const city = commaMatch[1].trim();
    const type = commaMatch[2].toUpperCase().startsWith("KOTA") ? "KOTA" : "KABUPATEN";
    return `${type} ${city}`;
  }
  if (/^(KABUPATEN|KAB\.|KOTA)\s+/i.test(s)) {
    return s.replace(/^KAB\.?\s+/i, "KABUPATEN ");
  }
  return `KABUPATEN ${s}`;
}

export default function ManajemenStokTab({ sppgList, showToast }: ManajemenStokTabProps) {
  const { activePeriod } = usePeriod();
  const activeSppg = sppgList[0] || null;
  const today = new Date().toISOString().split("T")[0];

  // Top-level Dapur Online /stock tabs
  const [itemType, setItemType] = useState<"bahan_baku" | "operasional">("bahan_baku");
  const [mainSubTab, setMainSubTab] = useState<"saldo" | "masuk" | "keluar">("saldo");

  // Sub-subtabs
  const [saldoSubTab, setSaldoSubTab] = useState<"tersedia" | "opname" | "kartu">("tersedia");
  const [opnameMode, setOpnameMode] = useState<"manual" | "massal">("manual");
  const [kartuMode, setKartuMode] = useState<"histori" | "pratinjau">("histori");
  const [masukSubTab, setMasukSubTab] = useState<"konfirmasi" | "laporan">("konfirmasi");
  const [laporanScope, setLaporanScope] = useState<"hari" | "periode">("hari");
  const [keluarSubTab, setKeluarSubTab] = useState<"manual" | "otomatis">("manual");

  // Weekly date strip
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(today);

  // Data
  const [loading, setLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [balances, setBalances] = useState<StockBalance[]>([]);
  const [ledger, setLedger] = useState<StockLedger[]>([]);
  const [menus, setMenus] = useState<MenuOption[]>([]);
  const [poList, setPoList] = useState<PurchaseOrderOption[]>([]);

  // Filters & search
  const [saldoSearch, setSaldoSearch] = useState("");
  const [saldoStatusFilter, setSaldoStatusFilter] = useState<"all" | "kritis">("all");
  const [opnameSearch, setOpnameSearch] = useState("");
  const [ledgerItemFilter, setLedgerItemFilter] = useState("");
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [kartuItemName, setKartuItemName] = useState("");
  const [opsPoSearch, setOpsPoSearch] = useState("");

  // Opname Manual
  const [opnameItemName, setOpnameItemName] = useState("");
  const [opnameFisikQty, setOpnameFisikQty] = useState<number>(0);
  const [opnameNote, setOpnameNote] = useState("Penyesuaian stok fisik gudang");
  const [savingOpname, setSavingOpname] = useState(false);

  // Opname Massal
  const [massOpnameMap, setMassOpnameMap] = useState<Record<string, number>>({});

  // Stok Keluar Manual & Otomatis
  const [outItemName, setOutItemName] = useState("");
  const [outQty, setOutQty] = useState<number>(0);
  const [outNote, setOutNote] = useState("Kebutuhan masak hari ini");
  const [savingOut, setSavingOut] = useState(false);
  const [selectedMenuId, setSelectedMenuId] = useState("");
  const [deducting, setDeducting] = useState(false);

  // Konfirmasi Penerimaan PO
  const [selectedPoId, setSelectedPoId] = useState("");
  const [receivePetugas, setReceivePetugas] = useState("Petugas Gudang SPPG");
  const [receiveRows, setReceiveRows] = useState<ReceiveRow[]>([]);
  const [receivingPo, setReceivingPo] = useState(false);
  const [seedingOps, setSeedingOps] = useState(false);

  const weekDays = useMemo(() => {
    const mon = getMondayOfWeek(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
  }, [weekOffset]);

  const fetchAll = useCallback(async (force = false) => {
    setLoading(true);
    try {
      if (force) invalidateCache("/api/stok");
      const stokParams = new URLSearchParams({ item_type: itemType, limit: "1000" });
      if (activePeriod?.start_date) stokParams.set("start_date", activePeriod.start_date.slice(0, 10));
      if (activePeriod?.end_date) stokParams.set("end_date", activePeriod.end_date.slice(0, 10));

      const [stokRes, menuRes, poRes] = await Promise.all([
        fetchCachedJson<{ status?: string; needsMigration?: boolean; data?: { balances?: StockBalance[]; ledger?: StockLedger[] } }>(
          `/api/stok?${stokParams.toString()}`,
          { force }
        ),
        fetchCachedJson<{ status?: string; data?: MenuOption[] }>("/api/menus", { force }),
        fetchCachedJson<{ status?: string; data?: PurchaseOrderOption[] }>("/api/purchase-orders", { force }),
      ]);
      if (stokRes.needsMigration) {
        setNeedsMigration(true);
      } else if (stokRes.status === "success" && stokRes.data) {
        setNeedsMigration(false);
        setBalances(stokRes.data.balances || []);
        setLedger(stokRes.data.ledger || []);
      }
      if (menuRes.status === "success") {
        setMenus(menuRes.data || []);
      }
      if (poRes.status === "success") {
        setPoList(poRes.data || []);
      }
    } catch {
      showToast("Gagal memuat data manajemen stok.", "error");
    } finally {
      setLoading(false);
    }
  }, [itemType, activePeriod, showToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  // Filter ledger for active itemType
  const filteredLedgerByType = useMemo(() => {
    return ledger.filter(
      (l) => !l.mbg_stock_balances?.item_type || l.mbg_stock_balances.item_type === itemType
    );
  }, [ledger, itemType]);

  // Per-item In/Out totals (for Operasional "Total Masuk / Keluar" column)
  const itemInOutMap = useMemo(() => {
    const map = new Map<string, { masuk: number; keluar: number }>();
    for (const l of filteredLedgerByType) {
      const name = (l.mbg_stock_balances?.nama_barang || "").toLowerCase();
      if (!name) continue;
      const cur = map.get(name) || { masuk: 0, keluar: 0 };
      const q = Number(l.qty_perubahan) || 0;
      if (q > 0) cur.masuk += q;
      if (q < 0) cur.keluar += Math.abs(q);
      map.set(name, cur);
    }
    return map;
  }, [filteredLedgerByType]);

  // Filter POs by itemType (Bahan Baku vs Operasional)
  const relevantPos = useMemo(() => {
    return poList.filter((po) => {
      const isOpsPo = po.id_sppg === "OPERASIONAL" || (po.nomor_po || "").includes("/NP-OPS/");
      return itemType === "operasional" ? isOpsPo : !isOpsPo;
    });
  }, [poList, itemType]);

  const posOnSelectedDate = useMemo(() => {
    return relevantPos.filter((po) => {
      const poDate = (po.tanggal_po || "").split("T")[0];
      const dropDate = (po.waktu_drop || "").split("T")[0];
      return poDate === selectedDate || dropDate === selectedDate;
    });
  }, [relevantPos, selectedDate]);

  const handleSelectPo = (poId: string) => {
    setSelectedPoId(poId);
    const po = poList.find((p) => p.id === poId);
    if (!po || !Array.isArray(po.items)) {
      setReceiveRows([]);
      return;
    }
    setReceiveRows(
      po.items.map((it) => {
        const qty = Number(it.banyaknya ?? it.qty ?? 0);
        return {
          uraian: it.uraian || it.nama_bahan || "",
          qty_po: qty,
          qty_diterima: qty,
          satuan: it.satuan || (itemType === "operasional" ? "Pcs" : "KG"),
          harga_satuan: Number(it.harga_satuan) || 0,
          kondisi: "Bagus",
          catatan: "",
        };
      })
    );
  };

  // ── SEED MASTER OPERASIONAL ──────────────────────────────────────────────
  const handleSeedOperasional = async () => {
    setSeedingOps(true);
    try {
      const res = await fetch("/api/stok/seed-operasional", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sppg_id: activeSppg?.id || null }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(json.message || "Master barang operasional berhasil diimpor!", "success");
        fetchAll();
      } else {
        showToast(json.message || "Gagal mengimpor master operasional.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat mengimpor master operasional.", "error");
    } finally {
      setSeedingOps(false);
    }
  };

  // ── OPNAME MANUAL & MASSAL ───────────────────────────────────────────────
  const selectedOpnameItem = useMemo(
    () => balances.find((b) => b.nama_barang.toLowerCase() === opnameItemName.trim().toLowerCase()),
    [balances, opnameItemName]
  );

  const handleSaveManualOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opnameItemName.trim()) {
      showToast("Pilih barang terlebih dahulu.", "error");
      return;
    }
    setSavingOpname(true);
    try {
      const res = await fetch("/api/stok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sppg_id: activeSppg?.id || null,
          item_type: itemType,
          nama_barang: opnameItemName.trim(),
          satuan: selectedOpnameItem?.satuan || "unit",
          tipe_mutasi: "ADJUST_OPNAME",
          qty: Number(opnameFisikQty) || 0,
          tanggal: today,
          referensi: opnameNote.trim() || "Penyesuaian Stok Opname",
          petugas: receivePetugas,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Penyesuaian opname berhasil disimpan!", "success");
        fetchAll();
      } else {
        showToast(json.message || "Gagal menyimpan opname.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan opname.", "error");
    } finally {
      setSavingOpname(false);
    }
  };

  const handleSaveMassOpname = async () => {
    const changed = balances.filter(
      (b) => massOpnameMap[b.id] !== undefined && Number(massOpnameMap[b.id]) !== Number(b.qty_saldo)
    );
    if (changed.length === 0) {
      showToast("Tidak ada perubahan stok fisik untuk disimpan.", "error");
      return;
    }
    setSavingOpname(true);
    try {
      for (const b of changed) {
        await fetch("/api/stok", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sppg_id: activeSppg?.id || null,
            item_type: itemType,
            nama_barang: b.nama_barang,
            satuan: b.satuan,
            tipe_mutasi: "ADJUST_OPNAME",
            qty: Number(massOpnameMap[b.id]),
            tanggal: today,
            referensi: "Opname Massal",
            petugas: receivePetugas,
          }),
        });
      }
      showToast(`${changed.length} item opname massal berhasil disimpan!`, "success");
      setMassOpnameMap({});
      fetchAll();
    } catch {
      showToast("Gagal menyimpan opname massal.", "error");
    } finally {
      setSavingOpname(false);
    }
  };

  // ── STOK MASUK: KONFIRMASI PENERIMAAN PO ────────────────────────────────
  const handleConfirmReceivePo = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = receiveRows.filter((r) => r.uraian.trim() && Number(r.qty_diterima) > 0);
    if (validItems.length === 0) {
      showToast("Minimal 1 item harus memiliki jumlah diterima > 0.", "error");
      return;
    }

    setReceivingPo(true);
    try {
      const poObj = poList.find((p) => p.id === selectedPoId);
      if (itemType === "bahan_baku") {
        const res = await fetch("/api/stok/receive-po", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            po_id: selectedPoId || undefined,
            nomor_po: poObj?.nomor_po || "PO-MANUAL",
            sppg_id: activeSppg?.id || null,
            tanggal_terima: selectedDate,
            petugas: receivePetugas,
            items: validItems,
          }),
        });
        const json = await res.json();
        if (json.status === "success") {
          showToast(json.message || "Penerimaan bahan baku berhasil dicatat!", "success");
          setSelectedPoId("");
          setReceiveRows([]);
          fetchAll();
        } else {
          showToast(json.message || "Gagal mencatat penerimaan.", "error");
        }
      } else {
        for (const it of validItems) {
          await fetch("/api/stok", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sppg_id: activeSppg?.id || null,
              item_type: "operasional",
              nama_barang: it.uraian,
              satuan: it.satuan,
              tipe_mutasi: "IN_RECEIVE",
              qty: Number(it.qty_diterima),
              harga_satuan: Number(it.harga_satuan) || 0,
              tanggal: selectedDate,
              referensi: poObj?.nomor_po || "PO-OPS",
              petugas: receivePetugas,
            }),
          });
        }
        showToast("Penerimaan barang operasional masuk ke gudang!", "success");
        setSelectedPoId("");
        setReceiveRows([]);
        fetchAll();
      }
    } catch {
      showToast("Terjadi kesalahan saat mencatat penerimaan PO.", "error");
    } finally {
      setReceivingPo(false);
    }
  };

  // ── STOK KELUAR: MANUAL & OTOMATIS ───────────────────────────────────────
  const selectedOutItem = useMemo(
    () => balances.find((b) => b.nama_barang.toLowerCase() === outItemName.trim().toLowerCase()),
    [balances, outItemName]
  );

  const handleSaveManualOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outItemName.trim() || outQty <= 0) {
      showToast("Pilih barang dan isi jumlah keluar > 0.", "error");
      return;
    }
    setSavingOut(true);
    try {
      const res = await fetch("/api/stok", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sppg_id: activeSppg?.id || null,
          item_type: itemType,
          nama_barang: outItemName.trim(),
          satuan: selectedOutItem?.satuan || "unit",
          tipe_mutasi: "OUT_MANUAL",
          qty: Number(outQty),
          tanggal: today,
          referensi: outNote.trim() || "Kebutuhan masak hari ini",
          petugas: receivePetugas,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Stok keluar berhasil dicatat!", "success");
        setOutQty(0);
        fetchAll();
      } else {
        showToast(json.message || "Gagal mencatat stok keluar.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan stok keluar.", "error");
    } finally {
      setSavingOut(false);
    }
  };

  const handleDeductFromPo = async (po: PurchaseOrderOption) => {
    if (!Array.isArray(po.items) || po.items.length === 0) {
      showToast("PO ini tidak memiliki daftar item.", "error");
      return;
    }
    setDeducting(true);
    try {
      for (const it of po.items) {
        const nama = it.uraian || it.nama_bahan || "";
        const qty = Number(it.banyaknya ?? it.qty ?? 0);
        if (!nama || qty <= 0) continue;
        await fetch("/api/stok", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sppg_id: activeSppg?.id || null,
            item_type: itemType,
            nama_barang: nama,
            satuan: it.satuan || "unit",
            tipe_mutasi: "OUT_MANUAL",
            qty,
            tanggal: selectedDate,
            referensi: `Stok Keluar PO ${po.nomor_po}`,
            petugas: receivePetugas,
          }),
        });
      }
      showToast(`Stok keluar otomatis dari ${po.nomor_po} berhasil dicatat!`, "success");
      fetchAll();
    } catch {
      showToast("Gagal memproses stok keluar otomatis.", "error");
    } finally {
      setDeducting(false);
    }
  };

  const handleDeductFromMenu = async () => {
    if (!selectedMenuId) return;
    setDeducting(true);
    try {
      const res = await fetch("/api/stok/deduct-from-menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menu_id: selectedMenuId,
          sppg_id: activeSppg?.id || null,
          tanggal: selectedDate,
          petugas: receivePetugas,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(json.message || "Stok berhasil dipotong dari menu!", "success");
        fetchAll();
      } else {
        showToast(json.message || "Gagal memotong stok.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat memotong stok dari menu.", "error");
    } finally {
      setDeducting(false);
    }
  };

  // Official Print Header Helpers
  const cleanSppgName = (activeSppg?.nama_sppg || "SPPG").replace(/^SPPG\s+/i, "").trim();
  const locationLine = [
    activeSppg?.address_district ? `KEC. ${activeSppg.address_district.toUpperCase()}` : "",
    formatKabupaten(activeSppg?.address_city),
  ]
    .filter(Boolean)
    .join(", ");

  const filteredBalances = useMemo(() => {
    const q = saldoSearch.trim().toLowerCase();
    return balances.filter((b) => {
      if (saldoStatusFilter === "kritis" && Number(b.qty_saldo) > Number(b.min_stok || 5)) {
        return false;
      }
      if (!q) return true;
      return (
        b.nama_barang.toLowerCase().includes(q) ||
        (b.item_code || "").toLowerCase().includes(q)
      );
    });
  }, [balances, saldoSearch, saldoStatusFilter]);

  const lowStockCount = balances.filter((b) => Number(b.qty_saldo) <= Number(b.min_stok || 5)).length;
  const safeStockCount = Math.max(0, balances.length - lowStockCount);

  const activeFlatTab: "tersedia" | "opname" | "masuk" | "keluar" | "kartu" =
    mainSubTab === "masuk"
      ? "masuk"
      : mainSubTab === "keluar"
      ? "keluar"
      : saldoSubTab;

  const handleSelectFlatTab = (tab: "tersedia" | "opname" | "masuk" | "keluar" | "kartu") => {
    if (tab === "masuk" || tab === "keluar") {
      setMainSubTab(tab);
    } else {
      setMainSubTab("saldo");
      setSaldoSubTab(tab);
    }
  };

  return (
    <div className="space-y-5">
      <div className="print:hidden space-y-5">
        {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              Manajemen Stok Gudang
            </h2>
            <div className="inline-flex rounded-[7px] bg-muted p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setItemType("bahan_baku")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] transition-all duration-150 ${
                  itemType === "bahan_baku"
                    ? "bg-card text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon icon="solar:box-linear" width={14} height={14} />
                <span>Bahan Baku</span>
              </button>
              <button
                type="button"
                onClick={() => setItemType("operasional")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[5px] transition-all duration-150 ${
                  itemType === "operasional"
                    ? "bg-card text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon icon="solar:layers-linear" width={14} height={14} />
                <span>Operasional</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {itemType === "operasional" && balances.length === 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={seedingOps}
                startIcon={<Database className="w-3.5 h-3.5" />}
                onClick={handleSeedOperasional}
                className="h-10 sm:h-9"
              >
                {seedingOps ? "Mengimpor..." : "Import Master Operasional"}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              startIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
              onClick={() => void fetchAll(true)}
              className="h-10 sm:h-9"
            >
              Muat Ulang
            </Button>
          </div>
        </div>

        {needsMigration && (
          <div className="rounded-[7px] border border-warning/30 bg-lightwarning p-3.5 flex items-start gap-3">
            <Icon icon="solar:danger-triangle-linear" width={20} height={20} className="text-warning shrink-0 mt-0.5" />
            <div className="text-xs text-foreground">
              <p className="font-semibold text-warning">Tabel Manajemen Stok Belum Dimigrasi di Supabase</p>
              <p className="mt-0.5 text-muted-foreground">
                Jalankan blok SQL <code>mbg_stock_balances</code> &amp; <code>mbg_stock_ledger</code> di <code>schema.sql</code> pada Supabase SQL Editor.
              </p>
            </div>
          </div>
        )}

        {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Total Item {itemType === "bahan_baku" ? "Bahan" : "Ops"}
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
                <Icon icon="solar:box-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-foreground">
                {balances.length.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Terdaftar di gudang</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Stok Aman</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
                <Icon icon="solar:check-circle-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-success">
                {safeStockCount.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Di atas batas minimum</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Kosong / Kritis</span>
              <span
                className={`inline-flex h-8 w-8 items-center justify-center rounded-[7px] shrink-0 ${
                  lowStockCount > 0 ? "bg-lighterror text-error" : "bg-lightsuccess text-success"
                }`}
              >
                <Icon
                  icon={lowStockCount > 0 ? "solar:danger-triangle-linear" : "solar:shield-check-linear"}
                  width={17}
                  height={17}
                />
              </span>
            </div>
            <div>
              <p className={`text-lg font-bold tabular-nums ${lowStockCount > 0 ? "text-error" : "text-success"}`}>
                {lowStockCount.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Perlu restock / cek fisik</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Mutasi Periode</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
                <Icon icon="solar:clipboard-list-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-foreground">
                {filteredLedgerByType.length.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Catatan keluar-masuk</p>
            </div>
          </div>
        </div>

        {/* 1-LEVEL FLAT UNDERLINE TAB BAR (NO 3-LEVEL NESTING!) */}
        <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: "tersedia" as const, label: "Saldo Stok", icon: "solar:layers-minimalistic-linear", count: balances.length },
            { id: "opname" as const, label: "Opname Fisik", icon: "solar:checklist-minimalistic-linear" },
            { id: "masuk" as const, label: "Stok Masuk", icon: "solar:arrow-left-down-linear" },
            { id: "keluar" as const, label: "Stok Keluar", icon: "solar:arrow-right-up-linear" },
            { id: "kartu" as const, label: "Kartu & Mutasi", icon: "solar:document-text-linear", count: filteredLedgerByType.length },
          ].map((tab) => {
            const active = activeFlatTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectFlatTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                }`}
              >
                <Icon icon={tab.icon} width={16} height={16} />
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
                      active ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* SUBTAB 1: SALDO AKTIF / OPNAME / KARTU (DIRECT CONTENT)         */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainSubTab === "saldo" && (
          <div className="animate-ui-enter rounded-[7px] border border-border bg-card p-5 space-y-4">
            {saldoSubTab === "tersedia" && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1">
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={saldoSearch}
                        onChange={(e) => setSaldoSearch(e.target.value)}
                        placeholder={
                          itemType === "bahan_baku"
                            ? "Cari nama atau kode bahan baku..."
                            : "Cari nama barang..."
                        }
                        className="h-10 sm:h-9 w-full pl-9 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                      />
                    </div>
                    <div className="inline-flex rounded-[7px] bg-muted p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setSaldoStatusFilter("all")}
                        className={`px-3 py-1.5 rounded-[5px] transition-all duration-150 ${
                          saldoStatusFilter === "all"
                            ? "bg-card text-foreground shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Semua ({balances.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSaldoStatusFilter("kritis")}
                        className={`px-3 py-1.5 rounded-[5px] transition-all duration-150 ${
                          saldoStatusFilter === "kritis"
                            ? "bg-card text-error shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        Kritis ({lowStockCount})
                      </button>
                    </div>
                  </div>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    Menampilkan <strong className="text-foreground">{filteredBalances.length}</strong> item
                  </span>
                </div>

                <div className="overflow-x-auto rounded-[7px] border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-3">Kode</th>
                        <th className="px-4 py-3">
                          {itemType === "bahan_baku" ? "Nama Bahan Baku" : "Nama Barang"}
                        </th>
                        {itemType === "operasional" && (
                          <th className="px-4 py-3 text-center">Total Masuk / Keluar</th>
                        )}
                        <th className="px-4 py-3 text-right">Saldo Stok Gudang</th>
                        {itemType === "bahan_baku" && <th className="px-4 py-3">Satuan</th>}
                        {itemType === "bahan_baku" && <th className="px-4 py-3 text-center">Status</th>}
                        <th className="px-4 py-3 text-right">Pembaruan Terakhir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredBalances.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-muted-foreground">
                            Belum ada data stok pada filter ini.
                          </td>
                        </tr>
                      ) : (
                        filteredBalances.map((b, idx) => {
                          const isCritical = Number(b.qty_saldo) <= Number(b.min_stok || 5);
                          const io = itemInOutMap.get(b.nama_barang.toLowerCase()) || {
                            masuk: 0,
                            keluar: 0,
                          };
                          return (
                            <tr key={b.id} className="hover:bg-lightprimary/25 transition-colors">
                              <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                                {b.item_code || `STK-${String(idx + 1).padStart(3, "0")}`}
                              </td>
                              <td className="px-4 py-3 font-semibold text-foreground">
                                {b.nama_barang}
                              </td>
                              {itemType === "operasional" && (
                                <td className="px-4 py-3 text-center tabular-nums">
                                  <span className="text-success font-medium">+{io.masuk}</span>
                                  {" / "}
                                  <span className="text-error font-medium">-{io.keluar}</span>
                                </td>
                              )}
                              <td className="px-4 py-3 text-right tabular-nums font-bold text-foreground">
                                {Number(b.qty_saldo).toLocaleString("id-ID")}
                                {itemType === "operasional" ? ` ${b.satuan}` : ""}
                              </td>
                              {itemType === "bahan_baku" && (
                                <td className="px-4 py-3 uppercase text-muted-foreground">
                                  {b.satuan}
                                </td>
                              )}
                              {itemType === "bahan_baku" && (
                                <td className="px-4 py-3 text-center">
                                  <Badge color={isCritical ? "error" : "success"} className="text-[11px]">
                                    {isCritical ? "KOSONG / KRITIS" : "TERSEDIA"}
                                  </Badge>
                                </td>
                              )}
                              <td className="px-4 py-3 text-right text-gray-500 whitespace-nowrap">
                                {formatDateTimeShort(b.updated_at || b.created_at)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {saldoSubTab === "opname" && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-foreground">
                      Catat Penyesuaian Fisik (Stock Opname)
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Sesuaikan saldo buku sistem dengan hasil perhitungan fisik barang aktual di gudang.
                    </p>
                  </div>
                  <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setOpnameMode("manual")}
                      className={`px-3 py-1.5 rounded-md ${
                        opnameMode === "manual"
                          ? "bg-primary text-white"
                          : "text-gray-500"
                      }`}
                    >
                      Manual
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpnameMode("massal")}
                      className={`px-3 py-1.5 rounded-md ${
                        opnameMode === "massal"
                          ? "bg-primary text-white"
                          : "text-gray-500"
                      }`}
                    >
                      Otomatis (Massal)
                    </button>
                  </div>
                </div>

                <datalist id="opname-items-list">
                  {balances.map((b) => (
                    <option key={b.id} value={b.nama_barang}>
                      {b.satuan} · Saldo: {b.qty_saldo}
                    </option>
                  ))}
                </datalist>

                {opnameMode === "manual" ? (
                  <form onSubmit={handleSaveManualOpname} className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        {itemType === "bahan_baku" ? "Bahan Baku" : "Barang Operasional"}
                      </label>
                      <input
                        list="opname-items-list"
                        value={opnameItemName}
                        onChange={(e) => setOpnameItemName(e.target.value)}
                        placeholder="Pilih / Cari Item..."
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Saldo Buku Sistem
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={`Saldo saat ini: ${Number(selectedOpnameItem?.qty_saldo || 0).toLocaleString("id-ID")} ${selectedOpnameItem?.satuan || ""}`}
                        className="w-full rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs font-semibold text-muted-foreground"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Kuantitas Saldo Fisik Riil Gudang
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        required
                        value={opnameFisikQty}
                        onChange={(e) => setOpnameFisikQty(Number(e.target.value))}
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs font-mono font-bold outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Keterangan / Catatan Penyesuaian
                      </label>
                      <input
                        type="text"
                        value={opnameNote}
                        onChange={(e) => setOpnameNote(e.target.value)}
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs outline-none focus:border-primary"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={savingOpname}
                        startIcon={<Save className="w-4 h-4" />}
                      >
                        {savingOpname ? "Menyimpan..." : "Simpan Penyesuaian Opname"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="relative w-full sm:w-72">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={opnameSearch}
                          onChange={(e) => setOpnameSearch(e.target.value)}
                          placeholder="Cari kode atau nama barang..."
                          className="h-9 w-full pl-9 pr-3 rounded-lg border border-border bg-transparent text-xs outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          startIcon={<Printer className="w-4 h-4" />}
                          onClick={() => window.print()}
                        >
                          Cetak Laporan
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={savingOpname}
                          startIcon={<Save className="w-4 h-4" />}
                          onClick={handleSaveMassOpname}
                        >
                          Simpan Opname Massal
                        </Button>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-[7px] border border-border">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-muted-foreground">
                            <th className="px-3 py-2.5 w-10">No</th>
                            <th className="px-3 py-2.5">Kode</th>
                            <th className="px-3 py-2.5">Nama</th>
                            <th className="px-3 py-2.5">Satuan</th>
                            <th className="px-3 py-2.5 text-right">Stok Kartu</th>
                            <th className="px-3 py-2.5 text-right w-32">Stok Fisik</th>
                            <th className="px-3 py-2.5 text-right">Selisih</th>
                            <th className="px-3 py-2.5">Keterangan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {balances
                            .filter((b) =>
                              !opnameSearch.trim()
                                ? true
                                : b.nama_barang.toLowerCase().includes(opnameSearch.toLowerCase()) ||
                                  (b.item_code || "").toLowerCase().includes(opnameSearch.toLowerCase())
                            )
                            .map((b, idx) => {
                              const fisik = massOpnameMap[b.id] ?? Number(b.qty_saldo);
                              const diff = Number(fisik) - Number(b.qty_saldo);
                              return (
                                <tr key={b.id}>
                                  <td className="px-3 py-2">{idx + 1}</td>
                                  <td className="px-3 py-2 font-mono text-gray-500">
                                    {b.item_code || `STK-${idx + 1}`}
                                  </td>
                                  <td className="px-3 py-2 font-semibold">{b.nama_barang}</td>
                                  <td className="px-3 py-2 uppercase">{b.satuan}</td>
                                  <td className="px-3 py-2 text-right font-mono">{b.qty_saldo}</td>
                                  <td className="px-3 py-2 text-right">
                                    <input
                                      type="number"
                                      min={0}
                                      step="any"
                                      value={fisik}
                                      onChange={(e) =>
                                        setMassOpnameMap((prev) => ({
                                          ...prev,
                                          [b.id]: Number(e.target.value),
                                        }))
                                      }
                                      className="w-24 rounded-lg border border-border bg-card px-2 py-1 text-right font-mono"
                                    />
                                  </td>
                                  <td
                                    className={`px-3 py-2 text-right font-mono font-bold ${
                                      diff === 0
                                        ? "text-gray-500"
                                        : diff > 0
                                        ? "text-success-600"
                                        : "text-error-600"
                                    }`}
                                  >
                                    {diff > 0 ? `+${diff}` : diff}
                                  </td>
                                  <td className="px-3 py-2">
                                    <Badge color={diff === 0 ? "success" : "warning"}>
                                      {diff === 0 ? "Sesuai" : "Selisih"}
                                    </Badge>
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {saldoSubTab === "kartu" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setKartuMode("histori")}
                      className={`px-3 py-1.5 rounded-md ${
                        kartuMode === "histori"
                          ? "bg-primary text-white"
                          : "text-gray-500"
                      }`}
                    >
                      Histori Mutasi
                    </button>
                    <button
                      type="button"
                      onClick={() => setKartuMode("pratinjau")}
                      className={`px-3 py-1.5 rounded-md ${
                        kartuMode === "pratinjau"
                          ? "bg-primary text-white"
                          : "text-gray-500"
                      }`}
                    >
                      Pratinjau Kartu Stok
                    </button>
                  </div>

                  {kartuMode === "histori" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ledgerItemFilter}
                        onChange={(e) => setLedgerItemFilter(e.target.value)}
                        className="h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                      >
                        <option value="">Semua Item</option>
                        {balances.map((b) => (
                          <option key={b.id} value={b.nama_barang}>
                            {b.nama_barang}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={ledgerSearch}
                        onChange={(e) => setLedgerSearch(e.target.value)}
                        placeholder="Cari riwayat mutasi..."
                        className="h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <select
                        value={kartuItemName}
                        onChange={(e) => setKartuItemName(e.target.value)}
                        className="h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                      >
                        <option value="">Pilih Item untuk Kartu Stok...</option>
                        {balances.map((b) => (
                          <option key={b.id} value={b.nama_barang}>
                            {b.nama_barang}
                          </option>
                        ))}
                      </select>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={!kartuItemName}
                        startIcon={<Printer className="w-4 h-4" />}
                        onClick={() => window.print()}
                      >
                        Cetak Kartu Stok
                      </Button>
                    </div>
                  )}
                </div>

                {kartuMode === "histori" && (
                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-muted-foreground">
                          <th className="px-4 py-3">Waktu</th>
                          <th className="px-4 py-3">Nama Item</th>
                          <th className="px-4 py-3">Tipe</th>
                          <th className="px-4 py-3 text-right">Mutasi Jumlah</th>
                          <th className="px-4 py-3 text-right">Saldo Sesudah</th>
                          <th className="px-4 py-3">Referensi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredLedgerByType
                          .filter((l) =>
                            !ledgerItemFilter
                              ? true
                              : (l.mbg_stock_balances?.nama_barang || "") === ledgerItemFilter
                          )
                          .filter((l) =>
                            !ledgerSearch.trim()
                              ? true
                              : (l.mbg_stock_balances?.nama_barang || "")
                                  .toLowerCase()
                                  .includes(ledgerSearch.toLowerCase()) ||
                                (l.referensi || "").toLowerCase().includes(ledgerSearch.toLowerCase())
                          )
                          .map((l) => (
                            <tr key={l.id} className="hover:bg-lightprimary/40">
                              <td className="px-4 py-3 whitespace-nowrap">{l.tanggal}</td>
                              <td className="px-4 py-3 font-semibold text-foreground">
                                {l.mbg_stock_balances?.nama_barang || "-"}
                              </td>
                              <td className="px-4 py-3">
                                <Badge color={l.qty_perubahan >= 0 ? "success" : "warning"}>
                                  {l.tipe_mutasi}
                                </Badge>
                              </td>
                              <td
                                className={`px-4 py-3 text-right font-mono font-bold ${
                                  l.qty_perubahan >= 0 ? "text-success-600" : "text-error-600"
                                }`}
                              >
                                {l.qty_perubahan >= 0 ? `+${l.qty_perubahan}` : l.qty_perubahan}{" "}
                                {l.mbg_stock_balances?.satuan || ""}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-bold">
                                {l.saldo_sesudah} {l.mbg_stock_balances?.satuan || ""}
                              </td>
                              <td className="px-4 py-3 text-gray-500">{l.referensi || "-"}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* SUBTAB 2: STOK MASUK                                            */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainSubTab === "masuk" && (
          <ComponentCard
            title={`Stok Masuk (${itemType === "bahan_baku" ? "Bahan Baku" : "Operasional"})`}
            desc="Konfirmasi penerimaan barang dari PO supplier atau cetak Checklist Penerimaan."
            actions={
              <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setMasukSubTab("konfirmasi")}
                  className={`px-3 py-1.5 rounded-md ${
                    masukSubTab === "konfirmasi"
                      ? "bg-primary text-white"
                      : "text-gray-500"
                  }`}
                >
                  Konfirmasi Penerimaan
                </button>
                <button
                  type="button"
                  onClick={() => setMasukSubTab("laporan")}
                  className={`px-3 py-1.5 rounded-md ${
                    masukSubTab === "laporan"
                      ? "bg-primary text-white"
                      : "text-gray-500"
                  }`}
                >
                  Laporan Penerimaan
                </button>
              </div>
            }
          >
            {/* WEEKLY DATE STRIP FOR BAHAN BAKU */}
            {itemType === "bahan_baku" && (
              <div className="space-y-2 pb-4 border-b border-border">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    Daftar Tanggal (Mingguan)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setWeekOffset((w) => w - 1)}
                      className="p-1.5 rounded-lg border border-border hover:bg-lightprimary/40"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeekOffset((w) => w + 1)}
                      className="p-1.5 rounded-lg border border-border hover:bg-lightprimary/40"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {weekDays.map((d) => {
                    const iso = formatIso(d);
                    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                    const active = selectedDate === iso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setSelectedDate(iso)}
                        className={`p-2 rounded-[7px] border text-left transition-all ${
                          active
                            ? "bg-brand-50 border-primary text-brand-800 dark:bg-primary/20 dark:border-primary dark:text-white"
                            : "bg-gray-50/70 border-border text-gray-700 hover:bg-muted/50 dark:border-gray-700 dark:text-gray-300"
                        }`}
                      >
                        <span className="block text-[11px] font-bold truncate">
                          {formatDayPill(d)}
                        </span>
                        {isWeekend && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-muted text-[11px] font-bold uppercase">
                            LIBUR
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {masukSubTab === "konfirmasi" ? (
              <div className="space-y-4">
                {itemType === "operasional" && (
                  <div className="space-y-3">
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={opsPoSearch}
                        onChange={(e) => setOpsPoSearch(e.target.value)}
                        placeholder="Cari nomor bukti..."
                        className="h-9 w-full pl-9 pr-3 rounded-lg border border-border bg-transparent text-xs outline-none"
                      />
                    </div>
                    <div className="overflow-x-auto rounded-[7px] border border-border">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                            <th className="px-4 py-3">Tanggal PO</th>
                            <th className="px-4 py-3">Nomor Bukti</th>
                            <th className="px-4 py-3">Supplier</th>
                            <th className="px-4 py-3 text-right">Total (Rp)</th>
                            <th className="px-4 py-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {relevantPos
                            .filter((p) =>
                              !opsPoSearch.trim()
                                ? true
                                : p.nomor_po.toLowerCase().includes(opsPoSearch.toLowerCase())
                            )
                            .map((po) => (
                              <tr key={po.id}>
                                <td className="px-4 py-3">{po.tanggal_po}</td>
                                <td className="px-4 py-3 font-mono font-semibold">{po.nomor_po}</td>
                                <td className="px-4 py-3">{po.kepada}</td>
                                <td className="px-4 py-3 text-right font-mono font-bold">
                                  Rp {Number(po.total || 0).toLocaleString("id-ID")}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleSelectPo(po.id)}
                                    className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primaryemphasis text-white text-[11px] font-semibold"
                                  >
                                    Pilih &amp; Terima
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {itemType === "bahan_baku" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Pilih Nota Pesanan (PO) Tanggal {selectedDate}
                      </label>
                      <select
                        value={selectedPoId}
                        onChange={(e) => handleSelectPo(e.target.value)}
                        className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                      >
                        <option value="">
                          -- Pilih PO ({posOnSelectedDate.length} pada tanggal ini / {relevantPos.length} total) --
                        </option>
                        {(posOnSelectedDate.length > 0 ? posOnSelectedDate : relevantPos).map((po) => (
                          <option key={po.id} value={po.id}>
                            {po.nomor_po} — {po.kepada} ({po.tanggal_po})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Petugas Penerima Gudang
                      </label>
                      <input
                        type="text"
                        value={receivePetugas}
                        onChange={(e) => setReceivePetugas(e.target.value)}
                        className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                      />
                    </div>
                  </div>
                )}

                {receiveRows.length > 0 && (
                  <form onSubmit={handleConfirmReceivePo} className="space-y-3">
                    <div className="overflow-x-auto rounded-[7px] border border-border">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                            <th className="px-3 py-2.5">Nama Barang</th>
                            <th className="px-3 py-2.5 text-right">Qty PO</th>
                            <th className="px-3 py-2.5 text-right w-28">Qty Datang</th>
                            <th className="px-3 py-2.5">Satuan</th>
                            <th className="px-3 py-2.5">Kondisi</th>
                            <th className="px-3 py-2.5">Keterangan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {receiveRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2 font-semibold">{row.uraian}</td>
                              <td className="px-3 py-2 text-right font-mono">{row.qty_po}</td>
                              <td className="px-3 py-2 text-right">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.qty_diterima}
                                  onChange={(e) =>
                                    setReceiveRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, qty_diterima: Number(e.target.value) } : r
                                      )
                                    )
                                  }
                                  className="w-24 rounded-lg border border-border bg-card px-2 py-1 text-right font-mono"
                                />
                              </td>
                              <td className="px-3 py-2 uppercase">{row.satuan}</td>
                              <td className="px-3 py-2">
                                <select
                                  value={row.kondisi}
                                  onChange={(e) =>
                                    setReceiveRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, kondisi: e.target.value } : r
                                      )
                                    )
                                  }
                                  className="rounded-lg border border-border bg-card px-2 py-1 text-xs"
                                >
                                  <option value="Bagus">Bagus</option>
                                  <option value="Rusak / Kurang">Rusak / Kurang</option>
                                </select>
                              </td>
                              <td className="px-3 py-2">
                                <input
                                  type="text"
                                  value={row.catatan}
                                  onChange={(e) =>
                                    setReceiveRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, catatan: e.target.value } : r
                                      )
                                    )
                                  }
                                  placeholder="Catatan..."
                                  className="w-full rounded-lg border border-border bg-card px-2 py-1 text-xs"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={receivingPo}
                      startIcon={<CheckCircle2 className="w-4 h-4" />}
                    >
                      {receivingPo ? "Memproses..." : "Konfirmasi Masuk Gudang"}
                    </Button>
                  </form>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                {itemType === "bahan_baku" && (
                  <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setLaporanScope("hari")}
                      className={`px-3 py-1.5 rounded-md ${
                        laporanScope === "hari"
                          ? "bg-primary text-white"
                          : "text-gray-500"
                      }`}
                    >
                      Per Hari
                    </button>
                    <button
                      type="button"
                      onClick={() => setLaporanScope("periode")}
                      className={`px-3 py-1.5 rounded-md ${
                        laporanScope === "periode"
                          ? "bg-primary text-white"
                          : "text-gray-500"
                      }`}
                    >
                      1 Periode
                    </button>
                  </div>
                )}
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  startIcon={<Printer className="w-4 h-4" />}
                  onClick={() => window.print()}
                >
                  Unduh / Cetak Laporan
                </Button>
              </div>
            )}
          </ComponentCard>
        )}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* SUBTAB 3: STOK KELUAR                                           */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainSubTab === "keluar" && (
          <ComponentCard
            title={`Stok Keluar (${itemType === "bahan_baku" ? "Bahan Baku" : "Operasional"})`}
            desc="Catat pengeluaran bahan manual atau otomatis dari PO / Menu Harian."
            actions={
              <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setKeluarSubTab("manual")}
                  className={`px-3 py-1.5 rounded-md ${
                    keluarSubTab === "manual"
                      ? "bg-primary text-white"
                      : "text-gray-500"
                  }`}
                >
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => setKeluarSubTab("otomatis")}
                  className={`px-3 py-1.5 rounded-md ${
                    keluarSubTab === "otomatis"
                      ? "bg-primary text-white"
                      : "text-gray-500"
                  }`}
                >
                  Otomatis dari PO
                </button>
              </div>
            }
          >
            {keluarSubTab === "manual" ? (
              <form onSubmit={handleSaveManualOut} className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
                <datalist id="out-items-list">
                  {balances.map((b) => (
                    <option key={b.id} value={b.nama_barang}>
                      {b.satuan} · Tersedia: {b.qty_saldo}
                    </option>
                  ))}
                </datalist>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                    {itemType === "bahan_baku" ? "Bahan Baku" : "Barang Operasional"}
                  </label>
                  <input
                    list="out-items-list"
                    value={outItemName}
                    onChange={(e) => setOutItemName(e.target.value)}
                    placeholder="Pilih / Cari Item..."
                    className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                    Saldo Sistem Saat Ini
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={`Stok tersedia: ${Number(selectedOutItem?.qty_saldo || 0).toLocaleString("id-ID")} ${selectedOutItem?.satuan || ""}`}
                    className="w-full rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs font-semibold text-muted-foreground"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                    Jumlah Pengambilan (Keluar)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={outQty}
                    onChange={(e) => setOutQty(Number(e.target.value))}
                    className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs font-mono font-bold outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                    Keterangan / Alasan Pengeluaran
                  </label>
                  <input
                    type="text"
                    required
                    value={outNote}
                    onChange={(e) => setOutNote(e.target.value)}
                    className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                </div>

                <div className="md:col-span-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={savingOut}
                    startIcon={<Save className="w-4 h-4" />}
                  >
                    {savingOut ? "Menyimpan..." : "Simpan Stok Keluar"}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {weekDays.map((d) => {
                    const iso = formatIso(d);
                    const active = selectedDate === iso;
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => setSelectedDate(iso)}
                        className={`p-2 rounded-[7px] border text-left transition-all ${
                          active
                            ? "bg-brand-50 border-primary text-brand-800 dark:bg-primary/20 dark:border-primary dark:text-white"
                            : "bg-gray-50/70 border-border text-gray-700 dark:bg-gray-800/50 dark:border-gray-700 dark:text-gray-300"
                        }`}
                      >
                        <span className="block text-[11px] font-bold truncate">
                          {formatDayPill(d)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {itemType === "bahan_baku" && menus.length > 0 && (
                  <div className="rounded-[7px] border border-brand-100 dark:border-primary/20 bg-brand-25/50 dark:bg-primary/10 p-3.5 flex flex-wrap items-center gap-3">
                    <ChefHat className="w-4 h-4 text-primary shrink-0" />
                    <select
                      value={selectedMenuId}
                      onChange={(e) => setSelectedMenuId(e.target.value)}
                      className="flex-1 min-w-[200px] h-9 rounded-lg border border-border bg-card px-3 text-xs"
                    >
                      <option value="">Potong Otomatis dari Menu Planner...</option>
                      {menus.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.tanggal || "Template"} — {m.nama_menu}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={!selectedMenuId || deducting}
                      onClick={handleDeductFromMenu}
                    >
                      Potong Stok Menu
                    </Button>
                  </div>
                )}

                <div className="overflow-x-auto rounded-[7px] border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-gray-500">
                        <th className="px-4 py-3">Nomor PO</th>
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Supplier</th>
                        <th className="px-4 py-3 text-center">Jumlah Item</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {(posOnSelectedDate.length > 0 ? posOnSelectedDate : relevantPos).map((po) => (
                        <tr key={po.id}>
                          <td className="px-4 py-3 font-mono font-semibold">{po.nomor_po}</td>
                          <td className="px-4 py-3">{po.tanggal_po}</td>
                          <td className="px-4 py-3">{po.kepada}</td>
                          <td className="px-4 py-3 text-center">{po.items?.length || 0}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={deducting}
                              onClick={() => handleDeductFromPo(po)}
                              className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primaryemphasis text-white text-[11px] font-semibold"
                            >
                              Proses Stok Keluar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </ComponentCard>
        )}
      </div>

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* PRINTABLE PREVIEWS: CHECKLIST PENERIMAAN & KARTU STOK           */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {mainSubTab === "masuk" && masukSubTab === "laporan" && (
        <div className="rounded-[7px] border border-border bg-gray-100/70 dark:bg-gray-900/40 p-3 sm:p-6 print:border-none print:bg-transparent print:p-0">
          <div className="print-only-document mx-auto max-w-[960px] bg-white text-slate-900 rounded-[7px] p-8 shadow-sm border border-border overflow-x-auto print:max-w-none print:shadow-none print:border-none print:p-0">
            <div className="text-center mb-6 font-serif">
              <h1 className="text-base md:text-lg font-bold text-black uppercase">
                {itemType === "bahan_baku"
                  ? "DAFTAR PESANAN HARIAN (CHECKLIST PENERIMAAN)"
                  : "DAFTAR PESANAN HARIAN (CHECKLIST PENERIMAAN OPERASIONAL)"}
              </h1>
              <h2 className="text-sm font-bold text-black mt-0.5">
                SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) {cleanSppgName}
              </h2>
              {activeSppg?.yayasan_name && (
                <p className="text-xs font-bold text-black mt-0.5">{activeSppg.yayasan_name}</p>
              )}
              {locationLine && <p className="text-xs font-bold text-black uppercase">{locationLine}</p>}
              <p className="text-xs text-slate-600 font-sans mt-1">
                {itemType === "operasional" || laporanScope === "periode"
                  ? `PERIODE: ${activePeriod ? activePeriod.name.toUpperCase() : today}`
                  : `TANGGAL: ${selectedDate}`}
              </p>
            </div>

            <table className="w-full border-collapse border border-black text-xs text-black">
              <thead>
                <tr className="bg-slate-100 font-bold text-center">
                  <th className="border border-black px-2 py-2">No</th>
                  <th className="border border-black px-2 py-2">Tanggal</th>
                  <th className="border border-black px-2 py-2 text-left">Jenis Barang / Nama Barang</th>
                  <th className="border border-black px-2 py-2">Qty Pesan</th>
                  <th className="border border-black px-2 py-2">Satuan</th>
                  <th className="border border-black px-2 py-2">Qty Datang</th>
                  <th className="border border-black px-2 py-2">Kondisi (Bagus/Rusak)</th>
                  <th className="border border-black px-2 py-2">Keterangan</th>
                  <th className="border border-black px-2 py-2">TTD Penerima</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const rows = (
                    itemType === "bahan_baku" && laporanScope === "hari"
                      ? posOnSelectedDate
                      : relevantPos
                  ).flatMap((po) =>
                    (po.items || []).map((it) => ({
                      tanggal: po.tanggal_po,
                      nama: it.uraian || it.nama_bahan || "-",
                      qty: it.banyaknya ?? it.qty ?? 0,
                      satuan: it.satuan || "-",
                      ket: po.nomor_po,
                    }))
                  );
                  if (rows.length === 0) {
                    return (
                      <tr>
                        <td colSpan={9} className="border border-black py-8 text-center text-slate-500">
                          Belum ada data pesanan pada rentang ini.
                        </td>
                      </tr>
                    );
                  }
                  return rows.map((r, i) => (
                    <tr key={i}>
                      <td className="border border-black px-2 py-2 text-center">{i + 1}</td>
                      <td className="border border-black px-2 py-2 text-center whitespace-nowrap">
                        {r.tanggal}
                      </td>
                      <td className="border border-black px-2 py-2">{r.nama}</td>
                      <td className="border border-black px-2 py-2 text-center">{r.qty}</td>
                      <td className="border border-black px-2 py-2 text-center">{r.satuan}</td>
                      <td className="border border-black px-2 py-2 text-center"></td>
                      <td className="border border-black px-2 py-2 text-center">Bagus / Rusak</td>
                      <td className="border border-black px-2 py-2">{r.ket}</td>
                      <td className="border border-black px-2 py-2"></td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {mainSubTab === "saldo" && saldoSubTab === "kartu" && kartuMode === "pratinjau" && kartuItemName && (
        <div className="rounded-[7px] border border-border bg-gray-100/70 dark:bg-gray-900/40 p-3 sm:p-6 print:border-none print:bg-transparent print:p-0">
          <div className="print-only-document mx-auto max-w-[900px] bg-white text-slate-900 rounded-[7px] p-8 shadow-sm border border-border overflow-x-auto print:max-w-none print:shadow-none print:border-none print:p-0">
            <div className="text-center mb-5 font-serif">
              <h1 className="text-base font-bold text-black uppercase">KARTU STOK GUDANG</h1>
              <h2 className="text-sm font-bold text-black mt-0.5">
                SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) {cleanSppgName}
              </h2>
              <p className="text-xs font-sans font-bold text-slate-700 mt-1">
                Barang: {kartuItemName}
              </p>
            </div>
            <table className="w-full border-collapse border border-black text-xs text-black">
              <thead>
                <tr className="bg-slate-100 font-bold text-center">
                  <th className="border border-black px-2 py-2">Tanggal</th>
                  <th className="border border-black px-2 py-2">Tipe Mutasi</th>
                  <th className="border border-black px-2 py-2 text-left">Referensi</th>
                  <th className="border border-black px-2 py-2 text-right">Masuk</th>
                  <th className="border border-black px-2 py-2 text-right">Keluar</th>
                  <th className="border border-black px-2 py-2 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedgerByType
                  .filter((l) => (l.mbg_stock_balances?.nama_barang || "") === kartuItemName)
                  .map((l) => (
                    <tr key={l.id}>
                      <td className="border border-black px-2 py-1.5 text-center">{l.tanggal}</td>
                      <td className="border border-black px-2 py-1.5 text-center">{l.tipe_mutasi}</td>
                      <td className="border border-black px-2 py-1.5">{l.referensi || "-"}</td>
                      <td className="border border-black px-2 py-1.5 text-right font-mono">
                        {l.qty_perubahan > 0 ? l.qty_perubahan : "-"}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-right font-mono">
                        {l.qty_perubahan < 0 ? Math.abs(l.qty_perubahan) : "-"}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-right font-mono font-bold">
                        {l.saldo_sesudah}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
