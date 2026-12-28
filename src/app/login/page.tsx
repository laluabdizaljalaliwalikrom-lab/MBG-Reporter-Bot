"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";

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
    <div className="min-h-screen w-full flex flex-col justify-center items-center bg-lightprimary dark:bg-background px-4 py-8">
      <div className="w-full max-w-[450px]">
        <CardBox className="p-6 sm:p-8">
          {/* Full Logo (horizontal like TailwindAdmin) */}
          <div className="flex items-center justify-center gap-2.5 mb-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-96.png"
              alt="Logo BGN"
              width={36}
              height={36}
              className="h-9 w-9 rounded-full object-contain shrink-0"
            />
            <span className="text-xl font-bold tracking-tight text-foreground">
              MBG Reporter
            </span>
          </div>

          <p className="text-sm text-muted-foreground text-center mb-6">
            Badan Gizi Nasional &middot; Sistem Pelaporan SPPG
          </p>

          {errorMsg && (
            <div className="mb-4 rounded-md border border-error/30 bg-lighterror px-3 py-2.5 text-xs font-medium text-error text-center">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div>
              <div className="mb-2 block">
                <label
                  htmlFor="login-email"
                  className="text-sm font-medium text-foreground"
                >
                  Email
                </label>
              </div>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="h-10 w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
              />
            </div>

            <div className="mt-6">
              <div className="mb-2 block">
                <label
                  htmlFor="login-password"
                  className="text-sm font-medium text-foreground"
                >
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-10 w-full rounded-md border border-border bg-transparent px-3 pr-10 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors"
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

            <div className="flex flex-wrap gap-4 items-center justify-between my-6">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-primary cursor-pointer"
                />
                <span className="text-sm font-normal text-foreground">
                  Remember this device
                </span>
              </label>
              <Link
                href="/menu"
                className="text-sm font-medium text-primary hover:text-primaryemphasis transition-colors"
              >
                Portal Menu
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary hover:bg-primaryemphasis text-sm font-medium text-white transition-colors disabled:opacity-60"
            >
              {loading && (
                <Icon icon="solar:refresh-linear" width={16} height={16} className="animate-spin" />
              )}
              <span>{loading ? "Signing In..." : "Sign In"}</span>
            </button>

            <div className="flex items-center gap-2 justify-center mt-6 flex-wrap text-sm">
              <p className="font-medium text-muted-foreground">
                Default Admin:
              </p>
              <span className="font-medium text-primary">
                admin@mbg-sppg.go.id / admin123
              </span>
            </div>
          </form>
        </CardBox>
      </div>
    </div>
  );
}
