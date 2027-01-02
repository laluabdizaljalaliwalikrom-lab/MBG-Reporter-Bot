"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export interface PeriodItem {
  id: string;
  sppg_id: string | null;
  name: string;
  start_date: string;
  end_date: string;
  status: string;
  health_fund: number;
}

interface PeriodContextType {
  periods: PeriodItem[];
  activePeriodId: string;
  activePeriod: PeriodItem | null;
  setActivePeriodId: (id: string) => void;
  refreshPeriods: () => Promise<void>;
  loading: boolean;
}

const PeriodContext = createContext<PeriodContextType | undefined>(undefined);
const STORAGE_KEY = "mbg_active_period_id";
const PUBLIC_PATHS = ["/login", "/menu", "/forgot-password", "/reset-password"];

export function PeriodProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [periods, setPeriods] = useState<PeriodItem[]>([]);
  const [activePeriodId, setActivePeriodIdState] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const isPublicPage = PUBLIC_PATHS.some((p) => pathname === p || pathname?.startsWith(`${p}/`));

  const refreshPeriods = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sistem/periods", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.status === "success" && Array.isArray(json.data)) {
        const list = json.data as PeriodItem[];
        setPeriods(list);

        if (list.length > 0) {
          const activeList = list.filter((p) => p.status === "active");
          const selectable = activeList.length > 0 ? activeList : list;

          let savedId = "";
          try {
            savedId = localStorage.getItem(STORAGE_KEY) || "";
          } catch {
            savedId = "";
          }
          const validSaved = selectable.find((p) => p.id === savedId);
          if (validSaved) {
            setActivePeriodIdState(validSaved.id);
          } else {
            setActivePeriodIdState(selectable[0].id);
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isPublicPage) return;
    if (periods.length > 0) return;
    const t = setTimeout(() => void refreshPeriods(), 0);
    return () => clearTimeout(t);
  }, [isPublicPage, periods.length, refreshPeriods]);

  const setActivePeriodId = useCallback((id: string) => {
    setActivePeriodIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore
    }
  }, []);

  const activePeriod = periods.find((p) => p.id === activePeriodId) || periods[0] || null;

  return (
    <PeriodContext.Provider
      value={{
        periods,
        activePeriodId: activePeriod?.id || activePeriodId,
        activePeriod,
        setActivePeriodId,
        refreshPeriods,
        loading,
      }}
    >
      {children}
    </PeriodContext.Provider>
  );
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) {
    throw new Error("usePeriod must be used within a PeriodProvider");
  }
  return ctx;
}
