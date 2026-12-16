"use client";

import React from "react";
import type { PurchaseOrder } from "@/types/po";

interface PurchaseOrderReceiptPreviewProps {
  po: PurchaseOrder;
}

export default function PurchaseOrderReceiptPreview({ po }: PurchaseOrderReceiptPreviewProps) {
  return (
    <div className="w-full overflow-x-auto p-3 sm:p-6 flex justify-center bg-gray-100 dark:bg-gray-950">
      <div
        id="po-receipt-sheet"
        className="w-full max-w-[210mm] min-h-[275mm] bg-white text-black shadow-xl p-[12mm] sm:p-[14mm] flex flex-col justify-between leading-snug border border-gray-300"
        style={{ fontFamily: "'Times New Roman', 'Georgia', serif" }}
      >
        <div>
          {/* KOP SURAT FORMAL */}
          <div className="relative flex items-center justify-center pb-3">
            <div className="absolute left-0 top-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/logo-bgn.png"
                alt="Logo Badan Gizi Nasional"
                className="w-16 h-16 sm:w-[72px] sm:h-[72px] object-contain"
              />
            </div>

            <div className="w-full text-center px-16 sm:px-24 space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-gray-800">
                BADAN GIZI NASIONAL
              </p>
              <h2 className="text-[13px] sm:text-[14px] font-bold uppercase tracking-wide">
                SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)
              </h2>
              <h3 className="text-[12.5px] sm:text-[13.5px] font-bold uppercase">
                {po.sppg_nama || "LOMBOK TIMUR SIKUR SIKUR 2"}
              </h3>
              {po.nama_yayasan && (
                <h4 className="text-[11.5px] sm:text-[12px] font-bold uppercase text-gray-900">
                  {po.nama_yayasan}
                </h4>
              )}
              <p className="text-[9px] sm:text-[9.5px] text-gray-700 leading-tight pt-0.5 font-sans">
                {po.alamat_sppg ||
                  "JL. HAJI SINARAH IBRAHIM, SIKUR, KECAMATAN SIKUR, KABUPATEN LOMBOK TIMUR, NTB - 83662"}
              </p>
            </div>
          </div>

          {/* Garis Pembatas Ganda Formal */}
          <div className="border-b-[2.5px] border-black" />
          <div className="border-b border-black mt-[2px] mb-3.5" />

          {/* JUDUL FORM PENERIMAAN */}
          <div className="text-center mb-3.5 space-y-0.5">
            <h1 className="text-[13.5px] sm:text-[15px] font-bold uppercase underline underline-offset-4 tracking-wider">
              FORMULIR PENERIMAAN BAHAN MAKANAN (LPBP)
            </h1>
            <p className="text-[11px] font-semibold font-sans text-gray-800 pt-0.5">
              Referensi Nota PO : {po.nomor_po || "-"}
            </p>
          </div>

          {/* METADATA PENERIMAAN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[10px] sm:text-[10.5px] font-sans mb-3.5 p-2.5 rounded border border-gray-300 bg-gray-50/50">
            <div className="space-y-1">
              <div className="flex">
                <span className="w-28 font-bold text-gray-800 shrink-0">Unit SPPG</span>
                <span className="w-3 text-center">:</span>
                <span className="font-semibold">{po.sppg_nama || "-"}</span>
              </div>
              <div className="flex">
                <span className="w-28 font-bold text-gray-800 shrink-0">Kode SPPG</span>
                <span className="w-3 text-center">:</span>
                <span className="font-mono font-semibold">{po.id_sppg || "-"}</span>
              </div>
              <div className="flex">
                <span className="w-28 font-bold text-gray-800 shrink-0">Tanggal Terima</span>
                <span className="w-3 text-center">:</span>
                <span>___________________________</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex">
                <span className="w-28 font-bold text-gray-800 shrink-0">Supplier</span>
                <span className="w-3 text-center">:</span>
                <span className="font-bold">{po.kepada || "Tanpa Supplier"}</span>
              </div>
              <div className="flex">
                <span className="w-28 font-bold text-gray-800 shrink-0">Jadwal Drop</span>
                <span className="w-3 text-center">:</span>
                <span>{po.waktu_drop || "-"}</span>
              </div>
              <div className="flex">
                <span className="w-28 font-bold text-gray-800 shrink-0">Petugas Penerima</span>
                <span className="w-3 text-center">:</span>
                <span>___________________________</span>
              </div>
            </div>
          </div>

          {/* TABEL CHECKLIST PENERIMAAN */}
          <div className="w-full border border-black mb-4 overflow-hidden font-sans">
            <table className="w-full border-collapse text-[10px] sm:text-[10.5px]">
              <thead>
                <tr className="bg-gray-100 text-black font-bold uppercase text-center border-b border-black">
                  <th className="border-r border-black py-2 px-1 w-[5%]">NO</th>
                  <th className="border-r border-black py-2 px-2.5 text-left w-[31%]">
                    URAIAN BAHAN MAKANAN
                  </th>
                  <th className="border-r border-black py-2 px-1.5 w-[10%]">QTY PO</th>
                  <th className="border-r border-black py-2 px-1.5 w-[9%]">SATUAN</th>
                  <th className="border-r border-black py-2 px-1.5 w-[13%]">QTY DITERIMA</th>
                  <th className="border-r border-black py-2 px-1.5 w-[16%]">KONDISI (BAIK/RUSAK)</th>
                  <th className="py-2 px-2 w-[16%]">KETERANGAN / PARAF</th>
                </tr>
              </thead>
              <tbody>
                {po.items.length > 0 ? (
                  po.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-gray-400">
                      <td className="border-r border-black py-1 px-1 text-center font-medium">
                        {item.no || idx + 1}
                      </td>
                      <td className="border-r border-black py-1 px-2.5 text-left font-medium">
                        {item.uraian}
                      </td>
                      <td className="border-r border-black py-1 px-1.5 text-center font-bold tabular-nums">
                        {item.banyaknya}
                      </td>
                      <td className="border-r border-black py-1 px-1.5 text-center uppercase">
                        {item.satuan}
                      </td>
                      <td className="border-r border-black py-1 px-1.5 text-center text-gray-400">
                        ............
                      </td>
                      <td className="border-r border-black py-1 px-1.5 text-center text-[9px] text-gray-600">
                        [ ] Baik &nbsp; [ ] Kurang
                      </td>
                      <td className="py-1 px-2"></td>
                    </tr>
                  ))
                ) : (
                  <tr className="border-b border-black">
                    <td colSpan={7} className="py-6 text-center text-gray-500 italic">
                      Belum ada item bahan pada Nota PO ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* BLOK TANDA TANGAN 2 PIHAK (PENGIRIM & PENERIMA GUDANG SPPG) */}
        <div className="po-signature-block break-inside-avoid pt-3 pb-1 font-sans text-[10.5px] sm:text-[11px]">
          <div className="grid grid-cols-2 gap-8 text-center">
            <div className="space-y-0.5">
              <p className="text-gray-700">Diserahkan oleh,</p>
              <p className="font-bold text-black">Pengirim / Supplier</p>
              <div className="h-14" />
              <p className="font-bold underline underline-offset-2 uppercase">
                (........................................)
              </p>
            </div>

            <div className="space-y-0.5">
              <p className="text-gray-700">{po.kota_tanggal || "Lombok Timur, ..."}</p>
              <p className="font-bold text-black">Penerima / Petugas Gudang SPPG</p>
              <div className="h-14" />
              <p className="font-bold underline underline-offset-2 uppercase">
                (........................................)
              </p>
            </div>
          </div>

          <p className="text-[9.5px] text-gray-500 italic mt-3 text-center">
            * Checklist kesesuaian berat, jumlah, dan mutu bahan saat penerimaan sebelum dimasukkan ke ruang penyimpanan / pengolahan.
          </p>
        </div>
      </div>
    </div>
  );
}
