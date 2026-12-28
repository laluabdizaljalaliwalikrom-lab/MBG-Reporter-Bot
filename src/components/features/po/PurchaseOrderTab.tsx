"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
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
  Edit,
  Sparkles,
  ArrowLeft,
  ClipboardCheck,
  X,
} from "lucide-react";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import PurchaseOrderPreview from "./PurchaseOrderPreview";
import PurchaseOrderReceiptPreview from "./PurchaseOrderReceiptPreview";
import PurchaseOrderPDF, { PurchaseOrderReceiptPDF } from "./PurchaseOrderPDF";
import { pdf } from "@react-pdf/renderer";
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

  const fetchOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const res = await fetch("/api/purchase-orders");
      const json = await res.json();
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
      await fetchOrders();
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
      await fetchOrders();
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
    <div className="space-y-4">
      <PageBreadcrumb pageTitle="Preorder Bahan (PO)" />

      {/* Compact Pastel KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] bg-lightprimary px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-primary">Total Nota PO</p>
            <h4 className="text-lg font-semibold text-primary mt-0.5">{periodOrders.length}</h4>
          </div>
          <ClipboardCheck className="w-5 h-5 text-primary opacity-75" />
        </div>
        <div className="rounded-[7px] bg-lightsecondary px-4 py-3 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-secondary">Total Belanja</p>
            <h4 className="text-base font-semibold text-secondary mt-0.5 truncate">
              {formatRupiah(totalNilaiOrders)}
            </h4>
          </div>
          <Sparkles className="w-5 h-5 text-secondary opacity-75 shrink-0" />
        </div>
        <div className="rounded-[7px] bg-lightsuccess px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-success">Ordered / Diterima</p>
            <h4 className="text-lg font-semibold text-success mt-0.5">
              {periodOrders.filter((p) => p.status === "ORDERED" || p.status === "RECEIVED").length}
            </h4>
          </div>
          <Printer className="w-5 h-5 text-success opacity-75" />
        </div>
        <div className="rounded-[7px] bg-lightwarning px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-warning">Draft PO</p>
            <h4 className="text-lg font-semibold text-warning mt-0.5">
              {periodOrders.filter((p) => !p.status || p.status === "DRAFT").length}
            </h4>
          </div>
          <Edit className="w-5 h-5 text-warning opacity-75" />
        </div>
      </div>

      {/* Unified Toolbar & Navigation */}
      <div className="rounded-[7px] border border-border bg-card px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-md bg-muted p-1">
          <button
            type="button"
            onClick={() => setActiveView("list")}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              activeView === "list"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Daftar PO ({periodOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView("editor")}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              activeView === "editor"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {editingPoId ? "Edit PO" : "Buat PO Baru"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activePeriod && (
            <span className="hidden sm:inline-flex items-center rounded-md bg-lightprimary px-2.5 py-1 text-[11px] font-medium text-primary">
              {activePeriod.name}
            </span>
          )}
          {activeView === "list" ? (
            <Button variant="primary" size="sm" startIcon={<Plus size={14} />} onClick={handleOpenNewPo}>
              Buat PO Baru
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" startIcon={<ClipboardCheck size={14} />} onClick={() => setShowReceiptModal(true)}>
                Form Penerimaan
              </Button>
              <Button variant="outline" size="sm" startIcon={<Eye size={14} />} onClick={() => setShowPreviewModal(true)}>
                Pratinjau Nota
              </Button>
              <Button
                variant="primary"
                size="sm"
                startIcon={<Save size={14} />}
                disabled={isSavingPo}
                onClick={() => handleSavePO()}
              >
                {isSavingPo ? "Menyimpan..." : "Simpan PO"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* ─── VIEW 1: DAFTAR PO ──────────────────────────────────────────────── */}
      {activeView === "list" && (
        <ComponentCard
          title="Daftar Nota Pesanan (Purchase Order)"
          desc="Kelola seluruh PO bahan baku SPPG"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchPoQuery}
                  onChange={(e) => setSearchPoQuery(e.target.value)}
                  placeholder="Cari nomor PO / supplier..."
                  className="pl-8 pr-3 py-1.5 rounded-lg border border-border text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-border text-xs"
              >
                <option value="ALL">Semua Status</option>
                <option value="DRAFT">DRAFT</option>
                <option value="ORDERED">ORDERED</option>
                <option value="RECEIVED">RECEIVED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
              <Button variant="outline" size="sm" onClick={fetchOrders}>
                <RefreshCw size={13} className={loadingOrders ? "animate-spin" : ""} />
              </Button>
            </div>
          }
        >
          <div className="overflow-hidden rounded-[7px] border border-border">
            <div className="max-w-full overflow-x-auto">
              <Table className="text-xs text-left">
                <TableHeader className="border-b border-border bg-muted/40">
                  <TableRow>
                    <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground">Nomor PO</TableCell>
                    <TableCell isHeader className="px-3 py-2.5 text-xs font-semibold text-foreground">Tanggal</TableCell>
                    <TableCell isHeader className="px-3 py-2.5 text-xs font-semibold text-foreground">Supplier</TableCell>
                    <TableCell isHeader className="px-3 py-2.5 text-xs font-semibold text-foreground text-right">Item</TableCell>
                    <TableCell isHeader className="px-3 py-2.5 text-xs font-semibold text-foreground text-right">Total Nilai</TableCell>
                    <TableCell isHeader className="px-3 py-2.5 text-xs font-semibold text-foreground text-center">Status</TableCell>
                    <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground text-right">Aksi</TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border">
                  {filteredOrders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        Belum ada Nota Pesanan. Klik &quot;Buat PO Baru&quot; atau tarik dari Menu Planner.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredOrders.map((po) => (
                      <TableRow key={po.id} className="hover:bg-lightprimary/40 transition-colors">
                        <TableCell className="px-4 py-3 font-semibold text-foreground">{po.nomor_po}</TableCell>
                        <TableCell className="px-3 py-3 font-mono text-muted-foreground">{po.tanggal_po}</TableCell>
                        <TableCell className="px-3 py-3 font-medium text-foreground">{po.kepada}</TableCell>
                        <TableCell className="px-3 py-3 text-right font-mono">{po.items?.length || 0}</TableCell>
                        <TableCell className="px-3 py-3 text-right font-semibold font-mono text-foreground">{formatRupiah(po.total || 0)}</TableCell>
                        <TableCell className="px-3 py-3 text-center">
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
                              className="flex h-7 w-7 items-center justify-center rounded-md bg-lightprimary text-primary hover:bg-primary hover:text-white transition-colors"
                            >
                              <Edit size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleEditPo(po);
                                setShowPreviewModal(true);
                              }}
                              title="Cetak Nota PO"
                              className="flex h-7 w-7 items-center justify-center rounded-md bg-lightsuccess text-success hover:bg-success hover:text-white transition-colors"
                            >
                              <Printer size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleEditPo(po);
                                setShowReceiptModal(true);
                              }}
                              title="Cetak Form Penerimaan (LPBP)"
                              className="flex h-7 w-7 items-center justify-center rounded-md bg-lightwarning text-warning hover:bg-warning hover:text-white transition-colors"
                            >
                              <ClipboardCheck size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => po.id && handleDeletePO(po.id)}
                              title="Hapus PO"
                              className="flex h-7 w-7 items-center justify-center rounded-md bg-lighterror text-error hover:bg-error hover:text-white transition-colors"
                            >
                              <Trash2 size={13} />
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
        </ComponentCard>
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
