"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import { MODULE_PERMISSIONS, hasModulePermission } from "@/lib/rbac";
import TailwindSpinner from "@/components/shared/TailwindSpinner";
import type { ToastCallback } from "@/types/dashboard";

interface ProfilePosition {
  id: string;
  nama_jabatan: string;
  tarif_harian: number;
  kategori: string;
}

interface ProfileActivity {
  id: string;
  created_at: string;
  action: string;
  module: string;
  detail: string;
}

interface UserProfileData {
  id: string;
  nama_lengkap: string;
  email: string;
  telepon: string;
  nik: string;
  role_name: string;
  status: string;
  created_at: string | null;
  updated_at: string | null;
  permissions: string[];
  position: ProfilePosition | null;
  recent_activities: ProfileActivity[];
  is_bootstrap?: boolean;
}

interface UserProfileTabProps {
  showToast: ToastCallback;
  onProfileUpdated?: (updated: { nama_lengkap: string; email: string }) => void;
}

function getInitials(name: string): string {
  const parts = (name || "U").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateOnly(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function getPasswordStrength(pw: string): {
  label: string;
  width: string;
  barClass: string;
  textClass: string;
} {
  if (!pw) {
    return { label: "", width: "w-0", barClass: "bg-border", textClass: "text-muted-foreground" };
  }
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 2) {
    return { label: "Lemah", width: "w-1/3", barClass: "bg-error", textClass: "text-error" };
  }
  if (score <= 3) {
    return { label: "Sedang", width: "w-2/3", barClass: "bg-warning", textClass: "text-warning" };
  }
  return { label: "Kuat", width: "w-full", barClass: "bg-success", textClass: "text-success" };
}

export default function UserProfileTab({
  showToast,
  onProfileUpdated,
}: UserProfileTabProps) {
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [form, setForm] = useState({
    nama_lengkap: "",
    email: "",
    telepon: "",
    nik: "",
  });

  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPw, setSavingPw] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/profile", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && json.status === "success" && json.data) {
        const data = json.data as UserProfileData;
        setProfile(data);
        setForm({
          nama_lengkap: data.nama_lengkap || "",
          email: data.email || "",
          telepon: data.telepon || "",
          nik: data.nik || "",
        });
      } else {
        showToast(json.message || "Gagal memuat data profil.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan jaringan saat memuat profil.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) await loadProfile();
    })();
    return () => {
      active = false;
    };
  }, [loadProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || profile.is_bootstrap) return;

    const trimmedName = form.nama_lengkap.trim();
    const trimmedEmail = form.email.trim();
    if (trimmedName.length < 2) {
      showToast("Nama lengkap minimal 2 karakter.", "error");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showToast("Format alamat email tidak valid.", "error");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_lengkap: trimmedName,
          email: trimmedEmail,
          telepon: form.telepon.trim(),
          nik: form.nik.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || json.status !== "success") {
        showToast(json.message || "Gagal memperbarui profil.", "error");
        return;
      }
      showToast("Profil berhasil diperbarui.", "success");
      onProfileUpdated?.({
        nama_lengkap: json.data.nama_lengkap,
        email: json.data.email,
      });
      await loadProfile();
    } catch {
      showToast("Gagal menghubungi server saat menyimpan profil.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResetForm = () => {
    if (!profile) return;
    setForm({
      nama_lengkap: profile.nama_lengkap || "",
      email: profile.email || "",
      telepon: profile.telepon || "",
      nik: profile.nik || "",
    });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 6) {
      showToast("Password baru minimal 6 karakter.", "error");
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      showToast("Konfirmasi password baru tidak cocok.", "error");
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
      if (!res.ok || json.status !== "success") {
        showToast(json.message || "Gagal memperbarui password.", "error");
        return;
      }
      showToast("Password berhasil diperbarui.", "success");
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      await loadProfile();
    } catch {
      showToast("Terjadi kesalahan saat mengubah password.", "error");
    } finally {
      setSavingPw(false);
    }
  };

  const handleKeyModifiers = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  if (loading) {
    return <TailwindSpinner />;
  }

  if (!profile) {
    return (
      <div className="rounded-[7px] border border-border bg-card p-8 text-center">
        <Icon
          icon="solar:user-cross-rounded-linear"
          width={36}
          height={36}
          className="mx-auto text-muted-foreground mb-2"
        />
        <p className="text-sm font-semibold text-foreground">
          Data profil tidak dapat dimuat
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Silakan muat ulang halaman atau masuk kembali.
        </p>
      </div>
    );
  }

  const isDirty =
    form.nama_lengkap.trim() !== (profile.nama_lengkap || "").trim() ||
    form.email.trim().toLowerCase() !== (profile.email || "").trim().toLowerCase() ||
    form.telepon.trim() !== (profile.telepon || "").trim() ||
    form.nik.trim() !== (profile.nik || "").trim();

  const isFullAccess =
    profile.permissions.includes("*") ||
    profile.role_name.toLowerCase().includes("super admin") ||
    profile.role_name.toLowerCase() === "admin";

  const grantedModules = MODULE_PERMISSIONS.filter((m) =>
    hasModulePermission(profile.permissions, m.key, profile.role_name)
  );

  const pwStrength = getPasswordStrength(pwForm.newPassword);

  return (
    <div className="space-y-5 animate-ui-enter">
      {/* Unified Executive Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">
            Profil Saya
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kelola informasi akun pribadi, keamanan password, dan pantau aktivitas Anda di MyGizi.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground">
            <span
              className={`h-2 w-2 rounded-full ${
                profile.status === "Aktif" ? "bg-success" : "bg-error"
              }`}
            />
            <span>{profile.status}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-[7px] bg-lightprimary px-3 py-1.5 text-xs font-semibold text-primary">
            <Icon icon="solar:shield-user-linear" width={15} height={15} />
            <span>{profile.role_name}</span>
          </span>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Identity Summary + Role Permissions */}
        <div className="xl:col-span-4 space-y-5">
          {/* Identity Card */}
          <div className="rounded-[7px] border border-border bg-card p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary text-white text-xl font-bold tracking-wide shadow-sm">
                {getInitials(profile.nama_lengkap)}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold text-foreground truncate">
                  {profile.nama_lengkap}
                </h2>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                  {profile.email}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="inline-flex items-center rounded-md bg-lightprimary px-2 py-0.5 text-[11px] font-semibold text-primary">
                    {profile.role_name}
                  </span>
                  {profile.position && (
                    <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                      {profile.position.nama_jabatan}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-border space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Icon icon="solar:phone-linear" width={15} height={15} />
                  Telepon
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {profile.telepon || "Belum diisi"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Icon icon="solar:card-2-linear" width={15} height={15} />
                  NIK
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {profile.nik || "Belum diisi"}
                </span>
              </div>

              {profile.position && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <Icon icon="solar:case-minimalistic-linear" width={15} height={15} />
                      Kategori Jabatan
                    </span>
                    <span className="font-medium text-foreground">
                      {profile.position.kategori}
                    </span>
                  </div>
                  {Number(profile.position.tarif_harian) > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground flex items-center gap-1.5">
                        <Icon icon="solar:wallet-money-linear" width={15} height={15} />
                        Tarif Harian
                      </span>
                      <span className="font-semibold text-foreground tabular-nums">
                        Rp{Number(profile.position.tarif_harian).toLocaleString("id-ID")}
                      </span>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Icon icon="solar:calendar-linear" width={15} height={15} />
                  Terdaftar
                </span>
                <span
                  className="font-medium text-foreground tabular-nums"
                  suppressHydrationWarning
                >
                  {formatDateOnly(profile.created_at)}
                </span>
              </div>
            </div>
          </div>

          {/* Module Permissions Card */}
          <div className="rounded-[7px] border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary">
                  <Icon icon="solar:key-minimalistic-2-linear" width={18} height={18} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Hak Akses Modul
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Ditetapkan oleh peran {profile.role_name}
                  </p>
                </div>
              </div>
              <span className="rounded-md bg-lightsuccess px-2 py-0.5 text-[11px] font-semibold text-success tabular-nums">
                {isFullAccess
                  ? "Akses Penuh"
                  : `${grantedModules.length}/${MODULE_PERMISSIONS.length}`}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {grantedModules.map((mod) => (
                <span
                  key={mod.key}
                  title={mod.description}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2.5 py-1 text-[11px] font-medium text-foreground"
                >
                  <Icon
                    icon="solar:check-circle-bold"
                    width={13}
                    height={13}
                    className="text-success shrink-0"
                  />
                  <span>{mod.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Personal Info + Security + Recent Activity */}
        <div className="xl:col-span-8 space-y-5">
          {/* Card 1: Personal Info Form */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-[7px] border border-border bg-card p-5"
          >
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-border">
              <div className="flex h-9 w-9 items-center justify-center rounded-[7px] bg-lightprimary text-primary">
                <Icon icon="solar:user-id-linear" width={20} height={20} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Informasi Pribadi
                </h3>
                <p className="text-xs text-muted-foreground">
                  Perubahan nama dan email akan langsung diterapkan pada sesi aktif Anda.
                </p>
              </div>
            </div>

            {profile.is_bootstrap && (
              <div className="mb-4 flex items-start gap-2.5 rounded-[7px] border border-warning/30 bg-lightwarning p-3 text-xs text-foreground">
                <Icon
                  icon="solar:info-circle-linear"
                  width={18}
                  height={18}
                  className="text-warning shrink-0 mt-0.5"
                />
                <span>
                  Anda sedang masuk menggunakan akun bootstrap default. Buat akun pengguna di menu{" "}
                  <strong>Manajemen Sistem</strong> agar data profil tersimpan permanen di database.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="profile-nama"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Nama Lengkap <span className="text-error">*</span>
                </label>
                <input
                  id="profile-nama"
                  type="text"
                  required
                  disabled={profile.is_bootstrap || savingProfile}
                  value={form.nama_lengkap}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, nama_lengkap: e.target.value }))
                  }
                  placeholder="Masukkan nama lengkap"
                  className="w-full h-10 sm:h-9 rounded-[7px] border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Alamat Email <span className="text-error">*</span>
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  disabled={profile.is_bootstrap || savingProfile}
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="nama@email.com"
                  className="w-full h-10 sm:h-9 rounded-[7px] border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-telepon"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Nomor Telepon / WhatsApp
                </label>
                <input
                  id="profile-telepon"
                  type="tel"
                  disabled={profile.is_bootstrap || savingProfile}
                  value={form.telepon}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, telepon: e.target.value }))
                  }
                  placeholder="08xxxxxxxxxx"
                  className="w-full h-10 sm:h-9 rounded-[7px] border border-border bg-background px-3 text-xs text-foreground tabular-nums placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-nik"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  NIK (Opsional)
                </label>
                <input
                  id="profile-nik"
                  type="text"
                  disabled={profile.is_bootstrap || savingProfile}
                  value={form.nik}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, nik: e.target.value }))
                  }
                  placeholder="16 digit NIK"
                  className="w-full h-10 sm:h-9 rounded-[7px] border border-border bg-background px-3 text-xs text-foreground tabular-nums placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
                />
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <span
                className="text-[11px] text-muted-foreground tabular-nums"
                suppressHydrationWarning
              >
                Terakhir diperbarui: {formatDateTime(profile.updated_at)}
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={handleResetForm}
                  disabled={!isDirty || savingProfile || profile.is_bootstrap}
                  className="inline-flex h-10 sm:h-9 items-center justify-center rounded-[7px] border border-border bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-all duration-150 active:scale-[0.98]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!isDirty || savingProfile || profile.is_bootstrap}
                  className="inline-flex h-10 sm:h-9 items-center justify-center gap-1.5 rounded-[7px] bg-primary px-4 text-xs font-semibold text-white hover:bg-primaryemphasis disabled:opacity-50 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                >
                  <Icon
                    icon={savingProfile ? "solar:refresh-linear" : "solar:diskette-linear"}
                    width={15}
                    height={15}
                    className={savingProfile ? "animate-spin" : ""}
                  />
                  <span>{savingProfile ? "Menyimpan..." : "Simpan Perubahan"}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Card 2: Security & Password */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-[7px] border border-border bg-card p-5"
          >
            <div className="flex items-center gap-2.5 mb-4 pb-3 border-b border-border">
              <div className="flex h-9 w-9 items-center justify-center rounded-[7px] bg-lightwarning text-warning">
                <Icon icon="solar:lock-password-linear" width={20} height={20} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Keamanan & Ganti Password
                </h3>
                <p className="text-xs text-muted-foreground">
                  Gunakan kombinasi huruf besar, huruf kecil, dan angka agar akun tetap aman.
                </p>
              </div>
            </div>

            {capsLockOn && (
              <div className="mb-4 flex items-center gap-2 rounded-[7px] bg-lightwarning px-3 py-2 text-xs font-medium text-warning">
                <Icon icon="solar:danger-triangle-linear" width={16} height={16} />
                <span>Caps Lock sedang aktif pada keyboard Anda.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="pw-current"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Password Saat Ini
                </label>
                <div className="relative">
                  <input
                    id="pw-current"
                    type={showCurrentPw ? "text" : "password"}
                    required
                    disabled={profile.is_bootstrap || savingPw}
                    value={pwForm.currentPassword}
                    onChange={(e) =>
                      setPwForm((prev) => ({ ...prev, currentPassword: e.target.value }))
                    }
                    onKeyUp={handleKeyModifiers}
                    placeholder="Password lama"
                    className="w-full h-10 sm:h-9 rounded-[7px] border border-border bg-background pl-3 pr-9 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowCurrentPw((v) => !v)}
                    aria-label="Tampilkan password saat ini"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <Icon
                      icon={showCurrentPw ? "solar:eye-closed-linear" : "solar:eye-linear"}
                      width={16}
                      height={16}
                    />
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="pw-new"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Password Baru
                </label>
                <div className="relative">
                  <input
                    id="pw-new"
                    type={showNewPw ? "text" : "password"}
                    required
                    minLength={6}
                    disabled={profile.is_bootstrap || savingPw}
                    value={pwForm.newPassword}
                    onChange={(e) =>
                      setPwForm((prev) => ({ ...prev, newPassword: e.target.value }))
                    }
                    onKeyUp={handleKeyModifiers}
                    placeholder="Min. 6 karakter"
                    className="w-full h-10 sm:h-9 rounded-[7px] border border-border bg-background pl-3 pr-9 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label="Tampilkan password baru"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <Icon
                      icon={showNewPw ? "solar:eye-closed-linear" : "solar:eye-linear"}
                      width={16}
                      height={16}
                    />
                  </button>
                </div>
                {pwForm.newPassword && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1 flex-1 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${pwStrength.width} ${pwStrength.barClass}`}
                      />
                    </div>
                    <span className={`text-[11px] font-medium ${pwStrength.textClass}`}>
                      {pwStrength.label}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="pw-confirm"
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Konfirmasi Password Baru
                </label>
                <div className="relative">
                  <input
                    id="pw-confirm"
                    type={showConfirmPw ? "text" : "password"}
                    required
                    minLength={6}
                    disabled={profile.is_bootstrap || savingPw}
                    value={pwForm.confirmPassword}
                    onChange={(e) =>
                      setPwForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
                    }
                    onKeyUp={handleKeyModifiers}
                    placeholder="Ulangi password baru"
                    className="w-full h-10 sm:h-9 rounded-[7px] border border-border bg-background pl-3 pr-9 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:border-primary disabled:opacity-60 transition-all"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowConfirmPw((v) => !v)}
                    aria-label="Tampilkan konfirmasi password"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <Icon
                      icon={showConfirmPw ? "solar:eye-closed-linear" : "solar:eye-linear"}
                      width={16}
                      height={16}
                    />
                  </button>
                </div>
                {pwForm.confirmPassword && pwForm.newPassword !== pwForm.confirmPassword && (
                  <p className="mt-1 text-[11px] text-error">
                    Konfirmasi password belum cocok.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-border flex items-center justify-end">
              <button
                type="submit"
                disabled={
                  profile.is_bootstrap ||
                  savingPw ||
                  !pwForm.currentPassword ||
                  pwForm.newPassword.length < 6 ||
                  pwForm.newPassword !== pwForm.confirmPassword
                }
                className="inline-flex h-10 sm:h-9 items-center justify-center gap-1.5 rounded-[7px] bg-primary px-4 text-xs font-semibold text-white hover:bg-primaryemphasis disabled:opacity-50 transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <Icon
                  icon={savingPw ? "solar:refresh-linear" : "solar:shield-keyhole-linear"}
                  width={15}
                  height={15}
                  className={savingPw ? "animate-spin" : ""}
                />
                <span>{savingPw ? "Memperbarui..." : "Perbarui Password"}</span>
              </button>
            </div>
          </form>

          {/* Card 3: Recent Account Activity */}
          <div className="rounded-[7px] border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-2 mb-4 pb-3 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[7px] bg-lightsuccess text-success">
                  <Icon icon="solar:history-linear" width={20} height={20} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Aktivitas Terbaru Akun
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    10 catatan aktivitas terakhir yang terekam oleh sistem.
                  </p>
                </div>
              </div>
            </div>

            {profile.recent_activities.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                Belum ada riwayat aktivitas tercatat untuk akun ini.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {profile.recent_activities.map((log) => (
                  <div
                    key={log.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded bg-lightprimary px-2 py-0.5 text-[11px] font-semibold text-primary">
                          {log.action}
                        </span>
                        <span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {log.module}
                        </span>
                      </div>
                      {log.detail && (
                        <p className="text-xs text-foreground mt-1 break-words">
                          {log.detail}
                        </p>
                      )}
                    </div>
                    <span
                      className="text-[11px] text-muted-foreground tabular-nums shrink-0"
                      suppressHydrationWarning
                    >
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
