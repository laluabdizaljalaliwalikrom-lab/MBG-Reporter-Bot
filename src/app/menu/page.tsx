"use client";

import React, { useEffect, useState, use, useCallback } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import SiGiziLogo from "@/components/shared/SiGiziLogo";
import TailwindSpinner from "@/components/shared/TailwindSpinner";
import { useTheme } from "@/context/ThemeContext";

interface GiziValues {
  Energi?: string | number;
  Protein?: string | number;
  Lemak?: string | number;
  Karbohidrat?: string | number;
  Serat?: string | number;
}

interface PublicMenuData {
  id: string;
  tanggal: string;
  menu: string;
  porsi_besar: number;
  porsi_kecil: number;
  energi: number;
  protein: number;
  lemak: number;
  karbohidrat: number;
  serat: number;
  photo_url?: string;
  poster_url?: string;
  extracted_data?: {
    sppg_name?: string;
    sub_wilayah?: string;
    jam_selesai?: string;
    jam_batas?: string;
    "Porsi Besar"?: GiziValues;
    "Porsi Kecil"?: GiziValues;
    gizi_besar?: GiziValues;
    gizi_kecil?: GiziValues;
  };
}

interface PublicSppgInfo {
  nama_sppg?: string;
  kontak_pengaduan?: string;
  instagram?: string;
  tiktok?: string;
  address_district?: string;
  address_city?: string;
}

function parseMenuItems(raw: string): string[] {
  return (raw || "")
    .split(/[\n,•+]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function toNum(v: string | number | undefined): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (!v) return 0;
  const parsed = parseFloat(String(v).replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatShortDay(dateStr: string): { day: string; date: string } {
  try {
    const d = new Date(dateStr.slice(0, 10) + "T00:00:00");
    const day = d.toLocaleDateString("id-ID", { weekday: "short" });
    const date = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
    return { day, date };
  } catch {
    return { day: "-", date: dateStr };
  }
}

function formatFullDate(dateStr?: string): string {
  if (!dateStr) return "-";
  try {
    return new Date(dateStr.slice(0, 10) + "T00:00:00").toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function guessDishIcon(item: string): { icon: string; tone: string } {
  const s = item.toLowerCase();
  if (/nasi|roti|mie|bihun|kentang|ubi|jagung|lontong|bubur/.test(s)) {
    return { icon: "solar:bowl-spoon-bold-duotone", tone: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" };
  }
  if (/ayam|ikan|telur|daging|sapi|lele|tuna|tongkol|udang|bakso|soto|rendang|sate|semur/.test(s)) {
    return { icon: "solar:chef-hat-bold-duotone", tone: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300" };
  }
  if (/tempe|tahu|kacang|edamame|oncom|perkedel/.test(s)) {
    return { icon: "solar:star-shine-bold-duotone", tone: "bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300" };
  }
  if (/sayur|tumis|sop|bening|capcay|bayam|kangkung|wortel|brokoli|buncis|sawi|lalap|urap|pecel|salad/.test(s)) {
    return { icon: "solar:leaf-bold-duotone", tone: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" };
  }
  if (/buah|pisang|jeruk|apel|semangka|melon|pepaya|anggur|salak|mangga|pir|kelengkeng|susu/.test(s)) {
    return { icon: "solar:cup-hot-bold-duotone", tone: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" };
  }
  return { icon: "solar:plate-bold-duotone", tone: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300" };
}

function normalizeWaUrl(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  const intl = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}`;
}

export default function InfoMenuPublicPage({
  searchParams,
}: {
  searchParams: Promise<{ sppg?: string }>;
}) {
  const resolvedParams = use(searchParams);
  const sppgQuery = resolvedParams.sppg || "";
  const { theme, toggleTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<PublicMenuData[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [sppgInfo, setSppgInfo] = useState<PublicSppgInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [activePortion, setActivePortion] = useState<"besar" | "kecil">("besar");
  const [mediaView, setMediaView] = useState<"photo" | "poster">("photo");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const fetchMenu = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const url = sppgQuery
        ? `/api/public/menu?sppg=${encodeURIComponent(sppgQuery)}`
        : `/api/public/menu`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.status === "success" && json.data) {
        const list: PublicMenuData[] =
          Array.isArray(json.history) && json.history.length > 0 ? json.history : [json.data];
        setHistory(list);
        setSelectedId(list[0].id);
        setSppgInfo(json.sppg || null);
        setMediaView(!list[0].photo_url && list[0].poster_url ? "poster" : "photo");
      } else {
        setErrorMsg(json.message || "Menu hari ini belum dipublikasikan.");
      }
    } catch {
      setErrorMsg("Gagal memuat informasi menu. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  }, [sppgQuery]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchMenu();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchMenu]);

  const report = history.find((item) => item.id === selectedId) || history[0] || null;
  const ext = report?.extracted_data || {};
  const kitchenName = ext.sppg_name || sppgInfo?.nama_sppg || sppgQuery || "Dapur Gizi";

  const srcBesar = ext["Porsi Besar"] || ext.gizi_besar || {};
  const giziBesar: GiziValues = {
    Energi: srcBesar.Energi ?? report?.energi ?? "-",
    Protein: srcBesar.Protein ?? report?.protein ?? "-",
    Lemak: srcBesar.Lemak ?? report?.lemak ?? "-",
    Karbohidrat: srcBesar.Karbohidrat ?? report?.karbohidrat ?? "-",
    Serat: srcBesar.Serat ?? report?.serat ?? "-",
  };

  const srcKecil = ext["Porsi Kecil"] || ext.gizi_kecil;
  const giziKecil: GiziValues | null =
    srcKecil && (srcKecil.Energi != null || srcKecil.Protein != null) ? srcKecil : null;

  const displayedGizi = activePortion === "kecil" && giziKecil ? giziKecil : giziBesar;
  const menuComponents = parseMenuItems(report?.menu || "");
  const fmtDate = formatFullDate(report?.tanggal);

  const activeMediaUrl =
    mediaView === "poster" && report?.poster_url
      ? report.poster_url
      : report?.photo_url || report?.poster_url || "";

  // AKG reference targets per meal (30-35% daily AKG)
  const targetEnergi = activePortion === "kecil" ? 550 : 750;
  const energiVal = toNum(displayedGizi.Energi);
  const energiPct = Math.min(100, Math.round((energiVal / targetEnergi) * 100));

  const macros = [
    {
      label: "Protein",
      value: displayedGizi.Protein ?? "-",
      num: toNum(displayedGizi.Protein),
      target: activePortion === "kecil" ? 18 : 25,
      unit: "g",
      barCls: "bg-orange-500",
      pillCls: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300",
    },
    {
      label: "Karbohidrat",
      value: displayedGizi.Karbohidrat ?? "-",
      num: toNum(displayedGizi.Karbohidrat),
      target: activePortion === "kecil" ? 75 : 105,
      unit: "g",
      barCls: "bg-amber-500",
      pillCls: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
    },
    {
      label: "Lemak",
      value: displayedGizi.Lemak ?? "-",
      num: toNum(displayedGizi.Lemak),
      target: activePortion === "kecil" ? 18 : 24,
      unit: "g",
      barCls: "bg-rose-500",
      pillCls: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
    },
    {
      label: "Serat",
      value: displayedGizi.Serat ?? "-",
      num: toNum(displayedGizi.Serat),
      target: activePortion === "kecil" ? 7 : 10,
      unit: "g",
      barCls: "bg-emerald-500",
      pillCls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
    },
  ];

  const handleSelectDay = (item: PublicMenuData) => {
    setSelectedId(item.id);
    setMediaView(!item.photo_url && item.poster_url ? "poster" : "photo");
  };

  const handleShareMenu = async () => {
    if (!report) return;
    const text = [
      `🍽️ *Menu Sajian ${fmtDate}*`,
      `${report.menu}`,
      ``,
      `📊 *Nilai Gizi (${activePortion === "kecil" ? "Porsi Kecil" : "Porsi Besar"})*`,
      `• Energi: ${displayedGizi.Energi ?? "-"} kkal`,
      `• Protein: ${displayedGizi.Protein ?? "-"} g`,
      `• Karbohidrat: ${displayedGizi.Karbohidrat ?? "-"} g`,
      `• Lemak: ${displayedGizi.Lemak ?? "-"} g`,
      `• Serat: ${displayedGizi.Serat ?? "-"} g`,
      ``,
      `Lihat selengkapnya di: ${typeof window !== "undefined" ? window.location.href : ""}`,
    ].join("\n");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Menu Sajian — ${fmtDate}`,
          text,
          url: window.location.href,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 2400);
    } catch {
      // ignore
    }
  };

  const waUrl = normalizeWaUrl(sppgInfo?.kontak_pengaduan);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFBF5] dark:bg-[#171412] text-[#29201A] dark:text-[#F5EFEA] relative overflow-x-hidden">
      {/* Soft Warm Culinary Ambient Glows */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-gradient-to-b from-orange-200/40 via-amber-100/20 to-transparent dark:from-orange-950/30 dark:via-amber-950/10 dark:to-transparent" />

      {/* Warm Sticky Topbar */}
      <header className="sticky top-0 z-30 border-b border-orange-200/60 dark:border-orange-950/50 bg-[#FFFBF5]/85 dark:bg-[#171412]/85 backdrop-blur-md">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SiGiziLogo size="sm" />
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-orange-100 dark:bg-orange-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700 dark:text-orange-300">
              <Icon icon="solar:chef-hat-bold-duotone" width={13} height={13} />
              <span>Menu Sajian</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {report && (
              <button
                type="button"
                onClick={() => void handleShareMenu()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-orange-500 hover:bg-orange-600 px-3.5 text-xs font-semibold text-white shadow-xs transition-all duration-150 active:scale-[0.97]"
              >
                <Icon
                  icon={copiedNotice ? "solar:check-circle-bold" : "solar:share-linear"}
                  width={15}
                  height={15}
                />
                <span>{copiedNotice ? "Tersalin!" : "Bagikan"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Mode Terang" : "Mode Gelap"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-orange-200/80 dark:border-orange-900/60 bg-white dark:bg-[#231E1A] text-orange-700 dark:text-amber-300 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-all duration-150 active:scale-[0.97]"
            >
              <Icon
                icon={theme === "dark" ? "solar:sun-2-bold-duotone" : "solar:moon-bold-duotone"}
                width={17}
                height={17}
              />
            </button>
            <Link
              href="/login"
              title="Masuk ke Dashboard"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-orange-200/80 dark:border-orange-900/60 bg-white dark:bg-[#231E1A] hover:bg-orange-50 dark:hover:bg-orange-950/40 px-3 text-xs font-semibold text-[#5C4B3F] dark:text-[#D8CCC2] transition-all duration-150 active:scale-[0.97]"
            >
              <Icon icon="solar:login-2-linear" width={15} height={15} />
              <span className="hidden sm:inline">Masuk</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Cheerful Greeting + 7-Day History Date Strip */}
        {!loading && history.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                  <Icon icon="solar:sun-fog-bold-duotone" width={16} height={16} />
                  <span>Sajian Hangat &amp; Bergizi</span>
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#29201A] dark:text-[#FFF8F2] mt-0.5">
                  Menu Pilihan Hari Ini
                </h1>
              </div>
              <span className="text-xs font-medium text-[#7A685B] dark:text-[#B6A79C]">
                {kitchenName}
              </span>
            </div>

            {history.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {history.map((item, index) => {
                  const active = item.id === report?.id;
                  const { day, date } = formatShortDay(item.tanggal);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectDay(item)}
                      className={`shrink-0 flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold border transition-all duration-150 active:scale-[0.97] ${
                        active
                          ? "bg-orange-500 border-orange-500 text-white shadow-sm"
                          : "bg-white dark:bg-[#231E1A] border-orange-200/80 dark:border-orange-900/50 text-[#5C4B3F] dark:text-[#D8CCC2] hover:border-orange-400"
                      }`}
                    >
                      <span suppressHydrationWarning>
                        {day}, {date}
                      </span>
                      {index === 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                            active
                              ? "bg-white/25 text-white"
                              : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          }`}
                        >
                          Terbaru
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="rounded-2xl border border-orange-200/70 dark:border-orange-900/40 bg-white dark:bg-[#231E1A] p-12 flex flex-col items-center justify-center gap-3 shadow-xs">
            <TailwindSpinner />
            <p className="text-xs font-medium text-[#7A685B] dark:text-[#B6A79C]">
              Menyiapkan hidangan &amp; info gizi untuk Anda...
            </p>
          </div>
        )}

        {/* Empty / Error State */}
        {!loading && errorMsg && (
          <div className="animate-ui-enter rounded-2xl border border-orange-200/70 dark:border-orange-900/40 bg-white dark:bg-[#231E1A] p-10 text-center space-y-3 shadow-xs">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300 mx-auto">
              <Icon icon="solar:dish-bold-duotone" width={30} height={30} />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#29201A] dark:text-[#FFF8F2]">
                Menu Belum Tersedia
              </h2>
              <p className="text-xs text-[#7A685B] dark:text-[#B6A79C] mt-1 max-w-md mx-auto leading-relaxed">
                {errorMsg}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void fetchMenu()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-orange-500 hover:bg-orange-600 px-5 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.97]"
            >
              <Icon icon="solar:refresh-linear" width={15} height={15} />
              <span>Muat Ulang</span>
            </button>
          </div>
        )}

        {/* Culinary Showcase Content */}
        {!loading && report && (
          <div className="animate-ui-enter space-y-5">
            {/* HERO CULINARY CARD */}
            <section className="rounded-2xl border border-orange-200/70 dark:border-orange-900/40 bg-white dark:bg-[#231E1A] overflow-hidden shadow-sm">
              {/* Appetizing Visual Frame */}
              <div className="relative bg-gradient-to-br from-orange-100 via-amber-50 to-yellow-50 dark:from-[#2C231D] dark:via-[#241D18] dark:to-[#1E1916]">
                {activeMediaUrl ? (
                  <div
                    onClick={() => setLightboxOpen(true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setLightboxOpen(true);
                    }}
                    className="group relative w-full aspect-[16/10] sm:aspect-[16/8] max-h-[420px] overflow-hidden cursor-zoom-in"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeMediaUrl}
                      alt={report.menu || "Foto Sajian Hari Ini"}
                      className={`h-full w-full transition-transform duration-500 group-hover:scale-[1.03] ${
                        mediaView === "poster" ? "object-contain bg-[#231E1A]/5" : "object-cover"
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20 pointer-events-none" />

                    {/* Top Left Freshness Badge */}
                    <div className="absolute top-3.5 left-3.5 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/95 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-white shadow-xs">
                        <Icon icon="solar:verified-check-bold" width={14} height={14} />
                        <span>Sajian Segar &amp; Terverifikasi</span>
                      </span>
                    </div>

                    {/* Top Right Zoom Hint */}
                    <span className="absolute top-3.5 right-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/45 backdrop-blur-md text-white opacity-90 group-hover:opacity-100 transition-opacity">
                      <Icon icon="solar:maximize-square-minimalistic-linear" width={16} height={16} />
                    </span>

                    {/* Bottom Floating Controls (Photo/Poster Switcher + Download Poster) */}
                    <div
                      className="absolute bottom-3.5 inset-x-3.5 flex flex-wrap items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {report.photo_url && report.poster_url ? (
                        <div className="inline-flex rounded-full bg-black/60 backdrop-blur-md p-1 text-[11px] font-semibold text-white">
                          <button
                            type="button"
                            onClick={() => setMediaView("photo")}
                            className={`px-3 py-1 rounded-full transition-colors ${
                              mediaView === "photo"
                                ? "bg-orange-500 text-white"
                                : "text-white/80 hover:text-white"
                            }`}
                          >
                            Foto Sajian
                          </button>
                          <button
                            type="button"
                            onClick={() => setMediaView("poster")}
                            className={`px-3 py-1 rounded-full transition-colors ${
                              mediaView === "poster"
                                ? "bg-orange-500 text-white"
                                : "text-white/80 hover:text-white"
                            }`}
                          >
                            Poster Gizi
                          </button>
                        </div>
                      ) : (
                        <span />
                      )}

                      {report.poster_url && (
                        <a
                          href={report.poster_url}
                          download={`poster-menu-${report.tanggal || "hari-ini"}.png`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-white/90 hover:bg-white px-3 py-1.5 text-[11px] font-bold text-[#29201A] shadow-xs transition-all active:scale-[0.97]"
                        >
                          <Icon icon="solar:download-minimalistic-linear" width={14} height={14} />
                          <span>Unduh Poster</span>
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="py-12 px-6 text-center space-y-2">
                    <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-600 dark:text-orange-300 mx-auto">
                      <Icon icon="solar:dish-bold-duotone" width={30} height={30} />
                    </span>
                    <p className="text-xs font-medium text-[#7A685B] dark:text-[#B6A79C]">
                      Foto sajian hari ini belum diunggah
                    </p>
                  </div>
                )}
              </div>

              {/* Dish Title & Components */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 dark:bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <Icon icon="solar:calendar-mark-bold-duotone" width={15} height={15} />
                    <span suppressHydrationWarning>{fmtDate}</span>
                  </span>
                  {(ext.jam_selesai || ext.jam_batas) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#7A685B] dark:text-[#B6A79C]">
                      {ext.jam_selesai && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Icon icon="solar:clock-circle-linear" width={14} height={14} className="text-orange-500" />
                          Masak <strong className="text-[#29201A] dark:text-[#FFF8F2]">{ext.jam_selesai}</strong>
                        </span>
                      )}
                      {ext.jam_batas && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Icon icon="solar:alarm-linear" width={14} height={14} className="text-rose-500" />
                          Batas <strong className="text-[#29201A] dark:text-[#FFF8F2]">{ext.jam_batas}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#29201A] dark:text-[#FFF8F2] leading-snug">
                    {report.menu || "Menu Sajian Bergizi"}
                  </h2>
                </div>

                {/* Cheerful Dish Component Chips */}
                {menuComponents.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {menuComponents.map((item, idx) => {
                      const style = guessDishIcon(item);
                      return (
                        <div
                          key={`${item}-${idx}`}
                          className="flex items-center gap-2.5 rounded-xl border border-orange-100 dark:border-orange-950/60 bg-[#FFFBF5] dark:bg-[#1B1714] px-3 py-2.5"
                        >
                          <span
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg shrink-0 ${style.tone}`}
                          >
                            <Icon icon={style.icon} width={17} height={17} />
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-[#29201A] dark:text-[#F5EFEA] leading-snug">
                            {item}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* VISUAL NUTRITION FACTS CARD */}
            <section className="rounded-2xl border border-orange-200/70 dark:border-orange-900/40 bg-white dark:bg-[#231E1A] p-5 sm:p-6 space-y-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-xs shrink-0">
                    <Icon icon="solar:heart-pulse-bold" width={20} height={20} />
                  </span>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-[#29201A] dark:text-[#FFF8F2]">
                      Kandungan Nilai Gizi
                    </h3>
                    <p className="text-xs text-[#7A685B] dark:text-[#B6A79C]">
                      {activePortion === "kecil"
                        ? "Porsi Kecil · Balita, PAUD/TK & SD 1–3"
                        : "Porsi Besar · SD 4–6, SMP, SMA & Dewasa"}
                    </p>
                  </div>
                </div>

                {giziKecil && (
                  <div className="inline-flex rounded-full bg-orange-100/80 dark:bg-[#1A1613] p-1 text-xs font-semibold self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setActivePortion("besar")}
                      className={`px-4 py-1.5 rounded-full transition-all duration-150 ${
                        activePortion === "besar"
                          ? "bg-orange-500 text-white shadow-xs"
                          : "text-[#6B5B50] dark:text-[#B6A79C] hover:text-[#29201A] dark:hover:text-white"
                      }`}
                    >
                      Porsi Besar
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePortion("kecil")}
                      className={`px-4 py-1.5 rounded-full transition-all duration-150 ${
                        activePortion === "kecil"
                          ? "bg-orange-500 text-white shadow-xs"
                          : "text-[#6B5B50] dark:text-[#B6A79C] hover:text-[#29201A] dark:hover:text-white"
                      }`}
                    >
                      Porsi Kecil
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                {/* Left: Hero Energy Highlight */}
                <div className="md:col-span-5 rounded-2xl bg-gradient-to-br from-orange-500 via-orange-500 to-amber-500 p-5 text-white flex flex-col justify-between gap-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-white/85">
                      Total Energi
                    </span>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                      <Icon icon="solar:bolt-bold" width={17} height={17} />
                    </span>
                  </div>
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl sm:text-4xl font-extrabold tabular-nums tracking-tight">
                        {displayedGizi.Energi ?? "-"}
                      </span>
                      <span className="text-sm font-semibold text-white/85">kkal</span>
                    </div>
                    <p className="text-xs text-white/85 mt-1">
                      Mencukupi ~{energiPct}% kebutuhan energi per sajian ({targetEnergi} kkal)
                    </p>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-500"
                      style={{ width: `${energiPct}%` }}
                    />
                  </div>
                </div>

                {/* Right: 4 Macronutrient Bars */}
                <div className="md:col-span-7 rounded-2xl border border-orange-100 dark:border-orange-950/60 bg-[#FFFBF5] dark:bg-[#1B1714] p-4 sm:p-5 flex flex-col justify-center gap-3.5">
                  {macros.map((m) => {
                    const pct = Math.min(100, Math.round((m.num / m.target) * 100));
                    return (
                      <div key={m.label} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#29201A] dark:text-[#F5EFEA]">
                            {m.label}
                          </span>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="font-bold text-[#29201A] dark:text-[#FFF8F2]">
                              {m.value} {m.unit}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${m.pillCls}`}>
                              {pct}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-orange-100/80 dark:bg-[#2A2420] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${m.barCls}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* WARM HYGIENE TIP & CONTACT STRIP */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <section className="md:col-span-7 rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/90 dark:bg-amber-950/25 p-5 flex items-start gap-3.5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                  <Icon icon="solar:cup-hot-bold-duotone" width={21} height={21} />
                </span>
                <div className="space-y-1.5 text-xs">
                  <h4 className="font-bold text-[#29201A] dark:text-[#FFF8F2]">
                    Tips Menikmati Sajian Segar
                  </h4>
                  <ul className="space-y-1 text-[#6B5B50] dark:text-[#C5B7AC] leading-relaxed">
                    <li>• Santap segera selagi hangat dan jangan melewati jam batas konsumsi.</li>
                    <li>• Sajian bergizi sebaiknya dihabiskan di tempat dan tidak dibawa pulang.</li>
                  </ul>
                </div>
              </section>

              <section className="md:col-span-5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/80 dark:bg-emerald-950/25 p-5 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                    <Icon icon="solar:chat-round-dots-bold-duotone" width={21} height={21} />
                  </span>
                  <div className="text-xs">
                    <h4 className="font-bold text-[#29201A] dark:text-[#FFF8F2]">
                      Saran &amp; Masukan Menu
                    </h4>
                    <p className="text-[#5F6F64] dark:text-[#AEC5B5] mt-0.5 leading-relaxed">
                      Punya masukan rasa, alergi, atau kualitas sajian? Sampaikan langsung ke tim dapur.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white transition-all active:scale-[0.97]"
                    >
                      <Icon icon="solar:phone-calling-rounded-linear" width={15} height={15} />
                      <span>Hubungi via WhatsApp</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleShareMenu()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 px-4 text-xs font-semibold text-white transition-all active:scale-[0.97]"
                    >
                      <Icon icon="solar:share-linear" width={15} height={15} />
                      <span>Bagikan Info Menu</span>
                    </button>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Fullscreen Lightbox for Food Photo / Poster */}
      {lightboxOpen && activeMediaUrl && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-modal-enter"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Tutup pratinjau"
            className="absolute top-4 right-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
          >
            <Icon icon="solar:close-circle-linear" width={24} height={24} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeMediaUrl}
            alt={report?.menu || "Pratinjau Menu"}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Clean Personal Footer */}
      <footer className="relative z-10 border-t border-orange-200/60 dark:border-orange-950/50 bg-white/70 dark:bg-[#1B1714]/80 py-4 px-4 text-center text-[11px] text-[#7A685B] dark:text-[#A5978D]">
        &copy; 2026 <span className="font-semibold text-[#29201A] dark:text-[#FFF8F2]">SiGizi</span> &middot; Developed by{" "}
        <span className="font-semibold text-orange-600 dark:text-orange-400">tanpaharta007</span>
      </footer>
    </div>
  );
}
