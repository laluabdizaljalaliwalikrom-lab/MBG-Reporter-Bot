"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Icon } from "@iconify/react";
import {
  Plus,
  Search,
  Trash2,
  Copy,
  Save,
  ShoppingCart,
  Bookmark,
  RefreshCw,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Wallet,
  SlidersHorizontal,
  ArrowLeftRight,
  CalendarOff,
  Calculator,
  X,
} from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import {
  ANGGARAN_BAHAN_BAKU,
  HARGA_BAHAN,
  KOMPONEN_WAJIB,
  SATUAN_BAHAN_BAKU,
  evaluasiVarian,
  formatRupiah,
  kategoriDariBahan,
  type KomponenKey,
} from "@/lib/mbg-standards";

// ─── Types ───────────────────────────────────────────────────────────────────

interface SppgData {
  id?: string;
  nama_sppg: string;
  porsi_kecil: number;
  porsi_besar: number;
  balita: number;
  bumil: number;
  busui: number;
  kepala_sppg: string;
  pengawas_gizi: string;
}

interface MasterBahanItem {
  id: number;
  kode: string;
  nama: string;
  satuan: string;
  kategori_aksis?: string;
  bdd: number;
  berat_standar: number;
  energi: number;
  protein: number;
  lemak: number;
  karbohidrat: number;
  serat: number;
}

interface Ingredient {
  bahan: string;
  kode_bahan?: string;
  jumlah_total?: number;
  qty_kecil?: number;
  qty_besar?: number;
  supplier?: string;
  harga_satuan?: number;
  jumlah_per_porsi: number;
  satuan: string;
  kategori?: string;
  bdd?: number;
  energi_100g?: number;
  protein_100g?: number;
  lemak_100g?: number;
  karbohidrat_100g?: number;
  serat_100g?: number;
}

interface NilaiGizi {
  energi: number;
  protein: number;
  lemak: number;
  karbohidrat: number;
  serat: number;
}

interface MenuVariant {
  nama_menu: string;
  komposisi: Ingredient[];
  resep: string;
  langkah_persiapan: string[];
  langkah_pengolahan: string[];
  langkah_penyajian: string[];
  nilai_gizi: NilaiGizi;
  jumlah_porsi: number;
  estimasi_biaya?: number;
}

interface MenuVariantWithRef extends MenuVariant {
  sama_dengan: string | null;
}

interface DapurOnlineMeta {
  makanan_pokok: string;
  lauk_pauk: string;
  sayur: string;
  buah: string;
  susu: string;
  portions_initialized: boolean;
}

interface MenuData {
  porsi_besar: MenuVariant;
  porsi_kecil: MenuVariantWithRef;
  pmt_balita?: MenuVariantWithRef;
  pmt_bumil?: MenuVariantWithRef;
  pmt_busui?: MenuVariantWithRef;
  dapur_online_meta?: DapurOnlineMeta;
}

interface SavedMenu {
  id: string;
  created_at: string;
  updated_at?: string;
  nama_menu: string;
  tanggal: string | null;
  sppg_id: string | null;
  period_id?: string | null;
  menu_data: MenuData;
  status: string;
  catatan: string | null;
  is_template: boolean;
  template_name: string | null;
  sppg_data?: {
    nama_sppg: string;
    porsi_besar: number;
    porsi_kecil: number;
    balita: number;
    bumil: number;
    busui: number;
  } | null;
}

interface HolidayItem {
  id: string;
  sppg_id?: string | null;
  period_id?: string | null;
  tanggal: string;
  keterangan: string;
}

interface PeriodMenuConfig {
  period_id: string;
  calories_kecil: number;
  protein_kecil: number;
  fat_kecil: number;
  carbohydrates_kecil: number;
  fiber_kecil: number;
  calories_besar: number;
  protein_besar: number;
  fat_besar: number;
  carbohydrates_besar: number;
  fiber_besar: number;
  price_portion_kecil: number;
  price_portion_besar: number;
  total_budget: number;
}

interface MBGMakerProps {
  sppgList: SppgData[];
  onNavigateToPo?: (menuId: string) => void;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const SATUAN_OPTIONS = [...SATUAN_BAHAN_BAKU];

const EMPTY_GIZI: NilaiGizi = { energi: 0, protein: 0, lemak: 0, karbohidrat: 0, serat: 0 };

const DEFAULT_PERIOD_CONFIG: PeriodMenuConfig = {
  period_id: "default",
  calories_kecil: 450,
  protein_kecil: 14,
  fat_kecil: 15,
  carbohydrates_kecil: 62,
  fiber_kecil: 5,
  calories_besar: 600,
  protein_besar: 20,
  fat_besar: 20,
  carbohydrates_besar: 85,
  fiber_besar: 7,
  price_portion_kecil: ANGGARAN_BAHAN_BAKU.porsi_kecil,
  price_portion_besar: ANGGARAN_BAHAN_BAKU.porsi_besar,
  total_budget: 0,
};

function createEmptyVariant(jumlahPorsi = 0): MenuVariant {
  return {
    nama_menu: "",
    komposisi: [],
    resep: "",
    langkah_persiapan: [],
    langkah_pengolahan: [],
    langkah_penyajian: [],
    nilai_gizi: { ...EMPTY_GIZI },
    jumlah_porsi: jumlahPorsi,
    estimasi_biaya: 0,
  };
}

function createEmptyMenuData(porsiBesar: number, porsiKecil: number): MenuData {
  return {
    porsi_besar: createEmptyVariant(porsiBesar),
    porsi_kecil: { ...createEmptyVariant(porsiKecil), sama_dengan: null },
    dapur_online_meta: {
      makanan_pokok: "",
      lauk_pauk: "",
      sayur: "",
      buah: "",
      susu: "",
      portions_initialized: true,
    },
  };
}

function toGrams(qty: number, satuan: string): number {
  const u = (satuan || "KG").trim().toLowerCase();
  if (u === "kg" || u === "kilogram" || u === "liter" || u === "ltr" || u === "l") return qty * 1000;
  if (u === "ons") return qty * 100;
  if (u === "gram" || u === "g" || u === "gr" || u === "ml") return qty;
  if (u === "butir") return qty * 55;
  if (u === "buah") return qty * 100;
  return qty * 100;
}

function hitungTakaranPerPorsi(totalQty: number, satuan: string, totalPorsi: number): number {
  if (totalPorsi <= 0 || totalQty <= 0) return 0;
  return Math.round((toGrams(totalQty, satuan) / totalPorsi) * 10) / 10;
}

function hitungGiziDariKomposisi(komposisi: Ingredient[], jumlahPorsi: number): NilaiGizi {
  if (jumlahPorsi <= 0 || !komposisi.length) return { ...EMPTY_GIZI };
  let energi = 0;
  let protein = 0;
  let lemak = 0;
  let karbohidrat = 0;
  let serat = 0;
  let hasNutritionData = false;

  for (const ing of komposisi) {
    const qty = Number(ing.jumlah_total || 0);
    if (qty <= 0 || !ing.energi_100g) continue;
    hasNutritionData = true;
    const bddFactor = (Number(ing.bdd || 100) || 100) / 100;
    const gramPerPorsi = (toGrams(qty, ing.satuan) * bddFactor) / jumlahPorsi;
    const scale = gramPerPorsi / 100;
    energi += (Number(ing.energi_100g) || 0) * scale;
    protein += (Number(ing.protein_100g) || 0) * scale;
    lemak += (Number(ing.lemak_100g) || 0) * scale;
    karbohidrat += (Number(ing.karbohidrat_100g) || 0) * scale;
    serat += (Number(ing.serat_100g) || 0) * scale;
  }

  if (!hasNutritionData) return { ...EMPTY_GIZI };
  return {
    energi: Math.round(energi * 10) / 10,
    protein: Math.round(protein * 10) / 10,
    lemak: Math.round(lemak * 10) / 10,
    karbohidrat: Math.round(karbohidrat * 10) / 10,
    serat: Math.round(serat * 10) / 10,
  };
}

function hitungStatistikVarian(variant: MenuVariant | undefined, fallbackPorsi: number) {
  const komp = Array.isArray(variant?.komposisi) ? variant.komposisi : [];
  const porsi = Number(variant?.jumlah_porsi || fallbackPorsi || 0);
  let totalBiaya = 0;
  for (const ing of komp) {
    const qty = Number(ing.jumlah_total || 0);
    const harga = Number(ing.harga_satuan || 0);
    totalBiaya += qty * harga;
  }
  const foodCost = porsi > 0 && totalBiaya > 0 ? Math.round(totalBiaya / porsi) : Math.round(Number(variant?.estimasi_biaya || 0));
  const autoGizi = hitungGiziDariKomposisi(komp, porsi);
  const gizi = autoGizi.energi > 0 ? autoGizi : (variant?.nilai_gizi || EMPTY_GIZI);
  return { totalBiaya, foodCost, gizi, porsi };
}

function toLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildDateRange(startStr: string, endStr: string): string[] {
  const dates: string[] = [];
  const cur = new Date(`${startStr.slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${endStr.slice(0, 10)}T00:00:00Z`);
  if (isNaN(cur.getTime()) || isNaN(end.getTime())) return dates;
  let guard = 0;
  while (cur <= end && guard < 62) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
    guard++;
  }
  return dates;
}

function formatTanggalPendek(dateStr: string): string {
  try {
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString("id-ID", {
      weekday: "short",
      day: "2-digit",
      month: "short",
    });
  } catch {
    return dateStr;
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function MBGMaker({ sppgList, onNavigateToPo }: MBGMakerProps) {
  const { activePeriod } = usePeriod();

  const [activeTab, setActiveTab] = useState<"calendar" | "editor" | "compliance">("calendar");
  const [menus, setMenus] = useState<SavedMenu[]>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; nama: string }>>([]);
  const [templates, setTemplates] = useState<SavedMenu[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [periodConfig, setPeriodConfig] = useState<PeriodMenuConfig>(DEFAULT_PERIOD_CONFIG);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);

  // Editor state
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [formTanggal, setFormTanggal] = useState<string>(() => toLocalYmd(new Date()));
  const [formNamaMenu, setFormNamaMenu] = useState<string>("");
  const [formStatus, setFormStatus] = useState<string>("DRAFT");
  const [formCatatan, setFormCatatan] = useState<string>("");
  const [formMenuData, setFormMenuData] = useState<MenuData>(() => createEmptyMenuData(0, 0));
  const [portionTab, setPortionTab] = useState<"master" | "kecil" | "besar">("master");
  const [bufferPercent, setBufferPercent] = useState<number>(5);
  const [showWeekends, setShowWeekends] = useState<boolean>(false);
  const [showMetaFields, setShowMetaFields] = useState<boolean>(false);
  const [showAiPanel, setShowAiPanel] = useState<boolean>(false);

  // AI & Autocomplete state
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiPrompt, setAiPrompt] = useState<string>("");
  const [acQuery, setAcQuery] = useState<string>("");
  const [acResults, setAcResults] = useState<MasterBahanItem[]>([]);
  const [acOpen, setAcOpen] = useState<boolean>(false);

  // Modals
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [showTransferModal, setShowTransferModal] = useState<boolean>(false);
  const [transferAction, setTransferAction] = useState<"copy" | "swap">("copy");
  const [transferSourceDate, setTransferSourceDate] = useState<string>("");
  const [transferTargetDate, setTransferTargetDate] = useState<string>("");
  const [showTemplateModal, setShowTemplateModal] = useState<boolean>(false);
  const [templateNameInput, setTemplateNameInput] = useState<string>("");

  const showToast = useCallback((msg: string, type: "success" | "error" | "info" = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const effectiveSppgId = sppgList[0]?.id || "";

  const activeSppg = useMemo(
    () => sppgList[0] || null,
    [sppgList]
  );

  // Sesuai aturan BGN & Dapur Online:
  // Porsi Kecil = Balita + PAUD/TK + SD 1-3 (kolom porsi_kecil + balita)
  // Porsi Besar = SD 4-6 + SMP/MTs + SMA/MA + Bumil + Busui (kolom porsi_besar + bumil + busui)
  const targetPorsiKecil = useMemo(() => {
    if (!activeSppg) return 0;
    return (Number(activeSppg.porsi_kecil) || 0) + (Number(activeSppg.balita) || 0);
  }, [activeSppg]);

  const targetPorsiBesar = useMemo(() => {
    if (!activeSppg) return 0;
    return (
      (Number(activeSppg.porsi_besar) || 0) +
      (Number(activeSppg.bumil) || 0) +
      (Number(activeSppg.busui) || 0)
    );
  }, [activeSppg]);

  const periodIdForFetch = activePeriod?.id || "";

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const periodParam = periodIdForFetch ? `&period_id=${encodeURIComponent(periodIdForFetch)}` : "";
      const sppgParam = effectiveSppgId ? `?sppg_id=${encodeURIComponent(effectiveSppgId)}` : "";
      const [mRes, tRes, hRes, cRes, sRes] = await Promise.all([
        fetch("/api/menus").then((r) => r.json()),
        fetch("/api/menus?templates=true").then((r) => r.json()),
        fetch(`/api/menus/holidays${sppgParam}`).then((r) => r.json()),
        fetch(`/api/menus/period-config?${periodParam.replace(/^&/, "")}`).then((r) => r.json()),
        fetch("/api/sistem/suppliers").then((r) => r.json()),
      ]);
      if (mRes.status === "success") {
        setMenus((mRes.data || []).filter((m: SavedMenu) => !m.is_template));
      }
      if (tRes.status === "success") {
        setTemplates(tRes.data || []);
      }
      if (hRes.status === "success") {
        setHolidays(hRes.data || []);
      }
      if (cRes.status === "success" && cRes.data) {
        setPeriodConfig(cRes.data);
      }
      if (sRes.status === "success") {
        setSuppliers(sRes.data || []);
      }
    } catch {
      showToast("Gagal memuat data Menu Planner.", "error");
    } finally {
      setLoading(false);
    }
  }, [periodIdForFetch, effectiveSppgId, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchAll]);

  // Autocomplete search Master Bahan Baku SIPGN
  useEffect(() => {
    const q = acQuery.trim();
    if (!q) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/master-bahan?type=bahan_baku&q=${encodeURIComponent(q)}&limit=12`);
        const json = await res.json();
        if (json.status === "success") {
          setAcResults(json.data || []);
        }
      } catch {
        setAcResults([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [acQuery]);

  // Calendar dates for active period (or current month fallback)
  const calendarDates = useMemo(() => {
    if (activePeriod?.start_date && activePeriod?.end_date) {
      return buildDateRange(activePeriod.start_date.slice(0, 10), activePeriod.end_date.slice(0, 10));
    }
    const now = new Date();
    const start = toLocalYmd(new Date(now.getFullYear(), now.getMonth(), 1));
    const end = toLocalYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    return buildDateRange(start, end);
  }, [activePeriod]);

  const filteredMenus = useMemo(() => {
    return menus.filter((m) => {
      if (effectiveSppgId && m.sppg_id && m.sppg_id !== effectiveSppgId) return false;
      return true;
    });
  }, [menus, effectiveSppgId]);

  const menusByDate = useMemo(() => {
    const map = new Map<string, SavedMenu[]>();
    for (const m of filteredMenus) {
      if (!m.tanggal) continue;
      const d = m.tanggal.slice(0, 10);
      const list = map.get(d) || [];
      list.push(m);
      map.set(d, list);
    }
    return map;
  }, [filteredMenus]);

  const holidayByDate = useMemo(() => {
    const map = new Map<string, HolidayItem>();
    for (const h of holidays) {
      map.set(h.tanggal.slice(0, 10), h);
    }
    return map;
  }, [holidays]);

  // Open editor for a date (existing menu or brand new)
  const openEditorForDate = (dateStr: string, existing?: SavedMenu) => {
    setFormTanggal(dateStr);
    if (existing) {
      setEditingMenuId(existing.id);
      setFormNamaMenu(existing.nama_menu);
      setFormStatus(existing.status || "DRAFT");
      setFormCatatan(existing.catatan || "");
      const md = existing.menu_data || createEmptyMenuData(targetPorsiBesar, targetPorsiKecil);
      setFormMenuData({
        porsi_besar: {
          ...createEmptyVariant(targetPorsiBesar),
          ...md.porsi_besar,
          jumlah_porsi: md.porsi_besar?.jumlah_porsi || targetPorsiBesar,
        },
        porsi_kecil: {
          ...createEmptyVariant(targetPorsiKecil),
          ...(md.porsi_kecil || {}),
          sama_dengan: null,
          jumlah_porsi: md.porsi_kecil?.jumlah_porsi || targetPorsiKecil,
        },
        dapur_online_meta: md.dapur_online_meta || {
          makanan_pokok: "",
          lauk_pauk: "",
          sayur: "",
          buah: "",
          susu: "",
          portions_initialized: true,
        },
      });
    } else {
      setEditingMenuId(null);
      setFormNamaMenu("");
      setFormStatus("DRAFT");
      setFormCatatan("");
      setFormMenuData(createEmptyMenuData(targetPorsiBesar, targetPorsiKecil));
    }
    setPortionTab("master");
    setActiveTab("editor");
  };

  const updateMetaField = (field: keyof DapurOnlineMeta, value: string) => {
    setFormMenuData((prev) => {
      const nextMeta: DapurOnlineMeta = {
        makanan_pokok: prev.dapur_online_meta?.makanan_pokok || "",
        lauk_pauk: prev.dapur_online_meta?.lauk_pauk || "",
        sayur: prev.dapur_online_meta?.sayur || "",
        buah: prev.dapur_online_meta?.buah || "",
        susu: prev.dapur_online_meta?.susu || "",
        portions_initialized: true,
        [field]: value,
      };
      const parts = [
        nextMeta.makanan_pokok,
        nextMeta.lauk_pauk,
        nextMeta.sayur,
        nextMeta.buah,
        nextMeta.susu,
      ]
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.length > 0 && !editingMenuId) {
        setFormNamaMenu(parts.join(", "));
      }
      return { ...prev, dapur_online_meta: nextMeta };
    });
  };

  // Add ingredient from SIPGN Master + fetch Closest Price
  const handleSelectMasterBahan = async (item: MasterBahanItem) => {
    setAcOpen(false);
    setAcQuery("");
    setAcResults([]);

    let closestPrice = 0;
    let closestSupplier = "";
    try {
      const pRes = await fetch(`/api/menus/closest-price?nama=${encodeURIComponent(item.nama)}`).then((r) => r.json());
      if (pRes.status === "success") {
        closestPrice = Number(pRes.harga_satuan || 0);
        closestSupplier = String(pRes.supplier || "");
      }
    } catch {
      const ref = HARGA_BAHAN.find((h) => h.kunci.some((k) => item.nama.toLowerCase().includes(k)));
      if (ref) closestPrice = ref.harga;
    }

    const detectedCat = kategoriDariBahan(item.nama) || undefined;
    const baseIng: Ingredient = {
      bahan: item.nama,
      kode_bahan: item.kode,
      jumlah_total: 0,
      qty_kecil: 0,
      qty_besar: 0,
      supplier: closestSupplier,
      harga_satuan: closestPrice,
      jumlah_per_porsi: 0,
      satuan: (item.satuan || "KG").toUpperCase(),
      kategori: detectedCat,
      bdd: item.bdd,
      energi_100g: item.energi,
      protein_100g: item.protein,
      lemak_100g: item.lemak,
      karbohidrat_100g: item.karbohidrat,
      serat_100g: item.serat,
    };

    setFormMenuData((prev) => {
      const next = { ...prev };
      if (portionTab === "master" || portionTab === "kecil") {
        const existsKecil = next.porsi_kecil.komposisi.some(
          (k) => k.bahan.toLowerCase() === item.nama.toLowerCase()
        );
        if (!existsKecil) {
          next.porsi_kecil = {
            ...next.porsi_kecil,
            komposisi: [...next.porsi_kecil.komposisi, { ...baseIng }],
          };
        }
      }
      if (portionTab === "master" || portionTab === "besar") {
        const existsBesar = next.porsi_besar.komposisi.some(
          (k) => k.bahan.toLowerCase() === item.nama.toLowerCase()
        );
        if (!existsBesar) {
          next.porsi_besar = {
            ...next.porsi_besar,
            komposisi: [...next.porsi_besar.komposisi, { ...baseIng }],
          };
        }
      }
      return next;
    });
  };

  // Master view merges ingredients by bahan name across Kecil & Besar
  const masterRows = useMemo(() => {
    const map = new Map<
      string,
      {
        bahan: string;
        kode_bahan?: string;
        satuan: string;
        supplier: string;
        harga_satuan: number;
        qty_kecil: number;
        qty_besar: number;
        kategori?: string;
      }
    >();

    for (const ing of formMenuData.porsi_kecil.komposisi) {
      const key = ing.bahan.toLowerCase();
      map.set(key, {
        bahan: ing.bahan,
        kode_bahan: ing.kode_bahan,
        satuan: ing.satuan ? ing.satuan.toUpperCase() : "KG",
        supplier: ing.supplier || "",
        harga_satuan: Number(ing.harga_satuan || 0),
        qty_kecil: Number(ing.jumlah_total || 0),
        qty_besar: 0,
        kategori: ing.kategori,
      });
    }
    for (const ing of formMenuData.porsi_besar.komposisi) {
      const key = ing.bahan.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.qty_besar = Number(ing.jumlah_total || 0);
        if (!existing.harga_satuan && ing.harga_satuan) existing.harga_satuan = Number(ing.harga_satuan);
        if (!existing.supplier && ing.supplier) existing.supplier = ing.supplier;
      } else {
        map.set(key, {
          bahan: ing.bahan,
          kode_bahan: ing.kode_bahan,
          satuan: ing.satuan ? ing.satuan.toUpperCase() : "KG",
          supplier: ing.supplier || "",
          harga_satuan: Number(ing.harga_satuan || 0),
          qty_kecil: 0,
          qty_besar: Number(ing.jumlah_total || 0),
          kategori: ing.kategori,
        });
      }
    }
    return Array.from(map.values());
  }, [formMenuData.porsi_kecil.komposisi, formMenuData.porsi_besar.komposisi]);

  const updateMasterRow = (
    bahanName: string,
    patch: Partial<{ qty_kecil: number; qty_besar: number; supplier: string; harga_satuan: number; satuan: string; kategori: string }>
  ) => {
    const key = bahanName.toLowerCase();
    setFormMenuData((prev) => {
      const updateList = (list: Ingredient[], porsiCount: number, isKecil: boolean): Ingredient[] => {
        const idx = list.findIndex((x) => x.bahan.toLowerCase() === key);
        const qtyPatch = isKecil ? patch.qty_kecil : patch.qty_besar;
        if (idx === -1) {
          if (qtyPatch === undefined || qtyPatch <= 0) return list;
          const newItem: Ingredient = {
            bahan: bahanName,
            jumlah_total: qtyPatch,
            jumlah_per_porsi: hitungTakaranPerPorsi(qtyPatch, patch.satuan || "kg", porsiCount),
            satuan: patch.satuan || "kg",
            supplier: patch.supplier || "",
            harga_satuan: patch.harga_satuan || 0,
            kategori: patch.kategori,
          };
          return [...list, newItem];
        }
        return list.map((it, i) => {
          if (i !== idx) return it;
          const nextSatuan = patch.satuan ?? it.satuan;
          const nextQty = qtyPatch !== undefined ? qtyPatch : Number(it.jumlah_total || 0);
          return {
            ...it,
            satuan: nextSatuan,
            supplier: patch.supplier !== undefined ? patch.supplier : it.supplier,
            harga_satuan: patch.harga_satuan !== undefined ? patch.harga_satuan : it.harga_satuan,
            kategori: patch.kategori !== undefined ? patch.kategori : it.kategori,
            jumlah_total: nextQty,
            jumlah_per_porsi: hitungTakaranPerPorsi(nextQty, nextSatuan, porsiCount),
          };
        });
      };

      return {
        ...prev,
        porsi_kecil: {
          ...prev.porsi_kecil,
          komposisi: updateList(prev.porsi_kecil.komposisi, targetPorsiKecil, true),
        },
        porsi_besar: {
          ...prev.porsi_besar,
          komposisi: updateList(prev.porsi_besar.komposisi, targetPorsiBesar, false),
        },
      };
    });
  };

  const removeIngredientEverywhere = (bahanName: string) => {
    const key = bahanName.toLowerCase();
    setFormMenuData((prev) => ({
      ...prev,
      porsi_kecil: {
        ...prev.porsi_kecil,
        komposisi: prev.porsi_kecil.komposisi.filter((x) => x.bahan.toLowerCase() !== key),
      },
      porsi_besar: {
        ...prev.porsi_besar,
        komposisi: prev.porsi_besar.komposisi.filter((x) => x.bahan.toLowerCase() !== key),
      },
    }));
  };

  const updatePortionItem = (
    variantKey: "porsi_kecil" | "porsi_besar",
    idx: number,
    patch: Partial<Ingredient>
  ) => {
    const porsiCount = variantKey === "porsi_kecil" ? targetPorsiKecil : targetPorsiBesar;
    setFormMenuData((prev) => ({
      ...prev,
      [variantKey]: {
        ...prev[variantKey],
        komposisi: prev[variantKey].komposisi.map((it, i) => {
          if (i !== idx) return it;
          const nextSatuan = patch.satuan ?? it.satuan;
          const nextTotal = patch.jumlah_total !== undefined ? patch.jumlah_total : Number(it.jumlah_total || 0);
          return {
            ...it,
            ...patch,
            jumlah_total: nextTotal,
            jumlah_per_porsi: hitungTakaranPerPorsi(nextTotal, nextSatuan, porsiCount),
          };
        }),
      },
    }));
  };

  // Hitung Rekomendasi Kebutuhan AI (Buffer %) — mekanisme Dapur Online
  const handleApplyBufferRecommendation = () => {
    const bufferMult = 1 + (Number(bufferPercent) || 0) / 100;
    const defaultGramPerPortion = (kat?: string): number => {
      if (kat === "karbohidrat") return 100;
      if (kat === "protein_hewani") return 65;
      if (kat === "protein_nabati") return 45;
      if (kat === "sayur") return 60;
      if (kat === "buah") return 80;
      return 30;
    };

    setFormMenuData((prev) => {
      const recalc = (list: Ingredient[], porsi: number) =>
        list.map((it) => {
          if (porsi <= 0) return it;
          const gramPorsi = it.jumlah_per_porsi > 0 ? it.jumlah_per_porsi : defaultGramPerPortion(it.kategori || kategoriDariBahan(it.bahan));
          const totalGram = gramPorsi * porsi * bufferMult;
          const u = (it.satuan || "KG").toLowerCase();
          const newTotal = u === "kg" || u === "liter" || u === "ltr" || u === "l"
            ? Math.round((totalGram / 1000) * 10) / 10
            : Math.round(totalGram * 10) / 10;
          return {
            ...it,
            jumlah_total: newTotal,
            jumlah_per_porsi: hitungTakaranPerPorsi(newTotal, it.satuan, porsi),
          };
        });

      return {
        ...prev,
        porsi_kecil: {
          ...prev.porsi_kecil,
          komposisi: recalc(prev.porsi_kecil.komposisi, targetPorsiKecil),
        },
        porsi_besar: {
          ...prev.porsi_besar,
          komposisi: recalc(prev.porsi_besar.komposisi, targetPorsiBesar),
        },
      };
    });
    showToast(`Rekomendasi kuantitas bahan (+${bufferPercent}% buffer) berhasil diterapkan.`, "success");
  };

  // Generate Menu via Gemini AI
  const handleGenerateAiMenu = async () => {
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/menu-generator", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_menu",
          prompt: aiPrompt.trim() || "Menu makan siang bergizi seimbang 5 komponen ekonomis sesuai standar BGN",
          porsi_besar: targetPorsiBesar,
          porsi_kecil: targetPorsiKecil,
        }),
      });
      const json = await res.json();
      if (json.status !== "success" || !json.data) {
        throw new Error(json.message || "Gagal menghasilkan menu AI.");
      }

      const aiData = json.data;
      const mapKomp = (arr: Array<{ bahan?: string; jumlah_per_porsi?: number; satuan?: string; kategori?: string; estimasi_harga?: number }>, porsi: number): Ingredient[] =>
        (arr || []).map((k) => {
          const perPorsi = Number(k.jumlah_per_porsi || 0);
          const sat = (k.satuan || "kg").toLowerCase();
          const totalQty = porsi > 0 && perPorsi > 0
            ? (sat === "kg" || sat === "liter" ? Math.round(((perPorsi * porsi) / 1000) * 10) / 10 : Math.round(perPorsi * porsi * 10) / 10)
            : 0;
          const nama = String(k.bahan || "").trim();
          const refHarga = HARGA_BAHAN.find((h) => h.kunci.some((kw) => nama.toLowerCase().includes(kw)));
          return {
            bahan: nama,
            jumlah_total: totalQty,
            jumlah_per_porsi: perPorsi,
            satuan: sat,
            kategori: k.kategori || kategoriDariBahan(nama) || undefined,
            harga_satuan: Number(k.estimasi_harga || refHarga?.harga || 0),
            supplier: "",
          };
        });

      const besarAi = aiData.menu?.porsi_besar || {};
      const kecilAi = aiData.menu?.porsi_kecil || besarAi;

      setFormNamaMenu(aiData.nama_menu || formNamaMenu || "Menu Rekomendasi AI");
      setFormMenuData((prev) => ({
        ...prev,
        porsi_besar: {
          ...prev.porsi_besar,
          nama_menu: aiData.nama_menu || prev.porsi_besar.nama_menu,
          komposisi: mapKomp(besarAi.komposisi, targetPorsiBesar),
          nilai_gizi: besarAi.nilai_gizi || EMPTY_GIZI,
          estimasi_biaya: Number(besarAi.estimasi_biaya || 0),
          jumlah_porsi: targetPorsiBesar,
          langkah_persiapan: besarAi.langkah_persiapan || [],
          langkah_pengolahan: besarAi.langkah_pengolahan || [],
          langkah_penyajian: besarAi.langkah_penyajian || [],
        },
        porsi_kecil: {
          ...prev.porsi_kecil,
          sama_dengan: null,
          nama_menu: aiData.nama_menu || prev.porsi_kecil.nama_menu,
          komposisi: mapKomp(kecilAi.komposisi, targetPorsiKecil),
          nilai_gizi: kecilAi.nilai_gizi || EMPTY_GIZI,
          estimasi_biaya: Number(kecilAi.estimasi_biaya || 0),
          jumlah_porsi: targetPorsiKecil,
          langkah_persiapan: kecilAi.langkah_persiapan || [],
          langkah_pengolahan: kecilAi.langkah_pengolahan || [],
          langkah_penyajian: kecilAi.langkah_penyajian || [],
        },
      }));
      showToast("Menu berhasil disusun dengan Gemini AI!", "success");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal memanggil Gemini AI.", "error");
    } finally {
      setAiLoading(false);
    }
  };

  // Save Menu (POST or PUT /api/menus)
  const handleSaveMenu = async (asTemplate = false) => {
    const finalName = (asTemplate ? templateNameInput : formNamaMenu).trim();
    if (!finalName) {
      showToast("Nama menu wajib diisi.", "error");
      return;
    }
    setSaving(true);
    try {
      const statBesar = hitungStatistikVarian(formMenuData.porsi_besar, targetPorsiBesar);
      const statKecil = hitungStatistikVarian(formMenuData.porsi_kecil, targetPorsiKecil);

      const payloadMenuData: MenuData = {
        ...formMenuData,
        porsi_besar: {
          ...formMenuData.porsi_besar,
          nama_menu: formNamaMenu.trim() || finalName,
          jumlah_porsi: targetPorsiBesar,
          nilai_gizi: statBesar.gizi,
          estimasi_biaya: statBesar.foodCost,
        },
        porsi_kecil: {
          ...formMenuData.porsi_kecil,
          sama_dengan: null,
          nama_menu: formNamaMenu.trim() || finalName,
          jumlah_porsi: targetPorsiKecil,
          nilai_gizi: statKecil.gizi,
          estimasi_biaya: statKecil.foodCost,
        },
      };

      const body = {
        ...(editingMenuId && !asTemplate ? { id: editingMenuId } : {}),
        nama_menu: formNamaMenu.trim() || finalName,
        tanggal: asTemplate ? null : formTanggal,
        sppg_id: effectiveSppgId || null,
        period_id: activePeriod?.id || null,
        menu_data: payloadMenuData,
        status: formStatus,
        catatan: formCatatan.trim() || null,
        is_template: asTemplate,
        template_name: asTemplate ? finalName : null,
      };

      const res = await fetch("/api/menus", {
        method: editingMenuId && !asTemplate ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (json.status !== "success") throw new Error(json.message || "Gagal menyimpan menu.");

      showToast(asTemplate ? "Template menu berhasil disimpan!" : "Menu harian berhasil disimpan!", "success");
      setShowTemplateModal(false);
      setTemplateNameInput("");
      await fetchAll();
      if (!asTemplate) setActiveTab("calendar");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan menu.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMenu = async (id: string) => {
    if (!confirm("Hapus menu harian ini?")) return;
    try {
      const res = await fetch(`/api/menus?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      const json = await res.json();
      if (json.status !== "success") throw new Error(json.message);
      showToast("Menu berhasil dihapus.", "success");
      await fetchAll();
    } catch {
      showToast("Gagal menghapus menu.", "error");
    }
  };

  const handleToggleHoliday = async (dateStr: string) => {
    const existing = holidayByDate.get(dateStr);
    try {
      if (existing) {
        const res = await fetch(`/api/menus/holidays?id=${encodeURIComponent(existing.id)}`, { method: "DELETE" });
        const json = await res.json();
        if (json.status !== "success") throw new Error(json.message);
        showToast(`${dateStr} diatur sebagai Hari Kerja.`, "info");
      } else {
        const res = await fetch("/api/menus/holidays", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sppg_id: effectiveSppgId || null,
            period_id: activePeriod?.id || null,
            tanggal: dateStr,
            keterangan: "Hari Libur Operasional",
          }),
        });
        const json = await res.json();
        if (json.status !== "success") throw new Error(json.message);
        showToast(`${dateStr} ditandai sebagai Hari Libur.`, "info");
      }
      await fetchAll();
    } catch {
      showToast("Gagal mengubah status hari libur.", "error");
    }
  };

  const handleTransferMenu = async () => {
    if (!transferSourceDate || !transferTargetDate) {
      showToast("Pilih tanggal sumber dan tanggal tujuan.", "error");
      return;
    }
    try {
      const res = await fetch("/api/menus/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: transferAction,
          source_date: transferSourceDate,
          target_date: transferTargetDate,
          sppg_id: effectiveSppgId || null,
          period_id: activePeriod?.id || null,
        }),
      });
      const json = await res.json();
      if (json.status !== "success") throw new Error(json.message || "Gagal transfer menu.");
      showToast(json.message || "Menu berhasil ditransfer.", "success");
      setShowTransferModal(false);
      await fetchAll();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal transfer menu.", "error");
    }
  };

  const handleSavePeriodConfig = async () => {
    try {
      const res = await fetch("/api/menus/period-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...periodConfig,
          period_id: activePeriod?.id || "default",
        }),
      });
      const json = await res.json();
      if (json.status !== "success") throw new Error(json.message);
      setPeriodConfig(json.data);
      setShowConfigModal(false);
      showToast("Target gizi & pagu periode berhasil disimpan.", "success");
    } catch {
      showToast("Gagal menyimpan konfigurasi periode.", "error");
    }
  };

  // Live stats for editor
  const statKecil = useMemo(
    () => hitungStatistikVarian(formMenuData.porsi_kecil, targetPorsiKecil),
    [formMenuData.porsi_kecil, targetPorsiKecil]
  );
  const statBesar = useMemo(
    () => hitungStatistikVarian(formMenuData.porsi_besar, targetPorsiBesar),
    [formMenuData.porsi_besar, targetPorsiBesar]
  );
  const evaluasiBesar = useMemo(
    () =>
      evaluasiVarian(
        "porsi_besar",
        formMenuData.porsi_besar.komposisi,
        statBesar.gizi,
        statBesar.foodCost
      ),
    [formMenuData.porsi_besar.komposisi, statBesar]
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-[7px] shadow-lg text-sm font-semibold text-white flex items-center gap-2 ${
            toast.type === "success"
              ? "bg-success"
              : toast.type === "error"
                ? "bg-error"
                : "bg-primary"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Menu Planner
          </h2>
          {activePeriod && (
            <span className="inline-flex items-center rounded-full bg-lightprimary px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              {activePeriod.name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            startIcon={<SlidersHorizontal size={14} />}
            onClick={() => setShowConfigModal(true)}
            className="h-10 sm:h-9"
          >
            Target &amp; Pagu
          </Button>
          <Button
            variant="outline"
            size="sm"
            startIcon={<ArrowLeftRight size={14} />}
            onClick={() => {
              setTransferSourceDate(calendarDates[0] || formTanggal);
              setTransferTargetDate(calendarDates[1] || formTanggal);
              setShowTransferModal(true);
            }}
            className="h-10 sm:h-9"
          >
            Salin / Tukar
          </Button>
          <button
            type="button"
            onClick={fetchAll}
            title="Muat Ulang"
            className="inline-flex h-10 sm:h-9 w-10 sm:w-9 items-center justify-center rounded-[7px] border border-border bg-card text-muted-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.98]"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
          <Button
            variant="primary"
            size="sm"
            startIcon={<Icon icon="solar:add-circle-linear" width={16} height={16} />}
            onClick={() => setActiveTab("editor")}
            className="h-10 sm:h-9"
          >
            Susun Menu
          </Button>
        </div>
      </div>

      {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Target Porsi Kecil</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsecondary text-secondary shrink-0">
              <Icon icon="solar:cup-hot-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {targetPorsiKecil.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
              Pagu {formatRupiah(periodConfig.price_portion_kecil)} / porsi
            </p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Target Porsi Besar</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
              <Icon icon="solar:chef-hat-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-success">
              {targetPorsiBesar.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
              Pagu {formatRupiah(periodConfig.price_portion_besar)} / porsi
            </p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Menu Terjadwal</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
              <Icon icon="solar:calendar-mark-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {filteredMenus.length} Hari
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Pada periode aktif</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Template Menu</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
              <Icon icon="solar:bookmark-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {templates.length} Menu
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Siap pakai ulang</p>
          </div>
        </div>
      </div>

      {/* CLEAN UNDERLINE TAB NAVIGATION */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab("calendar")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            activeTab === "calendar"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:calendar-linear" width={16} height={16} />
          <span>Kalender</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
              activeTab === "calendar" ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {filteredMenus.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("editor")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            activeTab === "editor"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:chef-hat-linear" width={16} height={16} />
          <span>Penyusun Menu</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("compliance")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            activeTab === "compliance"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:document-text-linear" width={16} height={16} />
          <span>Rekap &amp; Template</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
              activeTab === "compliance" ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {templates.length}
          </span>
        </button>
      </div>

      {/* ─── TAB 1: KALENDER PERIODE (FOKUS HARI KERJA SENIN-JUMAT) ────────── */}
      {activeTab === "calendar" && (
        <div className="animate-ui-enter space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {showWeekends ? "Menampilkan seluruh hari (Senin–Minggu)" : "Menampilkan Hari Kerja Operasional (Senin–Jumat)"}
            </span>
            <button
              type="button"
              onClick={() => setShowWeekends((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 px-3 rounded-[7px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.98]"
            >
              <Icon icon="solar:calendar-date-linear" width={14} height={14} />
              <span>{showWeekends ? "Sembunyikan Akhir Pekan" : "Tampilkan Sabtu–Minggu"}</span>
            </button>
          </div>

          <div className={`grid grid-cols-1 md:grid-cols-2 ${showWeekends ? "xl:grid-cols-4" : "lg:grid-cols-5"} gap-3`}>
            {calendarDates
              .filter((dateStr) => {
                if (showWeekends) return true;
                const d = new Date(`${dateStr}T00:00:00`).getDay();
                return d !== 0 && d !== 6;
              })
              .map((dateStr) => {
                const holiday = holidayByDate.get(dateStr);
                const dayMenus = menusByDate.get(dateStr) || [];
                const dayOfWeek = new Date(`${dateStr}T00:00:00`).getDay();
                const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                return (
                  <div
                    key={dateStr}
                    className={`rounded-[7px] border p-3 flex flex-col gap-2.5 transition-colors ${
                      holiday
                        ? "bg-lightwarning border-warning/30"
                        : isWeekend
                          ? "bg-muted/40 border-border"
                          : "bg-card border-border hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-border/60">
                      <span className="text-xs font-semibold text-foreground">
                        {formatTanggalPendek(dateStr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleHoliday(dateStr)}
                        className={`p-1 rounded-md transition-colors ${
                          holiday
                            ? "bg-warning text-white"
                            : "text-muted-foreground hover:bg-lightwarning hover:text-warning"
                        }`}
                        title={holiday ? "Ubah ke Hari Kerja" : "Tandai Hari Libur"}
                      >
                        <CalendarOff size={13} />
                      </button>
                    </div>

                    {holiday ? (
                      <p className="text-[11px] text-warning font-medium py-2">
                        {holiday.keterangan}
                      </p>
                    ) : dayMenus.length > 0 ? (
                      <div className="space-y-2">
                        {dayMenus.map((dm) => {
                          const kStat = hitungStatistikVarian(dm.menu_data?.porsi_kecil, targetPorsiKecil);
                          const bStat = hitungStatistikVarian(dm.menu_data?.porsi_besar, targetPorsiBesar);
                          const costKecilOk = kStat.foodCost > 0 && kStat.foodCost <= periodConfig.price_portion_kecil;
                          const costBesarOk = bStat.foodCost > 0 && bStat.foodCost <= periodConfig.price_portion_besar;
                          const dishParts = (dm.nama_menu || "")
                            .split(/[,•\n+]+/)
                            .map((s) => s.trim())
                            .filter(Boolean);
                          const dotColors = [
                            "bg-primary",
                            "bg-secondary",
                            "bg-success",
                            "bg-warning",
                            "bg-info",
                          ];

                          return (
                            <div
                              key={dm.id}
                              className="group/card rounded-[7px] bg-muted/40 border border-border hover:border-primary/40 hover:bg-card p-3 flex flex-col gap-2.5 transition-colors"
                            >
                              {/* Aesthetic Menu List */}
                              <button
                                type="button"
                                onClick={() => openEditorForDate(dateStr, dm)}
                                className="text-left w-full space-y-1.5"
                                title={dm.nama_menu}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span
                                    className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                                      dm.status === "FINALIZED"
                                        ? "bg-lightsuccess text-success"
                                        : "bg-lightwarning text-warning"
                                    }`}
                                  >
                                    {dm.status === "FINALIZED" ? "Final" : "Draft"}
                                  </span>
                                  {dishParts.length > 1 && (
                                    <span className="text-[11px] text-muted-foreground">
                                      {dishParts.length} menu
                                    </span>
                                  )}
                                </div>

                                {dishParts.length > 1 ? (
                                  <ul className="space-y-1 pt-0.5">
                                    {dishParts.slice(0, 5).map((dish, dIdx) => (
                                      <li
                                        key={`${dm.id}-d-${dIdx}`}
                                        className="flex items-start gap-1.5 text-[11.5px] leading-snug text-foreground group-hover/card:text-foreground"
                                      >
                                        <span
                                          className={`mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full ${
                                            dotColors[dIdx % dotColors.length]
                                          }`}
                                        />
                                        <span className="font-medium capitalize break-words">
                                          {dish.toLowerCase()}
                                        </span>
                                      </li>
                                    ))}
                                    {dishParts.length > 5 && (
                                      <li className="text-[11px] font-medium text-primary pl-3">
                                        +{dishParts.length - 5} hidangan lainnya
                                      </li>
                                    )}
                                  </ul>
                                ) : (
                                  <p className="text-xs font-semibold text-foreground leading-snug capitalize group-hover/card:text-primary transition-colors">
                                    {(dm.nama_menu || "-").toLowerCase()}
                                  </p>
                                )}
                              </button>

                              {/* Pastel Food Cost Pills */}
                              {(kStat.foodCost > 0 || bStat.foodCost > 0) && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {kStat.foodCost > 0 && (
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                        costKecilOk
                                          ? "bg-lightsuccess text-success"
                                          : "bg-lighterror text-error"
                                      }`}
                                    >
                                      K: {formatRupiah(kStat.foodCost)}
                                    </span>
                                  )}
                                  {bStat.foodCost > 0 && (
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                        costBesarOk
                                          ? "bg-lightsuccess text-success"
                                          : "bg-lighterror text-error"
                                      }`}
                                    >
                                      B: {formatRupiah(bStat.foodCost)}
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Clean Action Bar */}
                              <div className="flex items-center gap-1 pt-2 border-t border-border/70">
                                <button
                                  type="button"
                                  onClick={() => openEditorForDate(dateStr, dm)}
                                  className="px-2.5 py-1 rounded-md bg-lightprimary text-primary hover:bg-primary hover:text-white text-[11px] font-semibold transition-colors"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTransferSourceDate(dateStr);
                                    setTransferTargetDate("");
                                    setTransferAction("copy");
                                    setShowTransferModal(true);
                                  }}
                                  className="p-1.5 rounded-md text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
                                  title="Salin ke Tanggal Lain"
                                >
                                  <Copy size={12} />
                                </button>
                                {onNavigateToPo && (
                                  <button
                                    type="button"
                                    onClick={() => onNavigateToPo(dm.id)}
                                    className="p-1.5 rounded-md text-muted-foreground hover:bg-lightsuccess hover:text-success transition-colors"
                                    title="Buat PO Bahan Baku"
                                  >
                                    <ShoppingCart size={12} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMenu(dm.id)}
                                  className="p-1.5 rounded-md text-muted-foreground hover:bg-lighterror hover:text-error transition-colors ml-auto"
                                  title="Hapus Menu"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEditorForDate(dateStr)}
                        className="w-full py-5 rounded-[7px] border border-dashed border-border text-[11px] font-bold text-muted-foreground hover:text-primary hover:border-primary transition-colors flex items-center justify-center gap-1"
                      >
                        <Plus size={13} /> Susun Menu
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ─── TAB 2: PENYUSUN MENU HARIAN (EDITOR DAPUR ONLINE) ─────────────── */}
      {activeTab === "editor" && (
        <div className="space-y-5">
          {/* Top Bar Editor */}
          <div className="bg-card rounded-[7px] border border-border p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab("calendar")}
                className="text-xs font-bold text-muted-foreground hover:text-foreground flex items-center gap-1.5"
              >
                <ArrowLeft size={14} /> Kembali ke Kalender
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTemplateNameInput(formNamaMenu);
                    setShowTemplateModal(true);
                  }}
                  className="px-3 py-2 rounded-[7px] border border-border text-xs font-bold text-foreground hover:bg-lightprimary/40 flex items-center gap-1.5"
                >
                  <Bookmark size={13} /> Simpan Template
                </button>
                {editingMenuId && onNavigateToPo && (
                  <button
                    type="button"
                    onClick={() => onNavigateToPo(editingMenuId)}
                    className="px-3 py-2 rounded-[7px] bg-lightsuccess text-success border border-success/30 text-xs font-bold flex items-center gap-1.5"
                  >
                    <ShoppingCart size={13} /> Buat PO
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveMenu(false)}
                  className="px-4 py-2 rounded-[7px] bg-primary hover:bg-primaryemphasis text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Save size={14} /> {saving ? "Menyimpan..." : "Simpan Menu"}
                </button>
              </div>
            </div>

            {/* Identitas Menu & 5 Komponen */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-bold text-gray-500 block mb-1">Tanggal Operasional</label>
                <input
                  type="date"
                  value={formTanggal}
                  onChange={(e) => setFormTanggal(e.target.value)}
                  className="w-full px-3 py-2 rounded-[7px] border border-border bg-muted text-xs font-bold"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-[11px] font-bold text-gray-500 block mb-1">Nama Menu Harian</label>
                <input
                  type="text"
                  value={formNamaMenu}
                  onChange={(e) => setFormNamaMenu(e.target.value)}
                  placeholder="Contoh: Nasi Putih, Ayam Bakar, Tempe Bacem, Tumis Buncis, Jeruk"
                  className="w-full px-3 py-2 rounded-[7px] border border-border bg-card text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-gray-500 block mb-1">Status Menu</label>
                <button
                  type="button"
                  onClick={() => setFormStatus((s) => (s === "FINALIZED" ? "DRAFT" : "FINALIZED"))}
                  className={`w-full h-9 px-3 rounded-[7px] border text-xs font-bold flex items-center justify-between transition-all ${
                    formStatus === "FINALIZED"
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-300"
                      : "bg-muted border-border text-foreground"
                  }`}
                >
                  <span>{formStatus === "FINALIZED" ? "FINALIZED" : "DRAFT"}</span>
                  <span
                    className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                      formStatus === "FINALIZED" ? "bg-success justify-end" : "bg-border justify-start"
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-xs block" />
                  </span>
                </button>
              </div>
            </div>

            {/* Toggle Panel Opsional: 5 Komponen & Asisten AI */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowMetaFields((v) => !v)}
                className={`px-3 py-1.5 rounded-[7px] border text-xs font-bold transition-all ${
                  showMetaFields
                    ? "bg-lightprimary border-primary/40 text-primary"
                    : "border-border text-muted-foreground"
                }`}
              >
                {showMetaFields ? "Sembunyikan Rincian 5 Komponen" : "+ Rincian 5 Komponen"}
              </button>
              <button
                type="button"
                onClick={() => setShowAiPanel((v) => !v)}
                className={`px-3 py-1.5 rounded-md border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  showAiPanel
                    ? "bg-lightprimary border-primary/40 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                <Sparkles size={13} /> {showAiPanel ? "Tutup Asisten AI" : "Bantu Susun AI & Buffer"}
              </button>
            </div>

            {showMetaFields && (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 pt-2 border-t border-border">
                {(
                  [
                    ["makanan_pokok", "Makanan Pokok"],
                    ["lauk_pauk", "Lauk Pauk"],
                    ["sayur", "Sayur"],
                    ["buah", "Buah"],
                    ["susu", "Susu / Pelengkap"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="text-[11px] font-bold text-gray-500 block mb-1">{label}</label>
                    <input
                      type="text"
                      value={formMenuData.dapur_online_meta?.[field] || ""}
                      onChange={(e) => updateMetaField(field, e.target.value)}
                      placeholder={label}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-muted text-xs"
                    />
                  </div>
                ))}
              </div>
            )}

            {showAiPanel && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-border">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Minta Gemini AI susun menu (mis. menu ikan lokal ekonomis)..."
                    className="flex-1 px-3 py-2 rounded-[7px] border border-border bg-muted text-xs"
                  />
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleGenerateAiMenu}
                    className="px-3 py-2 rounded-[7px] bg-primary hover:bg-primaryemphasis text-white text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Sparkles size={13} /> {aiLoading ? "Menyusun..." : "Susun AI"}
                  </button>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <span className="text-[11px] font-bold text-gray-500">Buffer AI (%):</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={bufferPercent}
                    onChange={(e) => setBufferPercent(Number(e.target.value) || 0)}
                    className="w-16 px-2 py-1.5 rounded-lg border border-border text-xs font-bold text-center"
                  />
                  <button
                    type="button"
                    onClick={handleApplyBufferRecommendation}
                    className="px-3 py-2 rounded-[7px] bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Calculator size={13} /> Hitung Kebutuhan AI
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Ringkasan Food Cost, Kalori & Skor BGN Real-Time */}
          <div className="sticky top-[70px] z-20 rounded-[7px] border border-border bg-card/95 backdrop-blur px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-semibold">Cost Kecil:</span>
                <span className={`font-black ${statKecil.foodCost > periodConfig.price_portion_kecil ? "text-red-600" : "text-emerald-600"}`}>
                  {formatRupiah(statKecil.foodCost)}
                </span>
                <span className="text-muted-foreground">/ {formatRupiah(periodConfig.price_portion_kecil)}</span>
              </div>
              <span className="text-gray-300">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-semibold">Cost Besar:</span>
                <span className={`font-black ${statBesar.foodCost > periodConfig.price_portion_besar ? "text-red-600" : "text-emerald-600"}`}>
                  {formatRupiah(statBesar.foodCost)}
                </span>
                <span className="text-muted-foreground">/ {formatRupiah(periodConfig.price_portion_besar)}</span>
              </div>
              <span className="text-gray-300">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500 font-semibold">Kalori Besar:</span>
                <span className="font-black text-foreground">{statBesar.gizi.energi} kkal</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-lightprimary text-primary flex items-center gap-1">
                <ShieldCheck size={12} /> Skor BGN: {evaluasiBesar.skor}/100
              </span>
              <span className="text-[11px] font-bold text-gray-500">
                {evaluasiBesar.komponen.daftar.filter((k) => k.terpenuhi).length}/5 komponen
              </span>
            </div>
          </div>

          {/* Tab Porsi Dapur Online: Master | Kecil | Besar */}
          <div className="bg-card rounded-[7px] border border-border p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(
                  [
                    ["master", "Master (Gabungan Kecil & Besar)"],
                    ["kecil", `Porsi Kecil (${targetPorsiKecil})`],
                    ["besar", `Porsi Besar (${targetPorsiBesar})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPortionTab(key)}
                    className={`px-3 py-1.5 rounded-[7px] text-xs font-bold transition-all ${
                      portionTab === key
                        ? "bg-primary text-white"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Search & Add Master Bahan Baku SIPGN */}
              <div className="relative w-full sm:w-80">
                <div className="flex items-center gap-2 px-3 py-2 rounded-[7px] border border-border bg-muted">
                  <Search size={14} className="text-muted-foreground" />
                  <input
                    type="text"
                    value={acQuery}
                    onFocus={() => setAcOpen(true)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAcQuery(val);
                      if (!val.trim()) setAcResults([]);
                      setAcOpen(true);
                    }}
                    placeholder="Cari & tambah bahan baku SIPGN..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </div>
                {acOpen && acResults.length > 0 && (
                  <div className="absolute z-30 mt-1 w-full max-h-64 overflow-y-auto bg-card border border-border rounded-[7px] shadow-xl divide-y divide-border">
                    {acResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectMasterBahan(item)}
                        className="w-full text-left px-3 py-2 hover:bg-lightprimary flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-foreground block truncate">
                            {item.kode} - {item.nama}
                          </span>
                          <span className="text-[11px] text-gray-500">
                            Satuan: {item.satuan} · BDD {item.bdd}%
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-600 shrink-0">
                          {item.energi} kkal
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Tabel Bahan Baku */}
            {portionTab === "master" ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-left text-[11px] text-gray-500">
                      <th className="py-2 pr-2">Bahan Baku</th>
                      <th className="py-2 px-2">Supplier</th>
                      <th className="py-2 px-2 w-24">Qty Kecil</th>
                      <th className="py-2 px-2 w-24">Qty Besar</th>
                      <th className="py-2 px-2 w-20">Satuan</th>
                      <th className="py-2 px-2 w-28">Harga Satuan</th>
                      <th className="py-2 px-2 text-right">Subtotal</th>
                      <th className="py-2 pl-2 w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {masterRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-muted-foreground">
                          Belum ada bahan baku. Gunakan kolom pencarian SIPGN di atas untuk menambahkan bahan.
                        </td>
                      </tr>
                    ) : (
                      masterRows.map((row) => {
                        const sub = (row.qty_kecil + row.qty_besar) * row.harga_satuan;
                        return (
                          <tr key={row.bahan}>
                            <td className="py-2 pr-2 font-bold text-foreground">
                              {row.bahan}
                              {row.kode_bahan && (
                                <span className="block text-[11px] font-normal text-muted-foreground">{row.kode_bahan}</span>
                              )}
                            </td>
                            <td className="py-2 px-2">
                              <select
                                value={row.supplier}
                                onChange={(e) => updateMasterRow(row.bahan, { supplier: e.target.value })}
                                className="w-full px-2 py-1 rounded-lg border border-border bg-card text-xs"
                              >
                                <option value="">-- Pilih Supplier --</option>
                                {row.supplier && !suppliers.some((s) => s.nama === row.supplier) && (
                                  <option value={row.supplier}>{row.supplier}</option>
                                )}
                                {suppliers.map((s) => (
                                  <option key={s.id} value={s.nama}>{s.nama}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={row.qty_kecil}
                                onChange={(e) => updateMasterRow(row.bahan, { qty_kecil: Number(e.target.value) || 0 })}
                                className="w-full px-2 py-1 rounded-lg border border-border text-right font-bold"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={row.qty_besar}
                                onChange={(e) => updateMasterRow(row.bahan, { qty_besar: Number(e.target.value) || 0 })}
                                className="w-full px-2 py-1 rounded-lg border border-border text-right font-bold"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <select
                                value={(row.satuan || "KG").toUpperCase()}
                                onChange={(e) => updateMasterRow(row.bahan, { satuan: e.target.value })}
                                className="w-full px-1.5 py-1 rounded-lg border border-border bg-card text-xs"
                              >
                                {SATUAN_OPTIONS.map((s) => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="number"
                                min={0}
                                value={row.harga_satuan}
                                onChange={(e) => updateMasterRow(row.bahan, { harga_satuan: Number(e.target.value) || 0 })}
                                className="w-full px-2 py-1 rounded-lg border border-border text-right font-bold"
                              />
                            </td>
                            <td className="py-2 px-2 text-right font-bold text-foreground">
                              {formatRupiah(sub)}
                            </td>
                            <td className="py-2 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() => removeIngredientEverywhere(row.bahan)}
                                className="p-1 text-muted-foreground hover:text-red-500"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                {(() => {
                  const vKey = portionTab === "kecil" ? "porsi_kecil" : "porsi_besar";
                  const list = formMenuData[vKey].komposisi;
                  const porsiRef = portionTab === "kecil" ? targetPorsiKecil : targetPorsiBesar;
                  return (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border text-left text-[11px] text-gray-500">
                          <th className="py-2 pr-2">Bahan Baku</th>
                          <th className="py-2 px-2">Supplier</th>
                          <th className="py-2 px-2 w-24">Qty Total</th>
                          <th className="py-2 px-2 w-20">Satuan</th>
                          <th className="py-2 px-2 w-24 text-right">Per Porsi</th>
                          <th className="py-2 px-2 w-28">Harga Satuan</th>
                          <th className="py-2 px-2 w-32">Komponen BGN</th>
                          <th className="py-2 pl-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {list.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-6 text-center text-muted-foreground">
                              Belum ada bahan untuk {portionTab === "kecil" ? "Porsi Kecil" : "Porsi Besar"}.
                            </td>
                          </tr>
                        ) : (
                          list.map((ing, idx) => (
                            <tr key={`${ing.bahan}-${idx}`}>
                              <td className="py-2 pr-2 font-bold">{ing.bahan}</td>
                              <td className="py-2 px-2">
                                <select
                                  value={ing.supplier || ""}
                                  onChange={(e) => updatePortionItem(vKey, idx, { supplier: e.target.value })}
                                  className="w-full px-2 py-1 rounded-lg border border-border bg-card text-xs"
                                >
                                  <option value="">-- Pilih Supplier --</option>
                                  {ing.supplier && !suppliers.some((s) => s.nama === ing.supplier) && (
                                    <option value={ing.supplier}>{ing.supplier}</option>
                                  )}
                                  {suppliers.map((s) => (
                                    <option key={s.id} value={s.nama}>{s.nama}</option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="number"
                                  step="any"
                                  min={0}
                                  value={ing.jumlah_total || 0}
                                  onChange={(e) => updatePortionItem(vKey, idx, { jumlah_total: Number(e.target.value) || 0 })}
                                  className="w-full px-2 py-1 rounded-lg border border-border text-right font-bold"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <select
                                  value={(ing.satuan || "KG").toUpperCase()}
                                  onChange={(e) => updatePortionItem(vKey, idx, { satuan: e.target.value })}
                                  className="w-full px-1.5 py-1 rounded-lg border border-border text-xs"
                                >
                                  {SATUAN_OPTIONS.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2 px-2 text-right font-bold text-primary">
                                {hitungTakaranPerPorsi(Number(ing.jumlah_total || 0), ing.satuan, porsiRef)} g
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={ing.harga_satuan || 0}
                                  onChange={(e) => updatePortionItem(vKey, idx, { harga_satuan: Number(e.target.value) || 0 })}
                                  className="w-full px-2 py-1 rounded-lg border border-border text-right font-bold"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <select
                                  value={ing.kategori || ""}
                                  onChange={(e) => updatePortionItem(vKey, idx, { kategori: e.target.value || undefined })}
                                  className="w-full px-1.5 py-1 rounded-lg border border-border text-xs"
                                >
                                  <option value="">Auto</option>
                                  {KOMPONEN_WAJIB.map((k: { key: KomponenKey; label: string }) => (
                                    <option key={k.key} value={k.key}>{k.label}</option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2 pl-2 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFormMenuData((prev) => ({
                                      ...prev,
                                      [vKey]: {
                                        ...prev[vKey],
                                        komposisi: prev[vKey].komposisi.filter((_, i) => i !== idx),
                                      },
                                    }))
                                  }
                                  className="p-1 text-muted-foreground hover:text-red-500"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  );
                })()}
              </div>
            )}

            {/* Grand Total Harga Bahan Baku & Pengingat Pagu Harian */}
            {(() => {
              const grandTotalBiaya = statKecil.totalBiaya + statBesar.totalBiaya;
              const paguHarian =
                targetPorsiKecil * periodConfig.price_portion_kecil +
                targetPorsiBesar * periodConfig.price_portion_besar;
              const selisih = paguHarian - grandTotalBiaya;
              const isOver = paguHarian > 0 && grandTotalBiaya > paguHarian;
              return (
                <div
                  className={`rounded-[7px] border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
                    isOver
                      ? "bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-300"
                      : "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <span>
                      Grand Total Harga Bahan Baku:{" "}
                      <strong className="text-sm font-black">{formatRupiah(grandTotalBiaya)}</strong>
                    </span>
                    <span className="opacity-75">•</span>
                    <span>
                      Pagu Harian Maks ({(targetPorsiKecil + targetPorsiBesar).toLocaleString("id-ID")} porsi):{" "}
                      <strong>{formatRupiah(paguHarian)}</strong>
                    </span>
                  </div>
                  <div className="font-bold">
                    {paguHarian <= 0
                      ? "Atur jumlah porsi SPPG untuk cek pagu."
                      : isOver
                        ? `OVER PAGU HARIAN sebesar ${formatRupiah(Math.abs(selisih))}! Sesuaikan kuantitas/bahan.`
                        : `Memenuhi Pagu Harian (Sisa anggaran: ${formatRupiah(selisih)})`}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Catatan & SOP Produksi */}
          <div className="bg-card rounded-[7px] border border-border p-4 space-y-3">
            <label className="text-xs font-bold text-foreground block">
              Catatan Produksi & Penyajian Ompreng
            </label>
            <textarea
              rows={2}
              value={formCatatan}
              onChange={(e) => setFormCatatan(e.target.value)}
              placeholder="Catatan persiapan, pengolahan, atau instruksi khusus pembagian ompreng..."
              className="w-full px-3 py-2 rounded-[7px] border border-border bg-muted text-xs"
            />
          </div>
        </div>
      )}

      {/* ─── TAB 3: REKAP KEPATUHAN GIZI PERIODE & TEMPLATE ─────────────────── */}
      {activeTab === "compliance" && (
        <div className="space-y-6">
          <ComponentCard
            title="Rekap Kepatuhan Gizi & Food Cost Periode"
            desc="Ringkasan biaya bahan per porsi dan kalori seluruh menu terjadwal"
            actions={<Wallet size={16} className="text-primary" />}
          >
            <div className="overflow-hidden rounded-[7px] border border-border bg-card">
              <div className="max-w-full overflow-x-auto">
                <Table className="text-xs text-left">
                  <TableHeader className="border-b border-border bg-muted/40">
                    <TableRow>
                      <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground">Tanggal</TableCell>
                      <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground">Nama Menu</TableCell>
                      <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground text-right">Food Cost Kecil</TableCell>
                      <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground text-right">Kalori Kecil</TableCell>
                      <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground text-right">Food Cost Besar</TableCell>
                      <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground text-right">Kalori Besar</TableCell>
                      <TableCell isHeader className="px-4 py-2.5 text-xs font-semibold text-foreground text-right">Total Belanja</TableCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-border">
                    {filteredMenus.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="px-5 py-8 text-center text-muted-foreground">
                          Belum ada menu terjadwal.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredMenus.map((m) => {
                        const k = hitungStatistikVarian(m.menu_data?.porsi_kecil, targetPorsiKecil);
                        const b = hitungStatistikVarian(m.menu_data?.porsi_besar, targetPorsiBesar);
                        return (
                          <TableRow key={m.id} className="hover:bg-lightprimary/40">
                            <TableCell className="px-5 py-3.5 font-mono font-medium text-foreground">{m.tanggal || "-"}</TableCell>
                            <TableCell className="px-4 py-3.5 font-medium text-foreground">{m.nama_menu}</TableCell>
                            <TableCell className="px-4 py-3.5 text-right">
                              <Badge color={k.foodCost > periodConfig.price_portion_kecil ? "error" : "success"}>
                                {formatRupiah(k.foodCost)}
                              </Badge>
                            </TableCell>
                            <TableCell className="px-4 py-3.5 text-right font-mono text-muted-foreground">{k.gizi.energi} kkal</TableCell>
                            <TableCell className="px-4 py-3.5 text-right">
                              <Badge color={b.foodCost > periodConfig.price_portion_besar ? "error" : "success"}>
                                {formatRupiah(b.foodCost)}
                              </Badge>
                            </TableCell>
                            <TableCell className="px-4 py-3.5 text-right font-mono text-muted-foreground">{b.gizi.energi} kkal</TableCell>
                            <TableCell className="px-5 py-3.5 text-right font-semibold font-mono text-foreground">
                              {formatRupiah(k.totalBiaya + b.totalBiaya)}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </ComponentCard>

          <ComponentCard title="Template Menu Tersimpan" desc="Klik pakai untuk menyalin komposisi template ke tanggal aktif">
            {templates.length === 0 ? (
              <p className="text-xs text-muted-foreground">Belum ada template menu tersimpan.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="p-3.5 rounded-[7px] border border-border bg-muted/70 space-y-2"
                  >
                    <span className="text-xs font-bold text-foreground block">{tpl.template_name || tpl.nama_menu}</span>
                    <span className="text-[11px] text-gray-500 block line-clamp-2">{tpl.nama_menu}</span>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditorForDate(formTanggal, { ...tpl, id: "" })}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-primary hover:bg-primaryemphasis text-white flex items-center gap-1"
                      >
                        <Copy size={11} /> Pakai Template
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMenu(tpl.id)}
                        className="text-[11px] font-bold p-1 text-red-500 ml-auto"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ComponentCard>
        </div>
      )}

      {/* ─── MODAL: TARGET GIZI & PAGU PERIODE ─────────────────────────────── */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card rounded-[7px] border border-border max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-foreground">
                Target Gizi & Pagu Periode
              </h3>
              <button type="button" onClick={() => setShowConfigModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-gray-500 block mb-1">Pagu Porsi Kecil (Rp)</label>
                <input
                  type="number"
                  value={periodConfig.price_portion_kecil}
                  onChange={(e) => setPeriodConfig({ ...periodConfig, price_portion_kecil: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Pagu Porsi Besar (Rp)</label>
                <input
                  type="number"
                  value={periodConfig.price_portion_besar}
                  onChange={(e) => setPeriodConfig({ ...periodConfig, price_portion_besar: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Target Kalori Kecil (kkal)</label>
                <input
                  type="number"
                  value={periodConfig.calories_kecil}
                  onChange={(e) => setPeriodConfig({ ...periodConfig, calories_kecil: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Target Kalori Besar (kkal)</label>
                <input
                  type="number"
                  value={periodConfig.calories_besar}
                  onChange={(e) => setPeriodConfig({ ...periodConfig, calories_besar: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Target Protein Kecil (g)</label>
                <input
                  type="number"
                  value={periodConfig.protein_kecil}
                  onChange={(e) => setPeriodConfig({ ...periodConfig, protein_kecil: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Target Protein Besar (g)</label>
                <input
                  type="number"
                  value={periodConfig.protein_besar}
                  onChange={(e) => setPeriodConfig({ ...periodConfig, protein_besar: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="px-4 py-2 rounded-[7px] border border-border text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSavePeriodConfig}
                className="px-4 py-2 rounded-[7px] bg-primary text-white text-xs font-bold"
              >
                Simpan Pengaturan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: TRANSFER (SALIN / TUKAR MENU) ──────────────────────────── */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card rounded-[7px] border border-border max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-foreground">
                Asisten Salin / Tukar Menu
              </h3>
              <button type="button" onClick={() => setShowTransferModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="flex gap-2">
              {(
                [
                  ["copy", "Salin (Copy)"],
                  ["swap", "Tukar (Swap)"],
                ] as const
              ).map(([act, lbl]) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setTransferAction(act)}
                  className={`flex-1 py-2 rounded-[7px] text-xs font-bold border ${
                    transferAction === act
                      ? "bg-primary text-white border-primary"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-gray-500 block mb-1">Tanggal Sumber</label>
                <input
                  type="date"
                  value={transferSourceDate}
                  onChange={(e) => setTransferSourceDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Tanggal Tujuan</label>
                <input
                  type="date"
                  value={transferTargetDate}
                  onChange={(e) => setTransferTargetDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-[7px] border border-border font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="px-4 py-2 rounded-[7px] border border-border text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleTransferMenu}
                className="px-4 py-2 rounded-[7px] bg-primary text-white text-xs font-bold"
              >
                Proses
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL: SIMPAN TEMPLATE ────────────────────────────────────────── */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card rounded-[7px] border border-border max-w-sm w-full p-5 space-y-4">
            <h3 className="text-base font-black text-foreground">Simpan sebagai Template</h3>
            <input
              type="text"
              value={templateNameInput}
              onChange={(e) => setTemplateNameInput(e.target.value)}
              placeholder="Nama Template Menu..."
              className="w-full px-3 py-2 rounded-[7px] border border-border text-xs font-bold"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="px-4 py-2 rounded-[7px] border border-border text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleSaveMenu(true)}
                className="px-4 py-2 rounded-[7px] bg-primary text-white text-xs font-bold"
              >
                Simpan Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
