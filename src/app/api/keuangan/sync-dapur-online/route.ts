import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

interface RawBalance {
  period_id: number;
  buku_kas_umum: number;
  kas_tunai: number;
  kas_bank: number;
  dana_bantuan: number;
  diajukan_bahan_baku?: number;
  diajukan_operasional?: number;
  diajukan_sewa?: number;
  period_name?: string;
  period_start?: string;
  period_end?: string;
}

interface RawTransaction {
  id: number;
  period_id: number;
  tanggal: string;
  nomor_bukti?: string;
  keterangan?: string;
  debet?: number;
  kredit?: number;
  kas_bank?: string;
  buku_pembantu?: string;
  referensi_id?: string;
  period_name?: string;
}

interface RawLpdh {
  date_str: string;
  nomor_lpdh?: string;
  belanja_bahan?: number;
  biaya_ops?: number;
  insentif?: number;
  status?: string;
}

interface RawPayroll {
  nama_relawan: string;
  jabatan: string;
  hari_hadir: number;
  tarif_harian: number;
  total_insentif: number;
  status: string;
}

function mapBukuPembantu(raw?: string): string {
  const s = (raw || "").toLowerCase();
  if (s.includes("bahan")) return "bp_bahan";
  if (s.includes("operasional")) return "bp_operasional";
  if (s.includes("fasilitas") || s.includes("sewa")) return "bp_fasilitas";
  if (s.includes("bantuan")) return "banper";
  if (s.includes("pajak")) return "bp_pajak";
  if (s.includes("mutasi")) return "mutasi_kas";
  return "bp_operasional";
}

function mapKasAkun(raw?: string): "bp_bank" | "bp_petty" {
  const s = (raw || "").toLowerCase();
  if (s.includes("petty") || s.includes("tunai") || s.includes("cash in hand")) return "bp_petty";
  return "bp_bank";
}

function extractVendorFromKet(ket: string): string {
  const m = ket.match(/\(([^()]+(?:\([^()]+\))?)\)\s*$/);
  if (m?.[1]) return m[1].trim();
  return "";
}

export async function POST() {
  try {
    const filePath = path.join(process.cwd(), "src", "data", "dapur_online_finance.json");
    if (!fs.existsSync(filePath)) {
      return NextResponse.json(
        { status: "error", message: "Snapshot keuangan Dapur Online tidak ditemukan." },
        { status: 404 }
      );
    }

    const snapshot = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
      balances: RawBalance[];
      transactions: RawTransaction[];
      lpdh_filled: RawLpdh[];
      payroll_validated: RawPayroll[];
    };

    const { data: sppgRows } = await supabase.from("sppg_data").select("id").limit(1);
    const sppgId: string | null = sppgRows?.[0]?.id || null;

    // 1. Save ALL 16 per-period balances to system_settings AND upsert latest period to mbg_finance_balances
    const periodBalancesMap: Record<
      string,
      {
        bku: number;
        petty: number;
        bank: number;
        banper: number;
        diajukan_bahan_baku: number;
        diajukan_operasional: number;
        diajukan_sewa: number;
        period_name: string;
      }
    > = {};

    const sortedBalances = [...(snapshot.balances || [])].sort(
      (a, b) => (a.period_start || "").localeCompare(b.period_start || "")
    );

    for (const b of sortedBalances) {
      if (!b.period_start || !b.period_end) continue;
      const key = `${b.period_start.slice(0, 10)}|${b.period_end.slice(0, 10)}`;
      periodBalancesMap[key] = {
        bku: Number(b.buku_kas_umum || 0),
        petty: Number(b.kas_tunai || 0),
        bank: Number(b.kas_bank || 0),
        banper: Number(b.dana_bantuan || 0),
        diajukan_bahan_baku: Number(b.diajukan_bahan_baku || 0),
        diajukan_operasional: Number(b.diajukan_operasional || 0),
        diajukan_sewa: Number(b.diajukan_sewa || 0),
        period_name: b.period_name || key,
      };
    }

    await supabase.from("system_settings").upsert(
      {
        key: "keuangan_period_balances",
        value: JSON.stringify(periodBalancesMap),
      },
      { onConflict: "key" }
    );

    const latestBal = sortedBalances[sortedBalances.length - 1];
    let balancesSynced = 0;
    if (latestBal) {
      const latestEntries = [
        { akun: "bku", saldo_awal: Number(latestBal.buku_kas_umum || 0), keterangan: `Dapur Online (${latestBal.period_name || ""})` },
        { akun: "petty", saldo_awal: Number(latestBal.kas_tunai || 0), keterangan: `Dapur Online (${latestBal.period_name || ""})` },
        { akun: "bank", saldo_awal: Number(latestBal.kas_bank || 0), keterangan: `Dapur Online (${latestBal.period_name || ""})` },
        { akun: "banper", saldo_awal: Number(latestBal.dana_bantuan || 0), keterangan: `Dapur Online (${latestBal.period_name || ""})` },
      ];

      for (const entry of latestEntries) {
        const { data: ex } = await supabase
          .from("mbg_finance_balances")
          .select("id")
          .eq("akun", entry.akun)
          .maybeSingle();

        if (ex) {
          await supabase
            .from("mbg_finance_balances")
            .update({ saldo_awal: entry.saldo_awal, keterangan: entry.keterangan })
            .eq("id", ex.id);
        } else {
          await supabase.from("mbg_finance_balances").insert({
            sppg_id: sppgId,
            akun: entry.akun,
            saldo_awal: entry.saldo_awal,
            keterangan: entry.keterangan,
          });
        }
        balancesSynced++;
      }
    }

    // 2. Import ALL 355 transactions (deduplicated by [DO:{id}] marker in catatan)
    const { data: existingTrx } = await supabase
      .from("mbg_finance_transactions")
      .select("id, catatan");

    const existingDoIds = new Set<string>();
    for (const row of existingTrx || []) {
      const m = String(row.catatan || "").match(/\[DO:(\d+)\]/);
      if (m?.[1]) existingDoIds.add(m[1]);
    }

    const trxToInsert = [];
    for (const t of snapshot.transactions || []) {
      if (existingDoIds.has(String(t.id))) continue;
      const debet = Number(t.debet || 0);
      const kredit = Number(t.kredit || 0);
      const tipe: "MASUK" | "KELUAR" = debet > 0 ? "MASUK" : "KELUAR";
      const nominal = debet > 0 ? debet : kredit;
      if (nominal <= 0) continue;

      const kasAkun = mapKasAkun(t.kas_bank);
      const bukuPembantu = mapBukuPembantu(t.buku_pembantu);
      const uraian = (t.keterangan || "").trim() || `Transaksi Dapur Online #${t.id}`;
      const penerima = extractVendorFromKet(uraian);
      const catatan = `[DO:${t.id}] [KAS:${kasAkun}]`;

      trxToInsert.push({
        sppg_id: sppgId,
        tanggal: String(t.tanggal || "").slice(0, 10),
        nomor_bukti: String(t.nomor_bukti || "").trim(),
        buku_pembantu: bukuPembantu,
        tipe,
        uraian,
        penerima_dana: penerima,
        nominal,
        catatan,
      });
    }

    let trxInserted = 0;
    const CHUNK = 100;
    for (let i = 0; i < trxToInsert.length; i += CHUNK) {
      const chunk = trxToInsert.slice(i, i + CHUNK);
      const { error } = await supabase.from("mbg_finance_transactions").insert(chunk);
      if (error) throw error;
      trxInserted += chunk.length;
    }

    // 3. Import filled LPDH records (deduplicated by tanggal)
    const { data: existingLpdh } = await supabase.from("mbg_lpdh_days").select("tanggal");
    const lpdhDates = new Set((existingLpdh || []).map((r) => String(r.tanggal || "").slice(0, 10)));
    let lpdhInserted = 0;

    for (const l of snapshot.lpdh_filled || []) {
      const tgl = String(l.date_str || "").slice(0, 10);
      if (!tgl || lpdhDates.has(tgl)) continue;
      const { error } = await supabase.from("mbg_lpdh_days").insert({
        sppg_id: sppgId,
        tanggal: tgl,
        total_bahan: Number(l.belanja_bahan || 0),
        total_operasional: Number(l.biaya_ops || 0),
        total_relawan: Number(l.insentif || 0),
        status: l.status === "valid" ? "Tervalidasi" : "Draft",
        catatan: l.nomor_lpdh ? `Dapur Online (${l.nomor_lpdh})` : "Dapur Online",
      });
      if (!error) {
        lpdhDates.add(tgl);
        lpdhInserted++;
      }
    }

    // 4. Import 46 validated Payroll slips (deduplicated by nama_relawan + total_insentif)
    const { data: existingPayroll } = await supabase
      .from("mbg_payroll_slips")
      .select("nama_relawan, total_insentif");
    const payKeys = new Set(
      (existingPayroll || []).map(
        (r) => `${String(r.nama_relawan || "").toLowerCase().trim()}|${Number(r.total_insentif || 0)}`
      )
    );

    const payrollToInsert = [];
    for (const p of snapshot.payroll_validated || []) {
      const k = `${String(p.nama_relawan || "").toLowerCase().trim()}|${Number(p.total_insentif || 0)}`;
      if (!p.nama_relawan || payKeys.has(k)) continue;
      payKeys.add(k);
      payrollToInsert.push({
        sppg_id: sppgId,
        user_id: null,
        nama_relawan: p.nama_relawan,
        jabatan: p.jabatan || "Relawan",
        hari_hadir: Number(p.hari_hadir || 0),
        tarif_harian: Number(p.tarif_harian || 0),
        total_insentif: Number(p.total_insentif || 0),
        status: p.status || "Dibayar",
      });
    }

    let payrollInserted = 0;
    if (payrollToInsert.length > 0) {
      const { error } = await supabase.from("mbg_payroll_slips").insert(payrollToInsert);
      if (error) throw error;
      payrollInserted = payrollToInsert.length;
    }

    return NextResponse.json({
      status: "success",
      message: `Impor keuangan Dapur Online selesai: ${Object.keys(periodBalancesMap).length} periode saldo awal, +${trxInserted} transaksi, +${lpdhInserted} LPDH, +${payrollInserted} slip relawan.`,
      summary: {
        periodBalances: Object.keys(periodBalancesMap).length,
        balancesSynced,
        trxInserted,
        trxSkipped: (snapshot.transactions || []).length - trxInserted,
        lpdhInserted,
        payrollInserted,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal mengimpor data keuangan Dapur Online.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}
