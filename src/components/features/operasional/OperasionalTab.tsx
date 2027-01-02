"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  HeartPulse,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  Wallet,
} from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import { fetchCachedJson, invalidateCache } from "@/lib/client-cache";
import masterOperasionalRaw from "@/data/master_barang_operasional.json";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";

interface MasterOpsItem {
  id: number;
  kode: string;
  nama_barang: string;
  satuan: string;
  kategori: string;
  harga_satuan: number;
}

interface SupplierItem {
  id: string;
  nama_supplier: string;
}

interface OpsPoItemRow {
  tanggal?: string;
  nama_bahan: string;
  qty: number;
  satuan: string;
  harga_satuan: number;
  subtotal: number;
}

interface OpsPurchaseOrder {
  id: string;
  nomor_po: string;
  sppg_id?: string | null;
  period_id?: string | null;
  id_sppg?: string;
  kepada: string;
  tanggal_po: string;
  items: OpsPoItemRow[];
  total: number;
  status: string;
  catatan?: string | null;
}

interface AttendanceRow {
  id: string;
  nama_relawan: string;
  tanggal: string;
  clock_in: string;
  clock_out: string;
  status: string;
  catatan?: string;
}

interface PayrollSlipRow {
  id: string;
  nama_relawan: string;
  jabatan: string;
  hari_hadir: number;
  tarif_harian: number;
  total_insentif: number;
  status: string;
  created_at?: string;
}

interface UserItem {
  id: string;
  nama_lengkap: string;
  status?: string;
}

interface OperasionalTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
}

const MASTER_OPS_ITEMS: MasterOpsItem[] = Array.isArray(masterOperasionalRaw)
  ? (masterOperasionalRaw as MasterOpsItem[])
  : [];

const ROMAN_MONTHS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

function buildDefaultNotaNumber(existingCount: number): string {
  const now = new Date();
  const seq = String(existingCount + 1).padStart(3, "0");
  const roman = ROMAN_MONTHS[now.getMonth()] || "XII";
  return `${seq}/NP-OPS/SPPG/${roman}/${now.getFullYear()}`;
}

function formatRupiah(val: number): string {
  return `Rp ${Math.round(val || 0).toLocaleString("id-ID")}`;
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

export default function OperasionalTab({ sppgList, showToast }: OperasionalTabProps) {
  const { periods, activePeriod, activePeriodId, refreshPeriods } = usePeriod();
  const activeSppg = sppgList[0] || null;
  const today = new Date().toISOString().split("T")[0];

  // Top-level Dapur Online /operations tabs
  const [mainTab, setMainTab] = useState<"belanja" | "gaji" | "laporan">("belanja");

  // Belanja Barang subtabs (default to daftar so list is immediately visible)
  const [belanjaSubTab, setBelanjaSubTab] = useState<"buat" | "daftar">("daftar");
  const [daftarFilter, setDaftarFilter] = useState<"draft" | "bku">("draft");
  const [poSearch, setPoSearch] = useState("");
  const [selectedDraftIds, setSelectedDraftIds] = useState<string[]>([]);

  // Gaji subtabs
  const [gajiSubTab, setGajiSubTab] = useState<"kehadiran" | "penggajian">("kehadiran");
  const [payrollSubTab, setPayrollSubTab] = useState<"upah" | "validasi" | "kesehatan">("upah");

  // Data states
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [opsPos, setOpsPos] = useState<OpsPurchaseOrder[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [payrollSlips, setPayrollSlips] = useState<PayrollSlipRow[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);

  // Form: Buat Nota Pesanan Operasional
  const [poSupplier, setPoSupplier] = useState("");
  const [poNomor, setPoNomor] = useState(() => buildDefaultNotaNumber(0));
  const [poTanggal, setPoTanggal] = useState(today);
  const [poKeterangan, setPoKeterangan] = useState("");
  const [poRows, setPoRows] = useState<OpsPoItemRow[]>([
    { tanggal: today, nama_bahan: "", qty: 1, satuan: "Pcs", harga_satuan: 0, subtotal: 0 },
  ]);
  const [savingPo, setSavingPo] = useState(false);

  // Filter: Rekap Kehadiran & Penggajian
  const [attDate, setAttDate] = useState(today);
  const [attSearch, setAttSearch] = useState("");
  const [payrollSearch, setPayrollSearch] = useState("");
  const [healthFundOverride, setHealthFundOverride] = useState<number | null>(null);
  const [savingHealthFund, setSavingHealthFund] = useState(false);

  // Filter: Laporan Biaya Operasional
  const [reportPeriodIdOverride, setReportPeriodIdOverride] = useState<string | null>(null);
  const [reportJenis, setReportJenis] = useState<"all" | "barang" | "gaji">("all");
  const [reportStartOverride, setReportStartOverride] = useState<string | null>(null);
  const [reportEndOverride, setReportEndOverride] = useState<string | null>(null);

  const healthFundInput = healthFundOverride ?? (Number(activePeriod?.health_fund) || 0);
  const reportPeriodId = reportPeriodIdOverride ?? (activePeriod?.id || "");
  const reportStart = reportStartOverride ?? (activePeriod?.start_date?.split("T")[0] || today);
  const reportEnd = reportEndOverride ?? (activePeriod?.end_date?.split("T")[0] || today);

  const loadAll = useCallback(async (force = true) => {
    setLoading(true);
    try {
      if (force) {
        invalidateCache("/api/purchase-orders");
        invalidateCache("/api/sistem/suppliers");
        invalidateCache("/api/absensi/relawan");
        invalidateCache("/api/keuangan");
        invalidateCache("/api/sistem/users");
      }
      const [poRes, supRes, attRes, finRes, usrRes] = await Promise.all([
        fetchCachedJson<{ status?: string; data?: OpsPurchaseOrder[] }>("/api/purchase-orders", { force }),
        fetchCachedJson<{ status?: string; data?: SupplierItem[] }>("/api/sistem/suppliers", { force }),
        fetchCachedJson<{ status?: string; data?: AttendanceRow[] }>(`/api/absensi/relawan?tanggal=${attDate}`, { force }),
        fetchCachedJson<{ status?: string; data?: { payroll?: PayrollSlipRow[] } }>("/api/keuangan", { force }),
        fetchCachedJson<{ status?: string; data?: UserItem[] }>("/api/sistem/users", { force }),
      ]);

      if (poRes?.status === "success" && Array.isArray(poRes.data)) {
        const onlyOps = (poRes.data as OpsPurchaseOrder[]).filter(
          (p) => p.id_sppg === "OPERASIONAL" || (p.nomor_po || "").includes("/NP-OPS/")
        );
        setOpsPos(onlyOps);
        setPoNomor((prev) =>
          prev.startsWith("001/NP-OPS/") ? buildDefaultNotaNumber(onlyOps.length) : prev
        );
      }

      if (supRes?.status === "success" && Array.isArray(supRes.data)) {
        setSuppliers(supRes.data);
      }
      if (attRes?.status === "success" && Array.isArray(attRes.data)) {
        setAttendance(attRes.data);
      }
      if (finRes?.status === "success" && finRes.data) {
        setPayrollSlips(Array.isArray(finRes.data.payroll) ? finRes.data.payroll : []);
      }
      if (usrRes?.status === "success" && Array.isArray(usrRes.data)) {
        setUsers(usrRes.data);
      }
    } catch {
      showToast("Gagal memuat data modul operasional.", "error");
    } finally {
      setLoading(false);
    }
  }, [attDate, showToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll(false);
    }, 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  // ── BELANJA BARANG HANDLERS ──────────────────────────────────────────────
  const handleAddPoRow = () => {
    setPoRows((prev) => [
      ...prev,
      { tanggal: poTanggal, nama_bahan: "", qty: 1, satuan: "Pcs", harga_satuan: 0, subtotal: 0 },
    ]);
  };

  const handleRemovePoRow = (idx: number) => {
    setPoRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handlePoRowChange = (idx: number, field: keyof OpsPoItemRow, value: string | number) => {
    setPoRows((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: value };
        if (field === "nama_bahan") {
          const matched = MASTER_OPS_ITEMS.find(
            (m) => m.nama_barang.toLowerCase() === String(value).trim().toLowerCase()
          );
          if (matched) {
            next.satuan = matched.satuan || row.satuan;
            if (matched.harga_satuan > 0 && !row.harga_satuan) {
              next.harga_satuan = matched.harga_satuan;
            }
          }
        }
        const qtyNum = Number(next.qty) || 0;
        const priceNum = Number(next.harga_satuan) || 0;
        next.subtotal = qtyNum * priceNum;
        return next;
      })
    );
  };

  const poGrandTotal = useMemo(
    () => poRows.reduce((sum, r) => sum + (Number(r.subtotal) || 0), 0),
    [poRows]
  );

  const handleCreateOpsPo = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = poRows.filter((r) => r.nama_bahan.trim() && Number(r.qty) > 0);
    if (validItems.length === 0) {
      showToast("Tambahkan minimal 1 barang operasional dengan jumlah > 0.", "error");
      return;
    }

    setSavingPo(true);
    try {
      const res = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomor_po: poNomor.trim() || buildDefaultNotaNumber(opsPos.length),
          sppg_id: activeSppg?.id || null,
          period_id: activePeriodId || null,
          sppg_nama: activeSppg?.nama_sppg || "SPPG",
          id_sppg: "OPERASIONAL",
          nama_yayasan: activeSppg?.yayasan_name || "",
          kepada: poSupplier.trim() || "Tanpa Supplier",
          tanggal_po: poTanggal,
          items: validItems,
          total: poGrandTotal,
          status: "DRAFT",
          catatan: poKeterangan.trim() || null,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Draft Nota Pesanan Operasional berhasil dibuat!", "success");
        setPoRows([{ tanggal: today, nama_bahan: "", qty: 1, satuan: "Pcs", harga_satuan: 0, subtotal: 0 }]);
        setPoKeterangan("");
        setPoNomor(buildDefaultNotaNumber(opsPos.length + 1));
        setBelanjaSubTab("daftar");
        setDaftarFilter("draft");
        loadAll();
      } else {
        showToast(json.message || "Gagal membuat nota pesanan.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan nota pesanan.", "error");
    } finally {
      setSavingPo(false);
    }
  };

  const handleSahkanPo = async (targets: OpsPurchaseOrder[]) => {
    if (targets.length === 0) return;
    setLoading(true);
    try {
      for (const po of targets) {
        await fetch("/api/purchase-orders", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: po.id, status: "DISAHKAN" }),
        });

        await fetch("/api/keuangan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sppg_id: activeSppg?.id || null,
            tanggal: po.tanggal_po || today,
            nomor_bukti: po.nomor_po,
            buku_pembantu: "bp_operasional",
            tipe: "KELUAR",
            uraian: `Belanja Barang Operasional (${po.kepada})${po.catatan ? ` - ${po.catatan}` : ""}`,
            penerima_dana: po.kepada,
            nominal: Number(po.total) || 0,
          }),
        });
      }
      showToast(`${targets.length} Nota Pesanan disahkan ke BKU!`, "success");
      setSelectedDraftIds([]);
      loadAll();
    } catch {
      showToast("Gagal mengesahkan nota ke BKU.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePo = async (id: string) => {
    try {
      const res = await fetch(`/api/purchase-orders?id=${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Nota pesanan berhasil dihapus.", "success");
        setSelectedDraftIds((prev) => prev.filter((x) => x !== id));
        loadAll();
      }
    } catch {
      showToast("Gagal menghapus nota pesanan.", "error");
    }
  };

  const filteredPos = useMemo(() => {
    return opsPos.filter((po) => {
      const isBku = po.status === "DISAHKAN" || po.status === "APPROVED";
      if (daftarFilter === "draft" && isBku) return false;
      if (daftarFilter === "bku" && !isBku) return false;
      if (poSearch.trim()) {
        const q = poSearch.toLowerCase();
        return (
          (po.nomor_po || "").toLowerCase().includes(q) ||
          (po.kepada || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [opsPos, daftarFilter, poSearch]);

  // ── GAJI & KEHADIRAN HANDLERS ────────────────────────────────────────────
  const handleAbsenMasal = async () => {
    const existingNames = new Set(attendance.map((a) => a.nama_relawan.toLowerCase().trim()));
    const missingUsers = users.filter(
      (u) => u.nama_lengkap && !existingNames.has(u.nama_lengkap.toLowerCase().trim())
    );
    if (missingUsers.length === 0) {
      showToast("Semua relawan sudah memiliki log kehadiran pada tanggal ini.", "success");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/absensi/relawan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: missingUsers.map((u) => ({
            sppg_id: activeSppg?.id || null,
            user_id: u.id,
            nama_relawan: u.nama_lengkap,
            tanggal: attDate,
            clock_in: "04:00",
            clock_out: "12:00",
            status: "Hadir",
          })),
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(`Absen masal berhasil untuk ${missingUsers.length} relawan!`, "success");
        loadAll();
      } else {
        showToast(json.message || "Gagal absen masal.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat absen masal.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAttendance = async (id: string) => {
    try {
      await fetch(`/api/absensi/relawan?id=${id}`, { method: "DELETE" });
      showToast("Log kehadiran dihapus.", "success");
      loadAll();
    } catch {
      showToast("Gagal menghapus log kehadiran.", "error");
    }
  };

  const handleGeneratePayroll = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/keuangan/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sppg_id: activeSppg?.id || null }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(json.message || "Perhitungan gaji berhasil!", "success");
        loadAll();
      } else {
        showToast(json.message || "Gagal menghitung gaji.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menghitung gaji.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleValidateSlip = async (slip: PayrollSlipRow) => {
    try {
      const res = await fetch("/api/keuangan/payroll", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: slip.id, status: "Disahkan" }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast(`Slip gaji ${slip.nama_relawan} divalidasi!`, "success");
        loadAll();
      }
    } catch {
      showToast("Gagal memvalidasi slip gaji.", "error");
    }
  };

  const handleSaveHealthFund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeriodId) {
      showToast("Pilih periode aktif terlebih dahulu.", "error");
      return;
    }
    setSavingHealthFund(true);
    try {
      const res = await fetch("/api/sistem/periods", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: activePeriodId, health_fund: Number(healthFundInput) || 0 }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Dana Kesehatan periode berhasil disimpan!", "success");
        await refreshPeriods();
      } else {
        showToast(json.message || "Gagal menyimpan dana kesehatan.", "error");
      }
    } catch {
      showToast("Gagal menyimpan pengaturan dana kesehatan.", "error");
    } finally {
      setSavingHealthFund(false);
    }
  };

  const handleExportPayrollCsv = () => {
    if (payrollSlips.length === 0) return;
    const header = ["Nama Relawan", "Posisi Kerja", "Hari Hadir", "Tarif / Hari", "Total Insentif", "Status"];
    const rows = payrollSlips.map((s) => [
      `"${s.nama_relawan}"`,
      `"${s.jabatan}"`,
      s.hari_hadir,
      s.tarif_harian,
      s.total_insentif,
      `"${s.status}"`,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Penggajian_Relawan_${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── LAPORAN BIAYA OPERASIONAL PERIODE ────────────────────────────────────
  const reportRows = useMemo(() => {
    const items: {
      tanggal: string;
      uraian: string;
      volume: number;
      satuan: string;
      harga_satuan: number;
      total: number;
      jenis: "barang" | "gaji";
    }[] = [];

    if (reportJenis === "all" || reportJenis === "barang") {
      opsPos
        .filter((po) => po.status === "DISAHKAN" || po.status === "APPROVED")
        .filter((po) => {
          const d = po.tanggal_po || "";
          if (reportStart && d < reportStart) return false;
          if (reportEnd && d > reportEnd) return false;
          return true;
        })
        .forEach((po) => {
          if (Array.isArray(po.items) && po.items.length > 0) {
            po.items.forEach((it) => {
              items.push({
                tanggal: it.tanggal || po.tanggal_po,
                uraian: `${it.nama_bahan} (${po.nomor_po})`,
                volume: Number(it.qty) || 0,
                satuan: it.satuan || "Unit",
                harga_satuan: Number(it.harga_satuan) || 0,
                total: Number(it.subtotal) || 0,
                jenis: "barang",
              });
            });
          } else {
            items.push({
              tanggal: po.tanggal_po,
              uraian: `Belanja Operasional ${po.nomor_po} - ${po.kepada}`,
              volume: 1,
              satuan: "Nota",
              harga_satuan: Number(po.total) || 0,
              total: Number(po.total) || 0,
              jenis: "barang",
            });
          }
        });
    }

    if (reportJenis === "all" || reportJenis === "gaji") {
      payrollSlips
        .filter((s) => s.status !== "Draft")
        .forEach((s) => {
          items.push({
            tanggal: (s.created_at || today).split("T")[0],
            uraian: `Honorarium Relawan: ${s.nama_relawan} (${s.jabatan})`,
            volume: Number(s.hari_hadir) || 0,
            satuan: "Hari",
            harga_satuan: Number(s.tarif_harian) || 0,
            total: Number(s.total_insentif) || 0,
            jenis: "gaji",
          });
        });
    }

    return items.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [opsPos, payrollSlips, reportJenis, reportStart, reportEnd, today]);

  const reportSummary = useMemo(() => {
    const barang = reportRows
      .filter((r) => r.jenis === "barang")
      .reduce((sum, r) => sum + r.total, 0);
    const gaji = reportRows
      .filter((r) => r.jenis === "gaji")
      .reduce((sum, r) => sum + r.total, 0);
    return { barang, gaji, total: barang + gaji };
  }, [reportRows]);

  const cleanSppgName = (activeSppg?.nama_sppg || "SPPG").replace(/^SPPG\s+/i, "").trim();
  const locationLine = [
    activeSppg?.address_district ? `KEC. ${activeSppg.address_district.toUpperCase()}` : "",
    formatKabupaten(activeSppg?.address_city),
  ]
    .filter(Boolean)
    .join(", ");

  const activeFlatOpsTab: "daftar" | "buat" | "gaji" | "laporan" =
    mainTab === "gaji"
      ? "gaji"
      : mainTab === "laporan"
      ? "laporan"
      : belanjaSubTab;

  const handleSelectFlatOpsTab = (tab: "daftar" | "buat" | "gaji" | "laporan") => {
    if (tab === "daftar" || tab === "buat") {
      setMainTab("belanja");
      setBelanjaSubTab(tab);
    } else {
      setMainTab(tab);
    }
  };

  return (
    <div className="space-y-5">
      <div className="print:hidden space-y-5">
        {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              Pengeluaran Operasional
            </h2>
            {activePeriod && (
              <span className="inline-flex items-center rounded-full bg-lightprimary px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {activePeriod.name}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              startIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
              onClick={() => void loadAll(true)}
              className="h-10 sm:h-9"
            >
              Muat Ulang
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              startIcon={<Icon icon="solar:add-circle-linear" width={16} height={16} />}
              onClick={() => handleSelectFlatOpsTab("buat")}
              className="h-10 sm:h-9"
            >
              Buat Nota Ops
            </Button>
          </div>
        </div>

        {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Nota Operasional</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
                <Icon icon="solar:cart-large-minimalistic-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-foreground">{opsPos.length} Nota</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Pengadaan non-makanan</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Belanja Barang</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsecondary text-secondary shrink-0">
                <Icon icon="solar:bag-4-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-foreground truncate">
                {formatRupiah(reportSummary.barang)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Gas, APD, ATK, dll.</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Beban Gaji Relawan</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
                <Icon icon="solar:users-group-rounded-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-success truncate">
                {formatRupiah(reportSummary.gaji)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Honorarium tervalidasi</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Total Pengeluaran</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
                <Icon icon="solar:wallet-money-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-base sm:text-lg font-bold tabular-nums text-foreground truncate">
                {formatRupiah(reportSummary.total)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Akumulasi biaya operasional</p>
            </div>
          </div>
        </div>

        {/* 1-LEVEL FLAT UNDERLINE TAB BAR */}
        <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
          {[
            { id: "daftar" as const, label: "Daftar Nota", icon: "solar:list-linear", count: opsPos.length },
            { id: "buat" as const, label: "Buat Nota", icon: "solar:add-circle-linear" },
            { id: "gaji" as const, label: "Gaji Relawan", icon: "solar:users-group-rounded-linear" },
            { id: "laporan" as const, label: "Laporan Biaya", icon: "solar:document-text-linear" },
          ].map((t) => {
            const active = activeFlatOpsTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectFlatOpsTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                }`}
              >
                <Icon icon={t.icon} width={16} height={16} />
                <span>{t.label}</span>
                {typeof t.count === "number" && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
                      active ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: BELANJA BARANG                                           */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "belanja" && (
          <div className="space-y-4">

            {belanjaSubTab === "buat" ? (
              <ComponentCard
                title="Buat Draft Nota Pesanan Operasional"
                desc="Input pengadaan barang non-makanan (gas, sabun, APD, ATK, dll.) secara manual."
              >
                <form onSubmit={handleCreateOpsPo} className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Supplier
                      </label>
                      <input
                        list="ops-suppliers-list"
                        value={poSupplier}
                        onChange={(e) => setPoSupplier(e.target.value)}
                        placeholder="Pilih / Cari Supplier..."
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                      />
                      <datalist id="ops-suppliers-list">
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.nama_supplier} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Nomor Bukti
                      </label>
                      <input
                        type="text"
                        required
                        value={poNomor}
                        onChange={(e) => setPoNomor(e.target.value)}
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs font-mono font-semibold text-foreground outline-none focus:border-primary"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Tanggal
                      </label>
                      <input
                        type="date"
                        required
                        value={poTanggal}
                        onChange={(e) => setPoTanggal(e.target.value)}
                        onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs text-foreground outline-none focus:border-primary cursor-pointer"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Keterangan Tambahan
                      </label>
                      <input
                        type="text"
                        value={poKeterangan}
                        onChange={(e) => setPoKeterangan(e.target.value)}
                        placeholder="Untuk kebutuhan 1 minggu ke depan"
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-xs text-foreground outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  {/* Daftar Barang Table */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                        Daftar Barang Operasional
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        startIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={handleAddPoRow}
                      >
                        Tambah Baris
                      </Button>
                    </div>

                    <datalist id="ops-master-barang-list">
                      {MASTER_OPS_ITEMS.map((item) => (
                        <option key={item.id} value={item.nama_barang}>
                          {item.satuan} · {item.kategori}
                        </option>
                      ))}
                    </datalist>

                    <div className="overflow-x-auto rounded-[7px] border border-border">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-muted-foreground">
                            <th className="px-3 py-2.5">Tanggal</th>
                            <th className="px-3 py-2.5 min-w-[220px]">Nama Barang</th>
                            <th className="px-3 py-2.5 w-24">Qty</th>
                            <th className="px-3 py-2.5 w-24">Satuan</th>
                            <th className="px-3 py-2.5 w-36">Harga Satuan (Rp)</th>
                            <th className="px-3 py-2.5 text-right w-32">Subtotal</th>
                            <th className="px-3 py-2.5 text-center w-14">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {poRows.map((row, idx) => (
                            <tr key={idx}>
                              <td className="p-2">
                                <input
                                  type="date"
                                  value={row.tanggal || poTanggal}
                                  onChange={(e) => handlePoRowChange(idx, "tanggal", e.target.value)}
                                  className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-xs"
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  list="ops-master-barang-list"
                                  value={row.nama_bahan}
                                  onChange={(e) => handlePoRowChange(idx, "nama_bahan", e.target.value)}
                                  placeholder="Pilih / Cari Barang..."
                                  className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.qty}
                                  onChange={(e) => handlePoRowChange(idx, "qty", Number(e.target.value))}
                                  className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-right"
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  type="text"
                                  value={row.satuan}
                                  onChange={(e) => handlePoRowChange(idx, "satuan", e.target.value)}
                                  className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-xs"
                                />
                              </td>
                              <td className="p-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={row.harga_satuan}
                                  onChange={(e) => handlePoRowChange(idx, "harga_satuan", Number(e.target.value))}
                                  className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-right font-mono"
                                />
                              </td>
                              <td className="p-2 text-right font-mono font-semibold text-foreground">
                                {formatRupiah(row.subtotal)}
                              </td>
                              <td className="p-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePoRow(idx)}
                                  className="p-1.5 rounded-lg text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10"
                                  title="Hapus baris"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border">
                    <div className="text-sm font-bold text-foreground">
                      Total Estimasi:{" "}
                      <span className="font-mono text-primary">
                        {formatRupiah(poGrandTotal)}
                      </span>
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={savingPo}
                      startIcon={savingPo ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    >
                      {savingPo ? "Menyimpan..." : "Buat Nota Pesanan"}
                    </Button>
                  </div>
                </form>
              </ComponentCard>
            ) : (
              <ComponentCard
                title="Daftar Nota Pesanan Operasional"
                desc="Kelola draft nota pesanan dan pengesahan ke Buku Kas Umum (BKU)."
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setDaftarFilter("draft")}
                        className={`px-3 py-1.5 rounded-md transition-colors ${
                          daftarFilter === "draft"
                            ? "bg-primary text-white"
                            : "text-gray-500"
                        }`}
                      >
                        Draft Nota Pesanan
                      </button>
                      <button
                        type="button"
                        onClick={() => setDaftarFilter("bku")}
                        className={`px-3 py-1.5 rounded-md transition-colors ${
                          daftarFilter === "bku"
                            ? "bg-success text-white"
                            : "text-gray-500"
                        }`}
                      >
                        Nota Disahkan (BKU)
                      </button>
                    </div>
                  </div>
                }
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={poSearch}
                      onChange={(e) => setPoSearch(e.target.value)}
                      placeholder="Cari nomor bukti atau supplier..."
                      className="h-9 w-full pl-9 pr-3 rounded-lg border border-border bg-transparent text-xs outline-none focus:border-primary"
                    />
                  </div>

                  {daftarFilter === "draft" && selectedDraftIds.length > 0 && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      startIcon={<CheckCircle2 className="w-4 h-4" />}
                      onClick={() =>
                        handleSahkanPo(opsPos.filter((p) => selectedDraftIds.includes(p.id)))
                      }
                    >
                      Sahkan {selectedDraftIds.length} Draft ke BKU
                    </Button>
                  )}
                </div>

                <div className="overflow-x-auto rounded-[7px] border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-muted-foreground">
                        {daftarFilter === "draft" && (
                          <th className="px-3 py-3 w-10 text-center">
                            <input
                              type="checkbox"
                              checked={
                                filteredPos.length > 0 &&
                                filteredPos.every((p) => selectedDraftIds.includes(p.id))
                              }
                              onChange={(e) =>
                                setSelectedDraftIds(
                                  e.target.checked ? filteredPos.map((p) => p.id) : []
                                )
                              }
                            />
                          </th>
                        )}
                        <th className="px-4 py-3">Nomor Bukti</th>
                        <th className="px-4 py-3">Supplier</th>
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3 text-right">Total Nominal</th>
                        <th className="px-4 py-3 text-center">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredPos.length === 0 ? (
                        <tr>
                          <td
                            colSpan={daftarFilter === "draft" ? 7 : 6}
                            className="py-10 text-center text-muted-foreground"
                          >
                            Belum ada nota pesanan pada kategori ini.
                          </td>
                        </tr>
                      ) : (
                        filteredPos.map((po) => (
                          <tr key={po.id} className="hover:bg-lightprimary/40">
                            {daftarFilter === "draft" && (
                              <td className="px-3 py-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={selectedDraftIds.includes(po.id)}
                                  onChange={(e) =>
                                    setSelectedDraftIds((prev) =>
                                      e.target.checked
                                        ? [...prev, po.id]
                                        : prev.filter((id) => id !== po.id)
                                    )
                                  }
                                />
                              </td>
                            )}
                            <td className="px-4 py-3 font-mono font-semibold text-foreground">
                              {po.nomor_po}
                            </td>
                            <td className="px-4 py-3 text-foreground">
                              {po.kepada}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                              {po.tanggal_po}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-foreground">
                              {formatRupiah(po.total)}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <Badge
                                color={
                                  po.status === "DISAHKAN" || po.status === "APPROVED"
                                    ? "success"
                                    : "warning"
                                }
                              >
                                {po.status === "DISAHKAN" || po.status === "APPROVED"
                                  ? "Disahkan BKU"
                                  : "Draft"}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {daftarFilter === "draft" && (
                                  <button
                                    type="button"
                                    onClick={() => handleSahkanPo([po])}
                                    className="px-2.5 py-1.5 rounded-lg bg-success-600 hover:bg-success-700 text-white text-[11px] font-semibold"
                                  >
                                    Sahkan BKU
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeletePo(po.id)}
                                  className="p-1.5 rounded-lg border border-border text-error-600 hover:bg-error-50"
                                  title="Hapus"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </ComponentCard>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: GAJI (REKAP KEHADIRAN & PENGGAJIAN RELAWAN)              */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "gaji" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setGajiSubTab("kehadiran")}
                className={`px-4 py-2 rounded-[7px] text-xs font-semibold border transition-colors ${
                  gajiSubTab === "kehadiran"
                    ? "bg-primary text-white border-primary"
                    : "bg-card text-foreground border-border hover:bg-lightprimary hover:text-primary"
                }`}
              >
                Rekap Kehadiran
              </button>
              <button
                type="button"
                onClick={() => setGajiSubTab("penggajian")}
                className={`px-4 py-2 rounded-[7px] text-xs font-semibold border transition-colors ${
                  gajiSubTab === "penggajian"
                    ? "bg-primary text-white border-primary"
                    : "bg-card text-foreground border-border hover:bg-lightprimary hover:text-primary"
                }`}
              >
                Penggajian Relawan
              </button>
            </div>

            {gajiSubTab === "kehadiran" ? (
              <ComponentCard
                title="Daftar Log Kehadiran Relawan"
                desc="Pantau jam masuk/pulang atau lakukan Absen Masal untuk tanggal operasional."
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={attDate}
                      onChange={(e) => setAttDate(e.target.value)}
                      onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                      className="h-9 rounded-lg border border-border bg-muted px-3 text-xs font-semibold"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setAttDate(today)}
                    >
                      Reset
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      startIcon={<UserCheck className="w-4 h-4" />}
                      onClick={handleAbsenMasal}
                    >
                      Absen Masal
                    </Button>
                  </div>
                }
              >
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={attSearch}
                    onChange={(e) => setAttSearch(e.target.value)}
                    placeholder="Cari nama relawan..."
                    className="h-9 w-full pl-9 pr-3 rounded-lg border border-border bg-transparent text-xs outline-none focus:border-primary"
                  />
                </div>

                <div className="overflow-x-auto rounded-[7px] border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-muted-foreground">
                        <th className="px-4 py-3">Nama Relawan</th>
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Jam Masuk</th>
                        <th className="px-4 py-3">Jam Pulang</th>
                        <th className="px-4 py-3 text-center">Status</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {attendance
                        .filter((a) =>
                          !attSearch.trim()
                            ? true
                            : a.nama_relawan.toLowerCase().includes(attSearch.toLowerCase())
                        )
                        .map((a) => (
                          <tr key={a.id} className="hover:bg-lightprimary/40">
                            <td className="px-4 py-3 font-semibold text-foreground">
                              {a.nama_relawan}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {a.tanggal}
                            </td>
                            <td className="px-4 py-3 font-mono">{a.clock_in || "-"}</td>
                            <td className="px-4 py-3 font-mono">{a.clock_out || "-"}</td>
                            <td className="px-4 py-3 text-center">
                              <Badge color={a.status === "Hadir" ? "success" : "warning"}>
                                {a.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteAttendance(a.id)}
                                className="p-1.5 rounded-lg border border-border text-error-600 hover:bg-error-50"
                                title="Hapus"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      {attendance.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-gray-500">
                            Belum ada log kehadiran pada tanggal {attDate}. Klik{" "}
                            <strong>Absen Masal</strong> untuk mengisi otomatis.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </ComponentCard>
            ) : (
              <ComponentCard
                title="Penggajian Relawan"
                desc="Daftar upah, validasi gaji ke jurnal, dan pengaturan dana kesehatan periode."
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={payrollSlips.length === 0}
                      startIcon={<FileSpreadsheet className="w-4 h-4 text-success-600" />}
                      onClick={handleExportPayrollCsv}
                    >
                      Unduh Excel ERP
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={loading}
                      startIcon={<ClipboardCheck className="w-4 h-4" />}
                      onClick={handleGeneratePayroll}
                    >
                      Validasi Gaji
                    </Button>
                  </div>
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                  <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs font-semibold">
                    {[
                      { id: "upah", label: "Daftar Upah" },
                      { id: "validasi", label: "Cek List Validasi" },
                      { id: "kesehatan", label: "Dana Kesehatan" },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setPayrollSubTab(st.id as typeof payrollSubTab)}
                        className={`px-3 py-1.5 rounded-md transition-colors ${
                          payrollSubTab === st.id
                            ? "bg-primary text-white"
                            : "text-gray-500"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  {payrollSubTab !== "kesehatan" && (
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={payrollSearch}
                        onChange={(e) => setPayrollSearch(e.target.value)}
                        placeholder="Cari nama relawan..."
                        className="h-9 w-full pl-9 pr-3 rounded-lg border border-border bg-transparent text-xs outline-none focus:border-primary"
                      />
                    </div>
                  )}
                </div>

                {payrollSubTab === "kesehatan" ? (
                  <form onSubmit={handleSaveHealthFund} className="max-w-md space-y-4 py-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                      <HeartPulse className="w-4 h-4" />
                      <span>
                        Pengaturan Dana Kesehatan Periode:{" "}
                        {activePeriod ? activePeriod.name : "Belum dipilih"}
                      </span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                        Nominal Dana Kesehatan (Rp)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={healthFundInput}
                        onChange={(e) => setHealthFundOverride(Number(e.target.value))}
                        className="w-full rounded-lg border border-border bg-transparent px-3 py-2 text-sm font-mono font-bold outline-none focus:border-primary"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={savingHealthFund}
                    >
                      {savingHealthFund ? "Menyimpan..." : "Simpan Pengaturan"}
                    </Button>
                  </form>
                ) : (
                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-muted/60 border-b border-border text-[11px] font-bold uppercase text-muted-foreground">
                          <th className="px-4 py-3">Nama Relawan</th>
                          <th className="px-4 py-3">Posisi Kerja</th>
                          <th className="px-4 py-3 text-center">Total Kehadiran</th>
                          <th className="px-4 py-3 text-right">Tarif / Hari</th>
                          <th className="px-4 py-3 text-right">Total Gaji</th>
                          <th className="px-4 py-3 text-center">Status</th>
                          {payrollSubTab === "upah" && <th className="px-4 py-3 text-right">Aksi</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {payrollSlips
                          .filter((s) =>
                            payrollSubTab === "validasi" ? s.status !== "Draft" : true
                          )
                          .filter((s) =>
                            !payrollSearch.trim()
                              ? true
                              : s.nama_relawan.toLowerCase().includes(payrollSearch.toLowerCase())
                          )
                          .map((s) => (
                            <tr key={s.id} className="hover:bg-lightprimary/40">
                              <td className="px-4 py-3 font-semibold text-foreground">
                                {s.nama_relawan}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {s.jabatan}
                              </td>
                              <td className="px-4 py-3 text-center font-semibold">
                                {s.hari_hadir} hari
                              </td>
                              <td className="px-4 py-3 text-right font-mono">
                                {formatRupiah(s.tarif_harian)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-bold text-foreground">
                                {formatRupiah(s.total_insentif)}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <Badge color={s.status === "Draft" ? "warning" : "success"}>
                                  {s.status}
                                </Badge>
                              </td>
                              {payrollSubTab === "upah" && (
                                <td className="px-4 py-3 text-right">
                                  {s.status === "Draft" ? (
                                    <button
                                      type="button"
                                      onClick={() => handleValidateSlip(s)}
                                      className="px-2.5 py-1 rounded-lg bg-primary hover:bg-primaryemphasis text-white text-[11px] font-semibold"
                                    >
                                      Sahkan
                                    </button>
                                  ) : (
                                    <span className="text-[11px] text-success-600 font-semibold">
                                      Tervalidasi
                                    </span>
                                  )}
                                </td>
                              )}
                            </tr>
                          ))}
                        {payrollSlips.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-gray-500">
                              Belum ada data slip gaji. Klik <strong>Validasi Gaji</strong> untuk menghitung otomatis dari absensi.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </ComponentCard>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: LAPORAN BIAYA OPERASIONAL PERIODE                        */}
        {/* ════════════════════════════════════════════════════════════════ */}
        {mainTab === "laporan" && (
          <div className="space-y-5">
            <ComponentCard
              title="Laporan Biaya Operasional Periode"
              desc="Rekapitulasi belanja barang operasional dan honorarium relawan siap cetak."
              actions={
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    startIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
                    onClick={loadAll}
                  >
                    Refresh
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    startIcon={<Printer className="w-4 h-4" />}
                    onClick={() => window.print()}
                  >
                    Unduh PDF / Cetak
                  </Button>
                </div>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                    Periode
                  </label>
                  <select
                    value={reportPeriodId}
                    onChange={(e) => {
                      const pid = e.target.value;
                      setReportPeriodIdOverride(pid);
                      const found = periods.find((p) => p.id === pid);
                      if (found) {
                        if (found.start_date) setReportStartOverride(found.start_date.split("T")[0]);
                        if (found.end_date) setReportEndOverride(found.end_date.split("T")[0]);
                      }
                    }}
                    className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                  >
                    <option value="">Semua Periode</option>
                    {periods.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1">
                    Jenis Pengeluaran
                  </label>
                  <select
                    value={reportJenis}
                    onChange={(e) => setReportJenis(e.target.value as typeof reportJenis)}
                    className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                  >
                    <option value="all">Semua Jenis</option>
                    <option value="barang">Belanja Barang &amp; Jasa</option>
                    <option value="gaji">Honorarium / Gaji Relawan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Tgl Mulai
                  </label>
                  <input
                    type="date"
                    value={reportStart}
                    onChange={(e) => setReportStartOverride(e.target.value)}
                    className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-muted-foreground uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> Tgl Selesai
                  </label>
                  <input
                    type="date"
                    value={reportEnd}
                    onChange={(e) => setReportEndOverride(e.target.value)}
                    className="w-full h-9 rounded-lg border border-border bg-transparent px-3 text-xs outline-none"
                  />
                </div>
              </div>

              {/* 3 SUMMARY CARDS */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="rounded-[7px] border border-border bg-muted/40 p-4">
                  <span className="text-[11px] font-semibold text-muted-foreground block">
                    Belanja Barang &amp; Jasa Operasional
                  </span>
                  <span className="text-lg font-bold text-foreground font-mono mt-1 block">
                    {formatRupiah(reportSummary.barang)}
                  </span>
                </div>
                <div className="rounded-[7px] border border-border bg-muted/40 p-4">
                  <span className="text-[11px] font-semibold text-muted-foreground block">
                    Honorarium / Gaji Relawan
                  </span>
                  <span className="text-lg font-bold text-foreground font-mono mt-1 block">
                    {formatRupiah(reportSummary.gaji)}
                  </span>
                </div>
                <div className="rounded-[7px] border border-brand-200 dark:border-primary/30 bg-brand-50/60 dark:bg-primary/10 p-4">
                  <span className="text-[11px] font-semibold text-primary flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5" />
                    Total Biaya Operasional (1 Periode)
                  </span>
                  <span className="text-lg font-bold text-brand-800 dark:text-white font-mono mt-1 block">
                    {formatRupiah(reportSummary.total)}
                  </span>
                </div>
              </div>
            </ComponentCard>
          </div>
        )}
      </div>

      {/* PRINTABLE OFFICIAL REPORT PREVIEW (SHOWN IN TAB LAPORAN) */}
      {mainTab === "laporan" && (
        <div className="rounded-[7px] border border-border bg-gray-100/70 dark:bg-gray-900/40 p-3 sm:p-6 print:border-none print:bg-transparent print:p-0">
          <div className="print-only-document mx-auto max-w-[920px] bg-white text-slate-900 rounded-[7px] p-8 md:p-10 shadow-sm border border-gray-200 overflow-x-auto print:max-w-none print:shadow-none print:border-none print:p-0">
            <div className="text-center mb-6 font-serif">
              <h1 className="text-base md:text-lg font-bold text-black uppercase">
                LAPORAN BIAYA OPERASIONAL PERIODE
              </h1>
              <h2 className="text-sm md:text-base font-bold text-black mt-0.5">
                SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) {cleanSppgName}
              </h2>
              {activeSppg?.yayasan_name && (
                <p className="text-xs md:text-sm font-bold text-black mt-0.5">
                  {activeSppg.yayasan_name}
                </p>
              )}
              {locationLine && (
                <p className="text-xs font-bold text-black uppercase mt-0.5">{locationLine}</p>
              )}
              <p className="text-xs text-slate-600 font-sans mt-1">
                Periode: {reportStart} s/d {reportEnd}
              </p>
            </div>

            <table className="w-full border-collapse border border-black text-xs text-black">
              <thead>
                <tr className="bg-slate-100 font-bold text-center">
                  <th className="border border-black px-2 py-2 w-10">No</th>
                  <th className="border border-black px-2 py-2 w-24">Tanggal</th>
                  <th className="border border-black px-3 py-2 text-left">Uraian</th>
                  <th className="border border-black px-2 py-2 w-16">Volume</th>
                  <th className="border border-black px-2 py-2 w-20">Satuan</th>
                  <th className="border border-black px-2 py-2 w-28 text-right">Harga Satuan (Rp)</th>
                  <th className="border border-black px-2 py-2 w-32 text-right">Total (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {reportRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="border border-black py-8 text-center text-slate-500">
                      Belum ada transaksi operasional disahkan pada rentang tanggal ini.
                    </td>
                  </tr>
                ) : (
                  reportRows.map((r, i) => (
                    <tr key={i}>
                      <td className="border border-black px-2 py-2 text-center">{i + 1}</td>
                      <td className="border border-black px-2 py-2 text-center whitespace-nowrap">
                        {r.tanggal}
                      </td>
                      <td className="border border-black px-3 py-2">{r.uraian}</td>
                      <td className="border border-black px-2 py-2 text-center">{r.volume}</td>
                      <td className="border border-black px-2 py-2 text-center">{r.satuan}</td>
                      <td className="border border-black px-2 py-2 text-right font-mono">
                        {Math.round(r.harga_satuan).toLocaleString("id-ID")}
                      </td>
                      <td className="border border-black px-2 py-2 text-right font-mono font-semibold">
                        {Math.round(r.total).toLocaleString("id-ID")}
                      </td>
                    </tr>
                  ))
                )}
                <tr className="bg-slate-50 font-bold">
                  <td colSpan={6} className="border border-black px-3 py-2 text-right">
                    TOTAL BIAYA OPERASIONAL
                  </td>
                  <td className="border border-black px-2 py-2 text-right font-mono">
                    {formatRupiah(reportSummary.total)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="mt-10 grid grid-cols-2 gap-8 text-center font-serif text-xs text-black print:break-inside-avoid">
              <div>
                <p className="mb-14">Kepala SPPG</p>
                <p className="font-bold border-b border-black inline-block px-4 pb-0.5 min-w-[180px]">
                  {activeSppg?.kepala_sppg || "................................"}
                </p>
              </div>
              <div>
                <p className="mb-14">Pengawas Keuangan / Akuntan</p>
                <p className="font-bold border-b border-black inline-block px-4 pb-0.5 min-w-[180px]">
                  {activeSppg?.akuntan || "................................"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
