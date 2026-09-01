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
    description: "Transferziel im kommenden Spiel sowie Gegner-Anforderungen & Matchplan",
    icon: <Compass className="w-4 h-4 text-indigo-600" />,
  },
  {
    id: "moduleG",
    badge: "G",
    badgeColor: "bg-rose-100 text-rose-900 border-rose-300",
    name: "Modul G: Spielform der Woche (Master-Übung)",
    category: "training",
    description: "Exemplarische Spielform mit Taktikskizze, Organisation & Coachingpunkten",
    icon: <Sparkles className="w-4 h-4 text-rose-600" />,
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
    description: "Kompletter offizieller Wochenplan mit allen Bereichen A bis H",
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
    id: "training_exercise",
    label: "Trainingssteuerung & Spielform (B + E + G)",
    icon: "⚽",
    moduleIds: ["header", "moduleB", "moduleE", "moduleG"],
    description: "Wochenziel, Tagesverlauf und Spielform mit Taktikskizze",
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
        className="sm:max-w-[760px] md:max-w-[840px] w-[95vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-50 rounded-3xl border border-slate-300 shadow-2xl z-50 print:hidden"
      >
        {/* HEADER */}
        <DialogHeader className="p-4 sm:p-5 bg-[#0b2240] text-white border-b border-[#163b6d] shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-emerald-400 font-black shadow-inner">
                <Printer className="w-5 h-5 text-emerald-300" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-black tracking-wide uppercase text-white flex items-center gap-2">
                  <span>Wochenplan drucken</span>
                  {planTeam && (
                    <span className="text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-400/30 font-extrabold normal-case">
                      {planTeam}
                    </span>
                  )}
                  {weekNumber && (
                    <span className="text-xs bg-blue-500/20 text-blue-200 px-2 py-0.5 rounded-full border border-blue-400/30 font-mono font-extrabold normal-case">
                      KW {weekNumber}
                    </span>
                  )}
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-300 mt-0.5">
                  Wähle die Module aus, die auf dem Ausdruck oder im PDF-Dokument erscheinen sollen.
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-slate-800 scrollbar-thin">
          {/* PRESETS ROW */}
          <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
                Schnell-Vorlagen (Presets)
              </span>
              <div className="flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={onSelectAll}
                  className="text-[11px] font-extrabold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                >
                  Alle ({totalCount})
                </button>
                <button
                  type="button"
                  onClick={onDeselectAll}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                >
                  Keine
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-0.5">
              {COCKPIT_PRINT_PRESETS.map((preset) => {
                const isSelected =
                  preset.moduleIds.length === selectedModules.length &&
                  preset.moduleIds.every((id) => selectedModules.includes(id));

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset.moduleIds)}
                    className={`flex items-center gap-2 p-2 rounded-xl text-left border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#0b2240] text-white border-[#0b2240] shadow-sm ring-2 ring-emerald-400/40"
                        : "bg-slate-50/80 hover:bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                    title={preset.description}
                  >
                    <span className="text-sm shrink-0">{preset.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-black truncate leading-tight">{preset.label}</div>
                      <div className={`text-[9px] truncate ${isSelected ? "text-slate-300" : "text-slate-400"}`}>
                        {preset.moduleIds.length} Module
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MODULE SELECTION LIST / GRID */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                Module für den Druckauftrag auswählen
              </span>
              <span className="text-xs font-bold text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-full">
                <strong className={selectedCount > 0 ? "text-emerald-700 font-black" : "text-rose-600"}>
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
                    className={`p-3 rounded-2xl border transition-all cursor-pointer select-none flex items-start gap-3 relative group ${
                      isChecked
                        ? "bg-white border-[#0b2240]/40 shadow-xs ring-1 ring-[#0b2240]/20"
                        : "bg-slate-100/70 border-slate-200 opacity-65 hover:opacity-100 hover:bg-white"
                    }`}
                  >
                    {/* Custom Checkbox */}
                    <div
                      className={`w-5 h-5 rounded-lg flex items-center justify-center mt-0.5 shrink-0 transition-colors border ${
                        isChecked
                          ? "bg-[#0b2240] border-[#0b2240] text-white"
                          : "bg-white border-slate-300 group-hover:border-slate-400"
                      }`}
                    >
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>

                    {/* Badge */}
                    <div
                      className={`w-6 h-6 rounded-md flex items-center justify-center font-black text-xs border shrink-0 mt-0.5 ${module.badgeColor}`}
                    >
                      {module.badge}
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-black text-slate-900 leading-tight flex items-center gap-1.5">
                        <span className="truncate">{module.name}</span>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-2 leading-relaxed">
                        {module.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PRINT HINT & ALTERNATIVE ACCESS */}
          <div className="space-y-2">
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2.5 flex items-center justify-between gap-2.5 text-xs text-emerald-950">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-black text-[10px] uppercase tracking-wider">
                  DIN-A4 Querformat
                </span>
                <span className="text-[11px] font-semibold text-emerald-900">
                  Druck & PDF-Export sind optimal für das <strong>Querformat (Landscape)</strong> formatiert.
                </span>
              </div>
            </div>

            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-2.5 flex items-center gap-2.5 text-xs text-blue-900">
              <span className="text-base shrink-0">💡</span>
              <div className="text-[11px] leading-relaxed">
                <strong>Tipp:</strong> Falls dein Browser den Druckdialog im Vorschaufenster einschränkt, nutze einfach <strong>"In neuem Tab öffnen & drucken"</strong>.
              </div>
            </div>

            {(onOpenInNewTab || onCopyShareLink) && (
              <div className="flex items-center gap-2 flex-wrap pt-0.5">
                {onOpenInNewTab && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenInNewTab(true)}
                    className="text-xs font-bold text-blue-800 bg-blue-50/50 border-blue-200 hover:bg-blue-100 rounded-xl h-8.5 px-3 gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                    <span>In neuem Tab öffnen & drucken</span>
                  </Button>
                )}

                {onCopyShareLink && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyLink}
                    className="text-xs font-bold text-slate-700 bg-slate-50 border-slate-200 hover:bg-slate-100 rounded-xl h-8.5 px-3 gap-1.5 cursor-pointer shadow-2xs"
                  >
                    {copiedFeedback ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 font-extrabold">Link kopiert!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-slate-600" />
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
        <DialogFooter className="p-3.5 sm:p-4 bg-white border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="text-xs font-bold text-slate-700 border-slate-300 rounded-xl h-9 px-4 cursor-pointer"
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
              className="text-xs font-bold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-xl h-9 px-3.5 gap-1.5 cursor-pointer shadow-2xs"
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
              className="bg-[#0b2240] hover:bg-slate-800 text-white font-black text-xs rounded-xl h-9 px-4.5 gap-2 shadow-md shadow-[#0b2240]/20 cursor-pointer"
              title="Browser-Druckerdialog für die gewählten Module öffnen"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>Drucken ({selectedCount})</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
