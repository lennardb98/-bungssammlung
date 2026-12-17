import React, { useState, useEffect } from "react";
import { Exercise, MesoWeek, TrainingSession } from "@/types";
import { NLZWeeklyPlanCockpit } from "./NLZWeeklyPlanCockpit";
import { Button } from "@/components/ui/button";
import { Printer, Share2, ArrowLeft, Check, FileDown, ExternalLink, Eye, LayoutTemplate, Sparkles, SlidersHorizontal, AlertCircle, X } from "lucide-react";
import { exportElementToPdf } from "../lib/pdfExport";

export interface SharedWeeklyPlanData {
  week: MesoWeek;
  planTitle: string;
  planTeam: string;
  planStartDate?: string;
  planPhases?: Array<{ id: string; name: string; color: string; tacticalTheme: string; startWeek: number; endWeek: number }>;
  exercises?: Exercise[];
  sessions?: TrainingSession[];
  allWeeks?: MesoWeek[];
  selectedModules?: string[];
  autoPrint?: boolean;
}

interface SharedWeeklyPlanViewProps {
  planData?: SharedWeeklyPlanData;
  onBackToApp?: () => void;
}

export const SharedWeeklyPlanView: React.FC<SharedWeeklyPlanViewProps> = ({
  planData,
  onBackToApp,
}) => {
  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isA4PreviewMode, setIsA4PreviewMode] = useState(false);
  const [viewNotice, setViewNotice] = useState<{ type: "error" | "info"; text: string } | null>(null);

  // If autoPrint is requested in URL, trigger print after initial render
  useEffect(() => {
    if (planData?.autoPrint || window.location.hash.includes("autoPrint=true") || window.location.search.includes("print=true")) {
      const timer = setTimeout(() => {
        try {
          window.print();
        } catch (e) {
          console.warn("Auto-print error:", e);
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [planData]);

  if (!planData || !planData.week) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xl max-w-md w-full space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 font-bold mx-auto text-2xl">
            ⚠️
          </div>
          <h2 className="text-xl font-black text-slate-900">Wochenplan nicht gefunden</h2>
          <p className="text-sm text-slate-500">
            Die Daten für diesen geteilten Wochenplan konnten nicht aus dem Link geladen werden.
          </p>
          <Button
            onClick={() => {
              if (onBackToApp) onBackToApp();
              else window.location.href = window.location.origin;
            }}
            className="w-full bg-[#0b2240] hover:bg-slate-800 text-white rounded-xl font-bold h-11 cursor-pointer"
          >
            Zurück zu CoachCanvas
          </Button>
        </div>
      </div>
    );
  }

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error("Failed to copy link", e);
    }
  };

  const handlePrint = () => {
    try {
      window.print();
    } catch (e) {
      console.warn("Print error:", e);
    }
  };

  const handleExportPdf = async () => {
    setViewNotice(null);
    setIsExportingPdf(true);
    try {
      const el = document.getElementById("nlz-printable-canvas");
      if (!el) {
        setViewNotice({ type: "error", text: "Druckbereich nicht gefunden." });
        return;
      }
      const title = `Wochenplan_${planData.planTeam || "Team"}_KW${planData.week.weekNumber || ""}`;
      await exportElementToPdf(el, {
        filename: `${title}.pdf`,
        orientation: "landscape",
      });
    } catch (err: any) {
      console.error("PDF Export error:", err);
      setViewNotice({ type: "error", text: "Fehler beim PDF Export: " + (err?.message || "Unbekannter Fehler") });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const activeModuleCount = planData.selectedModules ? planData.selectedModules.length : 10;
  const isCustomFiltered = planData.selectedModules && planData.selectedModules.length < 10;

  return (
    <div className={`min-h-screen ${isA4PreviewMode ? "bg-slate-300 py-6" : "bg-slate-100"} flex flex-col font-sans transition-colors`}>
      {/* Top action bar (hidden during print) */}
      <header className="bg-[#0b2240] text-white px-4 py-2.5 sm:py-3 border-b border-[#163b6d] sticky top-0 z-40 print:hidden shadow-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (onBackToApp) {
                  onBackToApp();
                } else {
                  window.location.href = window.location.origin;
                }
              }}
              className="text-white hover:bg-white/10 rounded-xl text-xs font-bold gap-1.5 h-9 px-3 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">CoachCanvas</span>
            </Button>

            <div className="h-5 w-px bg-white/20 hidden sm:block" />

            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-black tracking-wide text-white uppercase truncate max-w-[180px] sm:max-w-xs">
                {planData.planTitle || "NLZ Wochenplan"}
              </span>
              {planData.planTeam && (
                <span className="text-[10px] sm:text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-400/30 font-extrabold">
                  {planData.planTeam}
                </span>
              )}
              {planData.week?.weekNumber && (
                <span className="text-[10px] sm:text-xs bg-blue-500/20 text-blue-200 px-2 py-0.5 rounded-full border border-blue-400/30 font-mono font-extrabold">
                  KW {planData.week.weekNumber}
                </span>
              )}
              {isCustomFiltered && (
                <span className="hidden md:inline-flex text-[10px] bg-amber-500/20 text-amber-200 px-2 py-0.5 rounded-full border border-amber-400/30 font-bold items-center gap-1">
                  <SlidersHorizontal className="w-3 h-3 text-amber-300" />
                  {activeModuleCount} Module aktiv
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Druck-Vorschau Toggle */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsA4PreviewMode(!isA4PreviewMode)}
              className={`text-xs font-bold border-white/20 rounded-xl h-9 px-3 gap-1.5 cursor-pointer shadow-xs ${
                isA4PreviewMode
                  ? "bg-emerald-500 text-white border-emerald-400 hover:bg-emerald-600"
                  : "text-slate-800 bg-white hover:bg-slate-100"
              }`}
              title={isA4PreviewMode ? "Standard Vollbreite anzeigen" : "Druck-optimierte DIN-A4 Querformat Dokumentvorschau aktivieren"}
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isA4PreviewMode ? "Standard" : "Druckansicht (Querformat)"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyShareLink}
              className="text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border-white/20 rounded-xl h-9 px-3 gap-1.5 cursor-pointer shadow-xs"
              title="Diesen Teilen-Link in die Zwischenablage kopieren"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Kopiert!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-blue-600" />
                  <span className="hidden sm:inline">Teilen-Link</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isExportingPdf}
              onClick={handleExportPdf}
              className="text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border-white/20 rounded-xl h-9 px-3 gap-1.5 cursor-pointer shadow-xs"
              title="Wochenplan als PDF (Querformat) herunterladen"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">PDF (Querformat)</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={handlePrint}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl h-9 px-4 gap-2 shadow-md cursor-pointer"
              title="Druckendialog im Querformat öffnen (Strg + P)"
            >
              <Printer className="w-4 h-4 text-emerald-200" />
              <span>Drucken</span>
            </Button>
          </div>
        </div>
      </header>

      {viewNotice && (
        <div className="max-w-7xl mx-auto w-full px-4 pt-3 print:hidden">
          <div className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-3 border shadow-2xs ${
            viewNotice.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-amber-50 border-amber-200 text-amber-800"
          }`}>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{viewNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setViewNotice(null)}
              className="p-1 rounded-lg hover:bg-white/60 text-slate-500 hover:text-slate-900 cursor-pointer"
              aria-label="Meldung schließen"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Cockpit Container (Optimized for Screen & Print) */}
      <div className={`flex-1 ${isA4PreviewMode ? "p-3 sm:p-6 max-w-[1400px] mx-auto w-full bg-white shadow-2xl rounded-2xl my-4 border border-slate-300 ring-8 ring-slate-400/20" : "p-2 sm:p-4 md:p-6 max-w-7xl mx-auto w-full"}`}>
        <NLZWeeklyPlanCockpit
          week={planData.week}
          planTitle={planData.planTitle}
          planTeam={planData.planTeam}
          planStartDate={planData.planStartDate}
          planPhases={planData.planPhases || []}
          allExercises={planData.exercises || []}
          allSessions={planData.sessions || []}
          allWeeks={planData.allWeeks || [planData.week]}
          initialSelectedModules={planData.selectedModules}
          isSharedView={true}
          onUpdateWeek={() => {}} // Read-only / view mode
        />
      </div>
    </div>
  );
};

