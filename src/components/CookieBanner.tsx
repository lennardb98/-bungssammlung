import React, { useState, useEffect } from "react";
import { Cookie, ShieldAlert, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const COOKIE_CONSENT_EVENT = "coachcanvas:cookie-consent";

interface CookieBannerProps {
  onOpenLegal: (type: "impressum" | "datenschutz") => void;
}

export function CookieBanner({ onOpenLegal }: CookieBannerProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // Check if consent was already given
    const consent = localStorage.getItem("coachcanvas_cookie_consent");
    if (!consent) {
      // Small delay to make it feel premium
      const timer = setTimeout(() => {
        setIsOpen(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleAccept = () => {
    localStorage.setItem("coachcanvas_cookie_consent", "accepted");
    setIsOpen(false);
    // Die Einführung wartet auf diese Bestätigung, damit nicht beide Fenster gleichzeitig erscheinen.
    window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md bg-white/95 backdrop-blur-md rounded-2xl p-5 shadow-xl border border-slate-200/80 z-[60] flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-200">
      <div className="flex gap-3">
        <div className="p-2 bg-slate-50 border border-slate-200/80 text-slate-700 rounded-xl shrink-0 h-10 w-10 flex items-center justify-center">
          <Cookie className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-slate-900 tracking-tight">Privatsphäre &amp; Datennutzung</h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Wir verwenden technisch notwendige Browserspeicher (Local Storage / Firebase Auth), um Sie angemeldet zu halten und Ihre erstellten Übungsdaten sicher zu speichern. Es werden keine Werbe- oder Tracking-Cookies geladen.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <button 
            onClick={() => onOpenLegal("impressum")} 
            className="hover:text-slate-900 hover:underline transition-colors cursor-pointer"
          >
            Impressum
          </button>
          <span aria-hidden="true">·</span>
          <button 
            onClick={() => onOpenLegal("datenschutz")} 
            className="hover:text-slate-900 hover:underline transition-colors cursor-pointer"
          >
            Datenschutz
          </button>
        </div>
        
        <Button 
          onClick={handleAccept} 
          size="sm" 
          className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
        >
          Einverstanden
          <ArrowRight size={14} />
        </Button>
      </div>
    </div>
  );
}
