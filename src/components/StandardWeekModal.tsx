import React, { useState, useEffect } from "react";
import { 
  Sparkles, 
  Layers, 
  Calendar, 
  Check, 
  Copy, 
  Download, 
  Save, 
  Plus, 
  Trash2, 
  ChevronRight, 
  Clock, 
  ArrowRight, 
  SlidersHorizontal, 
  Bookmark, 
  RotateCcw,
  CheckCircle2,
  Info,
  CalendarDays,
  FileCheck,
  Zap,
  Shield,
  Trophy,
  Dumbbell,
  Coffee,
  FileText,
  X
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AutoResizeInput } from "@/components/ui/auto-resize-input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { GamePhaseSelect } from "./GamePhaseSelect";
import { PrincipleSelect } from "./PrincipleSelect";
import { ALL_PRINCIPLES_FLAT } from "../lib/principles";
import { WeeklyTrainingDay, MesoWeek, CustomWeeklyTemplate } from "../../types";
import { NLZ_LEISTUNGSBEREICH_PRESETS, NLZ_WINTERPLATZ_HINWEIS } from "../lib/nlzWeeklyTemplates";

const WEEKDAY_NAMES = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

const DAY_FUNCTION_PRESETS = [
  "Individualisieren / Aktivieren",
  "Entwickeln (Schwerpunkt)",
  "Vertiefen & Belasten (Großfeld)",
  "Stabilisieren & Vorbereiten (Abschluss)",
  "Matchday (Wettkampf)",
  "Regeneration / Ruhetag"
];

const PRINCIPLES_SUGGESTIONS = ALL_PRINCIPLES_FLAT;

export const DEFAULT_7DAY_TRAINING_DAYS: WeeklyTrainingDay[] = [
  {
    id: "default-mo",
    dayName: "Montag",
    type: "rest",
    dayFunction: "Regeneration / Ruhetag",
    focus: "",
    learningGoal: "",
    gamePhase: "",
    principle: "",
    methodology: "",
    intensity: "Low",
    cognitiveLoad: "Niedrig",
    durationMinutes: 0
  },
  {
    id: "default-di",
    dayName: "Dienstag",
    type: "training",
    dayFunction: "Entwickeln (Schwerpunkt)",
    focus: "",
    learningGoal: "",
    gamePhase: "",
    principle: "",
    methodology: "",
    intensity: "High",
    cognitiveLoad: "Mittel",
    durationMinutes: 90
  },
  {
    id: "default-mi",
    dayName: "Mittwoch",
    type: "training",
    dayFunction: "Entwickeln (Schwerpunkt)",
    focus: "",
    learningGoal: "",
    gamePhase: "",
    principle: "",
    methodology: "",
    intensity: "High",
    cognitiveLoad: "Hoch",
    durationMinutes: 90
  },
  {
    id: "default-do",
    dayName: "Donnerstag",
    type: "training",
    dayFunction: "Vertiefen & Belasten (Großfeld)",
    focus: "",
    learningGoal: "",
    gamePhase: "",
    principle: "",
    methodology: "",
    intensity: "High",
    cognitiveLoad: "Hoch",
    durationMinutes: 90
  },
  {
    id: "default-fr",
    dayName: "Freitag",
    type: "training",
    dayFunction: "Stabilisieren & Vorbereiten (Abschluss)",
    focus: "",
    learningGoal: "",
    gamePhase: "",
    principle: "",
    methodology: "",
    intensity: "Low",
    cognitiveLoad: "Niedrig",
    durationMinutes: 75
  },
  {
    id: "default-sa",
    dayName: "Samstag",
    type: "match",
    dayFunction: "Matchday (Wettkampf)",
    focus: "Meisterschaftsspiel",
    learningGoal: "Wettkampfleistung",
    gamePhase: "11vs11",
    principle: "",
    methodology: "Wettkampfspiel",
    intensity: "High",
    cognitiveLoad: "Sehr hoch",
    durationMinutes: 90
  },
  {
    id: "default-so",
    dayName: "Sonntag",
    type: "rest",
    dayFunction: "Regeneration / Ruhetag",
    focus: "",
    learningGoal: "",
    gamePhase: "",
    principle: "",
    methodology: "",
    intensity: "Low",
    cognitiveLoad: "Niedrig",
    durationMinutes: 0
  }
];

export const BUILT_IN_STANDARD_PRESETS = NLZ_LEISTUNGSBEREICH_PRESETS;

const LOCAL_STORAGE_CUSTOM_TEMPLATES_KEY = "nlz_custom_weekly_templates";

export interface StandardWeekModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentWeek: MesoWeek;
  allWeeks?: MesoWeek[];
  defaultWeeklyTemplate?: WeeklyTrainingDay[];
  customWeeklyTemplates?: CustomWeeklyTemplate[];
  onSaveAsDefaultTemplate: (templateDays: WeeklyTrainingDay[]) => void;
  onApplyToCurrentWeek: (templateDays: WeeklyTrainingDay[]) => void;
  onApplyToSubsequentWeeks: (templateDays: WeeklyTrainingDay[]) => void;
  onApplyToSelectedWeeks: (weekIds: string[], templateDays: WeeklyTrainingDay[]) => void;
  onSaveNamedTemplate?: (name: string, description: string, days: WeeklyTrainingDay[]) => void;
  onDeleteNamedTemplate?: (templateId: string) => void;
  planTitle?: string;
  planTeam?: string;
}

export const StandardWeekModal: React.FC<StandardWeekModalProps> = ({
  isOpen,
  onClose,
  currentWeek,
  allWeeks = [],
  defaultWeeklyTemplate,
  customWeeklyTemplates = [],
  onSaveAsDefaultTemplate,
  onApplyToCurrentWeek,
  onApplyToSubsequentWeeks,
  onApplyToSelectedWeeks,
  onSaveNamedTemplate,
  onDeleteNamedTemplate,
  planTitle,
  planTeam
}) => {
  // Working draft of the template days
  const [draftDays, setDraftDays] = useState<WeeklyTrainingDay[]>([]);
  const [activePresetTab, setActivePresetTab] = useState<string>("active-default");
  
  // Custom templates stored locally and from plan
  const [localCustomTemplates, setLocalCustomTemplates] = useState<CustomWeeklyTemplate[]>([]);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDesc, setNewTemplateDesc] = useState("");
  const [isSavingCustomModal, setIsSavingCustomModal] = useState(false);

  // Application Target Selection (Modal subview)
  const [applyMode, setApplyMode] = useState<"current" | "subsequent" | "all" | "selected">("subsequent");
  const [selectedTargetWeekIds, setSelectedTargetWeekIds] = useState<string[]>([]);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [customTemplateError, setCustomTemplateError] = useState<string | null>(null);

  // Initialize and load templates on open
  useEffect(() => {
    if (!isOpen) return;

    // Load custom templates from localStorage
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_CUSTOM_TEMPLATES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setLocalCustomTemplates(parsed);
        }
      }
    } catch (e) {
      console.warn("Could not load custom templates from localStorage", e);
    }

    // Default to the plan's default weekly template or current week
    if (defaultWeeklyTemplate && defaultWeeklyTemplate.length > 0) {
      setDraftDays(JSON.parse(JSON.stringify(defaultWeeklyTemplate)));
      setActivePresetTab("active-default");
    } else if (currentWeek.trainingDays && currentWeek.trainingDays.length > 0) {
      setDraftDays(JSON.parse(JSON.stringify(currentWeek.trainingDays)));
      setActivePresetTab("from-current-week");
    } else {
      setDraftDays(JSON.parse(JSON.stringify(DEFAULT_7DAY_TRAINING_DAYS)));
      setActivePresetTab("active-default");
    }

    // Pre-select subsequent weeks by default
    const subsequent = allWeeks
      .filter((w) => w.weekNumber > currentWeek.weekNumber)
      .map((w) => w.id);
    setSelectedTargetWeekIds(subsequent);
    setFeedbackMessage(null);
  }, [isOpen, defaultWeeklyTemplate, currentWeek, allWeeks]);

  // Combine plan custom templates with local storage
  const combinedCustomTemplates = [
    ...customWeeklyTemplates,
    ...localCustomTemplates.filter((lt) => !customWeeklyTemplates.some((pt) => pt.id === lt.id))
  ];

  // Helper to load a preset into the draft editor
  const handleLoadPreset = (presetId: string) => {
    setActivePresetTab(presetId);
    if (presetId === "active-default") {
      if (defaultWeeklyTemplate && defaultWeeklyTemplate.length > 0) {
        setDraftDays(JSON.parse(JSON.stringify(defaultWeeklyTemplate)));
      } else {
        setDraftDays(JSON.parse(JSON.stringify(DEFAULT_7DAY_TRAINING_DAYS)));
      }
    } else if (presetId === "from-current-week") {
      if (currentWeek.trainingDays && currentWeek.trainingDays.length > 0) {
        setDraftDays(JSON.parse(JSON.stringify(currentWeek.trainingDays)));
      }
    } else {
      const builtIn = BUILT_IN_STANDARD_PRESETS.find((b) => b.id === presetId);
      if (builtIn) {
        setDraftDays(JSON.parse(JSON.stringify(builtIn.days)));
      } else {
        const custom = combinedCustomTemplates.find((c) => c.id === presetId);
        if (custom) {
          setDraftDays(JSON.parse(JSON.stringify(custom.days)));
        }
      }
    }
  };

  // Helper to save current draft as a new named custom template
  const handleSaveAsNamedCustomTemplate = () => {
    if (!newTemplateName.trim()) {
      setCustomTemplateError("Bitte gib einen Namen für die Standardwoche ein.");
      return;
    }
    setCustomTemplateError(null);

    const newTemplate: CustomWeeklyTemplate = {
      id: `tmpl-custom-${Date.now()}`,
      name: newTemplateName.trim(),
      description: newTemplateDesc.trim() || undefined,
      days: JSON.parse(JSON.stringify(draftDays)),
      createdAt: Date.now()
    };

    const updated = [newTemplate, ...localCustomTemplates];
    setLocalCustomTemplates(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_CUSTOM_TEMPLATES_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn("Could not save custom template to localStorage", e);
    }

    if (onSaveNamedTemplate) {
      onSaveNamedTemplate(newTemplate.name, newTemplate.description || "", newTemplate.days);
    }

    setNewTemplateName("");
    setNewTemplateDesc("");
    setIsSavingCustomModal(false);
    setActivePresetTab(newTemplate.id);
    showFeedback(`Vorlage "${newTemplate.name}" erfolgreich gespeichert!`);
  };

  // Helper to delete a custom template
  const handleDeleteCustomTemplate = (templateId: string) => {
    const updated = localCustomTemplates.filter((t) => t.id !== templateId);
    setLocalCustomTemplates(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_CUSTOM_TEMPLATES_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn("Could not remove template from localStorage", e);
    }

    if (onDeleteNamedTemplate) {
      onDeleteNamedTemplate(templateId);
    }

    setActivePresetTab("active-default");
    handleLoadPreset("active-default");
    showFeedback("✓ Vorlage gelöscht.");
  };

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    setTimeout(() => {
      setFeedbackMessage(null);
    }, 4000);
  };

  // Quick Action 1: Set as Plan Default Template
  const handleSaveAsPlanDefault = () => {
    onSaveAsDefaultTemplate(draftDays);
    showFeedback("Als Standardwoche für diesen Plan gespeichert! Zukünftige neue Wochen nutzen dieses Schema.");
  };

  // Apply to weeks execution
  const handleExecuteApply = () => {
    if (applyMode === "current") {
      onApplyToCurrentWeek(draftDays);
      showFeedback(`Standardwoche erfolgreich in KW ${currentWeek.calendarWeek || currentWeek.weekNumber} geladen!`);
      setTimeout(() => onClose(), 600);
    } else if (applyMode === "subsequent") {
      onApplyToSubsequentWeeks(draftDays);
      showFeedback("Standardwoche auf alle Folgewochen übertragen!");
      setTimeout(() => onClose(), 600);
    } else if (applyMode === "all") {
      const allIds = allWeeks.map((w) => w.id);
      onApplyToSelectedWeeks(allIds, draftDays);
      showFeedback("Standardwoche auf ALLE Wochen des Plans angewendet!");
      setTimeout(() => onClose(), 600);
    } else if (applyMode === "selected") {
      if (selectedTargetWeekIds.length === 0) {
        setValidationError("Bitte wähle mindestens eine Ziel-Woche aus.");
        return;
      }
      setValidationError(null);
      onApplyToSelectedWeeks(selectedTargetWeekIds, draftDays);
      showFeedback(`Standardwoche auf ${selectedTargetWeekIds.length} ausgewählte Kalenderwochen angewendet!`);
      setTimeout(() => onClose(), 600);
    }
  };

  if (!isOpen) return null;

  const subsequentWeeks = allWeeks.filter((w) => w.weekNumber > currentWeek.weekNumber);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-5xl w-[96vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-50/40 rounded-2xl border border-slate-200/80 shadow-xl gap-0">
        {/* Modal Top Header */}
        <div className="bg-white px-6 py-4 flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
              <SlidersHorizontal className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500 tabular-nums">
                Aktuell: KW {currentWeek.calendarWeek || currentWeek.weekNumber}{planTeam ? ` · ${planTeam}` : ""}
              </p>
              <DialogTitle className="text-base sm:text-lg font-bold tracking-tight text-slate-900 mt-0.5">
                Standardwoche & Wochendramaturgie-Vorlagen
              </DialogTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                Hinterlege eine komplette Standard-Wochendramaturgie als Vorlage und lade sie flexibel in Folgewochen oder den gesamten Plan.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title="Schließen"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Feedback Alert if present */}
        {feedbackMessage && (
          <div className="bg-emerald-50 border-b border-emerald-200/80 text-emerald-800 text-xs font-medium px-6 py-2.5 flex items-center justify-between gap-2 shrink-0 animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{feedbackMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackMessage(null)}
              className="text-emerald-600 hover:text-emerald-900 font-semibold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Inline Validation Error if present */}
        {validationError && (
          <div className="bg-rose-50 border-b border-rose-200/80 text-rose-700 text-xs font-medium px-6 py-2.5 flex items-center justify-between gap-2 shrink-0 animate-in fade-in">
            <span>{validationError}</span>
            <button
              type="button"
              onClick={() => setValidationError(null)}
              className="text-rose-500 hover:text-rose-800 font-semibold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Modal Body Container with 2-Column or Tabs Layout */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* 1. SECTION: TEMPLATE SELECTION BAR */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                Vorlage auswählen oder aus aktueller Woche übernehmen:
              </label>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsSavingCustomModal(true)}
                  className="text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border-slate-200 h-7.5 px-2.5 rounded-lg gap-1 cursor-pointer"
                  title="Aktuellen Entwurf als eigene benannte Vorlage speichern"
                >
                  <Bookmark className="w-3.5 h-3.5 text-blue-600" />
                  <span>Als eigene Vorlage speichern</span>
                </Button>
              </div>
            </div>

            {/* Template Selector Chips */}
            <div className="flex flex-wrap gap-1.5 items-center">
              {/* Active Plan Default */}
              <button
                type="button"
                onClick={() => handleLoadPreset("active-default")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  activePresetTab === "active-default"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                    : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Plan-Standardwoche</span>
              </button>

              {/* From Current Week */}
              <button
                type="button"
                onClick={() => handleLoadPreset("from-current-week")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                  activePresetTab === "from-current-week"
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70"
                }`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Aus aktueller KW ({currentWeek.calendarWeek || currentWeek.weekNumber})</span>
              </button>

              {/* Built-in Presets */}
              {BUILT_IN_STANDARD_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleLoadPreset(preset.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 border ${
                    activePresetTab === preset.id
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70"
                  }`}
                >
                  <span>{preset.name}</span>
                  <span className="text-[10px] opacity-70 bg-black/10 px-1.5 py-0.2 rounded-lg font-normal">
                    {preset.badge}
                  </span>
                </button>
              ))}

              {/* User Custom Saved Templates */}
              {combinedCustomTemplates.map((custom) => (
                <div
                  key={custom.id}
                  className={`inline-flex items-center rounded-xl border text-xs font-bold transition-all ${
                    activePresetTab === custom.id
                      ? "bg-purple-700 text-white border-purple-700 shadow-xs"
                      : "bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoadPreset(custom.id)}
                    className="px-2.5 py-1.5 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3" />
                    <span>{custom.name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCustomTemplate(custom.id);
                    }}
                    className="pr-2 pl-1 py-1.5 hover:text-rose-300 opacity-60 hover:opacity-100 cursor-pointer"
                    title="Vorlage löschen"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {/* Active Built-in Preset Information Card */}
            {(() => {
              const activeBuiltIn = BUILT_IN_STANDARD_PRESETS.find((p) => p.id === activePresetTab);
              if (!activeBuiltIn) return null;
              return (
                <div className="mt-3 p-4 bg-slate-50/80 text-slate-900 rounded-xl border border-slate-200/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-lg">
                        {activeBuiltIn.badge}
                      </span>
                      <h4 className="text-sm font-bold text-slate-900">{activeBuiltIn.name}</h4>
                    </div>
                    <span className="text-[11px] font-medium text-slate-600">
                      Rhythmus: {activeBuiltIn.matchdayRhythm}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {activeBuiltIn.description}
                  </p>
                  {/* Winterbetrieb Notice */}
                  <div className="flex items-start gap-2 text-[11px] text-blue-900 bg-blue-50/80 p-2.5 rounded-lg border border-blue-200/80">
                    <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <strong className="font-semibold text-blue-950">Hinweis Winterbetrieb (begrenzte Platzverhältnisse):</strong>
                      <p className="text-blue-800 leading-normal">
                        {NLZ_WINTERPLATZ_HINWEIS}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 2. SECTION: EDITABLE 7-DAY DRAMATURGY PREVIEW */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3 sm:p-4 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
                  <span>Wochendramaturgie-Verlauf ({draftDays.length} Tage)</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  Passe die einzelnen Trainingstage, Schwerpunkte, Belastungsstufen und Funktionen an.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const newDay: WeeklyTrainingDay = {
                      id: `d-custom-${Date.now()}`,
                      dayName: "Mittwoch",
                      type: "training",
                      dayFunction: "Entwickeln (Schwerpunkt)",
                      focus: "Neuer Trainingsschwerpunkt",
                      learningGoal: "",
                      gamePhase: "",
                      principle: "",
                      methodology: "Spielform",
                      intensity: "Medium",
                      cognitiveLoad: "Mittel",
                      durationMinutes: 90,
                      notes: ""
                    };
                    setDraftDays([...draftDays, newDay]);
                  }}
                  className="text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 h-8 rounded-lg gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tag hinzufügen</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (defaultWeeklyTemplate && defaultWeeklyTemplate.length > 0) {
                      setDraftDays(JSON.parse(JSON.stringify(defaultWeeklyTemplate)));
                      setActivePresetTab("active-default");
                    } else if (currentWeek.trainingDays && currentWeek.trainingDays.length > 0) {
                      setDraftDays(JSON.parse(JSON.stringify(currentWeek.trainingDays)));
                      setActivePresetTab("from-current-week");
                    } else {
                      setDraftDays(JSON.parse(JSON.stringify(DEFAULT_7DAY_TRAINING_DAYS)));
                      setActivePresetTab("active-default");
                    }
                  }}
                  className="text-xs text-slate-400 hover:text-slate-700 h-8 gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Zurücksetzen</span>
                </Button>
              </div>
            </div>

            {/* Days Grid / List */}
            <div className="p-3 sm:p-4 space-y-3">
              {draftDays.map((day, idx) => (
                <div
                  key={day.id || idx}
                  className="p-3.5 sm:p-4 bg-slate-50/70 hover:bg-slate-50 border border-slate-200 rounded-xl space-y-3 transition-colors shadow-2xs"
                >
                  {/* Top Bar for this day */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-900 text-white font-black text-xs flex items-center justify-center">
                        {idx + 1}
                      </span>

                      {/* Day Name Selector */}
                      <select
                        value={day.dayName}
                        onChange={(e) => {
                          const copy = [...draftDays];
                          copy[idx] = { ...copy[idx], dayName: e.target.value };
                          setDraftDays(copy);
                        }}
                        className="bg-white border border-slate-200 text-xs font-black rounded-lg px-2.5 py-1 shadow-2xs text-slate-800 focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                      >
                        {WEEKDAY_NAMES.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>

                      {/* Type Selector */}
                      <select
                        value={day.type || "training"}
                        onChange={(e) => {
                          const copy = [...draftDays];
                          copy[idx] = { ...copy[idx], type: e.target.value as any };
                          setDraftDays(copy);
                        }}
                        className="bg-white border border-slate-200 text-xs font-bold rounded-lg px-2 py-1 shadow-2xs text-slate-700 cursor-pointer"
                      >
                        <option value="training">⚽ Training</option>
                        <option value="match">🏆 Matchday (Wettkampf)</option>
                        <option value="rest">🧘 Ruhetag / Erholung</option>
                        <option value="other">📋 Sonstiges</option>
                      </select>

                      {/* Day Function Selector */}
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          list={`day-function-list-${idx}`}
                          value={day.dayFunction || ""}
                          onChange={(e) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], dayFunction: e.target.value };
                            setDraftDays(copy);
                          }}
                          placeholder="Funktion (z.B. Entwickeln)..."
                          className="bg-white border border-slate-200 text-xs font-medium rounded-lg px-2.5 py-1 shadow-2xs text-slate-800 w-48 focus:ring-1 focus:ring-emerald-500"
                        />
                        <datalist id={`day-function-list-${idx}`}>
                          {DAY_FUNCTION_PRESETS.map((f) => (
                            <option key={f} value={f} />
                          ))}
                        </datalist>
                      </div>

                      {/* Physical Intensity */}
                      <select
                        value={day.intensity || "Medium"}
                        onChange={(e) => {
                          const copy = [...draftDays];
                          copy[idx] = { ...copy[idx], intensity: e.target.value as any };
                          setDraftDays(copy);
                        }}
                        className={`text-xs font-black rounded-lg px-2 py-1 border shadow-2xs cursor-pointer ${
                          day.intensity === "High"
                            ? "bg-rose-50 text-rose-800 border-rose-200"
                            : day.intensity === "Medium"
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-emerald-50 text-emerald-800 border-emerald-200"
                        }`}
                      >
                        <option value="Low">⚡ Low Belastung</option>
                        <option value="Medium">⚡⚡ Medium Belastung</option>
                        <option value="High">⚡⚡⚡ High Belastung</option>
                        <option value="Recovery">🧘 Regeneration</option>
                      </select>

                      {/* Cognitive Load */}
                      <select
                        value={day.cognitiveLoad || "Mittel"}
                        onChange={(e) => {
                          const copy = [...draftDays];
                          copy[idx] = { ...copy[idx], cognitiveLoad: e.target.value as any };
                          setDraftDays(copy);
                        }}
                        className="bg-white border border-slate-200 text-xs font-bold rounded-lg px-2 py-1 text-slate-700 cursor-pointer"
                      >
                        <option value="Niedrig">🧠 Niedrig kognitiv</option>
                        <option value="Mittel">🧠 Mittel kognitiv</option>
                        <option value="Hoch">🧠 Hoch kognitiv</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1 text-slate-500 text-xs font-bold bg-white px-2 py-1 rounded-lg border border-slate-200">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <input
                          type="number"
                          value={day.durationMinutes || 90}
                          onChange={(e) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], durationMinutes: Number(e.target.value) || 0 };
                            setDraftDays(copy);
                          }}
                          className="w-10 text-center font-black text-slate-800 focus:outline-none"
                        />
                        <span className="text-[10px] text-slate-400">Min</span>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDraftDays(draftDays.filter((_, i) => i !== idx));
                        }}
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 h-7 w-7 p-0 rounded-lg cursor-pointer"
                        title="Tag entfernen"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* Fields Grid / Free Notes for Rest Day */}
                  {day.type === "rest" ? (
                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-2.5 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <div className="flex items-center gap-1.5">
                          <span className="p-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
                            <Coffee className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-xs font-black text-slate-800 uppercase tracking-wider">
                            Freies Notizfeld (Ruhetag / Erholung)
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg">
                          🧘 Trainingsfrei
                        </span>
                      </div>

                      {/* Quick Chips */}
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          "Voller Ruhetag",
                          "Aktive Regeneration (Mobility & Blackroll)",
                          "Schule & Hausaufgaben",
                          "Individuelles Athletik-/Stabiprogramm",
                          "Physio & Reha"
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              const current = day.notes || "";
                              const next = current ? `${current}\n• ${preset}` : preset;
                              const copy = [...draftDays];
                              copy[idx] = { ...copy[idx], notes: next, focus: next, learningGoal: next };
                              setDraftDays(copy);
                            }}
                            className="text-[10px] font-medium bg-slate-50 hover:bg-blue-50 hover:text-blue-800 text-slate-600 border border-slate-200 hover:border-blue-300 px-2 py-0.5 rounded-lg cursor-pointer transition-colors"
                          >
                            + {preset}
                          </button>
                        ))}
                      </div>

                      <Textarea
                        value={day.notes || day.focus || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          const copy = [...draftDays];
                          copy[idx] = { ...copy[idx], notes: val, focus: val || "Ruhetag / Frei", learningGoal: val };
                          setDraftDays(copy);
                        }}
                        placeholder="Freies Notizfeld für diesen Ruhetag (z.B. Erholungsvorgaben, Hausaufgaben, Absprachen)..."
                        className="text-xs bg-slate-50 border-slate-300 rounded-lg p-2.5 min-h-[85px] leading-relaxed resize-y focus:ring-2 focus:ring-blue-500 focus:bg-white text-slate-900"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                      {/* Focus & Learning Goal */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-emerald-800 flex items-center gap-1">
                          🎯 Tagesziel & Hauptfokus
                        </label>
                        <AutoResizeInput
                          value={day.focus || day.learningGoal || ""}
                          onChange={(e) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], focus: e.target.value, learningGoal: e.target.value };
                            setDraftDays(copy);
                          }}
                          placeholder="z. B. Die Spieler lösen sich aus dem Deckungsschatten, wenn der Ballführende unter Druck gerät..."
                          className="min-h-[32px] text-xs bg-white rounded-lg font-bold text-slate-900 border border-slate-200 px-2.5 py-1.5 leading-snug"
                          title={day.focus || day.learningGoal || "Schablone: Die Spieler [Handlung], indem sie [Verhalten] in [Spielsituation] umsetzen."}
                        />
                      </div>

                      {/* Game Phase */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-blue-800 flex items-center gap-1">
                          🔄 Spielphase
                        </label>
                        <GamePhaseSelect
                          variant="compact"
                          value={day.gamePhase || ""}
                          onChange={(val) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], gamePhase: val };
                            setDraftDays(copy);
                          }}
                          placeholder="Spielphase wählen..."
                        />
                      </div>

                      {/* Tactical Principle */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-slate-700 flex items-center gap-1">
                          📐 Taktisches Prinzip
                        </label>
                        <PrincipleSelect
                          value={day.principle || ""}
                          onChange={(val) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], principle: val };
                            setDraftDays(copy);
                          }}
                          placeholder="z.B. Rest, Linie Brechen, Gierig..."
                          variant="compact"
                          multiple={true}
                        />
                      </div>

                      {/* Methodology */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-purple-800 flex items-center gap-1">
                          🧪 Methodik / Spielform
                        </label>
                        <AutoResizeInput
                          value={day.methodology || ""}
                          onChange={(e) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], methodology: e.target.value };
                            setDraftDays(copy);
                          }}
                          placeholder="z.B. Spielform (Positionsspiel 4v4+3)"
                          className="min-h-[32px] text-xs bg-white rounded-lg border border-slate-200 px-2.5 py-1.5 leading-snug text-slate-800"
                        />
                      </div>

                      {/* Video & Specialist Inputs */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-teal-800 flex items-center gap-1">
                          📹 Video / Spezialtrainer
                        </label>
                        <AutoResizeInput
                          value={day.videoInput || day.specialistInput || ""}
                          onChange={(e) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], videoInput: e.target.value, specialistInput: e.target.value };
                            setDraftDays(copy);
                          }}
                          placeholder="z.B. Clip-Impuls (5 Min.), TW: Technik-Block"
                          className="min-h-[32px] text-xs bg-white rounded-lg border border-slate-200 px-2.5 py-1.5 leading-snug text-slate-800"
                        />
                      </div>

                      {/* Notes & Coaching Points */}
                      <div className="space-y-1">
                        <label className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1">
                          📋 Grobe Inhalte / Notizen
                        </label>
                        <AutoResizeInput
                          value={day.notes || ""}
                          onChange={(e) => {
                            const copy = [...draftDays];
                            copy[idx] = { ...copy[idx], notes: e.target.value };
                            setDraftDays(copy);
                          }}
                          placeholder="z.B. Rondo 4v4+3, Torschuss, Standards"
                          className="min-h-[32px] text-xs bg-white rounded-lg border border-slate-200 px-2.5 py-1.5 leading-snug text-slate-800"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 3. SECTION: APPLICATION TARGET & ACTION ENGINE */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                <ArrowRight className="w-4 h-4 text-emerald-600" />
                Ziel für das Laden & Übertragen festlegen:
              </label>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSaveAsPlanDefault}
                className="text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border-slate-300 h-8 rounded-lg gap-1.5 cursor-pointer"
                title="Speichert diesen Entwurf als Standardwert für diesen Plan"
              >
                <Save className="w-3.5 h-3.5 text-emerald-700" />
                <span>Als Standardwert für Plan hinterlegen</span>
              </Button>
            </div>

            {/* Application Modes Radio Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Option 1: Folgewochen (Standard) */}
              <button
                type="button"
                onClick={() => setApplyMode("subsequent")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                  applyMode === "subsequent"
                    ? "bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/20 shadow-2xs"
                    : "bg-slate-50/60 border-slate-200 hover:bg-slate-100/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-900">Auf alle Folgewochen</span>
                  {applyMode === "subsequent" && <Check className="w-4 h-4 text-emerald-600 font-bold" />}
                </div>
                <p className="text-[11px] text-slate-500 font-medium">
                  Ab nächster Kalenderwoche bis Saisonende ({subsequentWeeks.length} Folgewochen).
                </p>
              </button>

              {/* Option 2: Nur aktuelle Woche */}
              <button
                type="button"
                onClick={() => setApplyMode("current")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                  applyMode === "current"
                    ? "bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/20 shadow-2xs"
                    : "bg-slate-50/60 border-slate-200 hover:bg-slate-100/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-900">Nur in KW {currentWeek.calendarWeek || currentWeek.weekNumber}</span>
                  {applyMode === "current" && <Check className="w-4 h-4 text-blue-600 font-bold" />}
                </div>
                <p className="text-[11px] text-slate-500 font-medium">
                  Lädt das Schema nur in die aktuell geöffnete Kalenderwoche.
                </p>
              </button>

              {/* Option 3: Auf gesamten Plan */}
              <button
                type="button"
                onClick={() => setApplyMode("all")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                  applyMode === "all"
                    ? "bg-purple-50/70 border-purple-500 ring-2 ring-purple-500/20 shadow-2xs"
                    : "bg-slate-50/60 border-slate-200 hover:bg-slate-100/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-900">Gesamter Plan</span>
                  {applyMode === "all" && <Check className="w-4 h-4 text-purple-600 font-bold" />}
                </div>
                <p className="text-[11px] text-slate-500 font-medium">
                  Auf alle {allWeeks.length} Kalenderwochen des Plans anwenden.
                </p>
              </button>

              {/* Option 4: Ausgewählte Wochen */}
              <button
                type="button"
                onClick={() => setApplyMode("selected")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                  applyMode === "selected"
                    ? "bg-amber-50/70 border-amber-500 ring-2 ring-amber-500/20 shadow-2xs"
                    : "bg-slate-50/60 border-slate-200 hover:bg-slate-100/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs text-slate-900">Kalenderwochen auswählen</span>
                  {applyMode === "selected" && <Check className="w-4 h-4 text-amber-600 font-bold" />}
                </div>
                <p className="text-[11px] text-slate-500 font-medium">
                  Gezielt einzelne Kalenderwochen ankreuzen ({selectedTargetWeekIds.length} gewählt).
                </p>
              </button>
            </div>

            {/* Week Selector Chips when "selected" is chosen */}
            {applyMode === "selected" && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700">Kalenderwochen ankreuzen:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedTargetWeekIds(allWeeks.map((w) => w.id))}
                      className="text-xs text-emerald-700 font-bold hover:underline cursor-pointer"
                    >
                      Alle auswählen
                    </button>
                    <span className="text-slate-300">•</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTargetWeekIds(
                          allWeeks.filter((w) => w.weekNumber > currentWeek.weekNumber).map((w) => w.id)
                        )
                      }
                      className="text-xs text-blue-700 font-bold hover:underline cursor-pointer"
                    >
                      Nur Folgewochen
                    </button>
                    <span className="text-slate-300">•</span>
                    <button
                      type="button"
                      onClick={() => setSelectedTargetWeekIds([])}
                      className="text-xs text-slate-500 hover:underline cursor-pointer"
                    >
                      Keine
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5 max-h-36 overflow-y-auto p-1 bg-slate-50 rounded-xl border border-slate-200">
                  {allWeeks.map((w) => {
                    const isChecked = selectedTargetWeekIds.includes(w.id);
                    return (
                      <label
                        key={w.id}
                        className={`flex items-center gap-2 p-2 rounded-lg text-xs font-bold cursor-pointer transition-all border ${
                          isChecked
                            ? "bg-white text-emerald-900 border-emerald-400 shadow-2xs"
                            : "bg-transparent text-slate-600 border-transparent hover:bg-white/70"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedTargetWeekIds([...selectedTargetWeekIds, w.id]);
                            } else {
                              setSelectedTargetWeekIds(selectedTargetWeekIds.filter((id) => id !== w.id));
                            }
                          }}
                          className="w-3.5 h-3.5 rounded-lg text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span>KW {w.calendarWeek || w.weekNumber}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500 font-medium">
            Plan: <strong className="text-slate-800">{planTitle || "Periodisierungsplan"}</strong> {planTeam ? `(${planTeam})` : ""}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="text-xs font-medium text-slate-700 border-slate-200 rounded-xl h-9 px-4 cursor-pointer"
            >
              Schließen
            </Button>

            <Button
              type="button"
              onClick={handleExecuteApply}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl h-9 px-4 gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {applyMode === "current"
                  ? `In KW ${currentWeek.calendarWeek || currentWeek.weekNumber} laden`
                  : applyMode === "subsequent"
                  ? `Auf ${subsequentWeeks.length} Folgewochen übertragen`
                  : applyMode === "all"
                  ? "Auf alle Wochen des Plans anwenden"
                  : `Auf ${selectedTargetWeekIds.length} gewählte Kalenderwochen übertragen`}
              </span>
            </Button>
          </div>
        </div>
      </DialogContent>

      {/* Subdialog: Save named template */}
      {isSavingCustomModal && (
        <Dialog open={isSavingCustomModal} onOpenChange={(open) => { if (!open) { setIsSavingCustomModal(false); setCustomTemplateError(null); } }}>
          <DialogContent className="max-w-md p-0 overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0">
            <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0 mt-0.5">
                  <Bookmark className="w-4 h-4" />
                </div>
                <div>
                  <DialogTitle className="text-base font-bold text-slate-900 tracking-tight text-left">
                    Als eigene Vorlage abspeichern
                  </DialogTitle>
                  <p className="text-xs text-slate-500 mt-0.5 text-left">
                    Aktuelle Wochendramaturgie benennen
                  </p>
                </div>
              </div>
            </DialogHeader>

            <div className="p-6 space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="font-medium text-slate-700">Name der Vorlage *</label>
                <Input
                  value={newTemplateName}
                  onChange={(e) => {
                    setNewTemplateName(e.target.value);
                    if (customTemplateError) setCustomTemplateError(null);
                  }}
                  placeholder="z.B. U19 5-Tage Belastungswoche"
                  className="text-xs font-medium"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-medium text-slate-700">Beschreibung (optional)</label>
                <Input
                  value={newTemplateDesc}
                  onChange={(e) => setNewTemplateDesc(e.target.value)}
                  placeholder="z.B. Für Spielzeiten mit 2 Schultrainings..."
                  className="text-xs"
                />
              </div>

              {customTemplateError && (
                <p className="text-xs text-rose-600 font-medium bg-rose-50 border border-rose-200/80 px-3 py-2 rounded-xl">
                  {customTemplateError}
                </p>
              )}
            </div>

            <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => { setIsSavingCustomModal(false); setCustomTemplateError(null); }}
                className="text-xs font-medium rounded-xl h-9 px-4 border-slate-200 text-slate-700 cursor-pointer"
              >
                Abbrechen
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveAsNamedCustomTemplate}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl h-9 px-4 cursor-pointer"
              >
                Speichern
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Dialog>
  );
};
