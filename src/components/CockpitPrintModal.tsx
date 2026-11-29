import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Printer,
  FileDown,
  CheckCheck,
  XCircle,
  Layers,
  Sparkles,
  Target,
  Users,
  Dumbbell,
  Calendar,
  Compass,
  Trophy,
  BookOpen,
  Shield,
  Check,
  SlidersHorizontal,
  ExternalLink,
  Share2,
} from "lucide-react";

export interface CockpitPrintModuleItem {
  id: string;
  badge: string;
  badgeColor: string;
  name: string;
  category: "allgemein" | "analyse" | "training" | "transfer";
  description: string;
  icon: React.ReactNode;
}

export const COCKPIT_PRINT_MODULES: CockpitPrintModuleItem[] = [
  {
    id: "header",
    badge: "NLZ",
    badgeColor: "bg-emerald-100 text-emerald-900 border-emerald-300",
    name: "Kopfbereich & Vereinsmotto",
    category: "allgemein",
    description: "NLZ Emsland Header-Banner, Vereinsmotto, Team- & KW-Kompaktanzeige",
    icon: <Shield className="w-4 h-4 text-emerald-600" />,
  },
  {
    id: "meta",
    badge: "Info",
    badgeColor: "bg-slate-100 text-slate-800 border-slate-300",
    name: "Matchday-Rahmendaten",
    category: "allgemein",
    description: "Mannschaft, Kalenderwoche, zurückliegender und kommender Matchday",
    icon: <Calendar className="w-4 h-4 text-slate-600" />,
  },
  {
    id: "moduleA",
    badge: "A",
    badgeColor: "bg-blue-100 text-blue-900 border-blue-300",
    name: "Modul A: Erkenntnisse letzter Matchday",
    category: "analyse",
    description: "Rückblick & MD-Evaluation, Bestätigtes, Lernfelder, Top-Szenen & Einzelspieler",
    icon: <Trophy className="w-4 h-4 text-blue-600" />,
  },
  {
    id: "moduleB",
    badge: "B",
    badgeColor: "bg-emerald-100 text-emerald-900 border-emerald-300",
    name: "Modul B: Hauptschwerpunkt & Wochenziel",
    category: "training",
    description: "Wochenziel, Spielphase & Unterphasen, Ausbildungsprinzipien & Begründungen",
    icon: <Target className="w-4 h-4 text-emerald-600" />,
  },
  {
    id: "moduleC",
    badge: "C",
    badgeColor: "bg-purple-100 text-purple-900 border-purple-300",
    name: "Modul C: Individualisierung",
    category: "training",
    description: "Gezielte Förderung von Talenten & Positionsgruppen, Maßnahmen & Zuständige",
    icon: <Users className="w-4 h-4 text-purple-600" />,
  },
  {
    id: "moduleD",
    badge: "D",
    badgeColor: "bg-amber-100 text-amber-900 border-amber-300",
    name: "Modul D: Spezialtrainer-Integration",
    category: "training",
    description: "Athletik, Torwarttrainer, Spielanalyst & Reha-Bezug zum Mannschaftsziel",
    icon: <Dumbbell className="w-4 h-4 text-amber-600" />,
  },
  {
    id: "moduleE",
    badge: "E",
    badgeColor: "bg-teal-100 text-teal-900 border-teal-300",
    name: "Modul E: Wochendramaturgie (Verlauf der Tage)",
    category: "training",
    description: "Trainingswoche Mo–So mit Belastung, Spielphasen, Tageszielen & verknüpften Einheiten",
    icon: <Layers className="w-4 h-4 text-teal-600" />,
  },
  {
    id: "moduleF",
    badge: "F",
    badgeColor: "bg-indigo-100 text-indigo-900 border-indigo-300",
    name: "Modul F: Transfer zum nächsten Matchday",
    category: "transfer",
    description: "Transferziel im kommenden Spiel & Matchplan-Transfer",
    icon: <Compass className="w-4 h-4 text-indigo-600" />,
  },
  {
    id: "moduleH",
    badge: "H",
    badgeColor: "bg-slate-200 text-slate-900 border-slate-400",
    name: "Modul H: Evaluation & Beobachtungen",
    category: "analyse",
    description: "Wochen-Fazit, Zielerreichung, Erkenntnisse für nächste Woche & Notizen",
    icon: <BookOpen className="w-4 h-4 text-slate-700" />,
  },
];

export const COCKPIT_PRINT_PRESETS = [
  {
    id: "all",
    label: "Alle Module (Vollständig)",
    icon: "🌟",
    moduleIds: COCKPIT_PRINT_MODULES.map((m) => m.id),
    description: "Kompletter offizieller Wochenplan mit allen Bereichen A bis F und H",
  },
  {
    id: "compact",
    label: "Kompakt (Ziel & Dramaturgie)",
    icon: "🎯",
    moduleIds: ["header", "meta", "moduleB", "moduleE"],
    description: "Ideal als Aushang: Kopf, Wochenziel und Wochendramaturgie",
  },
  {
    id: "dramaturgy_only",
    label: "Nur Wochendramaturgie (Modul E)",
    icon: "📅",
    moduleIds: ["header", "moduleE"],
    description: "Die Trainingswoche im Querformat für den Trainingsplatz",
  },
  {
    id: "analysis_matchday",
    label: "Matchday & Analyse (A + F + H)",
    icon: "📊",
    moduleIds: ["header", "meta", "moduleA", "moduleF", "moduleH"],
    description: "Rückblick, Transferziel nächster Spieltag und Evaluation",
  },
  {
    id: "individual_staff",
    label: "Förderung & Spezialtrainer (C + D)",
    icon: "👥",
    moduleIds: ["header", "moduleC", "moduleD"],
    description: "Fokus auf Einzelförderung, Athletik, Torwarttrainer und Staff",
  },
  {
    id: "training_focus",
    label: "Trainingssteuerung (B + E)",
    icon: "⚽",
    moduleIds: ["header", "moduleB", "moduleE"],
    description: "Wochenziel und Tagesverlauf der Trainingswoche",
  },
];

interface CockpitPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedModules: string[];
  onToggleModule: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onApplyPreset: (moduleIds: string[]) => void;
  onStartPrint: () => void;
  onExportPdf: () => void;
  onOpenInNewTab?: (autoPrint?: boolean) => void;
  onCopyShareLink?: () => void;
  isExportingPdf?: boolean;
  weekNumber?: number | string;
  planTeam?: string;
}

export const CockpitPrintModal: React.FC<CockpitPrintModalProps> = ({
  isOpen,
  onClose,
  selectedModules,
  onToggleModule,
  onSelectAll,
  onDeselectAll,
  onApplyPreset,
  onStartPrint,
  onExportPdf,
  onOpenInNewTab,
  onCopyShareLink,
  isExportingPdf = false,
  weekNumber,
  planTeam,
}) => {
  const [copiedFeedback, setCopiedFeedback] = React.useState(false);
  const selectedCount = selectedModules.length;
  const totalCount = COCKPIT_PRINT_MODULES.length;

  const handleCopyLink = () => {
    if (onCopyShareLink) {
      onCopyShareLink();
      setCopiedFeedback(true);
      setTimeout(() => setCopiedFeedback(false), 2500);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        id="nlz-cockpit-print-modal"
        className="sm:max-w-[760px] md:max-w-[840px] w-[95vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl z-50 print:hidden gap-0"
      >
        {/* HEADER */}
        <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center text-emerald-600 shrink-0">
              <Printer className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              {(planTeam || weekNumber) && (
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mb-0.5 tabular-nums">
                  {planTeam && <span className="text-emerald-700 font-semibold">{planTeam}</span>}
                  {planTeam && weekNumber && <span aria-hidden="true">·</span>}
                  {weekNumber && <span>KW {weekNumber}</span>}
                </div>
              )}
              <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                Wochenplan drucken
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Wähle die Module aus, die auf dem Ausdruck oder im PDF-Dokument erscheinen sollen.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 text-slate-800 scrollbar-thin bg-slate-50/40">
          {/* PRESETS ROW */}
          <div className="bg-white p-4 rounded-xl border border-slate-200/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                Schnell-Vorlagen
              </span>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={onSelectAll}
                  className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer tabular-nums"
                >
                  Alle ({totalCount})
                </button>
                <button
                  type="button"
                  onClick={onDeselectAll}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  Keine
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-0.5">
              {COCKPIT_PRINT_PRESETS.map((preset) => {
                const isSelected =
                  preset.moduleIds.length === selectedModules.length &&
                  preset.moduleIds.every((id) => selectedModules.includes(id));

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset.moduleIds)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl text-left border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50/70 hover:bg-slate-100 text-slate-700 border-slate-200/80"
                    }`}
                    title={preset.description}
                  >
                    <span className="text-sm shrink-0">{preset.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate leading-tight">{preset.label}</div>
                      <div className={`text-[11px] truncate tabular-nums ${isSelected ? "text-slate-300" : "text-slate-400"}`}>
                        {preset.moduleIds.length} Module
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MODULE SELECTION LIST / GRID */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-xs font-semibold text-slate-700">
                Module für den Druckauftrag auswählen
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                <strong className={selectedCount > 0 ? "text-emerald-700 font-semibold" : "text-rose-600 font-semibold"}>
                  {selectedCount}
                </strong>{" "}
                von {totalCount} aktiv
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {COCKPIT_PRINT_MODULES.map((module) => {
                const isChecked = selectedModules.includes(module.id);

                return (
                  <div
                    key={module.id}
                    onClick={() => onToggleModule(module.id)}
                    className={`p-3 rounded-xl border transition-colors cursor-pointer select-none flex items-start gap-3 group ${
                      isChecked
                        ? "bg-white border-emerald-500/50 ring-1 ring-emerald-500/20"
                        : "bg-white/60 border-slate-200/80 opacity-70 hover:opacity-100 hover:bg-white"
                    }`}
                  >
                    {/* Custom Checkbox */}
                    <div
                      className={`w-4.5 h-4.5 rounded-md flex items-center justify-center mt-0.5 shrink-0 transition-colors border ${
                        isChecked
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-300 group-hover:border-slate-400"
                      }`}
                    >
                      {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>

                    {/* Badge */}
                    <div
                      className="w-6 h-6 rounded-md flex items-center justify-center font-bold text-xs border border-slate-200 bg-slate-50 text-slate-700 shrink-0 mt-0.5"
                    >
                      {module.badge}
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-semibold text-slate-900 leading-tight truncate">
                        {module.name}
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                        {module.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PRINT HINT & ALTERNATIVE ACCESS */}
          <div className="space-y-2 pt-1 border-t border-slate-200/70">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-2">
              <span>
                <strong className="text-slate-800">DIN-A4 Querformat:</strong> Druck &amp; PDF-Export sind für das Querformat optimiert. Falls der Druckdialog eingeschränkt ist, in neuem Tab öffnen.
              </span>
            </div>

            {(onOpenInNewTab || onCopyShareLink) && (
              <div className="flex items-center gap-2 flex-wrap pt-1">
                {onOpenInNewTab && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenInNewTab(true)}
                    className="text-xs font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 rounded-xl h-8.5 px-3 gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                    <span>In neuem Tab öffnen &amp; drucken</span>
                  </Button>
                )}

                {onCopyShareLink && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyLink}
                    className="text-xs font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 rounded-xl h-8.5 px-3 gap-1.5 cursor-pointer"
                  >
                    {copiedFeedback ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 font-semibold">Link kopiert!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-slate-500" />
                        <span>Teilen-Link kopieren</span>
                      </>
                    )}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* FOOTER ACTIONS */}
        <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-medium text-slate-700 border-slate-200 rounded-xl h-9 px-4 cursor-pointer"
          >
            Abbrechen
          </Button>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={selectedCount === 0 || isExportingPdf}
              onClick={onExportPdf}
              className="text-xs font-semibold text-slate-700 border-slate-200 hover:bg-slate-100 rounded-xl h-9 px-3.5 gap-1.5 cursor-pointer"
              title="Die gewählten Module als PDF exportieren"
            >
              <FileDown className="w-4 h-4 text-emerald-600" />
              <span>Als PDF exportieren</span>
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={selectedCount === 0}
              onClick={onStartPrint}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl h-9 px-4 gap-2 cursor-pointer tabular-nums"
              title="Browser-Druckerdialog für die gewählten Module öffnen"
            >
              <Printer className="w-4 h-4" />
              <span>Drucken ({selectedCount})</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
