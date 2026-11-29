import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, Check, RefreshCw, Wand2, ArrowRight } from "lucide-react";

interface GoalFormulationAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "weekly" | "daily" | string;
  initialGoal?: string;
  gamePhase?: string;
  principle?: string;
  ageGroup?: string;
  onApplyGoal: (formattedGoal: string) => void;
}

const TEMPLATE_SUGGESTIONS: Record<string, string[]> = {
  "Ballbesitz": [
    "Strukturiertes Bespielen der Halbräume zur Vorbereitung des vertikalen Tiefenpasses.",
    "Schaffen von Überzahl am Flügel durch dynamisches Hinterlaufen und gezielte Boxbesetzung.",
    "Geduldiger Spielaufbau gegen tiefen Block mit schnellem Verlagerungsspiel über den Sechserraum."
  ],
  "Gegnerischer Ballbesitz": [
    "Kompaktes Verschieben im Mittelfeldpressing mit erzwungenem Anspiel nach außen zur Balleroberung.",
    "Aggressives Vorwärtsverteidigen und Verdichten des ballnahen Zentrums bei gegnerischem Rückpass.",
    "Restfeldabsicherung und Mann-Raum-Staffelung bei gegnerischem Umschaltversuch."
  ],
  "Umschalten nach Ballgewinn": [
    "Blitzschneller erster Vertikalpass in die Tiefe binnen 4 Sekunden nach Balleroberung.",
    "Zielstrebiges Nachrücken aus der Tiefe zur Ausnutzung von offenen Halbräumen im Konter.",
    "Sicherung des Balles nach Ballgewinn durch schnellen Entlastungspass aus dem Druckraum."
  ],
  "Umschalten nach Ballverlust": [
    "Sofortiges Gegenpressing der ballnahen 3 Spieler ('5-Sekunden-Regel') zur direkten Rückeroberung.",
    "Schnelles taktisches Foul oder Verzögern bei überspielter erster Pressinglinie.",
    "Fallenlassen der Kette und Zentrum schließen bei fehlendem direktem Druck auf den Ballführenden."
  ]
};

export function GoalFormulationAssistantModal({
  isOpen,
  onClose,
  type,
  initialGoal = "",
  gamePhase = "",
  principle = "",
  ageGroup = "",
  onApplyGoal
}: GoalFormulationAssistantModalProps) {
  const [goalText, setGoalText] = useState(initialGoal);

  useEffect(() => {
    if (isOpen) {
      setGoalText(initialGoal);
    }
  }, [isOpen, initialGoal]);

  // Find matching suggestions based on gamePhase or fallback
  const matchingSuggestions = React.useMemo(() => {
    const list: string[] = [];
    if (gamePhase) {
      for (const [key, suggestions] of Object.entries(TEMPLATE_SUGGESTIONS)) {
        if (gamePhase.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(gamePhase.toLowerCase())) {
          list.push(...suggestions);
        }
      }
    }
    if (list.length === 0) {
      list.push(...TEMPLATE_SUGGESTIONS["Ballbesitz"]);
      list.push(...TEMPLATE_SUGGESTIONS["Umschalten nach Ballgewinn"]);
    }
    return list;
  }, [gamePhase]);

  const handleApply = () => {
    onApplyGoal(goalText.trim());
    onClose();
  };

  const handleEnhanceWithFormula = () => {
    const phaseLabel = gamePhase ? `[${gamePhase}] ` : "";
    const principleLabel = principle ? `Schwerpunkt: ${principle}. ` : "";
    const current = goalText.trim() || "Spielhandlungen unter Druck präzise ausführen";
    setGoalText(`${phaseLabel}${principleLabel}${current}`);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-xl p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
        <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100">
          {(gamePhase || principle || ageGroup) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 font-medium mb-0.5">
              {gamePhase && <span className="text-emerald-700 font-semibold">{gamePhase}</span>}
              {gamePhase && principle && <span aria-hidden="true">·</span>}
              {principle && <span>{principle}</span>}
              {(gamePhase || principle) && ageGroup && <span aria-hidden="true">·</span>}
              {ageGroup && <span>{ageGroup}</span>}
            </div>
          )}
          <DialogTitle className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
            Formulierungshilfe für {type === "daily" ? "Tagesziel" : "Wochenschwerpunkt"}
          </DialogTitle>
        </DialogHeader>

        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Formulierter Schwerpunkt</label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleEnhanceWithFormula}
                className="text-xs h-7 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 font-medium gap-1 cursor-pointer rounded-lg"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Mit Phase &amp; Prinzip anreichern
              </Button>
            </div>
            <Textarea
              value={goalText}
              onChange={(e) => setGoalText(e.target.value)}
              placeholder="Hier den taktisch-technischen Schwerpunkt präzise formulieren..."
              rows={3}
              className="text-xs rounded-xl border-slate-200 focus:border-emerald-500 leading-relaxed resize-none"
            />
          </div>

          {/* Preset Suggestions */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-500">
              Bewährte Formulierungen (Klicken zum Übernehmen)
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {matchingSuggestions.map((sug, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setGoalText(sug)}
                  className="w-full text-left p-2.5 rounded-xl border border-slate-200/80 hover:border-emerald-400 hover:bg-emerald-50/40 text-xs text-slate-700 font-medium transition-colors flex items-start gap-2 cursor-pointer group"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 mt-0.5 shrink-0" />
                  <span className="leading-snug">{sug}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="border-slate-200 text-slate-700 hover:bg-slate-100 font-medium rounded-xl h-9 px-4 text-xs cursor-pointer"
          >
            Abbrechen
          </Button>
          <Button
            type="button"
            onClick={handleApply}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer gap-1.5"
          >
            <Check className="w-4 h-4" />
            Ziel übernehmen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
