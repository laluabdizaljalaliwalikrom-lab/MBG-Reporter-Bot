"use client";

import { useCallback, useRef, useState } from "react";
import { cutOutOmprengObject, type CutoutProgress } from "@/lib/ompreng-cutout";
import type { SppgData } from "@/types/sppg";
import type { Report } from "@/types/report";
import type { ToastCallback } from "@/types/dashboard";

interface UseReportFormOptions {
  sppgList: SppgData[];
  showToast?: ToastCallback;
}

export function useReportForm({ sppgList, showToast }: UseReportFormOptions) {
  const [formSppgName, setFormSppgName] = useState("");
  const [formTanggal, setFormTanggal] = useState(() => new Date().toISOString().split("T")[0]);
  const [formMenu, setFormMenu] = useState("");
  const [formPorsiBesar, setFormPorsiBesar] = useState<number>(0);
  const [formPorsiKecil, setFormPorsiKecil] = useState<number>(0);
  const [formBalita, setFormBalita] = useState<number>(0);
  const [formBumil, setFormBumil] = useState<number>(0);
  const [formBusui, setFormBusui] = useState<number>(0);

  const [formGiziBesar, setFormGiziBesar] = useState({
    Energi: 0,
    Protein: 0,
    Lemak: 0,
    Karbohidrat: 0,
    Serat: 0,
  });
  const [formGiziKecil, setFormGiziKecil] = useState({
    Energi: 0,
    Protein: 0,
    Lemak: 0,
    Karbohidrat: 0,
    Serat: 0,
  });

  const [formImageBase64, setFormImageBase64] = useState("");
  const [formOriginalImageBase64, setFormOriginalImageBase64] = useState("");
  const [formCutoutImageBase64, setFormCutoutImageBase64] = useState("");
  const [formRawCutoutImageBase64, setFormRawCutoutImageBase64] = useState("");
  const [autoCutoutEnabled, setAutoCutoutEnabled] = useState(true);
  const [isCuttingOut, setIsCuttingOut] = useState(false);
  const [cutoutProgress, setCutoutProgress] = useState<CutoutProgress | null>(null);
  const cutoutRunIdRef = useRef(0);
  const [formIsSubmitting, setFormIsSubmitting] = useState(false);
  const [formPreviewData, setFormPreviewData] = useState<{
    reportId: string;
    posterUrl: string;
    caption: string;
  } | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [formIsConfirming, setFormIsConfirming] = useState(false);
  const [previewLoadingAction, setPreviewLoadingAction] = useState<"download" | "copy" | null>(null);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [editingExistingPhotoUrl, setEditingExistingPhotoUrl] = useState<string>("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("1");
  const [isGeneratingPosterTemplate, setIsGeneratingPosterTemplate] = useState<boolean>(false);

  const resetReportForm = useCallback(() => {
    setFormSppgName("");
    setFormTanggal(new Date().toISOString().split("T")[0]);
    setFormMenu("");
    setFormPorsiBesar(0);
    setFormPorsiKecil(0);
    setFormBalita(0);
    setFormBumil(0);
    setFormBusui(0);
    setFormGiziBesar({ Energi: 0, Protein: 0, Lemak: 0, Karbohidrat: 0, Serat: 0 });
    setFormGiziKecil({ Energi: 0, Protein: 0, Lemak: 0, Karbohidrat: 0, Serat: 0 });
    setFormImageBase64("");
    setFormOriginalImageBase64("");
    setFormCutoutImageBase64("");
    setFormRawCutoutImageBase64("");
    setIsCuttingOut(false);
    setCutoutProgress(null);
    cutoutRunIdRef.current += 1;
    setEditingExistingPhotoUrl("");
    setEditingReportId(null);
  }, []);

  const runOmprengCutout = useCallback(
    async (sourceInput: string) => {
      const runId = ++cutoutRunIdRef.current;
      setIsCuttingOut(true);
      setCutoutProgress({ label: "Menyiapkan AI seleksi objek...", percent: 8 });
      try {
        const result = await cutOutOmprengObject(sourceInput, (prog) => {
          if (cutoutRunIdRef.current === runId) {
            setCutoutProgress(prog);
          }
        });
        if (cutoutRunIdRef.current !== runId) return;
        setFormCutoutImageBase64(result.dataUrl);
        setFormRawCutoutImageBase64(result.rawCutoutDataUrl);
        setFormImageBase64(result.dataUrl);
        const engineLabel = result.modelUsed || "BRIA RMBG-1.4";
        showToast?.(`Objek ompreng berhasil diseleksi oleh ${engineLabel}!`, "success");
      } catch (err) {
        if (cutoutRunIdRef.current !== runId) return;
        console.error("Ompreng AI cutout failed:", err);
        showToast?.(
          "Seleksi objek otomatis gagal, menggunakan foto asli.",
          "error"
        );
      } finally {
        if (cutoutRunIdRef.current === runId) {
          setIsCuttingOut(false);
          setCutoutProgress(null);
        }
      }
    },
    [showToast]
  );

  const toggleAutoCutout = useCallback(async () => {
    const nextEnabled = !autoCutoutEnabled;
    setAutoCutoutEnabled(nextEnabled);

    if (!nextEnabled) {
      cutoutRunIdRef.current += 1;
      setIsCuttingOut(false);
      setCutoutProgress(null);
      if (formOriginalImageBase64) {
        setFormImageBase64(formOriginalImageBase64);
      }
      return;
    }

    if (formCutoutImageBase64) {
      setFormImageBase64(formCutoutImageBase64);
      return;
    }

    const source = formOriginalImageBase64 || editingExistingPhotoUrl;
    if (source) {
      await runOmprengCutout(source);
    }
  }, [
    autoCutoutEnabled,
    formOriginalImageBase64,
    formCutoutImageBase64,
    editingExistingPhotoUrl,
    runOmprengCutout,
  ]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const rawDataUrl = reader.result as string;
      if (!rawDataUrl) return;

      const applyNormalized = (normalized: string) => {
        setFormOriginalImageBase64(normalized);
        setFormCutoutImageBase64("");
        setFormRawCutoutImageBase64("");
        setFormImageBase64(normalized);
        if (autoCutoutEnabled) {
          void runOmprengCutout(normalized);
        }
      };

      // Adaptive compression via canvas (max 1080px, target <= 220 KB) to save Supabase Storage
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1080;
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            const targetBytes = 220 * 1024;
            const qualities = [0.78, 0.68, 0.58];
            let compressed = canvas.toDataURL("image/jpeg", qualities[0]);
            for (const q of qualities) {
              compressed = canvas.toDataURL("image/jpeg", q);
              const estBytes = Math.round((compressed.length * 3) / 4);
              if (estBytes <= targetBytes) break;
            }

            const origKb = Math.max(1, Math.round(file.size / 1024));
            const outKb = Math.max(1, Math.round(((compressed.length * 3) / 4) / 1024));
            const fmtSize = (kb: number) =>
              kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
            if (origKb > outKb + 15) {
              showToast?.(
                `Foto dikompres otomatis (${fmtSize(origKb)} → ${fmtSize(outKb)})`,
                "info"
              );
            }

            applyNormalized(compressed);
            return;
          }
        } catch {
          // Fallback to raw data URL below
        }
        applyNormalized(rawDataUrl);
      };
      img.onerror = () => {
        applyNormalized(rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.onerror = () => {
      showToast?.("Gagal membaca file gambar. Coba pilih file lain.", "error");
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSppg = (val: string) => {
    if (val === "__custom__") {
      setFormSppgName("");
    } else {
      setFormSppgName(val);
      const selected = sppgList.find((s) => s.nama_sppg === val);
      if (selected) {
        setFormPorsiBesar(selected.porsi_besar);
        setFormPorsiKecil(selected.porsi_kecil);
        setFormBalita(selected.balita);
        setFormBumil(selected.bumil);
        setFormBusui(selected.busui);
      }
    }
  };

  const loadReportIntoForm = useCallback((report: Report) => {
    setEditingReportId(report.id);
    setFormSppgName(report.sppgName);
    setFormTanggal(report.date || new Date().toISOString().split("T")[0]);
    setFormMenu(report.menu || "");
    setFormPorsiBesar(report.largePortions || 0);
    setFormPorsiKecil(report.smallPortions || 0);
    setFormBalita(report.balita || 0);
    setFormBumil(report.bumil || 0);
    setFormBusui(report.busui || 0);
    if (report.giziBesar) {
      setFormGiziBesar({
        Energi: report.giziBesar.Energi || 0,
        Protein: report.giziBesar.Protein || 0,
        Lemak: report.giziBesar.Lemak || 0,
        Karbohidrat: report.giziBesar.Karbohidrat || 0,
        Serat: report.giziBesar.Serat || 0,
      });
    }
    if (report.giziKecil) {
      setFormGiziKecil({
        Energi: report.giziKecil.Energi || 0,
        Protein: report.giziKecil.Protein || 0,
        Lemak: report.giziKecil.Lemak || 0,
        Karbohidrat: report.giziKecil.Karbohidrat || 0,
        Serat: report.giziKecil.Serat || 0,
      });
    }
    setEditingExistingPhotoUrl(report.photoUrl || "");
    setFormImageBase64("");
  }, []);

  const buildReportPayload = (templateOverride?: string) => ({
    reportId: editingReportId || undefined,
    sppgName: formSppgName,
    tanggal: formTanggal,
    menu: formMenu,
    porsiBesar: formPorsiBesar,
    porsiKecil: formPorsiKecil,
    balita: formBalita,
    bumil: formBumil,
    busui: formBusui,
    giziBesar: formGiziBesar,
    giziKecil: formGiziKecil,
    bufferImage: formImageBase64,
    existingPhotoUrl: editingExistingPhotoUrl || undefined,
    templateId: templateOverride ?? selectedTemplate,
  });

  // Pratinjau bersifat stateless (BELUM menyimpan ke database sampai user klik Simpan Laporan)
  const handleManualSubmit = async () => {
    if (!formSppgName) {
      alert("Nama SPPG harus dipilih atau diisi.");
      return;
    }
    if (!formMenu.trim()) {
      alert("Menu makanan harus diisi.");
      return;
    }
    if (formPorsiBesar <= 0 && formPorsiKecil <= 0 && formBalita <= 0 && formBumil <= 0 && formBusui <= 0) {
      alert("Jumlah penerima manfaat atau porsi harus lebih dari 0.");
      return;
    }

    setFormIsSubmitting(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          ...buildReportPayload(),
        }),
      });

      const resData = await response.json();
      if (response.ok && (resData.action === "preview_ready" || resData.status === "success")) {
        setFormPreviewData({
          reportId: resData.reportId || editingReportId || "preview",
          posterUrl: resData.posterUrl,
          caption: resData.caption,
        });
        setShowPreviewModal(true);
      } else {
        alert("Gagal memproses: " + (resData.message || "Unknown error"));
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
      alert("Error: " + errorMsg);
    } finally {
      setFormIsSubmitting(false);
    }
  };

  const handleRevisePreview = useCallback(() => {
    setShowPreviewModal(false);
  }, []);

  // Baru menyimpan ke database ketika user menyetujui di modal pratinjau
  const handleConfirmReport = async (confirmAction: "confirm" | "cancel") => {
    if (confirmAction === "cancel") {
      handleRevisePreview();
      return;
    }
    if (!formPreviewData) return;
    setFormIsConfirming(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          ...buildReportPayload(),
        }),
      });

      const resData = await response.json();
      if (response.ok) {
        showToast?.("Laporan berhasil disimpan ke database!", "success");
        setShowPreviewModal(false);
        setFormPreviewData(null);
        setFormSppgName("");
        setFormTanggal(new Date().toISOString().split("T")[0]);
        setFormMenu("");
        setFormPorsiBesar(0);
        setFormPorsiKecil(0);
        setFormBalita(0);
        setFormBumil(0);
        setFormBusui(0);
        setFormGiziBesar({ Energi: 0, Protein: 0, Lemak: 0, Karbohidrat: 0, Serat: 0 });
        setFormGiziKecil({ Energi: 0, Protein: 0, Lemak: 0, Karbohidrat: 0, Serat: 0 });
        setFormImageBase64("");
        setEditingExistingPhotoUrl("");
        setEditingReportId(null);
      } else {
        alert("Gagal menyimpan laporan: " + (resData.message || "Unknown error"));
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Terjadi kesalahan.";
      alert("Error: " + errorMsg);
    } finally {
      setFormIsConfirming(false);
    }
  };

  // Ganti template di modal pratinjau juga stateless (tanpa tulis DB)
  const handleTemplateChangeInPreview = async (templateId: string) => {
    setSelectedTemplate(templateId);
    if (!formPreviewData) return;
    setIsGeneratingPosterTemplate(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          ...buildReportPayload(templateId),
        }),
      });
      const resData = await response.json();
      if (response.ok && resData.posterUrl) {
        setFormPreviewData((prev) =>
          prev ? { ...prev, posterUrl: resData.posterUrl as string } : null
        );
        showToast?.(`Poster berganti ke Template ${templateId}!`, "success");
      } else {
        showToast?.("Gagal merubah template poster.", "error");
      }
    } catch {
      showToast?.("Gagal merubah template poster.", "error");
    } finally {
      setIsGeneratingPosterTemplate(false);
    }
  };

  const applyRefinedCutout = useCallback(
    (refined: { dataUrl: string; rawCutoutDataUrl: string }) => {
      setFormCutoutImageBase64(refined.dataUrl);
      setFormRawCutoutImageBase64(refined.rawCutoutDataUrl);
      setFormImageBase64(refined.dataUrl);
      setAutoCutoutEnabled(true);
      showToast?.("Hasil seleksi ompreng berhasil dirapikan!", "success");
    },
    [showToast]
  );

  return {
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
    setFormImageBase64,
    formOriginalImageBase64,
    formCutoutImageBase64,
    formRawCutoutImageBase64,
    autoCutoutEnabled,
    isCuttingOut,
    cutoutProgress,
    toggleAutoCutout,
    applyRefinedCutout,
    formIsSubmitting,
    formPreviewData,
    setFormPreviewData,
    showPreviewModal,
    setShowPreviewModal,
    formIsConfirming,
    previewLoadingAction,
    setPreviewLoadingAction,
    editingReportId,
    setEditingReportId,
    editingExistingPhotoUrl,
    setEditingExistingPhotoUrl,
    selectedTemplate,
    setSelectedTemplate,
    isGeneratingPosterTemplate,
    resetReportForm,
    handleImageChange,
    handleSelectSppg,
    loadReportIntoForm,
    handleManualSubmit,
    handleRevisePreview,
    handleConfirmReport,
    handleTemplateChangeInPreview,
  };
}
