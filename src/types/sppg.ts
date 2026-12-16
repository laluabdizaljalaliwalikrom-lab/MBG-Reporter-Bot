export interface SppgData {
  id?: string;
  nama_sppg: string;
  porsi_kecil: number;
  porsi_besar: number;
  balita: number;
  bumil: number;
  busui: number;
  kepala_sppg: string;
  pengawas_gizi: string;
  kontak_pengaduan?: string;
  tiktok?: string;
  instagram?: string;
  sub_wilayah?: string;
  // Dapur Online /api/v1/tenant/profile parity fields
  sppg_code?: string;
  domain?: string;
  yayasan_name?: string;
  yayasan_leader?: string;
  bank_account_no?: string;
  akuntan?: string;
  ahli_gizi?: string;
  address_street?: string;
  address_village_type?: string;
  address_village?: string;
  address_district?: string;
  address_city_type?: string;
  address_city?: string;
  address_province?: string;
  address_postal_code?: string;
  latitude?: number;
  longitude?: number;
  geofence_radius?: number;
  gdrive_lpdh_folder_url?: string;
  gdrive_lpdh_folder_id?: string;
}

export type SppgListResponse = {
  status: "success" | "error";
  data?: SppgData[];
  message?: string;
};
