import { apiDelete, apiGet, apiPost, apiPut } from "./client";

export interface ReportPayload {
  action?: "preview" | "confirm" | "cancel";
  reportId?: string;
  sppgName: string;
  tanggal: string;
  menu: string;
  porsiBesar?: number;
  porsiKecil?: number;
  balita?: number;
  bumil?: number;
  busui?: number;
  giziBesar?: Record<string, unknown>;
  giziKecil?: Record<string, unknown>;
  bufferImage?: string;
  targetNumber?: string;
}

export interface ReportPreviewResponse {
  reportId: string;
  posterUrl: string;
  caption: string;
  message?: string;
}

export async function submitReportPreviewApi(payload: ReportPayload) {
  return apiPost<ReportPreviewResponse>("/api/reports", {
    ...payload,
    action: "preview",
  });
}

export async function confirmReportApi(reportId: string) {
  return apiPost<{ reportId: string; posterUrl: string; caption: string }>("/api/reports", {
    action: "confirm",
    reportId,
  });
}

export async function cancelReportApi(reportId: string) {
  return apiPost<{ message: string }>("/api/reports", {
    action: "cancel",
    reportId,
  });
}

export async function updateReportApi(payload: ReportPayload & { reportId: string }) {
  return apiPut<{ reportId: string; posterUrl: string; caption: string }>("/api/reports", payload);
}

export async function deleteReportApi(id: string) {
  return apiDelete<{ message: string }>(`/api/reports?id=${encodeURIComponent(id)}`);
}

export async function generatePosterApi(id: string, templateId?: string) {
  const url = templateId
    ? `/api/generate-poster?id=${encodeURIComponent(id)}&template=${encodeURIComponent(templateId)}`
    : `/api/generate-poster?id=${encodeURIComponent(id)}`;
  return apiGet<{ url?: string; success?: boolean }>(url);
}
