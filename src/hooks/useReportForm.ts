"use client";

import { useCallback, useState } from "react";
import type { SppgData } from "@/types/sppg";
import type { Report } from "@/types/report";
import type { ToastCallback } from "@/types/dashboard";
import { generatePosterApi } from "@/lib/api/reports";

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
  const [draftReportId, setDraftReportId] = useState<string | null>(null);
  const [editingExistingPhotoUrl, setEditingExistingPhotoUrl] = useState<string>("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("1");
  const [isGeneratingPosterTemplate, setIsGeneratingPosterTemplate] = useState<boolean>(false);

  const resetReportForm = useCallback(() => {
    if (draftReportId) {
      fetch(`/api/reports?id=${encodeURIComponent(draftReportId)}`, {
        method: "DELETE",
      }).catch(() => {});
      setDraftReportId(null);
    }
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
  }, [draftReportId]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const rawDataUrl = reader.result as string;
      if (!rawDataUrl) return;

      // Normalize to JPEG via canvas so WebP/AVIF/oversized photos always render cleanly in Satori
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1280;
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
            setFormImageBase64(canvas.toDataURL("image/jpeg", 0.88));
            return;
          }
        } catch {
          // Fallback to raw data URL below
        }
        setFormImageBase64(rawDataUrl);
      };
      img.onerror = () => {
        setFormImageBase64(rawDataUrl);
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
    setDraftReportId(null);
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
      const targetReportId = editingReportId || draftReportId;
      const isUpdating = !!targetReportId;
      const response = await fetch("/api/reports", {
        method: isUpdating ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isUpdating ? "edit" : "preview",
          reportId: targetReportId || undefined,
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
        }),
      });

      const resData = await response.json();
      if (response.ok && (resData.action === "preview_ready" || resData.status === "success")) {
        if (!editingReportId && resData.reportId) {
          setDraftReportId(resData.reportId);
        }
        setFormPreviewData({
          reportId: resData.reportId,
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
          reportId: formPreviewData.reportId,
        }),
      });

      const resData = await response.json();
      if (response.ok) {
        showToast?.("Laporan berhasil disimpan! Silakan download poster & copy caption.", "success");
        setDraftReportId(null);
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

  const handleTemplateChangeInPreview = async (templateId: string) => {
    setSelectedTemplate(templateId);
    if (!formPreviewData?.reportId) return;
    setIsGeneratingPosterTemplate(true);
    try {
      const res = await generatePosterApi(formPreviewData.reportId, templateId);
      if (res.status === "success" && res.data.url) {
        setFormPreviewData((prev) =>
          prev ? { ...prev, posterUrl: res.data.url as string } : null
        );
        showToast?.(`Poster berganti ke Template ${templateId}!`, "success");
      }
    } catch {
      showToast?.("Gagal merubah template poster.", "error");
    } finally {
      setIsGeneratingPosterTemplate(false);
    }
  };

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
