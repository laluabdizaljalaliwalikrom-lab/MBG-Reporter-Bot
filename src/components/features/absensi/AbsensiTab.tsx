"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import PageBreadCrumb from "@/components/common/PageBreadCrumb";
import CardBox from "@/components/shared/CardBox";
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
  const terkirimCount = ompreng.filter(
    (o) => o.status === "Dikirim" || o.status === "Selesai" || o.status === "Kembali"
  ).length;
  const totalOmprengToday = ompreng.reduce((a, b) => a + (Number(b.jumlah_ompreng) || 0), 0);

  return (
    <div className="space-y-4">
      <PageBreadCrumb pageTitle="Absensi & Ompreng" />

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

      {/* 4 COMPACT PASTEL KPI CARDS */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-[7px] bg-lightsuccess px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-success">Relawan Hadir</p>
            <h4 className="text-lg font-semibold text-success mt-0.5">{hadirCount}</h4>
          </div>
          <Icon icon="solar:user-check-rounded-linear" width={24} height={24} className="text-success opacity-80" />
        </div>

        <div className="rounded-[7px] bg-lightprimary px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-primary">Total Absen Tercatat</p>
            <h4 className="text-lg font-semibold text-primary mt-0.5">{attendance.length}</h4>
          </div>
          <Icon icon="solar:users-group-rounded-linear" width={24} height={24} className="text-primary opacity-80" />
        </div>

        <div className="rounded-[7px] bg-lightsecondary px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-secondary">Unit Ompreng Terkirim</p>
            <h4 className="text-lg font-semibold text-secondary mt-0.5">
              {terkirimCount} / {ompreng.length}
            </h4>
          </div>
          <Icon icon="solar:delivery-linear" width={24} height={24} className="text-secondary opacity-80" />
        </div>

        <div className="rounded-[7px] bg-lightwarning px-4 py-3 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-warning">Total Ompreng Hari Ini</p>
            <h4 className="text-lg font-semibold text-warning mt-0.5">
              {totalOmprengToday.toLocaleString("id-ID")}
            </h4>
          </div>
          <Icon icon="solar:bowl-spoon-linear" width={24} height={24} className="text-warning opacity-80" />
        </div>
      </div>

      {/* UNIFIED NAVIGATION & DATE BAR */}
      <div className="rounded-[7px] border border-border bg-card px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex rounded-md bg-muted p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab("relawan")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              subTab === "relawan"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon icon="solar:user-check-rounded-linear" width={15} height={15} />
            <span>Absensi Relawan &amp; Staf</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("ompreng")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              subTab === "ompreng"
                ? "bg-primary text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon icon="solar:delivery-linear" width={15} height={15} />
            <span>Tracking Ompreng</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="h-8 rounded-md border border-border bg-transparent px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            title="Muat ulang"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-lightprimary hover:text-primary transition-colors"
          >
            <Icon icon="solar:refresh-linear" width={15} height={15} className={loading ? "animate-spin" : ""} />
          </button>
          {subTab === "relawan" ? (
            <button
              type="button"
              onClick={handleBulkFromUsers}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-lightwarning hover:bg-warning hover:text-white px-3 text-xs font-medium text-warning transition-colors"
            >
              <Icon icon="solar:check-read-linear" width={15} height={15} />
              <span>Hadir Semua Relawan</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleInitOmpreng}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-3 text-xs font-medium text-white transition-colors"
            >
              <Icon icon="solar:delivery-linear" width={15} height={15} />
              <span>Muat {kelompokList.length} Unit Penerima</span>
            </button>
          )}
        </div>
      </div>

      {/* 1. ABSENSI RELAWAN */}
      {subTab === "relawan" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4">
            <CardBox className="p-4 space-y-3.5">
              <div className="pb-3 border-b border-border">
                <h5 className="text-sm font-semibold text-foreground">Catat Kehadiran</h5>
                <p className="text-xs text-muted-foreground">Tanggal: {tanggal}</p>
              </div>
              <form onSubmit={handleSubmitRelawan} className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Nama Relawan / Staf
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Masukkan nama lengkap..."
                    value={relawanForm.nama_relawan}
                    onChange={(e) => setRelawanForm({ ...relawanForm, nama_relawan: e.target.value })}
                    className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-medium text-foreground block mb-1">Jam Masuk</label>
                    <input
                      type="text"
                      value={relawanForm.clock_in}
                      onChange={(e) => setRelawanForm({ ...relawanForm, clock_in: e.target.value })}
                      className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-foreground block mb-1">Jam Pulang</label>
                    <input
                      type="text"
                      value={relawanForm.clock_out}
                      onChange={(e) => setRelawanForm({ ...relawanForm, clock_out: e.target.value })}
                      className="h-9 w-full rounded-md border border-border bg-transparent px-3 text-xs text-foreground outline-none focus:border-primary"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">Status</label>
                  <select
                    value={relawanForm.status}
                    onChange={(e) => setRelawanForm({ ...relawanForm, status: e.target.value })}
                    className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                  >
                    <option value="Hadir">Hadir</option>
                    <option value="Izin">Izin</option>
                    <option value="Sakit">Sakit</option>
                    <option value="Alpha">Alpha</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis text-xs font-medium text-white transition-colors"
                >
                  <Icon icon="solar:add-circle-linear" width={16} height={16} />
                  <span>Simpan Kehadiran</span>
                </button>
              </form>
            </CardBox>
          </div>

          <div className="lg:col-span-8">
            <CardBox className="p-4 space-y-3">
              <div className="pb-3 border-b border-border flex items-center justify-between">
                <div>
                  <h5 className="text-sm font-semibold text-foreground">Daftar Kehadiran Relawan</h5>
                  <p className="text-xs text-muted-foreground">
                    {attendance.length} tercatat pada {tanggal}
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-xs font-semibold text-foreground">
                      <th className="py-2.5 px-3 ps-0">Nama Relawan</th>
                      <th className="py-2.5 px-3">Jam</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 pe-0 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {attendance.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-muted-foreground">
                          Belum ada absensi pada tanggal ini.
                        </td>
                      </tr>
                    ) : (
                      attendance.map((a) => (
                        <tr key={a.id} className="hover:bg-lightprimary/40 transition-colors">
                          <td className="py-2.5 px-3 ps-0 font-semibold text-foreground">
                            {a.nama_relawan}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-muted-foreground">
                            {a.clock_in || "-"} – {a.clock_out || "-"}
                          </td>
                          <td className="py-2.5 px-3">
                            <Badge
                              variant="solid"
                              color={a.status === "Hadir" ? "success" : a.status === "Alpha" ? "error" : "warning"}
                              className="text-[11px] px-2.5 py-0.5"
                            >
                              {a.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-3 pe-0 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteAttendance(a.id)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-lighterror text-error hover:bg-error hover:text-white transition-colors"
                              title="Hapus"
                            >
                              <Icon icon="solar:trash-bin-trash-linear" width={14} height={14} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardBox>
          </div>
        </div>
      )}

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
