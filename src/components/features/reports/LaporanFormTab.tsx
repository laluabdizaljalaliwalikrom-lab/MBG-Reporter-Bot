"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import SbCard from "@/components/ui/SbCard";
import type { SppgData } from "@/types/sppg";
import type { Report } from "@/types/report";
import type { useReportForm } from "@/hooks/useReportForm";

interface LaporanFormTabProps {
  sppgList: SppgData[];
  reports: Report[];
  form: ReturnType<typeof useReportForm>;
}

export default function LaporanFormTab({
  sppgList,
  reports,
  form,
}: LaporanFormTabProps) {
  const {
    formSppgName,
    setFormSppgName,
    formTanggal,
    setFormTanggal,
    formMenu,
    setFormMenu,
    formPorsiBesar,
    setFormPorsiBesar,
    formPorsiKecil,
    setFormPorsiKecil,
    formBalita,
    setFormBalita,
    formBumil,
    setFormBumil,
    formBusui,
    setFormBusui,
    formGiziBesar,
    setFormGiziBesar,
    formGiziKecil,
    setFormGiziKecil,
    formImageBase64,
    formIsSubmitting,
    editingReportId,
    editingExistingPhotoUrl,
    resetReportForm,
    handleImageChange,
    handleSelectSppg,
    handleManualSubmit,
  } = form;

  const totalBeneficiaries =
    (formPorsiBesar || 0) +
    (formPorsiKecil || 0) +
    (formBalita || 0) +
    (formBumil || 0) +
    (formBusui || 0);

  const sentCount = reports.filter((r) => r.status === "Sent").length;
  const progressPercent = reports.length > 0 ? Math.round((sentCount / reports.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <SbCard
        title={editingReportId ? "Edit Laporan" : "Form Pembuatan Laporan Baru"}
        subtitle={
          editingReportId
            ? "Ubah data laporan yang sudah ada. Status laporan tidak akan berubah."
            : "Input data distribusi makanan harian dari SPPG. Harap verifikasi jumlah porsi sebelum disimpan."
        }
      >
        <form onSubmit={(e) => e.preventDefault()}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* --- LEFT COLUMN: INFO & BENEFICIARIES (7 COLS) --- */}
            <div className="lg:col-span-7 space-y-6">
              {/* Section 1: Data Laporan */}
              <div className="p-4 sm:p-5 bg-[#f8f9fc] dark:bg-gray-900 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-4">
                <div className="flex items-center gap-2 border-b border-[#e3e6f0] dark:border-gray-700 pb-2.5">
                  <span className="w-1 h-3.5 bg-[#4e73df]" />
                  <h4 className="text-xs font-bold text-[#4e73df] uppercase tracking-wide">
                    Informasi Umum SPPG
                  </h4>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Satuan Pelayanan SPPG
                    </label>
                    <select
                      value={
                        sppgList.some((s) => s.nama_sppg === formSppgName)
                          ? formSppgName
                          : formSppgName
                          ? "__custom__"
                          : ""
                      }
                      onChange={(e) => handleSelectSppg(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] text-xs cursor-pointer"
                    >
                      <option value="">-- Pilih SPPG Terdaftar --</option>
                      {sppgList.map((sppg) => (
                        <option key={sppg.id} value={sppg.nama_sppg}>
                          {sppg.nama_sppg}
                        </option>
                      ))}
                      <option value="__custom__">Input Manual / SPPG Baru...</option>
                    </select>
                    {(!sppgList.some((s) => s.nama_sppg === formSppgName) || formSppgName === "") && (
                      <input
                        type="text"
                        placeholder="Ketik nama SPPG manual..."
                        value={formSppgName}
                        onChange={(e) => setFormSppgName(e.target.value)}
                        className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] text-xs mt-2"
                      />
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Tanggal Distribusi
                    </label>
                    <input
                      type="date"
                      value={formTanggal}
                      onChange={(e) => setFormTanggal(e.target.value)}
                      onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] text-xs cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase tracking-wider">
                      Detail Menu Makanan
                    </label>
                    <textarea
                      placeholder="Contoh: Nasi Putih, Ayam Goreng Saos Padang, Tumis Buncis Wortel, Semangka..."
                      rows={2}
                      value={formMenu}
                      onChange={(e) => setFormMenu(e.target.value)}
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Jumlah Penerima */}
              <div className="p-4 sm:p-5 bg-[#f8f9fc] dark:bg-gray-900 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-[#e3e6f0] dark:border-gray-700 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-1 h-3.5 bg-[#1cc88a]" />
                    <h4 className="text-xs font-bold text-[#1cc88a] uppercase tracking-wide">
                      Jumlah Penerima Manfaat
                    </h4>
                  </div>
                  <div className="px-2.5 py-1 rounded-[0.35rem] bg-[#1cc88a]/10 border border-[#1cc88a]/30 text-[#1cc88a] font-bold text-[11px]">
                    Total: {totalBeneficiaries} Orang
                  </div>
                </div>

                {/* Sekolah */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#5a5c69] dark:text-gray-300 uppercase">
                      Porsi Besar (SD-SMP)
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={formPorsiBesar || ""}
                      onChange={(e) =>
                        setFormPorsiBesar(e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)))
                      }
                      min="0"
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#5a5c69] dark:text-gray-300 uppercase">
                      Porsi Kecil (PAUD-TK)
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={formPorsiKecil || ""}
                      onChange={(e) =>
                        setFormPorsiKecil(e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)))
                      }
                      min="0"
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#4e73df] focus:ring-1 focus:ring-[#4e73df] text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                {/* B3 Rentan */}
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#e3e6f0] dark:border-gray-700">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#f6c23e] uppercase">PMT Balita</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={formBalita || ""}
                      onChange={(e) =>
                        setFormBalita(e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)))
                      }
                      min="0"
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#f6c23e] focus:ring-1 focus:ring-[#f6c23e] text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#e74a3b] uppercase">PMT Bumil</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={formBumil || ""}
                      onChange={(e) =>
                        setFormBumil(e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)))
                      }
                      min="0"
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#e74a3b] focus:ring-1 focus:ring-[#e74a3b] text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[#36b9cc] uppercase">PMT Busui</label>
                    <input
                      type="number"
                      placeholder="0"
                      value={formBusui || ""}
                      onChange={(e) =>
                        setFormBusui(e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)))
                      }
                      min="0"
                      className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] dark:text-gray-200 outline-none focus:border-[#36b9cc] focus:ring-1 focus:ring-[#36b9cc] text-xs font-mono font-bold"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* --- RIGHT COLUMN: GIZI, PHOTO & ACTIONS (5 COLS) --- */}
            <div className="lg:col-span-5 space-y-6">
              {/* Nutrition Card */}
              <div className="p-4 sm:p-5 bg-[#f8f9fc] dark:bg-gray-900 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-4">
                <div className="flex items-center gap-2 border-b border-[#e3e6f0] dark:border-gray-700 pb-2.5">
                  <span className="w-1 h-3.5 bg-[#f6c23e]" />
                  <h4 className="text-xs font-bold text-[#f6c23e] uppercase tracking-wide">
                    Kandungan Gizi
                  </h4>
                </div>

                {/* Porsi Besar */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-[#4e73df] uppercase block">
                    Porsi Besar (SD-SMP)
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Energi
                      </label>
                      <input
                        type="number"
                        value={formGiziBesar.Energi || ""}
                        onChange={(e) =>
                          setFormGiziBesar({
                            ...formGiziBesar,
                            Energi: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Prot
                      </label>
                      <input
                        type="number"
                        value={formGiziBesar.Protein || ""}
                        onChange={(e) =>
                          setFormGiziBesar({
                            ...formGiziBesar,
                            Protein: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Lmk
                      </label>
                      <input
                        type="number"
                        value={formGiziBesar.Lemak || ""}
                        onChange={(e) =>
                          setFormGiziBesar({
                            ...formGiziBesar,
                            Lemak: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Krb
                      </label>
                      <input
                        type="number"
                        value={formGiziBesar.Karbohidrat || ""}
                        onChange={(e) =>
                          setFormGiziBesar({
                            ...formGiziBesar,
                            Karbohidrat: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Srt
                      </label>
                      <input
                        type="number"
                        value={formGiziBesar.Serat || ""}
                        onChange={(e) =>
                          setFormGiziBesar({
                            ...formGiziBesar,
                            Serat: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                  </div>
                </div>

                {/* Porsi Kecil */}
                <div className="space-y-2 pt-2 border-t border-[#e3e6f0] dark:border-gray-700">
                  <span className="text-[11px] font-bold text-[#1cc88a] uppercase block">
                    Porsi Kecil (PAUD-TK)
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Energi
                      </label>
                      <input
                        type="number"
                        value={formGiziKecil.Energi || ""}
                        onChange={(e) =>
                          setFormGiziKecil({
                            ...formGiziKecil,
                            Energi: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Prot
                      </label>
                      <input
                        type="number"
                        value={formGiziKecil.Protein || ""}
                        onChange={(e) =>
                          setFormGiziKecil({
                            ...formGiziKecil,
                            Protein: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Lmk
                      </label>
                      <input
                        type="number"
                        value={formGiziKecil.Lemak || ""}
                        onChange={(e) =>
                          setFormGiziKecil({
                            ...formGiziKecil,
                            Lemak: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Krb
                      </label>
                      <input
                        type="number"
                        value={formGiziKecil.Karbohidrat || ""}
                        onChange={(e) =>
                          setFormGiziKecil({
                            ...formGiziKecil,
                            Karbohidrat: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                    <div className="space-y-1 text-center">
                      <label className="text-[9px] font-bold text-[#5a5c69] dark:text-gray-400 uppercase block">
                        Srt
                      </label>
                      <input
                        type="number"
                        value={formGiziKecil.Serat || ""}
                        onChange={(e) =>
                          setFormGiziKecil({
                            ...formGiziKecil,
                            Serat: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)),
                          })
                        }
                        onFocus={(e) => e.target.select()}
                        className="w-full p-1.5 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[11px] font-mono font-bold text-[#5a5c69] dark:text-gray-200 text-center outline-none focus:border-[#4e73df]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Photo Upload & Action Buttons */}
              <div className="p-4 sm:p-5 bg-[#f8f9fc] dark:bg-gray-900 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem] shadow-sm space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#5a5c69] dark:text-gray-300 uppercase block">
                    Foto Makanan Hari Ini
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="w-full p-2 bg-white dark:bg-gray-800 border border-[#d1d3e2] dark:border-gray-700 rounded-[0.35rem] text-[#6e707e] text-xs cursor-pointer file:mr-3 file:py-1 file:px-3 file:rounded-[0.25rem] file:border-0 file:text-xs file:font-bold file:bg-[#4e73df] file:text-white"
                  />
                  {formImageBase64 ? (
                    <div className="flex items-center gap-3 p-2 bg-[#1cc88a]/10 border border-[#1cc88a]/30 rounded-[0.35rem]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={formImageBase64}
                        alt="Preview"
                        className="w-12 h-12 object-cover rounded-[0.25rem] border border-[#1cc88a]/30"
                      />
                      <span className="text-[11px] text-[#1cc88a] font-bold">Foto baru siap diunggah</span>
                    </div>
                  ) : editingExistingPhotoUrl ? (
                    <div className="flex items-center gap-3 p-2 bg-white dark:bg-gray-800 border border-[#e3e6f0] dark:border-gray-700 rounded-[0.35rem]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={editingExistingPhotoUrl}
                        alt="Foto saat ini"
                        className="w-12 h-12 object-cover rounded-[0.25rem]"
                      />
                      <span className="text-[11px] text-[#858796] dark:text-gray-400">
                        Foto saat ini dipertahankan
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#e3e6f0] dark:border-gray-700">
                  <button
                    type="button"
                    onClick={resetReportForm}
                    className="px-4 py-2 bg-[#858796] hover:bg-[#717384] text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors"
                  >
                    {editingReportId ? "Batal" : "Reset"}
                  </button>
                  <button
                    type="button"
                    disabled={formIsSubmitting}
                    onClick={handleManualSubmit}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-[#4e73df] hover:bg-[#2e59d9] text-white rounded-[0.35rem] text-xs font-bold shadow-sm transition-colors disabled:opacity-60"
                  >
                    {formIsSubmitting && <RefreshCw size={14} className="animate-spin" />}
                    <span>
                      {formIsSubmitting
                        ? "Memproses..."
                        : editingReportId
                        ? "Simpan Perubahan"
                        : "Pratinjau Laporan"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </SbCard>

      {/* Laporan Statistics Preview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SbCard title="Laporan Terbaru (Hari Ini)" subtitle="3 aktivitas SPPG terakhir">
          <div className="space-y-2">
            {reports.slice(0, 3).map((rep) => (
              <div
                key={rep.id}
                className="p-3 bg-white dark:bg-gray-900 rounded-[0.35rem] border border-[#e3e6f0] dark:border-gray-700 flex items-center justify-between shadow-sm"
              >
                <div>
                  <p className="text-xs font-bold text-[#4e73df]">{rep.sppgName}</p>
                  <p className="text-[11px] text-[#858796] dark:text-gray-400">
                    {rep.totalBeneficiaries} Penerima • {rep.location}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-[0.25rem] text-[10px] font-bold text-white ${
                    rep.status === "Draft"
                      ? "bg-[#f6c23e]"
                      : rep.status === "Approved"
                      ? "bg-[#4e73df]"
                      : "bg-[#1cc88a]"
                  }`}
                >
                  {rep.status}
                </span>
              </div>
            ))}
          </div>
        </SbCard>

        <SbCard
          title="Persentase Pengiriman Laporan"
          subtitle="Total laporan yang telah berhasil dikirim (Sent) ke pusat."
        >
          <div className="space-y-3 pt-1">
            <div className="flex justify-between text-xs font-bold text-[#5a5c69] dark:text-gray-300">
              <span>Progress Laporan</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="w-full bg-[#eaecf4] dark:bg-gray-700 h-4 rounded-[0.35rem] overflow-hidden">
              <div
                className="bg-[#1cc88a] h-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-[#858796] dark:text-gray-400 text-center">
              {sentCount} dari {reports.length} laporan selesai dikirim.
            </p>
          </div>
        </SbCard>
      </div>
    </div>
  );
}
