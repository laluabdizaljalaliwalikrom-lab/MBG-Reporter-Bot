export type DashboardTab =
  | "dashboard"
  | "laporan"
  | "mingguan"
  | "riwayat"
  | "sppg"
  | "penerima"
  | "rekap"
  | "stiker"
  | "menu"
  | "po"
  | "operasional"
  | "stok"
  | "absensi"
  | "keuangan"
  | "sistem"
  | "pengaturan"
  | "profil";

export interface DashboardMetrics {
  total: number;
  large: number;
  small: number;
  balita: number;
  bumil: number;
  busui: number;
}

export type ToastType = "success" | "error" | "info";
export type ToastCallback = (message: string, type?: ToastType) => void;

