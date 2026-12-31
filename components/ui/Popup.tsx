import React from 'react';
import { X, CheckCircle, AlertCircle } from 'lucide-react';
import { useBackToClose } from "@/src/lib/backToClose";

interface PopupProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'success' | 'error' | 'info';
}

export function Popup({ isOpen, onClose, title, message, type = 'info' }: PopupProps) {
  useBackToClose(isOpen, onClose);
  if (!isOpen) return null;

  const iconStyle =
    type === 'success'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
      : type === 'error'
      ? 'bg-rose-50 text-rose-600 border-rose-100'
      : 'bg-slate-100 text-slate-700 border-slate-200/80';

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/35 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-start justify-between px-5 pt-5 pb-3 border-b border-slate-100 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconStyle}`}>
              {type === 'success' ? (
                <CheckCircle className="w-4.5 h-4.5" />
              ) : (
                <AlertCircle className="w-4.5 h-4.5" />
              )}
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-900 truncate">{title}</h3>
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

        <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Verstanden
          </button>
        </div>
      </div>
    </div>
  );
}
