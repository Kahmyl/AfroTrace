import { X } from "lucide-react";
import { useToastStore } from "../lib/toast-store";

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed right-4 top-4 z-[80] grid w-[min(420px,calc(100vw-2rem))] gap-3" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <section key={toast.id} role={toast.kind === "error" ? "alert" : "status"} className={`rounded-lg border bg-white p-4 shadow-lg ${toast.kind === "error" ? "border-red-200" : toast.kind === "success" ? "border-emerald-200" : "border-zinc-200"}`}>
          <div className="flex items-start gap-3">
            <div className={`mt-1 size-2.5 shrink-0 rounded-full ${toast.kind === "error" ? "bg-red-600" : toast.kind === "success" ? "bg-emerald-700" : "bg-zinc-500"}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-zinc-950">{toast.title}</p>
              {toast.description ? <p className="mt-1 text-sm leading-5 text-zinc-600">{toast.description}</p> : null}
            </div>
            <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)} className="grid size-7 shrink-0 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">
              <X size={15} />
            </button>
          </div>
        </section>
      ))}
    </div>
  );
}
