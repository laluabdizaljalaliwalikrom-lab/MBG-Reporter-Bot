"use client";

import React, { useState, useMemo } from "react";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";
import Badge from "@/components/ui/Badge";
import { usePeriod } from "@/context/PeriodContext";

interface ReportData {
  id: string;
  tanggal?: string | null;
  created_at?: string | null;
  menu?: string | null;
  porsi_besar?: number | null;
  porsi_kecil?: number | null;
  energi?: number | null;
  protein?: number | null;
  lemak?: number | null;
  karbohidrat?: number | null;
  serat?: number | null;
  photo_url?: string | null;
  poster_url?: string | null;
  status?: string | null;
  extracted_data?: {
    sppg_name?: string | null;
    "Porsi Besar"?: { Energi?: number; Protein?: number; Lemak?: number; Karbohidrat?: number; Serat?: number };
    "Porsi Kecil"?: { Energi?: number; Protein?: number; Lemak?: number; Karbohidrat?: number; Serat?: number };
    gizi_besar?: { Energi?: number; Protein?: number; Lemak?: number; Karbohidrat?: number; Serat?: number };
    gizi_kecil?: { Energi?: number; Protein?: number; Lemak?: number; Karbohidrat?: number; Serat?: number };
    B3?: { Balita?: number; Bumil?: number; Busui?: number };
  } | null;
}

interface SppgItem {
  id?: string;
  nama_sppg: string;
  porsi_kecil?: number;
  porsi_besar?: number;
  kepala_sppg?: string;
  pengawas_gizi?: string;
  ahli_gizi?: string;
  yayasan_name?: string;
  address_city?: string;
  address_district?: string;
}

interface WeeklyReportViewProps {
  reports: ReportData[];
  sppgList: SppgItem[];
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function formatTanggalIndo(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const parts = dateStr.split("T")[0].split("-");
  if (parts.length === 3) {
    const year = parts[0];
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(monthIndex) && monthIndex >= 0 && monthIndex < 12 && !isNaN(day)) {
      return `${day} ${MONTH_NAMES[monthIndex]} ${year}`;
    }
  }
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
  }
  return dateStr;
}

function toTitleCase(str?: string | null): string {
  if (!str) return "";
  const acronyms = [
    "SPPG", "BGN", "PMT", "PAUD", "TK", "SD", "SMP", "SMA",
    "KAB", "KOTA", "PK", "B3", "PIC", "WIB", "WIT", "WITA",
  ];
  return str
    .split(/\s+/)
    .map((word) => {
      if (!word) return "";
      const upper = word.toUpperCase();
      if (acronyms.includes(upper)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function getDefaultWeekRange() {
  const now = new Date();
  const currentDay = now.getDay();
  const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + distanceToMonday);
  const saturday = new Date(monday);
  saturday.setDate(monday.getDate() + 5);
  return {
    start: monday.toISOString().split("T")[0],
    end: saturday.toISOString().split("T")[0],
  };
}

export default function WeeklyReportView({ reports = [], sppgList = [] }: WeeklyReportViewProps) {
  const { activePeriod } = usePeriod();
  const defaultRange = useMemo(() => getDefaultWeekRange(), []);

  const [startDate, setStartDate] = useState<string>(defaultRange.start);
  const [endDate, setEndDate] = useState<string>(defaultRange.end);
  const [activePreset, setActivePreset] = useState<"thisWeek" | "lastWeek" | "thisMonth" | "activePeriod" | "custom">("thisWeek");

  const [kabupatenOverride, setKabupatenOverride] = useState<string | null>(null);
  const [kecamatanOverride, setKecamatanOverride] = useState<string | null>(null);
  const [sppgDetailOverride, setSppgDetailOverride] = useState<string | null>(null);
  const [yayasanOverride, setYayasanOverride] = useState<string | null>(null);
  const [kepalaOverride, setKepalaOverride] = useState<string | null>(null);
  const [pengawasOverride, setPengawasOverride] = useState<string | null>(null);
  const [showHeaderConfig, setShowHeaderConfig] = useState<boolean>(false);
  const [isPdfGenerating, setIsPdfGenerating] = useState<boolean>(false);

  const activeSppg = sppgList[0] || null;
  const sppgDetailName = sppgDetailOverride ?? (activeSppg?.nama_sppg || "Lombok Timur Sikur Sikur 2");
  const cleanSppgName = sppgDetailName.replace(/^SPPG\s+/i, "").trim();
  const namaYayasan = yayasanOverride ?? (activeSppg?.yayasan_name || "");
  const kabupaten = kabupatenOverride ?? (activeSppg?.address_city || "LOMBOK TIMUR").toUpperCase();
  const kecamatan = kecamatanOverride ?? (activeSppg?.address_district || "SIKUR").toUpperCase();
  const namaKepalaSppg = kepalaOverride ?? (activeSppg?.kepala_sppg || "");
  const namaPengawasGizi = pengawasOverride ?? (activeSppg?.ahli_gizi || activeSppg?.pengawas_gizi || "");

  const kabFormatted = (() => {
    const s = kabupaten.trim().toUpperCase();
    if (!s) return "";
    const commaMatch = s.match(/^(.+?),\s*(KABUPATEN|KAB\.?|KOTA)$/i);
    if (commaMatch) {
      const city = commaMatch[1].trim();
      const type = commaMatch[2].toUpperCase().startsWith("KOTA") ? "KOTA" : "KABUPATEN";
      return `${type} ${city}`;
    }
    if (/^(KABUPATEN|KAB\.|KOTA)\s+/i.test(s)) {
      return s.replace(/^KAB\.?\s+/i, "KABUPATEN ");
    }
    return `KABUPATEN ${s}`;
  })();
  const cleanKec = kecamatan
    .trim()
    .toUpperCase()
    .replace(/^KEC\.?\s+/i, "")
    .replace(/,\s*KEC(AMATAN)?\.?$/i, "")
    .trim();
  const kecFormatted = cleanKec ? `KEC. ${cleanKec}` : "";
  const locationLine = [kecFormatted, kabFormatted].filter(Boolean).join(", ");

  const setQuickPeriod = (preset: "thisWeek" | "lastWeek" | "thisMonth" | "activePeriod") => {
    const n = new Date();
    setActivePreset(preset);
    if (preset === "thisWeek") {
      const day = n.getDay();
      const distToMon = day === 0 ? -6 : 1 - day;
      const mon = new Date(n);
      mon.setDate(n.getDate() + distToMon);
      const sat = new Date(mon);
      sat.setDate(mon.getDate() + 5);
      setStartDate(mon.toISOString().split("T")[0]);
      setEndDate(sat.toISOString().split("T")[0]);
    } else if (preset === "lastWeek") {
      const day = n.getDay();
      const distToMon = day === 0 ? -6 : 1 - day;
      const mon = new Date(n);
      mon.setDate(n.getDate() + distToMon - 7);
      const sat = new Date(mon);
      sat.setDate(mon.getDate() + 5);
      setStartDate(mon.toISOString().split("T")[0]);
      setEndDate(sat.toISOString().split("T")[0]);
    } else if (preset === "thisMonth") {
      const firstDay = new Date(n.getFullYear(), n.getMonth(), 1);
      const lastDay = new Date(n.getFullYear(), n.getMonth() + 1, 0);
      setStartDate(firstDay.toISOString().split("T")[0]);
      setEndDate(lastDay.toISOString().split("T")[0]);
    } else if (preset === "activePeriod" && activePeriod) {
      if (activePeriod.start_date) setStartDate(activePeriod.start_date.split("T")[0]);
      if (activePeriod.end_date) setEndDate(activePeriod.end_date.split("T")[0]);
    }
  };

  // Filter reports by date range (1 SPPG)
  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => {
        const rDate = r.tanggal || (r.created_at ? r.created_at.split("T")[0] : "");
        if (!rDate) return false;
        if (startDate && rDate < startDate) return false;
        if (endDate && rDate > endDate) return false;
        return true;
      })
      .sort((a, b) => {
        const dateA = a.tanggal || a.created_at || "";
        const dateB = b.tanggal || b.created_at || "";
        return dateA.localeCompare(dateB);
      });
  }, [reports, startDate, endDate]);

  const summaryStats = useMemo(() => {
    let totalBesar = 0;
    let totalKecil = 0;
    let totalB3 = 0;
    let withPhoto = 0;
    for (const r of filteredReports) {
      totalBesar += Number(r.porsi_besar || 0);
      totalKecil += Number(r.porsi_kecil || 0);
      const b3 = r.extracted_data?.B3;
      totalB3 += Number(b3?.Balita || 0) + Number(b3?.Bumil || 0) + Number(b3?.Busui || 0);
      if (r.photo_url) withPhoto += 1;
    }
    return {
      count: filteredReports.length,
      totalBesar,
      totalKecil,
      totalB3,
      withPhoto,
    };
  }, [filteredReports]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    if (filteredReports.length === 0) return;
    setIsPdfGenerating(true);

    try {
      const [{ pdf }, { default: WeeklyReportPDF }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("./WeeklyReportPDF"),
      ]);
      const blob = await pdf(
        <WeeklyReportPDF
          reports={filteredReports}
          kabupaten={kabupaten}
          kecamatan={kecamatan}
          sppgDetailName={sppgDetailName}
          namaYayasan={namaYayasan}
          startDate={startDate}
          endDate={endDate}
          namaPengawasGizi={namaPengawasGizi}
          namaKepalaSppg={namaKepalaSppg}
        />
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Laporan_Mingguan_MBG_${startDate}_sd_${endDate}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Gagal generate PDF:", err);
    } finally {
      setIsPdfGenerating(false);
    }
  };

  const handleDownloadWord = () => {
    if (filteredReports.length === 0) return;

    const headerTitle = `LAPORAN MAKAN BERGIZI GRATIS`;
    const sppgTitle = `SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) ${toTitleCase(cleanSppgName)}`;
    const yayasanTitle = namaYayasan ? toTitleCase(namaYayasan) : "";
    const locationTitle = locationLine;
    const periodText = `Periode: ${formatTanggalIndo(startDate)} s/d ${formatTanggalIndo(endDate)}`;

    let tableRowsHtml = "";

    filteredReports.forEach((report) => {
      const dateStr = formatTanggalIndo(report.tanggal || report.created_at);
      const menuItems = (report.menu || "")
        .split(/[\n,*•]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const menuListHtml = menuItems
        .map((item) => `<li style="margin-bottom: 4px;">${toTitleCase(item)}</li>`)
        .join("");

      const gb = report.extracted_data?.["Porsi Besar"] || report.extracted_data?.gizi_besar || {};
      const gk = report.extracted_data?.["Porsi Kecil"] || report.extracted_data?.gizi_kecil || {};

      const gbEnergi = gb.Energi ?? report.energi;
      const gbProtein = gb.Protein ?? report.protein;
      const gbLemak = gb.Lemak ?? report.lemak;
      const gbKh = gb.Karbohidrat ?? report.karbohidrat;
      const gbSerat = gb.Serat ?? report.serat;

      const gkEnergi = gk.Energi;
      const gkProtein = gk.Protein;
      const gkLemak = gk.Lemak;
      const gkKh = gk.Karbohidrat;
      const gkSerat = gk.Serat;

      const giziHtml = `
        <div style="margin-bottom: 6px;">
          <strong>&bull; Porsi kecil</strong>
          <div style="margin-left: 10px; margin-top: 2px;">
            <div>Energi : ${gkEnergi != null ? `${gkEnergi} kkal` : "-"}</div>
            <div>Protein : ${gkProtein != null ? `${gkProtein} gram` : "-"}</div>
            <div>Lemak : ${gkLemak != null ? `${gkLemak} gram` : "-"}</div>
            <div>Karbohidrat : ${gkKh != null ? `${gkKh} gram` : "-"}</div>
            <div>Serat : ${gkSerat != null ? `${gkSerat} gram` : "-"}</div>
          </div>
        </div>
        <div style="border-top: 1px solid #dddddd; padding-top: 6px;">
          <strong>&bull; Porsi besar</strong>
          <div style="margin-left: 10px; margin-top: 2px;">
            <div>Energi : ${gbEnergi != null ? `${gbEnergi} kkal` : "-"}</div>
            <div>Protein : ${gbProtein != null ? `${gbProtein} gram` : "-"}</div>
            <div>Lemak : ${gbLemak != null ? `${gbLemak} gram` : "-"}</div>
            <div>Karbohidrat : ${gbKh != null ? `${gbKh} gram` : "-"}</div>
            <div>Serat : ${gbSerat != null ? `${gbSerat} gram` : "-"}</div>
          </div>
        </div>
      `;

      const photoHtml = report.photo_url
        ? `<img src="${report.photo_url}" width="160" height="120" style="max-width: 160px; max-height: 120px; border: 1px solid #cccccc; border-radius: 4px;" />`
        : `<span style="color: #888888; font-style: italic;">Tidak Ada Foto</span>`;

      tableRowsHtml += `
        <tr>
          <td style="border: 1pt solid #000000; padding: 8px; text-align: center; font-size: 10pt; font-weight: bold; vertical-align: top;">${dateStr}</td>
          <td style="border: 1pt solid #000000; padding: 8px; font-size: 10pt; vertical-align: top;">
            <ul style="margin: 0; padding-left: 18px;">${menuListHtml}</ul>
          </td>
          <td style="border: 1pt solid #000000; padding: 8px; font-size: 9.5pt; vertical-align: top;">${giziHtml}</td>
          <td style="border: 1pt solid #000000; padding: 8px; text-align: center; vertical-align: middle;">${photoHtml}</td>
        </tr>
      `;
    });

    const pengawasName = namaPengawasGizi ? toTitleCase(namaPengawasGizi) : "............................................";
    const kepalaName = namaKepalaSppg ? toTitleCase(namaKepalaSppg) : "............................................";

    const wordDocumentHtml = `
      <html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns:m="http://schemas.microsoft.com/office/2004/12/omml" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <title>Laporan Mingguan MBG</title>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
          </w:WordDocument>
        </xml>
        <![endif]-->
        <style>
          @page WordSection1 {
            size: 595.3pt 841.9pt;
            margin: 42.5pt 42.5pt 42.5pt 42.5pt;
          }
          div.WordSection1 {
            page: WordSection1;
          }
          body {
            font-family: 'Calibri', 'Times New Roman', serif;
            font-size: 11pt;
            color: #000000;
          }
          table {
            border-collapse: collapse;
          }
        </style>
      </head>
      <body>
        <div class="WordSection1">
          <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="font-size: 14pt; font-weight: bold; margin: 0 0 4px 0; text-transform: uppercase;">${headerTitle}</h1>
            <h2 style="font-size: 12pt; font-weight: bold; margin: 0 0 4px 0;">${sppgTitle}</h2>
            ${yayasanTitle ? `<h3 style="font-size: 11pt; font-weight: bold; margin: 0 0 4px 0;">${yayasanTitle}</h3>` : ""}
            ${locationTitle ? `<h3 style="font-size: 10.5pt; font-weight: bold; margin: 0 0 6px 0; text-transform: uppercase;">${locationTitle}</h3>` : ""}
            <p style="font-size: 10pt; color: #444444; margin: 0;">${periodText}</p>
          </div>

          <table border="1" cellspacing="0" cellpadding="8" style="width: 100%; border-collapse: collapse; border: 1pt solid #000000;">
            <thead>
              <tr style="background-color: #f2f2f2; text-align: center; font-weight: bold;">
                <th style="border: 1pt solid #000000; width: 15%; padding: 8px; font-size: 10pt;">TGL</th>
                <th style="border: 1pt solid #000000; width: 30%; padding: 8px; font-size: 10pt; text-align: left;">NAMA MENU</th>
                <th style="border: 1pt solid #000000; width: 35%; padding: 8px; font-size: 10pt; text-align: left;">NILAI GIZI</th>
                <th style="border: 1pt solid #000000; width: 20%; padding: 8px; font-size: 10pt;">DOKUMENTASI</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
          </table>

          <br/><br/>

          <table style="width: 100%; border: none; border-collapse: collapse; margin-top: 30px;">
            <tr>
              <td style="width: 50%; text-align: center; border: none; font-size: 10pt; vertical-align: top;">
                <p style="margin-bottom: 55px;">Pengawas Gizi SPPG</p>
                <p style="font-weight: bold; text-decoration: underline;">( ${pengawasName} )</p>
              </td>
              <td style="width: 50%; text-align: center; border: none; font-size: 10pt; vertical-align: top;">
                <p style="margin-bottom: 55px;">Kepala SPPG</p>
                <p style="font-weight: bold; text-decoration: underline;">( ${kepalaName} )</p>
              </td>
            </tr>
          </table>
        </div>
      </body>
      </html>
    `;

    const blob = new Blob(["\ufeff" + wordDocumentHtml], {
      type: "application/msword;charset=utf-8",
    });

    const fileName = `Laporan_Mingguan_MBG_${startDate}_sd_${endDate}.doc`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="print:hidden space-y-5">
        {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
              Laporan Mingguan
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Pilih rentang tanggal, sesuaikan kop bila perlu, lalu unduh atau cetak dokumen resmi BGN.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={filteredReports.length === 0}
              onClick={handleDownloadWord}
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-3.5 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
            >
              <Icon icon="solar:file-text-linear" width={15} height={15} />
              <span>Word (.doc)</span>
            </button>
            <button
              type="button"
              disabled={filteredReports.length === 0 || isPdfGenerating}
              onClick={handleDownloadPDF}
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightsuccess hover:text-success px-3.5 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
            >
              <Icon
                icon={isPdfGenerating ? "solar:refresh-linear" : "solar:download-linear"}
                width={15}
                height={15}
                className={isPdfGenerating ? "animate-spin" : ""}
              />
              <span>{isPdfGenerating ? "Membuat PDF..." : "PDF (.pdf)"}</span>
            </button>
            <button
              type="button"
              disabled={filteredReports.length === 0}
              onClick={handlePrint}
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
            >
              <Icon icon="solar:printer-linear" width={15} height={15} />
              <span>Cetak A4</span>
            </button>
          </div>
        </div>

        {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Hari Laporan</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
                <Icon icon="solar:calendar-mark-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-foreground">{summaryStats.count} Hari</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Dalam rentang terpilih</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Porsi Besar</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsecondary text-secondary shrink-0">
                <Icon icon="solar:bowl-spoon-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-foreground">
                {summaryStats.totalBesar.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Total porsi besar</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Porsi Kecil</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
                <Icon icon="solar:cup-hot-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-success">
                {summaryStats.totalKecil.toLocaleString("id-ID")}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Total porsi kecil</p>
            </div>
          </div>

          <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Foto Dokumentasi</span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
                <Icon icon="solar:gallery-linear" width={17} height={17} />
              </span>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-foreground">
                {summaryStats.withPhoto} / {summaryStats.count}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Laporan berfoto</p>
            </div>
          </div>
        </div>

        {/* FILTER & PRESET CARD */}
        <CardBox className="animate-ui-enter p-5 space-y-4">
          {/* Preset & Rentang Tanggal */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-medium text-muted-foreground block">
                Pilih Cepat Rentang Waktu
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "thisWeek", label: "Minggu Ini" },
                    { id: "lastWeek", label: "Minggu Lalu" },
                    { id: "thisMonth", label: "Bulan Ini" },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setQuickPeriod(p.id)}
                    className={`h-8 px-3 rounded-md text-xs font-medium transition-colors ${
                      activePreset === p.id
                        ? "bg-primary text-white"
                        : "bg-muted text-foreground hover:bg-lightprimary hover:text-primary"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                {activePeriod && (
                  <button
                    type="button"
                    onClick={() => setQuickPeriod("activePeriod")}
                    className={`h-8 px-3 rounded-md text-xs font-medium transition-colors ${
                      activePreset === "activePeriod"
                        ? "bg-secondary text-white"
                        : "bg-lightsecondary text-secondary hover:bg-secondary hover:text-white"
                    }`}
                  >
                    Periode: {activePeriod.name}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto lg:min-w-[340px]">
              <div>
                <label className="text-xs font-medium text-foreground mb-1 flex items-center gap-1.5">
                  <Icon icon="solar:calendar-linear" width={14} height={14} className="text-primary" />
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActivePreset("custom");
                  }}
                  onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium text-foreground focus:border-primary outline-none cursor-pointer"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground mb-1 flex items-center gap-1.5">
                  <Icon icon="solar:calendar-linear" width={14} height={14} className="text-primary" />
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActivePreset("custom");
                  }}
                  onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium text-foreground focus:border-primary outline-none cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Ringkasan & Toggle Konfigurasi Kop */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color={summaryStats.count > 0 ? "success" : "warning"} variant="solid">
                {summaryStats.count} Hari Laporan
              </Badge>
              <span className="text-xs text-muted-foreground">
                PMT B3:{" "}
                <strong className="text-foreground">
                  {summaryStats.totalB3.toLocaleString("id-ID")}
                </strong>
                {" · "}Periode dokumen:{" "}
                <strong className="text-foreground">
                  {formatTanggalIndo(startDate)} – {formatTanggalIndo(endDate)}
                </strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowHeaderConfig((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card hover:bg-lightprimary hover:text-primary px-3 py-1.5 text-xs font-medium text-foreground transition-colors self-start sm:self-auto"
            >
              <Icon icon="solar:tuning-2-linear" width={15} height={15} />
              <span>Sesuaikan Kop &amp; Penandatangan</span>
              <Icon
                icon="solar:alt-arrow-down-linear"
                width={14}
                height={14}
                className={`transition-transform ${showHeaderConfig ? "rotate-180" : ""}`}
              />
            </button>
          </div>

          {/* Collapsible Kop & Penandatangan */}
          {showHeaderConfig && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-4 border-t border-border">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <Icon icon="solar:buildings-linear" width={13} height={13} className="text-primary" />
                  Nama Yayasan
                </label>
                <input
                  type="text"
                  value={namaYayasan}
                  onChange={(e) => setYayasanOverride(e.target.value)}
                  placeholder="Yayasan ..."
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <Icon icon="solar:map-point-linear" width={13} height={13} className="text-primary" />
                  Kode / Nama SPPG
                </label>
                <input
                  type="text"
                  value={sppgDetailName}
                  onChange={(e) => setSppgDetailOverride(e.target.value)}
                  placeholder="SIKUR 02"
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <Icon icon="solar:map-point-linear" width={13} height={13} className="text-primary" />
                  Kecamatan
                </label>
                <input
                  type="text"
                  value={kecamatan}
                  onChange={(e) => setKecamatanOverride(e.target.value.toUpperCase())}
                  placeholder="SIKUR"
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium uppercase text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <Icon icon="solar:map-point-linear" width={13} height={13} className="text-primary" />
                  Kabupaten / Kota
                </label>
                <input
                  type="text"
                  value={kabupaten}
                  onChange={(e) => setKabupatenOverride(e.target.value.toUpperCase())}
                  placeholder="LOMBOK TIMUR"
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs font-medium uppercase text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <Icon icon="solar:user-check-rounded-linear" width={13} height={13} className="text-primary" />
                  Pengawas Gizi SPPG
                </label>
                <input
                  type="text"
                  value={namaPengawasGizi}
                  onChange={(e) => setPengawasOverride(e.target.value)}
                  placeholder="Ns. Fatimah, S.Gz"
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                  <Icon icon="solar:user-check-rounded-linear" width={13} height={13} className="text-primary" />
                  Kepala SPPG
                </label>
                <input
                  type="text"
                  value={namaKepalaSppg}
                  onChange={(e) => setKepalaOverride(e.target.value)}
                  placeholder="Drs. Ahmad Hidayat"
                  className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs text-foreground outline-none focus:border-primary"
                />
              </div>
            </div>
          )}
        </CardBox>
      </div>

      {/* STEP 2: REPORT DOCUMENT PREVIEW (A4 FORMAT) */}
      <div className="rounded-[7px] border border-border bg-muted/50 p-3 sm:p-6 print:border-none print:bg-transparent print:p-0">
        <div
          id="printable-weekly-report"
          className="print-only-document mx-auto max-w-[920px] bg-white text-slate-900 rounded-xl p-8 md:p-12 shadow-sm border border-gray-200 overflow-x-auto print:max-w-none print:shadow-none print:border-none print:p-0 print:m-0 print:rounded-none"
        >
          {/* Document Header */}
          <div className="text-center mb-8 font-serif tracking-wide">
            <div className="flex items-center justify-center gap-4 mb-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-bgn.png"
                alt="Logo BGN"
                className="w-16 h-16 object-contain print:w-16 print:h-16"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
              />
            </div>
            <h1 className="text-lg md:text-xl font-bold text-black leading-snug uppercase">
              LAPORAN MAKAN BERGIZI GRATIS
            </h1>
            <h2 className="text-base md:text-lg font-bold text-black mt-1">
              SATUAN PELAYANAN PEMENUHAN GIZI (SPPG) {toTitleCase(cleanSppgName)}
            </h2>
            {namaYayasan && (
              <h3 className="text-sm md:text-base font-bold text-black mt-1">
                {toTitleCase(namaYayasan)}
              </h3>
            )}
            {locationLine && (
              <p className="text-xs md:text-sm font-bold text-black mt-0.5 uppercase">
                {locationLine}
              </p>
            )}
            <p className="text-xs text-slate-600 font-sans mt-1 tracking-normal">
              Periode: {formatTanggalIndo(startDate)} s/d {formatTanggalIndo(endDate)}
            </p>
          </div>

          {/* Report Content Table */}
          {filteredReports.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-300 rounded-xl my-6">
              <Icon icon="solar:document-text-linear" width={44} height={44} className="text-slate-400 mx-auto mb-3" />
              <p className="text-base font-semibold text-slate-600">
                Tidak ada laporan harian pada rentang tanggal ini.
              </p>
              <p className="text-sm text-slate-400 mt-1">
                Silakan pilih preset periode lain atau sesuaikan tanggal mulai &amp; selesai di atas.
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse border border-black text-sm text-black font-serif">
              <thead>
                <tr className="bg-slate-100 font-bold text-center">
                  <th className="border border-black px-3 py-2 w-[12%] text-center">TGL</th>
                  <th className="border border-black px-3 py-2 w-[28%] text-left">NAMA MENU</th>
                  <th className="border border-black px-3 py-2 w-[35%] text-left">NILAI GIZI</th>
                  <th className="border border-black px-3 py-2 w-[25%] text-center">DOKUMENTASI</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((report, idx) => {
                  const menuItems = (report.menu || "")
                    .split(/[\n,*•]+/)
                    .map((s) => s.trim())
                    .filter(Boolean);

                  const gb =
                    report.extracted_data?.["Porsi Besar"] ||
                    report.extracted_data?.gizi_besar ||
                    {};
                  const gk =
                    report.extracted_data?.["Porsi Kecil"] ||
                    report.extracted_data?.gizi_kecil ||
                    {};

                  const gbEnergi = gb.Energi ?? report.energi;
                  const gbProtein = gb.Protein ?? report.protein;
                  const gbLemak = gb.Lemak ?? report.lemak;
                  const gbKh = gb.Karbohidrat ?? report.karbohidrat;
                  const gbSerat = gb.Serat ?? report.serat;

                  const gkEnergi = gk.Energi;
                  const gkProtein = gk.Protein;
                  const gkLemak = gk.Lemak;
                  const gkKh = gk.Karbohidrat;
                  const gkSerat = gk.Serat;

                  return (
                    <tr key={report.id || idx} className="align-top">
                      {/* TGL */}
                      <td className="border border-black px-3 py-3 font-sans text-center whitespace-nowrap text-xs font-semibold">
                        {formatTanggalIndo(report.tanggal || report.created_at)}
                      </td>

                      {/* NAMA MENU */}
                      <td className="border border-black px-3 py-3 font-sans">
                        <ul className="list-disc pl-4 space-y-1 text-xs">
                          {menuItems.length > 0 ? (
                            menuItems.map((item, i) => (
                              <li key={i} className="text-slate-900 leading-snug">
                                {toTitleCase(item)}
                              </li>
                            ))
                          ) : (
                            <li className="text-slate-500 italic">-</li>
                          )}
                        </ul>
                      </td>

                      {/* NILAI GIZI */}
                      <td className="border border-black px-3 py-3 font-sans text-xs space-y-2">
                        <div>
                          <div className="font-bold text-black flex items-center gap-1 mb-0.5">
                            <span>• Porsi kecil</span>
                          </div>
                          <div className="pl-3 text-slate-800 space-y-0.5">
                            <p>Energi : {gkEnergi != null ? `${gkEnergi} kkal` : "-"}</p>
                            <p>Protein : {gkProtein != null ? `${gkProtein} gram` : "-"}</p>
                            <p>Lemak : {gkLemak != null ? `${gkLemak} gram` : "-"}</p>
                            <p>Karbohidrat : {gkKh != null ? `${gkKh} gram` : "-"}</p>
                            <p>Serat : {gkSerat != null ? `${gkSerat} gram` : "-"}</p>
                          </div>
                        </div>

                        <div className="pt-1 border-t border-slate-200">
                          <div className="font-bold text-black flex items-center gap-1 mb-0.5">
                            <span>• Porsi besar</span>
                          </div>
                          <div className="pl-3 text-slate-800 space-y-0.5">
                            <p>Energi : {gbEnergi != null ? `${gbEnergi} kkal` : "-"}</p>
                            <p>Protein : {gbProtein != null ? `${gbProtein} gram` : "-"}</p>
                            <p>Lemak : {gbLemak != null ? `${gbLemak} gram` : "-"}</p>
                            <p>Karbohidrat : {gbKh != null ? `${gbKh} gram` : "-"}</p>
                            <p>Serat : {gbSerat != null ? `${gbSerat} gram` : "-"}</p>
                          </div>
                        </div>
                      </td>

                      {/* DOKUMENTASI */}
                      <td className="border border-black px-2 py-3 text-center align-middle font-sans">
                        {report.photo_url ? (
                          <div className="flex justify-center items-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={report.photo_url}
                              alt={`Dokumentasi ${report.tanggal}`}
                              className="max-h-40 max-w-full rounded border border-slate-200 object-cover shadow-sm print:max-h-36"
                            />
                          </div>
                        ) : (
                          <div className="h-28 flex flex-col items-center justify-center text-slate-400 text-xs italic bg-slate-50 border border-dashed border-slate-200 rounded">
                            <span>Tidak Ada Foto</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {/* Footer / Signature Block */}
          {filteredReports.length > 0 && (
            <div className="mt-12 grid grid-cols-2 gap-8 text-center font-serif text-xs text-black print:mt-8 print:break-inside-avoid">
              <div>
                <p className="mb-16">Pengawas Gizi SPPG</p>
                <p className="font-bold border-b border-black inline-block px-4 pb-0.5 min-w-[200px]">
                  ( {namaPengawasGizi ? toTitleCase(namaPengawasGizi) : "............................................"} )
                </p>
              </div>
              <div>
                <p className="mb-16">Kepala SPPG</p>
                <p className="font-bold border-b border-black inline-block px-4 pb-0.5 min-w-[200px]">
                  ( {namaKepalaSppg ? toTitleCase(namaKepalaSppg) : "............................................"} )
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
