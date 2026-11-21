"use client";

import React, { useState, useMemo, useCallback, useEffect, useSyncExternalStore } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Flame,
  Globe,
  HelpCircle,
  History,
  Info,
  LayoutDashboard,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Upload,
  User,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";

import { useLaporanRealtime } from "@/lib/hooks/useLaporanRealtime";
import { useSppgManager } from "@/hooks/useSppgManager";
import { useReportForm } from "@/hooks/useReportForm";
import { useStickerManager } from "@/hooks/useStickerManager";
import { fetchKelompokListApi } from "@/lib/api/kelompok";
import { fetchBeneficiaryListApi } from "@/lib/api/penerima";
import { downloadTemplateCsv } from "@/lib/csv";
import { KATEGORI_OPTIONS, getSubKategoriOptions } from "@/lib/penerima-options";
import {
  DEFAULT_GEMINI_MODELS_TEXT,
  formatGeminiModels,
  parseGeminiModels,
  type AvailableModel,
  type ModelTestResult,
} from "@/lib/gemini-models";

// Feature Tabs
import DashboardOverviewTab from "@/components/features/dashboard/DashboardOverviewTab";
import LaporanFormTab from "@/components/features/reports/LaporanFormTab";
import RiwayatLaporanTab from "@/components/features/reports/RiwayatLaporanTab";
import ReportPreviewModal from "@/components/features/reports/ReportPreviewModal";
import ReportDetailModal from "@/components/features/reports/ReportDetailModal";
import StikerTab from "@/components/features/stiker/StikerTab";
import StickerPrintRoot from "@/components/features/stiker/StickerPrintRoot";
import WeeklyReportView from "@/components/WeeklyReportView";
import SppgTab from "@/components/features/sppg/SppgTab";
import PenerimaTab from "@/components/features/penerima/PenerimaTab";
import RekapTab from "@/components/features/rekap/RekapTab";
import SettingsTab from "@/components/features/settings/SettingsTab";
import MBGMaker from "@/components/MBGMaker";

// UI Components
import SbModal from "@/components/ui/SbModal";

// Types
import type { Report } from "@/types/report";
import type { SppgData } from "@/types/sppg";
import type { KelompokData, BeneficiaryData } from "@/types/penerima";
import type { DashboardTab, DashboardMetrics, ToastType, ToastCallback } from "@/types/dashboard";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Theme external store — single source of truth synced with the `light`/`dark` class on <html>
let themeSnapshot: "dark" | "light" = "dark";
const themeListeners = new Set<() => void>();

function setThemeSnapshot(next: "dark" | "light") {
  if (themeSnapshot !== next) {
    themeSnapshot = next;
    themeListeners.forEach((listener) => listener());
  }
}

function subscribeTheme(onChange: () => void) {
  themeListeners.add(onChange);
  return () => {
    themeListeners.delete(onChange);
  };
}

function getThemeSnapshot() {
  return themeSnapshot;
}

const VALID_TABS: readonly DashboardTab[] = [
  "dashboard",
  "laporan",
  "mingguan",
  "riwayat",
  "sppg",
  "penerima",
  "rekap",
  "stiker",
  "menu",
  "pengaturan",
] as const;

function isValidTab(tab: string | null): tab is DashboardTab {
  return VALID_TABS.includes(tab as DashboardTab);
}

export default function Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabFromUrl = searchParams.get("tab");
  const activeTab: DashboardTab = isValidTab(tabFromUrl) ? tabFromUrl : "dashboard";

  const setActiveTab = useCallback(
    (nextTab: DashboardTab) => {
      const params = new URLSearchParams(searchParams.toString());
      if (nextTab === "dashboard") {
        params.delete("tab");
      } else {
        params.set("tab", nextTab);
      }
      const query = params.toString();
      const targetUrl = query ? `${pathname}?${query}` : pathname;
      router.push(targetUrl, { scroll: false });
    },
    [pathname, router, searchParams]
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const [selectedReport, setSelectedReport] = useState<Report | null>(null);

  // Realtime reports
  const { reports: dbReports, setReports: setDbReports, loading: reportsLoading } = useLaporanRealtime();

  // Toast notification
  const [settingsToast, setSettingsToast] = useState<{ show: boolean; message: string; type: ToastType }>({
    show: false,
    message: "",
    type: "success",
  });

  const showSettingsToast: ToastCallback = useCallback((message: string, type: ToastType = "success") => {
    setSettingsToast({ show: true, message, type });
    setTimeout(() => setSettingsToast((prev) => ({ ...prev, show: false })), 4000);
  }, []);

  // SPPG Manager Hook
  const handleSppgLoaded = useCallback((list: SppgData[]) => {
    // optional hook on SPPG load
  }, []);

  const sppgManager = useSppgManager({
    showToast: showSettingsToast,
    onLoaded: handleSppgLoaded,
  });

  const {
    sppgList,
    loadingSppg,
    sppgForm,
    setSppgForm,
    editingSppgId,
    setEditingSppgId,
    showSppgModal,
    setShowSppgModal,
    sppgSubmitting,
    sppgSearch,
    setSppgSearch,
    fetchSppgList,
    handleSaveSppg,
    handleEditSppg,
    handleDeleteSppg,
  } = sppgManager;

  // Report Form Manager Hook
  const reportForm = useReportForm({
    sppgList,
    showToast: showSettingsToast,
  });

  // Standalone Sticker Manager Hook
  const stickerManager = useStickerManager({
    sppgList,
    showToast: showSettingsToast,
  });

  // Map DB reports to Report structure
  const reportsList = useMemo<Report[]>(() => {
    return dbReports.map((r) => {
      let statusStr: "Draft" | "Approved" | "Sent" = "Draft";
      if (r.status?.toUpperCase() === "SENT") statusStr = "Sent";
      if (r.status?.toUpperCase() === "APPROVED") statusStr = "Approved";

      const large = r.porsi_besar || 0;
      const small = r.porsi_kecil || 0;
      const b3 = r.extracted_data?.B3 || {};
      const balita = b3.Balita || 0;
      const bumil = b3.Bumil || 0;
      const busui = b3.Busui || 0;
      const total = large + small + balita + bumil + busui;

      let dateStr = r.tanggal || "";
      if (!dateStr && r.created_at) {
        dateStr = r.created_at.split("T")[0];
      }

      const sppgName = r.extracted_data?.sppg_name || "SPPG Wilayah";
      const location = r.extracted_data?.sppg_address || "Operasional Lapangan";

      const rawGb = r.extracted_data?.["Porsi Besar"] || r.extracted_data?.gizi_besar || null;
      const rawGk = r.extracted_data?.["Porsi Kecil"] || r.extracted_data?.gizi_kecil || null;

      const giziBesar = rawGb
        ? {
            Energi: Number(rawGb.Energi ?? rawGb.energi ?? r.energi ?? 0),
            Protein: Number(rawGb.Protein ?? rawGb.protein ?? r.protein ?? 0),
            Lemak: Number(rawGb.Lemak ?? rawGb.lemak ?? r.lemak ?? 0),
            Karbohidrat: Number(rawGb.Karbohidrat ?? rawGb.karbohidrat ?? r.karbohidrat ?? 0),
            Serat: Number(rawGb.Serat ?? rawGb.serat ?? r.serat ?? 0),
          }
        : r.energi || r.protein || r.lemak || r.karbohidrat || r.serat
        ? {
            Energi: Number(r.energi || 0),
            Protein: Number(r.protein || 0),
            Lemak: Number(r.lemak || 0),
            Karbohidrat: Number(r.karbohidrat || 0),
            Serat: Number(r.serat || 0),
          }
        : undefined;

      const giziKecil = rawGk
        ? {
            Energi: Number(rawGk.Energi ?? rawGk.energi ?? 0),
            Protein: Number(rawGk.Protein ?? rawGk.protein ?? 0),
            Lemak: Number(rawGk.Lemak ?? rawGk.lemak ?? 0),
            Karbohidrat: Number(rawGk.Karbohidrat ?? rawGk.karbohidrat ?? 0),
            Serat: Number(rawGk.Serat ?? rawGk.serat ?? 0),
          }
        : undefined;

      return {
        id: r.id,
        date: dateStr || new Date().toISOString().split("T")[0],
        sppgName,
        location,
        totalBeneficiaries: total,
        largePortions: large,
        smallPortions: small,
        status: statusStr,
        menu: r.menu || "Belum ditentukan",
        picName: r.extracted_data?.PIC || "Petugas",
        picPhone: r.whatsapp_from || "Dashboard",
        distributionTime: r.created_at
          ? new Date(r.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
          : "11:30 WIB",
        temperatureServed: "62°C",
        notes: r.raw_message || undefined,
        photoUrl: r.photo_url || undefined,
        posterUrl: r.poster_url || undefined,
        balita,
        bumil,
        busui,
        giziBesar,
        giziKecil,
      };
    });
  }, [dbReports]);

  const reports = reportsList;

  // Caption generator for report modal & sharing
  const generateReportCaption = useCallback((report: Report): string => {
    const d = report.date ? new Date(report.date + "T00:00:00") : new Date();
    const dateFormatted = d.toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const balita = report.balita ?? 0;
    const bumil = report.bumil ?? 0;
    const busui = report.busui ?? 0;
    const total = report.largePortions + report.smallPortions + balita + bumil + busui;
    const gb = report.giziBesar;
    const gk = report.giziKecil;

    let caption =
      `*LAPORAN HARIAN MBG (MAKANAN BERGIZI GRATIS)*\n\n` +
      `*SPPG:* ${report.sppgName}\n` +
      `*Tanggal:* ${dateFormatted}\n` +
      `*Menu:* ${report.menu}\n` +
      `*Jumlah Penerima:* ${total} Orang\n` +
      `   - Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik): ${report.largePortions} Orang\n` +
      `   - Porsi Kecil (PAUD-TK, SD Kelas 1-3): ${report.smallPortions} Orang\n` +
      `   - B3 Balita: ${balita} Anak\n` +
      `   - B3 Bumil: ${bumil} Ibu\n` +
      `   - B3 Busui: ${busui} Ibu\n\n`;

    if (gb) {
      caption +=
        `*Nilai Gizi Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik):*\n` +
        `   - Energi: ${gb.Energi || 0} kcal\n` +
        `   - Protein: ${gb.Protein || 0} g\n` +
        `   - Lemak: ${gb.Lemak || 0} g\n` +
        `   - Karbohidrat: ${gb.Karbohidrat || 0} g\n` +
        `   - Serat: ${gb.Serat || 0} g\n\n`;
    }

    if (gk) {
      caption +=
        `*Nilai Gizi Porsi Kecil (PAUD-TK, SD Kelas 1-3):*\n` +
        `   - Energi: ${gk.Energi || 0} kcal\n` +
        `   - Protein: ${gk.Protein || 0} g\n` +
        `   - Lemak: ${gk.Lemak || 0} g\n` +
        `   - Karbohidrat: ${gk.Karbohidrat || 0} g\n` +
        `   - Serat: ${gk.Serat || 0} g\n\n`;
    }

    caption += `Dikirim dengan hormat untuk mewujudkan Generasi Emas Indonesia 2045.`;
    return caption;
  }, []);

  // Theme State
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => "dark" as const);

  useEffect(() => {
    const applied: "dark" | "light" = document.documentElement.classList.contains("light") ? "light" : "dark";
    setThemeSnapshot(applied);
  }, []);

  useEffect(() => {
    if (theme === "light") {
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
    } else {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", theme === "light" ? "#f8fafc" : "#0f172a");
    }
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("mbg_theme", nextTheme);
    } catch {
      // ignore
    }
    setThemeSnapshot(nextTheme);
  };

  // Open sticker from report item
  const openStickerFromReport = useCallback(
    (rep: Report) => {
      stickerManager.loadReportIntoSticker(rep);
      stickerManager.setSelectedReportId(rep.id);
      setActiveTab("stiker");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [stickerManager]
  );

  // Settings & Gemini State
  const [geminiApiKeyInput, setGeminiApiKeyInput] = useState("");
  const [isSavingGeminiKey, setIsSavingGeminiKey] = useState(false);
  const [showGeminiKeySecret, setShowGeminiKeySecret] = useState(false);
  const [geminiModelsInput, setGeminiModelsInput] = useState(DEFAULT_GEMINI_MODELS_TEXT);
  const [isSavingGeminiModels, setIsSavingGeminiModels] = useState(false);
  const [availableModels, setAvailableModels] = useState<AvailableModel[]>([]);
  const [isDetectingModels, setIsDetectingModels] = useState(false);
  const [modelTestResults, setModelTestResults] = useState<Record<string, ModelTestResult>>({});
  const [isTestingModel, setIsTestingModel] = useState<string | null>(null);

  const handleSaveGeminiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingGeminiKey(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "gemini_api_key", value: geminiApiKeyInput.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        showSettingsToast("Gemini API Key berhasil disimpan!", "success");
      } else {
        showSettingsToast(json.error || "Gagal menyimpan Gemini API Key.", "error");
      }
    } catch {
      showSettingsToast("Terjadi kesalahan saat menyimpan pengaturan.", "error");
    } finally {
      setIsSavingGeminiKey(false);
    }
  };

  const handleSaveGeminiModels = async (e: React.FormEvent) => {
    e.preventDefault();
    const models = parseGeminiModels(geminiModelsInput);
    if (models.length === 0) {
      showSettingsToast("Masukkan minimal satu model ID Gemini yang valid.", "error");
      return;
    }
    setIsSavingGeminiModels(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "gemini_models", value: formatGeminiModels(models) }),
      });
      const json = await res.json();
      if (json.success) {
        setGeminiModelsInput(formatGeminiModels(models));
        showSettingsToast("Daftar model Gemini berhasil disimpan!", "success");
      } else {
        showSettingsToast(json.error || "Gagal menyimpan daftar model Gemini.", "error");
      }
    } catch {
      showSettingsToast("Terjadi kesalahan saat menyimpan daftar model Gemini.", "error");
    } finally {
      setIsSavingGeminiModels(false);
    }
  };

  const handleResetGeminiModels = async () => {
    setGeminiModelsInput(DEFAULT_GEMINI_MODELS_TEXT);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "gemini_models", value: DEFAULT_GEMINI_MODELS_TEXT }),
      });
      const json = await res.json();
      if (json.success) {
        showSettingsToast("Daftar model Gemini dikembalikan ke default.", "success");
      } else {
        showSettingsToast(json.error || "Gagal mengembalikan daftar model Gemini.", "error");
      }
    } catch {
      showSettingsToast("Terjadi kesalahan saat mengembalikan daftar model Gemini.", "error");
    }
  };

  const handleDetectModels = async () => {
    setIsDetectingModels(true);
    try {
      const res = await fetch("/api/ai/models");
      const json = await res.json();
      if (json.status === "success" && Array.isArray(json.models)) {
        setAvailableModels(json.models as AvailableModel[]);
        showSettingsToast(`${json.models.length} model Gemini terdeteksi.`, "success");
      } else {
        showSettingsToast(json.message || "Gagal mendeteksi daftar model Gemini.", "error");
      }
    } catch {
      showSettingsToast("Terjadi kesalahan saat mendeteksi model Gemini.", "error");
    } finally {
      setIsDetectingModels(false);
    }
  };

  const handleTestModel = async (model: string) => {
    setIsTestingModel(model);
    try {
      const res = await fetch("/api/ai/test-model", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model }),
      });
      const json = await res.json();
      const result: ModelTestResult = {
        ok: Boolean(json.ok),
        model,
        modelVersion: json.modelVersion ?? null,
        latencyMs: Number(json.latencyMs) || 0,
        error: json.error ?? null,
      };
      setModelTestResults((prev) => ({ ...prev, [model]: result }));
      const reason = result.error
        ? result.error.charAt(0).toUpperCase() + result.error.slice(1)
        : "tidak diketahui";
      showSettingsToast(
        result.ok ? `${model} siap dipakai (${result.latencyMs} ms).` : `${model} gagal: ${reason}`,
        result.ok ? "success" : "error"
      );
    } catch {
      showSettingsToast("Terjadi kesalahan saat menguji model.", "error");
    } finally {
      setIsTestingModel(null);
    }
  };

  // Penerima Manfaat & Kelompok States
  const JENIS_KELOMPOK = ["Sekolah", "Posyandu", "PKBM", "PES", "Lainnya"];
  const [kelompokList, setKelompokList] = useState<KelompokData[]>([]);
  const [loadingKelompok, setLoadingKelompok] = useState(false);
  const [kelompokForm, setKelompokForm] = useState<KelompokData>({
    sppg_id: null,
    nama_kelompok: "",
    jenis: "Sekolah",
    kode: "",
    kategori: "",
    nama_kader: "",
    telepon: "",
    email: "",
    alamat: "",
    kontak: "",
    catatan: "",
  });
  const [editingKelompokId, setEditingKelompokId] = useState<string | null>(null);
  const [showKelompokModal, setShowKelompokModal] = useState(false);
  const [showKpmImportModal, setShowKpmImportModal] = useState(false);
  const [kpmImportSppgId, setKpmImportSppgId] = useState<string>("");
  const [kpmImportFile, setKpmImportFile] = useState<File | null>(null);
  const [kpmImportRows, setKpmImportRows] = useState<Record<string, string>[]>([]);
  const [kpmImportHeaders, setKpmImportHeaders] = useState<string[]>([]);
  const [kpmImportErrors, setKpmImportErrors] = useState<{ row: number; reason: string }[]>([]);
  const [kpmImporting, setKpmImporting] = useState(false);

  const [kelompokSubmitting, setKelompokSubmitting] = useState(false);
  const [kelompokFilterSppg, setKelompokFilterSppg] = useState<string>("");

  const [beneficiaryList, setBeneficiaryList] = useState<BeneficiaryData[]>([]);
  const [loadingBeneficiary, setLoadingBeneficiary] = useState(false);
  const [beneficiaryForm, setBeneficiaryForm] = useState<BeneficiaryData>({
    sppg_id: null,
    kelompok_id: null,
    nama_lengkap: "",
    tanggal_lahir: "",
    gender: "",
    nik: "",
    identity_type: "nik",
    identity_code: "",
    kategori: "",
    sub_kategori: "",
    status: "Aktif",
    tanggal_mulai: "",
    tanggal_berhenti: "",
    catatan: "",
  });
  const [editingBeneficiaryId, setEditingBeneficiaryId] = useState<string | null>(null);
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);
  const [beneficiarySubmitting, setBeneficiarySubmitting] = useState(false);
  const [beneficiarySearch, setBeneficiarySearch] = useState("");
  const [beneficiaryFilterSppg, setBeneficiaryFilterSppg] = useState<string>("");
  const [beneficiaryFilterKategori, setBeneficiaryFilterKategori] = useState<string>("");
  const [beneficiaryFilterStatus, setBeneficiaryFilterStatus] = useState<string>("");
  const [beneficiaryView, setBeneficiaryView] = useState<"kelompok" | "individu">("kelompok");

  const [showImportModal, setShowImportModal] = useState(false);
  const [importSppgId, setImportSppgId] = useState<string>("");
  const [importKelompokId, setImportKelompokId] = useState<string>("");
  const [importAutoCreate, setImportAutoCreate] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<Record<string, string>[]>([]);
  const [importHeaders, setImportHeaders] = useState<string[]>([]);
  const [importErrors, setImportErrors] = useState<{ row: number; reason: string }[]>([]);
  const [importing, setImporting] = useState(false);

  // Settings mockups
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const userProfile = {
    name: "Puput",
    email: "admin@mbg-sppg.go.id",
    region: "Lombok Timur",
  };

  // Initial load for SPPG and settings
  useEffect(() => {
    fetchSppgList();
    async function loadKey() {
      try {
        const res = await fetch("/api/settings?key=gemini_api_key");
        const json = await res.json();
        if (json.value) setGeminiApiKeyInput(json.value);
      } catch {
        // ignore
      }
    }
    async function loadModels() {
      try {
        const res = await fetch("/api/settings?key=gemini_models");
        const json = await res.json();
        const models = parseGeminiModels(json.value);
        if (models.length > 0) setGeminiModelsInput(formatGeminiModels(models));
      } catch {
        // ignore
      }
    }
    loadKey();
    loadModels();
  }, [fetchSppgList]);

  // Fetch Kelompok and Beneficiaries when on Penerima Tab
  const fetchKelompokList = useCallback(async () => {
    setLoadingKelompok(true);
    try {
      const data = await fetchKelompokListApi(kelompokFilterSppg);
      setKelompokList(data);
    } catch {
      showSettingsToast("Gagal memuat kelompok penerima manfaat.", "error");
    } finally {
      setLoadingKelompok(false);
    }
  }, [kelompokFilterSppg, showSettingsToast]);

  const fetchBeneficiaryList = useCallback(async () => {
    setLoadingBeneficiary(true);
    try {
      const data = await fetchBeneficiaryListApi({
        sppgId: beneficiaryFilterSppg,
        kategori: beneficiaryFilterKategori,
        status: beneficiaryFilterStatus,
        q: beneficiarySearch,
      });
      setBeneficiaryList(data);
    } catch {
      showSettingsToast("Gagal memuat penerima manfaat.", "error");
    } finally {
      setLoadingBeneficiary(false);
    }
  }, [beneficiaryFilterSppg, beneficiaryFilterKategori, beneficiaryFilterStatus, beneficiarySearch, showSettingsToast]);

  useEffect(() => {
    if (activeTab === "penerima") {
      fetchKelompokList();
      fetchBeneficiaryList();
    }
  }, [activeTab, fetchKelompokList, fetchBeneficiaryList]);

  // Metrics Calculation
  const metrics: DashboardMetrics = useMemo(() => {
    return reports.reduce(
      (acc, r) => {
        acc.total += r.totalBeneficiaries;
        acc.large += r.largePortions;
        acc.small += r.smallPortions;
        acc.balita += r.balita ?? 0;
        acc.bumil += r.bumil ?? 0;
        acc.busui += r.busui ?? 0;
        return acc;
      },
      { total: 0, large: 0, small: 0, balita: 0, bumil: 0, busui: 0 }
    );
  }, [reports]);

  const todayCount = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return reports.filter((r) => r.date === today).length;
  }, [reports]);

  const activeSppgCount = useMemo(() => new Set(reports.map((r) => r.sppgName)).size, [reports]);

  const b3Totals = useMemo(
    () =>
      reports.reduce(
        (acc, r) => ({
          balita: acc.balita + (r.balita ?? 0),
          bumil: acc.bumil + (r.bumil ?? 0),
          busui: acc.busui + (r.busui ?? 0),
        }),
        { balita: 0, bumil: 0, busui: 0 }
      ),
    [reports]
  );

  // Update status from modal detail
  const updateReportStatus = async (id: string, nextStatus: "Draft" | "Approved" | "Sent") => {
    try {
      let dbStatus = "DRAFT";
      if (nextStatus === "Sent") dbStatus = "SENT";
      if (nextStatus === "Approved") dbStatus = "APPROVED";

      const isDbReport = dbReports.some((r) => r.id === id);
      if (isDbReport) {
        setDbReports((prev) => prev.map((r) => (r.id === id ? { ...r, status: dbStatus } : r)));
        const res = await fetch("/api/reports", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status: dbStatus }),
        });
        if (!res.ok) throw new Error("Gagal mengupdate database");
      }
      setSelectedReport((prev) => (prev && prev.id === id ? { ...prev, status: nextStatus } : prev));
      showSettingsToast(`Status laporan berhasil diubah ke ${nextStatus}!`, "success");
    } catch {
      showSettingsToast("Gagal memperbarui status laporan.", "error");
    }
  };

  // Delete report handler
  const handleDeleteReport = async (reportId: string) => {
    if (!confirm("Yakin ingin menghapus laporan ini? Tindakan ini tidak dapat dibatalkan.")) return;
    try {
      const res = await fetch(`/api/reports?id=${reportId}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        setDbReports((prev) => prev.filter((r) => r.id !== reportId));
        showSettingsToast("Laporan berhasil dihapus.", "success");
      } else {
        alert("Gagal menghapus: " + json.message);
      }
    } catch {
      alert("Terjadi kesalahan saat menghapus laporan.");
    }
  };

  // Kelompok CRUD Handlers
  const handleSaveKelompok = async () => {
    if (!kelompokForm.nama_kelompok.trim()) {
      alert("Nama kelompok wajib diisi!");
      return;
    }
    if (!kelompokForm.sppg_id) {
      alert("SPPG wajib dipilih!");
      return;
    }
    setKelompokSubmitting(true);
    try {
      const method = editingKelompokId ? "PUT" : "POST";
      const body = editingKelompokId ? { id: editingKelompokId, ...kelompokForm } : kelompokForm;
      const res = await fetch("/api/kelompok-penerima-manfaat", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showSettingsToast(editingKelompokId ? "Kelompok diperbarui." : "Kelompok ditambahkan.", "success");
        setKelompokForm({
          sppg_id: kelompokForm.sppg_id,
          nama_kelompok: "",
          jenis: "Sekolah",
          kode: "",
          kategori: "",
          nama_kader: "",
          telepon: "",
          email: "",
          alamat: "",
          kontak: "",
          catatan: "",
        });
        setEditingKelompokId(null);
        setShowKelompokModal(false);
        fetchKelompokList();
      } else {
        alert("Gagal menyimpan kelompok: " + (json.message || "Unknown"));
      }
    } catch (err: unknown) {
      alert("Error: " + (err instanceof Error ? err.message : "Terjadi kesalahan internal."));
    } finally {
      setKelompokSubmitting(false);
    }
  };

  const handleEditKelompok = (k: KelompokData) => {
    setKelompokForm({
      id: k.id,
      sppg_id: k.sppg_id || null,
      nama_kelompok: k.nama_kelompok || "",
      jenis: k.jenis || "Sekolah",
      kode: k.kode || "",
      kategori: k.kategori || "",
      nama_kader: k.nama_kader || "",
      telepon: k.telepon || "",
      email: k.email || "",
      alamat: k.alamat || "",
      kontak: k.kontak || "",
      catatan: k.catatan || "",
    });
    setEditingKelompokId(k.id || null);
    setShowKelompokModal(true);
  };

  const handleDeleteKelompok = async (id: string) => {
    if (!confirm("Hapus kelompok ini? Individu terkait tidak akan ikut terhapus.")) return;
    try {
      const res = await fetch(`/api/kelompok-penerima-manfaat?id=${id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showSettingsToast("Kelompok dihapus.", "success");
        fetchKelompokList();
        fetchBeneficiaryList();
      } else {
        alert("Gagal menghapus kelompok: " + json.message);
      }
    } catch (err: unknown) {
      alert("Error: " + (err instanceof Error ? err.message : "Terjadi kesalahan internal."));
    }
  };

  // Beneficiary Handlers
  const handleSaveBeneficiary = async () => {
    if (!beneficiaryForm.nama_lengkap.trim()) {
      alert("Nama lengkap wajib diisi!");
      return;
    }
    if (!beneficiaryForm.sppg_id) {
      alert("SPPG wajib dipilih!");
      return;
    }
    if (!beneficiaryForm.kategori.trim() || !beneficiaryForm.sub_kategori.trim()) {
      alert("Kategori dan sub kategori wajib diisi!");
      return;
    }
    setBeneficiarySubmitting(true);
    try {
      const method = editingBeneficiaryId ? "PUT" : "POST";
      const body = editingBeneficiaryId ? { id: editingBeneficiaryId, ...beneficiaryForm } : beneficiaryForm;
      const res = await fetch("/api/penerima-manfaat", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showSettingsToast(editingBeneficiaryId ? "Penerima diperbarui." : "Penerima ditambahkan.", "success");
        setBeneficiaryForm({
          sppg_id: beneficiaryForm.sppg_id,
          kelompok_id: null,
          nama_lengkap: "",
          tanggal_lahir: "",
          gender: "",
          nik: "",
          identity_type: "nik",
          identity_code: "",
          kategori: "",
          sub_kategori: "",
          status: "Aktif",
          tanggal_mulai: "",
          tanggal_berhenti: "",
          catatan: "",
        });
        setEditingBeneficiaryId(null);
        setShowBeneficiaryModal(false);
        fetchBeneficiaryList();
      } else {
        alert("Gagal menyimpan penerima: " + (json.message || "Unknown"));
      }
    } catch (err: unknown) {
      alert("Error: " + (err instanceof Error ? err.message : "Terjadi kesalahan internal."));
    } finally {
      setBeneficiarySubmitting(false);
    }
  };

  const handleEditBeneficiary = (b: BeneficiaryData) => {
    setBeneficiaryForm({
      id: b.id,
      sppg_id: b.sppg_id || null,
      kelompok_id: b.kelompok_id || null,
      nama_lengkap: b.nama_lengkap || "",
      tanggal_lahir: b.tanggal_lahir || "",
      gender: b.gender || "",
      nik: b.nik || "",
      identity_type: b.identity_type || "nik",
      identity_code: b.identity_code || "",
      kategori: b.kategori || "",
      sub_kategori: b.sub_kategori || "",
      status: b.status || "Aktif",
      tanggal_mulai: b.tanggal_mulai || "",
      tanggal_berhenti: b.tanggal_berhenti || "",
      catatan: b.catatan || "",
    });
    setEditingBeneficiaryId(b.id || null);
    setShowBeneficiaryModal(true);
  };

  const handleDeleteBeneficiary = async (id: string) => {
    if (!confirm("Hapus penerima manfaat ini?")) return;
    try {
      const res = await fetch(`/api/penerima-manfaat?id=${id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showSettingsToast("Penerima dihapus.", "success");
        fetchBeneficiaryList();
      } else {
        alert("Gagal menghapus penerima: " + json.message);
      }
    } catch (err: unknown) {
      alert("Error: " + (err instanceof Error ? err.message : "Terjadi kesalahan internal."));
    }
  };

  return (
    <>
      <div id="app-root" className="min-h-screen bg-[#f8f9fc] dark:bg-[#111827] text-[#5a5c69] dark:text-[#d1d5db] font-sans flex antialiased">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-xs transition-opacity"
          />
        )}

        {/* --- SIDEBAR (SB ADMIN 2 GRADIENT) --- */}
        <aside
          className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col transition-all duration-300 ease-in-out select-none shadow-xl ${
            sidebarCollapsed ? "w-16" : "w-64"
          } ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
          style={{
            background: "linear-gradient(180deg, #4e73df 10%, #224abe 100%)",
          }}
        >
          {/* Brand Header */}
          <div className="h-16 flex items-center justify-between px-4 border-b border-white/15 shrink-0">
            <button
              onClick={() => {
                setActiveTab("dashboard");
                setSidebarOpen(false);
              }}
              className="flex items-center gap-3 text-white font-extrabold tracking-wider overflow-hidden group text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full bg-white/10 group-hover:bg-white/20 flex items-center justify-center shrink-0 border border-white/20 transition-all">
                <UtensilsCrossed size={18} className="text-white" />
              </div>
              {!sidebarCollapsed && (
                <div className="leading-tight">
                  <span className="text-sm block font-black uppercase text-white drop-shadow-xs">MBG REPORTER</span>
                  <span className="text-[10px] text-white/70 font-semibold tracking-normal">Badan Gizi Nasional</span>
                </div>
              )}
            </button>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white/70 hover:text-white p-1 rounded-sm"
            >
              <X size={18} />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin scrollbar-thumb-white/20">
            {!sidebarCollapsed && (
              <div className="px-3 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-white/40">
                MENU UTAMA
              </div>
            )}
            <button
              onClick={() => {
                setActiveTab("dashboard");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "dashboard"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Dashboard"
            >
              <LayoutDashboard size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Dashboard</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("laporan");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "laporan"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Laporan Harian"
            >
              <ClipboardList size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Laporan Harian</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("mingguan");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "mingguan"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Laporan Mingguan"
            >
              <FileText size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Laporan Mingguan</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("riwayat");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "riwayat"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Riwayat Laporan"
            >
              <Clock size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Riwayat Laporan</span>}
            </button>

            <hr className="border-t border-white/15 my-2 mx-2" />

            {/* Section: MASTER DATA */}
            {!sidebarCollapsed && (
              <div className="px-3 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-white/40">
                MASTER DATA
              </div>
            )}
            <button
              onClick={() => {
                setActiveTab("sppg");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "sppg"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Data SPPG"
            >
              <Database size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Data SPPG</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("penerima");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "penerima"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Penerima Manfaat"
            >
              <Users size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Penerima Manfaat</span>}
            </button>

            <hr className="border-t border-white/15 my-2 mx-2" />

            {/* Section: FITUR PENDUKUNG */}
            {!sidebarCollapsed && (
              <div className="px-3 pt-1 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-white/40">
                FITUR PENDUKUNG
              </div>
            )}
            <button
              onClick={() => {
                setActiveTab("rekap");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "rekap"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Rekap Distribusi"
            >
              <FileSpreadsheet size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Rekap Distribusi</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("stiker");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "stiker"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Stiker Ompreng"
            >
              <Printer size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Stiker Ompreng</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("menu");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "menu"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="MBG Maker (AI)"
            >
              <Sparkles size={18} className="shrink-0 text-amber-300" />
              {!sidebarCollapsed && <span className="text-xs font-bold text-amber-200">MBG Maker (AI)</span>}
            </button>

            <button
              onClick={() => {
                setActiveTab("pengaturan");
                setSidebarOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 whitespace-nowrap overflow-hidden ${
                activeTab === "pengaturan"
                  ? "bg-white/20 text-white font-bold shadow-sm"
                  : "text-white/80 hover:bg-white/10 hover:text-white font-semibold"
              }`}
              title="Pengaturan"
            >
              <Settings size={18} className="shrink-0" />
              {!sidebarCollapsed && <span className="text-xs">Pengaturan</span>}
            </button>
          </nav>

          {/* Sidebar Collapse Toggle */}
          <div className="hidden lg:flex items-center justify-center p-3 border-t border-white/15">
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
              title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
            >
              {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
        </aside>

        {/* --- MAIN CONTENT WRAPPER --- */}
        <div
          className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ${
            sidebarCollapsed ? "lg:ml-16" : "lg:ml-64"
          }`}
        >
          {/* Topbar Header (SB Admin 2) */}
          <header className="h-16 bg-white dark:bg-[#1f2937] border-b border-[#e3e6f0] dark:border-gray-800 shadow-xs flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-md text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                title="Buka Menu"
              >
                <PanelLeftOpen size={20} />
              </button>
              <button
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="hidden lg:flex p-2 rounded-md text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
              </button>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Theme Toggle Button */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-full text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                title={theme === "dark" ? "Mode Terang" : "Mode Gelap"}
              >
                {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              </button>

              <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-1" />

              {/* User Avatar */}
              <div className="flex items-center gap-2 pl-1">
                <div className="w-8 h-8 rounded-full bg-[#4e73df] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                  P
                </div>
                <div className="hidden sm:block text-left">
                  <span className="text-xs font-bold text-gray-700 dark:text-gray-200 block leading-tight">
                    {userProfile.name}
                  </span>
                  <span className="text-[10px] text-gray-400 block leading-tight">Admin SPPG</span>
                </div>
              </div>
            </div>
          </header>

          {/* Main Body Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Toast Notification */}
            {settingsToast.show && (
              <div
                className={`fixed top-20 right-6 z-50 p-4 rounded-md shadow-lg border text-xs font-bold flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200 ${
                  settingsToast.type === "success"
                    ? "bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"
                    : settingsToast.type === "info"
                    ? "bg-blue-50 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700"
                    : "bg-rose-50 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700"
                }`}
              >
                {settingsToast.type === "success" ? <CheckCircle2 size={16} /> : <Info size={16} />}
                <span>{settingsToast.message}</span>
              </div>
            )}

            {/* TAB: DASHBOARD */}
            {activeTab === "dashboard" && (
              <DashboardOverviewTab
                metrics={metrics}
                todayCount={todayCount}
                activeSppgCount={activeSppgCount}
                b3Totals={b3Totals}
                reports={reports}
                reportsLoading={reportsLoading}
                onSelectReport={setSelectedReport}
                onNavigateToRiwayat={() => {
                  setActiveTab("riwayat");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}

            {/* TAB: LAPORAN HARIAN */}
            {activeTab === "laporan" && (
              <LaporanFormTab sppgList={sppgList} reports={reports} form={reportForm} />
            )}

            {/* TAB: RIWAYAT LAPORAN */}
            {activeTab === "riwayat" && (
              <RiwayatLaporanTab
                reports={reports}
                dbReports={dbReports}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                sortDirection={sortDirection}
                toggleSort={() => setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"))}
                onSelectReport={setSelectedReport}
                onOpenSticker={openStickerFromReport}
                onEditReport={(rep) => {
                  reportForm.loadReportIntoForm(rep);
                  setActiveTab("laporan");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onDeleteReport={handleDeleteReport}
                onAddNewReport={() => {
                  setActiveTab("laporan");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}

            {/* TAB: LAPORAN MINGGUAN */}
            {activeTab === "mingguan" && <WeeklyReportView reports={dbReports} sppgList={sppgList} />}

            {/* TAB: PENERIMA MANFAAT */}
            {activeTab === "penerima" && (
              <PenerimaTab
                beneficiaryView={beneficiaryView}
                setBeneficiaryView={setBeneficiaryView}
                kelompokFilterSppg={kelompokFilterSppg}
                setKelompokFilterSppg={setKelompokFilterSppg}
                sppgList={sppgList}
                loadingKelompok={loadingKelompok}
                kelompokList={kelompokList}
                handleEditKelompok={handleEditKelompok}
                handleDeleteKelompok={handleDeleteKelompok}
                onAddKelompok={() => {
                  setEditingKelompokId(null);
                  setKelompokForm({
                    sppg_id: kelompokFilterSppg || null,
                    nama_kelompok: "",
                    jenis: "Sekolah",
                    kode: "",
                    kategori: "",
                    nama_kader: "",
                    telepon: "",
                    email: "",
                    alamat: "",
                    kontak: "",
                    catatan: "",
                  });
                  setShowKelompokModal(true);
                }}
                onOpenKpmImport={() => {
                  setKpmImportSppgId(kelompokFilterSppg || "");
                  setShowKpmImportModal(true);
                }}
                loadingBeneficiary={loadingBeneficiary}
                beneficiaryList={beneficiaryList}
                beneficiarySearch={beneficiarySearch}
                setBeneficiarySearch={setBeneficiarySearch}
                beneficiaryFilterSppg={beneficiaryFilterSppg}
                setBeneficiaryFilterSppg={setBeneficiaryFilterSppg}
                beneficiaryFilterKategori={beneficiaryFilterKategori}
                setBeneficiaryFilterKategori={setBeneficiaryFilterKategori}
                beneficiaryFilterStatus={beneficiaryFilterStatus}
                setBeneficiaryFilterStatus={setBeneficiaryFilterStatus}
                onFetchBeneficiary={fetchBeneficiaryList}
                onAddBeneficiary={() => {
                  setBeneficiaryForm({
                    sppg_id: beneficiaryFilterSppg || null,
                    kelompok_id: null,
                    nama_lengkap: "",
                    tanggal_lahir: "",
                    gender: "",
                    nik: "",
                    identity_type: "nik",
                    identity_code: "",
                    kategori: "",
                    sub_kategori: "",
                    status: "Aktif",
                    tanggal_mulai: "",
                    tanggal_berhenti: "",
                    catatan: "",
                  });
                  setEditingBeneficiaryId(null);
                  setShowBeneficiaryModal(true);
                }}
                onEditBeneficiary={handleEditBeneficiary}
                onDeleteBeneficiary={handleDeleteBeneficiary}
                setKelompokForm={setKelompokForm}
                setEditingKelompokId={setEditingKelompokId}
                setShowKelompokModal={setShowKelompokModal}
                setKpmImportSppgId={setKpmImportSppgId}
                setShowKpmImportModal={setShowKpmImportModal}
                setBeneficiaryForm={setBeneficiaryForm}
                setEditingBeneficiaryId={setEditingBeneficiaryId}
                setShowBeneficiaryModal={setShowBeneficiaryModal}
                setImportSppgId={setImportSppgId}
                setImportKelompokId={setImportKelompokId}
                setImportAutoCreate={setImportAutoCreate}
                setShowImportModal={setShowImportModal}
                handleDownloadTemplate={downloadTemplateCsv}
                fetchBeneficiaryList={fetchBeneficiaryList}
              />
            )}

            {/* TAB: REKAP DISTRIBUSI */}
            {activeTab === "rekap" && <RekapTab sppgList={sppgList} />}

            {/* TAB: MASTER DATA SPPG */}
            {activeTab === "sppg" && (
              <SppgTab
                loading={loadingSppg}
                sppgList={sppgList}
                search={sppgSearch}
                onSearchChange={setSppgSearch}
                onAdd={() => {
                  setEditingSppgId(null);
                  setSppgForm({
                    nama_sppg: "",
                    porsi_kecil: 0,
                    porsi_besar: 0,
                    balita: 0,
                    bumil: 0,
                    busui: 0,
                    kepala_sppg: "",
                    pengawas_gizi: "",
                    kontak_pengaduan: "",
                    tiktok: "",
                    instagram: "",
                    sub_wilayah: "",
                  });
                  setShowSppgModal(true);
                }}
                onEdit={handleEditSppg}
                onDelete={handleDeleteSppg}
              />
            )}

            {/* TAB: MBG MAKER */}
            {activeTab === "menu" && <MBGMaker sppgList={sppgList} />}

            {/* TAB: STIKER OMPRENG STANDALONE */}
            {activeTab === "stiker" && (
              <StikerTab
                sticker={stickerManager}
                sppgList={sppgList}
                reports={reports}
                showToast={showSettingsToast}
              />
            )}

            {/* TAB: PENGATURAN */}
            {activeTab === "pengaturan" && (
              <SettingsTab
                theme={theme}
                toggleTheme={toggleTheme}
                notificationsEnabled={notificationsEnabled}
                setNotificationsEnabled={setNotificationsEnabled}
                autoSync={autoSync}
                setAutoSync={setAutoSync}
                geminiApiKeyInput={geminiApiKeyInput}
                setGeminiApiKeyInput={setGeminiApiKeyInput}
                isSavingGeminiKey={isSavingGeminiKey}
                showGeminiKeySecret={showGeminiKeySecret}
                setShowGeminiKeySecret={setShowGeminiKeySecret}
                handleSaveGeminiKey={handleSaveGeminiKey}
                geminiModelsInput={geminiModelsInput}
                setGeminiModelsInput={setGeminiModelsInput}
                isSavingGeminiModels={isSavingGeminiModels}
                handleSaveGeminiModels={handleSaveGeminiModels}
                handleResetGeminiModels={handleResetGeminiModels}
                availableModels={availableModels}
                isDetectingModels={isDetectingModels}
                handleDetectModels={handleDetectModels}
                modelTestResults={modelTestResults}
                isTestingModel={isTestingModel}
                handleTestModel={handleTestModel}
              />
            )}
          </main>

          {/* Sticky Footer (SB Admin 2) */}
          <footer className="sticky-footer bg-white dark:bg-[#1f2937] py-4 border-t border-[#e3e6f0] dark:border-gray-800 text-center mt-auto">
            <div className="container mx-auto px-4 text-center text-xs text-[#858796] dark:text-gray-400 font-medium">
              <span>Copyright &copy; MBG Reporter 2026 &bull; Badan Gizi Nasional</span>
            </div>
          </footer>

          {/* Report Detail Modal */}
          <ReportDetailModal
            report={selectedReport}
            onClose={() => setSelectedReport(null)}
            onUpdateStatus={updateReportStatus}
            onOpenSticker={openStickerFromReport}
            showToast={showSettingsToast}
            generateCaption={generateReportCaption}
            onReportUpdated={(updated) => {
              setSelectedReport(updated);
              setDbReports((prev) =>
                prev.map((r) => (r.id === updated.id && updated.posterUrl ? { ...r, poster_url: updated.posterUrl } : r))
              );
            }}
          />

          {/* Report Preview Modal (Poster Draft & Confirmation) */}
          <ReportPreviewModal
            open={reportForm.showPreviewModal}
            previewData={reportForm.formPreviewData}
            selectedTemplate={reportForm.selectedTemplate}
            isGeneratingTemplate={reportForm.isGeneratingPosterTemplate}
            isConfirming={reportForm.formIsConfirming}
            loadingAction={reportForm.previewLoadingAction}
            onClose={() => reportForm.handleConfirmReport("cancel")}
            onTemplateChange={reportForm.handleTemplateChangeInPreview}
            onConfirm={reportForm.handleConfirmReport}
            showToast={showSettingsToast}
          />

          {/* SPPG Modal */}
          {showSppgModal && (
            <SbModal
              open={showSppgModal}
              onClose={() => {
                setShowSppgModal(false);
                setEditingSppgId(null);
                setSppgForm({
                  nama_sppg: "",
                  porsi_kecil: 0,
                  porsi_besar: 0,
                  balita: 0,
                  bumil: 0,
                  busui: 0,
                  kepala_sppg: "",
                  pengawas_gizi: "",
                });
              }}
              title={editingSppgId ? "Edit Data SPPG" : "Tambah SPPG Baru"}
              subtitle="Isi data SPPG, kontak referensi, kuota porsi, dan PMT B3."
              widthClassName="max-w-lg"
              className="max-h-[90dvh] overflow-y-auto"
            >
              <form onSubmit={handleSaveSppg} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Nama SPPG
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: SPPG Lombok Timur"
                    value={sppgForm.nama_sppg}
                    onChange={(e) => setSppgForm({ ...sppgForm, nama_sppg: e.target.value })}
                    className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                      <User size={12} className="text-[#858796]" />
                      Nama Kepala SPPG
                    </label>
                    <input
                      type="text"
                      placeholder="Nama Kepala SPPG..."
                      value={sppgForm.kepala_sppg}
                      onChange={(e) => setSppgForm({ ...sppgForm, kepala_sppg: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                      <User size={12} className="text-[#858796]" />
                      Nama Pengawas Gizi
                    </label>
                    <input
                      type="text"
                      placeholder="Nama Pengawas Gizi..."
                      value={sppgForm.pengawas_gizi}
                      onChange={(e) => setSppgForm({ ...sppgForm, pengawas_gizi: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#1cc88a] uppercase tracking-wider flex items-center gap-1.5">
                      <span>WA Kontak Pengaduan</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: 081234567890"
                      value={sppgForm.kontak_pengaduan || ""}
                      onChange={(e) => setSppgForm({ ...sppgForm, kontak_pengaduan: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#1cc88a] focus:ring-1 focus:ring-[#1cc88a] transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                      <span>Keterangan Wilayah / Pelayanan</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Kawasan Pelayanan Mandiri"
                      value={sppgForm.sub_wilayah || ""}
                      onChange={(e) => setSppgForm({ ...sppgForm, sub_wilayah: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#e74a3b] uppercase tracking-wider flex items-center gap-1.5">
                      <span>Instagram SPPG</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: sppg_bandung"
                      value={sppgForm.instagram || ""}
                      onChange={(e) => setSppgForm({ ...sppgForm, instagram: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider flex items-center gap-1.5">
                      <span>TikTok SPPG</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: sppg_bandung"
                      value={sppgForm.tiktok || ""}
                      onChange={(e) => setSppgForm({ ...sppgForm, tiktok: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Porsi Besar (SD-SMP)
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={sppgForm.porsi_besar || ""}
                      onChange={(e) =>
                        setSppgForm({
                          ...sppgForm,
                          porsi_besar: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                        })
                      }
                      min="0"
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Porsi Kecil (PAUD-TK)
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={sppgForm.porsi_kecil || ""}
                      onChange={(e) =>
                        setSppgForm({
                          ...sppgForm,
                          porsi_kecil: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                        })
                      }
                      min="0"
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                </div>

                <div className="border-t border-[#e3e6f0] dark:border-gray-700 pt-3">
                  <span className="text-xs font-bold text-[#4e73df] uppercase tracking-wider flex items-center gap-1.5 mb-3">
                    <Users size={14} />
                    PMT B3
                  </span>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                        Balita
                      </label>
                      <input
                        type="number"
                        placeholder="0"
                        value={sppgForm.balita || ""}
                        onChange={(e) =>
                          setSppgForm({
                            ...sppgForm,
                            balita: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        min="0"
                        className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                        Bumil
                      </label>
                      <input
                        type="number"
                        placeholder="0"
                        value={sppgForm.bumil || ""}
                        onChange={(e) =>
                          setSppgForm({
                            ...sppgForm,
                            bumil: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        min="0"
                        className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
                        Busui
                      </label>
                      <input
                        type="number"
                        placeholder="0"
                        value={sppgForm.busui || ""}
                        onChange={(e) =>
                          setSppgForm({
                            ...sppgForm,
                            busui: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        min="0"
                        className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row justify-end gap-2 pt-4 border-t border-[#e3e6f0] dark:border-gray-700">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSppgModal(false);
                      setEditingSppgId(null);
                      setSppgForm({
                        nama_sppg: "",
                        porsi_kecil: 0,
                        porsi_besar: 0,
                        balita: 0,
                        bumil: 0,
                        busui: 0,
                        kepala_sppg: "",
                        pengawas_gizi: "",
                      });
                    }}
                    className="w-full sm:w-auto px-4 py-2 bg-[#858796] hover:bg-[#717384] text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={sppgSubmitting}
                    className="w-full sm:w-auto px-4 py-2 bg-[#4e73df] hover:bg-[#2e59d9] disabled:opacity-50 disabled:cursor-not-allowed rounded-[0.35rem] text-xs font-bold text-white shadow-sm flex items-center justify-center gap-1.5 transition-colors"
                  >
                    {sppgSubmitting ? <RefreshCw size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                    <span>{sppgSubmitting ? "Menyimpan..." : editingSppgId ? "Simpan Perubahan" : "Tambah SPPG"}</span>
                  </button>
                </div>
              </form>
            </SbModal>
          )}

          {/* Kelompok Modal */}
          {showKelompokModal && (
            <SbModal
              open={showKelompokModal}
              onClose={() => {
                setShowKelompokModal(false);
                setEditingKelompokId(null);
              }}
              title={editingKelompokId ? "Edit Kelompok" : "Tambah Kelompok Baru"}
              subtitle="Kelola data kelompok & PIC penerima manfaat."
              widthClassName="max-w-lg"
              className="max-h-[90dvh] overflow-y-auto"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveKelompok();
                }}
                className="space-y-3"
              >
                <div>
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    SPPG
                  </label>
                  <select
                    value={kelompokForm.sppg_id || ""}
                    onChange={(e) => setKelompokForm({ ...kelompokForm, sppg_id: e.target.value || null })}
                    className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    required
                  >
                    <option value="">Pilih SPPG</option>
                    {sppgList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama_sppg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Nama Kelompok
                  </label>
                  <input
                    type="text"
                    value={kelompokForm.nama_kelompok}
                    onChange={(e) => setKelompokForm({ ...kelompokForm, nama_kelompok: e.target.value })}
                    className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Jenis
                  </label>
                  <select
                    value={kelompokForm.jenis}
                    onChange={(e) => setKelompokForm({ ...kelompokForm, jenis: e.target.value })}
                    className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                  >
                    {JENIS_KELOMPOK.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Kode
                    </label>
                    <input
                      type="text"
                      value={kelompokForm.kode}
                      onChange={(e) => setKelompokForm({ ...kelompokForm, kode: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Nama PIC
                    </label>
                    <input
                      type="text"
                      value={kelompokForm.nama_kader}
                      onChange={(e) => setKelompokForm({ ...kelompokForm, nama_kader: e.target.value })}
                      className="w-full p-2.5 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-xs text-[#5a5c69] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] transition-colors"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-[#e3e6f0] dark:border-gray-700">
                  <button
                    type="button"
                    onClick={() => setShowKelompokModal(false)}
                    className="px-4 py-2 bg-[#858796] hover:bg-[#717384] text-white rounded text-xs font-bold"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={kelompokSubmitting}
                    className="px-4 py-2 bg-[#4e73df] hover:bg-[#2e59d9] text-white rounded text-xs font-bold disabled:opacity-50"
                  >
                    {kelompokSubmitting ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </SbModal>
          )}

          {/* Beneficiary Modal */}
          {showBeneficiaryModal && (
            <SbModal
              open={showBeneficiaryModal}
              onClose={() => {
                setShowBeneficiaryModal(false);
                setEditingBeneficiaryId(null);
              }}
              title={editingBeneficiaryId ? "Edit Penerima Manfaat" : "Tambah Penerima Manfaat"}
              subtitle="Kelola data individu penerima manfaat MBG."
              widthClassName="max-w-xl"
              className="max-h-[90dvh] overflow-y-auto"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSaveBeneficiary();
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      SPPG
                    </label>
                    <select
                      value={beneficiaryForm.sppg_id || ""}
                      onChange={(e) => setBeneficiaryForm({ ...beneficiaryForm, sppg_id: e.target.value || null })}
                      className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                      required
                    >
                      <option value="">Pilih SPPG</option>
                      {sppgList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nama_sppg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Kelompok (KPM)
                    </label>
                    <select
                      value={beneficiaryForm.kelompok_id || ""}
                      onChange={(e) => setBeneficiaryForm({ ...beneficiaryForm, kelompok_id: e.target.value || null })}
                      className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                    >
                      <option value="">Tanpa Kelompok</option>
                      {kelompokList.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.nama_kelompok} ({k.jenis})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={beneficiaryForm.nama_lengkap}
                    onChange={(e) => setBeneficiaryForm({ ...beneficiaryForm, nama_lengkap: e.target.value })}
                    className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Tanggal Lahir
                    </label>
                    <input
                      type="date"
                      value={beneficiaryForm.tanggal_lahir}
                      onChange={(e) => setBeneficiaryForm({ ...beneficiaryForm, tanggal_lahir: e.target.value })}
                      className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Gender
                    </label>
                    <select
                      value={beneficiaryForm.gender}
                      onChange={(e) => setBeneficiaryForm({ ...beneficiaryForm, gender: e.target.value })}
                      className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                    >
                      <option value="">Pilih</option>
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Status
                    </label>
                    <select
                      value={beneficiaryForm.status}
                      onChange={(e) => setBeneficiaryForm({ ...beneficiaryForm, status: e.target.value })}
                      className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Non-Aktif">Non-Aktif</option>
                      <option value="Pindah">Pindah</option>
                      <option value="Lulus">Lulus</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Kategori
                    </label>
                    <select
                      value={beneficiaryForm.kategori}
                      onChange={(e) =>
                        setBeneficiaryForm({ ...beneficiaryForm, kategori: e.target.value, sub_kategori: "" })
                      }
                      className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                      required
                    >
                      <option value="">Pilih Kategori</option>
                      {KATEGORI_OPTIONS.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Sub Kategori
                    </label>
                    <select
                      value={beneficiaryForm.sub_kategori}
                      onChange={(e) => setBeneficiaryForm({ ...beneficiaryForm, sub_kategori: e.target.value })}
                      className="w-full p-2 bg-[#f8f9fc] dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded text-xs"
                      required
                    >
                      <option value="">Pilih Sub Kategori</option>
                      {getSubKategoriOptions(beneficiaryForm.kategori).map((sk) => (
                        <option key={sk} value={sk}>
                          {sk}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#e3e6f0] dark:border-gray-700">
                  <button
                    type="button"
                    onClick={() => setShowBeneficiaryModal(false)}
                    className="px-4 py-2 bg-[#858796] hover:bg-[#717384] text-white rounded text-xs font-bold"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={beneficiarySubmitting}
                    className="px-4 py-2 bg-[#4e73df] hover:bg-[#2e59d9] text-white rounded text-xs font-bold disabled:opacity-50"
                  >
                    {beneficiarySubmitting ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </form>
            </SbModal>
          )}
        </div>
      </div>

      {/* Standalone Sticker Print Sheet (Direct Browser Print Element) */}
      <StickerPrintRoot sticker={stickerManager} activeTab={activeTab} />
    </>
  );
}
