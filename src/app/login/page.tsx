"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Lock, Mail, RefreshCw, ShieldCheck, UtensilsCrossed } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (res.ok && json.status === "success") {
        router.push("/");
        router.refresh();
      } else {
        setErrorMsg(json.message || "Email atau password salah.");
      }
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 flex flex-col lg:flex-row">
      {/* Left: Login Form */}
      <div className="flex-1 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-bgn-navy text-bgn-gold ring-2 ring-bgn-gold/30">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-bgn-navy dark:text-white leading-tight">MBG Reporter</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">Badan Gizi Nasional</p>
            </div>
          </div>

          <div className="mb-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 dark:bg-brand-500/15 px-3 py-1 text-xs font-semibold text-brand-700 dark:text-bgn-gold mb-3">
              <ShieldCheck className="w-3.5 h-3.5" /> Portal Operasional SPPG
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
              Masuk ke Sistem
            </h2>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Masukkan email dan password akun SPPG Anda untuk mengelola menu, stok, keuangan, dan laporan MBG.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 rounded-xl border border-error-500/30 bg-error-50 dark:bg-error-500/10 px-4 py-3 text-xs font-semibold text-error-600 dark:text-error-400">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Email Akun <span className="text-error-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@mbg-sppg.go.id"
                  className="h-11 w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent pl-10 pr-4 text-sm text-gray-800 dark:text-white/90 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Password <span className="text-error-500">*</span>
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="h-11 w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-transparent pl-10 pr-11 text-sm text-gray-800 dark:text-white/90 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-700 text-sm font-semibold text-white shadow-theme-xs transition-colors disabled:opacity-60"
            >
              {loading && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>{loading ? "Memverifikasi..." : "Masuk ke Dashboard"}</span>
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-white/[0.03] p-4 text-xs text-gray-600 dark:text-gray-400 space-y-1">
            <p className="font-semibold text-gray-800 dark:text-gray-200">Akun Default Admin (Jika belum diubah):</p>
            <p>Email: <code className="font-mono text-brand-700 dark:text-bgn-gold">admin@mbg-sppg.go.id</code></p>
            <p>Password: <code className="font-mono text-brand-700 dark:text-bgn-gold">admin123</code></p>
          </div>

          <div className="mt-6 text-center">
            <Link
              href="/menu"
              className="text-xs font-semibold text-brand-600 dark:text-bgn-gold hover:underline"
            >
              Lihat Portal Informasi Menu Publik (/menu) &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Right: BGN Official Branding Panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-bgn-navy relative overflow-hidden items-center justify-center p-12">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-bgn-gold/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-bgn-green/10 blur-3xl" />

        <div className="relative z-10 max-w-md text-center space-y-6">
          <div className="mx-auto w-24 h-24 rounded-3xl bg-white p-3 shadow-theme-xl ring-4 ring-bgn-gold/30 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-bgn-new.png"
              alt="Badan Gizi Nasional"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-bgn-gold block mb-2">
              BADAN GIZI NASIONAL
            </span>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">
              MBG Reporter & Manajemen SPPG
            </h1>
            <p className="mt-3 text-sm text-bgn-sky/80 leading-relaxed">
              Platform terpadu pelaporan harian, perencanaan menu berbasis SIPGN, preorder bahan baku, manajemen stok, absensi relawan, dan pertanggungjawaban keuangan SPPG.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10 text-left">
            <div className="rounded-xl bg-white/5 p-3 border border-white/10">
              <span className="text-[10px] font-bold text-bgn-gold uppercase block">Menu & Gizi</span>
              <span className="text-xs text-white/90 font-semibold mt-0.5 block">3.192 SIPGN</span>
            </div>
            <div className="rounded-xl bg-white/5 p-3 border border-white/10">
              <span className="text-[10px] font-bold text-bgn-green uppercase block">Standar BGN</span>
              <span className="text-xs text-white/90 font-semibold mt-0.5 block">Pagu & AKG</span>
            </div>
            <div className="rounded-xl bg-white/5 p-3 border border-white/10">
              <span className="text-[10px] font-bold text-bgn-sky uppercase block">Terintegrasi</span>
              <span className="text-xs text-white/90 font-semibold mt-0.5 block">Realtime SPPG</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
