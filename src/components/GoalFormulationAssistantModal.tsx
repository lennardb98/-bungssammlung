import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Target,
  Check,
  Copy,
  Lightbulb,
  ArrowRight,
  Loader2,
  RefreshCw,
  Flame,
  ShieldCheck,
  BookOpen,
  Info
} from "lucide-react";
import { MAIN_GAME_PHASES } from "../lib/gamePhases";
import { ALL_PRINCIPLES_FLAT } from "../lib/principles";
import {
  requestGoalFormulation,
  GoalSuggestion,
  FormulateGoalResponse
} from "../services/aiGoalService";

export interface GoalFormulationAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  type?: "weekly" | "session";
  initialGoal?: string;
  gamePhase?: string;
  principle?: string;
  ageGroup?: string;
  onApplyGoal?: (formattedGoal: string) => void;
}

const INSPIRATION_PRESETS = [
  {
    label: "Spielaufbau unter Gegnerdruck",
    phase: "1. Ballbesitz (Spielaufbau / eigen)",
    principle: "Raumkontrolle & Kompaktheit",
    rough: "Spieler sollen sich aus dem Deckungsschatten lösen und Dreiecke bilden, wenn der Gegner hoch anläuft."
  },
  {
    label: "Gegenpressing (3-Sekunden-Regel)",
    phase: "2. Umschalten nach Ballverlust (Gegenpressing)",
    principle: "Gegenpressing & Sofortiger Zugriff (3-Sekunden-Regel)",
    rough: "Sofortiges Nachsetzen im Sprint unmittelbar nach Ballverlust, Kette schiebt nach."
  },
  {
    label: "Tiefe attackieren & Schnittstellen",
    phase: "1. Ballbesitz (Spielaufbau / eigen)",
    principle: "Tiefe vor Breite & Dynamik",
    rough: "Hinter die Abwehrkette starten, sobald der Passgeber offene Stellung und Zeit hat."
  },
  {
    label: "Zentrum kompakt verdichten",
    phase: "3. Gegen den Ball (Verteidigen / Pressing)",
    principle: "Raumkontrolle & Kompaktheit",
    rough: "Zentrum zustellen, gegnerischen Aufbau nach außen lenken und ballorientiert verschieben."
  },
  {
    label: "Flügelspiel & Boxbesetzung",
    phase: "1. Ballbesitz (Spielaufbau / eigen)",
    principle: "Flügelspiel & Überladen",
    rough: "Über außen durchbrechen, 3 gestaffelte Spieler in die Box bringen bei Hereingabe."
  }
];

export const GoalFormulationAssistantModal: React.FC<GoalFormulationAssistantModalProps> = ({
  isOpen,
  onClose,
  type = "weekly",
  initialGoal = "",
  gamePhase = "",
  principle = "",
  ageGroup = "U14–U19 (NLZ / Leistungsbereich)",
  onApplyGoal
}) => {
  const [goalType, setGoalType] = useState<"weekly" | "session">(type);
  const [selectedPhase, setSelectedPhase] = useState<string>(gamePhase);
  const [selectedPrinciple, setSelectedPrinciple] = useState<string>(principle);
  const [selectedAge, setSelectedAge] = useState<string>(ageGroup);
  const [roughText, setRoughText] = useState<string>(initialGoal);
  const [refinementInput, setRefinementInput] = useState<string>("");

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FormulateGoalResponse | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Sync props if modal opens with fresh data
  React.useEffect(() => {
    if (isOpen) {
      setGoalType(type);
      if (gamePhase) setSelectedPhase(gamePhase);
      if (principle) setSelectedPrinciple(principle);
      if (initialGoal) setRoughText(initialGoal);
      setError(null);
    }
  }, [isOpen, type, gamePhase, principle, initialGoal]);

  const handleGenerate = async (customContext?: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await requestGoalFormulation({
        type: goalType,
        gamePhase: selectedPhase,
        principle: selectedPrinciple,
        ageGroup: selectedAge,
        roughIdea: roughText,
        context: customContext || refinementInput || undefined
      });

      setResult(response);
      setRefinementInput("");
    } catch (err: any) {
      console.error("Error generating goals:", err);
      setError(err?.message || "Fehler beim Generieren der Zielformulierungen.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => {
      setCopiedIndex(null);
    }, 2000);
  };

  const handleApply = (goalText: string) => {
    if (onApplyGoal) {
      onApplyGoal(goalText);
    }
    onClose();
  };

  const applyInspiration = (preset: typeof INSPIRATION_PRESETS[0]) => {
    setSelectedPhase(preset.phase);
    setSelectedPrinciple(preset.principle);
    setRoughText(preset.rough);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[92vh] flex flex-col p-0 overflow-hidden bg-slate-50 border border-slate-200 rounded-3xl shadow-2xl z-50">
        
        {/* Top Header */}
        <div className="bg-[#0b2240] text-white p-4 sm:p-5 pb-4 shrink-0 border-b border-emerald-900/40">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-linear-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center shadow-md shrink-0">
                <Sparkles className="w-5 h-5 text-slate-950" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-base sm:text-lg font-black tracking-tight text-white m-0">
                    KI-Formulierungshilfe für {goalType === "weekly" ? "Wochenziele" : "Trainingsziele"}
                  </DialogTitle>
                  <Badge className="bg-amber-400/20 text-amber-300 border-amber-400/30 text-[10px] font-black uppercase tracking-wider py-0.5 px-2">
                    Superuser Tool
                  </Badge>
                </div>
                <DialogDescription className="text-xs text-slate-300 font-medium m-0 mt-0.5">
                  Erstelle glasklare, beobachtbare Ausbildungsziele streng nach der verbindlichen NLZ-Schablone.
                </DialogDescription>
              </div>
            </div>

            {/* Type Switcher */}
            <div className="bg-white/10 backdrop-blur-xs p-1 rounded-xl flex items-center gap-1 border border-white/15 shrink-0">
              <button
                type="button"
                onClick={() => setGoalType("weekly")}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  goalType === "weekly"
                    ? "bg-emerald-500 text-white shadow-xs"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Wochenziel
              </button>
              <button
                type="button"
                onClick={() => setGoalType("session")}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  goalType === "session"
                    ? "bg-emerald-500 text-white shadow-xs"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Trainingsziel
              </button>
            </div>
          </div>

          {/* Formula Visualizer Banner */}
          <div className="mt-3.5 bg-black/25 border border-white/10 rounded-2xl p-2.5 sm:px-3.5 text-xs text-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-1 border-b border-white/10">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                <span>📐</span> Verbindliche NLZ-Formulierungsschablone
              </span>
              <span className="text-[10.5px] text-slate-300 italic">
                Satzbau: Handlung + beobachtbares Verhalten + konkrete Spielsituation
              </span>
            </div>
            <div className="mt-1.5 font-medium leading-relaxed text-slate-100 flex flex-wrap items-center gap-1.5">
              <span>„Die Spieler</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-200 border border-blue-400/40 font-bold text-xs">
                [konkrete Handlung]
              </span>
              <span>, indem sie</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 font-bold text-xs">
                [beobachtbares Verhalten]
              </span>
              <span>in</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-400/40 font-bold text-xs">
                [konkreter Spielsituation]
              </span>
              <span>umsetzen.“</span>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          
          {/* Top Quick Inspiration Chips */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-black text-slate-500 uppercase tracking-wider block">
              💡 Schnelle Vorlagen zur Inspiration:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {INSPIRATION_PRESETS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applyInspiration(p)}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-700 hover:text-emerald-900 transition-colors cursor-pointer shadow-2xs"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Form Context Inputs */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Game Phase */}
              <div>
                <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block mb-1">
                  1. Spielphase
                </label>
                <select
                  value={selectedPhase}
                  onChange={(e) => setSelectedPhase(e.target.value)}
                  className="w-full text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="">-- Phase auswählen --</option>
                  {MAIN_GAME_PHASES.map((ph) => (
                    <option key={ph.id} value={ph.name}>
                      {ph.name}
                    </option>
                  ))}
                  <option value="Standardsituationen (Offensiv / Defensiv)">Standardsituationen</option>
                </select>
              </div>

              {/* Principle */}
              <div>
                <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block mb-1">
                  2. Spielprinzip / Schwerpunkt
                </label>
                <input
                  type="text"
                  list="principles-datalist"
                  value={selectedPrinciple}
                  onChange={(e) => setSelectedPrinciple(e.target.value)}
                  placeholder="z. B. Raumkontrolle & Kompaktheit"
                  className="w-full text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <datalist id="principles-datalist">
                  {ALL_PRINCIPLES_FLAT.map((pr, idx) => (
                    <option key={idx} value={pr} />
                  ))}
                </datalist>
              </div>

              {/* Age Group */}
              <div>
                <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block mb-1">
                  3. Altersstufe / Team
                </label>
                <select
                  value={selectedAge}
                  onChange={(e) => setSelectedAge(e.target.value)}
                  className="w-full text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="U12–U14 (Aufbaubereich / Grundlagen)">U12–U14 (Aufbaubereich / Grundlagen)</option>
                  <option value="U15–U17 (Leistungsbereich / NLZ)">U15–U17 (Leistungsbereich / NLZ)</option>
                  <option value="U19 / U23 (Übergangsbereich)">U19 / U23 (Übergangsbereich)</option>
                  <option value="Herren / Senioren">Herren / Senioren</option>
                </select>
              </div>
            </div>

            {/* Rough Idea / Input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider">
                  4. Trainer-Gedanke / Stichworte (optional):
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  Stichwörter oder Entwurf eingeben – die KI bringt es in die Schablone
                </span>
              </div>
              <Textarea
                value={roughText}
                onChange={(e) => setRoughText(e.target.value)}
                placeholder="z. B. Die Jungs sollen im Gegenpressing nicht zögern, sondern den ersten Pass sofort attackieren. Alternativ: Wir wollen im Spielaufbau öfter den Sechser im Rücken der ersten Kette anspielen..."
                className="text-xs sm:text-sm font-medium bg-slate-50 border-slate-200 focus:bg-white min-h-[64px] rounded-xl"
                rows={2}
              />
            </div>

            {/* Generate Button */}
            <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
              <Button
                type="button"
                onClick={() => handleGenerate()}
                disabled={isLoading}
                className="bg-linear-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-md cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Formuliere Ziele nach NLZ-Schablone...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2 text-amber-300" />
                    Ziele jetzt formulieren
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-2xl text-xs flex items-center gap-2">
              <Info className="w-4 h-4 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Generated Results */}
          {result && (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-[#0b2240] uppercase tracking-wide flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-emerald-600" />
                    Formulierte Ziel-Vorschläge ({result.suggestions.length})
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 font-semibold">
                  Klicke auf „Ziel übernehmen“, um das Ziel direkt einzufügen
                </span>
              </div>

              {/* Suggestion Cards */}
              <div className="grid grid-cols-1 gap-3.5">
                {result.suggestions.map((sug, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl border-2 border-slate-200 hover:border-emerald-400 p-4 transition-all shadow-xs hover:shadow-md flex flex-col justify-between gap-3 group"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#0b2240] uppercase tracking-wider bg-slate-100 group-hover:bg-emerald-50 group-hover:text-emerald-900 px-2.5 py-0.5 rounded-lg border border-slate-200">
                          {sug.title}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopy(sug.fullGoal, idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                            title="In Zwischenablage kopieren"
                          >
                            {copiedIndex === idx ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Kopiert!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Kopieren</span>
                              </>
                            )}
                          </button>
                          {onApplyGoal && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleApply(sug.fullGoal)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-3 py-1 h-auto rounded-lg shadow-2xs cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5 mr-1" />
                              Ziel übernehmen
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Full Goal Quote */}
                      <p className="text-sm font-extrabold text-slate-900 leading-snug bg-emerald-50/50 p-3 rounded-xl border border-emerald-200/80">
                        {sug.fullGoal}
                      </p>

                      {/* 3 Component Breakdown */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                        <div className="bg-blue-50/70 border border-blue-200 p-2 rounded-xl">
                          <span className="font-black text-blue-900 uppercase text-[9.5px] block mb-0.5">
                            🔵 1. Handlung
                          </span>
                          <span className="text-slate-800 font-semibold">{sug.action}</span>
                        </div>
                        <div className="bg-emerald-50/70 border border-emerald-200 p-2 rounded-xl">
                          <span className="font-black text-emerald-900 uppercase text-[9.5px] block mb-0.5">
                            🟢 2. Beobachtbares Verhalten
                          </span>
                          <span className="text-slate-800 font-semibold">{sug.behavior}</span>
                        </div>
                        <div className="bg-amber-50/70 border border-amber-200 p-2 rounded-xl">
                          <span className="font-black text-amber-900 uppercase text-[9.5px] block mb-0.5">
                            🟠 3. Spielsituation
                          </span>
                          <span className="text-slate-800 font-semibold">{sug.situation}</span>
                        </div>
                      </div>

                      {/* Coaching Points */}
                      {sug.coachingPoints && sug.coachingPoints.length > 0 && (
                        <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span className="font-black text-[10.5px] text-slate-700 uppercase flex items-center gap-1">
                            <span>👀</span> Beobachtungspunkte am Platz:
                          </span>
                          {sug.coachingPoints.map((cp, cpIdx) => (
                            <span key={cpIdx} className="text-slate-700 font-medium flex items-center gap-1">
                              <span className="text-emerald-600 font-black">•</span> {cp}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Coach Tip Box */}
              {result.coachTip && (
                <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5 shadow-2xs">
                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-black uppercase text-[10px] tracking-wider text-amber-900 block mb-0.5">
                      Didaktischer Trainer-Tipp
                    </span>
                    <p className="font-medium leading-relaxed">{result.coachTip}</p>
                  </div>
                </div>
              )}

              {/* Quick Refine Input */}
              <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center gap-2">
                <span className="text-xs font-black text-slate-700 shrink-0">
                  🔄 Nachjustieren:
                </span>
                <input
                  type="text"
                  value={refinementInput}
                  onChange={(e) => setRefinementInput(e.target.value)}
                  placeholder="z.B. 'Etwas kürzer formulieren' oder 'Mehr Fokus auf Umschaltmoment'..."
                  className="flex-1 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 w-full"
                />
                <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleGenerate("Formuliere die Ziele noch kürzer und prägnanter")}
                    className="text-[11px] h-8 rounded-lg cursor-pointer"
                  >
                    Kürzer fassen
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleGenerate()}
                    disabled={isLoading || !refinementInput.trim()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 rounded-lg cursor-pointer"
                  >
                    Aktualisieren
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <DialogFooter className="p-3.5 sm:px-6 bg-slate-100 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Exklusiv für Superuser sichtbar • Basiert auf NLZ-Leitfaden-Schablone</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Schließen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
