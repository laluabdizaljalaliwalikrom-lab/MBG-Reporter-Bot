"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  Plus,
  RefreshCw,
  Trash2,
  Utensils,
} from "lucide-react";
import SbPageHeader from "@/components/ui/SbPageHeader";
import SbCard from "@/components/ui/SbCard";
import SbTable from "@/components/ui/SbTable";
import Badge from "@/components/ui/Badge";
import type { SppgData } from "@/types/sppg";
import type { ToastCallback } from "@/types/dashboard";

interface LogbookItem {
  id: string;
  tanggal: string;
  nama_menu: string;
  jam_mulai: string;
  jam_selesai: string;
  suhu_matang: string;
  petugas: string;
  status: string;
  catatan: string;
}

interface OrganoleptikItem {
  id: string;
  tanggal: string;
  nama_menu: string;
  warna: string;
  aroma: string;
  rasa: string;
  tekstur: string;
  kelayakan: string;
  penguji: string;
}

interface SampelItem {
  id: string;
  tanggal: string;
  kode_sampel: string;
  nama_menu: string;
  jam_simpan: string;
  suhu_simpan: string;
  petugas: string;
  status: string;
}

interface WasteItem {
  id: string;
  tanggal: string;
  jenis_limbah: string;
  berat_kg: number;
  penanganan: string;
  petugas: string;
}

interface LpbpItem {
  id: string;
  tanggal: string;
  nomor_lpbp: string;
  supplier: string;
  total_nilai: number;
  status: string;
  penerima: string;
  catatan: string;
}

interface OperasionalTabProps {
  sppgList: SppgData[];
  showToast: ToastCallback;
}

export default function OperasionalTab({ sppgList, showToast }: OperasionalTabProps) {
  const [subTab, setSubTab] = useState<"logbook" | "organoleptik" | "sampel" | "lpbp" | "sampah">("logbook");
  const [loading, setLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);

  const [logbooks, setLogbooks] = useState<LogbookItem[]>([]);
  const [organoleptik, setOrganoleptik] = useState<OrganoleptikItem[]>([]);
  const [sampel, setSampel] = useState<SampelItem[]>([]);
  const [waste, setWaste] = useState<WasteItem[]>([]);
  const [lpbp, setLpbp] = useState<LpbpItem[]>([]);

  const today = new Date().toISOString().split("T")[0];

  const [logForm, setLogForm] = useState({
    tanggal: today,
    nama_menu: "",
    jam_mulai: "03:00",
    jam_selesai: "06:30",
    suhu_matang: "78°C",
    petugas: "",
    status: "Berjalan",
    catatan: "",
  });

  const [orgForm, setOrgForm] = useState({
    tanggal: today,
    nama_menu: "",
    warna: "Cerah & Menarik",
    aroma: "Sedap / Normal",
    rasa: "Enak / Sesuai Standar",
    tekstur: "Empuk / Matang Merata",
    kelayakan: "Layak",
    penguji: "",
  });

  const [sampelForm, setSampelForm] = useState({
    tanggal: today,
    kode_sampel: `SMP-${today.replace(/-/g, "")}-01`,
    nama_menu: "",
    jam_simpan: "07:00",
    suhu_simpan: "4°C",
    petugas: "",
  });

  const [wasteForm, setWasteForm] = useState({
    tanggal: today,
    jenis_limbah: "Organik",
    berat_kg: 0,
    penanganan: "Kompos / Pakan Ternak",
    petugas: "",
  });

  const [lpbpForm, setLpbpForm] = useState({
    tanggal: today,
    nomor_lpbp: `LPBP-${today.replace(/-/g, "")}-01`,
    supplier: "",
    total_nilai: 0,
    status: "Diterima",
    penerima: "",
    catatan: "",
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, oRes, sRes, wRes, pRes] = await Promise.all([
        fetch("/api/operasional/logbooks").then((r) => r.json()),
        fetch("/api/operasional/organoleptik").then((r) => r.json()),
        fetch("/api/operasional/sampel").then((r) => r.json()),
        fetch("/api/operasional/sampah").then((r) => r.json()),
        fetch("/api/operasional/lpbp").then((r) => r.json()),
      ]);

      setNeedsMigration(Boolean(lRes.needsMigration || oRes.needsMigration || sRes.needsMigration || wRes.needsMigration || pRes.needsMigration));

      if (lRes.status === "success") setLogbooks(lRes.data || []);
      if (oRes.status === "success") setOrganoleptik(oRes.data || []);
      if (sRes.status === "success") setSampel(sRes.data || []);
      if (wRes.status === "success") setWaste(wRes.data || []);
      if (pRes.status === "success") setLpbp(pRes.data || []);
    } catch {
      showToast("Gagal memuat data operasional dapur.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(() => void fetchAll(), 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const sppgId = sppgList[0]?.id || null;

  const postItem = async (url: string, payload: Record<string, unknown>, label: string, reset?: () => void) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, sppg_id: sppgId }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast(`${label} berhasil disimpan.`, "success");
      reset?.();
      void fetchAll();
    } else {
      showToast(json.message || `Gagal menyimpan ${label}.`, "error");
    }
  };

  const deleteItem = async (url: string, id: string, label: string) => {
    if (!confirm(`Hapus ${label} ini?`)) return;
    const res = await fetch(`${url}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast(`${label} dihapus.`, "success");
      void fetchAll();
    }
  };

  const handleFinishLogbook = async (item: LogbookItem) => {
    const res = await fetch("/api/operasional/logbooks", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, status: "Selesai", jam_selesai: new Date().toTimeString().slice(0, 5) }),
    });
    if (res.ok) {
      showToast("Logbook ditandai Selesai.", "success");
      void fetchAll();
    }
  };

  const handleDestroySample = async (item: SampelItem) => {
    const res = await fetch("/api/operasional/sampel", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, status: "Dimusnahkan" }),
    });
    if (res.ok) {
      showToast("Status sampel diperbarui menjadi Dimusnahkan.", "info");
      void fetchAll();
    }
  };

  return (
    <div className="space-y-6">
      <SbPageHeader
        title="Operasional Dapur & Mutu"
        subtitle="Logbook produksi, uji organoleptik, bank sampel 2×24 jam, LPBP penerimaan barang, dan pengelolaan limbah."
        icon={<Utensils className="w-5 h-5" />}
        actions={
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3.5 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Muat Ulang</span>
          </button>
        }
      />

      {needsMigration && (
        <div className="rounded-2xl border border-bgn-gold/50 bg-bgn-gold-50 dark:bg-bgn-gold/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-bgn-gold-600 dark:text-bgn-gold shrink-0 mt-0.5" />
          <div className="text-xs text-gray-700 dark:text-gray-200">
            <p className="font-bold text-bgn-navy dark:text-bgn-gold">Tabel Fase 3 Belum Dibuat di Supabase</p>
            <p>Jalankan blok SQL <code className="font-mono font-bold">FASE 3: Operasional Dapur</code> pada <code className="font-mono font-bold">schema.sql</code> di Supabase SQL Editor (pilih Run without RLS).</p>
          </div>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "logbook", label: "Logbook Dapur", icon: <BookOpen className="w-4 h-4" /> },
          { id: "organoleptik", label: "Uji Organoleptik", icon: <ClipboardCheck className="w-4 h-4" /> },
          { id: "sampel", label: "Bank Sampel Makanan", icon: <Archive className="w-4 h-4" /> },
          { id: "lpbp", label: "LPBP Barang Masuk", icon: <PackageCheck className="w-4 h-4" /> },
          { id: "sampah", label: "Pengelolaan Limbah", icon: <Trash2 className="w-4 h-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
              subTab === t.id
                ? "bg-brand-500 text-white shadow-theme-xs"
                : "bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50"
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* 1. LOGBOOK DAPUR */}
      {subTab === "logbook" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Catat Logbook Dapur" subtitle="Kontrol proses memasak harian">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void postItem("/api/operasional/logbooks", logForm, "Logbook", () =>
                    setLogForm((p) => ({ ...p, nama_menu: "", catatan: "" }))
                  );
                }}
                className="space-y-3"
              >
                <input type="date" required value={logForm.tanggal} onChange={(e) => setLogForm({ ...logForm, tanggal: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="text" required placeholder="Nama Menu Hari Ini" value={logForm.nama_menu} onChange={(e) => setLogForm({ ...logForm, nama_menu: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <div className="grid grid-cols-3 gap-2">
                  <input type="text" placeholder="Mulai" value={logForm.jam_mulai} onChange={(e) => setLogForm({ ...logForm, jam_mulai: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                  <input type="text" placeholder="Selesai" value={logForm.jam_selesai} onChange={(e) => setLogForm({ ...logForm, jam_selesai: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                  <input type="text" placeholder="Suhu" value={logForm.suhu_matang} onChange={(e) => setLogForm({ ...logForm, suhu_matang: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                </div>
                <input type="text" placeholder="Petugas / Kepala Dapur" value={logForm.petugas} onChange={(e) => setLogForm({ ...logForm, petugas: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <button type="submit" className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">
                  <Plus className="w-4 h-4" /> Simpan Logbook
                </button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard title="Riwayat Logbook Dapur" subtitle={`${logbooks.length} catatan`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Tanggal & Menu</th>
                      <th className="px-4 py-3">Jam & Suhu</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {logbooks.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada catatan logbook.</td></tr>
                    ) : logbooks.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-gray-900 dark:text-white block">{l.nama_menu}</span>
                          <span className="text-[11px] text-gray-400">{l.tanggal} • {l.petugas || "Dapur SPPG"}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">{l.jam_mulai}–{l.jam_selesai} ({l.suhu_matang})</td>
                        <td className="px-4 py-3"><Badge color={l.status === "Selesai" ? "success" : "warning"}>{l.status}</Badge></td>
                        <td className="px-4 py-3 text-right space-x-1">
                          {l.status !== "Selesai" && (
                            <button type="button" onClick={() => handleFinishLogbook(l)} className="p-1.5 rounded-lg text-success-600 hover:bg-success-50" title="Tandai Selesai">
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button type="button" onClick={() => deleteItem("/api/operasional/logbooks", l.id, "logbook")} className="p-1.5 rounded-lg text-error-500 hover:bg-error-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 2. UJI ORGANOLEPTIK */}
      {subTab === "organoleptik" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Input Uji Organoleptik" subtitle="Pemeriksaan mutu sebelum distribusi">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void postItem("/api/operasional/organoleptik", orgForm, "Uji Organoleptik", () =>
                    setOrgForm((p) => ({ ...p, nama_menu: "" }))
                  );
                }}
                className="space-y-3"
              >
                <input type="date" required value={orgForm.tanggal} onChange={(e) => setOrgForm({ ...orgForm, tanggal: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="text" required placeholder="Nama Menu Diuji" value={orgForm.nama_menu} onChange={(e) => setOrgForm({ ...orgForm, nama_menu: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="Warna" value={orgForm.warna} onChange={(e) => setOrgForm({ ...orgForm, warna: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                  <input type="text" placeholder="Aroma" value={orgForm.aroma} onChange={(e) => setOrgForm({ ...orgForm, aroma: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                  <input type="text" placeholder="Rasa" value={orgForm.rasa} onChange={(e) => setOrgForm({ ...orgForm, rasa: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                  <input type="text" placeholder="Tekstur" value={orgForm.tekstur} onChange={(e) => setOrgForm({ ...orgForm, tekstur: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                </div>
                <select value={orgForm.kelayakan} onChange={(e) => setOrgForm({ ...orgForm, kelayakan: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold">
                  <option value="Layak">Layak Distribusi</option>
                  <option value="Tidak Layak">Tidak Layak (Perlu Koreksi)</option>
                </select>
                <input type="text" placeholder="Nama Penguji (Ahli Gizi)" value={orgForm.penguji} onChange={(e) => setOrgForm({ ...orgForm, penguji: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <button type="submit" className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">
                  <Plus className="w-4 h-4" /> Simpan Hasil Uji
                </button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard title="Hasil Uji Organoleptik" subtitle={`${organoleptik.length} pengujian`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Tanggal & Menu</th>
                      <th className="px-4 py-3">Penilaian (W/A/R/T)</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {organoleptik.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada hasil uji organoleptik.</td></tr>
                    ) : organoleptik.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-gray-900 dark:text-white block">{o.nama_menu}</span>
                          <span className="text-[11px] text-gray-400">{o.tanggal} • Penguji: {o.penguji || "-"}</span>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-gray-600 dark:text-gray-300">{o.warna}, {o.aroma}, {o.rasa}, {o.tekstur}</td>
                        <td className="px-4 py-3"><Badge color={o.kelayakan === "Layak" ? "success" : "error"}>{o.kelayakan}</Badge></td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => deleteItem("/api/operasional/organoleptik", o.id, "uji organoleptik")} className="p-1.5 rounded-lg text-error-500 hover:bg-error-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 3. BANK SAMPEL MAKANAN */}
      {subTab === "sampel" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Simpan Sampel Makanan" subtitle="Standar keamanan pangan 2×24 jam">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void postItem("/api/operasional/sampel", sampelForm, "Sampel Makanan", () =>
                    setSampelForm((p) => ({ ...p, nama_menu: "" }))
                  );
                }}
                className="space-y-3"
              >
                <input type="date" required value={sampelForm.tanggal} onChange={(e) => setSampelForm({ ...sampelForm, tanggal: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="text" required placeholder="Kode Sampel" value={sampelForm.kode_sampel} onChange={(e) => setSampelForm({ ...sampelForm, kode_sampel: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-mono" />
                <input type="text" required placeholder="Nama Menu" value={sampelForm.nama_menu} onChange={(e) => setSampelForm({ ...sampelForm, nama_menu: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="Jam Simpan" value={sampelForm.jam_simpan} onChange={(e) => setSampelForm({ ...sampelForm, jam_simpan: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                  <input type="text" placeholder="Suhu" value={sampelForm.suhu_simpan} onChange={(e) => setSampelForm({ ...sampelForm, suhu_simpan: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-2.5 py-2 text-xs" />
                </div>
                <input type="text" placeholder="Petugas" value={sampelForm.petugas} onChange={(e) => setSampelForm({ ...sampelForm, petugas: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <button type="submit" className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">
                  <Plus className="w-4 h-4" /> Simpan Sampel
                </button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard title="Daftar Bank Sampel Makanan" subtitle={`${sampel.length} sampel`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Kode & Menu</th>
                      <th className="px-4 py-3">Penyimpanan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {sampel.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada sampel makanan.</td></tr>
                    ) : sampel.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold text-brand-700 dark:text-bgn-gold block">{s.kode_sampel}</span>
                          <span className="font-semibold text-gray-800 dark:text-gray-200">{s.nama_menu}</span>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-gray-500">{s.tanggal} {s.jam_simpan} ({s.suhu_simpan})</td>
                        <td className="px-4 py-3"><Badge color={s.status === "Disimpan" ? "info" : "light"}>{s.status}</Badge></td>
                        <td className="px-4 py-3 text-right space-x-1">
                          {s.status === "Disimpan" && (
                            <button type="button" onClick={() => handleDestroySample(s)} className="px-2 py-1 rounded-lg bg-gray-100 dark:bg-gray-800 text-[10px] font-bold">
                              Musnahkan
                            </button>
                          )}
                          <button type="button" onClick={() => deleteItem("/api/operasional/sampel", s.id, "sampel")} className="p-1.5 rounded-lg text-error-500 hover:bg-error-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 4. LPBP BARANG MASUK */}
      {subTab === "lpbp" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Buat LPBP" subtitle="Laporan Penerimaan Barang Pangan">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void postItem("/api/operasional/lpbp", lpbpForm, "LPBP", () =>
                    setLpbpForm((p) => ({ ...p, supplier: "", total_nilai: 0, catatan: "" }))
                  );
                }}
                className="space-y-3"
              >
                <input type="date" required value={lpbpForm.tanggal} onChange={(e) => setLpbpForm({ ...lpbpForm, tanggal: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="text" required placeholder="Nomor LPBP" value={lpbpForm.nomor_lpbp} onChange={(e) => setLpbpForm({ ...lpbpForm, nomor_lpbp: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-mono" />
                <input type="text" placeholder="Nama Supplier" value={lpbpForm.supplier} onChange={(e) => setLpbpForm({ ...lpbpForm, supplier: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="number" min="0" placeholder="Total Nilai (Rp)" value={lpbpForm.total_nilai} onChange={(e) => setLpbpForm({ ...lpbpForm, total_nilai: Number(e.target.value) || 0 })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <select value={lpbpForm.status} onChange={(e) => setLpbpForm({ ...lpbpForm, status: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold">
                  <option value="Diterima">Diterima Lengkap</option>
                  <option value="Ada Selisih">Ada Selisih / Kurang</option>
                </select>
                <input type="text" placeholder="Petugas Penerima" value={lpbpForm.penerima} onChange={(e) => setLpbpForm({ ...lpbpForm, penerima: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <button type="submit" className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">
                  <Plus className="w-4 h-4" /> Simpan LPBP
                </button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard title="Daftar LPBP" subtitle={`${lpbp.length} penerimaan`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">No. LPBP & Supplier</th>
                      <th className="px-4 py-3 text-right">Nilai</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {lpbp.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada catatan LPBP.</td></tr>
                    ) : lpbp.map((p) => (
                      <tr key={p.id}>
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold text-gray-900 dark:text-white block">{p.nomor_lpbp}</span>
                          <span className="text-[11px] text-gray-400">{p.tanggal} • {p.supplier || "-"}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold">Rp {Number(p.total_nilai || 0).toLocaleString("id-ID")}</td>
                        <td className="px-4 py-3"><Badge color={p.status === "Diterima" ? "success" : "warning"}>{p.status}</Badge></td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => deleteItem("/api/operasional/lpbp", p.id, "LPBP")} className="p-1.5 rounded-lg text-error-500 hover:bg-error-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}

      {/* 5. PENGELOLAAN LIMBAH / SAMPAH */}
      {subTab === "sampah" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard title="Catat Limbah Dapur" subtitle="Monitoring sampah organik & anorganik">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void postItem("/api/operasional/sampah", wasteForm, "Catatan Limbah", () =>
                    setWasteForm((p) => ({ ...p, berat_kg: 0 }))
                  );
                }}
                className="space-y-3"
              >
                <input type="date" required value={wasteForm.tanggal} onChange={(e) => setWasteForm({ ...wasteForm, tanggal: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <select value={wasteForm.jenis_limbah} onChange={(e) => setWasteForm({ ...wasteForm, jenis_limbah: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs">
                  <option value="Organik">Limbah Organik (Sisa Sayur/Makanan)</option>
                  <option value="Anorganik">Limbah Anorganik (Plastik/Kardus)</option>
                  <option value="Minyak Jelantah">Minyak Jelantah</option>
                </select>
                <input type="number" step="0.1" min="0" placeholder="Berat (kg)" value={wasteForm.berat_kg} onChange={(e) => setWasteForm({ ...wasteForm, berat_kg: Number(e.target.value) || 0 })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="text" placeholder="Metode Penanganan" value={wasteForm.penanganan} onChange={(e) => setWasteForm({ ...wasteForm, penanganan: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <input type="text" placeholder="Petugas" value={wasteForm.petugas} onChange={(e) => setWasteForm({ ...wasteForm, petugas: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                <button type="submit" className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">
                  <Plus className="w-4 h-4" /> Simpan Catatan Limbah
                </button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard title="Riwayat Pengelolaan Limbah" subtitle={`${waste.length} catatan`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Tanggal & Jenis</th>
                      <th className="px-4 py-3 text-right">Berat (kg)</th>
                      <th className="px-4 py-3">Penanganan</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {waste.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada catatan limbah dapur.</td></tr>
                    ) : waste.map((w) => (
                      <tr key={w.id}>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-gray-900 dark:text-white block">{w.jenis_limbah}</span>
                          <span className="text-[11px] text-gray-400">{w.tanggal} • {w.petugas || "-"}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold">{w.berat_kg} kg</td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{w.penanganan || "-"}</td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => deleteItem("/api/operasional/sampah", w.id, "catatan limbah")} className="p-1.5 rounded-lg text-error-500 hover:bg-error-50">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </SbTable>
            </SbCard>
          </div>
        </div>
      )}
    </div>
  );
}
