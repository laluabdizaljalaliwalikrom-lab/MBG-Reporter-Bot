export interface KelompokData {
  id?: string;
  sppg_id?: string | null;
  nama_kelompok: string;
  jenis: string;
  kode: string;
  kategori: string;
  nama_kader: string;
  jabatan_pic?: string;
  telepon: string;
  email: string;
  alamat: string;
  kontak: string;
  catatan: string;
  porsi_kecil?: number;
  porsi_besar?: number;
  guru?: number;
  balita?: number;
  bumil?: number;
  busui?: number;
  lainnya?: number;
  dapur_online_id?: number | null;
  period_id?: number | null;
  is_active?: boolean;
  libur_note?: string;
}

export interface BeneficiaryData {
  id?: string;
  sppg_id?: string | null;
  kelompok_id?: string | null;
  kelompok_nama?: string;
  kelompok?: {
    id?: string;
    nama_kelompok?: string;
    jenis?: string;
  } | {
    id?: string;
    nama_kelompok?: string;
    jenis?: string;
  }[] | null;
  nama_lengkap: string;
  tanggal_lahir: string;
  gender: string;
  nik: string;
  identity_type: string;
  identity_code: string;
  kategori: string;
  sub_kategori: string;
  status: string;
  tanggal_mulai: string;
  tanggal_berhenti: string;
  catatan: string;
}

export type KelompokListResponse = {
  status: "success" | "error";
  data?: KelompokData[];
  message?: string;
};

export type BeneficiaryListResponse = {
  status: "success" | "error";
  data?: BeneficiaryData[];
  message?: string;
};
