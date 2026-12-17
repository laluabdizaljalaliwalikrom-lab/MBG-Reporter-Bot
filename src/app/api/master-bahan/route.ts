import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface BahanBakuItem {
  id: number;
  kode: string;
  nama: string;
  satuan: string;
  kelompok: string;
  sub_kelompok: string;
  kategori_aksis: string;
  bdd: number;
  berat_standar: number;
  energi: number;
  protein: number;
  lemak: number;
  karbohidrat: number;
  serat: number;
  sumber: string;
}

interface BarangOperasionalItem {
  id: number;
  tipe_item: string;
  kategori: string;
  kode: string;
  nama_barang: string;
  satuan: string;
  harga_satuan?: number;
  is_track_stock?: boolean;
}

// In-memory cache
let cachedBahanBaku: BahanBakuItem[] | null = null;
let cachedOperasional: BarangOperasionalItem[] | null = null;

function loadBahanBaku(): BahanBakuItem[] {
  if (cachedBahanBaku) return cachedBahanBaku;
  try {
    const filePath = path.join(process.cwd(), "src", "data", "master_bahan_baku.json");
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      cachedBahanBaku = JSON.parse(data);
      return cachedBahanBaku || [];
    }
  } catch (err) {
    console.error("Gagal memuat master_bahan_baku.json:", err);
  }
  return [];
}

function loadOperasional(): BarangOperasionalItem[] {
  if (cachedOperasional) return cachedOperasional;
  try {
    const filePath = path.join(process.cwd(), "src", "data", "master_barang_operasional.json");
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      cachedOperasional = JSON.parse(data);
      return cachedOperasional || [];
    }
  } catch (err) {
    console.error("Gagal memuat master_barang_operasional.json:", err);
  }
  return [];
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const type = searchParams.get("type") || "bahan_baku"; // "bahan_baku" | "operasional" | "all"
  const kelompok = (searchParams.get("kelompok") || "").trim().toLowerCase();
  const subKelompok = (searchParams.get("sub_kelompok") || "").trim().toLowerCase();
  const kategori = (searchParams.get("kategori") || "").trim().toLowerCase();
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const rawLimit = Number(searchParams.get("limit") || 25);
  const limit = Math.min(Math.max(1, rawLimit), 500);

  if (type === "operasional") {
    const allOps = loadOperasional();
    const kategoriList = Array.from(
      new Set(allOps.map((i) => i.kategori).filter(Boolean))
    ).sort();

    const filtered = allOps.filter((item) => {
      if (kategori && (item.kategori || "").toLowerCase() !== kategori) return false;
      if (!q) return true;
      return (
        item.nama_barang.toLowerCase().includes(q) ||
        item.kode.toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q)
      );
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    return NextResponse.json({
      status: "success",
      data: filtered.slice(offset, offset + limit),
      total,
      page,
      totalPages,
      filters: { kategoriList },
    });
  }

  // Default: bahan_baku
  const allBahan = loadBahanBaku();
  const kelompokList = Array.from(
    new Set(allBahan.map((i) => i.kelompok).filter(Boolean))
  ).sort();
  const subKelompokList = Array.from(
    new Set(
      allBahan
        .filter((i) => !kelompok || (i.kelompok || "").toLowerCase() === kelompok)
        .map((i) => i.sub_kelompok)
        .filter(Boolean)
    )
  ).sort();

  const filtered = allBahan.filter((item) => {
    if (kelompok && (item.kelompok || "").toLowerCase() !== kelompok) return false;
    if (subKelompok && (item.sub_kelompok || "").toLowerCase() !== subKelompok) return false;
    if (!q) return true;
    return (
      item.nama.toLowerCase().includes(q) ||
      item.kode.toLowerCase().includes(q) ||
      item.kelompok.toLowerCase().includes(q) ||
      (item.sub_kelompok && item.sub_kelompok.toLowerCase().includes(q))
    );
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const offset = (page - 1) * limit;

  return NextResponse.json({
    status: "success",
    data: filtered.slice(offset, offset + limit),
    total,
    page,
    totalPages,
    filters: { kelompokList, subKelompokList },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { komposisi, total_porsi } = body;
    if (!Array.isArray(komposisi)) {
      return NextResponse.json({ status: "error", message: "Komposisi tidak valid" }, { status: 400 });
    }

    const allBahan = loadBahanBaku();
    const mapByName = new Map<string, BahanBakuItem>();
    for (const b of allBahan) {
      mapByName.set(b.nama.toLowerCase().trim(), b);
    }

    let energi = 0;
    let protein = 0;
    let lemak = 0;
    let karbohidrat = 0;
    let serat = 0;

    const pCount = Number(total_porsi) || 1;

    for (const ing of komposisi) {
      const nama = (ing.bahan || "").toLowerCase().trim();
      if (!nama) continue;
      
      let gram = Number(ing.jumlah_per_porsi || 0);
      if (gram <= 0 && ing.jumlah_total && Number(ing.jumlah_total) > 0) {
        const tot = Number(ing.jumlah_total);
        const unit = String(ing.satuan || "kg").toLowerCase();
        if (unit === "kg" || unit === "liter" || unit === "l") {
          gram = (tot * 1000) / pCount;
        } else {
          gram = tot / pCount;
        }
      }
      if (gram <= 0) continue;

      // Find exact or closest match in master
      let master = mapByName.get(nama);
      if (!master) {
        master = allBahan.find((b) => nama.includes(b.nama.toLowerCase()) || b.nama.toLowerCase().includes(nama));
      }

      if (master) {
        const beratStd = master.berat_standar > 0 ? master.berat_standar : 100;
        const bddFactor = (master.bdd > 0 ? master.bdd : 100) / 100;
        const ratio = (gram / beratStd) * bddFactor;

        energi += (master.energi || 0) * ratio;
        protein += (master.protein || 0) * ratio;
        lemak += (master.lemak || 0) * ratio;
        karbohidrat += (master.karbohidrat || 0) * ratio;
        serat += (master.serat || 0) * ratio;
      }
    }

    return NextResponse.json({
      status: "success",
      data: {
        energi: Math.round(energi),
        protein: Math.round(protein * 10) / 10,
        lemak: Math.round(lemak * 10) / 10,
        karbohidrat: Math.round(karbohidrat * 10) / 10,
        serat: Math.round(serat * 10) / 10,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
