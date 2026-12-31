import React, { useEffect } from "react";
import { X, AlertTriangle, HelpCircle } from "lucide-react";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { useBackToClose } from "@/src/lib/backToClose";

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "default";
  /** Beim Löschen: Der Bestätigungs-Button muss gedrückt gehalten werden. */
  holdToConfirm?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Bestätigen",
  cancelLabel = "Abbrechen",
  variant = "default",
  holdToConfirm = false,
}: ConfirmDialogProps) {
  useBackToClose(isOpen, onClose);
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const iconStyle =
    variant === "danger"
      ? "bg-rose-50 text-rose-600 border-rose-200/80"
      : variant === "warning"
      ? "bg-amber-50 text-amber-600 border-amber-200/80"
      : "bg-slate-100 text-slate-700 border-slate-200/80";

  const confirmBtnStyle =
    variant === "danger"
      ? "bg-rose-600 hover:bg-rose-700 text-white"
      : variant === "warning"
      ? "bg-amber-600 hover:bg-amber-700 text-white"
      : "bg-emerald-700 hover:bg-emerald-800 text-white";

  return (
    <div
      className="fixed inset-0 z-[210] flex items-center justify-center bg-slate-900/35 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-5 pt-5 pb-3.5 border-b border-slate-100 bg-white gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconStyle}`}>
              {variant === "default" ? (
                <HelpCircle className="w-4.5 h-4.5" />
              ) : (
                <AlertTriangle className="w-4.5 h-4.5" />
              )}
            </div>
            <h3 id="confirm-dialog-title" className="text-base font-bold tracking-tight text-slate-900 leading-snug">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            aria-label="Schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 text-sm text-slate-600 leading-relaxed">
          {message}
        </div>

        <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <HoldToDeleteButton
            requireHold={holdToConfirm}
            onHoldComplete={() => {
              onConfirm();
              onClose();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${confirmBtnStyle}`}
          >
            {confirmLabel}
          </HoldToDeleteButton>
        </div>
      </div>
    </div>
  );
}
