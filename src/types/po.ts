export interface POItem {
  id?: string;
  no: number;
  tanggal: string; // DD/MM/YYYY
  uraian: string; // Nama bahan makanan
  banyaknya: number; // Kuantitas
  satuan: string; // KG, KARUNG, BUNGKUS, DUS, LITER, BUTIR, dll.
  harga_satuan: number; // Rupiah per satuan
  jumlah: number; // banyaknya * harga_satuan
}

export interface PurchaseOrder {
  id?: string;
  created_at?: string;
  updated_at?: string;
  nomor_po: string; // e.g. "004/NP-BGN/SPPG/XI/2026"
  sppg_id?: string | null;
  period_id?: string | null;
  menu_id?: string | null;

  // Kop Data
  sppg_nama: string; // e.g. "Lombok Timur Sikur Sikur 2"
  id_sppg: string; // e.g. "W6Q4BIYZ"
  nama_yayasan: string; // e.g. "YAYASAN GERAKAN ARAH BERSAMA"
  alamat_sppg: string; // Alamat lengkap SPPG

  // Metadata Penerima / Supplier
  kepada: string; // e.g. "Tanpa Supplier"
  alamat_tujuan: string; // e.g. "Ditempat"
  waktu_drop: string; // e.g. "Drop Minggu, 29 November 2026, Pukul 16:00"
  tanggal_po: string; // YYYY-MM-DD

  // Items
  items: POItem[];
  total: number; // Total nominal belanja

  // Penandatangan
  kota_tanggal: string; // e.g. "Lombok Timur, 29 November 2026"
  jabatan_penandatangan: string; // e.g. "Perwakilan Yayasan/Pemilik Fasilitas"
  nama_penandatangan: string; // e.g. "Zulpakarudin, S.H"

  // Status & Catatan
  status: "DRAFT" | "ORDERED" | "RECEIVED" | "CANCELLED";
  catatan?: string | null;
}
