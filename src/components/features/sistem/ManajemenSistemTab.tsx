"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Calendar,
  History,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Trash2,
  Truck,
  UserPlus,
  Users,
} from "lucide-react";
import ComponentCard from "@/components/common/ComponentCard";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import Button from "@/components/ui/button/Button";
import SbPageHeader from "@/components/ui/SbPageHeader";
import SbCard from "@/components/ui/SbCard";
import SbTable from "@/components/ui/SbTable";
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
}

interface AuditLogItem {
  id: string;
  created_at: string;
  user_name: string;
  action: string;
  module: string;
  detail: string;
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

interface SupplierItem {
  id: string;
  nama: string;
  telepon: string;
  alamat: string;
  catatan: string;
}

interface ManajemenSistemTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
  onRefreshSppg?: () => void;
  initialSubTab?: "sppg" | "periods" | "suppliers" | "users" | "positions" | "roles" | "audit";
}

export default function ManajemenSistemTab({
  sppgList,
  showToast,
  onRefreshSppg,
  initialSubTab = "sppg",
}: ManajemenSistemTabProps) {
  const { refreshPeriods } = usePeriod();
  const [subTab, setSubTab] = useState<"sppg" | "periods" | "suppliers" | "users" | "positions" | "roles" | "audit">(initialSubTab);
  const [savingSppg, setSavingSppg] = useState(false);
  const [selectedSppgIdx, setSelectedSppgIdx] = useState(0);
  const activeSppg = sppgList[selectedSppgIdx] || sppgList[0] || null;
  const [sppgDraft, setSppgDraft] = useState<SppgData | null>(null);
  const currentSppg: SppgData = sppgDraft && sppgDraft.id === activeSppg?.id
    ? sppgDraft
    : (activeSppg || {
        nama_sppg: "",
        porsi_kecil: 0,
        porsi_besar: 0,
        balita: 0,
        bumil: 0,
        busui: 0,
        kepala_sppg: "",
        pengawas_gizi: "",
      });

  const updateSppgField = (patch: Partial<SppgData>) => {
    setSppgDraft({ ...currentSppg, ...patch });
  };

  const handleSaveSppgProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSppg.nama_sppg.trim()) {
      showToast("Nama SPPG wajib diisi.", "error");
      return;
    }
    setSavingSppg(true);
    try {
      const method = currentSppg.id ? "PUT" : "POST";
      const res = await fetch("/api/sppg", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...currentSppg,
          pengawas_gizi: currentSppg.ahli_gizi || currentSppg.pengawas_gizi || "",
        }),
      });
      const json = await res.json();
      if (!res.ok || json.status !== "success") {
        throw new Error(json.message || "Gagal menyimpan profil SPPG.");
      }
      setSppgDraft(null);
      showToast("Profil & Master SPPG berhasil disimpan!", "success");
      onRefreshSppg?.();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan profil SPPG.", "error");
    } finally {
      setSavingSppg(false);
    }
  };
  const [needsMigration, setNeedsMigration] = useState(false);
  const [loading, setLoading] = useState(false);

  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [positions, setPositions] = useState<PositionItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [supplierForm, setSupplierForm] = useState({ nama: "", telepon: "", alamat: "", catatan: "" });

  // Form States
  const [periodForm, setPeriodForm] = useState({
    sppg_id: "",
    name: "",
    start_date: "",
    end_date: "",
    status: "active",
    health_fund: 0,
  });

  const [positionForm, setPositionForm] = useState({
    nama_jabatan: "",
    tarif_harian: 0,
    kategori: "Relawan Dapur",
  });

  const [roleForm, setRoleForm] = useState({
    nama_role: "",
    deskripsi: "",
    permissions: ["dashboard", "menu"] as string[],
  });

  const [userForm, setUserForm] = useState({
    sppg_id: "",
    position_id: "",
    nama_lengkap: "",
    email: "",
    password: "",
    telepon: "",
    nik: "",
    role_name: "Relawan",
    status: "Aktif",
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, posRes, rRes, uRes, aRes, sRes] = await Promise.all([
        fetch("/api/sistem/periods").then((r) => r.json()),
        fetch("/api/sistem/positions").then((r) => r.json()),
        fetch("/api/sistem/roles").then((r) => r.json()),
        fetch("/api/sistem/users").then((r) => r.json()),
        fetch("/api/sistem/audit-logs").then((r) => r.json()),
        fetch("/api/sistem/suppliers").then((r) => r.json()),
      ]);

      if (pRes.needsMigration || posRes.needsMigration || rRes.needsMigration || uRes.needsMigration) {
        setNeedsMigration(true);
      } else {
        setNeedsMigration(false);
      }

      if (pRes.status === "success") setPeriods(pRes.data || []);
      if (posRes.status === "success") setPositions(posRes.data || []);
      if (rRes.status === "success") setRoles(rRes.data || []);
      if (uRes.status === "success") setUsers(uRes.data || []);
      if (aRes.status === "success") setAuditLogs(aRes.data || []);
      if (sRes.status === "success") setSuppliers(sRes.data || []);
    } catch {
      showToast("Gagal memuat data Manajemen Sistem.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAll();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/sistem/periods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...periodForm, sppg_id: periodForm.sppg_id || sppgList[0]?.id || null }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Periode operasional ditambahkan.", "success");
      setPeriodForm({ sppg_id: "", name: "", start_date: "", end_date: "", status: "active", health_fund: 0 });
      fetchAll();
      void refreshPeriods();
    } else {
      showToast(json.message || "Gagal membuat periode.", "error");
    }
  };

  const handleTogglePeriodStatus = async (p: PeriodItem) => {
    const nextStatus = p.status === "active" ? "closed" : "active";
    const res = await fetch("/api/sistem/periods", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...p, status: nextStatus }),
    });
    if (res.ok) {
      showToast(`Status periode diubah menjadi ${nextStatus}.`, "success");
      fetchAll();
    }
  };

  const handleDelete = async (endpoint: string, id: string, label: string) => {
    if (!confirm(`Hapus ${label} ini?`)) return;
    const res = await fetch(`${endpoint}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`${label} berhasil dihapus.`, "success");
      fetchAll();
    } else {
      showToast(`Gagal menghapus ${label}.`, "error");
    }
  };

  const handleCreatePosition = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/sistem/positions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(positionForm),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Jabatan berhasil ditambahkan.", "success");
      setPositionForm({ nama_jabatan: "", tarif_harian: 0, kategori: "Relawan Dapur" });
      fetchAll();
    } else {
      showToast(json.message || "Gagal menambah jabatan.", "error");
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/sistem/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(roleForm),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Role akses berhasil ditambahkan.", "success");
      setRoleForm({ nama_role: "", deskripsi: "", permissions: ["dashboard", "menu"] });
      fetchAll();
    } else {
      showToast(json.message || "Gagal menambah role.", "error");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/sistem/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...userForm,
        sppg_id: userForm.sppg_id || sppgList[0]?.id || null,
        position_id: userForm.position_id || null,
      }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("User / Relawan berhasil didaftarkan.", "success");
      setUserForm({
        sppg_id: "",
        position_id: "",
        nama_lengkap: "",
        email: "",
        password: "",
        telepon: "",
        nik: "",
        role_name: "Relawan",
        status: "Aktif",
      });
      fetchAll();
    } else {
      showToast(json.message || "Gagal mendaftarkan user.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <SbPageHeader
        title="Manajemen Sistem"
        subtitle="Pengelolaan periode operasional, akun user & relawan, jabatan, hak akses role, dan audit log aktivitas."
        icon={<Shield className="w-5 h-5" />}
        actions={
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Muat Ulang</span>
          </button>
        }
      />

      {needsMigration && (
        <div className="rounded-2xl border border-bgn-gold/50 bg-bgn-gold-50 dark:bg-bgn-gold/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-bgn-gold-600 dark:text-bgn-gold shrink-0 mt-0.5" />
          <div className="text-xs text-gray-700 dark:text-gray-200 space-y-1">
            <p className="font-bold text-bgn-navy dark:text-bgn-gold">
              Tabel Fase 1 Belum Dibuat di Supabase
            </p>
            <p>
              Silakan jalankan blok SQL <code className="font-mono font-bold">FASE 1: Manajemen Sistem</code> pada file <code className="font-mono font-bold">schema.sql</code> di Supabase SQL Editor Anda, lalu klik <strong>Muat Ulang</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "sppg", label: "Profil & Master SPPG", icon: <Building2 className="w-4 h-4" /> },
          { id: "periods", label: "Periode Operasional", icon: <Calendar className="w-4 h-4" /> },
          { id: "suppliers", label: "Supplier Bahan", icon: <Truck className="w-4 h-4" /> },
          { id: "users", label: "User & Relawan", icon: <Users className="w-4 h-4" /> },
          { id: "positions", label: "Jabatan & Tarif", icon: <Briefcase className="w-4 h-4" /> },
          { id: "roles", label: "Role & Hak Akses", icon: <Shield className="w-4 h-4" /> },
          { id: "audit", label: "Audit Log", icon: <History className="w-4 h-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              subTab === t.id
                ? "bg-brand-500 text-white shadow-theme-xs"
                : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* 0. PROFIL & MASTER SPPG (DAPUR ONLINE PARITY) */}
      {subTab === "sppg" && (
        <form onSubmit={handleSaveSppgProfile} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {sppgList.length > 1 ? (
              <select
                value={selectedSppgIdx}
                onChange={(e) => {
                  setSelectedSppgIdx(Number(e.target.value));
                  setSppgDraft(null);
                }}
                className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-bold"
              >
                {sppgList.map((s, idx) => (
                  <option key={s.id || idx} value={idx}>{s.nama_sppg}</option>
                ))}
              </select>
            ) : (
              <div className="text-xs font-bold text-gray-600 dark:text-gray-300">
                Kode SPPG: <span className="text-brand-600 font-black">{currentSppg.sppg_code || "-"}</span> · Domain: <span className="font-mono">{currentSppg.domain || "-"}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={savingSppg}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{savingSppg ? "Menyimpan..." : "Simpan Profil SPPG"}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Identitas SPPG & Yayasan */}
            <SbCard title="Identitas SPPG & Yayasan" subtitle="Sesuai /api/v1/tenant/profile Dapur Online">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="font-bold text-gray-500 block mb-1">Nama SPPG</label>
                  <input
                    type="text"
                    value={currentSppg.nama_sppg || ""}
                    onChange={(e) => updateSppgField({ nama_sppg: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Kode SPPG</label>
                  <input
                    type="text"
                    value={currentSppg.sppg_code || ""}
                    onChange={(e) => updateSppgField({ sppg_code: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Domain Tenant</label>
                  <input
                    type="text"
                    value={currentSppg.domain || ""}
                    onChange={(e) => updateSppgField({ domain: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Nama Yayasan</label>
                  <input
                    type="text"
                    value={currentSppg.yayasan_name || ""}
                    onChange={(e) => updateSppgField({ yayasan_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Ketua Yayasan</label>
                  <input
                    type="text"
                    value={currentSppg.yayasan_leader || ""}
                    onChange={(e) => updateSppgField({ yayasan_leader: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">No. Rekening Bank</label>
                  <input
                    type="text"
                    value={currentSppg.bank_account_no || ""}
                    onChange={(e) => updateSppgField({ bank_account_no: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Folder Google Drive LPDH</label>
                  <input
                    type="url"
                    value={currentSppg.gdrive_lpdh_folder_url || ""}
                    onChange={(e) => updateSppgField({ gdrive_lpdh_folder_url: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                  />
                </div>
              </div>
            </SbCard>

            {/* Struktur Pengelola & Sasaran Porsi */}
            <SbCard title="Struktur Pengelola & Porsi" subtitle="Penanggung jawab SPPG dan kapasitas porsi">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Kepala SPPG</label>
                  <input
                    type="text"
                    value={currentSppg.kepala_sppg || ""}
                    onChange={(e) => updateSppgField({ kepala_sppg: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Pengawas Gizi / Ahli Gizi</label>
                  <input
                    type="text"
                    value={currentSppg.ahli_gizi || currentSppg.pengawas_gizi || ""}
                    onChange={(e) => updateSppgField({ ahli_gizi: e.target.value, pengawas_gizi: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Pengawas Keuangan / Akuntan</label>
                  <input
                    type="text"
                    value={currentSppg.akuntan || ""}
                    onChange={(e) => updateSppgField({ akuntan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-semibold"
                  />
                </div>
                <div className="sm:col-span-3 grid grid-cols-5 gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                  <div>
                    <label className="font-bold text-gray-500 block mb-1 text-[10px]">Porsi Kecil</label>
                    <input
                      type="number"
                      value={currentSppg.porsi_kecil || 0}
                      onChange={(e) => updateSppgField({ porsi_kecil: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 font-bold text-right"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-500 block mb-1 text-[10px]">Porsi Besar</label>
                    <input
                      type="number"
                      value={currentSppg.porsi_besar || 0}
                      onChange={(e) => updateSppgField({ porsi_besar: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 font-bold text-right"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-500 block mb-1 text-[10px]">Balita</label>
                    <input
                      type="number"
                      value={currentSppg.balita || 0}
                      onChange={(e) => updateSppgField({ balita: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 font-bold text-right"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-500 block mb-1 text-[10px]">Bumil</label>
                    <input
                      type="number"
                      value={currentSppg.bumil || 0}
                      onChange={(e) => updateSppgField({ bumil: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 font-bold text-right"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-gray-500 block mb-1 text-[10px]">Busui</label>
                    <input
                      type="number"
                      value={currentSppg.busui || 0}
                      onChange={(e) => updateSppgField({ busui: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 font-bold text-right"
                    />
                  </div>
                </div>
              </div>
            </SbCard>
          </div>

          {/* Alamat & Geofence Lokasi */}
          <SbCard title="Alamat & Geofence Lokasi SPPG" subtitle="Koordinat absensi & alamat lengkap dapur SPPG">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="font-bold text-gray-500 block mb-1">Alamat Jalan</label>
                <input
                  type="text"
                  value={currentSppg.address_street || ""}
                  onChange={(e) => updateSppgField({ address_street: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Desa / Kelurahan</label>
                <input
                  type="text"
                  value={currentSppg.address_village || ""}
                  onChange={(e) => updateSppgField({ address_village: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Kecamatan</label>
                <input
                  type="text"
                  value={currentSppg.address_district || ""}
                  onChange={(e) => updateSppgField({ address_district: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Kabupaten / Kota</label>
                <input
                  type="text"
                  value={currentSppg.address_city || ""}
                  onChange={(e) => updateSppgField({ address_city: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Provinsi</label>
                <input
                  type="text"
                  value={currentSppg.address_province || ""}
                  onChange={(e) => updateSppgField({ address_province: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800"
                />
              </div>
              <div>
                <label className="font-bold text-gray-500 block mb-1">Kode Pos</label>
                <input
                  type="text"
                  value={currentSppg.address_postal_code || ""}
                  onChange={(e) => updateSppgField({ address_postal_code: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Lat</label>
                  <input
                    type="number"
                    step="any"
                    value={currentSppg.latitude ?? ""}
                    onChange={(e) => updateSppgField({ latitude: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Lng</label>
                  <input
                    type="number"
                    step="any"
                    value={currentSppg.longitude ?? ""}
                    onChange={(e) => updateSppgField({ longitude: Number(e.target.value) })}
                    className="w-full px-2 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-500 block mb-1">Radius (m)</label>
                  <input
                    type="number"
                    value={currentSppg.geofence_radius ?? 40}
                    onChange={(e) => updateSppgField({ geofence_radius: Number(e.target.value) || 40 })}
                    className="w-full px-2 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-bold"
                  />
                </div>
              </div>
            </div>
          </SbCard>
        </form>
      )}

      {/* 1B. SUPPLIER BAHAN BAKU */}
      {subTab === "suppliers" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <ComponentCard
              title={editingSupplierId ? "Edit Supplier" : "Tambah Supplier Baru"}
              desc="Master supplier untuk dropdown Penyusunan Menu & PO"
            >
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const method = editingSupplierId ? "PUT" : "POST";
                  const res = await fetch("/api/sistem/suppliers", {
                    method,
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(editingSupplierId ? { id: editingSupplierId, ...supplierForm } : supplierForm),
                  });
                  const json = await res.json();
                  if (res.ok && json.status === "success") {
                    showToast(editingSupplierId ? "Supplier diperbarui." : "Supplier ditambahkan.", "success");
                    setEditingSupplierId(null);
                    setSupplierForm({ nama: "", telepon: "", alamat: "", catatan: "" });
                    void fetchAll();
                  } else {
                    showToast(json.message || "Gagal menyimpan supplier.", "error");
                  }
                }}
                className="space-y-3 text-xs"
              >
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Nama Supplier</label>
                  <input
                    required
                    type="text"
                    value={supplierForm.nama}
                    onChange={(e) => setSupplierForm({ ...supplierForm, nama: e.target.value })}
                    placeholder="Contoh: Ud Bintang Rinjani"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">No. Telepon / WA</label>
                  <input
                    type="text"
                    value={supplierForm.telepon}
                    onChange={(e) => setSupplierForm({ ...supplierForm, telepon: e.target.value })}
                    placeholder="08..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Alamat</label>
                  <input
                    type="text"
                    value={supplierForm.alamat}
                    onChange={(e) => setSupplierForm({ ...supplierForm, alamat: e.target.value })}
                    placeholder="Alamat supplier..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="font-semibold text-gray-600 dark:text-gray-300 block mb-1">Catatan</label>
                  <input
                    type="text"
                    value={supplierForm.catatan}
                    onChange={(e) => setSupplierForm({ ...supplierForm, catatan: e.target.value })}
                    placeholder="Kategori bahan / keterangan..."
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button type="submit" size="sm" variant="primary" startIcon={<Save size={14} />}>
                    {editingSupplierId ? "Simpan Perubahan" : "Tambah Supplier"}
                  </Button>
                  {editingSupplierId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingSupplierId(null);
                        setSupplierForm({ nama: "", telepon: "", alamat: "", catatan: "" });
                      }}
                    >
                      Batal
                    </Button>
                  )}
                </div>
              </form>
            </ComponentCard>
          </div>

          <div className="lg:col-span-8">
            <ComponentCard title="Daftar Supplier Terdaftar" desc={`${suppliers.length} supplier siap dipilih di Menu Planner`}>
              <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/[0.05]">
                <div className="max-w-full overflow-x-auto">
                  <Table className="text-xs text-left">
                    <TableHeader className="border-b border-gray-100 dark:border-white/[0.05]">
                      <TableRow>
                        <TableCell isHeader className="px-4 py-3 font-medium text-gray-500">Nama Supplier</TableCell>
                        <TableCell isHeader className="px-3 py-3 font-medium text-gray-500">Telepon</TableCell>
                        <TableCell isHeader className="px-3 py-3 font-medium text-gray-500">Alamat</TableCell>
                        <TableCell isHeader className="px-4 py-3 font-medium text-gray-500 text-right">Aksi</TableCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                      {suppliers.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="px-4 py-6 text-center text-gray-400">
                            Belum ada supplier terdaftar.
                          </TableCell>
                        </TableRow>
                      ) : (
                        suppliers.map((sup) => (
                          <TableRow key={sup.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                            <TableCell className="px-4 py-3 font-semibold text-gray-800 dark:text-white/90">
                              {sup.nama}
                              {sup.catatan && <span className="block text-[10px] font-normal text-gray-400">{sup.catatan}</span>}
                            </TableCell>
                            <TableCell className="px-3 py-3 font-mono text-gray-600 dark:text-gray-300">{sup.telepon || "-"}</TableCell>
                            <TableCell className="px-3 py-3 text-gray-600 dark:text-gray-300">{sup.alamat || "-"}</TableCell>
                            <TableCell className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSupplierId(sup.id);
                                  setSupplierForm({ nama: sup.nama, telepon: sup.telepon, alamat: sup.alamat, catatan: sup.catatan });
                                }}
                                className="text-brand-600 font-semibold hover:underline"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm(`Hapus supplier "${sup.nama}"?`)) return;
                                  const res = await fetch(`/api/sistem/suppliers?id=${encodeURIComponent(sup.id)}`, { method: "DELETE" });
                                  if (res.ok) {
                                    showToast("Supplier dihapus.", "success");
                                    void fetchAll();
                                  }
                                }}
                                className="text-red-500 hover:underline"
                              >
                                Hapus
                              </button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </ComponentCard>
          </div>
        </div>
      )}

      {/* 1. PERIODE OPERASIONAL */}
      {subTab === "periods" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Tambah Periode Baru" subtitle="Siklus operasional Dapur SPPG">
              <form onSubmit={handleCreatePeriod} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Nama Periode</label>
                  <input
                    type="text"
                    required
                    value={periodForm.name}
                    onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })}
                    placeholder="Contoh: 14 Dec 2026 - 31 Dec 2026"
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Tanggal Mulai</label>
                    <input
                      type="date"
                      required
                      value={periodForm.start_date}
                      onChange={(e) => setPeriodForm({ ...periodForm, start_date: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Tanggal Selesai</label>
                    <input
                      type="date"
                      required
                      value={periodForm.end_date}
                      onChange={(e) => setPeriodForm({ ...periodForm, end_date: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Dana Kesehatan / Tambahan (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={periodForm.health_fund}
                    onChange={(e) => setPeriodForm({ ...periodForm, health_fund: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white transition-colors"
                >
                  <Plus className="w-4 h-4" /> Simpan Periode
                </button>
              </form>
            </SbCard>
          </div>

          <div className="lg:col-span-8">
            <SbCard
              title="Daftar Periode Operasional"
              subtitle={`${periods.length} periode tercatat`}
              actions={
                <button
                  type="button"
                  onClick={async () => {
                    const r = await fetch("/api/sistem/periods/sync-dapur-online", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ sppg_id: sppgList[0]?.id || null }),
                    });
                    const j = await r.json();
                    if (r.ok && j.status === "success") {
                      showToast(j.message, "success");
                      void fetchAll();
                      void refreshPeriods();
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-bgn-gold hover:bg-bgn-gold-600 text-bgn-navy text-xs font-bold"
                >
                  Sync Periode Dapur Online
                </button>
              }
            >
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Nama Periode</th>
                      <th className="px-4 py-3">Rentang Tanggal</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {periods.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada periode operasional.</td>
                      </tr>
                    ) : (
                      periods.map((p) => (
                        <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{p.name}</td>
                          <td className="px-4 py-3 font-mono text-gray-500">{p.start_date} s/d {p.end_date}</td>
                          <td className="px-4 py-3">
                            <button type="button" onClick={() => handleTogglePeriodStatus(p)}>
                              <Badge color={p.status === "active" ? "success" : "light"}>
                                {p.status === "active" ? "Aktif" : "Tutup"}
                              </Badge>
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete("/api/sistem/periods", p.id, "periode")}
                              className="p-1.5 rounded-lg text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 2. USER & RELAWAN */}
      {subTab === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Tambah User / Relawan" subtitle="Akun login & data relawan SPPG">
              <form onSubmit={handleCreateUser} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={userForm.nama_lengkap}
                    onChange={(e) => setUserForm({ ...userForm, nama_lengkap: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Email Login</label>
                  <input
                    type="email"
                    required
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Password Awal</label>
                  <input
                    type="password"
                    required
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Role</label>
                    <select
                      value={userForm.role_name}
                      onChange={(e) => setUserForm({ ...userForm, role_name: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                    >
                      <option value="Super Admin">Super Admin</option>
                      <option value="Kepala SPPG">Kepala SPPG</option>
                      <option value="Ahli Gizi">Ahli Gizi</option>
                      <option value="Akuntan">Akuntan</option>
                      <option value="Relawan">Relawan</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.nama_role}>{r.nama_role}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">No. Telepon</label>
                    <input
                      type="text"
                      value={userForm.telepon}
                      onChange={(e) => setUserForm({ ...userForm, telepon: e.target.value })}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white transition-colors"
                >
                  <UserPlus className="w-4 h-4" /> Daftarkan User
                </button>
              </form>
            </SbCard>
          </div>

          <div className="lg:col-span-8">
            <SbCard title="Daftar User & Relawan SPPG" subtitle={`${users.length} akun terdaftar`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Nama & Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada user terdaftar di tabel mbg_users.</td>
                      </tr>
                    ) : (
                      users.map((u) => (
                        <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <span className="font-semibold text-gray-900 dark:text-white block">{u.nama_lengkap}</span>
                            <span className="text-[11px] text-gray-400">{u.email}</span>
                          </td>
                          <td className="px-4 py-3"><Badge color="primary">{u.role_name}</Badge></td>
                          <td className="px-4 py-3">
                            <Badge color={u.status === "Aktif" ? "success" : "error"}>{u.status}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete("/api/sistem/users", u.id, "user")}
                              className="p-1.5 rounded-lg text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 3. JABATAN & TARIF */}
      {subTab === "positions" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Tambah Jabatan" subtitle="Master posisi & tarif insentif harian">
              <form onSubmit={handleCreatePosition} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Nama Jabatan</label>
                  <input
                    type="text"
                    required
                    value={positionForm.nama_jabatan}
                    onChange={(e) => setPositionForm({ ...positionForm, nama_jabatan: e.target.value })}
                    placeholder="Contoh: Juru Masak, Cuci Ompreng, Driver"
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Kategori</label>
                  <select
                    value={positionForm.kategori}
                    onChange={(e) => setPositionForm({ ...positionForm, kategori: e.target.value })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  >
                    <option value="Staf Inti">Staf Inti</option>
                    <option value="Relawan Dapur">Relawan Dapur</option>
                    <option value="Driver & Distribusi">Driver & Distribusi</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Tarif Insentif Harian (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={positionForm.tarif_harian}
                    onChange={(e) => setPositionForm({ ...positionForm, tarif_harian: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white transition-colors"
                >
                  <Plus className="w-4 h-4" /> Simpan Jabatan
                </button>
              </form>
            </SbCard>
          </div>

          <div className="lg:col-span-8">
            <SbCard title="Daftar Jabatan & Tarif Harian" subtitle={`${positions.length} jabatan`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Jabatan</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3 text-right">Tarif Harian</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {positions.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada jabatan terdaftar.</td>
                      </tr>
                    ) : (
                      positions.map((pos) => (
                        <tr key={pos.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{pos.nama_jabatan}</td>
                          <td className="px-4 py-3"><Badge color="gold">{pos.kategori}</Badge></td>
                          <td className="px-4 py-3 text-right font-mono font-bold">Rp {Number(pos.tarif_harian || 0).toLocaleString("id-ID")}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete("/api/sistem/positions", pos.id, "jabatan")}
                              className="p-1.5 rounded-lg text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 4. ROLE & HAK AKSES */}
      {subTab === "roles" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Tambah Role Akses" subtitle="Atur hak akses modul per peran">
              <form onSubmit={handleCreateRole} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Nama Role</label>
                  <input
                    type="text"
                    required
                    value={roleForm.nama_role}
                    onChange={(e) => setRoleForm({ ...roleForm, nama_role: e.target.value })}
                    placeholder="Contoh: Kepala SPPG, Ahli Gizi, Akuntan"
                    className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">Izin Modul</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ALL_MODULES.map((m) => {
                      const checked = roleForm.permissions.includes(m);
                      return (
                        <label key={m} className="flex items-center gap-1.5 text-xs text-gray-700 dark:text-gray-300 capitalize cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...roleForm.permissions, m]
                                : roleForm.permissions.filter((x) => x !== m);
                              setRoleForm({ ...roleForm, permissions: next });
                            }}
                          />
                          <span>{m}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white transition-colors"
                >
                  <Plus className="w-4 h-4" /> Simpan Role
                </button>
              </form>
            </SbCard>
          </div>

          <div className="lg:col-span-8">
            <SbCard title="Daftar Role & Hak Akses" subtitle={`${roles.length} role kustom`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Akses Modul</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {roles.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-center text-gray-400">Belum ada role kustom.</td>
                      </tr>
                    ) : (
                      roles.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{r.nama_role}</td>
                          <td className="px-4 py-3 flex flex-wrap gap-1">
                            {(r.permissions || []).map((p) => (
                              <Badge key={p} color="info">{p}</Badge>
                            ))}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDelete("/api/sistem/roles", r.id, "role")}
                              className="p-1.5 rounded-lg text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 5. AUDIT LOG */}
      {subTab === "audit" && (
        <SbCard title="Audit Log Aktivitas Sistem" subtitle="100 aktivitas terakhir di sistem">
          <SbTable>
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Modul</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-400">Belum ada catatan aktivitas.</td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-[11px] text-gray-500">
                        {log.created_at ? new Date(log.created_at).toLocaleString("id-ID") : "-"}
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-200">{log.user_name || "-"}</td>
                      <td className="px-4 py-3"><Badge color="primary">{log.module}</Badge></td>
                      <td className="px-4 py-3 font-bold">{log.action}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{log.detail}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </SbTable>
        </SbCard>
      )}
    </div>
  );
}
