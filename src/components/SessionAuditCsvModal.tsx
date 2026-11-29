import React, { useState, useMemo } from "react";
import { TrainingSession } from "@/types";
import {
  auditTrainingSessions,
  generateFieldsCsvString,
  generateExerciseLevelCsvString,
  triggerCsvDownload
} from "../lib/sessionAuditCsv";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Download,
  Copy,
  Check,
  FileSpreadsheet,
  X,
  Target,
  Dumbbell,
  Search,
  Filter,
  Share2,
  CheckCircle2
} from "lucide-react";

interface SessionAuditCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessions: TrainingSession[];
}

export function SessionAuditCsvModal({ isOpen, onClose, sessions }: SessionAuditCsvModalProps) {
  const [activeTab, setActiveTab] = useState<"fields" | "exercises" | "raw">("fields");
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [copiedStatus, setCopiedStatus] = useState<string | null>(null);

  // Compute live audit
  const { fieldResults, exerciseResults } = useMemo(() => {
    return auditTrainingSessions(sessions);
  }, [sessions]);

  // Generate CSV strings
  const fieldsCsvString = useMemo(() => {
    return generateFieldsCsvString(fieldResults, ";");
  }, [fieldResults]);

  const exerciseCsvString = useMemo(() => {
    return generateExerciseLevelCsvString(exerciseResults, ";");
  }, [exerciseResults]);

  // Filtered fields for preview table
  const filteredFields = useMemo(() => {
    return fieldResults.filter((f) => {
      const matchesSearch =
        f.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.key.toLowerCase().includes(searchTerm.toLowerCase()) ||
        f.recommendation.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCat = categoryFilter === "all" || f.category === categoryFilter;
      return matchesSearch && matchesCat;
    });
  }, [fieldResults, searchTerm, categoryFilter]);

  const distinctCategories = useMemo(() => {
    const set = new Set<string>();
    fieldResults.forEach((f) => set.add(f.category));
    return Array.from(set);
  }, [fieldResults]);

  const handleDownloadFieldsCsv = () => {
    const timestamp = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(`training_sessions_field_audit_${timestamp}.csv`, fieldsCsvString);
  };

  const handleDownloadExerciseCsv = () => {
    const timestamp = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(`training_sessions_exercise_audit_${timestamp}.csv`, exerciseCsvString);
  };

  const handleCopyCsv = (type: "fields" | "exercise" | "both") => {
    let text = "";
    if (type === "fields") text = fieldsCsvString;
    else if (type === "exercise") text = exerciseCsvString;
    else text = `${fieldsCsvString}\r\n\r\n--- UEBUNGSLEVEL-STATISTIK ---\r\n\r\n${exerciseCsvString}`;

    navigator.clipboard.writeText(text).then(() => {
      setCopiedStatus(type);
      setTimeout(() => setCopiedStatus(null), 2500);
    });
  };

  const handleShareLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("audit", "sessions");
    navigator.clipboard.writeText(url.toString()).then(() => {
      setCopiedStatus("link");
      setTimeout(() => setCopiedStatus(null), 2500);
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-w-6xl w-[96vw] max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl border border-slate-200/80 shadow-xl bg-white gap-0"
      >
        {/* Header Bar */}
        <div className="bg-white px-6 py-4 shrink-0 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium text-slate-500 tabular-nums">
                Live-Datenbank CSV-Audit · {sessions.length} Einheiten analysiert
              </p>
              <DialogTitle className="text-lg font-bold tracking-tight text-slate-900 mt-0.5">
                Feld-Nutzungs- & Übungs-Audit (CSV)
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Statistische Gesamtanalyse aller Felder, Min/Max/Median für numerische Zeiten, Default-Trägheit und Übungs-Individualisierungen.
              </DialogDescription>
            </div>

            {/* Quick Actions (Downloads & Share) */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={handleShareLink}
                className="border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-xl h-8.5 gap-1.5 cursor-pointer"
                title="Teilbaren Link kopieren"
              >
                {copiedStatus === "link" ? (
                  <>
                    <Check size={14} className="text-emerald-600" />
                    <span className="text-emerald-700">Link kopiert!</span>
                  </>
                ) : (
                  <>
                    <Share2 size={14} />
                    <span>Link teilen</span>
                  </>
                )}
              </Button>

              <Button
                size="sm"
                onClick={handleDownloadFieldsCsv}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl h-8.5 gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>CSV herunterladen</span>
              </Button>

              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Schließen"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Sub Navigation */}
          <div className="inline-flex flex-wrap items-center gap-1 mt-4 p-1 bg-slate-100 rounded-xl">
            <button
              onClick={() => setActiveTab("fields")}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer tabular-nums ${
                activeTab === "fields"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Target size={13} />
              <span>1. Feld-Statistik ({fieldResults.length} Felder)</span>
            </button>

            <button
              onClick={() => setActiveTab("exercises")}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "exercises"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Dumbbell size={13} />
              <span>2. Übungs-Level Deep-Dive</span>
            </button>

            <button
              onClick={() => setActiveTab("raw")}
              className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "raw"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileSpreadsheet size={13} />
              <span>3. Roh-CSV anzeigen & kopieren</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50 space-y-4">
          {/* TAB 1: FIELD AUDIT TABLE */}
          {activeTab === "fields" && (
            <div className="space-y-4">
              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Feld suchen (z.B. Dauer, Spielphase, Notiz)..."
                    className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
                    <Filter size={12} />
                    Kategorie:
                  </span>
                  <button
                    onClick={() => setCategoryFilter("all")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      categoryFilter === "all"
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    Alle ({fieldResults.length})
                  </button>
                  {distinctCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 ${
                        categoryFilter === cat
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Summary KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                  <div className="text-[11px] font-medium text-slate-500">Analysierte Trainings</div>
                  <div className="text-2xl font-bold text-slate-900 mt-0.5">{sessions.length}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Live aus Firestore</div>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                  <div className="text-[11px] font-medium text-slate-500">Kern-Felder (Hohe Nutzung)</div>
                  <div className="text-2xl font-bold text-emerald-600 mt-0.5">
                    {fieldResults.filter((f) => f.userInputPct >= 40 || f.filledPct >= 70).length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Unverzichtbare Felder</div>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                  <div className="text-[11px] font-medium text-slate-500">Default-Trägheit</div>
                  <div className="text-2xl font-bold text-amber-600 mt-0.5">
                    {fieldResults.filter((f) => f.defaultPct >= 75).length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Felder mit &gt;75% Standardwert</div>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200/80">
                  <div className="text-[11px] font-medium text-slate-500">Kandidaten zum Streichen</div>
                  <div className="text-2xl font-bold text-rose-600 mt-0.5">
                    {fieldResults.filter((f) => f.filledPct < 15 && f.defaultPct < 15).length}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">&lt;15% Nutzung</div>
                </div>
              </div>

              {/* Data Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-3.5 font-bold text-slate-700">Feld / Eigenschaft</th>
                        <th className="py-3 px-3 font-bold text-slate-700">Kategorie</th>
                        <th className="py-3 px-3 font-bold text-slate-700 text-center">Befüllt (%)</th>
                        <th className="py-3 px-3 font-bold text-slate-700 text-center">Leer (%)</th>
                        <th className="py-3 px-3 font-bold text-slate-700">Default-Wert</th>
                        <th className="py-3 px-3 font-bold text-slate-700 text-center">Echte Usereingabe</th>
                        <th className="py-3 px-3 font-bold text-slate-700 text-center">Min / Max</th>
                        <th className="py-3 px-3 font-bold text-slate-700 text-center">Median (Ø)</th>
                        <th className="py-3 px-3.5 font-bold text-slate-700">Rework-Empfehlung</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredFields.map((f) => {
                        const isHighUsage = f.filledPct >= 50;
                        const isLowUsage = f.filledPct < 15 && f.defaultPct < 20;
                        const isDefaultDominant = f.defaultPct >= 75;

                        return (
                          <tr key={f.key} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-2.5 px-3.5">
                              <div className="font-bold text-slate-900">{f.label}</div>
                              <div className="text-[10px] font-mono text-slate-400">{f.key}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 font-medium">
                              <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-[10px]">
                                {f.category}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`font-mono font-bold px-2 py-0.5 rounded-md text-[11px] ${
                                  isHighUsage
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-slate-50 text-slate-700"
                                }`}
                              >
                                {f.filledPct}% ({f.filledCount})
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center text-slate-500 font-mono">
                              {f.emptyPct}%
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="text-[11px] text-slate-700 max-w-[140px] truncate" title={f.defaultValueDescription}>
                                {f.defaultValueDescription}
                              </div>
                              {f.defaultCount > 0 && (
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {f.defaultPct}% beibehalten
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`font-mono font-bold px-2 py-0.5 rounded-md text-[11px] ${
                                  f.userInputPct > 30
                                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                    : "text-slate-500"
                                }`}
                              >
                                {f.userInputPct}% ({f.userInputCount})
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono text-slate-700">
                              {f.min !== "-" ? `${f.min} / ${f.max}` : "-"}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono">
                              {f.median !== "-" ? (
                                <span className="font-bold text-slate-900">
                                  {f.median} <span className="text-[10px] font-normal text-slate-400">({f.avg})</span>
                                </span>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="py-2.5 px-3.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  isLowUsage
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : isDefaultDominant
                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                    : isHighUsage
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {f.recommendation}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EXERCISE LEVEL DEEP-DIVE */}
          {activeTab === "exercises" && (
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Dumbbell className="text-emerald-600" size={18} />
                      Übungs-Level Statistiken & Customizations
                    </h3>
                    <p className="text-xs text-slate-500">
                      Analyse über alle {sessions.length} Trainingseinheiten: Wie viele Übungen werden hinterlegt und welche Individualisierungs-Features werden tatsächlich genutzt?
                    </p>
                  </div>

                  <Button
                    size="sm"
                    onClick={handleDownloadExerciseCsv}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl h-8 gap-1.5 self-start sm:self-center cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Übungs-CSV laden</span>
                  </Button>
                </div>

                {/* Key Numbers Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Übungen / Einheit</div>
                    <div className="text-xl font-black text-slate-900">
                      Ø {exerciseResults.exercisesPerSession.avg}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      Median: {exerciseResults.exercisesPerSession.median} (Min: {exerciseResults.exercisesPerSession.min}, Max: {exerciseResults.exercisesPerSession.max})
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Übungs-Abdeckung</div>
                    <div className="text-xl font-black text-emerald-600">
                      {Math.round((exerciseResults.sessionsWithExercises / (exerciseResults.totalSessions || 1)) * 100)}%
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {exerciseResults.sessionsWithExercises} von {exerciseResults.totalSessions} mit Übungen
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Parallelschienen (Splits)</div>
                    <div className="text-xl font-black text-indigo-600">
                      {exerciseResults.parallelTracksPct}%
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {exerciseResults.parallelTracksCount} Einheiten mit Splits
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Übungs-Katalog Varianz</div>
                    <div className="text-xl font-black text-purple-600">
                      {exerciseResults.uniqueExerciseIds}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      verschiedene Übungen eingesetzt
                    </div>
                  </div>
                </div>

                {/* Feature Usage Breakdown for Exercises */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Nutzung der Individualisierungs-Funktionen pro Übung:
                  </h4>

                  <div className="space-y-2">
                    {[
                      {
                        label: "Eigene Notiz pro Übung (exerciseNotes)",
                        count: exerciseResults.customNotesCount,
                        pct: exerciseResults.customNotesPct,
                        desc: "Trainer fügen eigene Notizen/Hinweise für eine konkrete Übung hinzu.",
                        rec: exerciseResults.customNotesPct >= 20 ? "Wichtig & beibehalten" : "Wenig genutzt"
                      },
                      {
                        label: "Skizze abgewandelt (exerciseSketches / Taktiktafel)",
                        count: exerciseResults.customSketchesCount,
                        pct: exerciseResults.customSketchesPct,
                        desc: "Die Taktiktafel wurde für diese Übung geöffnet und eine eigene Skizzen-Variante gespeichert.",
                        rec: exerciseResults.customSketchesPct >= 10 ? "Wichtiges Alleinstellungsmerkmal" : "Nischen-Feature"
                      },
                      {
                        label: "Übungsdauer manuell angepasst (exerciseDurations)",
                        count: exerciseResults.customDurationsCount,
                        pct: exerciseResults.customDurationsPct,
                        desc: "Minuten wurden pro Übung individuell überschrieben.",
                        rec: exerciseResults.customDurationsPct >= 20 ? "Wichtig für Ablauf" : "Katalog-Dauer reicht"
                      },
                      {
                        label: "Ablauf-Text überschrieben (exerciseProcedure)",
                        count: exerciseResults.customProcedureCount,
                        pct: exerciseResults.customProcedurePct,
                        desc: "Der Standard-Ablauftext aus der Kartei wurde für die Einheit überschrieben.",
                        rec: exerciseResults.customProcedurePct >= 15 ? "Beibehalten" : "Kandidat zum Einklappen"
                      },
                      {
                        label: "Coaching-Punkte überschrieben (exerciseCoaching)",
                        count: exerciseResults.customCoachingCount,
                        pct: exerciseResults.customCoachingPct,
                        desc: "Spezifische Coachingpunkte wurden für diese Einheit angepasst.",
                        rec: exerciseResults.customCoachingPct >= 15 ? "Beibehalten" : "Kandidat zum Einklappen"
                      },
                      {
                        label: "Kategorie überschrieben (exerciseCategories)",
                        count: exerciseResults.customCategoriesCount,
                        pct: exerciseResults.customCategoriesPct,
                        desc: "Zuordnung (Aufwärmen, Üben, Spielen, Athletik) für diese Einheit geändert.",
                        rec: exerciseResults.customCategoriesPct >= 15 ? "Beibehalten" : "Kaum genutzt"
                      }
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="text-xs font-bold text-slate-900">{item.label}</div>
                          <div className="text-[11px] text-slate-500">{item.desc}</div>
                        </div>

                        <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                          <div className="text-right tabular-nums">
                            <span className="font-mono font-semibold text-sm text-slate-900">
                              {item.pct}%
                            </span>
                            <span className="text-[11px] text-slate-500 ml-1">
                              ({item.count} Einheiten)
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              item.pct >= 15
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {item.rec}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: RAW CSV VIEW & DIRECT COPY */}
          {activeTab === "raw" && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Roh-CSV Vorschau (Semikolon-separiert für deutsches Excel & Google Sheets)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Kann mit 1 Klick kopiert und direkt in Excel, Slack, Teams oder Notion eingefügt werden.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => handleCopyCsv("fields")}
                      className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-xl h-8 gap-1.5 cursor-pointer"
                    >
                      {copiedStatus === "fields" ? (
                        <>
                          <Check size={13} className="text-emerald-400" />
                          <span>Kopiert!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          <span>Feld-CSV kopieren</span>
                        </>
                      )}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCopyCsv("exercise")}
                      className="border-slate-200 text-slate-700 font-medium text-xs rounded-xl h-8 gap-1.5 cursor-pointer"
                    >
                      {copiedStatus === "exercise" ? (
                        <>
                          <Check size={13} className="text-emerald-600" />
                          <span>Kopiert!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={13} />
                          <span>Übungs-CSV kopieren</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                <div className="bg-slate-950 text-slate-100 p-3.5 rounded-xl font-mono text-[11px] leading-relaxed overflow-x-auto max-h-96 select-all">
                  <pre>{fieldsCsvString}</pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Bar */}
        <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            <span>
              Einmaliger Export aus den Live-Firestore-Daten · UTF-8 mit BOM für fehlerfreie Umlaute in Excel
            </span>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadExerciseCsv}
              className="text-xs font-medium rounded-xl h-9 px-3.5 border-slate-200 text-slate-700 cursor-pointer"
            >
              <Download size={13} className="mr-1.5" />
              Übungs-CSV (.csv)
            </Button>

            <Button
              size="sm"
              onClick={handleDownloadFieldsCsv}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl h-9 px-4 cursor-pointer"
            >
              <Download size={13} className="mr-1.5" />
              Feld-CSV (.csv)
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
