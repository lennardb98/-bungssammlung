import React from 'react';
import { X, CheckCircle, AlertCircle } from 'lucide-react';

interface PopupProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'success' | 'error' | 'info';
}

export function Popup({ isOpen, onClose, title, message, type = 'info' }: PopupProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
        <div className={`p-6 flex flex-col items-center text-center gap-4 ${type === 'success' ? 'bg-green-50' : type === 'error' ? 'bg-red-50' : 'bg-blue-50'}`}>
          {type === 'success' && <CheckCircle className="text-green-500 w-12 h-12" />}
          {type === 'error' && <AlertCircle className="text-red-500 w-12 h-12" />}
          {type === 'info' && <AlertCircle className="text-blue-500 w-12 h-12" />}
          
          <div>
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            <p className="text-slate-600 mt-1 text-sm">{message}</p>
          </div>
          
          <button 
            onClick={onClose}
            className="mt-2 bg-slate-900 text-white px-6 py-2 rounded-full font-medium hover:bg-slate-800 transition-colors w-full"
          >
            Verstanden
          </button>
        </div>
      </div>
    </div>
  );
}
