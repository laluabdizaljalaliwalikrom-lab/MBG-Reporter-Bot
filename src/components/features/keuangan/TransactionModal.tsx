"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@iconify/react";
import {
  BPK_JENIS_BUKU_OPTIONS,
  BPK_KAS_AKUN_OPTIONS,
  formatRupiah,
  type PoSummaryRow,
} from "./finance-utils";

export interface TransactionFormState {
  po_id: string;
  tanggal: string;
  nomor_bukti: string;
  uraian: string;
  debet: number;
  kredit: number;
  kas_akun: "bp_bank" | "bp_petty";
  buku_pembantu: string;
  penerima_dana: string;
  catatan: string;
}

interface TransactionModalProps {
  open: boolean;
  isEditing: boolean;
  saving?: boolean;
  form: TransactionFormState;
  poList: PoSummaryRow[];
  onChange: (next: TransactionFormState) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const emptySubscribe = () => () => {};

export default function TransactionModal({
  open,
  isEditing,
  saving = false,
  form,
  poList,
  onChange,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [flowMode, setFlowMode] = useState<"KELUAR" | "MASUK" | "MUTASI">(() =>
    form.buku_pembantu === "mutasi_kas"
      ? "MUTASI"
      : Number(form.debet) > 0
      ? "MASUK"
      : "KELUAR"
  );

  // Only sync initial flowMode when the modal opens (not on every field edit!)
  useEffect(() => {
    if (!open) return;
    const nextMode: "KELUAR" | "MASUK" | "MUTASI" =
      form.buku_pembantu === "mutasi_kas"
        ? "MUTASI"
        : Number(form.debet) > 0 || form.buku_pembantu === "banper"
        ? "MASUK"
        : "KELUAR";
    const t = setTimeout(() => setFlowMode(nextMode), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, mounted, onClose]);

  if (!open || !mounted) return null;

  const nominalVal = flowMode === "MASUK" ? Number(form.debet || 0) : Number(form.kredit || 0);

  const handleModeSwitch = (mode: "KELUAR" | "MASUK" | "MUTASI") => {
    setFlowMode(mode);
    const amount = Number(form.debet || form.kredit || 0);
    if (mode === "MASUK") {
      onChange({
        ...form,
        debet: amount,
        kredit: 0,
        buku_pembantu: "banper",
        uraian: form.uraian || "Penerimaan Dana Bantuan Pemerintah",
      });
    } else if (mode === "MUTASI") {
      onChange({
        ...form,
        debet: 0,
        kredit: amount,
        buku_pembantu: "mutasi_kas",
        kas_akun: "bp_bank",
        uraian: form.uraian || "Tarik Tunai Bank ke Petty Cash",
      });
    } else {
      onChange({
        ...form,
        debet: 0,
        kredit: amount,
        buku_pembantu:
          form.buku_pembantu === "banper" || form.buku_pembantu === "mutasi_kas"
            ? "bp_bahan"
            : form.buku_pembantu,
      });
    }
  };

  const handleNominalChange = (val: number) => {
    const clean = Math.max(0, Number(val) || 0);
    if (flowMode === "MASUK") {
      onChange({ ...form, debet: clean, kredit: 0 });
    } else {
      onChange({ ...form, debet: 0, kredit: clean });
    }
  };

  const handleSelectPo = (pid: string) => {
    const po = poList.find((p) => p.id === pid);
    if (!po) {
      onChange({ ...form, po_id: "" });
      return;
    }
    const isOps =
      String(po.id_sppg || "").toUpperCase() === "OPERASIONAL" ||
      String(po.jenis || "").toUpperCase() === "OPERASIONAL";
    setFlowMode("KELUAR");
    onChange({
      ...form,
      po_id: pid,
      tanggal: (po.tanggal_po || form.tanggal).slice(0, 10),
      nomor_bukti: po.nomor_po,
      uraian: `${isOps ? "Pembelian Barang Operasional" : "Pembelian Bahan Baku"} - Nota No. ${po.nomor_po} (${po.kepada})`,
      debet: 0,
      kredit: Number(po.total || 0),
      penerima_dana: po.kepada || "",
      buku_pembantu: isOps ? "bp_operasional" : "bp_bahan",
      kas_akun: "bp_bank",
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-xl max-h-[92vh] overflow-hidden rounded-[7px] border border-border bg-card text-card-foreground shadow-xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-lightprimary text-primary">
              <Icon icon="solar:bill-list-linear" width={20} height={20} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {isEditing ? "Edit Transaksi Keuangan" : "Catat Transaksi Baru"}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Otomatis tercatat ke BKU, Buku Pembantu Kas/Bank, dan Laporan BPK.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-lightprimary hover:text-primary transition-colors"
            aria-label="Tutup"
          >
            <Icon icon="solar:close-circle-linear" width={20} height={20} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. Segmented Flow Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground block">
              Jenis Arus Kas
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "KELUAR", label: "Pengeluaran", sub: "Kredit (Belanja)", icon: "solar:arrow-right-up-linear", activeCls: "border-error bg-lighterror text-error" },
                  { id: "MASUK", label: "Penerimaan", sub: "Debet (Banper)", icon: "solar:arrow-left-down-linear", activeCls: "border-success bg-lightsuccess text-success" },
                  { id: "MUTASI", label: "Mutasi Kas", sub: "Bank ↔ Petty", icon: "solar:transfer-horizontal-linear", activeCls: "border-primary bg-lightprimary text-primary" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleModeSwitch(m.id)}
                  className={`rounded-[7px] border p-2.5 text-left transition-all flex items-center gap-2 ${
                    flowMode === m.id
                      ? `${m.activeCls} ring-1 ring-current`
                      : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/40"
                  }`}
                >
                  <Icon icon={m.icon} width={18} height={18} className="shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-tight">{m.label}</p>
                    <p className="text-[11px] opacity-80 truncate">{m.sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Quick PO Pull (only on Pengeluaran & new entry) */}
          {flowMode === "KELUAR" && !isEditing && poList.length > 0 && (
            <div className="rounded-[7px] border border-dashed border-primary/40 bg-lightprimary/30 p-3 space-y-1.5">
              <label className="text-[11px] font-semibold text-primary flex items-center gap-1.5">
                <Icon icon="solar:document-add-linear" width={14} height={14} />
                Isi Cepat dari Nota PO (Opsional)
              </label>
              <select
                value={form.po_id}
                onChange={(e) => handleSelectPo(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="">-- Pilih Nota Pesanan (PO) untuk isi otomatis --</option>
                {poList.map((po) => (
                  <option key={po.id} value={po.id}>
                    {(po.tanggal_po || "").slice(0, 10)} · {po.nomor_po} — {po.kepada} ({formatRupiah(po.total)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* 2. Nominal Highlight Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground">
                Nominal Transaksi (Rp) <span className="text-error">*</span>
              </label>
              <span className="text-xs font-mono font-bold text-primary">
                {formatRupiah(nominalVal)}
              </span>
            </div>
            <input
              type="number"
              required
              min={1}
              step="any"
              placeholder="0"
              value={nominalVal || ""}
              onChange={(e) => handleNominalChange(Number(e.target.value))}
              className="h-11 w-full rounded-md border border-border bg-card px-3.5 text-lg font-mono font-bold text-foreground outline-none focus:border-primary"
            />
          </div>

          {/* 3. Tanggal & Nomor Bukti */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground block">
                Tanggal <span className="text-error">*</span>
              </label>
              <input
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => onChange({ ...form, tanggal: e.target.value })}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-foreground block">
                Nomor Bukti / Nota
              </label>
              <input
                type="text"
                placeholder="Contoh: 003/NP-BGN/SPPG/XI/2026"
                value={form.nomor_bukti}
                onChange={(e) => onChange({ ...form, nomor_bukti: e.target.value })}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs font-mono text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* 4. Pos Buku Pembantu & Akun Kas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {flowMode !== "MUTASI" && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground block">
                  Pos / Jenis Buku Pembantu
                </label>
                <select
                  value={form.buku_pembantu}
                  onChange={(e) => onChange({ ...form, buku_pembantu: e.target.value })}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary"
                >
                  {BPK_JENIS_BUKU_OPTIONS.filter((o) =>
                    flowMode === "MASUK"
                      ? o.id === "banper" || o.id === "bp_pajak" || o.id === "bp_lainnya"
                      : o.id !== "mutasi_kas" && o.id !== "banper"
                  ).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.kode} — {b.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {flowMode === "MUTASI" ? (
              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[7px] border border-primary/30 bg-lightprimary/25 p-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-primary block">
                    Dari Kas (Sumber)
                  </label>
                  <select
                    value={form.kas_akun}
                    onChange={(e) => {
                      const src = e.target.value as "bp_bank" | "bp_petty";
                      onChange({
                        ...form,
                        kas_akun: src,
                        buku_pembantu: "mutasi_kas",
                        debet: 0,
                        kredit: Number(form.kredit || form.debet || 0),
                      });
                    }}
                    className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                  >
                    {BPK_KAS_AKUN_OPTIONS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.kode} — {k.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground block">
                    Ke Kas (Tujuan Otomatis)
                  </label>
                  <div className="h-9 w-full rounded-md border border-border bg-muted/60 px-3 flex items-center text-xs font-semibold text-foreground">
                    {form.kas_akun === "bp_bank"
                      ? "1101 — Petty Cash / Cash in Hand"
                      : "1102 — Kas di Bank"}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground block">
                  {flowMode === "MASUK"
                    ? "Masuk ke Akun Kas"
                    : "Keluar dari Akun Kas"}
                </label>
                <select
                  value={form.kas_akun}
                  onChange={(e) =>
                    onChange({ ...form, kas_akun: e.target.value as "bp_bank" | "bp_petty" })
                  }
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary"
                >
                  {BPK_KAS_AKUN_OPTIONS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.kode} — {k.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 5. Uraian & Penerima Dana */}
          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground block">
              Uraian Transaksi <span className="text-error">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Contoh: Pembelian Bahan Baku Ayam & Sayur - Nota 003"
              value={form.uraian}
              onChange={(e) => onChange({ ...form, uraian: e.target.value })}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-foreground block">
              Penerima Dana / Supplier (Opsional)
            </label>
            <input
              type="text"
              placeholder="Nama supplier, relawan, atau instansi"
              value={form.penerima_dana}
              onChange={(e) => onChange({ ...form, penerima_dana: e.target.value })}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-md border border-border bg-card hover:bg-muted px-4 text-xs font-medium text-foreground transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50"
            >
              <Icon
                icon={saving ? "solar:refresh-linear" : "solar:check-circle-linear"}
                width={15}
                height={15}
                className={saving ? "animate-spin" : ""}
              />
              <span>
                {saving
                  ? "Menyimpan..."
                  : isEditing
                  ? "Simpan Perubahan"
                  : "Simpan Transaksi"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
