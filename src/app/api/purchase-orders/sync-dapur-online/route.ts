import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const ROMAN_MONTHS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const BULAN_INDO = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const HARI_INDO = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

function fmtIndo(isoDate: string): string {
  const s = (isoDate || "").slice(0, 10);
  const [y, m, d] = s.split("-");
  if (!y || !m || !d) return s;
  return `${parseInt(d, 10)} ${BULAN_INDO[parseInt(m, 10) - 1] || ""} ${y}`;
}

function fmtDdMmYyyy(isoDate: string): string {
  const s = (isoDate || "").slice(0, 10);
  const [y, m, d] = s.split("-");
  if (!y || !m || !d) return s;
  return `${d}/${m}/${y}`;
}

function fmtDrop(isoDate: string, jam = "16:00"): string {
  const s = (isoDate || "").slice(0, 10);
  if (!s) return `Drop Pukul ${jam} WITA`;
  const dt = new Date(`${s}T00:00:00`);
  const hari = isNaN(dt.getTime()) ? "" : HARI_INDO[dt.getDay()];
  return `Drop ${hari ? `${hari}, ` : ""}${fmtIndo(s)}, Pukul ${jam || "16:00"} WITA`;
}

interface RawOpPo {
  id: number;
  period_id: number;
  period_name?: string;
  supplier?: { nama?: string; alamat?: string };
  tanggal?: string;
  nomor_bukti?: string;
  waktu_kirim?: string;
  tipe_operasional?: string;
  status?: string;
  is_consolidated?: boolean;
  total_nominal?: number;
  is_received?: boolean;
  keterangan?: string;
  items?: Array<{
    barang?: { nama_barang?: string; satuan?: string };
    tanggal?: string;
    qty?: number;
    harga_satuan?: number;
    subtotal?: number;
  }>;
}

interface RawNotaPesanan {
  period_id: number;
  period_name?: string;
  menu_date: string;
  schedule?: {
    nomor_urut?: string;
    nomor_bulan?: number;
    nomor_tahun?: number;
    tanggal_kirim?: string;
    waktu_kirim?: string;
  } | null;
  supplier_nama?: string;
  note_id?: number;
  is_received?: boolean;
  items?: Array<{
    nama_barang?: string;
    satuan?: string;
    qty?: number;
    harga_satuan?: number;
    date?: string;
  }>;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const overwrite = body.overwrite !== false; // default true

    const filePath = path.join(process.cwd(), "src", "data", "dapur_online_po.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { status: "error", message: "Snapshot PO Dapur Online tidak ditemukan." },
        { status: 404 }
      );
    }

    const snapshot = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      purchase_orders: RawOpPo[];
      nota_pesanan: RawNotaPesanan[];
    };

    const [{ data: sppgRows }, { data: periodRows }] = await Promise.all([
      supabase.from("sppg_data").select("*").limit(1),
      supabase.from("mbg_periods").select("id, name, start_date, end_date"),
    ]);

    const sppg = sppgRows?.[0] || null;
    const sppgId: string | null = sppg?.id || null;
    const sppgNama = sppg?.nama_sppg || "Lombok Timur Sikur Sikur 2";
    const idSppg = "W6Q4BIYZ";
    const namaYayasan = "YAYASAN GERAKAN ARAH BERSAMA";
    const alamatSppg = "Jl. Haji Sinarah Ibrahim, Sikur, Kecamatan Sikur, Kabupaten Lombok Timur, NTB 83662";
    const namaPenandatangan = "Zulpakarudin, S.H";

    const periodByName = new Map<string, string>();
    for (const p of periodRows || []) {
      periodByName.set(String(p.name || "").toLowerCase().trim(), p.id);
    }

    const rowsToInsert: Record<string, unknown>[] = [];

    // 1. Nota Pesanan Bahan Baku (85 docs)
    for (const np of snapshot.nota_pesanan || []) {
      const tgl = (np.menu_date || "").slice(0, 10);
      const sch = np.schedule || null;
      const monthNum = sch?.nomor_bulan || parseInt(tgl.slice(5, 7) || "1", 10);
      const yearNum = sch?.nomor_tahun || parseInt(tgl.slice(0, 4) || "2026", 10);
      const roman = ROMAN_MONTHS[monthNum] || "I";
      let nomorPo = "";
      if (sch?.nomor_urut) {
        nomorPo = sch.nomor_urut.includes("NP-BGN")
          ? sch.nomor_urut
          : `${sch.nomor_urut}/NP-BGN/SPPG/${roman}/${yearNum}`;
      } else {
        nomorPo = `PO/BBN/${tgl.replace(/-/g, "")}`;
      }

      const items = (np.items || []).map((it, idx) => {
        const qty = Number(it.qty || 0);
        const harga = Number(it.harga_satuan || 0);
        return {
          no: idx + 1,
          tanggal: fmtDdMmYyyy(it.date || tgl),
          uraian: String(it.nama_barang || "-").trim(),
          banyaknya: qty,
          satuan: String(it.satuan || "PCS").trim(),
          harga_satuan: harga,
          jumlah: Math.round(qty * harga),
        };
      });

      const total = items.reduce((s, it) => s + it.jumlah, 0);
      const periodUuid = periodByName.get(String(np.period_name || "").toLowerCase().trim()) || null;
      const tglKirim = sch?.tanggal_kirim || tgl;

      rowsToInsert.push({
        nomor_po: nomorPo,
        sppg_id: sppgId,
        period_id: periodUuid,
        menu_id: null,
        sppg_nama: sppgNama,
        id_sppg: idSppg,
        nama_yayasan: namaYayasan,
        alamat_sppg: alamatSppg,
        kepada: String(np.supplier_nama || "Ud Bintang Rinjani").trim(),
        alamat_tujuan: "Ditempat",
        waktu_drop: fmtDrop(tglKirim, sch?.waktu_kirim || "16:00"),
        tanggal_po: tgl,
        items,
        total,
        kota_tanggal: `Lombok Timur, ${fmtIndo(tgl)}`,
        jabatan_penandatangan: "Perwakilan Yayasan/Pemilik Fasilitas",
        nama_penandatangan: namaPenandatangan,
        status: np.is_received ? "RECEIVED" : "ORDERED",
        catatan: `[DO-BB:${np.note_id || tgl}] Nota Pesanan Bahan Baku (${np.period_name || ""})`,
      });
    }

    // 2. Operational POs (78 docs)
    for (const op of snapshot.purchase_orders || []) {
      const tgl = String(op.tanggal || "").slice(0, 10);
      const nomorPo = String(op.nomor_bukti || "").trim() || `PO/OPS/${op.id}`;
      const items = (op.items || []).map((it, idx) => {
        const qty = Number(it.qty || 0);
        const harga = Number(it.harga_satuan || 0);
        const jumlah = Number(it.subtotal || Math.round(qty * harga));
        return {
          no: idx + 1,
          tanggal: fmtDdMmYyyy(it.tanggal || tgl),
          uraian: String(it.barang?.nama_barang || "-").trim(),
          banyaknya: qty,
          satuan: String(it.barang?.satuan || "PCS").trim(),
          harga_satuan: harga,
          jumlah,
        };
      });

      const computedTotal = items.reduce((s, it) => s + it.jumlah, 0);
      const total = Number(op.total_nominal || computedTotal);
      const periodUuid = periodByName.get(String(op.period_name || "").toLowerCase().trim()) || null;
      const status = op.is_received
        ? "RECEIVED"
        : op.is_consolidated || op.status === "consolidated"
        ? "ORDERED"
        : "DRAFT";
      const jenisLabel = op.tipe_operasional === "jasa" ? "Jasa Operasional" : "Barang Operasional";

      rowsToInsert.push({
        nomor_po: nomorPo,
        sppg_id: sppgId,
        period_id: periodUuid,
        menu_id: null,
        sppg_nama: sppgNama,
        id_sppg: idSppg,
        nama_yayasan: namaYayasan,
        alamat_sppg: alamatSppg,
        kepada: String(op.supplier?.nama || "Ud Bintang Rinjani").trim(),
        alamat_tujuan: String(op.supplier?.alamat || "Ditempat").trim() || "Ditempat",
        waktu_drop: fmtDrop(tgl, op.waktu_kirim || "16:00"),
        tanggal_po: tgl,
        items,
        total,
        kota_tanggal: `Lombok Timur, ${fmtIndo(tgl)}`,
        jabatan_penandatangan: "Perwakilan Yayasan/Pemilik Fasilitas",
        nama_penandatangan: namaPenandatangan,
        status,
        catatan: `[DO-OP:${op.id}] Belanja ${jenisLabel} (${op.period_name || ""})${op.keterangan ? ` — ${op.keterangan}` : ""}`,
      });
    }

    if (overwrite) {
      const { error: delErr } = await supabase
        .from("mbg_purchase_orders")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000");
      if (delErr) throw delErr;
    }

    let inserted = 0;
    const CHUNK = 50;
    for (let i = 0; i < rowsToInsert.length; i += CHUNK) {
      const chunk = rowsToInsert.slice(i, i + CHUNK);
      let { error } = await supabase.from("mbg_purchase_orders").insert(chunk);
      if (error && (error.code === "PGRST204" || error.message?.includes("period_id"))) {
        const stripped = chunk.map((r) => {
          const copy = { ...r };
          delete copy.period_id;
          return copy;
        });
        const retry = await supabase.from("mbg_purchase_orders").insert(stripped);
        error = retry.error;
      }
      if (error) throw error;
      inserted += chunk.length;
    }

    return NextResponse.json({
      status: "success",
      message: `${inserted} Purchase Order dari Dapur Online berhasil diimpor (${snapshot.nota_pesanan.length} Bahan Baku + ${snapshot.purchase_orders.length} Operasional).`,
      summary: {
        inserted,
        notaPesanan: snapshot.nota_pesanan.length,
        operasionalPo: snapshot.purchase_orders.length,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mengimpor PO Dapur Online.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
