import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";
import { saveExercise, subscribeToExercises } from "@/lib/db";
import { UploadCloud, Save, Wand2, Loader2, Check, X as CloseIcon, ClipboardList, Target } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { useAuth } from "./AuthProvider";
import { optimizeExerciseDescription } from "../services/geminiService";
import { GamePhaseSelect } from "./GamePhaseSelect";
import { PrincipleSelect } from "./PrincipleSelect";
import { ALL_PRINCIPLES_FLAT } from "../lib/principles";

export function UploadTab() {
  const [image, setImage] = useState<string>("");
  const [name, setName] = useState("");
  const [trainer, setTrainer] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [type, setType] = useState("");
  const [players, setPlayers] = useState("");
  const [phase, setPhase] = useState("");
  const [principles, setPrinciples] = useState<string[]>([]);
  const [methods, setMethods] = useState("");
  const [organization, setOrganization] = useState("");
  const [procedure, setProcedure] = useState("");
  const [variations, setVariations] = useState("");
  const [coaching, setCoaching] = useState("");
  const [isHidden, setIsHidden] = useState(false);

  const [existingTypes, setExistingTypes] = useState<string[]>([]);
  const [existingPrinciples, setExistingPrinciples] = useState<string[]>([]);
  const [existingMethods, setExistingMethods] = useState<string[]>([]);
  const [existingTrainers, setExistingTrainers] = useState<string[]>([]);
  const [existingGoals, setExistingGoals] = useState<string[]>([]);
  const { isSuperuser } = useAuth();

  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });

  // Full Coherence Optimization States
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [showOptimizationModal, setShowOptimizationModal] = useState(false);
  const [optimizedData, setOptimizedData] = useState<{ organization?: string, procedure: string, variations: string, coaching: string } | null>(null);

  const handleOptimizeAll = async () => {
    setIsOptimizing(true);
    try {
      const result = await optimizeExerciseDescription(procedure, variations, coaching, organization);
      setOptimizedData(result);
      setShowOptimizationModal(true);
    } catch (err: any) {
      setPopupConfig({
        isOpen: true,
        title: "KI-Fehler",
        message: err.message || "Es gab einen Fehler bei der KI-Optimierung.",
        type: 'error'
      });
    } finally {
      setIsOptimizing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = subscribeToExercises((exercises) => {
      setExistingTypes(Array.from(new Set(exercises.map(e => e.type).filter(Boolean))));
      const fromEx = exercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])).filter(Boolean) as string[];
      setExistingPrinciples(Array.from(new Set([...ALL_PRINCIPLES_FLAT, ...fromEx])));
      setExistingMethods(Array.from(new Set(exercises.map(e => e.methods).filter(Boolean))));
      setExistingTrainers(Array.from(new Set(exercises.map(e => e.trainer).filter(Boolean))) as string[]);
      setExistingGoals(Array.from(new Set(exercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])))).filter(Boolean) as string[]);
    });
    return () => unsubscribe();
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (!image) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlende Grafik",
        message: "Bitte lade ein Bild oder eine Skizze deiner Übung hoch.",
        type: 'error'
      });
      return;
    }

    try {
      await saveExercise({
        name: name.trim() || "Übung ohne Titel",
        trainer: trainer.trim() || "Trainer",
        goal: goals,
        type: type.trim(),
        players: players.trim(),
        phase: phase.trim(),
        gamePhase: phase.trim(),
        principle: principles,
        methods: methods.trim(),
        organization: organization.trim(),
        procedure: procedure.trim(),
        variations: variations.trim(),
        coaching: coaching.trim(),
        image,
        isHidden
      });

      // Reset form
      setImage("");
      setName("");
      setTrainer("");
      setGoals([]);
      setType("");
      setPlayers("");
      setPhase("");
      setPrinciples([]);
      setMethods("");
      setOrganization("");
      setProcedure("");
      setVariations("");
      setCoaching("");
      setIsHidden(false);
      
      setPopupConfig({
        isOpen: true,
        title: "Erfolg!",
        message: "Übung erfolgreich zur Sammlung hinzugefügt.",
        type: 'success'
      });
    } catch (error) {
      console.error("Fehler beim Speichern:", error);
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Es gab einen Fehler beim Speichern der Übung.",
        type: 'error'
      });
    }
  };

  return (
    <>
      <Popup 
        isOpen={popupConfig.isOpen} 
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />
      <Card>
      <CardHeader className="relative">
        <div className="flex justify-between items-start">
          <div>
            <CardTitle>Neue Übung anlegen</CardTitle>
            <CardDescription>Lade eine Skizze hoch und ergänze die Kategorien.</CardDescription>
          </div>
          {isSuperuser && (
            <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100">
              <Label htmlFor="hidden-upload-toggle" className="text-[10px] font-bold uppercase cursor-pointer text-amber-700">Versteckt</Label>
              <input 
                id="hidden-upload-toggle"
                type="checkbox" 
                checked={isHidden} 
                onChange={(e) => setIsHidden(e.target.checked)}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Image Upload */}
        <div className="space-y-2">
          <Label>Übungsskizze</Label>
          <div className="border-2 border-dashed border-slate-200 rounded-lg p-6 flex flex-col items-center justify-center bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer relative overflow-hidden">
            <input 
              type="file" 
              accept="image/*" 
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              onChange={handleImageUpload}
            />
            {image ? (
              <img src={image} alt="Preview" className="max-h-64 object-contain" />
            ) : (
              <div className="text-center space-y-2 pointer-events-none">
                <UploadCloud className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-sm text-slate-500">Klicke oder ziehe ein Bild hierher</p>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label>Übungsname</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="z.B. 4v4 auf Minitore" />
          </div>
          <div className="space-y-2">
            <Label>Trainer</Label>
            <ComboboxInput options={existingTrainers} value={trainer} onValueChange={setTrainer} placeholder="z.B. Max Mustermann" />
          </div>
          <div className="space-y-2">
            <Label>Trainingsziel(e)</Label>
            <MultiSelectCombobox 
              options={existingGoals} 
              selectedValues={goals} 
              onValuesChange={setGoals} 
              placeholder="z.B. Umschaltspiel" 
            />
          </div>
          <div className="space-y-2">
            <Label>Trainingstyp</Label>
            <ComboboxInput options={existingTypes} value={type} onValueChange={setType} placeholder="z.B. Hauptteil" />
          </div>
          <div className="space-y-2">
            <Label>Spieleranzahl</Label>
            <Input value={players} onChange={e => setPlayers(e.target.value)} placeholder="z.B. 8-12" />
          </div>
          <div className="space-y-2">
            <Label>🔄 Spielphase & Unterphasen</Label>
            <GamePhaseSelect value={phase} onChange={setPhase} placeholder="Spielphase & Unterphasen wählen..." />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5 font-bold text-slate-800">
              <Target className="w-4 h-4 text-blue-600" />
              Prinzip(ien)
            </Label>
            <PrincipleSelect 
              multiple
              selectedValues={principles} 
              onValuesChange={setPrinciples} 
              placeholder="Taktische Prinzipien nach Spielphasen wählen..." 
            />
          </div>
          <div className="space-y-2">
            <Label>Methoden</Label>
            <ComboboxInput options={existingMethods} value={methods} onValueChange={setMethods} placeholder="z.B. Provokationsregeln, Zeitdruck" />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <Label className="text-sm font-semibold text-slate-800">Beschreibungstexte</Label>
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 border-indigo-200 hover:border-indigo-300 gap-1.5 shadow-sm rounded-lg transition-all"
            onClick={handleOptimizeAll}
            disabled={isOptimizing || (!procedure.trim() && !variations.trim() && !coaching.trim() && !organization.trim())}
          >
            {isOptimizing ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
            Texte harmonisieren (KI)
          </Button>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Organisation</Label>
            <Textarea 
              value={organization} 
              onChange={e => setOrganization(e.target.value)} 
              placeholder="Aufbau, Spielfeldgröße, Material, Zonen..."
              className="min-h-[80px]"
            />
          </div>
          <div className="space-y-2">
            <Label>Ablauf</Label>
            <Textarea 
              value={procedure} 
              onChange={e => setProcedure(e.target.value)} 
              placeholder="Beschreibe den Ablauf der Übung..."
              className="min-h-[100px]"
            />
          </div>
          <div className="space-y-2">
            <Label>Variationsmöglichkeiten (Optional)</Label>
            <Textarea 
              value={variations} 
              onChange={e => setVariations(e.target.value)} 
              placeholder="Welche Variationen gibt es?"
              className="min-h-[100px]"
            />
          </div>
          <div className="space-y-2">
            <Label>Coaching-Punkte</Label>
            <Textarea 
              value={coaching} 
              onChange={e => setCoaching(e.target.value)} 
              placeholder="Worauf ist besonders zu achten?"
              className="min-h-[100px]"
            />
          </div>
        </div>

        <Button onClick={handleSave} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-12 text-lg rounded-xl shadow-sm transition-all">
          <Save className="w-5 h-5 mr-2" />
          Übung speichern
        </Button>
      </CardContent>
    </Card>

    {showOptimizationModal && optimizedData && (
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="bg-indigo-600 text-white px-6 py-4 flex justify-between items-center shrink-0">
            <div className="flex items-center gap-2">
              <Wand2 className="w-5 h-5 animate-pulse" />
              <div>
                <h3 className="font-bold text-lg leading-tight">Beschreibung harmonisieren & prüfen</h3>
                <p className="text-xs text-indigo-100">Die KI hat deine Entwürfe auf Kohärenz, verständliche Sprache und einheitliche Fußball-Fachbegriffe optimiert.</p>
              </div>
            </div>
            <button 
              onClick={() => setShowOptimizationModal(false)}
              className="text-indigo-200 hover:text-white transition-colors"
            >
              <CloseIcon size={20} />
            </button>
          </div>

          {/* Content (Scrollable comparison) */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50">
            <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-xl text-xs text-indigo-800 leading-relaxed flex items-start gap-2.5">
              <ClipboardList className="w-4 h-4 shrink-0 text-indigo-600 mt-0.5" />
              <span>
                Prüfe hier die Änderungen. Du kannst die optimierten Texte für alle Bereiche übernehmen oder selektiv einzelne Abschnitte anwenden. Formatierungen wie Aufzählungslisten wurden einheitlich aufbereitet.
              </span>
            </div>

            {/* Organisation comparison */}
            <div className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm">
              <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                <span className="font-semibold text-xs uppercase tracking-wider text-slate-700">Organisation</span>
                {organization.trim() !== (optimizedData.organization || "").trim() && (
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">Optimiert</span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4 bg-slate-50/50">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Dein Original:</span>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{organization || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
                <div className="p-4 bg-indigo-50/20">
                  <span className="text-[10px] font-bold text-indigo-600 uppercase block mb-1">Optimierte Fassung:</span>
                  <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.organization || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
              </div>
            </div>

            {/* Ablauf comparison */}
            <div className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm">
              <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                <span className="font-semibold text-xs uppercase tracking-wider text-slate-700">Ablauf</span>
                {procedure.trim() !== optimizedData.procedure.trim() && (
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">Optimiert</span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4 bg-slate-50/50">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Dein Original:</span>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{procedure || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
                <div className="p-4 bg-indigo-50/20">
                  <span className="text-[10px] font-bold text-indigo-600 uppercase block mb-1">Optimierte Fassung:</span>
                  <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.procedure || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
              </div>
            </div>

            {/* Variationsmöglichkeiten comparison */}
            <div className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm">
              <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                <span className="font-semibold text-xs uppercase tracking-wider text-slate-700">Variationsmöglichkeiten</span>
                {variations.trim() !== optimizedData.variations.trim() && (
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">Optimiert</span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4 bg-slate-50/50">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Dein Original:</span>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{variations || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
                <div className="p-4 bg-indigo-50/20">
                  <span className="text-[10px] font-bold text-indigo-600 uppercase block mb-1">Optimierte Fassung:</span>
                  <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.variations || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
              </div>
            </div>

            {/* Coachingpunkte comparison */}
            <div className="bg-white border border-slate-100 rounded-xl overflow-hidden shadow-sm">
              <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                <span className="font-semibold text-xs uppercase tracking-wider text-slate-700">Coachingpunkte</span>
                {coaching.trim() !== optimizedData.coaching.trim() && (
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">Optimiert</span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
                <div className="p-4 bg-slate-50/50">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Dein Original:</span>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{coaching || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
                <div className="p-4 bg-indigo-50/20">
                  <span className="text-[10px] font-bold text-indigo-600 uppercase block mb-1">Optimierte Fassung:</span>
                  <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.coaching || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Actions Footer */}
          <div className="bg-slate-100 px-6 py-4 flex flex-col sm:flex-row gap-2 sm:justify-between items-center shrink-0 border-t border-slate-200">
            <Button 
              variant="ghost" 
              onClick={() => setShowOptimizationModal(false)}
              className="w-full sm:w-auto text-slate-600 hover:text-slate-800"
            >
              Verwerfen
            </Button>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <Button 
                variant="outline"
                onClick={() => {
                  if (optimizedData.organization) setOrganization(optimizedData.organization);
                  if (optimizedData.procedure) setProcedure(optimizedData.procedure);
                  if (optimizedData.variations) setVariations(optimizedData.variations);
                  if (optimizedData.coaching) setCoaching(optimizedData.coaching);
                  setShowOptimizationModal(false);
                  setPopupConfig({
                    isOpen: true,
                    title: "Übernommen!",
                    message: "Die Texte wurden erfolgreich aktualisiert.",
                    type: 'success'
                  });
                }}
                className="w-full sm:w-auto border-indigo-200 text-indigo-700 hover:bg-indigo-50"
              >
                Alle übernehmen
              </Button>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
