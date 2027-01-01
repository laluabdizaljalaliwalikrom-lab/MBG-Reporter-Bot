"use client";

import { useState, useEffect, useCallback } from "react";

export interface ExtractedGizi {
  Energi?: number;
  Protein?: number;
  Lemak?: number;
  Karbohidrat?: number;
  Serat?: number;
  energi?: number;
  protein?: number;
  lemak?: number;
  karbohidrat?: number;
  serat?: number;
}

export interface ExtractedReportData {
  sppg_name?: string;
  sppg_address?: string;
  PIC?: string;
  B3?: { Balita?: number; Bumil?: number; Busui?: number };
  "Porsi Besar"?: ExtractedGizi;
  "Porsi Kecil"?: ExtractedGizi;
  gizi_besar?: ExtractedGizi;
  gizi_kecil?: ExtractedGizi;
  [key: string]: unknown;
}

export interface MBGReport {
  id: string;
  created_at: string;
  whatsapp_from?: string | null;
  raw_message?: string | null;
  extracted_data: ExtractedReportData | null;
  status: "DRAFT" | "SENT" | "APPROVED" | string;
  tanggal: string | null;
  porsi_besar: number | null;
  porsi_kecil: number | null;
  menu: string | null;
  energi: number | null;
  protein: number | null;
  lemak: number | null;
  karbohidrat: number | null;
  serat: number | null;
  photo_url: string | null;
  poster_url: string | null;
}

const CACHE_KEY = "mygizi_reports_cache_v1";

function readCachedReports(): MBGReport[] | null {
  try {
    if (typeof window === "undefined") return null;
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MBGReport[]) : null;
  } catch {
    return null;
  }
}

function writeCachedReports(rows: MBGReport[]): void {
  try {
    if (typeof window === "undefined") return;
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(rows.slice(0, 120)));
  } catch {
    // ignore quota errors
  }
}

export function useLaporanRealtime() {
  const [reports, setReportsState] = useState<MBGReport[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const setReports: React.Dispatch<React.SetStateAction<MBGReport[]>> = useCallback(
    (updater) => {
      setReportsState((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        writeCachedReports(next);
        return next;
      });
    },
    []
  );

  const fetchReports = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch("/api/reports", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      if (json.status === "success" && Array.isArray(json.data)) {
        const rows = json.data as MBGReport[];
        setReportsState(rows);
        writeCachedReports(rows);
        setError(null);
      }
    } catch (err: unknown) {
      console.error("useLaporanRealtime: Error fetching reports:", err);
      setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initTimer = setTimeout(() => {
      const cached = readCachedReports();
      if (cached && cached.length > 0) {
        setReportsState(cached);
        setLoading(false);
        void fetchReports(true);
      } else {
        void fetchReports(false);
      }
    }, 0);

    const handleFocus = () => {
      void fetchReports(true);
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      clearTimeout(initTimer);
      window.removeEventListener("focus", handleFocus);
    };
  }, [fetchReports]);

  return {
    reports,
    loading,
    error,
    setReports,
    refreshReports: () => fetchReports(false),
  };
}
