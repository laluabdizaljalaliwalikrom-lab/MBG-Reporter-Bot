import type { DashboardTab } from "@/types/dashboard";

export type ModulePermission =
  | "*"
  | "dashboard"
  | "laporan"
  | "menu"
  | "po"
  | "operasional"
  | "stok"
  | "stiker"
  | "penerima"
  | "absensi"
  | "keuangan"
  | "rekap"
  | "sistem"
  | "pengaturan";

export interface PermissionDefinition {
  key: Exclude<ModulePermission, "*">;
  label: string;
  group: "Pelaporan" | "Dapur & Logistik" | "Keuangan & SDM" | "Sistem";
  description: string;
}

export const MODULE_PERMISSIONS: PermissionDefinition[] = [
  { key: "dashboard", label: "Dashboard Utama", group: "Pelaporan", description: "Ringkasan KPI & aktivitas SPPG" },
  { key: "laporan", label: "Laporan Harian, Mingguan & Riwayat", group: "Pelaporan", description: "Input laporan, poster & ekspor PDF mingguan" },
  { key: "rekap", label: "Rekap Distribusi", group: "Pelaporan", description: "Rekapitulasi distribusi & porsi" },
  { key: "menu", label: "Menu Planner (AI)", group: "Dapur & Logistik", description: "Perencanaan menu gizi berbasis Gemini AI" },
  { key: "po", label: "Preorder Bahan (PO)", group: "Dapur & Logistik", description: "Nota pesanan bahan baku & operasional" },
  { key: "operasional", label: "Operasional Dapur", group: "Dapur & Logistik", description: "LPBP, organoleptik, logbook, limbah & sampel" },
  { key: "stok", label: "Manajemen Stok Gudang", group: "Dapur & Logistik", description: "Saldo stok, opname & kartu mutasi" },
  { key: "stiker", label: "Stiker Ompreng", group: "Dapur & Logistik", description: "Cetak stiker & label ompreng" },
  { key: "penerima", label: "Penerima Manfaat", group: "Keuangan & SDM", description: "Unit sekolah/posyandu & data individu" },
  { key: "absensi", label: "Absensi & Ompreng", group: "Keuangan & SDM", description: "Absensi relawan & pengantaran ompreng" },
  { key: "keuangan", label: "Keuangan BPK & LPDH", group: "Keuangan & SDM", description: "BKU, buku pembantu, RAB, LPA, SPTJ, Excel BPK" },
  { key: "sistem", label: "Manajemen Sistem & Role", group: "Sistem", description: "Periode, pengguna, posisi, role, supplier & audit log" },
  { key: "pengaturan", label: "Pengaturan Sistem & AI", group: "Sistem", description: "Konfigurasi API Gemini & tema" },
];

export const DEFAULT_ROLE_PERMISSIONS: Record<string, ModulePermission[]> = {
  "super admin": ["*"],
  "pengawas gizi": ["dashboard", "laporan", "menu", "stiker", "penerima", "rekap"],
  "pengawas keuangan": ["dashboard", "keuangan", "po", "operasional", "rekap"],
  aslap: ["dashboard", "po", "operasional", "stok", "absensi", "stiker"],
  relawan: ["dashboard", "absensi"],
};

/** Map every DashboardTab to its required module permission */
export const TAB_TO_PERMISSION: Record<DashboardTab, Exclude<ModulePermission, "*">> = {
  dashboard: "dashboard",
  laporan: "laporan",
  mingguan: "laporan",
  riwayat: "laporan",
  menu: "menu",
  po: "po",
  operasional: "operasional",
  stok: "stok",
  stiker: "stiker",
  penerima: "penerima",
  absensi: "absensi",
  keuangan: "keuangan",
  rekap: "rekap",
  sppg: "sistem",
  sistem: "sistem",
  pengaturan: "pengaturan",
  profil: "dashboard",
};

/** Normalize legacy permission aliases (e.g. "rekapan" -> "rekap") */
export function normalizePermissions(raw: unknown, roleName?: string | null): string[] {
  const r = (roleName || "").toLowerCase().trim();
  if (r.includes("super admin") || r === "admin" || r.includes("kepala")) {
    return ["*"];
  }
  const arr = Array.isArray(raw) ? raw.map((x) => String(x || "").toLowerCase().trim()).filter(Boolean) : [];
  if (arr.includes("*")) return ["*"];

  const mapped = arr.map((p) => {
    if (p === "rekapan") return "rekap";
    return p;
  });

  if (mapped.length > 0) {
    return Array.from(new Set(mapped));
  }

  // Fallback to default role preset
  for (const [key, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    if (r === key || r.includes(key)) return [...perms];
  }
  return ["dashboard", "absensi"];
}

export function hasModulePermission(
  permissions: string[] | undefined | null,
  required: Exclude<ModulePermission, "*">,
  roleName?: string | null
): boolean {
  const r = (roleName || "").toLowerCase().trim();
  if (r.includes("super admin") || r === "admin") return true;
  if (!permissions || permissions.length === 0) return required === "dashboard";
  if (permissions.includes("*")) return true;
  return permissions.includes(required);
}

export function canAccessTab(
  permissions: string[] | undefined | null,
  tab: DashboardTab,
  roleName?: string | null
): boolean {
  if (tab === "profil") return true;
  const req = TAB_TO_PERMISSION[tab];
  if (!req) return true;
  return hasModulePermission(permissions, req, roleName);
}

/**
 * Determine required permission for an API pathname.
 * Returns null if any authenticated user can call the endpoint (e.g. shared read lookups).
 */
export function getRequiredApiPermission(
  pathname: string,
  method: string
): Exclude<ModulePermission, "*"> | null {
  const isRead = method.toUpperCase() === "GET";

  // Shared read-only reference lookups needed by Dashboard / Header / Form dropdowns
  if (
    isRead &&
    (pathname === "/api/sppg" ||
      pathname === "/api/sistem/periods" ||
      pathname === "/api/menus" ||
      pathname === "/api/kelompok-penerima-manfaat" ||
      pathname === "/api/kelompok-penerima-manfaat/period-state")
  ) {
    return null;
  }

  if (pathname.startsWith("/api/sistem")) return "sistem";
  if (pathname.startsWith("/api/settings")) return isRead ? null : "pengaturan";
  if (pathname.startsWith("/api/keuangan")) return "keuangan";
  if (pathname.startsWith("/api/purchase-orders")) return "po";
  if (pathname.startsWith("/api/operasional")) return "operasional";
  if (pathname.startsWith("/api/stok")) return "stok";
  if (pathname.startsWith("/api/reports") || pathname.startsWith("/api/generate-poster") || pathname.startsWith("/api/ai/cutout-ompreng")) {
    return "laporan";
  }
  if (pathname.startsWith("/api/ai/copilot")) return null;
  if (pathname.startsWith("/api/menus") || pathname.startsWith("/api/ai/") || pathname.startsWith("/api/master-bahan")) {
    return "menu";
  }
  if (pathname.startsWith("/api/penerima-manfaat") || pathname.startsWith("/api/kelompok-penerima-manfaat")) {
    return "penerima";
  }
  if (pathname.startsWith("/api/absensi")) return "absensi";
  if (pathname.startsWith("/api/rekapan")) return "rekap";

  return null;
}
