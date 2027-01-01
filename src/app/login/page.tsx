"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@iconify/react";
import SiGiziLogo from "@/components/shared/SiGiziLogo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberDevice, setRememberDevice] = useState(true);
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
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-background">
      {/* Left: Aesthetic Framed Team Photo (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 p-5 xl:p-6">
        <div className="relative w-full h-full min-h-[600px] rounded-2xl overflow-hidden border border-border bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/sppg-team.jpg"
            alt="Tim SPPG Lombok Timur Sikur 2"
            className="absolute inset-0 h-full w-full object-cover object-[50%_58%]"
          />

          {/* Subtle top & bottom scrim — faces & sunset remain completely clear */}
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-transparent to-slate-950/75" />

          {/* Minimalist Top Bar */}
          <div className="relative z-10 flex items-center justify-between p-6">
            <div className="rounded-xl bg-slate-950/55 backdrop-blur-md border border-white/20 px-3.5 py-2 shadow-sm">
              <SiGiziLogo size="md" inverted />
            </div>
            <Link
              href="/menu"
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/55 hover:bg-slate-950/75 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md border border-white/20 transition-colors"
            >
              <span>Portal Menu</span>
              <Icon icon="solar:arrow-right-up-linear" width={14} height={14} />
            </Link>
          </div>

          {/* Minimalist Bottom Caption */}
          <div className="absolute bottom-0 inset-x-0 z-10 p-6 xl:p-8 flex items-end justify-between gap-4">
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-primary/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                Tim Pengelola SPPG
              </span>
              <h2 className="text-xl xl:text-2xl font-bold text-white tracking-tight">
                SPPG Lombok Timur Sikur 2
              </h2>
              <p className="text-xs text-white/80">
                Yayasan Gerakan Arah Bersama &middot; Sistem Operasional &amp; Keuangan Terpadu
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Clean Minimalist TailwindAdmin Login Form */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center items-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-[380px] space-y-6">
          {/* Mobile Compact Team Banner */}
          <div className="lg:hidden relative h-44 w-full rounded-xl overflow-hidden border border-border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/sppg-team.jpg"
              alt="Tim SPPG Lombok Timur Sikur 2"
              className="h-full w-full object-cover object-[50%_55%]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3.5 right-3.5">
              <p className="text-xs font-bold text-white">SPPG Lombok Timur Sikur 2</p>
              <p className="text-[11px] text-white/80">Yayasan Gerakan Arah Bersama</p>
            </div>
          </div>

          {/* Brand & Heading */}
          <div className="space-y-2">
            <SiGiziLogo size="md" />
            <div className="pt-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Selamat datang kembali
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Masuk ke dashboard <span className="font-semibold text-foreground">MyGizi</span> untuk mengelola operasional &amp; keuangan.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-[7px] border border-error/30 bg-lighterror px-3.5 py-2.5 text-xs font-medium text-error flex items-center gap-2">
              <Icon icon="solar:danger-circle-linear" width={16} height={16} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold text-foreground"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@sppg.id"
                className="h-10 w-full rounded-[7px] border border-border bg-card px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-foreground"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Lupa password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="h-10 w-full rounded-[7px] border border-border bg-card px-3.5 pr-10 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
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

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-muted-foreground select-none">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                <span>Ingat perangkat ini</span>
              </label>
              <Link href="/menu" className="text-xs font-medium text-primary hover:underline">
                Menu Publik
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-[7px] bg-primary hover:bg-primaryemphasis text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Icon icon="solar:refresh-linear" width={16} height={16} className="animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <span>Masuk</span>
              )}
            </button>
          </form>

          <p className="pt-4 border-t border-border text-[11px] text-muted-foreground text-center">
            &copy; 2026 MyGizi &middot; Developed by <span className="font-semibold text-foreground">tanpaharta007</span>
          </p>
        </div>
      </div>
    </div>
  );
}
