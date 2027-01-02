"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";
import TailwindSpinner from "@/components/shared/TailwindSpinner";
import Button from "@/components/ui/button/Button";
import Badge from "@/components/ui/Badge";
import SbModal from "@/components/ui/SbModal";
import { usePeriod } from "@/context/PeriodContext";
import { fetchCachedJson, invalidateCache } from "@/lib/client-cache";
import { MODULE_PERMISSIONS } from "@/lib/rbac";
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

interface MasterBahanItem {
  id?: number;
  kode: string;
  nama?: string;
  nama_barang?: string;
  satuan: string;
  kelompok?: string;
  sub_kelompok?: string;
  kategori?: string;
  harga_satuan?: number;
}

type SectionId =
  | "pengguna"
  | "peran"
  | "posisi"
  | "sppg"
  | "supplier"
  | "periode"
  | "stok"
  | "audit";

interface ManajemenSistemTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
  onRefreshSppg?: () => void;
  initialSubTab?: "sppg" | "periods" | "suppliers" | "users" | "positions" | "roles" | "audit";
}

function mapInitialSection(sub?: ManajemenSistemTabProps["initialSubTab"]): SectionId {
  if (sub === "roles") return "peran";
  if (sub === "positions") return "posisi";
  if (sub === "sppg") return "sppg";
  if (sub === "suppliers") return "supplier";
  if (sub === "periods") return "periode";
  if (sub === "audit") return "audit";
  return "pengguna";
}

function fmtDateShort(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

function buildAutoPeriodName(startDate?: string, endDate?: string): string {
  const s = (startDate || "").slice(0, 10);
  const e = (endDate || "").slice(0, 10);
  if (!s && !e) return "";
  if (s && e) return `${fmtDateShort(s)} - ${fmtDateShort(e)}`;
  return s ? fmtDateShort(s) : fmtDateShort(e);
}

export default function ManajemenSistemTab({
  sppgList,
  showToast,
  onRefreshSppg,
  initialSubTab,
}: ManajemenSistemTabProps) {
  const { refreshPeriods } = usePeriod();
  const activeSppg = sppgList[0] || null;

  const [section, setSection] = useState<SectionId>(() => mapInitialSection(initialSubTab));
  const [loading, setLoading] = useState(false);
  const [syncingDapur, setSyncingDapur] = useState(false);

  // Master data states
  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [positions, setPositions] = useState<PositionItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [masterBahan, setMasterBahan] = useState<MasterBahanItem[]>([]);
  const [masterOps, setMasterOps] = useState<MasterBahanItem[]>([]);
  const [masterBahanTotal, setMasterBahanTotal] = useState(0);
  const [masterOpsTotal, setMasterOpsTotal] = useState(0);
  const [stokPage, setStokPage] = useState(1);
  const [stokTotalPages, setStokTotalPages] = useState(1);
  const [stokFilteredTotal, setStokFilteredTotal] = useState(0);
  const [stokRows, setStokRows] = useState<MasterBahanItem[]>([]);
  const [stokLoading, setStokLoading] = useState(false);

  // Section filters
  const [penggunaSubTab, setPenggunaSubTab] = useState<"staf" | "relawan">("staf");
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [roleSearch, setRoleSearch] = useState("");
  const [posSearch, setPosSearch] = useState("");
  const [supSearch, setSupSearch] = useState("");
  const [periodSearch, setPeriodSearch] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [stokSubTab, setStokSubTab] = useState<"bahan" | "ops">("bahan");
  const [stokSearch, setStokSearch] = useState("");

  // ── MODAL STATES (ALL FULL CRUD) ─────────────────────────────────────────
  // 1. User Modal
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [userForm, setUserForm] = useState({
    nama_lengkap: "",
    email: "",
    password: "",
    telepon: "",
    position_id: "",
    role_name: "Super Admin",
    status: "Aktif",
  });

  // 2. Role Modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [savingRole, setSavingRole] = useState(false);
  const [roleForm, setRoleForm] = useState({
    nama_role: "",
    deskripsi: "",
    permissions: ["dashboard"] as string[],
  });

  // 3. Position Modal
  const [showPosModal, setShowPosModal] = useState(false);
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [savingPos, setSavingPos] = useState(false);
  const [posForm, setPosForm] = useState({
    nama_jabatan: "",
    tarif_harian: 120000,
    kategori: "Relawan",
  });

  // 4. Supplier Modal
  const [showSupModal, setShowSupModal] = useState(false);
  const [editingSupId, setEditingSupId] = useState<string | null>(null);
  const [savingSup, setSavingSup] = useState(false);
  const [supForm, setSupForm] = useState({
    nama: "",
    telepon: "",
    alamat: "",
    catatan: "",
  });

  // 5. Period Modal
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [periodForm, setPeriodForm] = useState({
    name: "",
    start_date: "",
    end_date: "",
    status: "active",
    health_fund: 0,
  });

  // 6. SPPG Profile Draft
  const [sppgDraft, setSppgDraft] = useState<SppgData | null>(null);
  const [savingSppg, setSavingSppg] = useState(false);
  const currentSppg: SppgData = sppgDraft || activeSppg || {
    nama_sppg: "",
    porsi_kecil: 0,
    porsi_besar: 0,
    balita: 0,
    bumil: 0,
    busui: 0,
    kepala_sppg: "",
    pengawas_gizi: "",
  };

  const fetchAll = useCallback(async (force = true) => {
    setLoading(true);
    try {
      if (force) {
        invalidateCache("/api/sistem/");
        invalidateCache("/api/master-bahan");
      }
      const [perRes, posRes, roleRes, usrRes, supRes, audRes, bahanRes, opsRes] = await Promise.all([
        fetchCachedJson<{ status?: string; data?: PeriodItem[] }>("/api/sistem/periods", { force }).catch(() => ({ status: "", data: [] as PeriodItem[] })),
        fetchCachedJson<{ status?: string; data?: PositionItem[] }>("/api/sistem/positions", { force }).catch(() => ({ status: "", data: [] as PositionItem[] })),
        fetchCachedJson<{ status?: string; data?: RoleItem[] }>("/api/sistem/roles", { force }).catch(() => ({ status: "", data: [] as RoleItem[] })),
        fetchCachedJson<{ status?: string; data?: UserItem[] }>("/api/sistem/users", { force }).catch(() => ({ status: "", data: [] as UserItem[] })),
        fetchCachedJson<{ status?: string; data?: SupplierItem[] }>("/api/sistem/suppliers", { force }).catch(() => ({ status: "", data: [] as SupplierItem[] })),
        fetchCachedJson<{ status?: string; data?: AuditLogItem[] }>("/api/sistem/audit-logs", { force }).catch(() => ({ status: "", data: [] as AuditLogItem[] })),
        fetchCachedJson<{ status?: string; data?: MasterBahanItem[]; total?: number }>("/api/master-bahan?type=bahan_baku&limit=1", { force }).catch(() => ({ status: "", data: [] as MasterBahanItem[], total: 0 })),
        fetchCachedJson<{ status?: string; data?: MasterBahanItem[]; total?: number }>("/api/master-bahan?type=operasional&limit=1", { force }).catch(() => ({ status: "", data: [] as MasterBahanItem[], total: 0 })),
      ]);
      if (perRes.status === "success") setPeriods(perRes.data || []);
      if (posRes.status === "success") setPositions(posRes.data || []);
      if (roleRes.status === "success") setRoles(roleRes.data || []);
      if (usrRes.status === "success") setUsers(usrRes.data || []);
      if (supRes.status === "success") setSuppliers(supRes.data || []);
      if (audRes.status === "success") setAuditLogs(audRes.data || []);
      if (bahanRes.status === "success") {
        setMasterBahan(bahanRes.data || []);
        setMasterBahanTotal(Number(bahanRes.total ?? (bahanRes.data || []).length));
      }
      if (opsRes.status === "success") {
        setMasterOps(opsRes.data || []);
        setMasterOpsTotal(Number(opsRes.total ?? (opsRes.data || []).length));
      }
    } catch {
      showToast("Gagal memuat data manajemen sistem.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchAll(false);
    }, 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  // Server-side paginated fetch for Katalog Master Stok (supports all 3,000+ items)
  useEffect(() => {
    if (section !== "stok") return;
    let active = true;
    const t = setTimeout(() => {
      setStokLoading(true);
      const typeParam = stokSubTab === "bahan" ? "bahan_baku" : "operasional";
      const params = new URLSearchParams({
        type: typeParam,
        page: String(stokPage),
        limit: "50",
      });
      if (stokSearch.trim()) params.set("q", stokSearch.trim());
      fetch(`/api/master-bahan?${params.toString()}`)
        .then((r) => r.json())
        .then((json) => {
          if (!active) return;
          if (json.status === "success") {
            setStokRows(json.data || []);
            setStokTotalPages(Number(json.totalPages || 1));
            setStokFilteredTotal(Number(json.total || 0));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setStokLoading(false);
        });
    }, 150);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [section, stokSubTab, stokPage, stokSearch]);

  const posMap = useMemo(() => new Map(positions.map((p) => [p.id, p])), [positions]);
  const stafUsers = useMemo(
    () => users.filter((u) => !u.position_id && (u.role_name || "").toLowerCase() !== "relawan"),
    [users]
  );
  const relawanUsers = useMemo(
    () => users.filter((u) => Boolean(u.position_id) || (u.role_name || "").toLowerCase() === "relawan"),
    [users]
  );

  const displayedUsers = useMemo(() => {
    const base = penggunaSubTab === "staf" ? stafUsers : relawanUsers;
    const q = userSearch.trim().toLowerCase();
    return base.filter((u) => {
      if (roleFilter && u.role_name !== roleFilter) return false;
      if (q && !u.nama_lengkap.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [penggunaSubTab, stafUsers, relawanUsers, roleFilter, userSearch]);

  // ── HANDLERS: SYNC DAPUR ONLINE ──────────────────────────────────────────
  const handleSyncDapurOnline = async () => {
    setSyncingDapur(true);
    try {
      const res = await fetch("/api/sistem/sync-dapur-online", { method: "POST" });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(json.message || "Sinkronisasi Dapur Online berhasil!", "success");
        await fetchAll();
        await refreshPeriods();
        onRefreshSppg?.();
      } else {
        showToast(json.message || "Gagal sinkronisasi Dapur Online.", "error");
      }
    } catch {
      showToast("Gagal menghubungi server.", "error");
    } finally {
      setSyncingDapur(false);
    }
  };

  // ── HANDLERS: USERS (FULL CRUD) ──────────────────────────────────────────
  const openAddUser = () => {
    setEditingUserId(null);
    setUserForm({
      nama_lengkap: "",
      email: "",
      password: "",
      telepon: "",
      position_id: "",
      role_name: penggunaSubTab === "staf" ? "Super Admin" : "Relawan",
      status: "Aktif",
    });
    setShowUserModal(true);
  };

  const openEditUser = (u: UserItem) => {
    setEditingUserId(u.id);
    setUserForm({
      nama_lengkap: u.nama_lengkap || "",
      email: u.email || "",
      password: "",
      telepon: u.telepon || "",
      position_id: u.position_id || "",
      role_name: u.role_name || "Relawan",
      status: u.status || "Aktif",
    });
    setShowUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserId && userForm.password.trim().length < 6) {
      showToast("Kata sandi akun baru minimal 6 karakter.", "error");
      return;
    }
    if (editingUserId && userForm.password.trim() && userForm.password.trim().length < 6) {
      showToast("Kata sandi baru minimal 6 karakter.", "error");
      return;
    }
    setSavingUser(true);
    try {
      const matchedRole = roles.find(
        (r) => r.nama_role.toLowerCase() === userForm.role_name.toLowerCase()
      );
      const res = await fetch("/api/sistem/users", {
        method: editingUserId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingUserId ? { id: editingUserId } : {}),
          ...userForm,
          sppg_id: activeSppg?.id || null,
          position_id: userForm.position_id || null,
          role_id: matchedRole?.id || null,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(editingUserId ? "Akun diperbarui!" : "Akun ditambahkan!", "success");
        setShowUserModal(false);
        setEditingUserId(null);
        void fetchAll();
      } else {
        showToast(json.message || "Gagal menyimpan akun.", "error");
      }
    } catch {
      showToast("Gagal menghubungi server.", "error");
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUserStatus = async (u: UserItem) => {
    const nextStatus = u.status === "Aktif" ? "Nonaktif" : "Aktif";
    const res = await fetch("/api/sistem/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_status", id: u.id, status: nextStatus }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast(`Status ${u.nama_lengkap} diubah ke ${nextStatus}.`, "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal mengubah status.", "error");
    }
  };

  const handleResetPassword = async (u: UserItem) => {
    const pw = window.prompt(`Password baru untuk ${u.nama_lengkap} (min. 6 karakter):`);
    if (!pw) return;
    if (pw.trim().length < 6) {
      showToast("Password minimal 6 karakter.", "error");
      return;
    }
    const res = await fetch("/api/sistem/users", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_password", id: u.id, password: pw.trim() }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast(json.message || "Password direset!", "success");
    } else {
      showToast(json.message || "Gagal mereset password.", "error");
    }
  };

  const handleDeleteUser = async (u: UserItem) => {
    if (!confirm(`Hapus akun "${u.nama_lengkap}" (${u.email})?`)) return;
    const res = await fetch(`/api/sistem/users?id=${u.id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Akun dihapus.", "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menghapus akun.", "error");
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
    a.download = "Daftar_Relawan_MyGizi.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── HANDLERS: ROLES (FULL CRUD) ──────────────────────────────────────────
  const openAddRole = () => {
    setEditingRoleId(null);
    setRoleForm({ nama_role: "", deskripsi: "", permissions: ["dashboard"] });
    setShowRoleModal(true);
  };

  const openEditRole = (r: RoleItem) => {
    setEditingRoleId(r.id);
    setRoleForm({
      nama_role: r.nama_role,
      deskripsi: r.deskripsi || "",
      permissions: Array.isArray(r.permissions) ? r.permissions : [],
    });
    setShowRoleModal(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRole(true);
    try {
      const res = await fetch("/api/sistem/roles", {
        method: editingRoleId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingRoleId ? { id: editingRoleId, ...roleForm } : roleForm),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(editingRoleId ? "Peran diperbarui!" : "Peran ditambahkan!", "success");
        setShowRoleModal(false);
        setEditingRoleId(null);
        void fetchAll();
      } else {
        showToast(json.message || "Gagal menyimpan peran.", "error");
      }
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (r: RoleItem) => {
    if (!confirm(`Hapus peran "${r.nama_role}"?`)) return;
    const res = await fetch(`/api/sistem/roles?id=${r.id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Peran dihapus.", "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menghapus peran.", "error");
    }
  };

  // ── HANDLERS: POSITIONS (FULL CRUD) ──────────────────────────────────────
  const openAddPos = () => {
    setEditingPosId(null);
    setPosForm({ nama_jabatan: "", tarif_harian: 120000, kategori: "Relawan" });
    setShowPosModal(true);
  };

  const openEditPos = (p: PositionItem) => {
    setEditingPosId(p.id);
    setPosForm({
      nama_jabatan: p.nama_jabatan,
      tarif_harian: Number(p.tarif_harian) || 0,
      kategori: p.kategori || "Relawan",
    });
    setShowPosModal(true);
  };

  const handleSavePos = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPos(true);
    try {
      const res = await fetch("/api/sistem/positions", {
        method: editingPosId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingPosId ? { id: editingPosId } : {}),
          sppg_id: activeSppg?.id || null,
          ...posForm,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(editingPosId ? "Posisi diperbarui!" : "Posisi ditambahkan!", "success");
        setShowPosModal(false);
        setEditingPosId(null);
        void fetchAll();
      } else {
        showToast(json.message || "Gagal menyimpan posisi.", "error");
      }
    } finally {
      setSavingPos(false);
    }
  };

  const handleDeletePos = async (p: PositionItem) => {
    if (!confirm(`Hapus posisi "${p.nama_jabatan}"?`)) return;
    const res = await fetch(`/api/sistem/positions?id=${p.id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Posisi dihapus.", "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menghapus posisi.", "error");
    }
  };

  // ── HANDLERS: SUPPLIERS (FULL CRUD) ──────────────────────────────────────
  const openAddSup = () => {
    setEditingSupId(null);
    setSupForm({ nama: "", telepon: "", alamat: "", catatan: "" });
    setShowSupModal(true);
  };

  const openEditSup = (s: SupplierItem) => {
    setEditingSupId(s.id);
    setSupForm({
      nama: s.nama || "",
      telepon: s.telepon || "",
      alamat: s.alamat || "",
      catatan: s.catatan || "",
    });
    setShowSupModal(true);
  };

  const handleSaveSup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSup(true);
    try {
      const res = await fetch("/api/sistem/suppliers", {
        method: editingSupId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingSupId ? { id: editingSupId, ...supForm } : supForm),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(editingSupId ? "Supplier diperbarui!" : "Supplier ditambahkan!", "success");
        setShowSupModal(false);
        setEditingSupId(null);
        void fetchAll();
      } else {
        showToast(json.message || "Gagal menyimpan supplier.", "error");
      }
    } finally {
      setSavingSup(false);
    }
  };

  const handleDeleteSup = async (s: SupplierItem) => {
    if (!confirm(`Hapus supplier "${s.nama}"?`)) return;
    const res = await fetch(`/api/sistem/suppliers?id=${s.id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Supplier dihapus.", "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menghapus supplier.", "error");
    }
  };

  // ── HANDLERS: PERIODS (FULL CRUD) ────────────────────────────────────────
  const openAddPeriod = () => {
    setEditingPeriodId(null);
    setPeriodForm({ name: "", start_date: "", end_date: "", status: "active", health_fund: 0 });
    setShowPeriodModal(true);
  };

  const openEditPeriod = (p: PeriodItem) => {
    const start = (p.start_date || "").slice(0, 10);
    const end = (p.end_date || "").slice(0, 10);
    setEditingPeriodId(p.id);
    setPeriodForm({
      name: buildAutoPeriodName(start, end) || p.name || "",
      start_date: start,
      end_date: end,
      status: p.status || "active",
      health_fund: Number(p.health_fund) || 0,
    });
    setShowPeriodModal(true);
  };

  const handlePeriodDateChange = (field: "start_date" | "end_date", value: string) => {
    setPeriodForm((prev) => {
      const next = { ...prev, [field]: value };
      return {
        ...next,
        name: buildAutoPeriodName(next.start_date, next.end_date),
      };
    });
  };

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!periodForm.start_date || !periodForm.end_date) {
      showToast("Tanggal mulai dan tanggal selesai wajib diisi.", "error");
      return;
    }
    if (periodForm.end_date < periodForm.start_date) {
      showToast("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.", "error");
      return;
    }
    const autoName = buildAutoPeriodName(periodForm.start_date, periodForm.end_date);
    setSavingPeriod(true);
    try {
      const res = await fetch("/api/sistem/periods", {
        method: editingPeriodId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingPeriodId ? { id: editingPeriodId } : {}),
          sppg_id: activeSppg?.id || null,
          ...periodForm,
          name: autoName,
        }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        showToast(editingPeriodId ? "Periode diperbarui!" : "Periode ditambahkan!", "success");
        setShowPeriodModal(false);
        setEditingPeriodId(null);
        void fetchAll();
        void refreshPeriods();
      } else {
        showToast(json.message || "Gagal menyimpan periode.", "error");
      }
    } finally {
      setSavingPeriod(false);
    }
  };

  const handleTogglePeriodStatus = async (p: PeriodItem) => {
    const nextStatus = p.status === "active" ? "completed" : "active";
    const res = await fetch("/api/sistem/periods", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...p, status: nextStatus }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast(`Periode "${p.name}" diubah ke ${nextStatus === "active" ? "Aktif" : "Selesai"}.`, "success");
      void fetchAll();
      void refreshPeriods();
    }
  };

  const handleDeletePeriod = async (p: PeriodItem) => {
    if (!confirm(`Hapus periode "${p.name}"?`)) return;
    const res = await fetch(`/api/sistem/periods?id=${p.id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Periode dihapus.", "success");
      void fetchAll();
      void refreshPeriods();
    }
  };

  // ── HANDLER: PROFIL SPPG ─────────────────────────────────────────────────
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
      if (res.ok && json.status === "success") {
        showToast("Profil SPPG berhasil disimpan!", "success");
        setSppgDraft(null);
        onRefreshSppg?.();
      } else {
        showToast(json.message || "Gagal menyimpan profil SPPG.", "error");
      }
    } finally {
      setSavingSppg(false);
    }
  };

  // Navigation groups for 2-Column Admin Console
  const navGroups: Array<{
    group: string;
    items: Array<{ id: SectionId; label: string; icon: string; count?: number }>;
  }> = [
    {
      group: "Akses & SDM",
      items: [
        { id: "pengguna", label: "Pengguna & Relawan", icon: "solar:users-group-rounded-linear", count: users.length },
        { id: "peran", label: "Peran & Hak Akses", icon: "solar:shield-keyhole-linear", count: roles.length },
        { id: "posisi", label: "Posisi & Tarif", icon: "solar:briefcase-linear", count: positions.length },
      ],
    },
    {
      group: "Master Data",
      items: [
        { id: "sppg", label: "Profil SPPG", icon: "solar:buildings-2-linear" },
        { id: "supplier", label: "Supplier / Vendor", icon: "solar:delivery-linear", count: suppliers.length },
        { id: "periode", label: "Daftar Periode", icon: "solar:calendar-linear", count: periods.length },
        { id: "stok", label: "Katalog Stok", icon: "solar:box-linear", count: (masterBahanTotal || masterBahan.length) + (masterOpsTotal || masterOps.length) },
      ],
    },
    {
      group: "Keamanan",
      items: [{ id: "audit", label: "Audit Trail", icon: "solar:history-linear", count: auditLogs.length }],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  return (
    <div className="space-y-5">
      {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Manajemen Sistem
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kelola pengguna &amp; relawan, peran hak akses, master data SPPG, dan jejak audit.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchAll(true)}
          disabled={loading}
          title="Muat ulang data sistem"
          className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-3.5 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98] self-start sm:self-auto"
        >
          <Icon icon="solar:refresh-linear" width={15} height={15} className={loading ? "animate-spin" : ""} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Mobile Horizontal Pill Nav (lg:hidden) */}
      <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
        {allNavItems.map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all active:scale-[0.98] ${
                active
                  ? "bg-primary border-primary text-white"
                  : "bg-card border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon icon={item.icon} width={14} height={14} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================
          2-COLUMN ADMIN CONSOLE (Desktop: 230px Left Nav + Right Workspace)
         =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-5 items-start">
        {/* Left Navigation Sidebar (Desktop) */}
        <CardBox className="hidden lg:block p-3 space-y-4 sticky top-[84px]">
          {navGroups.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {grp.group}
              </p>
              {grp.items.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`w-full flex items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-left text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                      active
                        ? "bg-primary text-white font-semibold"
                        : "text-foreground hover:bg-lightprimary hover:text-primary"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Icon icon={item.icon} width={16} height={16} className="shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums shrink-0 ${
                          active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          <div className="pt-3 border-t border-border">
            <button
              type="button"
              disabled={syncingDapur}
              onClick={() => void handleSyncDapurOnline()}
              className="w-full inline-flex h-9 items-center justify-center gap-1.5 rounded-[7px] bg-lightprimary hover:bg-primary hover:text-white px-3 text-xs font-semibold text-primary transition-colors disabled:opacity-50"
            >
              <Icon
                icon="solar:refresh-linear"
                width={14}
                height={14}
                className={syncingDapur ? "animate-spin" : ""}
              />
              <span>{syncingDapur ? "Menyinkronkan..." : "Sync Dapur Online"}</span>
            </button>
          </div>
        </CardBox>

        {/* Right Workspace */}
        <div className="min-w-0 space-y-4">
          {loading && users.length === 0 ? (
            <CardBox className="p-6">
              <TailwindSpinner />
            </CardBox>
          ) : (
            <>
              {/* ── 1. PENGGUNA & RELAWAN (FULL CRUD MODAL) ───────────────── */}
              {section === "pengguna" && (
                <CardBox className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div>
                      <h2 className="text-base font-bold text-foreground">Pengguna &amp; Relawan</h2>
                      <p className="text-xs text-muted-foreground">
                        {stafUsers.length} staf pengelola &middot; {relawanUsers.length} relawan SPPG
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {penggunaSubTab === "relawan" && (
                        <Button type="button" variant="outline" size="sm" onClick={handleExportRelawanCsv}>
                          Export CSV
                        </Button>
                      )}
                      <Button type="button" variant="primary" size="sm" onClick={openAddUser}>
                        + {penggunaSubTab === "staf" ? "Tambah Pengguna" : "Tambah Relawan"}
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="inline-flex rounded-[7px] border border-border bg-muted/50 p-0.5 self-start">
                      <button
                        type="button"
                        onClick={() => setPenggunaSubTab("staf")}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                          penggunaSubTab === "staf" ? "bg-card text-primary shadow-xs" : "text-muted-foreground"
                        }`}
                      >
                        Staf ({stafUsers.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPenggunaSubTab("relawan")}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                          penggunaSubTab === "relawan" ? "bg-card text-primary shadow-xs" : "text-muted-foreground"
                        }`}
                      >
                        Relawan ({relawanUsers.length})
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 sm:flex-initial">
                        <Icon
                          icon="solar:magnifer-linear"
                          width={15}
                          height={15}
                          className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                        />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Cari nama atau email..."
                          className="h-9 pl-8 pr-3 w-full sm:w-52 rounded-[7px] border border-border bg-background text-xs text-foreground outline-none focus:border-primary"
                        />
                      </div>
                      <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className="h-9 rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                      >
                        <option value="">Semua Role</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.nama_role}>
                            {r.nama_role}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Nama &amp; Email</th>
                          <th className="px-3 py-3">
                            {penggunaSubTab === "staf" ? "Peran (Role)" : "Posisi & Tarif"}
                          </th>
                          <th className="px-3 py-3 text-center">Status</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-card">
                        {displayedUsers.map((u) => {
                          const pos = u.position_id ? posMap.get(u.position_id) : null;
                          return (
                            <tr key={u.id} className="hover:bg-muted/30">
                              <td className="px-4 py-3">
                                <span className="font-semibold text-foreground block">{u.nama_lengkap}</span>
                                <span className="text-[11px] font-mono text-muted-foreground">{u.email}</span>
                              </td>
                              <td className="px-3 py-3">
                                {penggunaSubTab === "staf" ? (
                                  <Badge color="primary" size="sm">{u.role_name}</Badge>
                                ) : pos ? (
                                  <div>
                                    <span className="font-semibold text-foreground block">{pos.nama_jabatan}</span>
                                    <span className="text-[11px] text-muted-foreground tabular-nums">
                                      Rp {Number(pos.tarif_harian).toLocaleString("id-ID")}/hari
                                    </span>
                                  </div>
                                ) : (
                                  <Badge color="info" size="sm">{u.role_name}</Badge>
                                )}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleUserStatus(u)}
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all active:scale-95 ${
                                    u.status === "Aktif"
                                      ? "bg-lightsuccess text-success border-success/30 hover:bg-success hover:text-white"
                                      : "bg-lightwarning text-warning border-warning/30 hover:bg-warning hover:text-white"
                                  }`}
                                >
                                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                  <span>{u.status || "Aktif"}</span>
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditUser(u)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary"
                                    title="Edit Akun"
                                  >
                                    <Icon icon="solar:pen-2-linear" width={15} height={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleResetPassword(u)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary"
                                    title="Reset Password"
                                  >
                                    <Icon icon="solar:key-minimalistic-linear" width={15} height={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteUser(u)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error"
                                    title="Hapus Akun"
                                  >
                                    <Icon icon="solar:trash-bin-minimalistic-linear" width={15} height={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {displayedUsers.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-muted-foreground">
                              Belum ada data sesuai filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardBox>
              )}

              {/* ── 2. PERAN & HAK AKSES (FULL CRUD MODAL) ────────────────── */}
              {section === "peran" && (
                <CardBox className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div>
                      <h2 className="text-base font-bold text-foreground">Peran &amp; Hak Akses Modul</h2>
                      <p className="text-xs text-muted-foreground">
                        Atur modul yang dapat dibuka oleh setiap role pengguna MyGizi
                      </p>
                    </div>
                    <Button type="button" variant="primary" size="sm" onClick={openAddRole}>
                      + Tambah Peran
                    </Button>
                  </div>

                  <div className="relative max-w-xs">
                    <Icon
                      icon="solar:magnifer-linear"
                      width={15}
                      height={15}
                      className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      placeholder="Cari peran..."
                      className="h-9 w-full pl-8 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary"
                    />
                  </div>

                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Peran</th>
                          <th className="px-3 py-3 text-center">Pengguna</th>
                          <th className="px-4 py-3">Hak Akses Modul</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-card">
                        {roles
                          .filter((r) =>
                            !roleSearch.trim()
                              ? true
                              : r.nama_role.toLowerCase().includes(roleSearch.toLowerCase())
                          )
                          .map((r) => {
                            const count = users.filter(
                              (u) =>
                                u.role_id === r.id ||
                                (u.role_name || "").toLowerCase() === r.nama_role.toLowerCase()
                            ).length;
                            const isSuper = r.nama_role.toLowerCase().includes("super admin");
                            return (
                              <tr key={r.id} className="hover:bg-muted/30">
                                <td className="px-4 py-3">
                                  <span className="font-bold text-foreground block">{r.nama_role}</span>
                                  <span className="text-[11px] text-muted-foreground">{r.deskripsi || "-"}</span>
                                </td>
                                <td className="px-3 py-3 text-center tabular-nums">
                                  <Badge color="info" size="sm">{count} akun</Badge>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex flex-wrap gap-1">
                                    {isSuper || (r.permissions || []).includes("*") ? (
                                      <Badge color="success" size="sm">Akses Penuh Semua Modul</Badge>
                                    ) : (
                                      (r.permissions || []).map((p) => {
                                        const meta = MODULE_PERMISSIONS.find((m) => m.key === p);
                                        return (
                                          <Badge key={p} color="primary" size="sm">
                                            {meta?.label || p}
                                          </Badge>
                                        );
                                      })
                                    )}
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openEditRole(r)}
                                      className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary"
                                      title="Edit Peran"
                                    >
                                      <Icon icon="solar:pen-2-linear" width={15} height={15} />
                                    </button>
                                    {!isSuper && (
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteRole(r)}
                                        className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error"
                                        title="Hapus Peran"
                                      >
                                        <Icon icon="solar:trash-bin-minimalistic-linear" width={15} height={15} />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </CardBox>
              )}

              {/* ── 3. POSISI & TARIF (FULL CRUD MODAL) ───────────────────── */}
              {section === "posisi" && (
                <CardBox className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div>
                      <h2 className="text-base font-bold text-foreground">Posisi &amp; Tarif Harian</h2>
                      <p className="text-xs text-muted-foreground">
                        Acuan jabatan dan insentif harian untuk payroll relawan SPPG
                      </p>
                    </div>
                    <Button type="button" variant="primary" size="sm" onClick={openAddPos}>
                      + Tambah Posisi
                    </Button>
                  </div>

                  <div className="relative max-w-xs">
                    <Icon
                      icon="solar:magnifer-linear"
                      width={15}
                      height={15}
                      className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      value={posSearch}
                      onChange={(e) => setPosSearch(e.target.value)}
                      placeholder="Cari jabatan..."
                      className="h-9 w-full pl-8 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary"
                    />
                  </div>

                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Nama Jabatan</th>
                          <th className="px-3 py-3">Kategori</th>
                          <th className="px-3 py-3 text-right">Tarif Harian</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-card">
                        {positions
                          .filter((p) =>
                            !posSearch.trim()
                              ? true
                              : p.nama_jabatan.toLowerCase().includes(posSearch.toLowerCase())
                          )
                          .map((p) => (
                            <tr key={p.id} className="hover:bg-muted/30">
                              <td className="px-4 py-3 font-semibold text-foreground">{p.nama_jabatan}</td>
                              <td className="px-3 py-3">
                                <Badge color="info" size="sm">{p.kategori || "Relawan"}</Badge>
                              </td>
                              <td className="px-3 py-3 text-right font-bold text-primary tabular-nums">
                                Rp {Number(p.tarif_harian || 0).toLocaleString("id-ID")}
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditPos(p)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary"
                                    title="Edit Posisi"
                                  >
                                    <Icon icon="solar:pen-2-linear" width={15} height={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeletePos(p)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error"
                                    title="Hapus Posisi"
                                  >
                                    <Icon icon="solar:trash-bin-minimalistic-linear" width={15} height={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </CardBox>
              )}

              {/* ── 4. PROFIL SPPG (1 HALAMAN BERSIH 3 SEKSI) ─────────────── */}
              {section === "sppg" && (
                <form onSubmit={handleSaveSppg} className="space-y-4">
                  <CardBox className="p-5 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                      <div>
                        <h2 className="text-base font-bold text-foreground">Profil SPPG &amp; Yayasan</h2>
                        <p className="text-xs text-muted-foreground">
                          Identitas resmi untuk kop laporan, PO, BKU BPK, dan poster harian
                        </p>
                      </div>
                      <Button type="submit" variant="primary" size="sm" disabled={savingSppg}>
                        {savingSppg ? "Menyimpan..." : "Simpan Profil SPPG"}
                      </Button>
                    </div>

                    {/* Seksi 1: Identitas */}
                    <div className="space-y-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        1. Identitas &amp; Yayasan
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Nama SPPG</label>
                          <input
                            value={currentSppg.nama_sppg || ""}
                            onChange={(e) => updateSppgField({ nama_sppg: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Nama Yayasan</label>
                          <input
                            value={currentSppg.yayasan_name || ""}
                            onChange={(e) => updateSppgField({ yayasan_name: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">ID / Kode SPPG</label>
                          <input
                            value={currentSppg.sppg_code || ""}
                            onChange={(e) => updateSppgField({ sppg_code: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs font-mono text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Kontak / Telepon</label>
                          <input
                            value={currentSppg.kontak_pengaduan || ""}
                            onChange={(e) => updateSppgField({ kontak_pengaduan: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Seksi 2: Struktur Pengelola */}
                    <div className="space-y-3 pt-4 border-t border-border">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        2. Struktur Pengelola
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Kepala SPPG</label>
                          <input
                            value={currentSppg.kepala_sppg || ""}
                            onChange={(e) => updateSppgField({ kepala_sppg: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Pengawas Gizi (Ahli Gizi)</label>
                          <input
                            value={currentSppg.pengawas_gizi || ""}
                            onChange={(e) => updateSppgField({ pengawas_gizi: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Akuntan / Pengawas Keuangan</label>
                          <input
                            value={currentSppg.akuntan || ""}
                            onChange={(e) => updateSppgField({ akuntan: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Ketua Yayasan</label>
                          <input
                            value={currentSppg.yayasan_leader || ""}
                            onChange={(e) => updateSppgField({ yayasan_leader: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Seksi 3: Alamat & Wilayah */}
                    <div className="space-y-3 pt-4 border-t border-border">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        3. Alamat &amp; Wilayah
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-semibold text-foreground mb-1">Alamat Lengkap</label>
                          <input
                            value={currentSppg.address_street || ""}
                            onChange={(e) => updateSppgField({ address_street: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Kecamatan</label>
                          <input
                            value={currentSppg.address_district || ""}
                            onChange={(e) => updateSppgField({ address_district: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Kabupaten / Kota</label>
                          <input
                            value={currentSppg.address_city || ""}
                            onChange={(e) => updateSppgField({ address_city: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-foreground mb-1">Provinsi</label>
                          <input
                            value={currentSppg.address_province || ""}
                            onChange={(e) => updateSppgField({ address_province: e.target.value })}
                            className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    </div>
                  </CardBox>
                </form>
              )}

              {/* ── 5. SUPPLIER / VENDOR (FULL CRUD MODAL) ────────────────── */}
              {section === "supplier" && (
                <CardBox className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div>
                      <h2 className="text-base font-bold text-foreground">Supplier / Vendor</h2>
                      <p className="text-xs text-muted-foreground">
                        Daftar pemasok bahan baku dan kebutuhan operasional untuk PO
                      </p>
                    </div>
                    <Button type="button" variant="primary" size="sm" onClick={openAddSup}>
                      + Tambah Supplier
                    </Button>
                  </div>

                  <div className="relative max-w-xs">
                    <Icon
                      icon="solar:magnifer-linear"
                      width={15}
                      height={15}
                      className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      value={supSearch}
                      onChange={(e) => setSupSearch(e.target.value)}
                      placeholder="Cari supplier..."
                      className="h-9 w-full pl-8 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary"
                    />
                  </div>

                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Nama Supplier</th>
                          <th className="px-3 py-3">Telepon</th>
                          <th className="px-3 py-3">Alamat &amp; Catatan</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-card">
                        {suppliers
                          .filter((s) =>
                            !supSearch.trim()
                              ? true
                              : s.nama.toLowerCase().includes(supSearch.toLowerCase())
                          )
                          .map((s) => (
                            <tr key={s.id} className="hover:bg-muted/30">
                              <td className="px-4 py-3 font-semibold text-foreground">{s.nama}</td>
                              <td className="px-3 py-3 font-mono text-muted-foreground">{s.telepon || "-"}</td>
                              <td className="px-3 py-3">
                                <span className="text-foreground block">{s.alamat || "-"}</span>
                                {s.catatan && (
                                  <span className="text-[11px] text-muted-foreground">{s.catatan}</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditSup(s)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary"
                                    title="Edit Supplier"
                                  >
                                    <Icon icon="solar:pen-2-linear" width={15} height={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteSup(s)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error"
                                    title="Hapus Supplier"
                                  >
                                    <Icon icon="solar:trash-bin-minimalistic-linear" width={15} height={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </CardBox>
              )}

              {/* ── 6. DAFTAR PERIODE (FULL CRUD MODAL) ───────────────────── */}
              {section === "periode" && (
                <CardBox className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div>
                      <h2 className="text-base font-bold text-foreground">Daftar Periode Operasional</h2>
                      <p className="text-xs text-muted-foreground">
                        Kelola rentang periode 2 mingguan yang muncul di selector topbar universal
                      </p>
                    </div>
                    <Button type="button" variant="primary" size="sm" onClick={openAddPeriod}>
                      + Tambah Periode
                    </Button>
                  </div>

                  <div className="relative max-w-xs">
                    <Icon
                      icon="solar:magnifer-linear"
                      width={15}
                      height={15}
                      className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      value={periodSearch}
                      onChange={(e) => setPeriodSearch(e.target.value)}
                      placeholder="Cari nama periode..."
                      className="h-9 w-full pl-8 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary"
                    />
                  </div>

                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Nama Periode</th>
                          <th className="px-3 py-3">Rentang Tanggal</th>
                          <th className="px-3 py-3 text-center">Status</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-card">
                        {periods
                          .filter((p) =>
                            !periodSearch.trim()
                              ? true
                              : p.name.toLowerCase().includes(periodSearch.toLowerCase())
                          )
                          .map((p) => (
                            <tr key={p.id} className="hover:bg-muted/30">
                              <td className="px-4 py-3 font-semibold text-foreground">{p.name}</td>
                              <td className="px-3 py-3 text-muted-foreground tabular-nums">
                                {fmtDateShort(p.start_date)} &ndash; {fmtDateShort(p.end_date)}
                              </td>
                              <td className="px-3 py-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => void handleTogglePeriodStatus(p)}
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all active:scale-95 ${
                                    p.status === "active"
                                      ? "bg-lightsuccess text-success border-success/30 hover:bg-success hover:text-white"
                                      : "bg-muted text-muted-foreground border-border hover:bg-lightprimary hover:text-primary"
                                  }`}
                                >
                                  {p.status === "active" ? "Aktif" : "Selesai"}
                                </button>
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditPeriod(p)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lightprimary hover:text-primary"
                                    title="Edit Periode"
                                  >
                                    <Icon icon="solar:pen-2-linear" width={15} height={15} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeletePeriod(p)}
                                    className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error"
                                    title="Hapus Periode"
                                  >
                                    <Icon icon="solar:trash-bin-minimalistic-linear" width={15} height={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </CardBox>
              )}

              {/* ── 7. KATALOG MASTER STOK ────────────────────────────────── */}
              {section === "stok" && (
                <CardBox className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div>
                      <h2 className="text-base font-bold text-foreground">Katalog Master Stok</h2>
                      <p className="text-xs text-muted-foreground">
                        Referensi bahan baku ({(masterBahanTotal || masterBahan.length).toLocaleString("id-ID")}) dan barang operasional ({(masterOpsTotal || masterOps.length).toLocaleString("id-ID")})
                      </p>
                    </div>
                    <div className="inline-flex rounded-[7px] border border-border bg-muted/50 p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setStokSubTab("bahan");
                          setStokPage(1);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                          stokSubTab === "bahan" ? "bg-card text-primary shadow-xs" : "text-muted-foreground"
                        }`}
                      >
                        Bahan Baku ({(masterBahanTotal || masterBahan.length).toLocaleString("id-ID")})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setStokSubTab("ops");
                          setStokPage(1);
                        }}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                          stokSubTab === "ops" ? "bg-card text-primary shadow-xs" : "text-muted-foreground"
                        }`}
                      >
                        Operasional ({(masterOpsTotal || masterOps.length).toLocaleString("id-ID")})
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 max-w-xs">
                      <Icon
                        icon="solar:magnifer-linear"
                        width={15}
                        height={15}
                        className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                      />
                      <input
                        type="text"
                        value={stokSearch}
                        onChange={(e) => {
                          setStokSearch(e.target.value);
                          setStokPage(1);
                        }}
                        placeholder="Cari kode atau nama barang..."
                        className="h-9 w-full pl-8 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary"
                      />
                    </div>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      Menampilkan {stokRows.length} dari {stokFilteredTotal.toLocaleString("id-ID")} item (Hal. {stokPage}/{stokTotalPages})
                    </span>
                  </div>

                  {stokLoading ? (
                    <TailwindSpinner size="sm" />
                  ) : (
                    <div className="overflow-x-auto rounded-[7px] border border-border">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                          <tr>
                            <th className="px-4 py-3">Kode</th>
                            <th className="px-3 py-3">Nama Barang</th>
                            <th className="px-3 py-3">Satuan</th>
                            <th className="px-3 py-3">Kelompok / Kategori</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-card">
                          {stokRows.map((it, idx) => (
                            <tr key={`${it.kode}-${idx}`} className="hover:bg-muted/30">
                              <td className="px-4 py-2.5 font-mono text-muted-foreground">{it.kode || "-"}</td>
                              <td className="px-3 py-2.5 font-semibold text-foreground">
                                {it.nama || it.nama_barang || "-"}
                              </td>
                              <td className="px-3 py-2.5 text-muted-foreground">{it.satuan || "-"}</td>
                              <td className="px-3 py-2.5 text-muted-foreground">
                                {it.kelompok || it.kategori || "-"}
                                {it.sub_kelompok ? ` · ${it.sub_kelompok}` : ""}
                              </td>
                            </tr>
                          ))}
                          {stokRows.length === 0 && (
                            <tr>
                              <td colSpan={4} className="py-8 text-center text-muted-foreground">
                                Tidak ada item yang sesuai pencarian.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {stokTotalPages > 1 && (
                    <div className="flex items-center justify-between pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={stokPage <= 1}
                        onClick={() => setStokPage((p) => Math.max(1, p - 1))}
                      >
                        &larr; Sebelumnya
                      </Button>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        Halaman {stokPage} dari {stokTotalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={stokPage >= stokTotalPages}
                        onClick={() => setStokPage((p) => Math.min(stokTotalPages, p + 1))}
                      >
                        Berikutnya &rarr;
                      </Button>
                    </div>
                  )}
                </CardBox>
              )}

              {/* ── 8. AUDIT TRAIL ────────────────────────────────────────── */}
              {section === "audit" && (
                <CardBox className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div>
                      <h2 className="text-base font-bold text-foreground">Audit Trail Aktivitas</h2>
                      <p className="text-xs text-muted-foreground">
                        Riwayat login, perubahan akun, reset password, dan aktivitas sistem
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={() => void fetchAll()}>
                      Refresh Log
                    </Button>
                  </div>

                  <div className="relative max-w-xs">
                    <Icon
                      icon="solar:magnifer-linear"
                      width={15}
                      height={15}
                      className="text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="Cari user, aksi, atau detail..."
                      className="h-9 w-full pl-8 pr-3 rounded-[7px] border border-border bg-background text-xs outline-none focus:border-primary"
                    />
                  </div>

                  <div className="overflow-x-auto rounded-[7px] border border-border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3">Waktu</th>
                          <th className="px-3 py-3">Pengguna</th>
                          <th className="px-3 py-3">Aksi</th>
                          <th className="px-4 py-3">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border bg-card">
                        {auditLogs
                          .filter((a) => {
                            const q = auditSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              (a.user_name || "").toLowerCase().includes(q) ||
                              (a.action || "").toLowerCase().includes(q) ||
                              (a.detail || "").toLowerCase().includes(q)
                            );
                          })
                          .slice(0, 100)
                          .map((a) => (
                            <tr key={a.id} className="hover:bg-muted/30">
                              <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                                {(a.created_at || "").replace("T", " ").slice(0, 16)}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-foreground">{a.user_name || "-"}</td>
                              <td className="px-3 py-2.5">
                                <Badge color="primary" size="sm">{a.action}</Badge>
                              </td>
                              <td className="px-4 py-2.5 text-muted-foreground">{a.detail}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </CardBox>
              )}
            </>
          )}
        </div>
      </div>

      {/* =====================================================================
          ALL 5 CRUD MODALS (UNIFIED TAILWINDADMIN SbModal)
         ===================================================================== */}

      {/* Modal 1: Tambah / Edit Pengguna & Relawan */}
      <SbModal
        open={showUserModal}
        onClose={() => {
          setShowUserModal(false);
          setEditingUserId(null);
        }}
        title={
          editingUserId
            ? "Edit Akun Pengguna / Relawan"
            : penggunaSubTab === "staf"
            ? "Tambah Pengguna Baru"
            : "Tambah Relawan Baru"
        }
        subtitle="Atur identitas, role hak akses, posisi jabatan, dan status aktif akun."
        widthClassName="max-w-xl"
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Nama Lengkap *</label>
              <input
                required
                value={userForm.nama_lengkap}
                onChange={(e) => setUserForm({ ...userForm, nama_lengkap: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Email *</label>
              <input
                required
                type="email"
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Peran (Role) *</label>
              <select
                value={userForm.role_name}
                onChange={(e) => setUserForm({ ...userForm, role_name: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.nama_role}>{r.nama_role}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Posisi &amp; Tarif</label>
              <select
                value={userForm.position_id}
                onChange={(e) => setUserForm({ ...userForm, position_id: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="">-- Tanpa Posisi (Staf) --</option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_jabatan} (Rp {Number(p.tarif_harian).toLocaleString("id-ID")})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">No. Telepon</label>
              <input
                value={userForm.telepon}
                onChange={(e) => setUserForm({ ...userForm, telepon: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Status</label>
              <select
                value={userForm.status}
                onChange={(e) => setUserForm({ ...userForm, status: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">
              Kata Sandi {editingUserId ? "(Kosongkan jika tidak diubah)" : "*"}
            </label>
            <input
              required={!editingUserId}
              type="password"
              minLength={editingUserId ? undefined : 6}
              placeholder="Minimal 6 karakter"
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowUserModal(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingUser}>
              {savingUser ? "Menyimpan..." : editingUserId ? "Simpan Perubahan" : "Simpan Akun"}
            </Button>
          </div>
        </form>
      </SbModal>

      {/* Modal 2: Tambah / Edit Peran & Hak Akses */}
      <SbModal
        open={showRoleModal}
        onClose={() => {
          setShowRoleModal(false);
          setEditingRoleId(null);
        }}
        title={editingRoleId ? "Edit Peran & Hak Akses" : "Tambah Peran Baru"}
        subtitle="Pilih modul yang boleh diakses oleh pengguna dengan peran ini."
        widthClassName="max-w-2xl"
      >
        <form onSubmit={handleSaveRole} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Nama Peran *</label>
              <input
                required
                value={roleForm.nama_role}
                onChange={(e) => setRoleForm({ ...roleForm, nama_role: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Deskripsi</label>
              <input
                value={roleForm.deskripsi}
                onChange={(e) => setRoleForm({ ...roleForm, deskripsi: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground">Matriks Izin Modul</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setRoleForm((prev) => ({ ...prev, permissions: MODULE_PERMISSIONS.map((m) => m.key) }))
                }
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Pilih Semua
              </button>
              <span className="text-muted-foreground">&middot;</span>
              <button
                type="button"
                onClick={() => setRoleForm((prev) => ({ ...prev, permissions: ["dashboard"] }))}
                className="text-[11px] font-semibold text-muted-foreground hover:text-foreground"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[45vh] overflow-y-auto pr-1">
            {(["Pelaporan", "Dapur & Logistik", "Keuangan & SDM", "Sistem"] as const).map((grp) => (
              <div key={grp} className="rounded-[7px] border border-border bg-muted/20 p-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{grp}</p>
                {MODULE_PERMISSIONS.filter((m) => m.group === grp).map((mod) => {
                  const checked =
                    roleForm.permissions.includes("*") || roleForm.permissions.includes(mod.key);
                  return (
                    <label key={mod.key} className="flex items-start gap-2 cursor-pointer text-xs text-foreground">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setRoleForm((prev) => {
                            const base = prev.permissions.includes("*")
                              ? MODULE_PERMISSIONS.map((x) => x.key)
                              : prev.permissions;
                            return {
                              ...prev,
                              permissions: e.target.checked
                                ? Array.from(new Set([...base, mod.key]))
                                : base.filter((m) => m !== mod.key),
                            };
                          })
                        }
                        className="mt-0.5 h-3.5 w-3.5 rounded border-border text-primary"
                      />
                      <span>
                        <span className="font-medium block leading-tight">{mod.label}</span>
                        <span className="text-[11px] text-muted-foreground block">{mod.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowRoleModal(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingRole}>
              {savingRole ? "Menyimpan..." : editingRoleId ? "Simpan Perubahan" : "Simpan Peran"}
            </Button>
          </div>
        </form>
      </SbModal>

      {/* Modal 3: Tambah / Edit Posisi & Tarif */}
      <SbModal
        open={showPosModal}
        onClose={() => {
          setShowPosModal(false);
          setEditingPosId(null);
        }}
        title={editingPosId ? "Edit Posisi & Tarif" : "Tambah Posisi Baru"}
        widthClassName="max-w-md"
      >
        <form onSubmit={handleSavePos} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">Nama Jabatan *</label>
            <input
              required
              value={posForm.nama_jabatan}
              onChange={(e) => setPosForm({ ...posForm, nama_jabatan: e.target.value })}
              className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Tarif Harian (Rp) *</label>
              <input
                required
                type="number"
                min={0}
                value={posForm.tarif_harian}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setPosForm({ ...posForm, tarif_harian: Number(e.target.value) || 0 })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs font-semibold tabular-nums text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Kategori</label>
              <select
                value={posForm.kategori}
                onChange={(e) => setPosForm({ ...posForm, kategori: e.target.value })}
                className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="Relawan">Relawan</option>
                <option value="Staf / Aslap">Staf / Aslap</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowPosModal(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingPos}>
              {savingPos ? "Menyimpan..." : editingPosId ? "Simpan Perubahan" : "Simpan Posisi"}
            </Button>
          </div>
        </form>
      </SbModal>

      {/* Modal 4: Tambah / Edit Supplier */}
      <SbModal
        open={showSupModal}
        onClose={() => {
          setShowSupModal(false);
          setEditingSupId(null);
        }}
        title={editingSupId ? "Edit Supplier / Vendor" : "Tambah Supplier Baru"}
        widthClassName="max-w-md"
      >
        <form onSubmit={handleSaveSup} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">Nama Supplier *</label>
            <input
              required
              value={supForm.nama}
              onChange={(e) => setSupForm({ ...supForm, nama: e.target.value })}
              className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">No. Telepon / WA</label>
            <input
              value={supForm.telepon}
              onChange={(e) => setSupForm({ ...supForm, telepon: e.target.value })}
              className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">Alamat</label>
            <input
              value={supForm.alamat}
              onChange={(e) => setSupForm({ ...supForm, alamat: e.target.value })}
              className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">Catatan</label>
            <input
              value={supForm.catatan}
              onChange={(e) => setSupForm({ ...supForm, catatan: e.target.value })}
              className="h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowSupModal(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingSup}>
              {savingSup ? "Menyimpan..." : editingSupId ? "Simpan Perubahan" : "Simpan Supplier"}
            </Button>
          </div>
        </form>
      </SbModal>

      {/* Modal 5: Tambah / Edit Periode */}
      <SbModal
        open={showPeriodModal}
        onClose={() => {
          setShowPeriodModal(false);
          setEditingPeriodId(null);
        }}
        title={editingPeriodId ? "Edit Periode Operasional" : "Tambah Periode Baru"}
        widthClassName="max-w-md"
      >
        <form onSubmit={handleSavePeriod} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Tanggal Mulai *</label>
              <input
                required
                type="date"
                value={periodForm.start_date}
                onChange={(e) => handlePeriodDateChange("start_date", e.target.value)}
                className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Tanggal Selesai *</label>
              <input
                required
                type="date"
                min={periodForm.start_date || undefined}
                value={periodForm.end_date}
                onChange={(e) => handlePeriodDateChange("end_date", e.target.value)}
                className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-foreground">Nama Periode</label>
              <span className="inline-flex items-center gap-1 rounded-full bg-lightprimary px-2 py-0.5 text-[11px] font-semibold text-primary">
                <Icon icon="solar:magic-stick-3-linear" width={12} height={12} />
                Otomatis
              </span>
            </div>
            <div className="flex h-10 sm:h-9 w-full items-center rounded-[7px] border border-border bg-muted/50 px-3 text-xs font-semibold text-foreground">
              {periodForm.name ? (
                <span>{periodForm.name}</span>
              ) : (
                <span className="font-normal text-muted-foreground">
                  Pilih tanggal mulai &amp; selesai untuk membuat nama otomatis
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-[7px] border border-border bg-muted/30 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-foreground">Status Periode</p>
              <p className="text-[11px] text-muted-foreground">
                {periodForm.status === "active"
                  ? "Aktif — dapat digunakan untuk operasional berjalan"
                  : "Selesai — periode sudah ditutup"}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={periodForm.status === "active"}
              onClick={() =>
                setPeriodForm((prev) => ({
                  ...prev,
                  status: prev.status === "active" ? "completed" : "active",
                }))
              }
              className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 shrink-0 ${
                periodForm.status === "active"
                  ? "bg-lightsuccess text-success"
                  : "bg-muted text-muted-foreground border border-border"
              }`}
            >
              <span>{periodForm.status === "active" ? "Aktif" : "Selesai"}</span>
              <span
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                  periodForm.status === "active" ? "bg-success" : "bg-muted-foreground/30"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    periodForm.status === "active" ? "translate-x-4.5" : "translate-x-1"
                  }`}
                />
              </span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-foreground mb-1">Dana Kesehatan (Rp)</label>
            <input
              type="number"
              min={0}
              value={periodForm.health_fund}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setPeriodForm({ ...periodForm, health_fund: Number(e.target.value) || 0 })}
              className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs tabular-nums text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowPeriodModal(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingPeriod}>
              {savingPeriod ? "Menyimpan..." : editingPeriodId ? "Simpan Perubahan" : "Simpan Periode"}
            </Button>
          </div>
        </form>
      </SbModal>
    </div>
  );
}
