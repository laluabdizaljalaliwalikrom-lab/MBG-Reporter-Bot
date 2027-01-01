"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@iconify/react";
import SiGiziLogo from "@/components/shared/SiGiziLogo";
import TailwindSpinner from "@/components/shared/TailwindSpinner";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!token) {
      setErrorMsg("Token reset password tidak ditemukan pada tautan.");
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        setSuccessMsg(json.message);
      } else {
        setErrorMsg(json.message || "Gagal mengatur ulang password.");
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="space-y-4">
        <div className="rounded-[7px] border border-warning/30 bg-lightwarning p-4 text-xs text-warning flex items-start gap-2.5">
          <Icon icon="solar:danger-triangle-linear" width={18} height={18} className="shrink-0 mt-0.5" />
          <span>Tautan reset password tidak lengkap atau tidak valid. Silakan minta tautan baru.</span>
        </div>
        <Link
          href="/forgot-password"
          className="w-full h-10 rounded-[7px] bg-primary hover:bg-primaryemphasis text-white text-sm font-semibold transition-colors flex items-center justify-center"
        >
          Minta Tautan Baru
        </Link>
      </div>
    );
  }

  return (
    <>
      {errorMsg && (
        <div className="rounded-[7px] border border-error/30 bg-lighterror px-3.5 py-2.5 text-xs font-medium text-error flex items-center gap-2">
          <Icon icon="solar:danger-circle-linear" width={16} height={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg ? (
        <div className="space-y-4">
          <div className="rounded-[7px] border border-success/30 bg-lightsuccess p-4 text-xs text-success flex items-start gap-2.5 leading-relaxed">
            <Icon icon="solar:check-circle-bold" width={18} height={18} className="shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
          <Link
            href="/login"
            className="w-full h-10 rounded-[7px] bg-primary hover:bg-primaryemphasis text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
          >
            <span>Masuk ke MyGizi</span>
            <Icon icon="solar:arrow-right-linear" width={16} height={16} />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Password Baru
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="h-10 w-full rounded-[7px] border border-border bg-background px-3.5 pr-10 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
              >
                <Icon
                  icon={showPassword ? "solar:eye-closed-linear" : "solar:eye-linear"}
                  width={17}
                  height={17}
                />
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="mb-1.5 block text-xs font-semibold text-foreground"
            >
              Konfirmasi Password Baru
            </label>
            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className="h-10 w-full rounded-[7px] border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 rounded-[7px] bg-primary hover:bg-primaryemphasis text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Icon icon="solar:refresh-linear" width={16} height={16} className="animate-spin" />
                <span>Menyimpan...</span>
              </>
            ) : (
              <span>Simpan Password Baru</span>
            )}
          </button>
        </form>
      )}
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen w-full flex flex-col justify-center items-center bg-background px-6 py-10">
      <div className="w-full max-w-[420px] rounded-[12px] border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="space-y-3">
          <SiGiziLogo size="md" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Atur Ulang Password
            </h1>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Buat password baru yang kuat untuk akun <span className="font-semibold text-foreground">MyGizi</span> Anda.
            </p>
          </div>
        </div>

        <Suspense fallback={<TailwindSpinner />}>
          <ResetPasswordForm />
        </Suspense>

        <p className="pt-4 border-t border-border text-[11px] text-muted-foreground text-center">
          &copy; 2026 MyGizi &middot; Developed by <span className="font-semibold text-foreground">tanpaharta007</span>
        </p>
      </div>
    </div>
  );
}
