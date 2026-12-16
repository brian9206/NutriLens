"use client";

import type { TranslationKey, Translator } from "@/lib/i18n/t";
import type { ScanDto } from "@/lib/scans/dto";

type ErrorBody = { error?: { message?: string; fieldErrors?: Record<string, string[] | undefined> } };
export type Translate = Translator;

// Validation failures return a generic message plus per-field details; surface the details so the
// cause is actionable instead of just "Please check the highlighted fields."
// The translator is injected because this module is shared by client components that
// already hold the active locale.
function errorMessage(body: ErrorBody, fallbackKey: TranslationKey, t: Translate) {
  const details = Object.entries(body.error?.fieldErrors ?? {}).flatMap(([field, messages]) =>
    (messages ?? []).map((message) => `${field}: ${message}`),
  );
  if (details.length) return t("scanner.invalidInput", { details: details.join(" · ") });
  return body.error?.message || t(fallbackKey);
}

export async function uploadImage(file: File, t: Translate) {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch("/api/media", { method: "POST", body: form });
  const body = await response.json();
  if (!response.ok) throw new Error(errorMessage(body, "scanner.imageUploadFailed", t));
  return body.data.id as string;
}

export async function runOcr(file: File, onProgress: (value: number) => void) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, { logger: (m) => { if (m.progress) onProgress(m.progress); } });
  try {
    const result = await worker.recognize(file);
    return { text: result.data.text.trim(), confidence: result.data.confidence };
  } finally {
    await worker.terminate();
  }
}

export async function createScan(input: {
  source: "IMAGE" | "LABEL_OCR" | "TEXT" | "BARCODE";
  mediaId?: string;
  textInput?: string;
  ocrText?: string;
  ocrConfidence?: number;
  barcode?: string;
}, t: Translate) {
  const response = await fetch("/api/scans", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientMutationId: crypto.randomUUID(), ...input }),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(errorMessage(body, "scanner.couldNotStartAnalysis", t));
  return body.data.id as string;
}

export async function getScan(scanId: string, t: Translate): Promise<ScanDto> {
  const response = await fetch(`/api/scans/${scanId}`, { cache: "no-store" });
  const body = await response.json();
  if (!response.ok) throw new Error(errorMessage(body, "scanner.scanFailed", t));
  return body.data as ScanDto;
}

export async function retryScan(scanId: string, t: Translate) {
  const response = await fetch(`/api/scans/${scanId}/retry`, { method: "POST" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(errorMessage(body, "actions.cannotRetry", t));
  }
}

export async function deleteScan(scanId: string, t: Translate) {
  const response = await fetch(`/api/scans/${scanId}`, { method: "DELETE" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(errorMessage(body, "actions.couldNotDelete", t));
  }
}

export async function archiveScan(scanId: string, t: Translate) {
  const response = await fetch(`/api/scans/${scanId}/archive`, { method: "POST" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(errorMessage(body, "actions.couldNotArchive", t));
  }
}
