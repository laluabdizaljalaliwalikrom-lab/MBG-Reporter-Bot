"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@iconify/react";
import Badge from "@/components/ui/Badge";
import { BPK_SALDO_ACCOUNTS, formatRupiah, type BpkSummary } from "./finance-utils";

interface SaldoAwalModalProps {
  open: boolean;
  saving: boolean;
  bpk: BpkSummary;
  getBal: (akun: string) => number;
  onOverrideChange: (akun: string, value: number) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const emptySubscribe = () => () => {};

export default function SaldoAwalModal({
  open,
  saving,
  bpk,
  getBal,
  onOverrideChange,
  onClose,
  onSubmit,
}: SaldoAwalModalProps) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [showTaxAccounts, setShowTaxAccounts] = useState(false);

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

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-hidden rounded-[7px] border border-border bg-card text-card-foreground shadow-xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-lightprimary text-primary">
              <Icon icon="solar:wallet-money-linear" width={20} height={20} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Pengaturan Saldo Awal Buku (Format BPK)
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Aturan BPK: 1000 BKU = 1101 Petty Cash + 1102 Kas di Bank = 2110 Dana Banper.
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
          {/* Status Cek Saldo */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={bpk.isKasBalanced ? "success" : "warning"}>
              BKU = Petty + Bank: {bpk.isKasBalanced ? "Seimbang" : "Periksa"}
            </Badge>
            <Badge color={bpk.isBanperBalanced ? "success" : "warning"}>
              BKU = Banper:{" "}
              {bpk.isBanperBalanced
                ? "Seimbang"
                : `Selisih ${formatRupiah(bpk.saldoAwalBku - bpk.saldoAwalBanper)}`}
            </Badge>
          </div>

          {/* 4 Main Accounts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-[7px] border border-primary/30 bg-lightprimary/40 p-3">
              <label className="block text-[11px] font-bold uppercase text-primary mb-1">
                1000 — Buku Kas Umum (Otomatis)
              </label>
              <input
                type="text"
                readOnly
                value={formatRupiah(bpk.saldoAwalBku)}
                className="w-full h-10 rounded-md border border-border bg-card px-3 text-sm font-mono font-bold text-primary"
              />
              <span className="text-[10px] text-muted-foreground mt-1 block">
                Otomatis dihitung dari Petty Cash + Kas di Bank
              </span>
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold uppercase text-muted-foreground">
                  2110 — Dana Bantuan Pemerintah
                </label>
                {!bpk.isBanperBalanced && (
                  <button
                    type="button"
                    onClick={() => onOverrideChange("banper", bpk.saldoAwalBku)}
                    className="text-[10px] font-semibold text-primary hover:underline"
                  >
                    Samakan BKU
                  </button>
                )}
              </div>
              <input
                type="number"
                value={bpk.saldoAwalBanper}
                onChange={(e) => onOverrideChange("banper", Number(e.target.value))}
                className="w-full h-10 rounded-md border border-border bg-transparent px-3 text-sm font-mono font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3">
              <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                1101 — Petty Cash (Tunai)
              </label>
              <input
                type="number"
                value={bpk.saldoAwalPetty}
                onChange={(e) => onOverrideChange("petty", Number(e.target.value))}
                className="w-full h-10 rounded-md border border-border bg-transparent px-3 text-sm font-mono font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            <div className="rounded-[7px] border border-border bg-card p-3">
              <label className="block text-[11px] font-bold uppercase text-muted-foreground mb-1">
                1102 — Kas di Bank
              </label>
              <input
                type="number"
                value={bpk.saldoAwalBank}
                onChange={(e) => onOverrideChange("bank", Number(e.target.value))}
                className="w-full h-10 rounded-md border border-border bg-transparent px-3 text-sm font-mono font-bold text-foreground outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Real-time Ending Balances */}
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
              <span className="text-[10px] text-muted-foreground block">Akhir Bank</span>
              <strong className="font-mono text-foreground">{formatRupiah(bpk.saldoAkhirBank)}</strong>
            </div>
            <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
              <span className="text-[10px] text-muted-foreground block">Akhir Petty Cash</span>
              <strong className="font-mono text-foreground">{formatRupiah(bpk.saldoAkhirPetty)}</strong>
            </div>
            <div className="rounded-md border border-primary/20 bg-lightprimary/40 px-3 py-2">
              <span className="text-[10px] text-primary block">Akhir BKU</span>
              <strong className="font-mono text-primary">{formatRupiah(bpk.saldoAkhirBku)}</strong>
            </div>
          </div>

          {/* Collapsible Tax Accounts */}
          <div className="rounded-[7px] border border-border bg-muted/20 p-3 space-y-3">
            <button
              type="button"
              onClick={() => setShowTaxAccounts((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-foreground"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon icon="solar:document-text-linear" width={15} height={15} className="text-primary" />
                Saldo Awal Akun Pajak BPK (PPN, PPh 21/22/23/4(2) — Opsional)
              </span>
              <Icon
                icon={showTaxAccounts ? "solar:alt-arrow-up-linear" : "solar:alt-arrow-down-linear"}
                width={15}
                height={15}
                className="text-muted-foreground"
              />
            </button>
            {showTaxAccounts && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                {BPK_SALDO_ACCOUNTS.filter((a) => a.group === "pajak").map((acc) => (
                  <div key={acc.akun}>
                    <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1 truncate">
                      {acc.kode} {acc.nama.replace("Pungutan/Setoran ", "")}
                    </label>
                    <input
                      type="number"
                      value={getBal(acc.akun)}
                      onChange={(e) => onOverrideChange(acc.akun, Number(e.target.value))}
                      className="w-full h-9 rounded-md border border-border bg-card px-2.5 text-xs font-mono outline-none focus:border-primary"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-md border border-border bg-card hover:bg-muted px-4 text-xs font-medium text-foreground"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary hover:bg-primaryemphasis px-4 text-xs font-semibold text-white disabled:opacity-50"
            >
              <Icon
                icon={saving ? "solar:refresh-linear" : "solar:check-circle-linear"}
                width={15}
                height={15}
                className={saving ? "animate-spin" : ""}
              />
              <span>{saving ? "Menyimpan..." : "Simpan Saldo Awal"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
