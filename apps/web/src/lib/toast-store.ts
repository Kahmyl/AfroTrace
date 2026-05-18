import { create } from "zustand";
import { ApiRequestError } from "./api";

export type ToastKind = "success" | "error" | "info";

export type ToastMessage = {
  id: string;
  kind: ToastKind;
  title: string;
  description?: string;
};

type ToastState = {
  toasts: ToastMessage[];
  show: (toast: Omit<ToastMessage, "id">) => string;
  dismiss: (id: string) => void;
};

const maxVisibleToasts = 4;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (toast) => {
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    set((state) => ({ toasts: [{ ...toast, id }, ...state.toasts].slice(0, maxVisibleToasts) }));
    window.setTimeout(() => useToastStore.getState().dismiss(id), toast.kind === "error" ? 9000 : 5000);
    return id;
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

export function toastError(error: unknown, fallback = "Something went wrong.") {
  const { title, description } = formatErrorForToast(error, fallback);
  useToastStore.getState().show({ kind: "error", title, description });
}

export function toastSuccess(title: string, description?: string) {
  useToastStore.getState().show({ kind: "success", title, description });
}

export function formatErrorForToast(error: unknown, fallback = "Something went wrong.") {
  if (error instanceof ApiRequestError) {
    return {
      title: error.message || fallback,
      description: describeApiErrorDetails(error.payload),
    };
  }

  if (error instanceof Error) {
    return { title: error.message || fallback };
  }

  return { title: fallback };
}

function describeApiErrorDetails(payload: unknown) {
  const details = readApiDetails(payload);
  if (!details || typeof details !== "object") return undefined;

  const blockingReasons = readStringArray((details as { blockingReasons?: unknown }).blockingReasons);
  if (blockingReasons.length > 0) {
    return `Missing: ${blockingReasons.join(" ")}`;
  }

  const requirementReasons = readFailedRequirementReasons((details as { requirements?: unknown }).requirements);
  if (requirementReasons.length > 0) {
    return `Missing: ${requirementReasons.join(" ")}`;
  }

  const checks = details as Partial<Record<"artistVerified" | "metadataValid" | "imageHashValid" | "duplicateCheckPassed" | "canApprove", unknown>>;
  const missing: string[] = [];
  if (checks.artistVerified === false) missing.push("artist verification");
  if (checks.metadataValid === false) missing.push("metadata completion");
  if (checks.imageHashValid === false) missing.push("image hash");
  if (checks.duplicateCheckPassed === false) missing.push("duplicate check");

  if (missing.length > 0) {
    return `Missing: ${missing.join(", ")}.`;
  }

  return undefined;
}

function readFailedRequirementReasons(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((requirement) => {
    if (!requirement || typeof requirement !== "object") return [];
    const row = requirement as { passed?: unknown; label?: unknown; details?: unknown };
    if (row.passed === true) return [];
    const details = readStringArray(row.details);
    if (details.length > 0) return details;
    return typeof row.label === "string" ? [`${row.label} is required.`] : [];
  });
}

function readStringArray(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0) : [];
}

function readApiDetails(payload: unknown) {
  if (!payload || typeof payload !== "object") return undefined;
  const error = (payload as { error?: { details?: unknown } }).error;
  return error?.details;
}
