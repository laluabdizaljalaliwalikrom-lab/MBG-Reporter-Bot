"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  History,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  Shield,
  Trash2,
  Truck,
  UserPlus,
  Users,
} from "lucide-react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import ComponentCard from "@/components/common/ComponentCard";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";

interface PeriodItem {
  id: string;
  sppg_id: string | null;
  name: string;
  start_date: string;
  end_date: string;
  status: string;
  health_fund: number;
}

interface PositionItem {
  id: string;
  sppg_id: string | null;
  nama_jabatan: string;
  tarif_harian: number;
  kategori: string;
}

interface RoleItem {
  id: string;
  nama_role: string;
  deskripsi: string;
  permissions: string[];
}

interface UserItem {
  id: string;
  sppg_id: string | null;
  position_id: string | null;
  role_id: string | null;
  nama_lengkap: string;
  email: string;
  telepon: string;
  nik: string;
  role_name: string;
  status: string;
  created_at?: string;
}

interface SupplierItem {
  id: string;
  nama: string;
  telepon: string;
  alamat: string;
  catatan: string;
}

interface AuditLogItem {
  id: string;
  created_at: string;
  user_name: string;
  action: string;
  module: string;
  detail: string;
}

interface MasterCatalogItem {
  id: number;
  kode: string;
  nama?: string;
  nama_barang?: string;
  satuan: string;
  bdd?: number;
  kelompok?: string;
  sub_kelompok?: string;
  kategori?: string;
  kategori_aksis?: string | null;
  sumber?: string;
  harga_satuan?: number;
  is_track_stock?: boolean;
}

const ALL_MODULES = [
  "dashboard",
  "menu",
  "operasional",
  "stok",
  "keuangan",
  "absensi",
  "rekapan",
  "sistem",
];

interface ManajemenSistemTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
  onRefreshSppg?: () => void;
  initialSubTab?: "sppg" | "periods" | "suppliers" | "users" | "positions" | "roles" | "audit";
}

function formatDateShort(iso?: string): string {
  if (!iso) return "-";
  return iso.split("T")[0];
}

export default function ManajemenSistemTab({
  sppgList,
  showToast,
  onRefreshSppg,
  initialSubTab = "users",
}: ManajemenSistemTabProps) {
  const { refreshPeriods } = usePeriod();

  const [mainTab, setMainTab] = useState<"pengguna" | "master" | "periode" | "audit">(() => {
    if (initialSubTab === "periods") return "periode";
    if (initialSubTab === "audit") return "audit";
    if (["sppg", "positions", "roles", "suppliers"].includes(initialSubTab)) return "master";
    return "pengguna";
  });

  const [penggunaSubTab, setPenggunaSubTab] = useState<"staf" | "relawan">("relawan");
  const [masterSubTab, setMasterSubTab] = useState<"sppg" | "stok" | "peran" | "posisi" | "supplier">(() => {
    if (initialSubTab === "positions") return "posisi";
    if (initialSubTab === "roles") return "peran";
    if (initialSubTab === "suppliers") return "supplier";
    return "sppg";
  });
  const [sppgSubTab, setSppgSubTab] = useState<"identitas" | "struktur" | "lokasi">("identitas");
  const [masterStokType, setMasterStokType] = useState<"bahan_baku" | "operasional">("bahan_baku");

  // Data states
  const [loading, setLoading] = useState(false);
  const [syncingDapur, setSyncingDapur] = useState(false);
  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [positions, setPositions] = useState<PositionItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [stockItems, setStockItems] = useState<MasterCatalogItem[]>([]);

  // Search & filter states
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [roleSearch, setRoleSearch] = useState("");
  const [posSearch, setPosSearch] = useState("");
  const [periodSearch, setPeriodSearch] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [masterStokSearch, setMasterStokSearch] = useState("");
  const [masterKelompok, setMasterKelompok] = useState("");
  const [masterSubKelompok, setMasterSubKelompok] = useState("");
  const [masterKategori, setMasterKategori] = useState("");
  const [masterPage, setMasterPage] = useState(1);
  const [masterLimit, setMasterLimit] = useState(25);
  const [masterTotal, setMasterTotal] = useState(0);
  const [masterTotalPages, setMasterTotalPages] = useState(1);
  const [masterFilters, setMasterFilters] = useState<{
    kelompokList?: string[];
    subKelompokList?: string[];
    kategoriList?: string[];
  }>({});

  // SPPG Draft
  const activeSppg = sppgList[0] || null;
  const [sppgDraft, setSppgDraft] = useState<SppgData | null>(null);
  const currentSppg: SppgData =
    sppgDraft && sppgDraft.id === activeSppg?.id
      ? sppgDraft
      : activeSppg || {
          nama_sppg: "",
          porsi_kecil: 0,
          porsi_besar: 0,
          balita: 0,
          bumil: 0,
          busui: 0,
          kepala_sppg: "",
          pengawas_gizi: "",
        };
  const [savingSppg, setSavingSppg] = useState(false);

  // Forms
  const [showUserForm, setShowUserForm] = useState(false);
  const [userForm, setUserForm] = useState({
    nama_lengkap: "",
    email: "",
    password: "",
    telepon: "",
    position_id: "",
    role_name: "Relawan",
    status: "Aktif",
  });

  const [showPosForm, setShowPosForm] = useState(false);
  const [posForm, setPosForm] = useState({
    nama_jabatan: "",
    tarif_harian: 120000,
    kategori: "Relawan",
  });

  const [showRoleForm, setShowRoleForm] = useState(false);
  const [roleForm, setRoleForm] = useState({
    nama_role: "",
    deskripsi: "",
    permissions: ["dashboard", "menu"] as string[],
  });

  const [showSupplierForm, setShowSupplierForm] = useState(false);
  const [supForm, setSupForm] = useState({
    nama: "",
    telepon: "",
    alamat: "",
    catatan: "",
  });

  const [showPeriodForm, setShowPeriodForm] = useState(false);
  const [periodForm, setPeriodForm] = useState({
    name: "",
    start_date: "",
    end_date: "",
    status: "active",
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [perRes, posRes, rolRes, usrRes, supRes, audRes, stkRes] = await Promise.all([
        fetch("/api/sistem/periods").then((r) => r.json()),
        fetch("/api/sistem/positions").then((r) => r.json()),
        fetch("/api/sistem/roles").then((r) => r.json()),
        fetch("/api/sistem/users").then((r) => r.json()),
        fetch("/api/sistem/suppliers").then((r) => r.json()),
        fetch("/api/sistem/audit-logs").then((r) => r.json()),
        fetch(
          `/api/master-bahan?type=${masterStokType}&q=${encodeURIComponent(masterStokSearch.trim())}&kelompok=${encodeURIComponent(masterKelompok)}&sub_kelompok=${encodeURIComponent(masterSubKelompok)}&kategori=${encodeURIComponent(masterKategori)}&page=${masterPage}&limit=${masterLimit}`
        ).then((r) => r.json()),
      ]);
      if (perRes?.status === "success") setPeriods(perRes.data || []);
      if (posRes?.status === "success") setPositions(posRes.data || []);
      if (rolRes?.status === "success") setRoles(rolRes.data || []);
      if (usrRes?.status === "success") setUsers(usrRes.data || []);
      if (supRes?.status === "success") setSuppliers(supRes.data || []);
      if (audRes?.status === "success") setAuditLogs(audRes.data || []);
      if (stkRes?.status === "success") {
        setStockItems(stkRes.data || []);
        setMasterTotal(Number(stkRes.total || (stkRes.data || []).length));
        setMasterTotalPages(Number(stkRes.totalPages || 1));
        if (stkRes.filters) setMasterFilters(stkRes.filters);
      }
    } catch {
      showToast("Gagal memuat data Manajemen Sistem.", "error");
    } finally {
      setLoading(false);
    }
  }, [
    masterStokType,
    masterStokSearch,
    masterKelompok,
    masterSubKelompok,
    masterKategori,
    masterPage,
    masterLimit,
    showToast,
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  // ── SYNC DAPUR ONLINE DATA ───────────────────────────────────────────────
  const handleSyncDapurOnline = async () => {
    setSyncingDapur(true);
    try {
      const res = await fetch("/api/sistem/sync-dapur-online", { method: "POST" });
      const json = await res.json();
      if (json.status === "success") {
        showToast(json.message || "Data Dapur Online berhasil diimpor!", "success");
        await Promise.all([fetchAll(), refreshPeriods()]);
        onRefreshSppg?.();
      } else {
        showToast(json.message || "Gagal menyinkronkan data Dapur Online.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat mengimpor data Dapur Online.", "error");
    } finally {
      setSyncingDapur(false);
    }
  };

  // ── USER / RELAWAN HANDLERS ──────────────────────────────────────────────
  const posMap = useMemo(() => new Map(positions.map((p) => [p.id, p])), [positions]);

  const stafUsers = useMemo(
    () => users.filter((u) => !u.position_id && u.role_name !== "Relawan"),
    [users]
  );
  const relawanUsers = useMemo(
    () => users.filter((u) => Boolean(u.position_id) || u.role_name === "Relawan"),
    [users]
  );

  const displayedUsers = useMemo(() => {
    const base = penggunaSubTab === "staf" ? stafUsers : relawanUsers;
    return base.filter((u) => {
      if (roleFilter && u.role_name !== roleFilter) return false;
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        return (
          u.nama_lengkap.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [penggunaSubTab, stafUsers, relawanUsers, roleFilter, userSearch]);

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/sistem/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...userForm,
          sppg_id: activeSppg?.id || null,
          position_id: userForm.position_id || null,
        }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Akun berhasil ditambahkan!", "success");
        setShowUserForm(false);
        setUserForm({
          nama_lengkap: "",
          email: "",
          password: "",
          telepon: "",
          position_id: "",
          role_name: penggunaSubTab === "staf" ? "Super Admin" : "Relawan",
          status: "Aktif",
        });
        fetchAll();
      } else {
        showToast(json.message || "Gagal menambah akun.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan akun.", "error");
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await fetch(`/api/sistem/users?id=${id}`, { method: "DELETE" });
      showToast("Akun dihapus.", "success");
      fetchAll();
    } catch {
      showToast("Gagal menghapus akun.", "error");
    }
  };

  const handleExportRelawanCsv = () => {
    if (relawanUsers.length === 0) return;
    const header = ["Nama Lengkap", "Email", "Posisi", "Tarif Harian", "Role", "Status"];
    const rows = relawanUsers.map((u) => {
      const pos = u.position_id ? posMap.get(u.position_id) : null;
      return [
        `"${u.nama_lengkap}"`,
        `"${u.email}"`,
        `"${pos?.nama_jabatan || "-"}"`,
        pos?.tarif_harian || 0,
        `"${u.role_name}"`,
        `"${u.status}"`,
      ].join(",");
    });
    const blob = new Blob(["\ufeff" + [header.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Daftar_Relawan_SPPG.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── SPPG PROFILE HANDLER ─────────────────────────────────────────────────
  const updateSppgField = (patch: Partial<SppgData>) => {
    setSppgDraft({ ...currentSppg, ...patch });
  };

  const handleSaveSppg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSppg(true);
    try {
      const res = await fetch("/api/sppg", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentSppg),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Profil SPPG berhasil disimpan!", "success");
        setSppgDraft(null);
        onRefreshSppg?.();
      } else {
        showToast(json.message || "Gagal menyimpan profil SPPG.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan profil SPPG.", "error");
    } finally {
      setSavingSppg(false);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      showToast("Browser tidak mendukung geolokasi.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updateSppgField({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
        });
        showToast("Koordinat lokasi berhasil dideteksi!", "success");
      },
      () => showToast("Gagal mendeteksi lokasi. Pastikan izin lokasi aktif.", "error")
    );
  };

  // ── POSITION, ROLE, SUPPLIER, PERIOD HANDLERS ────────────────────────────
  const handleSavePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/sistem/positions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...posForm, sppg_id: activeSppg?.id || null }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Posisi berhasil ditambahkan!", "success");
        setShowPosForm(false);
        setPosForm({ nama_jabatan: "", tarif_harian: 120000, kategori: "Relawan" });
        fetchAll();
      }
    } catch {
      showToast("Gagal menyimpan posisi.", "error");
    }
  };

  const handleDeletePosition = async (id: string) => {
    await fetch(`/api/sistem/positions?id=${id}`, { method: "DELETE" });
    showToast("Posisi dihapus.", "success");
    fetchAll();
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/sistem/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(roleForm),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Peran berhasil ditambahkan!", "success");
        setShowRoleForm(false);
        setRoleForm({ nama_role: "", deskripsi: "", permissions: ["dashboard", "menu"] });
        fetchAll();
      }
    } catch {
      showToast("Gagal menyimpan peran.", "error");
    }
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/sistem/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(supForm),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Supplier berhasil ditambahkan!", "success");
        setShowSupplierForm(false);
        setSupForm({ nama: "", telepon: "", alamat: "", catatan: "" });
        fetchAll();
      }
    } catch {
      showToast("Gagal menyimpan supplier.", "error");
    }
  };

  const handleDeleteSupplier = async (id: string) => {
    await fetch(`/api/sistem/suppliers?id=${id}`, { method: "DELETE" });
    showToast("Supplier dihapus.", "success");
    fetchAll();
  };

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/sistem/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...periodForm, sppg_id: activeSppg?.id || null }),
      });
      const json = await res.json();
      if (json.status === "success") {
        showToast("Periode baru berhasil ditambahkan!", "success");
        setShowPeriodForm(false);
        setPeriodForm({ name: "", start_date: "", end_date: "", status: "active" });
        await Promise.all([fetchAll(), refreshPeriods()]);
      }
    } catch {
      showToast("Gagal menyimpan periode.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageBreadCrumb pageTitle="Manajemen Sistem & RBAC" />

      {/* HEADER & MAIN TABS */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-gray-800 dark:text-white">
            Manajemen Sistem, Pengguna &amp; Periode
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Kelola staf &amp; relawan, profil SPPG, posisi, peran akses, supplier, periode, dan audit log.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl bg-gray-100 dark:bg-gray-800/80 p-1 gap-1">
            {[
              { id: "pengguna", label: "Pengguna & Relawan", icon: <Users className="w-4 h-4" /> },
              { id: "master", label: "Master", icon: <Building2 className="w-4 h-4" /> },
              { id: "periode", label: "Daftar Periode", icon: <Calendar className="w-4 h-4" /> },
              { id: "audit", label: "Audit Trail", icon: <History className="w-4 h-4" /> },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMainTab(t.id as typeof mainTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  mainTab === t.id
                    ? "bg-white dark:bg-gray-900 text-brand-700 dark:text-bgn-gold shadow-xs"
                    : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={syncingDapur}
            startIcon={<RefreshCw className={`w-3.5 h-3.5 ${syncingDapur ? "animate-spin" : ""}`} />}
            onClick={handleSyncDapurOnline}
          >
            {syncingDapur ? "Mengimpor..." : "Import Data Dapur Online"}
          </Button>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: PENGGUNA & RELAWAN                                       */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {mainTab === "pengguna" && (
        <ComponentCard
          title="Pengguna & Relawan"
          desc={`Total ${stafUsers.length} staf pengelola dan ${relawanUsers.length} relawan SPPG.`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {penggunaSubTab === "relawan" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  startIcon={<Download className="w-3.5 h-3.5" />}
                  onClick={handleExportRelawanCsv}
                >
                  Unduh Excel Relawan
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                size="sm"
                startIcon={<UserPlus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setUserForm((prev) => ({
                    ...prev,
                    role_name: penggunaSubTab === "staf" ? "Super Admin" : "Relawan",
                  }));
                  setShowUserForm((v) => !v);
                }}
              >
                {penggunaSubTab === "staf" ? "Tambah Pengguna" : "Tambah Relawan"}
              </Button>
            </div>
          }
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-gray-800">
            <div className="inline-flex rounded-lg bg-gray-100 dark:bg-gray-800 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPenggunaSubTab("staf")}
                className={`px-3 py-1.5 rounded-md ${
                  penggunaSubTab === "staf"
                    ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                    : "text-gray-500"
                }`}
              >
                Daftar Pengguna ({stafUsers.length})
              </button>
              <button
                type="button"
                onClick={() => setPenggunaSubTab("relawan")}
                className={`px-3 py-1.5 rounded-md ${
                  penggunaSubTab === "relawan"
                    ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                    : "text-gray-500"
                }`}
              >
                Daftar Relawan ({relawanUsers.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Cari nama atau email..."
                  className="h-9 pl-8 pr-3 w-52 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs outline-none"
              >
                <option value="">All peran</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.nama_role}>
                    {r.nama_role}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {showUserForm && (
            <form
              onSubmit={handleSaveUser}
              className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-25/50 dark:bg-brand-500/10 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <input
                required
                placeholder="Nama Lengkap *"
                value={userForm.nama_lengkap}
                onChange={(e) => setUserForm({ ...userForm, nama_lengkap: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              />
              <input
                required
                type="email"
                placeholder="Alamat Email *"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              />
              <input
                required
                type="password"
                placeholder="Kata Sandi *"
                value={userForm.password}
                onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              />
              <select
                value={userForm.position_id}
                onChange={(e) => setUserForm({ ...userForm, position_id: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              >
                <option value="">-- Posisi / Jabatan (Opsional) --</option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_jabatan} (Rp {Number(p.tarif_harian).toLocaleString("id-ID")})
                  </option>
                ))}
              </select>
              <select
                value={userForm.role_name}
                onChange={(e) => setUserForm({ ...userForm, role_name: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.nama_role}>
                    {r.nama_role}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <Button type="submit" variant="primary" size="sm">
                  Simpan
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setShowUserForm(false)}>
                  Batal
                </Button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">
                    {penggunaSubTab === "staf" ? "Peran (Role)" : "Posisi & Upah"}
                  </th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {displayedUsers.map((u) => {
                  const pos = u.position_id ? posMap.get(u.position_id) : null;
                  return (
                    <tr key={u.id} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-semibold text-gray-800 dark:text-white">
                        {u.nama_lengkap}
                      </td>
                      <td className="px-4 py-3 font-mono text-gray-600 dark:text-gray-300">
                        {u.email}
                      </td>
                      <td className="px-4 py-3">
                        {penggunaSubTab === "staf" ? (
                          <Badge color="primary">{u.role_name}</Badge>
                        ) : pos ? (
                          <div>
                            <span className="font-semibold text-gray-800 dark:text-white">
                              {pos.nama_jabatan}
                            </span>
                            <span className="block text-[11px] text-gray-500 font-mono">
                              Rp {Number(pos.tarif_harian).toLocaleString("id-ID")} / hari
                            </span>
                          </div>
                        ) : (
                          <Badge color="info">{u.role_name}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge color={u.status === "Aktif" ? "success" : "warning"}>
                          {u.status || "Aktif"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u.id)}
                          className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-error-600 hover:bg-error-50"
                          title="Hapus"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {displayedUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-500">
                      Belum ada data. Klik <strong>Import Data Dapur Online</strong> di atas untuk mengimpor 49 akun.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: MASTER (PROFIL SPPG | STOK | PERAN | POSISI | SUPPLIER)  */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {mainTab === "master" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "sppg", label: "Profil SPPG", icon: <Building2 className="w-3.5 h-3.5" /> },
              { id: "stok", label: "Master Stok", icon: <Package className="w-3.5 h-3.5" /> },
              { id: "peran", label: "Peran", icon: <Shield className="w-3.5 h-3.5" /> },
              { id: "posisi", label: "Posisi", icon: <Briefcase className="w-3.5 h-3.5" /> },
              { id: "supplier", label: "Supplier", icon: <Truck className="w-3.5 h-3.5" /> },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMasterSubTab(m.id as typeof masterSubTab)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  masterSubTab === m.id
                    ? "bg-brand-50 text-brand-700 border-brand-300 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-600"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50 dark:bg-gray-900 dark:text-gray-300 dark:border-gray-800"
                }`}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          {masterSubTab === "sppg" && (
            <ComponentCard
              title="Profil SPPG"
              desc="Identitas yayasan, struktur pejabat SPPG, dan alamat geofencing absensi."
              actions={
                <div className="inline-flex rounded-lg bg-gray-100 dark:bg-gray-800 p-0.5 text-xs font-semibold">
                  {[
                    { id: "identitas", label: "Identitas" },
                    { id: "struktur", label: "Struktur" },
                    { id: "lokasi", label: "Alamat & Lokasi" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSppgSubTab(s.id as typeof sppgSubTab)}
                      className={`px-3 py-1.5 rounded-md ${
                        sppgSubTab === s.id
                          ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                          : "text-gray-500"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              }
            >
              <form onSubmit={handleSaveSppg} className="space-y-4">
                {sppgSubTab === "identitas" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        ID / Kode SPPG
                      </label>
                      <input
                        value={currentSppg.sppg_code || ""}
                        onChange={(e) => updateSppgField({ sppg_code: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Nama SPPG
                      </label>
                      <input
                        required
                        value={currentSppg.nama_sppg}
                        onChange={(e) => updateSppgField({ nama_sppg: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Nama Yayasan
                      </label>
                      <input
                        value={currentSppg.yayasan_name || ""}
                        onChange={(e) => updateSppgField({ yayasan_name: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Ketua Yayasan / Perwakilan
                      </label>
                      <input
                        value={currentSppg.yayasan_leader || ""}
                        onChange={(e) => updateSppgField({ yayasan_leader: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        No. Rekening / Virtual Account
                      </label>
                      <input
                        value={currentSppg.bank_account_no || ""}
                        onChange={(e) => updateSppgField({ bank_account_no: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs font-mono"
                      />
                    </div>
                  </div>
                )}

                {sppgSubTab === "struktur" && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Kepala SPPG
                      </label>
                      <input
                        value={currentSppg.kepala_sppg}
                        onChange={(e) => updateSppgField({ kepala_sppg: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Pengawas Keuangan / Akuntan
                      </label>
                      <input
                        value={currentSppg.akuntan || ""}
                        onChange={(e) => updateSppgField({ akuntan: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Pengawas Gizi / Ahli Gizi
                      </label>
                      <input
                        value={currentSppg.ahli_gizi || currentSppg.pengawas_gizi}
                        onChange={(e) =>
                          updateSppgField({
                            ahli_gizi: e.target.value,
                            pengawas_gizi: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}

                {sppgSubTab === "lokasi" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Alamat Lengkap
                      </label>
                      <textarea
                        rows={2}
                        value={currentSppg.address_street || ""}
                        onChange={(e) => updateSppgField({ address_street: e.target.value })}
                        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <input
                        placeholder="Provinsi"
                        value={currentSppg.address_province || ""}
                        onChange={(e) => updateSppgField({ address_province: e.target.value })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Kabupaten / Kota"
                        value={currentSppg.address_city || ""}
                        onChange={(e) => updateSppgField({ address_city: e.target.value })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Kecamatan"
                        value={currentSppg.address_district || ""}
                        onChange={(e) => updateSppgField({ address_district: e.target.value })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Desa / Kelurahan"
                        value={currentSppg.address_village || ""}
                        onChange={(e) => updateSppgField({ address_village: e.target.value })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                      <input
                        placeholder="Kode Pos"
                        value={currentSppg.address_postal_code || ""}
                        onChange={(e) => updateSppgField({ address_postal_code: e.target.value })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs"
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder="Latitude"
                        value={currentSppg.latitude ?? ""}
                        onChange={(e) => updateSppgField({ latitude: Number(e.target.value) })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs font-mono"
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder="Longitude"
                        value={currentSppg.longitude ?? ""}
                        onChange={(e) => updateSppgField({ longitude: Number(e.target.value) })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs font-mono"
                      />
                      <input
                        type="number"
                        placeholder="Radius Absensi (Meter)"
                        value={currentSppg.geofence_radius ?? 40}
                        onChange={(e) => updateSppgField({ geofence_radius: Number(e.target.value) })}
                        className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 py-2 text-xs font-mono"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        startIcon={<MapPin className="w-3.5 h-3.5" />}
                        onClick={handleDetectLocation}
                      >
                        Deteksi Lokasi Saya
                      </Button>
                      {currentSppg.latitude && currentSppg.longitude && (
                        <a
                          href={`https://maps.google.com/?q=${currentSppg.latitude},${currentSppg.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-bgn-gold hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka Google Maps</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-gray-100 dark:border-gray-800">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={savingSppg}
                    startIcon={<Save className="w-3.5 h-3.5" />}
                  >
                    {savingSppg ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                </div>
              </form>
            </ComponentCard>
          )}

          {masterSubTab === "stok" && (
            <ComponentCard
              title={`Master Stok (${masterTotal.toLocaleString("id-ID")} Item)`}
              desc="Katalog lengkap Bahan Baku (SIPGN) dan Barang Operasional sesuai Dapur Online."
              actions={
                <div className="inline-flex rounded-lg bg-gray-100 dark:bg-gray-800 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setMasterStokType("bahan_baku");
                      setMasterPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-md ${
                      masterStokType === "bahan_baku"
                        ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                        : "text-gray-500"
                    }`}
                  >
                    Bahan Baku
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMasterStokType("operasional");
                      setMasterPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-md ${
                      masterStokType === "operasional"
                        ? "bg-white dark:bg-gray-700 text-brand-700 dark:text-white shadow-xs"
                        : "text-gray-500"
                    }`}
                  >
                    Operasional
                  </button>
                </div>
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={masterStokSearch}
                    onChange={(e) => {
                      setMasterStokSearch(e.target.value);
                      setMasterPage(1);
                    }}
                    placeholder="Cari kode atau nama item..."
                    className="h-9 w-full pl-8 pr-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
                  />
                </div>

                {masterStokType === "bahan_baku" ? (
                  <>
                    <select
                      value={masterKelompok}
                      onChange={(e) => {
                        setMasterKelompok(e.target.value);
                        setMasterSubKelompok("");
                        setMasterPage(1);
                      }}
                      className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs outline-none"
                    >
                      <option value="">Semua kelompok</option>
                      {(masterFilters.kelompokList || []).map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                    <select
                      value={masterSubKelompok}
                      onChange={(e) => {
                        setMasterSubKelompok(e.target.value);
                        setMasterPage(1);
                      }}
                      className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs outline-none"
                    >
                      <option value="">Semua subkelompok</option>
                      {(masterFilters.subKelompokList || []).map((sk) => (
                        <option key={sk} value={sk}>
                          {sk}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <select
                    value={masterKategori}
                    onChange={(e) => {
                      setMasterKategori(e.target.value);
                      setMasterPage(1);
                    }}
                    className="h-9 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 px-3 text-xs outline-none"
                  >
                    <option value="">Semua Kategori</option>
                    {(masterFilters.kategoriList || []).map((kat) => (
                      <option key={kat} value={kat}>
                        {kat}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                      <th className="px-4 py-3">Kode</th>
                      <th className="px-4 py-3">
                        {masterStokType === "bahan_baku" ? "Nama Bahan Baku" : "Nama Barang"}
                      </th>
                      <th className="px-4 py-3">Satuan</th>
                      {masterStokType === "bahan_baku" ? (
                        <>
                          <th className="px-4 py-3 text-center">BDD (%)</th>
                          <th className="px-4 py-3">Mapping ERP</th>
                          <th className="px-4 py-3">Kelompok / Sub-Kelompok</th>
                        </>
                      ) : (
                        <>
                          <th className="px-4 py-3">Kategori</th>
                          <th className="px-4 py-3 text-right">Harga Satuan</th>
                          <th className="px-4 py-3 text-center">Track Stok</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {stockItems.map((s) => (
                      <tr key={s.id} className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5 font-mono text-gray-500 whitespace-nowrap">
                          {s.kode}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-gray-800 dark:text-white">
                          {s.nama || s.nama_barang || "-"}
                        </td>
                        <td className="px-4 py-2.5 uppercase">{s.satuan}</td>
                        {masterStokType === "bahan_baku" ? (
                          <>
                            <td className="px-4 py-2.5 text-center font-mono">{s.bdd ?? 100}%</td>
                            <td className="px-4 py-2.5">
                              <Badge color="primary">
                                {s.kategori_aksis || s.sumber || "SIPGN"}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-gray-500">
                              {[s.kelompok, s.sub_kelompok].filter(Boolean).join(" / ") || "-"}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="px-4 py-2.5">
                              <Badge color="info">{s.kategori || "Operasional"}</Badge>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">
                              Rp {Number(s.harga_satuan || 0).toLocaleString("id-ID")}
                            </td>
                            <td className="px-4 py-2.5 text-center">
                              <Badge color={s.is_track_stock !== false ? "success" : "warning"}>
                                {s.is_track_stock !== false ? "Ya" : "Tidak"}
                              </Badge>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                    {stockItems.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-gray-500">
                          Tidak ada item master ditemukan.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <span>Baris:</span>
                  <select
                    value={masterLimit}
                    onChange={(e) => {
                      setMasterLimit(Number(e.target.value));
                      setMasterPage(1);
                    }}
                    className="h-8 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 text-xs"
                  >
                    {[15, 25, 50, 100].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <span>
                    Halaman {masterPage} dari {masterTotalPages} ({masterTotal.toLocaleString("id-ID")} item)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={masterPage <= 1}
                    onClick={() => setMasterPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={masterPage >= masterTotalPages}
                    onClick={() => setMasterPage((p) => Math.min(masterTotalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </ComponentCard>
          )}

          {masterSubTab === "peran" && (
            <ComponentCard
              title="Peran (Role & Hak Akses)"
              desc="Pengaturan peran pengguna dan modul yang dapat diakses."
              actions={
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  startIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowRoleForm((v) => !v)}
                >
                  Tambah Peran
                </Button>
              }
            >
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={roleSearch}
                  onChange={(e) => setRoleSearch(e.target.value)}
                  placeholder="Cari peran..."
                  className="h-9 w-full pl-8 pr-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
                />
              </div>

              {showRoleForm && (
                <form
                  onSubmit={handleSaveRole}
                  className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-25/50 dark:bg-brand-500/10 p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      required
                      placeholder="Nama Peran *"
                      value={roleForm.nama_role}
                      onChange={(e) => setRoleForm({ ...roleForm, nama_role: e.target.value })}
                      className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                    />
                    <input
                      placeholder="Deskripsi Peran"
                      value={roleForm.deskripsi}
                      onChange={(e) => setRoleForm({ ...roleForm, deskripsi: e.target.value })}
                      className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ALL_MODULES.map((mod) => {
                      const checked = roleForm.permissions.includes(mod);
                      return (
                        <label key={mod} className="inline-flex items-center gap-1.5 text-xs">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setRoleForm((prev) => ({
                                ...prev,
                                permissions: e.target.checked
                                  ? [...prev.permissions, mod]
                                  : prev.permissions.filter((m) => m !== mod),
                              }))
                            }
                          />
                          <span className="capitalize">{mod}</span>
                        </label>
                      );
                    })}
                  </div>
                  <Button type="submit" variant="primary" size="sm">
                    Simpan Peran
                  </Button>
                </form>
              )}

              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                      <th className="px-4 py-3">Nama Peran</th>
                      <th className="px-4 py-3">Deskripsi</th>
                      <th className="px-4 py-3">Hak Akses Halaman</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {roles
                      .filter((r) =>
                        !roleSearch.trim()
                          ? true
                          : r.nama_role.toLowerCase().includes(roleSearch.toLowerCase())
                      )
                      .map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-bold text-gray-800 dark:text-white">
                            {r.nama_role}
                          </td>
                          <td className="px-4 py-3 text-gray-500">{r.deskripsi || "-"}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {(r.permissions || []).map((p) => (
                                <Badge key={p} color="primary">
                                  {p}
                                </Badge>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </ComponentCard>
          )}

          {masterSubTab === "posisi" && (
            <ComponentCard
              title="Posisi Kerja Relawan"
              desc="Daftar posisi/jabatan relawan beserta tarif upah harian (dasar perhitungan Payroll)."
              actions={
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  startIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowPosForm((v) => !v)}
                >
                  Tambah Posisi
                </Button>
              }
            >
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder="Cari posisi..."
                  className="h-9 w-full pl-8 pr-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
                />
              </div>

              {showPosForm && (
                <form
                  onSubmit={handleSavePosition}
                  className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-25/50 dark:bg-brand-500/10 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
                >
                  <input
                    required
                    placeholder="Nama Posisi *"
                    value={posForm.nama_jabatan}
                    onChange={(e) => setPosForm({ ...posForm, nama_jabatan: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    required
                    placeholder="Upah Default (Rp)"
                    value={posForm.tarif_harian}
                    onChange={(e) => setPosForm({ ...posForm, tarif_harian: Number(e.target.value) })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    placeholder="Kategori (Relawan / Staf)"
                    value={posForm.kategori}
                    onChange={(e) => setPosForm({ ...posForm, kategori: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                  <Button type="submit" variant="primary" size="sm">
                    Simpan Posisi
                  </Button>
                </form>
              )}

              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                      <th className="px-4 py-3">Kode</th>
                      <th className="px-4 py-3">Nama Posisi / Jabatan</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3 text-right">Jumlah Upah / Hari</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {positions
                      .filter((p) =>
                        !posSearch.trim()
                          ? true
                          : p.nama_jabatan.toLowerCase().includes(posSearch.toLowerCase())
                      )
                      .map((p, idx) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3 font-mono text-gray-500">
                            POS-{String(idx + 1).padStart(3, "0")}
                          </td>
                          <td className="px-4 py-3 font-semibold text-gray-800 dark:text-white">
                            {p.nama_jabatan}
                          </td>
                          <td className="px-4 py-3">
                            <Badge color="info">{p.kategori}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold">
                            Rp {Number(p.tarif_harian).toLocaleString("id-ID")}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeletePosition(p.id)}
                              className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-error-600 hover:bg-error-50"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </ComponentCard>
          )}

          {masterSubTab === "supplier" && (
            <ComponentCard
              title="Master Data Supplier"
              desc="Daftar supplier bahan baku & barang operasional SPPG."
              actions={
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  startIcon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setShowSupplierForm((v) => !v)}
                >
                  Tambah Supplier
                </Button>
              }
            >
              {showSupplierForm && (
                <form
                  onSubmit={handleSaveSupplier}
                  className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-25/50 dark:bg-brand-500/10 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
                >
                  <input
                    required
                    placeholder="Nama Supplier *"
                    value={supForm.nama}
                    onChange={(e) => setSupForm({ ...supForm, nama: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Telepon"
                    value={supForm.telepon}
                    onChange={(e) => setSupForm({ ...supForm, telepon: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Alamat"
                    value={supForm.alamat}
                    onChange={(e) => setSupForm({ ...supForm, alamat: e.target.value })}
                    className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                  <Button type="submit" variant="primary" size="sm">
                    Simpan Supplier
                  </Button>
                </form>
              )}

              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                      <th className="px-4 py-3">Nama Supplier</th>
                      <th className="px-4 py-3">Telepon</th>
                      <th className="px-4 py-3">Alamat</th>
                      <th className="px-4 py-3">Catatan</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {suppliers.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3 font-semibold text-gray-800 dark:text-white">
                          {s.nama}
                        </td>
                        <td className="px-4 py-3">{s.telepon || "-"}</td>
                        <td className="px-4 py-3">{s.alamat || "-"}</td>
                        <td className="px-4 py-3 text-gray-500">{s.catatan || "-"}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSupplier(s.id)}
                            className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-error-600 hover:bg-error-50"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ComponentCard>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* TAB 3: DAFTAR PERIODE                                           */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {mainTab === "periode" && (
        <ComponentCard
          title="Daftar Periode Operasional"
          desc="Poros periode operasional SPPG (Menu, PO, Keuangan, dan Penerima Manfaat)."
          actions={
            <Button
              type="button"
              variant="primary"
              size="sm"
              startIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowPeriodForm((v) => !v)}
            >
              Tambah Periode
            </Button>
          }
        >
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={periodSearch}
              onChange={(e) => setPeriodSearch(e.target.value)}
              placeholder="Cari periode..."
              className="h-9 w-full pl-8 pr-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
            />
          </div>

          {showPeriodForm && (
            <form
              onSubmit={handleSavePeriod}
              className="rounded-xl border border-brand-200 dark:border-brand-500/30 bg-brand-25/50 dark:bg-brand-500/10 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                required
                placeholder="Nama Periode (mis. 01 Jan 2027 - 15 Jan 2027)"
                value={periodForm.name}
                onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              />
              <input
                type="date"
                required
                value={periodForm.start_date}
                onChange={(e) => setPeriodForm({ ...periodForm, start_date: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              />
              <input
                type="date"
                required
                value={periodForm.end_date}
                onChange={(e) => setPeriodForm({ ...periodForm, end_date: e.target.value })}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs"
              />
              <Button type="submit" variant="primary" size="sm">
                Simpan Periode
              </Button>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                  <th className="px-4 py-3">Rentang Periode</th>
                  <th className="px-4 py-3">Tanggal Mulai</th>
                  <th className="px-4 py-3">Tanggal Selesai</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {periods
                  .filter((p) =>
                    !periodSearch.trim()
                      ? true
                      : p.name.toLowerCase().includes(periodSearch.toLowerCase())
                  )
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-semibold text-gray-800 dark:text-white">
                        {p.name}
                      </td>
                      <td className="px-4 py-3">{formatDateShort(p.start_date)}</td>
                      <td className="px-4 py-3">{formatDateShort(p.end_date)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge color={p.status === "active" ? "success" : "info"}>
                          {p.status === "active" ? "Aktif" : "Selesai"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* TAB 4: AUDIT TRAIL                                              */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {mainTab === "audit" && (
        <ComponentCard
          title="Audit Trail"
          desc="Riwayat login serta seluruh aktivitas tambah, ubah, hapus, dan validasi akun workspace."
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              startIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />}
              onClick={fetchAll}
            >
              Refresh
            </Button>
          }
        >
          <div className="relative w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Cari pengguna, aksi, atau keterangan..."
              className="h-9 w-full pl-8 pr-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800 text-xs outline-none"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-800 text-[11px] font-bold uppercase text-gray-500">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Modul</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {auditLogs
                  .filter((a) =>
                    !auditSearch.trim()
                      ? true
                      : (a.user_name || "").toLowerCase().includes(auditSearch.toLowerCase()) ||
                        (a.action || "").toLowerCase().includes(auditSearch.toLowerCase()) ||
                        (a.detail || "").toLowerCase().includes(auditSearch.toLowerCase())
                  )
                  .map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-gray-500">
                        {formatDateShort(a.created_at)}
                      </td>
                      <td className="px-4 py-3 font-semibold">{a.user_name || "-"}</td>
                      <td className="px-4 py-3">
                        <Badge color="primary">{a.action}</Badge>
                      </td>
                      <td className="px-4 py-3 uppercase text-gray-500">{a.module}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{a.detail}</td>
                    </tr>
                  ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-gray-500">
                      Belum ada catatan audit log.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </ComponentCard>
      )}
    </div>
  );
}
