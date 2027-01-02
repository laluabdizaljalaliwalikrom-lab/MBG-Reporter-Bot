import crypto from "crypto";
import { supabase } from "@/lib/supabase";
import type { SessionUser } from "@/lib/auth";
import type { GeminiFunctionDeclaration } from "@/lib/gemini-server";
import {
  MODULE_PERMISSIONS,
  canAccessTab,
  hasModulePermission,
  type ModulePermission,
} from "@/lib/rbac";
import type { DashboardTab } from "@/types/dashboard";
import {
  computeBpkSummary,
  encodeTrxCatatan,
  filterTransactionsByPeriod,
  getBukuPembantuLabel,
  resolveEffectivePeriodBalances,
  type BalanceRow,
  type PeriodBalanceMapEntry,
  type PeriodRangeLike,
  type TransactionRow,
} from "@/components/features/keuangan/finance-utils";

export type CopilotClientAction =
  | { type: "NAVIGATE_TAB"; tab: DashboardTab; label: string }
  | { type: "SWITCH_PERIOD"; periodId: string; periodName: string }
  | { type: "REFRESH_CACHE"; prefixes: string[] };

export type WriteActionName =
  | "propose_keuangan_transaction"
  | "propose_penerima_daily_adjust"
  | "propose_menu_holiday"
  | "propose_stok_opname";

export interface CopilotPendingAction {
  token: string;
  actionName: WriteActionName;
  title: string;
  summary: string;
  moduleLabel: string;
  details: Array<{ label: string; value: string }>;
}

export interface CopilotActivePeriod {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
}

export interface CopilotContext {
  session: SessionUser;
  activeTab: DashboardTab;
  activePeriod: CopilotActivePeriod | null;
  today: string;
}

interface SignedActionPayload {
  uid: string;
  actionName: WriteActionName;
  params: Record<string, unknown>;
  exp: number;
}

interface ToolDefinition {
  name: string;
  label: string;
  requiredPermission: Exclude<ModulePermission, "*"> | null;
  declaration: GeminiFunctionDeclaration;
}

const TAB_LABELS: Record<DashboardTab, string> = {
  dashboard: "Dashboard Utama",
  laporan: "Input Laporan Harian",
  mingguan: "Laporan Mingguan",
  riwayat: "Riwayat Laporan",
  menu: "Menu Planner (AI)",
  po: "Preorder Bahan (PO)",
  operasional: "Operasional Dapur",
  stok: "Manajemen Stok",
  stiker: "Cetak Stiker Ompreng",
  penerima: "Penerima Manfaat",
  absensi: "Absensi & Ompreng",
  keuangan: "Keuangan BPK & LPDH",
  rekap: "Rekap Distribusi",
  sppg: "Data SPPG",
  sistem: "Manajemen Sistem",
  pengaturan: "Pengaturan Sistem & AI",
  profil: "Profil Saya",
};

function getActionSecret(): string {
  const base =
    process.env.AUTH_SECRET ||
    process.env.SUPABASE_ANON_KEY ||
    "mbg-bgn-fallback-session-secret-2026";
  return `${base}:copilot-action`;
}

export function signPendingActionToken(
  userId: string,
  actionName: WriteActionName,
  params: Record<string, unknown>,
  ttlMs: number = 1000 * 60 * 5
): string {
  const payload: SignedActionPayload = {
    uid: userId,
    actionName,
    params,
    exp: Date.now() + ttlMs,
  };
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getActionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifyPendingActionToken(
  token: string,
  expectedUserId: string
): SignedActionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getActionSecret())
    .update(data)
    .digest("base64url");

  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as SignedActionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.uid !== expectedUserId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function fmtRp(n: number): string {
  return `Rp${Math.round(Number(n) || 0).toLocaleString("id-ID")}`;
}

const ALL_TOOLS: ToolDefinition[] = [
  // ─── KONTROL APLIKASI ────────────────────────────────────────────────
  {
    name: "navigate_to_menu",
    label: "Membuka menu aplikasi",
    requiredPermission: null,
    declaration: {
      name: "navigate_to_menu",
      description:
        "Buka atau arahkan layar pengguna ke salah satu menu/tab di aplikasi MyGizi. Hanya tab yang diizinkan oleh hak akses user yang akan dibuka.",
      parameters: {
        type: "object",
        properties: {
          tab: {
            type: "string",
            enum: [
              "dashboard",
              "laporan",
              "mingguan",
              "riwayat",
              "menu",
              "po",
              "operasional",
              "stok",
              "stiker",
              "penerima",
              "absensi",
              "keuangan",
              "rekap",
              "sistem",
              "pengaturan",
              "profil",
            ],
            description: "ID tab tujuan di Dashboard MyGizi.",
          },
        },
        required: ["tab"],
      },
    },
  },
  {
    name: "switch_active_period",
    label: "Mengganti periode operasional",
    requiredPermission: null,
    declaration: {
      name: "switch_active_period",
      description:
        "Ganti periode operasional aktif di topbar berdasarkan nama periode atau tanggal.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Kata kunci nama periode atau bulan (mis. 'Maret', 'Periode 5', atau '2026-03-10').",
          },
        },
        required: ["query"],
      },
    },
  },
  {
    name: "get_my_permissions",
    label: "Memeriksa hak akses akun",
    requiredPermission: null,
    declaration: {
      name: "get_my_permissions",
      description:
        "Ambil daftar modul dan menu yang dapat diakses oleh pengguna yang sedang login.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },

  // ─── ANALISIS DATA (READ-ONLY) ───────────────────────────────────────
  {
    name: "get_dashboard_summary",
    label: "Membaca ringkasan laporan & distribusi",
    requiredPermission: "dashboard",
    declaration: {
      name: "get_dashboard_summary",
      description:
        "Ambil ringkasan laporan distribusi harian pada periode aktif (jumlah hari lapor, total porsi besar, kecil, B3, dan 5 laporan terbaru).",
      parameters: {
        type: "object",
        properties: {
          start_date: { type: "string", description: "Opsional YYYY-MM-DD (default awal periode aktif)." },
          end_date: { type: "string", description: "Opsional YYYY-MM-DD (default akhir periode aktif)." },
        },
      },
    },
  },
  {
    name: "get_keuangan_summary",
    label: "Menganalisis Keuangan BPK & BKU",
    requiredPermission: "keuangan",
    declaration: {
      name: "get_keuangan_summary",
      description:
        "Hitung ringkasan keuangan standar BPK periode aktif secara akurat: Saldo Awal & Akhir BKU, Kas di Bank, Petty Cash, Dana Banper, total penerimaan, realisasi per pos (Bahan Baku, Operasional, Fasilitas, Pajak), dan transaksi terbesar.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    name: "get_stok_summary",
    label: "Memeriksa saldo stok gudang",
    requiredPermission: "stok",
    declaration: {
      name: "get_stok_summary",
      description:
        "Cek saldo stok gudang bahan baku & operasional. Dapat memfilter stok menipis/habis atau mencari bahan tertentu.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Opsional nama bahan yang dicari (mis. 'beras', 'telur')." },
          only_low: {
            type: "boolean",
            description: "Jika true, tampilkan bahan dengan saldo <= threshold.",
          },
          threshold: {
            type: "number",
            description: "Batas ambang stok menipis (default 5).",
          },
        },
      },
    },
  },
  {
    name: "get_penerima_harian",
    label: "Memeriksa penerima manfaat harian",
    requiredPermission: "penerima",
    declaration: {
      name: "get_penerima_harian",
      description:
        "Ambil data penerima manfaat dinamis pada tanggal tertentu: total porsi Besar, Kecil, Balita, Bumil, Busui, Guru, jumlah unit aktif, unit yang sedang libur, serta daftar unit.",
      parameters: {
        type: "object",
        properties: {
          tanggal: { type: "string", description: "Tanggal YYYY-MM-DD (default hari ini)." },
          search: { type: "string", description: "Opsional filter nama sekolah/posyandu." },
        },
      },
    },
  },
  {
    name: "get_po_summary",
    label: "Menganalisis Purchase Order (PO)",
    requiredPermission: "po",
    declaration: {
      name: "get_po_summary",
      description:
        "Ambil ringkasan Purchase Order (PO) pada periode aktif: jumlah PO, total nilai Bahan Baku vs Operasional, dan daftar PO terbaru.",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Jumlah PO terbaru yang ditampilkan (default 10)." },
        },
      },
    },
  },
  {
    name: "get_operasional_summary",
    label: "Memeriksa operasional dapur",
    requiredPermission: "operasional",
    declaration: {
      name: "get_operasional_summary",
      description:
        "Ambil ringkasan operasional dapur (LPBP, uji organoleptik, logbook harian) pada periode aktif.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    name: "get_absensi_summary",
    label: "Memeriksa absensi relawan & ompreng",
    requiredPermission: "absensi",
    declaration: {
      name: "get_absensi_summary",
      description:
        "Ambil ringkasan absensi relawan dan distribusi/pengembalian ompreng pada tanggal tertentu atau periode aktif.",
      parameters: {
        type: "object",
        properties: {
          tanggal: { type: "string", description: "Opsional YYYY-MM-DD." },
        },
      },
    },
  },

  // ─── AKSI MUTASI (HUMAN-IN-THE-LOOP CONFIRMATION) ────────────────────
  {
    name: "propose_keuangan_transaction",
    label: "Menyiapkan draf transaksi keuangan",
    requiredPermission: "keuangan",
    declaration: {
      name: "propose_keuangan_transaction",
      description:
        "Siapkan pratinjau pencatatan transaksi keuangan baru (Pengeluaran, Penerimaan, atau Mutasi Kas BPK) untuk dikonfirmasi oleh pengguna sebelum disimpan ke database.",
      parameters: {
        type: "object",
        properties: {
          tanggal: { type: "string", description: "Tanggal transaksi YYYY-MM-DD (default hari ini)." },
          tipe: {
            type: "string",
            enum: ["KELUAR", "MASUK"],
            description: "KELUAR untuk pengeluaran, MASUK untuk penerimaan dana.",
          },
          buku_pembantu: {
            type: "string",
            enum: [
              "bp_bahan",
              "bp_operasional",
              "bp_fasilitas",
              "bp_pajak",
              "bp_lainnya",
              "banper",
              "mutasi_kas",
            ],
            description: "Jenis pos buku pembantu BPK.",
          },
          kas_akun: {
            type: "string",
            enum: ["bp_bank", "bp_petty"],
            description: "Sumber/tujuan kas: bp_bank (Kas di Bank) atau bp_petty (Petty Cash).",
          },
          nominal: { type: "number", description: "Nominal transaksi dalam Rupiah (angka positif)." },
          uraian: { type: "string", description: "Uraian singkat transaksi." },
          penerima_dana: { type: "string", description: "Opsional nama supplier/penerima dana." },
          catatan: { type: "string", description: "Opsional catatan tambahan." },
        },
        required: ["tipe", "buku_pembantu", "kas_akun", "nominal", "uraian"],
      },
    },
  },
  {
    name: "propose_penerima_daily_adjust",
    label: "Menyiapkan perubahan penerima harian",
    requiredPermission: "penerima",
    declaration: {
      name: "propose_penerima_daily_adjust",
      description:
        "Siapkan pratinjau penyesuaian penerima manfaat harian (menandai sekolah/posyandu libur atau mengubah jumlah porsi pada tanggal tertentu) untuk dikonfirmasi pengguna.",
      parameters: {
        type: "object",
        properties: {
          tanggal: { type: "string", description: "Tanggal YYYY-MM-DD." },
          nama_unit: { type: "string", description: "Nama atau kata kunci sekolah/posyandu." },
          is_active: {
            type: "boolean",
            description: "false jika unit libur pada tanggal tersebut, true jika aktif.",
          },
          porsi_kecil: { type: "number", description: "Opsional jumlah porsi kecil baru." },
          porsi_besar: { type: "number", description: "Opsional jumlah porsi besar baru." },
          guru: { type: "number", description: "Opsional jumlah porsi guru baru." },
          balita: { type: "number", description: "Opsional jumlah balita baru." },
          bumil: { type: "number", description: "Opsional jumlah ibu hamil baru." },
          busui: { type: "number", description: "Opsional jumlah ibu menyusui baru." },
          note: { type: "string", description: "Catatan alasan perubahan (mis. 'Libur sekolah')." },
        },
        required: ["tanggal", "nama_unit"],
      },
    },
  },
  {
    name: "propose_menu_holiday",
    label: "Menyiapkan hari libur kalender menu",
    requiredPermission: "menu",
    declaration: {
      name: "propose_menu_holiday",
      description:
        "Siapkan pratinjau penandaan hari libur operasional di Kalender Menu untuk dikonfirmasi pengguna.",
      parameters: {
        type: "object",
        properties: {
          tanggal: { type: "string", description: "Tanggal libur YYYY-MM-DD." },
          keterangan: { type: "string", description: "Keterangan hari libur (mis. 'Hari Kemerdekaan RI')." },
        },
        required: ["tanggal", "keterangan"],
      },
    },
  },
  {
    name: "propose_stok_opname",
    label: "Menyiapkan penyesuaian opname stok",
    requiredPermission: "stok",
    declaration: {
      name: "propose_stok_opname",
      description:
        "Siapkan pratinjau penyesuaian saldo stok opname (ADJUST_OPNAME) untuk suatu bahan agar dikonfirmasi pengguna.",
      parameters: {
        type: "object",
        properties: {
          nama_barang: { type: "string", description: "Nama bahan baku/barang." },
          qty_fisik: { type: "number", description: "Jumlah stok fisik terbaru hasil opname." },
          satuan: { type: "string", description: "Opsional satuan jika barang baru (default kg)." },
          catatan: { type: "string", description: "Alasan/catatan opname." },
        },
        required: ["nama_barang", "qty_fisik"],
      },
    },
  },
];

/** Filter declarations strictly according to the logged-in user's RBAC permissions */
export function getAllowedToolDeclarations(
  session: SessionUser
): GeminiFunctionDeclaration[] {
  return ALL_TOOLS.filter(
    (t) =>
      t.requiredPermission === null ||
      hasModulePermission(session.permissions, t.requiredPermission, session.role_name)
  ).map((t) => t.declaration);
}

export function getToolLabel(toolName: string): string {
  return ALL_TOOLS.find((t) => t.name === toolName)?.label || toolName;
}

export async function executeCopilotTool(
  name: string,
  args: Record<string, unknown>,
  ctx: CopilotContext
): Promise<{
  result: Record<string, unknown>;
  clientAction?: CopilotClientAction;
  pendingAction?: CopilotPendingAction;
}> {
  const def = ALL_TOOLS.find((t) => t.name === name);
  if (!def) {
    return { result: { error: `Tool '${name}' tidak dikenali.` } };
  }

  // Server-side RBAC double-check
  if (
    def.requiredPermission !== null &&
    !hasModulePermission(
      ctx.session.permissions,
      def.requiredPermission,
      ctx.session.role_name
    )
  ) {
    return {
      result: {
        error: `Akses ditolak. Peran '${ctx.session.role_name}' tidak memiliki izin modul '${def.requiredPermission}'.`,
      },
    };
  }

  const startDate = ctx.activePeriod?.start_date?.slice(0, 10) || "";
  const endDate = ctx.activePeriod?.end_date?.slice(0, 10) || "";

  switch (name) {
    case "navigate_to_menu": {
      const tab = String(args.tab || "") as DashboardTab;
      if (!(tab in TAB_LABELS)) {
        return { result: { error: `Menu '${tab}' tidak ditemukan.` } };
      }
      if (!canAccessTab(ctx.session.permissions, tab, ctx.session.role_name)) {
        return {
          result: {
            error: `Anda tidak memiliki izin untuk membuka menu ${TAB_LABELS[tab]} dengan peran ${ctx.session.role_name}.`,
          },
        };
      }
      return {
        result: {
          ok: true,
          opened_tab: tab,
          label: TAB_LABELS[tab],
        },
        clientAction: {
          type: "NAVIGATE_TAB",
          tab,
          label: TAB_LABELS[tab],
        },
      };
    }

    case "switch_active_period": {
      const q = String(args.query || "").trim().toLowerCase();
      const { data: periods } = await supabase
        .from("mbg_periods")
        .select("id, name, start_date, end_date, status")
        .order("start_date", { ascending: false });

      const list = (periods || []) as Array<{
        id: string;
        name: string;
        start_date: string;
        end_date: string;
        status: string;
      }>;

      const matched = list.find(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (q.length === 10 && p.start_date <= q && p.end_date >= q)
      );

      if (!matched) {
        return {
          result: {
            ok: false,
            message: `Periode dengan kata kunci '${q}' tidak ditemukan.`,
            available_periods: list.slice(0, 8).map((p) => ({
              nama: p.name,
              rentang: `${p.start_date} s/d ${p.end_date}`,
              status: p.status,
            })),
          },
        };
      }

      return {
        result: {
          ok: true,
          period_id: matched.id,
          nama_periode: matched.name,
          rentang: `${matched.start_date} s/d ${matched.end_date}`,
        },
        clientAction: {
          type: "SWITCH_PERIOD",
          periodId: matched.id,
          periodName: matched.name,
        },
      };
    }

    case "get_my_permissions": {
      const allowed = MODULE_PERMISSIONS.filter((m) =>
        hasModulePermission(ctx.session.permissions, m.key, ctx.session.role_name)
      ).map((m) => ({ key: m.key, label: m.label, group: m.group }));

      return {
        result: {
          nama: ctx.session.nama_lengkap,
          role: ctx.session.role_name,
          total_modul_diizinkan: allowed.length,
          modul: allowed,
        },
      };
    }

    case "get_dashboard_summary": {
      const s = String(args.start_date || startDate || "");
      const e = String(args.end_date || endDate || "");

      let query = supabase
        .from("mbg_reports")
        .select("id, tanggal, nama_menu, porsi_besar, porsi_kecil, balita, bumil, busui, total_porsi")
        .order("tanggal", { ascending: false })
        .limit(60);

      if (s) query = query.gte("tanggal", s);
      if (e) query = query.lte("tanggal", e);

      const { data, error } = await query;
      if (error) return { result: { error: error.message } };

      const rows = data || [];
      let totalBesar = 0;
      let totalKecil = 0;
      let totalB3 = 0;
      let grandTotal = 0;
      for (const r of rows) {
        totalBesar += Number(r.porsi_besar || 0);
        totalKecil += Number(r.porsi_kecil || 0);
        totalB3 += Number(r.balita || 0) + Number(r.bumil || 0) + Number(r.busui || 0);
        grandTotal += Number(r.total_porsi || 0);
      }

      return {
        result: {
          periode: ctx.activePeriod?.name || "Semua Periode",
          jumlah_laporan: rows.length,
          total_porsi_semua: grandTotal,
          total_porsi_besar: totalBesar,
          total_porsi_kecil: totalKecil,
          total_b3: totalB3,
          laporan_terbaru: rows.slice(0, 5).map((r) => ({
            tanggal: r.tanggal,
            menu: r.nama_menu,
            total_porsi: r.total_porsi,
          })),
        },
      };
    }

    case "get_keuangan_summary": {
      const [balRes, trxRes, pbRes, perRes] = await Promise.all([
        supabase.from("mbg_finance_balances").select("id, akun, saldo_awal, keterangan"),
        supabase
          .from("mbg_finance_transactions")
          .select("id, tanggal, nomor_bukti, buku_pembantu, tipe, uraian, penerima_dana, nominal, catatan")
          .order("tanggal", { ascending: false }),
        supabase
          .from("system_settings")
          .select("value")
          .eq("key", "keuangan_period_balances")
          .maybeSingle(),
        supabase.from("mbg_periods").select("id, start_date, end_date"),
      ]);

      const baseBalances = (balRes.data || []) as BalanceRow[];
      const allTransactions = (trxRes.data || []) as TransactionRow[];
      const allPeriods = (perRes.data || []) as PeriodRangeLike[];

      let periodBalances: Record<string, PeriodBalanceMapEntry> = {};
      try {
        if (pbRes.data?.value) periodBalances = JSON.parse(pbRes.data.value);
      } catch {
        periodBalances = {};
      }

      const effectiveBalances = resolveEffectivePeriodBalances(
        ctx.activePeriod,
        allPeriods,
        baseBalances,
        periodBalances,
        allTransactions
      );

      const periodTrx = filterTransactionsByPeriod(
        allTransactions,
        startDate || null,
        endDate || null
      );

      const bpk = computeBpkSummary(effectiveBalances, periodTrx);
      const topExpenses = [...periodTrx]
        .filter((t) => t.tipe === "KELUAR" && t.buku_pembantu !== "mutasi_kas")
        .sort((a, b) => Number(b.nominal || 0) - Number(a.nominal || 0))
        .slice(0, 5)
        .map((t) => ({
          tanggal: t.tanggal,
          uraian: t.uraian,
          pos: getBukuPembantuLabel(t.buku_pembantu),
          nominal: Number(t.nominal || 0),
        }));

      return {
        result: {
          periode: ctx.activePeriod?.name || "Semua Periode",
          jumlah_transaksi: periodTrx.length,
          saldo_awal_bku: bpk.saldoAwalBku,
          saldo_awal_bank: bpk.saldoAwalBank,
          saldo_awal_petty: bpk.saldoAwalPetty,
          total_penerimaan: bpk.totalPenerimaan,
          total_pengeluaran: bpk.totalPengeluaran,
          realisasi_bahan_baku: bpk.totalBahanBaku,
          realisasi_operasional: bpk.totalOperasional,
          realisasi_fasilitas: bpk.totalFasilitas,
          realisasi_pajak: bpk.totalPajak,
          saldo_akhir_bku: bpk.saldoAkhirBku,
          saldo_akhir_bank: bpk.saldoAkhirBank,
          saldo_akhir_petty: bpk.saldoAkhirPetty,
          pengeluaran_terbesar: topExpenses,
        },
      };
    }

    case "get_stok_summary": {
      const q = String(args.query || "").trim().toLowerCase();
      const onlyLow = Boolean(args.only_low);
      const threshold = Number(args.threshold ?? 5);

      const { data, error } = await supabase
        .from("mbg_stock_balances")
        .select("id, nama_barang, satuan, qty_saldo, item_type, harga_terakhir")
        .order("qty_saldo", { ascending: true });

      if (error) return { result: { error: error.message } };

      const all = (data || []) as Array<{
        id: string;
        nama_barang: string;
        satuan: string;
        qty_saldo: number;
        item_type: string;
        harga_terakhir: number;
      }>;

      const lowCount = all.filter((x) => Number(x.qty_saldo || 0) <= threshold).length;
      const zeroCount = all.filter((x) => Number(x.qty_saldo || 0) <= 0).length;

      let filtered = all;
      if (q) {
        filtered = filtered.filter((x) =>
          x.nama_barang.toLowerCase().includes(q)
        );
      }
      if (onlyLow) {
        filtered = filtered.filter((x) => Number(x.qty_saldo || 0) <= threshold);
      }

      return {
        result: {
          total_item_terdaftar: all.length,
          jumlah_stok_habis: zeroCount,
          jumlah_stok_menipis: lowCount,
          ambang_batas: threshold,
          daftar_item: filtered.slice(0, 20).map((x) => ({
            nama_barang: x.nama_barang,
            qty_saldo: Number(x.qty_saldo || 0),
            satuan: x.satuan,
            jenis: x.item_type,
            harga_terakhir: Number(x.harga_terakhir || 0),
          })),
        },
      };
    }

    case "get_penerima_harian": {
      const tanggal = String(args.tanggal || ctx.today).slice(0, 10);
      const search = String(args.search || "").trim().toLowerCase();

      const [unitsRes, histRes, dayRes] = await Promise.all([
        supabase
          .from("kelompok_penerima_manfaat")
          .select("id, nama_kelompok, jenis, porsi_kecil, porsi_besar, guru, balita, bumil, busui, lainnya")
          .order("nama_kelompok", { ascending: true }),
        supabase
          .from("system_settings")
          .select("value")
          .eq("key", "kpm_baseline_history")
          .maybeSingle(),
        supabase
          .from("system_settings")
          .select("value")
          .eq("key", `kpm_daily_state_${tanggal}`)
          .maybeSingle(),
      ]);

      if (unitsRes.error) {
        return { result: { error: `Gagal membaca data penerima manfaat: ${unitsRes.error.message}` } };
      }

      const units = (unitsRes.data || []) as Array<{
        id: string;
        nama_kelompok: string;
        jenis: string;
        porsi_kecil?: number;
        porsi_besar?: number;
        guru?: number;
        balita?: number;
        bumil?: number;
        busui?: number;
        lainnya?: number;
      }>;

      type HistEntry = { effective_date: string; counts: Record<string, number> };
      let histMap: Record<string, HistEntry[]> = {};
      let dayMap: Record<string, Record<string, unknown>> = {};
      try {
        if (histRes.data?.value) histMap = JSON.parse(String(histRes.data.value));
      } catch {
        histMap = {};
      }
      try {
        if (dayRes.data?.value) dayMap = JSON.parse(String(dayRes.data.value));
      } catch {
        dayMap = {};
      }

      let totalKecil = 0;
      let totalBesar = 0;
      let totalGuru = 0;
      let totalBalita = 0;
      let totalBumil = 0;
      let totalBusui = 0;
      const liburUnits: string[] = [];
      const matchedUnits: Array<Record<string, unknown>> = [];

      for (const u of units) {
        const entries = histMap[u.id] || [];
        let base: Record<string, number> = {
          porsi_kecil: Number(u.porsi_kecil || 0),
          porsi_besar: Number(u.porsi_besar || 0),
          guru: Number(u.guru || 0),
          balita: Number(u.balita || 0),
          bumil: Number(u.bumil || 0),
          busui: Number(u.busui || 0),
          lainnya: Number(u.lainnya || 0),
        };
        let bestDate = "";
        for (const e of entries) {
          if (e.effective_date <= tanggal && e.effective_date >= bestDate) {
            bestDate = e.effective_date;
            base = e.counts;
          }
        }
        const ov = dayMap[u.id];
        const isActive = ov?.is_active !== undefined ? Boolean(ov.is_active) : true;
        const pk = ov?.porsi_kecil !== undefined ? Number(ov.porsi_kecil) : Number(base.porsi_kecil || 0);
        const pb = ov?.porsi_besar !== undefined ? Number(ov.porsi_besar) : Number(base.porsi_besar || 0);
        const gr = ov?.guru !== undefined ? Number(ov.guru) : Number(base.guru || 0);
        const bl = ov?.balita !== undefined ? Number(ov.balita) : Number(base.balita || 0);
        const bm = ov?.bumil !== undefined ? Number(ov.bumil) : Number(base.bumil || 0);
        const bs = ov?.busui !== undefined ? Number(ov.busui) : Number(base.busui || 0);

        if (!isActive) {
          liburUnits.push(u.nama_kelompok);
        } else {
          totalKecil += pk;
          totalBesar += pb;
          totalGuru += gr;
          totalBalita += bl;
          totalBumil += bm;
          totalBusui += bs;
        }

        if (!search || u.nama_kelompok.toLowerCase().includes(search)) {
          matchedUnits.push({
            nama: u.nama_kelompok,
            jenis: u.jenis,
            status: isActive ? "Aktif" : "Libur",
            total_porsi: isActive ? pk + pb + gr + bl + bm + bs : 0,
            porsi_kecil: pk,
            porsi_besar: pb,
            b3: bl + bm + bs,
            catatan: String(ov?.note || ""),
          });
        }
      }

      const grandTotal = totalKecil + totalBesar + totalGuru + totalBalita + totalBumil + totalBusui;
      return {
        result: {
          tanggal,
          total_unit: units.length,
          unit_aktif: units.length - liburUnits.length,
          unit_libur: liburUnits,
          total_semua_porsi: grandTotal,
          porsi_kecil: totalKecil,
          porsi_besar: totalBesar,
          guru: totalGuru,
          balita: totalBalita,
          bumil: totalBumil,
          busui: totalBusui,
          rincian_unit: matchedUnits.slice(0, 15),
        },
      };
    }

    case "get_po_summary": {
      const limit = Math.min(20, Math.max(1, Number(args.limit || 10)));
      let query = supabase
        .from("mbg_purchase_orders")
        .select("id, nomor_po, tanggal_po, kepada, total, status, jenis")
        .order("tanggal_po", { ascending: false })
        .limit(100);

      if (startDate) query = query.gte("tanggal_po", startDate);
      if (endDate) query = query.lte("tanggal_po", endDate);

      const { data, error } = await query;
      if (error) return { result: { error: error.message } };

      const rows = data || [];
      let totalBahan = 0;
      let totalOps = 0;
      for (const r of rows) {
        const val = Number(r.total || 0);
        if (String(r.jenis || "").toLowerCase().includes("operasional")) {
          totalOps += val;
        } else {
          totalBahan += val;
        }
      }

      return {
        result: {
          periode: ctx.activePeriod?.name || "Semua Periode",
          jumlah_po: rows.length,
          total_nilai_po: totalBahan + totalOps,
          total_po_bahan_baku: totalBahan,
          total_po_operasional: totalOps,
          po_terbaru: rows.slice(0, limit).map((r) => ({
            nomor_po: r.nomor_po,
            tanggal: r.tanggal_po,
            supplier: r.kepada,
            jenis: r.jenis || "Bahan Baku",
            total: Number(r.total || 0),
            status: r.status,
          })),
        },
      };
    }

    case "get_operasional_summary": {
      let lpbpQ = supabase
        .from("mbg_lpbp")
        .select("id, tanggal, nama_supplier, total_item, status")
        .order("tanggal", { ascending: false })
        .limit(20);
      let orgQ = supabase
        .from("mbg_organoleptik")
        .select("id, tanggal, nama_menu, status_kelayakan")
        .order("tanggal", { ascending: false })
        .limit(10);
      let logQ = supabase
        .from("mbg_logbooks")
        .select("id, tanggal, kegiatan, status")
        .order("tanggal", { ascending: false })
        .limit(10);

      if (startDate) {
        lpbpQ = lpbpQ.gte("tanggal", startDate);
        orgQ = orgQ.gte("tanggal", startDate);
        logQ = logQ.gte("tanggal", startDate);
      }
      if (endDate) {
        lpbpQ = lpbpQ.lte("tanggal", endDate);
        orgQ = orgQ.lte("tanggal", endDate);
        logQ = logQ.lte("tanggal", endDate);
      }

      const [lpbpRes, orgRes, logRes] = await Promise.all([lpbpQ, orgQ, logQ]);
      return {
        result: {
          periode: ctx.activePeriod?.name || "Semua Periode",
          jumlah_lpbp: (lpbpRes.data || []).length,
          jumlah_uji_organoleptik: (orgRes.data || []).length,
          jumlah_logbook: (logRes.data || []).length,
          lpbp_terbaru: (lpbpRes.data || []).slice(0, 5),
          organoleptik_terbaru: (orgRes.data || []).slice(0, 5),
        },
      };
    }

    case "get_absensi_summary": {
      const tanggal = args.tanggal ? String(args.tanggal).slice(0, 10) : "";
      let relQ = supabase
        .from("mbg_attendance")
        .select("id, tanggal, nama_relawan, status")
        .order("tanggal", { ascending: false })
        .limit(100);
      let ompQ = supabase
        .from("mbg_ompreng_deliveries")
        .select("id, tanggal, nama_unit, jumlah_ompreng, status")
        .order("tanggal", { ascending: false })
        .limit(100);

      if (tanggal) {
        relQ = relQ.eq("tanggal", tanggal);
        ompQ = ompQ.eq("tanggal", tanggal);
      } else if (startDate && endDate) {
        relQ = relQ.gte("tanggal", startDate).lte("tanggal", endDate);
        ompQ = ompQ.gte("tanggal", startDate).lte("tanggal", endDate);
      }

      const [relRes, ompRes] = await Promise.all([relQ, ompQ]);
      if (relRes.error) {
        return { result: { error: `Gagal membaca absensi relawan: ${relRes.error.message}` } };
      }
      if (ompRes.error) {
        return { result: { error: `Gagal membaca pengiriman ompreng: ${ompRes.error.message}` } };
      }

      const relRows = relRes.data || [];
      const hadirCount = relRows.filter((r) =>
        String(r.status || "").toLowerCase().includes("hadir")
      ).length;
      const ompRows = ompRes.data || [];
      const totalOmpreng = ompRows.reduce((s, r) => s + Number(r.jumlah_ompreng || 0), 0);
      const totalKembali = ompRows
        .filter((r) => String(r.status || "").toLowerCase().includes("kembali"))
        .reduce((s, r) => s + Number(r.jumlah_ompreng || 0), 0);
      const totalDikirim = ompRows
        .filter((r) => {
          const st = String(r.status || "").toLowerCase();
          return st.includes("kirim") || st.includes("selesai") || st.includes("kembali");
        })
        .reduce((s, r) => s + Number(r.jumlah_ompreng || 0), 0);

      return {
        result: {
          filter_tanggal: tanggal || `${startDate} s/d ${endDate}`,
          total_catatan_relawan: relRows.length,
          relawan_hadir: hadirCount,
          total_unit_ompreng: ompRows.length,
          total_ompreng: totalOmpreng,
          ompreng_dikirim: totalDikirim,
          ompreng_kembali: totalKembali,
          ompreng_belum_kembali: Math.max(0, totalDikirim - totalKembali),
        },
      };
    }

    // ─── WRITE PROPOSALS (SIGNED HUMAN-IN-THE-LOOP) ──────────────────────
    case "propose_keuangan_transaction": {
      const tanggal = String(args.tanggal || ctx.today).slice(0, 10);
      const tipe = args.tipe === "MASUK" ? "MASUK" : "KELUAR";
      const bukuPembantu = String(args.buku_pembantu || "bp_operasional");
      const kasAkun = args.kas_akun === "bp_petty" ? "bp_petty" : "bp_bank";
      const nominal = Math.round(Number(args.nominal || 0));
      const uraian = String(args.uraian || "").trim();
      const penerimaDana = String(args.penerima_dana || "").trim();
      const catatan = String(args.catatan || "").trim();

      if (!uraian || nominal <= 0) {
        return {
          result: { error: "Uraian dan nominal (lebih dari 0) wajib diisi untuk mencatat transaksi." },
        };
      }

      const params = {
        tanggal,
        tipe,
        buku_pembantu: bukuPembantu,
        kas_akun: kasAkun,
        nominal,
        uraian,
        penerima_dana: penerimaDana,
        catatan,
      };
      const token = signPendingActionToken(
        ctx.session.id,
        "propose_keuangan_transaction",
        params
      );

      const pendingAction: CopilotPendingAction = {
        token,
        actionName: "propose_keuangan_transaction",
        title: `Catat ${tipe === "MASUK" ? "Penerimaan" : "Pengeluaran"} Keuangan`,
        summary: `${uraian} sebesar ${fmtRp(nominal)}`,
        moduleLabel: "Keuangan BPK",
        details: [
          { label: "Tanggal", value: tanggal },
          { label: "Tipe", value: tipe === "MASUK" ? "Penerimaan (MASUK)" : "Pengeluaran (KELUAR)" },
          { label: "Pos Buku", value: getBukuPembantuLabel(bukuPembantu) },
          { label: "Akun Kas", value: kasAkun === "bp_petty" ? "Petty Cash (1101)" : "Kas di Bank (1102)" },
          { label: "Nominal", value: fmtRp(nominal) },
          { label: "Uraian", value: uraian },
          ...(penerimaDana ? [{ label: "Penerima / Supplier", value: penerimaDana }] : []),
        ],
      };

      return {
        result: {
          status: "waiting_confirmation",
          message: "Pratinjau transaksi siap. Minta pengguna menekan tombol 'Setujui & Jalankan' pada kartu konfirmasi.",
        },
        pendingAction,
      };
    }

    case "propose_penerima_daily_adjust": {
      const tanggal = String(args.tanggal || ctx.today).slice(0, 10);
      const queryName = String(args.nama_unit || "").trim().toLowerCase();
      if (!queryName) {
        return { result: { error: "Nama unit sekolah/posyandu wajib disebutkan." } };
      }

      const { data: units, error: unitsErr } = await supabase
        .from("kelompok_penerima_manfaat")
        .select("id, nama_kelompok, jenis")
        .order("nama_kelompok", { ascending: true });

      if (unitsErr) {
        return { result: { error: `Gagal membaca data unit penerima: ${unitsErr.message}` } };
      }

      const matched = (units || []).find((u) =>
        String(u.nama_kelompok || "").toLowerCase().includes(queryName)
      );

      if (!matched) {
        return {
          result: {
            error: `Unit penerima dengan nama '${args.nama_unit}' tidak ditemukan.`,
            contoh_unit: (units || []).slice(0, 6).map((u) => u.nama_kelompok),
          },
        };
      }

      const override: Record<string, unknown> = {};
      if (args.is_active !== undefined) override.is_active = Boolean(args.is_active);
      if (args.porsi_kecil !== undefined) override.porsi_kecil = Number(args.porsi_kecil);
      if (args.porsi_besar !== undefined) override.porsi_besar = Number(args.porsi_besar);
      if (args.guru !== undefined) override.guru = Number(args.guru);
      if (args.balita !== undefined) override.balita = Number(args.balita);
      if (args.bumil !== undefined) override.bumil = Number(args.bumil);
      if (args.busui !== undefined) override.busui = Number(args.busui);
      if (args.note !== undefined) override.note = String(args.note).trim();

      const params = {
        tanggal,
        unit_id: matched.id,
        nama_kelompok: matched.nama_kelompok,
        override,
      };

      const token = signPendingActionToken(
        ctx.session.id,
        "propose_penerima_daily_adjust",
        params
      );

      const details: Array<{ label: string; value: string }> = [
        { label: "Tanggal", value: tanggal },
        { label: "Unit Penerima", value: matched.nama_kelompok },
      ];
      if (override.is_active === false) {
        details.push({ label: "Status Harian", value: "Libur (0 porsi)" });
      } else if (override.is_active === true) {
        details.push({ label: "Status Harian", value: "Aktif" });
      }
      for (const k of ["porsi_kecil", "porsi_besar", "guru", "balita", "bumil", "busui"] as const) {
        if (override[k] !== undefined) {
          details.push({ label: k.replace("_", " ").toUpperCase(), value: String(override[k]) });
        }
      }
      if (override.note) {
        details.push({ label: "Catatan", value: String(override.note) });
      }

      const pendingAction: CopilotPendingAction = {
        token,
        actionName: "propose_penerima_daily_adjust",
        title:
          override.is_active === false
            ? "Tandai Unit Penerima Libur"
            : "Ubah Porsi Penerima Harian",
        summary: `${matched.nama_kelompok} pada ${tanggal}`,
        moduleLabel: "Penerima Manfaat",
        details,
      };

      return {
        result: {
          status: "waiting_confirmation",
          message: "Pratinjau penyesuaian penerima harian siap. Minta pengguna menyetujui pada kartu konfirmasi.",
        },
        pendingAction,
      };
    }

    case "propose_menu_holiday": {
      const tanggal = String(args.tanggal || "").slice(0, 10);
      const keterangan = String(args.keterangan || "Hari Libur Operasional").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
        return { result: { error: "Format tanggal harus YYYY-MM-DD." } };
      }

      const params = {
        tanggal,
        keterangan,
        period_id: ctx.activePeriod?.id || null,
      };
      const token = signPendingActionToken(
        ctx.session.id,
        "propose_menu_holiday",
        params
      );

      const pendingAction: CopilotPendingAction = {
        token,
        actionName: "propose_menu_holiday",
        title: "Tandai Hari Libur Kalender Menu",
        summary: `${tanggal} — ${keterangan}`,
        moduleLabel: "Menu Planner",
        details: [
          { label: "Tanggal", value: tanggal },
          { label: "Keterangan", value: keterangan },
          ...(ctx.activePeriod
            ? [{ label: "Periode", value: ctx.activePeriod.name }]
            : []),
        ],
      };

      return {
        result: {
          status: "waiting_confirmation",
          message: "Pratinjau hari libur menu siap. Minta pengguna menekan tombol konfirmasi.",
        },
        pendingAction,
      };
    }

    case "propose_stok_opname": {
      const namaBarang = String(args.nama_barang || "").trim();
      const qtyFisik = Number(args.qty_fisik);
      const catatan = String(args.catatan || "Opname via AI Copilot").trim();

      if (!namaBarang || Number.isNaN(qtyFisik) || qtyFisik < 0) {
        return { result: { error: "Nama barang dan kuantitas fisik (>= 0) wajib valid." } };
      }

      const { data: existing } = await supabase
        .from("mbg_stock_balances")
        .select("id, nama_barang, satuan, qty_saldo, item_type")
        .ilike("nama_barang", `%${namaBarang}%`)
        .limit(1)
        .maybeSingle();

      const resolvedName = existing?.nama_barang || namaBarang;
      const satuan = existing?.satuan || String(args.satuan || "kg");
      const currentSaldo = Number(existing?.qty_saldo || 0);
      const delta = qtyFisik - currentSaldo;

      const params = {
        nama_barang: resolvedName,
        satuan,
        item_type: existing?.item_type || "bahan_baku",
        qty_fisik: qtyFisik,
        catatan,
      };
      const token = signPendingActionToken(
        ctx.session.id,
        "propose_stok_opname",
        params
      );

      const pendingAction: CopilotPendingAction = {
        token,
        actionName: "propose_stok_opname",
        title: "Penyesuaian Stok Opname",
        summary: `${resolvedName}: ${currentSaldo} → ${qtyFisik} ${satuan}`,
        moduleLabel: "Manajemen Stok",
        details: [
          { label: "Nama Barang", value: resolvedName },
          { label: "Saldo Sistem Saat Ini", value: `${currentSaldo} ${satuan}` },
          { label: "Saldo Fisik Baru", value: `${qtyFisik} ${satuan}` },
          {
            label: "Selisih",
            value: `${delta >= 0 ? "+" : ""}${delta} ${satuan}`,
          },
          { label: "Catatan", value: catatan },
        ],
      };

      return {
        result: {
          status: "waiting_confirmation",
          message: "Pratinjau opname stok siap. Minta pengguna menyetujui pada kartu konfirmasi.",
        },
        pendingAction,
      };
    }

    default:
      return { result: { error: `Handler tool '${name}' belum diimplementasikan.` } };
  }
}

/**
 * Executes a human-confirmed pending action after verifying HMAC signature & RBAC.
 */
export async function executeConfirmedCopilotAction(
  token: string,
  session: SessionUser
): Promise<{
  ok: boolean;
  message: string;
  clientActions: CopilotClientAction[];
}> {
  const payload = verifyPendingActionToken(token, session.id);
  if (!payload) {
    return {
      ok: false,
      message: "Token konfirmasi tidak valid atau sudah kedaluwarsa (maks 5 menit). Silakan ulangi perintah ke AI.",
      clientActions: [],
    };
  }

  const def = ALL_TOOLS.find((t) => t.name === payload.actionName);
  if (
    !def ||
    (def.requiredPermission !== null &&
      !hasModulePermission(session.permissions, def.requiredPermission, session.role_name))
  ) {
    return {
      ok: false,
      message: "Akses ditolak untuk mengeksekusi aksi ini.",
      clientActions: [],
    };
  }

  const p = payload.params;

  if (payload.actionName === "propose_keuangan_transaction") {
    const kasAkun = p.kas_akun === "bp_petty" ? "bp_petty" : "bp_bank";
    const encodedCatatan = encodeTrxCatatan(String(p.catatan || ""), kasAkun);

    const { error } = await supabase.from("mbg_finance_transactions").insert({
      sppg_id: session.sppg_id || null,
      tanggal: String(p.tanggal),
      nomor_bukti: "",
      buku_pembantu: String(p.buku_pembantu),
      tipe: p.tipe === "MASUK" ? "MASUK" : "KELUAR",
      uraian: String(p.uraian),
      penerima_dana: String(p.penerima_dana || ""),
      nominal: Number(p.nominal || 0),
      catatan: encodedCatatan,
    });

    if (error) throw error;

    await supabase.from("mbg_audit_logs").insert({
      user_id: session.id,
      user_name: session.nama_lengkap,
      action: "CREATE_TRANSACTION",
      module: "Keuangan",
      detail: `[AI Copilot] ${String(p.tipe)} ${fmtRp(Number(p.nominal))} — ${String(p.uraian)}`,
    });

    return {
      ok: true,
      message: `Transaksi "${String(p.uraian)}" sebesar ${fmtRp(Number(p.nominal))} berhasil dicatat ke BKU.`,
      clientActions: [{ type: "REFRESH_CACHE", prefixes: ["/api/keuangan"] }],
    };
  }

  if (payload.actionName === "propose_penerima_daily_adjust") {
    const tanggal = String(p.tanggal);
    const unitId = String(p.unit_id);
    const namaKelompok = String(p.nama_kelompok);
    const override = (p.override || {}) as Record<string, unknown>;
    const key = `kpm_daily_state_${tanggal}`;

    const { data: existingRow } = await supabase
      .from("system_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();

    let dayMap: Record<string, Record<string, unknown>> = {};
    try {
      if (existingRow?.value) dayMap = JSON.parse(String(existingRow.value));
    } catch {
      dayMap = {};
    }

    dayMap[unitId] = { ...(dayMap[unitId] || {}), ...override };

    const { error } = await supabase
      .from("system_settings")
      .upsert({ key, value: JSON.stringify(dayMap) }, { onConflict: "key" });

    if (error) throw error;

    await supabase.from("mbg_audit_logs").insert({
      user_id: session.id,
      user_name: session.nama_lengkap,
      action: "ADJUST_PENERIMA_HARIAN",
      module: "Penerima Manfaat",
      detail: `[AI Copilot] Update harian ${namaKelompok} pada ${tanggal}`,
    });

    return {
      ok: true,
      message: `Status penerima manfaat harian untuk ${namaKelompok} pada ${tanggal} berhasil diperbarui.`,
      clientActions: [
        { type: "REFRESH_CACHE", prefixes: ["/api/kelompok-penerima-manfaat"] },
      ],
    };
  }

  if (payload.actionName === "propose_menu_holiday") {
    const { error } = await supabase.from("mbg_menu_holidays").insert({
      sppg_id: session.sppg_id || null,
      period_id: p.period_id ? String(p.period_id) : null,
      tanggal: String(p.tanggal),
      keterangan: String(p.keterangan || "Hari Libur Operasional"),
    });

    if (error) throw error;

    await supabase.from("mbg_audit_logs").insert({
      user_id: session.id,
      user_name: session.nama_lengkap,
      action: "CREATE_MENU_HOLIDAY",
      module: "Menu Planner",
      detail: `[AI Copilot] Tandai libur ${String(p.tanggal)}: ${String(p.keterangan)}`,
    });

    return {
      ok: true,
      message: `Tanggal ${String(p.tanggal)} (${String(p.keterangan)}) berhasil ditandai sebagai hari libur menu.`,
      clientActions: [{ type: "REFRESH_CACHE", prefixes: ["/api/menus"] }],
    };
  }

  if (payload.actionName === "propose_stok_opname") {
    const cleanName = String(p.nama_barang).trim();
    const qtyFisik = Number(p.qty_fisik);
    const satuan = String(p.satuan || "kg");
    const itemType = String(p.item_type || "bahan_baku");
    const catatan = String(p.catatan || "Opname via AI Copilot");
    const today = new Date().toISOString().slice(0, 10);

    const { data: existing } = await supabase
      .from("mbg_stock_balances")
      .select("*")
      .ilike("nama_barang", cleanName)
      .eq("item_type", itemType)
      .maybeSingle();

    const currentSaldo = Number(existing?.qty_saldo || 0);
    const delta = qtyFisik - currentSaldo;
    let stockId = existing?.id;

    if (existing) {
      const { error: updErr } = await supabase
        .from("mbg_stock_balances")
        .update({ qty_saldo: qtyFisik, updated_at: new Date().toISOString() })
        .eq("id", existing.id);
      if (updErr) throw updErr;
    } else {
      const { data: inserted, error: insErr } = await supabase
        .from("mbg_stock_balances")
        .insert({
          sppg_id: session.sppg_id || null,
          item_type: itemType,
          nama_barang: cleanName,
          satuan,
          qty_saldo: qtyFisik,
          harga_terakhir: 0,
        })
        .select()
        .single();
      if (insErr) throw insErr;
      stockId = inserted.id;
    }

    const { error: ledErr } = await supabase.from("mbg_stock_ledger").insert({
      sppg_id: session.sppg_id || null,
      stock_id: stockId,
      tanggal: today,
      tipe_mutasi: "ADJUST_OPNAME",
      qty_perubahan: delta,
      saldo_sesudah: qtyFisik,
      harga_satuan: Number(existing?.harga_terakhir || 0),
      referensi: "AI-COPILOT",
      petugas: session.nama_lengkap,
      catatan,
    });
    if (ledErr) throw ledErr;

    await supabase.from("mbg_audit_logs").insert({
      user_id: session.id,
      user_name: session.nama_lengkap,
      action: "STOK_OPNAME",
      module: "Stok",
      detail: `[AI Copilot] Opname ${cleanName}: ${currentSaldo} → ${qtyFisik} ${satuan}`,
    });

    return {
      ok: true,
      message: `Stok opname ${cleanName} berhasil diperbarui menjadi ${qtyFisik} ${satuan}.`,
      clientActions: [{ type: "REFRESH_CACHE", prefixes: ["/api/stok"] }],
    };
  }

  return { ok: false, message: "Aksi tidak dikenali.", clientActions: [] };
}
