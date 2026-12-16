"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Trash2,
  Truck,
  UserCheck,
  Users,
} from "lucide-react";
import SbPageHeader from "@/components/ui/SbPageHeader";
import SbStatCard from "@/components/ui/SbStatCard";
import SbCard from "@/components/ui/SbCard";
import SbTable from "@/components/ui/SbTable";
import Badge from "@/components/ui/Badge";
import type { SppgData } from "@/types/sppg";
import type { KelompokData } from "@/types/penerima";
import type { ToastCallback } from "@/types/dashboard";

interface AttendanceRow {
  id: string;
  nama_relawan: string;
  tanggal: string;
  clock_in: string;
  clock_out: string;
  status: string;
  catatan: string;
}

interface OmprengRow {
  id: string;
  nama_unit: string;
  tanggal: string;
  jumlah_ompreng: number;
  status: string;
  jam_kirim: string;
  driver: string;
}

interface AbsensiTabProps {
  sppgList: SppgData[];
  kelompokList: KelompokData[];
  showToast: ToastCallback;
}

export default function AbsensiTab({ sppgList, kelompokList, showToast }: AbsensiTabProps) {
  const [subTab, setSubTab] = useState<"relawan" | "ompreng">("relawan");
  const [tanggal, setTanggal] = useState(new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);

  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [ompreng, setOmpreng] = useState<OmprengRow[]>([]);

  const [relawanForm, setRelawanForm] = useState({
    nama_relawan: "",
    clock_in: "04:00",
    clock_out: "14:00",
    status: "Hadir",
    catatan: "",
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, oRes] = await Promise.all([
        fetch(`/api/absensi/relawan?tanggal=${encodeURIComponent(tanggal)}`).then((r) => r.json()),
        fetch(`/api/absensi/ompreng?tanggal=${encodeURIComponent(tanggal)}`).then((r) => r.json()),
      ]);
      setNeedsMigration(Boolean(aRes.needsMigration || oRes.needsMigration));
      if (aRes.status === "success") setAttendance(aRes.data || []);
      if (oRes.status === "success") setOmpreng(oRes.data || []);
    } catch {
      showToast("Gagal memuat data absensi.", "error");
    } finally {
      setLoading(false);
    }
  }, [tanggal, showToast]);

  useEffect(() => {
    const t = setTimeout(() => void fetchAll(), 0);
    return () => clearTimeout(t);
  }, [fetchAll]);

  const sppgId = sppgList[0]?.id || null;

  const handleSubmitRelawan = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/absensi/relawan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...relawanForm, tanggal, sppg_id: sppgId }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast("Absensi relawan dicatat!", "success");
      setRelawanForm((p) => ({ ...p, nama_relawan: "", catatan: "" }));
      void fetchAll();
    } else {
      showToast(json.message || "Gagal menyimpan absensi.", "error");
    }
  };

  const handleBulkFromUsers = async () => {
    try {
      const uRes = await fetch("/api/sistem/users").then((r) => r.json());
      const users = (uRes.data || []) as Array<{ id: string; nama_lengkap: string; status: string }>;
      const activeUsers = users.filter((u) => u.status === "Aktif");
      if (activeUsers.length === 0) {
        showToast("Belum ada relawan aktif di Manajemen Sistem -> User & Relawan.", "info");
        return;
      }
      const existingNames = new Set(attendance.map((a) => a.nama_relawan.toLowerCase()));
      const items = activeUsers
        .filter((u) => !existingNames.has(u.nama_lengkap.toLowerCase()))
        .map((u) => ({
          sppg_id: sppgId,
          user_id: u.id,
          nama_relawan: u.nama_lengkap,
          tanggal,
          clock_in: "04:00",
          status: "Hadir",
        }));
      if (items.length === 0) {
        showToast("Semua relawan aktif sudah diabsen hari ini.", "info");
        return;
      }
      const res = await fetch("/api/absensi/relawan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (res.ok) {
        showToast(`${items.length} relawan ditandai Hadir!`, "success");
        void fetchAll();
      }
    } catch {
      showToast("Gagal melakukan absen massal.", "error");
    }
  };

  const handleInitOmpreng = async () => {
    if (kelompokList.length === 0) {
      showToast("Belum ada unit penerima di tab Penerima Manfaat.", "error");
      return;
    }
    const units = kelompokList.map((k) => ({
      kelompok_id: k.id || null,
      nama_unit: k.nama_kelompok,
      jumlah_ompreng:
        (Number(k.porsi_kecil) || 0) +
        (Number(k.porsi_besar) || 0) +
        (Number(k.guru) || 0) +
        (Number(k.balita) || 0) +
        (Number(k.bumil) || 0) +
        (Number(k.busui) || 0),
    }));
    const res = await fetch("/api/absensi/ompreng", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sppg_id: sppgId, tanggal, units }),
    });
    const json = await res.json();
    if (res.ok && json.status === "success") {
      showToast(json.message, "success");
      void fetchAll();
    } else {
      showToast(json.message || "Gagal memuat unit ompreng.", "error");
    }
  };

  const handleUpdateOmprengStatus = async (row: OmprengRow, nextStatus: string) => {
    const res = await fetch("/api/absensi/ompreng", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: row.id, status: nextStatus }),
    });
    if (res.ok) {
      showToast(`Status ${row.nama_unit}: ${nextStatus}`, "success");
      void fetchAll();
    }
  };

  const handleDeleteAttendance = async (id: string) => {
    const res = await fetch(`/api/absensi/relawan?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Catatan absensi dihapus.", "success");
      void fetchAll();
    }
  };

  const hadirCount = attendance.filter((a) => a.status === "Hadir").length;
  const terkirimCount = ompreng.filter((o) => o.status === "Dikirim" || o.status === "Selesai" || o.status === "Kembali").length;

  return (
    <div className="space-y-6">
      <SbPageHeader
        title="Absensi Relawan & Pengiriman Ompreng"
        subtitle="Catat kehadiran harian staf/relawan SPPG dan pantau status pengantaran ompreng ke 30 sekolah/posyandu."
        icon={<UserCheck className="w-5 h-5" />}
        actions={
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs font-semibold"
            />
            <button
              type="button"
              onClick={fetchAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        }
      />

      {needsMigration && (
        <div className="rounded-2xl border border-bgn-gold/50 bg-bgn-gold-50 dark:bg-bgn-gold/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-bgn-gold-600 dark:text-bgn-gold shrink-0 mt-0.5" />
          <div className="text-xs text-gray-700 dark:text-gray-200">
            <p className="font-bold text-bgn-navy dark:text-bgn-gold">Tabel Fase 5 Belum Dibuat di Supabase</p>
            <p>Jalankan blok SQL <code className="font-mono font-bold">FASE 5: Absensi Relawan &amp; Pengiriman Ompreng</code> pada <code className="font-mono font-bold">schema.sql</code> di Supabase SQL Editor (pilih Run without RLS).</p>
          </div>
        </div>
      )}

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SbStatCard label="Relawan Hadir" value={hadirCount} tone="success" icon={<UserCheck className="w-6 h-6" />} />
        <SbStatCard label="Total Absen Tercatat" value={attendance.length} tone="primary" icon={<Users className="w-6 h-6" />} />
        <SbStatCard label="Unit Ompreng Terkirim" value={`${terkirimCount} / ${ompreng.length}`} tone="info" icon={<Truck className="w-6 h-6" />} />
        <SbStatCard
          label="Total Ompreng Hari Ini"
          value={ompreng.reduce((a, b) => a + (Number(b.jumlah_ompreng) || 0), 0).toLocaleString("id-ID")}
          tone="warning"
          icon={<Clock className="w-6 h-6" />}
        />
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-1">
        <button
          type="button"
          onClick={() => setSubTab("relawan")}
          className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
            subTab === "relawan" ? "bg-brand-500 text-white" : "text-gray-500"
          }`}
        >
          Absensi Relawan & Staf
        </button>
        <button
          type="button"
          onClick={() => setSubTab("ompreng")}
          className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
            subTab === "ompreng" ? "bg-brand-500 text-white" : "text-gray-500"
          }`}
        >
          Distribusi & Tracking Ompreng
        </button>
      </div>

      {/* 1. ABSENSI RELAWAN */}
      {subTab === "relawan" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SbCard
              title="Catat Kehadiran"
              subtitle={`Tanggal: ${tanggal}`}
              actions={
                <button
                  type="button"
                  onClick={handleBulkFromUsers}
                  className="px-2.5 py-1.5 rounded-lg bg-bgn-gold text-bgn-navy text-[11px] font-bold hover:bg-bgn-gold-600"
                >
                  Hadir Semua Relawan
                </button>
              }
            >
              <form onSubmit={handleSubmitRelawan} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Nama Relawan / Staf"
                  value={relawanForm.nama_relawan}
                  onChange={(e) => setRelawanForm({ ...relawanForm, nama_relawan: e.target.value })}
                  className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" placeholder="Jam Masuk" value={relawanForm.clock_in} onChange={(e) => setRelawanForm({ ...relawanForm, clock_in: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                  <input type="text" placeholder="Jam Pulang" value={relawanForm.clock_out} onChange={(e) => setRelawanForm({ ...relawanForm, clock_out: e.target.value })} className="rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs" />
                </div>
                <select value={relawanForm.status} onChange={(e) => setRelawanForm({ ...relawanForm, status: e.target.value })} className="w-full rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900 px-3 py-2 text-xs font-bold">
                  <option value="Hadir">Hadir</option>
                  <option value="Izin">Izin</option>
                  <option value="Sakit">Sakit</option>
                  <option value="Alpha">Alpha</option>
                </select>
                <button type="submit" className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 py-2.5 text-xs font-bold text-white">
                  <Plus className="w-4 h-4" /> Simpan Kehadiran
                </button>
              </form>
            </SbCard>
          </div>
          <div className="lg:col-span-8">
            <SbCard title="Daftar Kehadiran Relawan" subtitle={`${attendance.length} tercatat pada ${tanggal}`}>
              <SbTable>
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3">Nama Relawan</th>
                      <th className="px-4 py-3">Jam</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {attendance.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Belum ada absensi pada tanggal ini.</td></tr>
                    ) : attendance.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{a.nama_relawan}</td>
                        <td className="px-4 py-3 font-mono text-[11px]">{a.clock_in || "-"} – {a.clock_out || "-"}</td>
                        <td className="px-4 py-3">
                          <Badge color={a.status === "Hadir" ? "success" : a.status === "Alpha" ? "error" : "warning"}>{a.status}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => handleDeleteAttendance(a.id)} className="p-1.5 rounded-lg text-error-500 hover:bg-error-50">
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

      {/* 2. TRACKING PENGIRIMAN OMPRENG */}
      {subTab === "ompreng" && (
        <SbCard
          title="Tracking Pengiriman Ompreng per Unit Penerima"
          subtitle={`Tanggal: ${tanggal}`}
          actions={
            <button
              type="button"
              onClick={handleInitOmpreng}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-700 px-3.5 py-2 text-xs font-bold text-white"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Muat {kelompokList.length} Unit Penerima</span>
            </button>
          }
        >
          <SbTable>
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 dark:bg-gray-800/80 text-[11px] uppercase font-bold text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
                <tr>
                  <th className="px-4 py-3">Unit Sekolah / Posyandu</th>
                  <th className="px-4 py-3 text-right">Ompreng</th>
                  <th className="px-4 py-3">Jam Kirim</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {ompreng.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                      Belum ada daftar pengiriman untuk {tanggal}. Klik &quot;Muat {kelompokList.length} Unit Penerima&quot;.
                    </td>
                  </tr>
                ) : ompreng.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-semibold text-gray-900 dark:text-white">{row.nama_unit}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold">{row.jumlah_ompreng}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-gray-500">{row.jam_kirim || "-"}</td>
                    <td className="px-4 py-3">
                      <Badge color={row.status === "Kembali" ? "success" : row.status === "Selesai" ? "primary" : row.status === "Dikirim" ? "info" : "light"}>
                        {row.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button type="button" onClick={() => handleUpdateOmprengStatus(row, "Dikirim")} className="px-2 py-1 rounded-lg bg-blue-light-50 text-blue-light-600 text-[10px] font-bold">
                        Kirim
                      </button>
                      <button type="button" onClick={() => handleUpdateOmprengStatus(row, "Selesai")} className="px-2 py-1 rounded-lg bg-brand-50 text-brand-700 text-[10px] font-bold">
                        Selesai
                      </button>
                      <button type="button" onClick={() => handleUpdateOmprengStatus(row, "Kembali")} className="px-2 py-1 rounded-lg bg-success-50 text-success-700 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Kembali
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SbTable>
        </SbCard>
      )}
    </div>
  );
}
