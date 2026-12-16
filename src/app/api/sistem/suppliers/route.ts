import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export interface SupplierItem {
  id: string;
  nama: string;
  telepon: string;
  alamat: string;
  catatan: string;
}

const SETTINGS_KEY = "mbg_suppliers";

const DEFAULT_SUPPLIERS: SupplierItem[] = [
  {
    id: "sup-1",
    nama: "Ud Bintang Rinjani",
    telepon: "",
    alamat: "Sikur, Lombok Timur",
    catatan: "Supplier utama bahan baku Dapur Online",
  },
];

async function loadSuppliers(): Promise<SupplierItem[]> {
  const { data } = await supabase
    .from("system_settings")
    .select("value")
    .eq("key", SETTINGS_KEY)
    .maybeSingle();

  if (!data?.value) {
    return DEFAULT_SUPPLIERS;
  }
  try {
    const parsed = JSON.parse(String(data.value)) as SupplierItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SUPPLIERS;
  } catch {
    return DEFAULT_SUPPLIERS;
  }
}

async function saveSuppliers(list: SupplierItem[]) {
  const { error } = await supabase
    .from("system_settings")
    .upsert({ key: SETTINGS_KEY, value: JSON.stringify(list) }, { onConflict: "key" });
  if (error) throw error;
}

export async function GET() {
  try {
    const list = await loadSuppliers();
    return NextResponse.json({ status: "success", data: list });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memuat daftar supplier.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<SupplierItem>;
    const nama = String(body.nama || "").trim();
    if (!nama) {
      return NextResponse.json({ status: "error", message: "Nama supplier wajib diisi." }, { status: 400 });
    }

    const list = await loadSuppliers();
    if (list.some((s) => s.nama.toLowerCase() === nama.toLowerCase())) {
      return NextResponse.json({ status: "error", message: "Supplier dengan nama ini sudah ada." }, { status: 400 });
    }

    const newItem: SupplierItem = {
      id: `sup-${Date.now()}`,
      nama,
      telepon: String(body.telepon || "").trim(),
      alamat: String(body.alamat || "").trim(),
      catatan: String(body.catatan || "").trim(),
    };

    const next = [...list, newItem].sort((a, b) => a.nama.localeCompare(b.nama));
    await saveSuppliers(next);
    return NextResponse.json({ status: "success", data: newItem });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menambahkan supplier.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Partial<SupplierItem>;
    const id = String(body.id || "").trim();
    const nama = String(body.nama || "").trim();
    if (!id || !nama) {
      return NextResponse.json({ status: "error", message: "ID dan nama supplier wajib diisi." }, { status: 400 });
    }

    const list = await loadSuppliers();
    const next = list.map((s) =>
      s.id === id
        ? {
            ...s,
            nama,
            telepon: String(body.telepon || "").trim(),
            alamat: String(body.alamat || "").trim(),
            catatan: String(body.catatan || "").trim(),
          }
        : s
    );
    await saveSuppliers(next);
    return NextResponse.json({ status: "success", data: next.find((s) => s.id === id) });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memperbarui supplier.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ status: "error", message: "ID supplier wajib disertakan." }, { status: 400 });
    }

    const list = await loadSuppliers();
    const next = list.filter((s) => s.id !== id);
    await saveSuppliers(next);
    return NextResponse.json({ status: "success", message: "Supplier berhasil dihapus." });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal menghapus supplier.";
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}
