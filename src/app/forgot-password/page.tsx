"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import SiGiziLogo from "@/components/shared/SiGiziLogo";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        setSuccessMsg(json.message);
      } else {
        setErrorMsg(json.message || "Gagal mengirim permintaan reset password.");
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-center items-center bg-background px-6 py-10">
      <div className="w-full max-w-[420px] rounded-[12px] border border-border bg-card p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="space-y-3">
          <SiGiziLogo size="md" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Lupa password?
            </h1>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Masukkan email akun <span className="font-semibold text-foreground">MyGizi</span> Anda. Kami akan mengirimkan tautan untuk mengatur ulang password.
            </p>
          </div>
        </div>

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
              <Icon icon="solar:arrow-left-linear" width={16} height={16} />
              <span>Kembali ke Halaman Login</span>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Email Terdaftar
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@domain.com"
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
                  <span>Mengirim tautan...</span>
                </>
              ) : (
                <span>Kirim Tautan Reset</span>
              )}
            </button>

            <div className="text-center pt-1">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors"
              >
                <Icon icon="solar:arrow-left-linear" width={14} height={14} />
                <span>Kembali ke login</span>
              </Link>
            </div>
          </form>
        )}

        <p className="pt-4 border-t border-border text-[11px] text-muted-foreground text-center">
          &copy; 2026 MyGizi &middot; Developed by <span className="font-semibold text-foreground">tanpaharta007</span>
        </p>
      </div>
    </div>
  );
}
