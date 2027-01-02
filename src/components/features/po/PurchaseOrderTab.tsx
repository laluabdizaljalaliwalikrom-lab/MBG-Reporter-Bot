"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Icon } from "@iconify/react";
import {
  Plus,
  Trash2,
  Printer,
  Download,
  Save,
  RefreshCw,
  Search,
  ShoppingCart,
  Eye,
  ChevronDown,
  Sparkles,
  ArrowLeft,
  ClipboardCheck,
  X,
} from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import { fetchCachedJson, invalidateCache } from "@/lib/client-cache";
import PurchaseOrderPreview from "./PurchaseOrderPreview";
import PurchaseOrderReceiptPreview from "./PurchaseOrderReceiptPreview";
import type { PurchaseOrder, POItem } from "@/types/po";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";
import { HARGA_BAHAN, formatRupiah, ANGGARAN_BAHAN_BAKU, SATUAN_BAHAN_BAKU } from "@/lib/mbg-standards";

interface PurchaseOrderTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
  initialMenuId?: string | null;
  onClearInitialMenuId?: () => void;
}

interface MenuVariantRaw {
  komposisi?: Array<{
    bahan?: string;
    jumlah_total?: number;
    jumlah_per_porsi?: number;
    satuan?: string;
    harga_satuan?: number;
    supplier?: string;
  }>;
  sama_dengan?: string | null;
}

interface MenuListItem {
  id: string;
  nama_menu: string;
  tanggal?: string | null;
  sppg_id?: string | null;
  period_id?: string | null;
  menu_data?: Record<string, MenuVariantRaw | undefined>;
}

interface SupplierOption {
  id: string;
  nama: string;
}

function formatTanggalIndo(dateStr: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  const mi = parseInt(m, 10) - 1;
  return `${parseInt(d, 10)} ${monthNames[mi] || ""} ${y}`;
}

function formatTglDdmmyyyy(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

function shiftDate(dateStr: string, days: number): string {
  if (!dateStr) return "";
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function formatDropDisplay(dateStr: string, jam = "16:00"): string {
  if (!dateStr) return `Drop Pukul ${jam} WITA`;
  try {
    const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
    const hari = d.toLocaleDateString("id-ID", { weekday: "long" });
    return `Drop ${hari}, ${formatTanggalIndo(dateStr.slice(0, 10))}, Pukul ${jam} WITA`;
  } catch {
    return `Drop ${dateStr}, Pukul ${jam} WITA`;
  }
}

const COMMON_UNITS = [...SATUAN_BAHAN_BAKU];

const STATUS_BADGE: Record<string, "warning" | "info" | "success" | "error"> = {
  DRAFT: "warning",
  ORDERED: "info",
  RECEIVED: "success",
  CANCELLED: "error",
};

export default function PurchaseOrderTab({
  sppgList,
  showToast,
  initialMenuId,
  onClearInitialMenuId,
}: PurchaseOrderTabProps) {
  const { activePeriod } = usePeriod();
  const [activeView, setActiveView] = useState<"list" | "editor">("list");
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);
  const [showKopDetails, setShowKopDetails] = useState<boolean>(false);

  // Saved POs & Filters
  const [savedOrders, setSavedOrders] = useState<PurchaseOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState<boolean>(false);
  const [searchPoQuery, setSearchPoQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Menus & Suppliers
  const [menus, setMenus] = useState<MenuListItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [selectedMenuId, setSelectedMenuId] = useState<string>("");

  const activeSppg = sppgList[0] || null;

  // PO Form State (auto-filled from activeSppg)
  const [editingPoId, setEditingPoId] = useState<string | null>(null);
  const [nomorPo, setNomorPo] = useState<string>(() => {
    const now = new Date();
    return `001/NP-BGN/SPPG/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
  });
  const [idSppg, setIdSppg] = useState<string>(activeSppg?.sppg_code || "W6Q4BIYZ");
  const [namaYayasan, setNamaYayasan] = useState<string>(activeSppg?.yayasan_name || "YAYASAN GERAKAN ARAH BERSAMA");
  const [alamatSppg, setAlamatSppg] = useState<string>(
    activeSppg?.address_street
      ? `${activeSppg.address_street}, ${activeSppg.address_district || ""}, ${activeSppg.address_city || ""}, ${activeSppg.address_province || ""} - ${activeSppg.address_postal_code || ""}`
      : "JL. HAJI SINARAH IBRAHIM, SIKUR, LOMBOK TIMUR, NTB - 83662"
  );
  const [kepada, setKepada] = useState<string>("Ud Bintang Rinjani");
  const [alamatTujuan, setAlamatTujuan] = useState<string>("Ditempat");
  const [tanggalPo, setTanggalPo] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [dropDate, setDropDate] = useState<string>(() => shiftDate(new Date().toISOString().split("T")[0], -1));
  const [dropJam, setDropJam] = useState<string>("16:00");
  const [waktuDrop, setWaktuDrop] = useState<string>(() =>
    formatDropDisplay(shiftDate(new Date().toISOString().split("T")[0], -1), "16:00")
  );
  const [kotaTanggal, setKotaTanggal] = useState<string>(() => `Lombok Timur, ${formatTanggalIndo(new Date().toISOString().split("T")[0])}`);
  const [jabatanPenandatangan, setJabatanPenandatangan] = useState<string>("Perwakilan Yayasan / Pemilik Fasilitas");
  const [namaPenandatangan, setNamaPenandatangan] = useState<string>(activeSppg?.yayasan_leader || "Zulpakarudin, S.H");
  const [statusPo, setStatusPo] = useState<"DRAFT" | "ORDERED" | "RECEIVED" | "CANCELLED">("DRAFT");
  const [catatanPo, setCatatanPo] = useState<string>("");
  const [items, setItems] = useState<POItem[]>([]);

  const [isPdfGenerating, setIsPdfGenerating] = useState<boolean>(false);
  const [isSavingPo, setIsSavingPo] = useState<boolean>(false);

  const totalBiaya = useMemo(
    () => items.reduce((acc, curr) => acc + (Number(curr.jumlah) || 0), 0),
    [items]
  );

  // Hitung Pagu BGN SPPG
  const portionMetrics = useMemo(() => {
    const pKecil = (Number(activeSppg?.porsi_kecil) || 0) + (Number(activeSppg?.balita) || 0);
    const pBesar = (Number(activeSppg?.porsi_besar) || 0) + (Number(activeSppg?.bumil) || 0) + (Number(activeSppg?.busui) || 0);
    const totalPorsi = pKecil + pBesar;
    const paguHarian =
      pKecil * ANGGARAN_BAHAN_BAKU.porsi_kecil +
      pBesar * ANGGARAN_BAHAN_BAKU.porsi_besar;
    const selisih = paguHarian - totalBiaya;
    return {
      pKecil,
      pBesar,
      totalPorsi,
      paguHarian,
      selisih,
      isOverBudget: paguHarian > 0 && totalBiaya > paguHarian,
    };
  }, [activeSppg, totalBiaya]);

  const currentPo: PurchaseOrder = useMemo(
    () => ({
      id: editingPoId || undefined,
      nomor_po: nomorPo,
      sppg_nama: activeSppg?.nama_sppg || "Lombok Timur Sikur Sikur 2",
      id_sppg: idSppg,
      period_id: activePeriod?.id || null,
      nama_yayasan: namaYayasan,
      alamat_sppg: alamatSppg,
      kepada: kepada || "Tanpa Supplier",
      alamat_tujuan: alamatTujuan || "Ditempat",
      waktu_drop: waktuDrop,
      tanggal_po: tanggalPo,
      items,
      total: totalBiaya,
      kota_tanggal: kotaTanggal,
      jabatan_penandatangan: jabatanPenandatangan,
      nama_penandatangan: namaPenandatangan,
      status: statusPo,
      catatan: catatanPo || undefined,
    }),
    [
      editingPoId,
      nomorPo,
      activeSppg?.nama_sppg,
      idSppg,
      activePeriod?.id,
      namaYayasan,
      alamatSppg,
      kepada,
      alamatTujuan,
      waktuDrop,
      tanggalPo,
      items,
      totalBiaya,
      kotaTanggal,
      jabatanPenandatangan,
      namaPenandatangan,
      statusPo,
      catatanPo,
    ]
  );

  const fetchOrders = useCallback(async (force = false) => {
    setLoadingOrders(true);
    try {
      if (force) invalidateCache("/api/purchase-orders");
      const json = await fetchCachedJson<{ status?: string; data?: PurchaseOrder[] }>(
        "/api/purchase-orders",
        { force }
      );
      if (json.status === "success") {
        setSavedOrders(json.data || []);
      }
    } catch {
      showToast("Gagal memuat daftar Purchase Order.", "error");
    } finally {
      setLoadingOrders(false);
    }
  }, [showToast]);

  const fetchMenusAndSuppliers = useCallback(async () => {
    try {
      const [mRes, sRes] = await Promise.all([
        fetch("/api/menus").then((r) => r.json()),
        fetch("/api/sistem/suppliers").then((r) => r.json()),
      ]);
      if (mRes.status === "success") {
        setMenus((mRes.data || []).filter((m: MenuListItem & { is_template?: boolean }) => !m.is_template));
      }
      if (sRes.status === "success") {
        setSuppliers(sRes.data || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchOrders();
      void fetchMenusAndSuppliers();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchOrders, fetchMenusAndSuppliers]);

  // Generate PO Items from Menu Planner
  const handleGenerateFromMenu = useCallback(
    (menuId: string) => {
      setSelectedMenuId(menuId);
      if (!menuId) return;
      const chosenMenu = menus.find((m) => m.id === menuId);
      if (!chosenMenu || !chosenMenu.menu_data) return;

      const md = chosenMenu.menu_data;
      const variants = [
        { key: "porsi_besar", data: md.porsi_besar, count: portionMetrics.pBesar },
        { key: "porsi_kecil", data: md.porsi_kecil, count: portionMetrics.pKecil },
      ];

      const aggMap = new Map<string, { nama: string; totalGram: number; unit: string; harga?: number; supplier?: string }>();

      variants.forEach((v) => {
        if (!v.data?.komposisi || !Array.isArray(v.data.komposisi)) return;
        if (v.key !== "porsi_besar" && v.data.sama_dengan != null) return;

        v.data.komposisi.forEach((item) => {
          if (!item.bahan) return;
          const rawName = String(item.bahan).trim();
          const normKey = rawName.toLowerCase();
          const unit = String(item.satuan || "KG").trim().toUpperCase();
          const isWeightOrVol = unit === "KG" || unit === "LTR" || unit === "LITER" || unit === "L";
          const isSmallGram = unit === "GRAM" || unit === "G" || unit === "GR" || unit === "ML";

          let totalGramsThis = 0;
          if (item.jumlah_total != null && Number(item.jumlah_total) > 0) {
            const tot = Number(item.jumlah_total);
            totalGramsThis = isWeightOrVol ? tot * 1000 : tot;
          } else {
            const perPorsi = Number(item.jumlah_per_porsi) || 0;
            totalGramsThis = isWeightOrVol ? perPorsi * 1000 * v.count : perPorsi * v.count;
          }

          const mappedUnit = isSmallGram ? "KG" : unit;
          const existing = aggMap.get(normKey);
          const itemPrice = Number(item.harga_satuan) || 0;
          const itemSupplier = String(item.supplier || "").trim();
          if (existing) {
            existing.totalGram += totalGramsThis;
            if (!existing.harga && itemPrice > 0) existing.harga = itemPrice;
            if (!existing.supplier && itemSupplier) existing.supplier = itemSupplier;
          } else {
            aggMap.set(normKey, {
              nama: rawName,
              totalGram: totalGramsThis,
              unit: mappedUnit,
              harga: itemPrice,
              supplier: itemSupplier,
            });
          }
        });
      });

      const menuDateStr = chosenMenu.tanggal ? chosenMenu.tanggal.slice(0, 10) : "";
      if (menuDateStr) {
        const hMinus1 = shiftDate(menuDateStr, -1);
        setTanggalPo(menuDateStr);
        setDropDate(hMinus1);
        setWaktuDrop(formatDropDisplay(hMinus1, dropJam));
        setKotaTanggal(`Lombok Timur, ${formatTanggalIndo(menuDateStr)}`);
      }
      const targetDateFormatted = menuDateStr ? formatTglDdmmyyyy(menuDateStr) : formatTglDdmmyyyy(tanggalPo);
      const generatedItems: POItem[] = [];
      let noCounter = 1;
      let firstSupplier = "";

      aggMap.forEach((val) => {
        if (!firstSupplier && val.supplier) firstSupplier = val.supplier;
        const isDividedBy1000 = val.unit === "KG" || val.unit === "LTR" || val.unit === "LITER";
        const finalBanyaknya = isDividedBy1000
          ? Math.max(1, Math.round(val.totalGram / 1000))
          : Math.max(1, Math.round(val.totalGram));

        let estimatedPrice = 25000;
        if (val.harga && val.harga > 0) {
          estimatedPrice = val.harga;
        } else {
          const matched = HARGA_BAHAN.find((hb) => hb.kunci.some((k) => val.nama.toLowerCase().includes(k)));
          if (matched) estimatedPrice = matched.harga;
        }

        generatedItems.push({
          no: noCounter++,
          tanggal: targetDateFormatted,
          uraian: val.nama,
          banyaknya: finalBanyaknya,
          satuan: val.unit,
          harga_satuan: estimatedPrice,
          jumlah: finalBanyaknya * estimatedPrice,
        });
      });

      if (firstSupplier && (!kepada.trim() || kepada === "Tanpa Supplier")) {
        setKepada(firstSupplier);
      }

      setJabatanPenandatangan("Perwakilan Yayasan / Pemilik Fasilitas");
      setNamaPenandatangan(activeSppg?.yayasan_leader || "Zulpakarudin, S.H");
      setItems(generatedItems);
      setActiveView("editor");
      showToast(`Berhasil menarik ${generatedItems.length} bahan dari menu "${chosenMenu.nama_menu}".`, "success");
    },
    [menus, portionMetrics.pBesar, portionMetrics.pKecil, tanggalPo, dropJam, kepada, activeSppg?.yayasan_leader, showToast]
  );

  // Auto-trigger from Menu Planner "Buat PO"
  useEffect(() => {
    if (initialMenuId && menus.length > 0) {
      const timer = setTimeout(() => {
        handleGenerateFromMenu(initialMenuId);
        onClearInitialMenuId?.();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [initialMenuId, menus, handleGenerateFromMenu, onClearInitialMenuId]);

  const handleOpenNewPo = () => {
    setEditingPoId(null);
    setSelectedMenuId("");
    setStatusPo("DRAFT");
    setCatatanPo("");
    setJabatanPenandatangan("Perwakilan Yayasan / Pemilik Fasilitas");
    setNamaPenandatangan(activeSppg?.yayasan_leader || "Zulpakarudin, S.H");
    setItems([
      {
        no: 1,
        tanggal: formatTglDdmmyyyy(tanggalPo),
        uraian: "",
        banyaknya: 1,
        satuan: "KG",
        harga_satuan: 0,
        jumlah: 0,
      },
    ]);
    setActiveView("editor");
  };

  const handleEditPo = (po: PurchaseOrder) => {
    setEditingPoId(po.id || null);
    setNomorPo(po.nomor_po || "");
    setIdSppg(po.id_sppg || activeSppg?.sppg_code || "W6Q4BIYZ");
    setNamaYayasan(po.nama_yayasan || activeSppg?.yayasan_name || "");
    setAlamatSppg(po.alamat_sppg || "");
    setKepada(po.kepada || "");
    setAlamatTujuan(po.alamat_tujuan || "Ditempat");
    setTanggalPo(po.tanggal_po || new Date().toISOString().split("T")[0]);
    setWaktuDrop(po.waktu_drop || "");
    setKotaTanggal(po.kota_tanggal || "");
    const isOldKepalaSppg =
      (po.jabatan_penandatangan || "").toLowerCase().includes("kepala sppg") ||
      (activeSppg?.kepala_sppg && po.nama_penandatangan === activeSppg.kepala_sppg);
    setJabatanPenandatangan(
      isOldKepalaSppg || !po.jabatan_penandatangan
        ? "Perwakilan Yayasan / Pemilik Fasilitas"
        : po.jabatan_penandatangan
    );
    setNamaPenandatangan(
      isOldKepalaSppg || !po.nama_penandatangan
        ? activeSppg?.yayasan_leader || "Zulpakarudin, S.H"
        : po.nama_penandatangan
    );
    setStatusPo(po.status || "DRAFT");
    setCatatanPo(po.catatan || "");
    setItems(Array.isArray(po.items) ? po.items : []);
    setActiveView("editor");
  };

  const handleItemChange = (index: number, field: keyof POItem, value: string | number) => {
    setItems((prev) =>
      prev.map((cur, i) => {
        if (i !== index) return cur;
        const updated = { ...cur, [field]: value };
        if (field === "banyaknya" || field === "harga_satuan") {
          updated.jumlah = (Number(updated.banyaknya) || 0) * (Number(updated.harga_satuan) || 0);
        }
        return updated;
      })
    );
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        no: prev.length + 1,
        tanggal: formatTglDdmmyyyy(tanggalPo),
        uraian: "",
        banyaknya: 1,
        satuan: "KG",
        harga_satuan: 0,
        jumlah: 0,
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index).map((it, idx) => ({ ...it, no: idx + 1 })));
  };

  const handleSavePO = async (overrideStatus?: "DRAFT" | "ORDERED" | "RECEIVED" | "CANCELLED") => {
    if (!nomorPo.trim()) {
      showToast("Nomor PO wajib diisi.", "error");
      return;
    }
    setIsSavingPo(true);
    try {
      const payload = { ...currentPo, status: overrideStatus || statusPo };
      const res = await fetch("/api/purchase-orders", {
        method: editingPoId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || json.status !== "success") {
        throw new Error(json.message || "Gagal menyimpan Purchase Order.");
      }
      if (overrideStatus) setStatusPo(overrideStatus);
      if (json.data?.id) setEditingPoId(json.data.id);
      showToast("Purchase Order berhasil disimpan!", "success");
      await fetchOrders(true);
      setActiveView("list");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan PO.", "error");
    } finally {
      setIsSavingPo(false);
    }
  };

  const handleDeletePO = async (id: string) => {
    if (!confirm("Hapus Nota Pesanan (PO) ini?")) return;
    try {
      const res = await fetch(`/api/purchase-orders?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || json.status !== "success") throw new Error(json.message);
      showToast("PO berhasil dihapus.", "success");
      await fetchOrders(true);
    } catch {
      showToast("Gagal menghapus PO.", "error");
    }
  };

  const handlePrintSheet = (elementId: string, docTitle: string) => {
    const source = document.getElementById(elementId);
    if (!source) {
      window.print();
      return;
    }
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const stylesHtml = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((el) => el.outerHTML)
      .join("\n");

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${docTitle}</title>
  ${stylesHtml}
  <style>
    @page { size: A4 portrait; margin: 0; }
    html, body { background: #ffffff !important; margin: 0 !important; padding: 0 !important; }
    #${elementId} {
      width: 210mm !important;
      max-width: 210mm !important;
      min-height: auto !important;
      height: auto !important;
      box-shadow: none !important;
      border: none !important;
      padding: 10mm 14mm !important;
      margin: 0 auto !important;
    }
    #${elementId} table { page-break-inside: auto; }
    #${elementId} thead { display: table-header-group; }
    #${elementId} tr { break-inside: avoid; page-break-inside: avoid; }
    #${elementId} .po-signature-block { break-inside: avoid; page-break-inside: avoid; }
  </style>
</head>
<body>
  ${source.outerHTML}
</body>
</html>`);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 1500);
    }, 350);
  };

  const handleDownloadPdf = async (isReceipt = false) => {
    setIsPdfGenerating(true);
    try {
      const [{ pdf }, { default: PurchaseOrderPDF, PurchaseOrderReceiptPDF }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./PurchaseOrderPDF"),
      ]);
      const docEl = isReceipt ? <PurchaseOrderReceiptPDF po={currentPo} /> : <PurchaseOrderPDF po={currentPo} />;
      const blob = await pdf(docEl).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const prefix = isReceipt ? "Form-Penerimaan" : "PO";
      a.download = `${prefix}-${nomorPo.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      showToast("Gagal membuat dokumen PDF.", "error");
    } finally {
      setIsPdfGenerating(false);
    }
  };

  const periodStart = activePeriod?.start_date?.slice(0, 10) || "";
  const periodEnd = activePeriod?.end_date?.slice(0, 10) || "";

  const periodMenus = useMemo(() => {
    if (!activePeriod) return menus;
    return menus.filter((m) => {
      if (m.period_id && m.period_id === activePeriod.id) return true;
      const tgl = (m.tanggal || "").slice(0, 10);
      if (tgl && periodStart && periodEnd) {
        return tgl >= periodStart && tgl <= periodEnd;
      }
      return false;
    });
  }, [menus, activePeriod, periodStart, periodEnd]);

  const periodOrders = useMemo(() => {
    if (!activePeriod) return savedOrders;
    return savedOrders.filter((o) => {
      if (o.period_id && o.period_id === activePeriod.id) return true;
      const tgl = (o.tanggal_po || "").slice(0, 10);
      if (!o.period_id && tgl && periodStart && periodEnd) {
        return tgl >= periodStart && tgl <= periodEnd;
      }
      return false;
    });
  }, [savedOrders, activePeriod, periodStart, periodEnd]);

  const filteredOrders = useMemo(() => {
    return periodOrders.filter((o) => {
      const matchStatus = statusFilter === "ALL" || o.status === statusFilter;
      const q = searchPoQuery.trim().toLowerCase();
      const matchQ =
        !q ||
        (o.nomor_po || "").toLowerCase().includes(q) ||
        (o.kepada || "").toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [periodOrders, statusFilter, searchPoQuery]);

  const totalNilaiOrders = useMemo(
    () => filteredOrders.reduce((s, o) => s + (Number(o.total) || 0), 0),
    [filteredOrders]
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Preorder Bahan (PO)
          </h2>
          {activePeriod && (
            <span className="inline-flex items-center rounded-full bg-lightprimary px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              {activePeriod.name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeView === "list" ? (
            <Button
              variant="primary"
              size="sm"
              startIcon={<Icon icon="solar:add-circle-linear" width={16} height={16} />}
              onClick={handleOpenNewPo}
              className="h-10 sm:h-9"
            >
              Buat PO Baru
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" startIcon={<ClipboardCheck size={14} />} onClick={() => setShowReceiptModal(true)} className="h-10 sm:h-9">
                Form Penerimaan
              </Button>
              <Button variant="outline" size="sm" startIcon={<Eye size={14} />} onClick={() => setShowPreviewModal(true)} className="h-10 sm:h-9">
                Pratinjau Nota
              </Button>
              <Button
                variant="primary"
                size="sm"
                startIcon={<Save size={14} />}
                disabled={isSavingPo}
                onClick={() => handleSavePO()}
                className="h-10 sm:h-9"
              >
                {isSavingPo ? "Menyimpan..." : "Simpan PO"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Nota PO</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
              <Icon icon="solar:clipboard-list-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">{periodOrders.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Periode aktif</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Nilai PO</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsecondary text-secondary shrink-0">
              <Icon icon="solar:wallet-money-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-base sm:text-lg font-bold tabular-nums text-foreground truncate">
              {formatRupiah(totalNilaiOrders)}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Sesuai filter aktif</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Ordered / Diterima</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
              <Icon icon="solar:check-circle-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-success">
              {periodOrders.filter((p) => p.status === "ORDERED" || p.status === "RECEIVED").length}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Sudah diproses</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Draft PO</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
              <Icon icon="solar:pen-2-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-warning">
              {periodOrders.filter((p) => !p.status || p.status === "DRAFT").length}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Menunggu finalisasi</p>
          </div>
        </div>
      </div>

      {/* CLEAN UNDERLINE TAB NAVIGATION */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveView("list")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            activeView === "list"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:list-linear" width={16} height={16} />
          <span>Daftar PO</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
              activeView === "list" ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {periodOrders.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView("editor")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            activeView === "editor"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:document-add-linear" width={16} height={16} />
          <span>{editingPoId ? "Edit PO" : "Editor PO Baru"}</span>
        </button>
      </div>

      {/* ─── VIEW 1: DAFTAR PO ──────────────────────────────────────────────── */}
      {activeView === "list" && (
        <div className="animate-ui-enter rounded-[7px] border border-border bg-card overflow-hidden">
          {/* Toolbar Filter Ringkas */}
          <div className="p-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchPoQuery}
                  onChange={(e) => setSearchPoQuery(e.target.value)}
                  placeholder="Cari nomor PO atau supplier..."
                  className="h-10 sm:h-9 w-full pl-9 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                />
              </div>

              {/* Status Filter Pills */}
              <div className="inline-flex flex-wrap rounded-[7px] bg-muted p-0.5 text-xs font-semibold">
                {[
                  { id: "ALL", label: "Semua" },
                  { id: "DRAFT", label: "Draft" },
                  { id: "ORDERED", label: "Ordered" },
                  { id: "RECEIVED", label: "Received" },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-3 py-1.5 rounded-[5px] transition-all duration-150 ${
                      statusFilter === st.id
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0">
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Menampilkan <strong className="text-foreground">{filteredOrders.length}</strong> nota
              </span>
              <button
                type="button"
                onClick={() => void fetchOrders(true)}
                title="Muat ulang daftar PO"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] border border-border bg-background text-muted-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.98]"
              >
                <RefreshCw size={14} className={loadingOrders ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          <div className="max-w-full overflow-x-auto">
            <Table className="text-xs text-left">
              <TableHeader className="border-b border-border bg-muted/50">
                <TableRow>
                  <TableCell isHeader className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Nomor PO &amp; Tanggal</TableCell>
                  <TableCell isHeader className="px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Supplier</TableCell>
                  <TableCell isHeader className="px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right">Item</TableCell>
                  <TableCell isHeader className="px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right">Total Nilai</TableCell>
                  <TableCell isHeader className="px-3.5 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-center">Status</TableCell>
                  <TableCell isHeader className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-right">Aksi</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border">
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                      Belum ada Nota Pesanan pada filter ini. Klik <strong>Buat PO Baru</strong> atau tarik dari Menu Planner.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((po) => (
                    <TableRow key={po.id} className="hover:bg-lightprimary/25 transition-colors">
                      <TableCell className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-foreground">{po.nomor_po}</p>
                        <p className="font-mono text-[11px] text-muted-foreground mt-0.5">{po.tanggal_po}</p>
                      </TableCell>
                      <TableCell className="px-3.5 py-3 font-medium text-foreground">{po.kepada}</TableCell>
                      <TableCell className="px-3.5 py-3 text-right tabular-nums text-muted-foreground">{po.items?.length || 0}</TableCell>
                      <TableCell className="px-3.5 py-3 text-right font-bold tabular-nums text-foreground whitespace-nowrap">{formatRupiah(po.total || 0)}</TableCell>
                      <TableCell className="px-3.5 py-3 text-center">
                        <Badge variant="solid" color={STATUS_BADGE[po.status || "DRAFT"] || "warning"} className="text-[11px] px-2.5 py-0.5">
                          {po.status || "DRAFT"}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditPo(po)}
                            title="Edit PO"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.96]"
                          >
                            <Icon icon="solar:pen-2-linear" width={16} height={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleEditPo(po);
                              setShowPreviewModal(true);
                            }}
                            title="Cetak Nota PO"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightsuccess hover:text-success transition-all duration-150 active:scale-[0.96]"
                          >
                            <Icon icon="solar:printer-linear" width={16} height={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleEditPo(po);
                              setShowReceiptModal(true);
                            }}
                            title="Cetak Form Penerimaan (LPBP)"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightwarning hover:text-warning transition-all duration-150 active:scale-[0.96]"
                          >
                            <Icon icon="solar:clipboard-check-linear" width={16} height={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => po.id && handleDeletePO(po.id)}
                            title="Hapus PO"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error transition-all duration-150 active:scale-[0.96]"
                          >
                            <Icon icon="solar:trash-bin-trash-linear" width={16} height={16} />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* ─── VIEW 2: FORM BUAT / EDIT PO (SIMPEL & USER FRIENDLY) ───────────── */}
      {activeView === "editor" && (
        <div className="space-y-5">
          {/* Card 1: Tarik Menu & Info Dokumen Inti */}
          <ComponentCard
            title="Informasi Nota Pesanan"
            desc="Tarik otomatis bahan dari Menu Planner atau isi manual"
            actions={
              <Button variant="outline" size="sm" startIcon={<ArrowLeft size={13} />} onClick={() => setActiveView("list")}>
                Kembali ke Daftar
              </Button>
            }
          >
            {/* Tarik dari Menu Planner */}
            <div className="rounded-[7px] bg-lightprimary p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <label className="text-[11px] font-bold text-primary flex items-center gap-1 mb-1">
                  <Sparkles size={12} /> Tarik Kebutuhan Bahan dari Menu Harian
                </label>
                <select
                  value={selectedMenuId}
                  onChange={(e) => handleGenerateFromMenu(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border text-xs font-semibold"
                >
                  <option value="">-- Pilih Menu Harian untuk Tarik Bahan --</option>
                  {periodMenus.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.tanggal ? `[${m.tanggal}] ` : ""}{m.nama_menu}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                variant="primary"
                size="sm"
                disabled={!selectedMenuId}
                startIcon={<ShoppingCart size={13} />}
                onClick={() => handleGenerateFromMenu(selectedMenuId)}
              >
                Tarik Bahan
              </Button>
            </div>

            {/* 5 Field Utama */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="font-semibold text-muted-foreground block mb-1">Nomor PO</label>
                <input
                  type="text"
                  value={nomorPo}
                  onChange={(e) => setNomorPo(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border font-bold"
                />
              </div>
              <div>
                <label className="font-semibold text-muted-foreground block mb-1">Tanggal PO / Menu</label>
                <input
                  type="date"
                  value={tanggalPo}
                  onChange={(e) => {
                    const nextTgl = e.target.value;
                    setTanggalPo(nextTgl);
                    setKotaTanggal(`Lombok Timur, ${formatTanggalIndo(nextTgl)}`);
                    const hMinus1 = shiftDate(nextTgl, -1);
                    setDropDate(hMinus1);
                    setWaktuDrop(formatDropDisplay(hMinus1, dropJam));
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-border"
                />
              </div>
              <div>
                <label className="font-semibold text-muted-foreground block mb-1">
                  Tanggal Drop (Maks H-1)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={dropDate}
                    onChange={(e) => {
                      const nextDrop = e.target.value;
                      setDropDate(nextDrop);
                      setWaktuDrop(formatDropDisplay(nextDrop, dropJam));
                    }}
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-border"
                  />
                  <input
                    type="time"
                    value={dropJam}
                    onChange={(e) => {
                      const nextJam = e.target.value || "16:00";
                      setDropJam(nextJam);
                      setWaktuDrop(formatDropDisplay(dropDate, nextJam));
                    }}
                    className="w-20 px-1.5 py-2 rounded-lg border border-border text-center"
                    title="Jam Drop / Kirim"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-muted-foreground block mb-1">Kepada (Supplier)</label>
                <select
                  value={kepada}
                  onChange={(e) => setKepada(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border font-semibold"
                >
                  <option value="">-- Pilih Supplier --</option>
                  {kepada && !suppliers.some((s) => s.nama === kepada) && (
                    <option value={kepada}>{kepada}</option>
                  )}
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.nama}>{s.nama}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-muted-foreground block mb-1">Status PO</label>
                <select
                  value={statusPo}
                  onChange={(e) => setStatusPo(e.target.value as typeof statusPo)}
                  className="w-full px-3 py-2 rounded-lg border border-border font-bold"
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="ORDERED">ORDERED</option>
                  <option value="RECEIVED">RECEIVED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
            </div>

            {/* Toggle Kop & Penanda Tangan */}
            <div>
              <button
                type="button"
                onClick={() => setShowKopDetails((v) => !v)}
                className="text-xs font-semibold text-primary flex items-center gap-1 hover:underline"
              >
                <span>{showKopDetails ? "Sembunyikan Detail Kop & Tanda Tangan" : "Sesuaikan Kop Surat, Waktu Drop & Tanda Tangan"}</span>
                <ChevronDown size={14} className={`transition-transform ${showKopDetails ? "rotate-180" : ""}`} />
              </button>

              {showKopDetails && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3 pt-3 border-t border-border text-xs">
                  <div>
                    <label className="font-semibold text-gray-500 block mb-1">Waktu Drop / Kirim</label>
                    <input type="text" value={waktuDrop} onChange={(e) => setWaktuDrop(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border" />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-500 block mb-1">Nama Yayasan</label>
                    <input type="text" value={namaYayasan} onChange={(e) => setNamaYayasan(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border" />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-500 block mb-1">Penanda Tangan</label>
                    <input type="text" value={namaPenandatangan} onChange={(e) => setNamaPenandatangan(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold text-gray-500 block mb-1">Alamat Kop SPPG</label>
                    <input type="text" value={alamatSppg} onChange={(e) => setAlamatSppg(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-border" />
                  </div>
                  <div>
                    <label className="font-semibold text-gray-500 block mb-1">Catatan PO</label>
                    <input type="text" value={catatanPo} onChange={(e) => setCatatanPo(e.target.value)} placeholder="Catatan tambahan..." className="w-full px-3 py-2 rounded-lg border border-border" />
                  </div>
                </div>
              )}
            </div>
          </ComponentCard>

          {/* Card 2: Tabel Item Belanja */}
          <ComponentCard
            title="Daftar Item Belanja Bahan Baku"
            desc={`${items.length} baris item`}
            actions={
              <Button variant="outline" size="sm" startIcon={<Plus size={13} />} onClick={handleAddItem}>
                Tambah Item
              </Button>
            }
          >
            <div className="overflow-hidden rounded-[7px] border border-border">
              <div className="max-w-full overflow-x-auto">
                <Table className="text-xs text-left">
                  <TableHeader className="border-b border-border bg-muted/40">
                    <TableRow>
                      <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 w-10">No</TableCell>
                      <TableCell isHeader className="px-3 py-3 font-medium text-gray-500">Uraian Bahan</TableCell>
                      <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 w-24">Qty</TableCell>
                      <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 w-28">Satuan</TableCell>
                      <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 w-32">Harga Satuan</TableCell>
                      <TableCell isHeader className="px-3 py-3 font-medium text-gray-500 text-right w-32">Jumlah</TableCell>
                      <TableCell isHeader className="px-3 py-3 w-10"> </TableCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                    {items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="px-4 py-8 text-center text-gray-400">
                          Belum ada item. Tarik dari Menu Harian di atas atau klik &quot;Tambah Item&quot;.
                        </TableCell>
                      </TableRow>
                    ) : (
                      items.map((item, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="px-3 py-2 font-mono text-gray-500">{idx + 1}</TableCell>
                          <TableCell className="px-3 py-2">
                            <input
                              type="text"
                              value={item.uraian}
                              onChange={(e) => handleItemChange(idx, "uraian", e.target.value)}
                              placeholder="Nama bahan..."
                              className="w-full px-2.5 py-1.5 rounded-lg border border-border font-medium"
                            />
                          </TableCell>
                          <TableCell className="px-3 py-2">
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={item.banyaknya}
                              onChange={(e) => handleItemChange(idx, "banyaknya", Number(e.target.value) || 0)}
                              className="w-full px-2 py-1.5 rounded-lg border border-border text-right font-bold"
                            />
                          </TableCell>
                          <TableCell className="px-3 py-2">
                            <select
                              value={item.satuan}
                              onChange={(e) => handleItemChange(idx, "satuan", e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-border"
                            >
                              {COMMON_UNITS.map((u) => (
                                <option key={u} value={u}>{u}</option>
                              ))}
                            </select>
                          </TableCell>
                          <TableCell className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              value={item.harga_satuan}
                              onChange={(e) => handleItemChange(idx, "harga_satuan", Number(e.target.value) || 0)}
                              className="w-full px-2 py-1.5 rounded-lg border border-border text-right font-bold"
                            />
                          </TableCell>
                          <TableCell className="px-3 py-2 text-right font-bold font-mono text-foreground">
                            {formatRupiah(item.jumlah)}
                          </TableCell>
                          <TableCell className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              className="p-1 text-gray-400 hover:text-red-500"
                            >
                              <Trash2 size={14} />
                            </button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Grand Total & Pengingat Pagu Harian */}
            <div
              className={`rounded-[7px] border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                portionMetrics.isOverBudget
                  ? "bg-lighterror border-error/30 text-error"
                  : "bg-lightsuccess border-success/30 text-success"
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Grand Total PO: <strong className="text-sm font-black">{formatRupiah(totalBiaya)}</strong>
                </span>
                <span>•</span>
                <span>
                  Pagu Harian ({portionMetrics.totalPorsi.toLocaleString("id-ID")} porsi):{" "}
                  <strong>{formatRupiah(portionMetrics.paguHarian)}</strong>
                </span>
              </div>
              <div className="font-bold">
                {portionMetrics.paguHarian <= 0
                  ? "Pagu mengikuti kapasitas SPPG."
                  : portionMetrics.isOverBudget
                    ? `OVER PAGU sebesar ${formatRupiah(Math.abs(portionMetrics.selisih))}!`
                    : `Memenuhi Pagu (Sisa ${formatRupiah(portionMetrics.selisih)})`}
              </div>
            </div>
          </ComponentCard>
        </div>
      )}

      {/* ─── MODAL: PRATINJAU & CETAK NOTA A4 ──────────────────────────────── */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-card rounded-[7px] border border-border max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">
                Pratinjau Nota Pesanan ({nomorPo})
              </h3>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" startIcon={<Printer size={13} />} onClick={() => handlePrintSheet("po-print-sheet", `Nota PO - ${nomorPo}`)}>
                  Cetak
                </Button>
                <Button variant="primary" size="sm" startIcon={<Download size={13} />} disabled={isPdfGenerating} onClick={() => handleDownloadPdf(false)}>
                  {isPdfGenerating ? "Mengunduh..." : "Download PDF"}
                </Button>
                <button type="button" onClick={() => setShowPreviewModal(false)} className="p-1.5 text-gray-500 hover:text-gray-800">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto bg-gray-100 dark:bg-gray-950">
              <PurchaseOrderPreview po={currentPo} />
            </div>
          </div>
        </div>
      )}
      {/* ─── MODAL: FORM PENERIMAAN BAHAN (LPBP) A4 ─────────────────────────── */}
      {showReceiptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-card rounded-[7px] border border-border max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">
                Formulir Penerimaan Bahan Makanan ({nomorPo})
              </h3>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" startIcon={<Printer size={13} />} onClick={() => handlePrintSheet("po-receipt-sheet", `Form Penerimaan - ${nomorPo}`)}>
                  Cetak Form
                </Button>
                <Button variant="primary" size="sm" startIcon={<Download size={13} />} disabled={isPdfGenerating} onClick={() => handleDownloadPdf(true)}>
                  {isPdfGenerating ? "Mengunduh..." : "Download PDF"}
                </Button>
                <button type="button" onClick={() => setShowReceiptModal(false)} className="p-1.5 text-gray-500 hover:text-gray-800 dark:hover:text-gray-200">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="p-4 overflow-y-auto bg-gray-100 dark:bg-gray-950">
              <PurchaseOrderReceiptPreview po={currentPo} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
