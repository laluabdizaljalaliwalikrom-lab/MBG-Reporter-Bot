"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import CardBox from "@/components/shared/CardBox";
import Badge from "@/components/ui/Badge";
import SbModal from "@/components/ui/SbModal";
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
  const [showManualModal, setShowManualModal] = useState(false);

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
      setShowManualModal(false);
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
    let dailyMap: Record<
      string,
      {
        is_active: boolean;
        porsi_kecil: number;
        porsi_besar: number;
        guru: number;
        balita: number;
        bumil: number;
        busui: number;
      }
    > = {};
    try {
      const dRes = await fetch(
        `/api/kelompok-penerima-manfaat/daily-state?date=${encodeURIComponent(tanggal)}`,
        { cache: "no-store" }
      );
      const dJson = await dRes.json();
      if (dJson?.status === "success" && dJson.data) {
        dailyMap = dJson.data;
      }
    } catch {
      // fallback to master list
    }

    const units = kelompokList
      .filter((k) => {
        const eff = k.id ? dailyMap[k.id] : undefined;
        return eff ? eff.is_active !== false : k.is_active !== false;
      })
      .map((k) => {
        const eff = k.id ? dailyMap[k.id] : undefined;
        const pk = eff ? eff.porsi_kecil : Number(k.porsi_kecil) || 0;
        const pb = eff ? eff.porsi_besar : Number(k.porsi_besar) || 0;
        const gr = eff ? eff.guru : Number(k.guru) || 0;
        const bl = eff ? eff.balita : Number(k.balita) || 0;
        const bm = eff ? eff.bumil : Number(k.bumil) || 0;
        const bs = eff ? eff.busui : Number(k.busui) || 0;
        return {
          kelompok_id: k.id || null,
          nama_unit: k.nama_kelompok,
          jumlah_ompreng: pk + pb + gr + bl + bm + bs,
        };
      });

    if (units.length === 0) {
      showToast(`Semua unit berstatus Libur (OFF) pada tanggal ${tanggal}.`, "info");
      return;
    }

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
  const terkirimCount = ompreng.filter(
    (o) => o.status === "Dikirim" || o.status === "Selesai" || o.status === "Kembali"
  ).length;
  const totalOmprengToday = ompreng.reduce((a, b) => a + (Number(b.jumlah_ompreng) || 0), 0);

  return (
    <div className="space-y-5">
      {/* UNIFIED SINGLE-BAR EXECUTIVE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
            Absensi &amp; Ompreng
          </h2>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="h-9 rounded-[7px] border border-border bg-card px-2.5 text-xs font-semibold text-foreground outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            title="Muat ulang"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] border border-border bg-card text-muted-foreground hover:bg-lightprimary hover:text-primary transition-all duration-150 active:scale-[0.98]"
          >
            <Icon icon="solar:refresh-linear" width={16} height={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {subTab === "relawan" ? (
            <>
              <button
                type="button"
                onClick={handleBulkFromUsers}
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] border border-border bg-card hover:bg-lightprimary hover:text-primary px-3.5 text-xs font-semibold text-foreground transition-all duration-150 active:scale-[0.98]"
              >
                <Icon icon="solar:check-read-linear" width={16} height={16} />
                <span>Hadir Semua Relawan</span>
              </button>
              <button
                type="button"
                onClick={() => setShowManualModal(true)}
                className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-3.5 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98]"
              >
                <Icon icon="solar:add-circle-linear" width={16} height={16} />
                <span>Catat Manual</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleInitOmpreng}
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-3.5 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98]"
            >
              <Icon icon="solar:delivery-linear" width={16} height={16} />
              <span>Muat {kelompokList.length} Unit Penerima</span>
            </button>
          )}
        </div>
      </div>

      {needsMigration && (
        <div className="rounded-[7px] border border-warning/30 bg-lightwarning p-3.5 flex items-start gap-3">
          <Icon icon="solar:danger-triangle-linear" width={20} height={20} className="text-warning shrink-0 mt-0.5" />
          <div className="text-xs text-foreground">
            <p className="font-semibold text-warning">Tabel Absensi &amp; Ompreng Belum Dibuat di Supabase</p>
            <p className="text-muted-foreground mt-0.5">
              Jalankan blok SQL <code>FASE 5: Absensi Relawan &amp; Pengiriman Ompreng</code> pada <code>schema.sql</code> di Supabase SQL Editor.
            </p>
          </div>
        </div>
      )}

      {/* 4 FLAT COMPACT TAILWINDADMIN KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Relawan Hadir</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsuccess text-success shrink-0">
              <Icon icon="solar:user-check-rounded-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-success">{hadirCount}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Hadir pada {tanggal}</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Absen</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightprimary text-primary shrink-0">
              <Icon icon="solar:users-group-rounded-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">{attendance.length}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Relawan &amp; staf tercatat</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Unit Terkirim</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightsecondary text-secondary shrink-0">
              <Icon icon="solar:delivery-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {terkirimCount} / {ompreng.length}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Progres pengiriman</p>
          </div>
        </div>

        <div className="rounded-[7px] border border-border bg-card p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Total Ompreng</span>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] bg-lightwarning text-warning shrink-0">
              <Icon icon="solar:bowl-spoon-linear" width={17} height={17} />
            </span>
          </div>
          <div>
            <p className="text-lg font-bold tabular-nums text-foreground">
              {totalOmprengToday.toLocaleString("id-ID")}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">Porsi terdistribusi hari ini</p>
          </div>
        </div>
      </div>

      {/* CLEAN UNDERLINE TAB NAVIGATION */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setSubTab("relawan")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            subTab === "relawan"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:user-check-rounded-linear" width={16} height={16} />
          <span>Absensi Relawan &amp; Staf</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
              subTab === "relawan" ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {attendance.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab("ompreng")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-all duration-150 ${
            subTab === "ompreng"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
          }`}
        >
          <Icon icon="solar:delivery-linear" width={16} height={16} />
          <span>Tracking Ompreng</span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums leading-none ${
              subTab === "ompreng" ? "bg-lightprimary text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {ompreng.length}
          </span>
        </button>
      </div>

      {/* 1. ABSENSI RELAWAN (FULL WIDTH TABLE + MODAL INPUT) */}
      {subTab === "relawan" && (
        <div className="animate-ui-enter rounded-[7px] border border-border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
            <div>
              <h5 className="text-sm font-semibold text-foreground">Daftar Kehadiran Relawan</h5>
              <p className="text-xs text-muted-foreground">
                {attendance.length} relawan &amp; staf tercatat pada {tanggal}
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-muted/50 border-b border-border text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="py-3 px-4">Nama Relawan</th>
                  <th className="py-3 px-4">Jam Kerja</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right w-20">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {attendance.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 px-4 text-center text-muted-foreground">
                      Belum ada absensi pada tanggal ini. Klik <strong>Hadir Semua Relawan</strong> atau <strong>Catat Manual</strong>.
                    </td>
                  </tr>
                ) : (
                  attendance.map((a) => (
                    <tr key={a.id} className="hover:bg-lightprimary/25 transition-colors">
                      <td className="py-3 px-4 font-semibold text-foreground">
                        {a.nama_relawan}
                      </td>
                      <td className="py-3 px-4 font-mono text-muted-foreground tabular-nums">
                        {a.clock_in || "-"} – {a.clock_out || "-"}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant="solid"
                          color={a.status === "Hadir" ? "success" : a.status === "Alpha" ? "error" : "warning"}
                          className="text-[11px] px-2.5 py-0.5"
                        >
                          {a.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteAttendance(a.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-muted-foreground hover:bg-lighterror hover:text-error transition-all duration-150 active:scale-[0.96]"
                          title="Hapus"
                        >
                          <Icon icon="solar:trash-bin-trash-linear" width={16} height={16} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL CATAT KEHADIRAN MANUAL */}
      <SbModal
        open={showManualModal}
        onClose={() => setShowManualModal(false)}
        title="Catat Kehadiran Manual"
        subtitle={`Tanggal absensi: ${tanggal}`}
        widthClassName="max-w-md"
      >
        <form onSubmit={handleSubmitRelawan} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Nama Relawan / Staf
            </label>
            <input
              type="text"
              required
              placeholder="Masukkan nama lengkap..."
              value={relawanForm.nama_relawan}
              onChange={(e) => setRelawanForm({ ...relawanForm, nama_relawan: e.target.value })}
              className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">Jam Masuk</label>
              <input
                type="text"
                value={relawanForm.clock_in}
                onChange={(e) => setRelawanForm({ ...relawanForm, clock_in: e.target.value })}
                className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs tabular-nums text-foreground outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">Jam Pulang</label>
              <input
                type="text"
                value={relawanForm.clock_out}
                onChange={(e) => setRelawanForm({ ...relawanForm, clock_out: e.target.value })}
                className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs tabular-nums text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">Status</label>
            <select
              value={relawanForm.status}
              onChange={(e) => setRelawanForm({ ...relawanForm, status: e.target.value })}
              className="h-10 sm:h-9 w-full rounded-[7px] border border-border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
            >
              <option value="Hadir">Hadir</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Alpha">Alpha</option>
            </select>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setShowManualModal(false)}
              className="inline-flex h-9 items-center justify-center rounded-[7px] border border-border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[7px] bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white transition-all duration-150 active:scale-[0.98]"
            >
              <Icon icon="solar:check-circle-linear" width={15} height={15} />
              <span>Simpan Kehadiran</span>
            </button>
          </div>
        </form>
      </SbModal>

      {/* 2. TRACKING PENGIRIMAN OMPRENG */}
      {subTab === "ompreng" && (
        <CardBox className="p-4 space-y-3">
          <div className="pb-3 border-b border-border">
            <h5 className="text-sm font-semibold text-foreground">
              Tracking Pengiriman Ompreng per Unit Penerima
            </h5>
            <p className="text-xs text-muted-foreground">Tanggal: {tanggal}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs font-semibold text-foreground">
                  <th className="py-2.5 px-3 ps-0">Unit Sekolah / Posyandu</th>
                  <th className="py-2.5 px-3 text-right">Ompreng</th>
                  <th className="py-2.5 px-3">Jam Kirim</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 pe-0 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ompreng.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      Belum ada daftar pengiriman untuk {tanggal}. Klik &quot;Muat {kelompokList.length} Unit Penerima&quot;.
                    </td>
                  </tr>
                ) : (
                  ompreng.map((row) => (
                    <tr key={row.id} className="hover:bg-lightprimary/40 transition-colors">
                      <td className="py-2.5 px-3 ps-0 font-semibold text-foreground">{row.nama_unit}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-foreground">
                        {row.jumlah_ompreng}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-muted-foreground">
                        {row.jam_kirim || "-"}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant="solid"
                          color={
                            row.status === "Kembali"
                              ? "success"
                              : row.status === "Selesai"
                              ? "primary"
                              : row.status === "Dikirim"
                              ? "info"
                              : "light"
                          }
                          className="text-[11px] px-2.5 py-0.5"
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 pe-0 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateOmprengStatus(row, "Dikirim")}
                            className="h-7 px-2.5 rounded-md bg-lightsecondary hover:bg-secondary hover:text-white text-secondary text-[11px] font-medium transition-colors"
                          >
                            Kirim
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateOmprengStatus(row, "Selesai")}
                            className="h-7 px-2.5 rounded-md bg-lightprimary hover:bg-primary hover:text-white text-primary text-[11px] font-medium transition-colors"
                          >
                            Selesai
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateOmprengStatus(row, "Kembali")}
                            className="inline-flex h-7 items-center gap-1 px-2.5 rounded-md bg-lightsuccess hover:bg-success hover:text-white text-success text-[11px] font-medium transition-colors"
                          >
                            <Icon icon="solar:check-circle-linear" width={13} height={13} />
                            <span>Kembali</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardBox>
      )}
    </div>
  );
}
