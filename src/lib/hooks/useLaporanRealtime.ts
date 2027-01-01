"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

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
const REPORT_COLUMNS =
  "id, created_at, extracted_data, status, tanggal, porsi_besar, porsi_kecil, menu, energi, protein, lemak, karbohidrat, serat, photo_url, poster_url";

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
  const [reports, setReports] = useState<MBGReport[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;

    // 0 & 1. Instant SWR hydration from sessionStorage + lean fetch from Supabase
    async function fetchInitialReports() {
      const cached = readCachedReports();
      if (cached && cached.length > 0 && active) {
        setReports(cached);
        setLoading(false);
      } else if (active) {
        setLoading(true);
      }

      try {
        const { data, error: fetchError } = await supabase
          .from("mbg_reports")
          .select(REPORT_COLUMNS)
          .order("created_at", { ascending: false });

        if (fetchError) throw fetchError;
        if (!active) return;

        const rows = (data as MBGReport[]) || [];
        setReports(rows);
        writeCachedReports(rows);
      } catch (err: unknown) {
        if (!active) return;
        console.error("useLaporanRealtime: Error fetching initial reports:", err);
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        if (active) setLoading(false);
      }
    }

    const initTimer = setTimeout(() => {
      void fetchInitialReports();
    }, 0);

    // 2. Setup Supabase Realtime Subscription for mbg_reports table
    const reportsChannel = supabase
      .channel("public:mbg_reports")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "mbg_reports",
        },
        (payload) => {
          const { eventType, new: newRow, old: oldRow } = payload;

          setReports((prev) => {
            let next = prev;
            if (eventType === "INSERT") {
              next = [newRow as MBGReport, ...prev.filter((i) => i.id !== (newRow as MBGReport).id)];
            } else if (eventType === "UPDATE") {
              next = prev.map((item) =>
                item.id === newRow.id ? (newRow as MBGReport) : item
              );
            } else if (eventType === "DELETE") {
              next = prev.filter((item) => item.id !== oldRow.id);
            }
            writeCachedReports(next);
            return next;
          });
        }
      )
      .subscribe();

    return () => {
      active = false;
      clearTimeout(initTimer);
      supabase.removeChannel(reportsChannel);
    };
  }, []);

  return {
    reports,
    loading,
    error,
    setReports,
  };
}
