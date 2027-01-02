"use client";

import React, { useState, useMemo, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Info,
  RefreshCw,
  User,
  Users,
} from "lucide-react";

import { useTheme } from "@/context/ThemeContext";
import { useSidebar } from "@/context/SidebarContext";
import AppSidebar from "@/layout/AppSidebar";
import AppHeader from "@/layout/AppHeader";
import Backdrop from "@/layout/Backdrop";
import MobileBottomNav from "@/layout/MobileBottomNav";

import { useLaporanRealtime } from "@/lib/hooks/useLaporanRealtime";
import { canAccessTab } from "@/lib/rbac";
import { useSppgManager } from "@/hooks/useSppgManager";
import { useReportForm } from "@/hooks/useReportForm";
import { useStickerManager } from "@/hooks/useStickerManager";
import { fetchKelompokListApi } from "@/lib/api/kelompok";
import { fetchBeneficiaryListApi } from "@/lib/api/penerima";
import { downloadTemplateCsv } from "@/lib/csv";
import { KATEGORI_OPTIONS, KELOMPOK_JENIS_DAPUR_ONLINE, getSubKategoriOptions } from "@/lib/penerima-options";
import {
  DEFAULT_GEMINI_MODELS_TEXT,
  formatGeminiModels,
  parseGeminiModels,
  type AvailableModel,
  type ModelTestResult,
} from "@/lib/gemini-models";

// Feature Tabs (DashboardOverviewTab eager; heavy feature tabs lazy-loaded via next/dynamic)
import DashboardOverviewTab from "@/components/features/dashboard/DashboardOverviewTab";
import ReportPreviewModal from "@/components/features/reports/ReportPreviewModal";
import ReportDetailModal from "@/components/features/reports/ReportDetailModal";
import StickerPrintRoot from "@/components/features/stiker/StickerPrintRoot";
import TailwindSpinner from "@/components/shared/TailwindSpinner";

const TabLoader = () => <TailwindSpinner />;

const LaporanFormTab = dynamic(() => import("@/components/features/reports/LaporanFormTab"), { ssr: false, loading: TabLoader });
const RiwayatLaporanTab = dynamic(() => import("@/components/features/reports/RiwayatLaporanTab"), { ssr: false, loading: TabLoader });
const StikerTab = dynamic(() => import("@/components/features/stiker/StikerTab"), { ssr: false, loading: TabLoader });
const WeeklyReportView = dynamic(() => import("@/components/WeeklyReportView"), { ssr: false, loading: TabLoader });
const PenerimaTab = dynamic(() => import("@/components/features/penerima/PenerimaTab"), { ssr: false, loading: TabLoader });
const RekapTab = dynamic(() => import("@/components/features/rekap/RekapTab"), { ssr: false, loading: TabLoader });
const SettingsTab = dynamic(() => import("@/components/features/settings/SettingsTab"), { ssr: false, loading: TabLoader });
const MBGMaker = dynamic(() => import("@/components/MBGMaker"), { ssr: false, loading: TabLoader });
const PurchaseOrderTab = dynamic(() => import("@/components/features/po/PurchaseOrderTab"), { ssr: false, loading: TabLoader });
const OperasionalTab = dynamic(() => import("@/components/features/operasional/OperasionalTab"), { ssr: false, loading: TabLoader });
const ManajemenStokTab = dynamic(() => import("@/components/features/stok/ManajemenStokTab"), { ssr: false, loading: TabLoader });
const AbsensiTab = dynamic(() => import("@/components/features/absensi/AbsensiTab"), { ssr: false, loading: TabLoader });
const KeuanganTab = dynamic(() => import("@/components/features/keuangan/KeuanganTab"), { ssr: false, loading: TabLoader });
const ManajemenSistemTab = dynamic(() => import("@/components/features/sistem/ManajemenSistemTab"), { ssr: false, loading: TabLoader });
const UserProfileTab = dynamic(() => import("@/components/features/profile/UserProfileTab"), { ssr: false, loading: TabLoader });
const AiCopilotDrawer = dynamic(() => import("@/components/features/copilot/AiCopilotDrawer"), { ssr: false });

// UI Components
import SbModal from "@/components/ui/SbModal";

// Types
import type { Report } from "@/types/report";
import type { KelompokData, BeneficiaryData } from "@/types/penerima";
import type { DashboardTab, DashboardMetrics, ToastType, ToastCallback } from "@/types/dashboard";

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
  "po",
  "operasional",
  "stok",
  "absensi",
  "keuangan",
  "sistem",
  "pengaturan",
  "profil",
] as const;

function isValidTab(tab: string | null): tab is DashboardTab {
  return VALID_TABS.includes(tab as DashboardTab);
}

export default function Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabFromUrl = searchParams.get("tab");
  const initialTab: DashboardTab = isValidTab(tabFromUrl) ? tabFromUrl : "dashboard";
  const [activeTab, setActiveTabState] = useState<DashboardTab>(initialTab);
  const [recentTabs, setRecentTabs] = useState<DashboardTab[]>([initialTab]);

  // Instant 0ms tab switching (no Next.js server round-trip) + URL & browser history sync
  const setActiveTab = useCallback(
    (nextTab: DashboardTab) => {
      setActiveTabState(nextTab);
      setRecentTabs((prev) => [nextTab, ...prev.filter((t) => t !== nextTab)].slice(0, 4));

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        if (nextTab === "dashboard") {
          params.delete("tab");
        } else {
          params.set("tab", nextTab);
        }
        const query = params.toString();
        const targetUrl = query ? `${pathname}?${query}` : pathname;
        if (window.location.pathname + window.location.search !== targetUrl) {
          window.history.pushState({ tab: nextTab }, "", targetUrl);
        }
      }
    },
    [pathname]
  );

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const t = params.get("tab");
      const next: DashboardTab = isValidTab(t) ? t : "dashboard";
      setActiveTabState(next);
      setRecentTabs((prev) => [next, ...prev.filter((x) => x !== next)].slice(0, 4));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const isKeptMounted = useCallback(
    (tab: DashboardTab) => activeTab === tab || recentTabs.includes(tab),
    [activeTab, recentTabs]
  );
  const { isExpanded, isHovered, isMobileOpen } = useSidebar();
  const { theme, toggleTheme } = useTheme();
  const [targetMenuIdForPo, setTargetMenuIdForPo] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [authUser, setAuthUser] = useState<{
    id?: string;
    nama_lengkap: string;
    role_name: string;
    permissions?: string[];
  } | null>(null);
  const [showChangePwModal, setShowChangePwModal] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.status === "success" && json.data) {
          setAuthUser({
            id: json.data.id,
            nama_lengkap: json.data.nama_lengkap,
            role_name: json.data.role_name,
            permissions: Array.isArray(json.data.permissions) ? json.data.permissions : ["*"],
          });
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }, [router]);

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
  const handleSppgLoaded = useCallback(() => {
    // optional hook on SPPG load
  }, []);

  const sppgManager = useSppgManager({
    showToast: showSettingsToast,
    onLoaded: handleSppgLoaded,
  });

  const {
    sppgList,
    sppgForm,
    setSppgForm,
    editingSppgId,
    setEditingSppgId,
    showSppgModal,
    setShowSppgModal,
    sppgSubmitting,
    fetchSppgList,
    handleSaveSppg,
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
      ` - Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik): ${report.largePortions} Orang\n` +
      ` - Porsi Kecil (PAUD-TK, SD Kelas 1-3): ${report.smallPortions} Orang\n` +
      ` - B3 Balita: ${balita} Anak\n` +
      ` - B3 Bumil: ${bumil} Ibu\n` +
      ` - B3 Busui: ${busui} Ibu\n\n`;

    if (gb) {
      caption +=
        `*Nilai Gizi Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik):*\n` +
        ` - Energi: ${gb.Energi || 0} kcal\n` +
        ` - Protein: ${gb.Protein || 0} g\n` +
        ` - Lemak: ${gb.Lemak || 0} g\n` +
        ` - Karbohidrat: ${gb.Karbohidrat || 0} g\n` +
        ` - Serat: ${gb.Serat || 0} g\n\n`;
    }

    if (gk) {
      caption +=
        `*Nilai Gizi Porsi Kecil (PAUD-TK, SD Kelas 1-3):*\n` +
        ` - Energi: ${gk.Energi || 0} kcal\n` +
        ` - Protein: ${gk.Protein || 0} g\n` +
        ` - Lemak: ${gk.Lemak || 0} g\n` +
        ` - Karbohidrat: ${gk.Karbohidrat || 0} g\n` +
        ` - Serat: ${gk.Serat || 0} g\n\n`;
    }

    caption += `Dikirim dengan hormat untuk mewujudkan Generasi Emas Indonesia 2045.`;
    return caption;
  }, []);

  // Theme managed by ThemeContext (useTheme)

  // Open sticker from report item
  const openStickerFromReport = useCallback(
    (rep: Report) => {
      stickerManager.loadReportIntoSticker(rep);
      stickerManager.setSelectedReportId(rep.id);
      setActiveTab("stiker");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [stickerManager, setActiveTab]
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
  const JENIS_KELOMPOK = [...KELOMPOK_JENIS_DAPUR_ONLINE];
  const [kelompokList, setKelompokList] = useState<KelompokData[]>([]);
  const [loadingKelompok, setLoadingKelompok] = useState(false);
  const [kelompokForm, setKelompokForm] = useState<KelompokData>({
    sppg_id: null,
    nama_kelompok: "",
    jenis: "SD/MI",
    kode: "",
    kategori: "SD/MI",
    nama_kader: "",
    jabatan_pic: "",
    telepon: "",
    email: "",
    alamat: "",
    kontak: "",
    catatan: "",
    porsi_kecil: 0,
    porsi_besar: 0,
    guru: 0,
    balita: 0,
    bumil: 0,
    busui: 0,
    lainnya: 0,
  });
  const [editingKelompokId, setEditingKelompokId] = useState<string | null>(null);
  const [showKelompokModal, setShowKelompokModal] = useState(false);
  const [, setShowKpmImportModal] = useState(false);
  const [, setKpmImportSppgId] = useState<string>("");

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

  const [, setShowImportModal] = useState(false);
  const [, setImportSppgId] = useState<string>("");
  const [, setImportKelompokId] = useState<string>("");
  const [, setImportAutoCreate] = useState(false);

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
    if (activeTab !== "penerima") return;
    const t = setTimeout(() => {
      void fetchKelompokList();
      void fetchBeneficiaryList();
    }, 0);
    return () => clearTimeout(t);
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
          jenis: "SD/MI",
          kode: "",
          kategori: "SD/MI",
          nama_kader: "",
          jabatan_pic: "",
          telepon: "",
          email: "",
          alamat: "",
          kontak: "",
          catatan: "",
          porsi_kecil: 0,
          porsi_besar: 0,
          guru: 0,
          balita: 0,
          bumil: 0,
          busui: 0,
          lainnya: 0,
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
      jenis: k.jenis || "SD/MI",
      kode: k.kode || "",
      kategori: k.kategori || k.jenis || "",
      nama_kader: k.nama_kader || "",
      jabatan_pic: k.jabatan_pic || "",
      telepon: k.telepon || "",
      email: k.email || "",
      alamat: k.alamat || "",
      kontak: k.kontak || "",
      catatan: k.catatan || "",
      porsi_kecil: k.porsi_kecil || 0,
      porsi_besar: k.porsi_besar || 0,
      guru: k.guru || 0,
      balita: k.balita || 0,
      bumil: k.bumil || 0,
      busui: k.busui || 0,
      lainnya: k.lainnya || 0,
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

  const mainContentMargin = isMobileOpen
    ? "ml-0"
    : isExpanded || isHovered
    ? "lg:ml-[270px]"
    : "lg:ml-[82px]";

  return (
    <>
      <div id="app-root" className="min-h-screen bg-background text-foreground xl:flex antialiased">
        <AppSidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          permissions={authUser?.permissions}
          roleName={authUser?.role_name}
        />
        <Backdrop />

        {/* --- MAIN CONTENT WRAPPER --- */}
        <div
          className={`flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-300 ease-in-out ${mainContentMargin}`}
        >
          <AppHeader
            userName={authUser?.nama_lengkap || userProfile.name}
            userRole={authUser?.role_name ? `${authUser.role_name} • BGN` : "Admin SPPG • BGN"}
            permissions={authUser?.permissions}
            roleName={authUser?.role_name}
            onSelectTab={setActiveTab}
            onOpenChangePassword={() => {
              setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
              setShowChangePwModal(true);
            }}
            onLogout={handleLogout}
          />

          {/* Main Body Content */}
          <main className="flex-1 mx-auto w-full min-w-0 max-w-(--breakpoint-2xl) p-4 md:p-6 pb-24 lg:pb-6 space-y-5">
            {/* Toast Notification */}
            {settingsToast.show && (
              <div
                className={`fixed top-20 right-4 sm:right-6 z-50 px-4 py-3 rounded-[7px] shadow-md border text-xs font-semibold flex items-center gap-2 animate-modal-enter ${
                  settingsToast.type === "success"
                    ? "bg-lightsuccess text-success border-success/30"
                    : settingsToast.type === "info"
                    ? "bg-lightprimary text-primary border-primary/30"
                    : "bg-lighterror text-error border-error/30"
                }`}
              >
                {settingsToast.type === "success" ? <CheckCircle2 size={16} /> : <Info size={16} />}
                <span>{settingsToast.message}</span>
              </div>
            )}

            <div className="space-y-5">
            {authUser && !canAccessTab(authUser.permissions, activeTab, authUser.role_name) ? (
              <div className="rounded-[7px] border border-border bg-card p-8 text-center max-w-md mx-auto my-12 space-y-3">
                <h2 className="text-base font-bold text-foreground">Akses Modul Dibatasi</h2>
                <p className="text-xs text-muted-foreground">
                  Role Anda (<strong>{authUser.role_name}</strong>) tidak memiliki izin untuk membuka modul ini. Hubungi Super Admin SPPG jika memerlukan akses.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("dashboard")}
                  className="inline-flex h-9 items-center justify-center rounded-[7px] bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white transition-all active:scale-[0.98]"
                >
                  Kembali ke Dashboard
                </button>
              </div>
            ) : (
            <>
            {/* TAB: DASHBOARD (Keep-Alive) */}
            {isKeptMounted("dashboard") && (
              <div className={activeTab === "dashboard" ? "animate-ui-enter" : "hidden print:hidden"}>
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
                onNavigateTab={(tab) => {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
              </div>
            )}

            {/* TAB: LAPORAN HARIAN */}
            {activeTab === "laporan" && (
              <div className="animate-ui-enter">
                <LaporanFormTab sppgList={sppgList} reports={reports} form={reportForm} />
              </div>
            )}

            {/* TAB: RIWAYAT LAPORAN (Keep-Alive) */}
            {isKeptMounted("riwayat") && (
              <div className={activeTab === "riwayat" ? "animate-ui-enter" : "hidden print:hidden"}>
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
              </div>
            )}

            {/* TAB: LAPORAN MINGGUAN */}
            {activeTab === "mingguan" && (
              <div className="animate-ui-enter">
                <WeeklyReportView reports={dbReports} sppgList={sppgList} />
              </div>
            )}

            {/* TAB: PENERIMA MANFAAT (Keep-Alive) */}
            {isKeptMounted("penerima") && (
              <div className={activeTab === "penerima" ? "animate-ui-enter" : "hidden print:hidden"}>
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
                    jenis: "SD/MI",
                    kode: "",
                    kategori: "SD/MI",
                    nama_kader: "",
                    jabatan_pic: "",
                    telepon: "",
                    email: "",
                    alamat: "",
                    kontak: "",
                    catatan: "",
                    porsi_kecil: 0,
                    porsi_besar: 0,
                    guru: 0,
                    balita: 0,
                    bumil: 0,
                    busui: 0,
                    lainnya: 0,
                  });
                  setShowKelompokModal(true);
                }}
                onRefreshKelompok={() => {
                  fetchKelompokList();
                  fetchSppgList();
                  showSettingsToast("Data penerima manfaat berhasil disinkronkan dari Dapur Online!", "success");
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
              </div>
            )}

            {/* TAB: REKAP DISTRIBUSI */}
            {activeTab === "rekap" && (
              <div className="animate-ui-enter">
                <RekapTab sppgList={sppgList} />
              </div>
            )}

            {/* TAB: MASTER DATA SPPG (DIALIHKAN KE MANAJEMEN SISTEM) */}
            {activeTab === "sppg" && (
              <div className="animate-ui-enter">
                <ManajemenSistemTab
                  sppgList={sppgList}
                  showToast={showSettingsToast}
                  onRefreshSppg={fetchSppgList}
                  initialSubTab="sppg"
                />
              </div>
            )}

            {/* TAB: MENU PLANNER (Keep-Alive) */}
            {isKeptMounted("menu") && (
              <div className={activeTab === "menu" ? "animate-ui-enter" : "hidden print:hidden"}>
                <MBGMaker
                  sppgList={sppgList}
                  onNavigateToPo={(menuId) => {
                    setTargetMenuIdForPo(menuId);
                    setActiveTab("po");
                  }}
                />
              </div>
            )}

            {/* TAB: PREORDER BAHAN (PO) (Keep-Alive) */}
            {isKeptMounted("po") && (
              <div className={activeTab === "po" ? "animate-ui-enter" : "hidden print:hidden"}>
                <PurchaseOrderTab
                  sppgList={sppgList}
                  showToast={showSettingsToast}
                  initialMenuId={targetMenuIdForPo}
                  onClearInitialMenuId={() => setTargetMenuIdForPo(null)}
                />
              </div>
            )}

            {/* TAB: STIKER OMPRENG STANDALONE */}
            {activeTab === "stiker" && (
              <div className="animate-ui-enter">
                <StikerTab
                  sticker={stickerManager}
                  sppgList={sppgList}
                  reports={reports}
                  showToast={showSettingsToast}
                />
              </div>
            )}

            {/* TAB: OPERASIONAL DAPUR (Keep-Alive) */}
            {isKeptMounted("operasional") && (
              <div className={activeTab === "operasional" ? "animate-ui-enter" : "hidden print:hidden"}>
                <OperasionalTab sppgList={sppgList} showToast={showSettingsToast} />
              </div>
            )}

            {/* TAB: MANAJEMEN STOK (Keep-Alive) */}
            {isKeptMounted("stok") && (
              <div className={activeTab === "stok" ? "animate-ui-enter" : "hidden print:hidden"}>
                <ManajemenStokTab sppgList={sppgList} showToast={showSettingsToast} />
              </div>
            )}

            {/* TAB: ABSENSI & OMPRENG */}
            {activeTab === "absensi" && (
              <div className="animate-ui-enter">
                <AbsensiTab sppgList={sppgList} kelompokList={kelompokList} showToast={showSettingsToast} />
              </div>
            )}

            {/* TAB: KEUANGAN & LPDH (Keep-Alive) */}
            {isKeptMounted("keuangan") && (
              <div className={activeTab === "keuangan" ? "animate-ui-enter" : "hidden print:hidden"}>
                <KeuanganTab sppgList={sppgList} showToast={showSettingsToast} />
              </div>
            )}

            {/* TAB: MANAJEMEN SISTEM (Keep-Alive) */}
            {isKeptMounted("sistem") && (
              <div className={activeTab === "sistem" ? "animate-ui-enter" : "hidden print:hidden"}>
                <ManajemenSistemTab
                  sppgList={sppgList}
                  showToast={showSettingsToast}
                  onRefreshSppg={fetchSppgList}
                />
              </div>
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

            {/* TAB: PROFIL SAYA */}
            {activeTab === "profil" && (
              <UserProfileTab
                showToast={showSettingsToast}
                onProfileUpdated={({ nama_lengkap }) =>
                  setAuthUser((prev) => (prev ? { ...prev, nama_lengkap } : prev))
                }
              />
            )}
            </>
            )}
            </div>
          </main>

          {/* Footer (hidden on mobile where bottom thumb nav sits) */}
          <footer className="hidden lg:block bg-card py-3.5 border-t border-border text-center mt-auto print:hidden">
            <div className="container mx-auto px-4 text-center text-xs text-muted-foreground font-medium">
              <span>&copy; 2026 MyGizi &middot; Developed by <strong className="text-foreground">tanpaharta007</strong></span>
            </div>
          </footer>

          {/* Mobile Thumb-Zone Bottom Navigation */}
          <MobileBottomNav
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            permissions={authUser?.permissions}
            roleName={authUser?.role_name}
          />

          {/* Global MyGizi AI Copilot Drawer */}
          <AiCopilotDrawer
            activeTab={activeTab}
            onNavigateTab={setActiveTab}
            userName={authUser?.nama_lengkap || "Pengguna"}
            roleName={authUser?.role_name || "Admin"}
            permissions={authUser?.permissions}
            showToast={showSettingsToast}
          />

          {/* Self-Service Change Password Modal */}
          <SbModal
            open={showChangePwModal}
            onClose={() => setShowChangePwModal(false)}
            title="Ganti Password Akun"
            subtitle="Perbarui password login Anda secara mandiri"
            widthClassName="max-w-md"
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (pwForm.newPassword.length < 6) {
                  showSettingsToast("Password baru minimal 6 karakter.", "error");
                  return;
                }
                if (pwForm.newPassword !== pwForm.confirmPassword) {
                  showSettingsToast("Konfirmasi password baru tidak cocok.", "error");
                  return;
                }
                setSavingPw(true);
                try {
                  const res = await fetch("/api/auth/change-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      currentPassword: pwForm.currentPassword,
                      newPassword: pwForm.newPassword,
                    }),
                  });
                  const json = await res.json();
                  if (res.ok && json.status === "success") {
                    showSettingsToast("Password berhasil diperbarui!", "success");
                    setShowChangePwModal(false);
                  } else {
                    showSettingsToast(json.message || "Gagal mengganti password.", "error");
                  }
                } catch {
                  showSettingsToast("Gagal menghubungi server.", "error");
                } finally {
                  setSavingPw(false);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Password Saat Ini</label>
                <input
                  type="password"
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Password Baru (min. 6 karakter)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
                  className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Konfirmasi Password Baru</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                  className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowChangePwModal(false)}
                  className="h-9 px-4 rounded-[7px] border border-border bg-card text-xs font-semibold text-foreground hover:bg-muted"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPw}
                  className="h-9 px-4 rounded-[7px] bg-primary hover:bg-primaryemphasis text-xs font-semibold text-white disabled:opacity-50"
                >
                  {savingPw ? "Menyimpan..." : "Simpan Password"}
                </button>
              </div>
            </form>
          </SbModal>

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
            onClose={reportForm.handleRevisePreview}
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
                      <label className="text-[11px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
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
                      <label className="text-[11px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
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
                      <label className="text-[11px] font-bold text-[#858796] dark:text-gray-400 uppercase tracking-wider">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                      Kategori Unit (Standar Dapur Online)
                    </label>
                    <select
                      value={kelompokForm.jenis}
                      onChange={(e) => setKelompokForm({ ...kelompokForm, jenis: e.target.value, kategori: e.target.value })}
                      className="w-full mt-1 p-2.5 bg-muted/60 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary transition-colors"
                    >
                      {JENIS_KELOMPOK.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                      Kode Unit
                    </label>
                    <input
                      type="text"
                      value={kelompokForm.kode}
                      onChange={(e) => setKelompokForm({ ...kelompokForm, kode: e.target.value })}
                      placeholder="Contoh: DO-481"
                      className="w-full mt-1 p-2.5 bg-muted/60 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary transition-colors"
                    />
                  </div>
                </div>

                {/* Rincian Porsi Standar Dapur Online */}
                <div className="p-3 rounded-xl bg-brand-25 dark:bg-white/[0.03] border border-brand-100 dark:border-gray-700 space-y-2">
                  <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
                    Rincian Porsi Penerima Manfaat
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {[
                      { key: "porsi_kecil", label: "P. Kecil" },
                      { key: "porsi_besar", label: "P. Besar" },
                      { key: "guru", label: "Guru" },
                      { key: "balita", label: "Balita" },
                      { key: "bumil", label: "Bumil" },
                      { key: "busui", label: "Busui" },
                    ].map((f) => (
                      <div key={f.key}>
                        <label className="text-[11px] font-semibold text-muted-foreground block">{f.label}</label>
                        <input
                          type="number"
                          min="0"
                          value={(kelompokForm[f.key as keyof KelompokData] as number) || 0}
                          onChange={(e) =>
                            setKelompokForm({ ...kelompokForm, [f.key]: Number(e.target.value) || 0 })
                          }
                          className="w-full mt-0.5 p-2 bg-card border border-border rounded-lg text-xs font-bold text-right text-foreground outline-none focus:border-primary"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                      Nama PIC
                    </label>
                    <input
                      type="text"
                      value={kelompokForm.nama_kader}
                      onChange={(e) => setKelompokForm({ ...kelompokForm, nama_kader: e.target.value })}
                      placeholder="Kepala Sekolah / Kader"
                      className="w-full mt-1 p-2.5 bg-muted/60 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                      Jabatan PIC
                    </label>
                    <input
                      type="text"
                      value={kelompokForm.jabatan_pic || ""}
                      onChange={(e) => setKelompokForm({ ...kelompokForm, jabatan_pic: e.target.value })}
                      placeholder="Kepala sekolah / Kader"
                      className="w-full mt-1 p-2.5 bg-muted/60 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary transition-colors"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                      No. Telepon
                    </label>
                    <input
                      type="text"
                      value={kelompokForm.telepon}
                      onChange={(e) => setKelompokForm({ ...kelompokForm, telepon: e.target.value })}
                      placeholder="08..."
                      className="w-full mt-1 p-2.5 bg-muted/60 border border-border rounded-xl text-xs text-foreground outline-none focus:border-primary transition-colors"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setShowKelompokModal(false)}
                    className="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-xl text-xs font-bold"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={kelompokSubmitting}
                    className="px-4 py-2 bg-primary hover:bg-primaryemphasis text-white rounded-xl text-xs font-bold disabled:opacity-50"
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
