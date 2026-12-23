import React, { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";
import { saveExercise, subscribeToExercises } from "@/lib/db";
import { 
  UploadCloud, 
  Save, 
  Wand2, 
  Loader2, 
  Check, 
  X as CloseIcon, 
  ClipboardList, 
  Target, 
  Info, 
  Trash2, 
  Command, 
  Sparkles, 
  Activity, 
  Users, 
  Layers, 
  Compass, 
  HelpCircle,
  Eye,
  EyeOff
} from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { useAuth } from "./AuthProvider";
import { optimizeExerciseDescription } from "../services/geminiService";
import { GamePhaseSelect } from "./GamePhaseSelect";
import { PrincipleSelect } from "./PrincipleSelect";
import { ALL_PRINCIPLES_FLAT } from "../lib/principles";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

/**
 * Inline accessible Tooltip for field guidance
 */
function FormFieldTooltip({ content }: { content: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        onMouseEnter={() => setIsOpen(true)}
        onMouseLeave={() => setIsOpen(false)}
        className="text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer transition-colors p-0.5 ml-1"
        aria-label="Hilfe & Tipps anzeigen"
        title="Klicken oder Hovern für Praxistipps"
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      {isOpen && (
        <div className="absolute left-0 bottom-full mb-1.5 z-40 w-64 p-2.5 bg-slate-900 text-white text-xs font-normal rounded-lg shadow-xl leading-relaxed animate-in fade-in zoom-in-95 duration-150">
          {content}
          <div className="absolute top-full left-4 -mt-1 border-4 border-transparent border-t-slate-900" />
        </div>
      )}
    </div>
  );
}

export function UploadTab() {
  const [image, setImage] = useState<string>("");
  const [name, setName] = useState("");
  const [trainer, setTrainer] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [type, setType] = useState("");
  const [players, setPlayers] = useState("");
  const [phase, setPhase] = useState(""); // Spielphase (gamePhase)
  const [trainingPhase, setTrainingPhase] = useState(""); // Aufwärmen / Hauptteil / Schlussteil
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

  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = useCallback(async () => {
    if (!image) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlende Grafik",
        message: "Bitte lade ein Bild oder eine Skizze deiner Übung hoch.",
        type: 'error'
      });
      return;
    }

    setIsSaving(true);
    try {
      await saveExercise({
        name: name.trim() || "Übung ohne Titel",
        trainer: trainer.trim() || "Trainer",
        goal: goals,
        type: type.trim(),
        players: players.trim(),
        phase: trainingPhase,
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
      setTrainingPhase("");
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
    } finally {
      setIsSaving(false);
    }
  }, [name, trainer, goals, type, players, phase, trainingPhase, principles, methods, organization, procedure, variations, coaching, image, isHidden]);

  // Global Keyboard Shortcuts (Cmd+S / Ctrl+S to save)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  return (
    <>
      <Popup 
        isOpen={popupConfig.isOpen} 
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />

      <div className="space-y-6 max-w-6xl mx-auto pb-12">
        {/* Sticky Action Header */}
        <div className="bg-white/95 backdrop-blur-xs border border-slate-200/80 rounded-xl p-4 sm:p-5 shadow-2xs sticky top-0 z-30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Neue Übung anlegen</h2>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/70">
                <Command className="w-3 h-3 text-slate-400" /> ⌘S / Strg+S zum Speichern
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Lade eine Skizze hoch und pflege die Taktik- und Coaching-Details für die Sammlung.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 px-3 text-xs text-blue-700 hover:text-blue-800 bg-blue-50/50 hover:bg-blue-100 border-blue-200 gap-1.5 shadow-2xs rounded-lg transition-colors cursor-pointer"
              onClick={handleOptimizeAll}
              disabled={isOptimizing || (!procedure.trim() && !variations.trim() && !coaching.trim() && !organization.trim())}
              title="Formulierungen und Ablaufbeschreibungen automatisch harmonisieren"
            >
              {isOptimizing ? <Loader2 size={13} className="animate-spin text-blue-600" /> : <Wand2 size={13} className="text-blue-600" />}
              <span>Texte harmonisieren (KI)</span>
            </Button>

            <Button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="h-9 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs gap-1.5 transition-colors cursor-pointer"
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Übung speichern</span>
            </Button>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column (65%): Image & Description texts */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Exercise Name & Image Dropzone Card */}
            <Card className="border border-slate-200/80 shadow-2xs rounded-xl bg-white overflow-hidden">
              <CardHeader className="p-4 sm:p-5 border-b border-slate-100 bg-white">
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    Übungsname & Skizze
                    <FormFieldTooltip content="Wähle einen prägnanten Namen und lade eine saubere Zeichnung hoch. Die Skizze ist das visuelle Herzstück der Übungskarte." />
                  </span>
                  {image && (
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200/60 inline-flex items-center gap-1">
                      <Check className="w-3 h-3" /> Skizze bereit
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="exercise-name-input" className="text-xs font-semibold text-slate-700">
                    Name der Übung <span className="text-rose-500">*</span>
                  </Label>
                  <Input 
                    id="exercise-name-input"
                    value={name} 
                    onChange={e => setName(e.target.value)} 
                    placeholder="z.B. 4v4+3 Ballhalten im Zentrum mit Spielverlagerung" 
                    className="h-10 text-sm border-slate-200 focus:ring-emerald-500/20"
                  />
                </div>

                {/* Drag-and-drop Image Area */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-slate-700">
                      Übungsskizze <span className="text-rose-500">*</span>
                    </Label>
                    {image && (
                      <HoldToDeleteButton
                        type="button"
                        onHoldComplete={() => setImage("")}
                        className="text-xs text-rose-600 hover:text-rose-700 font-medium inline-flex items-center gap-1 cursor-pointer"
                        title="Bild entfernen"
                      >
                        <Trash2 className="w-3 h-3" /> Entfernen
                      </HoldToDeleteButton>
                    )}
                  </div>

                  <div 
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-xl p-5 sm:p-6 flex flex-col items-center justify-center transition-all relative overflow-hidden ${
                      isDragging 
                        ? 'border-emerald-500 bg-emerald-50/40 ring-4 ring-emerald-500/10' 
                        : image 
                          ? 'border-slate-200/80 bg-slate-50/50' 
                          : 'border-slate-200/90 bg-slate-50/60 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      onChange={handleImageUpload}
                      title="Klicke oder ziehe eine Bilddatei hierher"
                    />

                    {image ? (
                      <div className="w-full flex flex-col items-center space-y-3">
                        <img 
                          src={image} 
                          alt="Übungsskizze Vorschau" 
                          className="max-h-72 w-auto object-contain rounded-lg border border-slate-200/80 shadow-2xs bg-white p-1" 
                        />
                        <p className="text-[11px] text-slate-500 font-medium">
                          Klicke oder ziehe ein anderes Bild hierher, um die Skizze zu ersetzen.
                        </p>
                      </div>
                    ) : (
                      <div className="text-center space-y-2 pointer-events-none py-4">
                        <div className="w-12 h-12 rounded-xl bg-white border border-slate-200/80 text-slate-400 flex items-center justify-center mx-auto shadow-2xs">
                          <UploadCloud className="w-6 h-6 text-slate-400" />
                        </div>
                        <div>
                          <p className="text-xs sm:text-sm font-semibold text-slate-700">Klicke zum Auswählen oder ziehe die Skizze hierher</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">Unterstützt PNG, JPG, JPEG oder WebP</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Description Texts Card */}
            <Card className="border border-slate-200/80 shadow-2xs rounded-xl bg-white overflow-hidden">
              <CardHeader className="p-4 sm:p-5 border-b border-slate-100 bg-white">
                <CardTitle className="text-sm font-bold text-slate-900 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    Beschreibung & Ablauf
                    <FormFieldTooltip content="Strukturiere deine Übung klar: Organisation für den Aufbau, Ablauf für die Bewegung der Spieler, Coaching für deine Trainerhinweise." />
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    Strukturierte Praxisanleitung
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Organisation</Label>
                    <FormFieldTooltip content="Spielfeldmaße (z.B. 30x25m), Markierungshütchen, Torpositionen, Bälle und Leibchenfarben." />
                  </div>
                  <Textarea 
                    value={organization} 
                    onChange={e => setOrganization(e.target.value)} 
                    placeholder="z.B. Spielfeld 35x25 Meter markieren. Zwei Teams à 4 Spieler plus 3 neutrale Anspieler (gelb) im Zentrum..."
                    className="min-h-[80px] text-xs sm:text-sm border-slate-200 focus:ring-emerald-500/20 leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Ablauf</Label>
                    <FormFieldTooltip content="Schritt-für-Schritt-Ablauf: Wer eröffnet? Wie läuft die Ballzirkulation? Wann fällt ein Punkt? Was passiert bei Ballverlust?" />
                  </div>
                  <Textarea 
                    value={procedure} 
                    onChange={e => setProcedure(e.target.value)} 
                    placeholder="z.B. Team Rot eröffnet vom Rand. Die neutralen Spieler unterstützen stets das ballbesitzende Team. Nach 8 Kontakten darf auf die Minitore abgeschlossen werden..."
                    className="min-h-[110px] text-xs sm:text-sm border-slate-200 focus:ring-emerald-500/20 leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Variationsmöglichkeiten</Label>
                    <FormFieldTooltip content="Möglichkeiten zur Steuerung von Tempo, Druck oder Komplexität (z.B. Kontaktbegrenzung, neutralen Spieler herausnehmen, Spielfeld verengen)." />
                  </div>
                  <Textarea 
                    value={variations} 
                    onChange={e => setVariations(e.target.value)} 
                    placeholder="z.B. 1. Kontaktbegrenzung auf max. 2 Kontakte. 2. Zeitdruck: Abschluss muss innerhalb von 6 Sekunden erfolgen..."
                    className="min-h-[90px] text-xs sm:text-sm border-slate-200 focus:ring-emerald-500/20 leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Coachingpunkte</Label>
                    <FormFieldTooltip content="Detailhinweise für den Trainer: Worauf wird korrigiert? (z.B. offene Körperstellung, Vororientierung, Passschärfe, Nachrücken)." />
                  </div>
                  <Textarea 
                    value={coaching} 
                    onChange={e => setCoaching(e.target.value)} 
                    placeholder="z.B. • Offene Stellung vor der Ballannahme • Passqualität mit Innenseite • Sofortiges Umschalten und Gegenpressing bei Ballverlust"
                    className="min-h-[100px] text-xs sm:text-sm border-slate-200 focus:ring-emerald-500/20 leading-relaxed"
                  />
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Right Column (35%): Taxonomie & Metadaten (Sticky) */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            
            <Card className="border border-slate-200/80 shadow-2xs rounded-xl bg-white overflow-hidden">
              <CardHeader className="p-4 sm:p-5 border-b border-slate-100 bg-white">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    Metadaten & Taxonomie
                    <FormFieldTooltip content="Diese Parameter ermöglichen schnelles Suchen, präzises Filtern und die automatische Wochenplanung." />
                  </CardTitle>
                  
                  {isSuperuser && (
                    <label 
                      htmlFor="hidden-upload-toggle" 
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                        isHidden 
                          ? 'bg-amber-50 text-amber-800 border-amber-200' 
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                      title="Versteckte Übungen sind nur für Superuser sichtbar"
                    >
                      {isHidden ? <EyeOff className="w-3 h-3 text-amber-600" /> : <Eye className="w-3 h-3 text-slate-400" />}
                      <span>{isHidden ? "Versteckt" : "Sichtbar"}</span>
                      <input 
                        id="hidden-upload-toggle"
                        type="checkbox" 
                        checked={isHidden} 
                        onChange={(e) => setIsHidden(e.target.checked)}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </CardHeader>

              <CardContent className="p-4 sm:p-5 space-y-4">
                
                {/* Trainer */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Trainer</Label>
                    <FormFieldTooltip content="Wer hat diese Übung erstellt oder eingebracht?" />
                  </div>
                  <ComboboxInput 
                    options={existingTrainers} 
                    value={trainer} 
                    onValueChange={setTrainer} 
                    placeholder="z.B. Max Mustermann" 
                  />
                </div>

                {/* Trainingsziele */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Trainingsziel(e)</Label>
                    <FormFieldTooltip content="Hauptziel(e) der Übung (z.B. Umschaltspiel, Passspiel, Spielverlagerung, Torabschluss)." />
                  </div>
                  <MultiSelectCombobox 
                    options={existingGoals} 
                    selectedValues={goals} 
                    onValuesChange={setGoals} 
                    placeholder="Trainingsziel(e) wählen..." 
                  />
                </div>

                {/* Trainingstyp */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Trainingstyp</Label>
                    <FormFieldTooltip content="Art der Übung (z.B. Spielform, Passform, Torschuss, Athletik)." />
                  </div>
                  <ComboboxInput 
                    options={existingTypes} 
                    value={type} 
                    onValueChange={setType} 
                    placeholder="z.B. Spielform, Torschuss" 
                  />
                </div>

                {/* Trainingsphase */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label htmlFor="upload-training-phase" className="text-xs font-semibold text-slate-700">Trainingsphase</Label>
                    <FormFieldTooltip content="Wo steht die Übung in der Einheit: Aufwärmen, Hauptteil oder Schlussteil." />
                  </div>
                  <select
                    id="upload-training-phase"
                    value={trainingPhase}
                    onChange={e => setTrainingPhase(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">Wählen...</option>
                    <option value="Aufwärmen">Aufwärmen</option>
                    <option value="Hauptteil">Hauptteil</option>
                    <option value="Schlussteil">Schlussteil</option>
                  </select>
                </div>

                {/* Spieleranzahl */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Spieleranzahl</Label>
                    <FormFieldTooltip content="Empfohlene Gruppengröße (z.B. '8-12 Spieler', '16+2 TW')." />
                  </div>
                  <Input 
                    value={players} 
                    onChange={e => setPlayers(e.target.value)} 
                    placeholder="z.B. 10 Spieler + 2 TW" 
                    className="h-9 text-xs sm:text-sm border-slate-200"
                  />
                </div>

                {/* Spielphase & Unterphasen */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Spielphase & Unterphasen</Label>
                    <FormFieldTooltip content="Definiert, in welchem Spielkontext die Übung stattfindet (Ballbesitz, Umschaltspiel defensiv/offensiv, Gegner ballbesitzend)." />
                  </div>
                  <GamePhaseSelect 
                    value={phase} 
                    onChange={setPhase} 
                    placeholder="Spielphase wählen..." 
                  />
                </div>

                {/* Prinzip(ien) */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Taktische Prinzipien</Label>
                    <FormFieldTooltip content="Konkrete Verhaltensregeln nach Spielphasen (z.B. Spiel in die Tiefe, Raumverengung, Zweikampfführung)." />
                  </div>
                  <PrincipleSelect 
                    multiple
                    selectedValues={principles} 
                    onValuesChange={setPrinciples} 
                    placeholder="Prinzipien nach Phase wählen..." 
                  />
                </div>

                {/* Methoden */}
                <div className="space-y-1.5">
                  <div className="flex items-center">
                    <Label className="text-xs font-semibold text-slate-700">Methoden & Steuerungsformen</Label>
                    <FormFieldTooltip content="Methodische Hilfsmittel: Provokationsregeln, Überzahl/Unterzahl, Zeitdruck, Zonenbeschränkung." />
                  </div>
                  <ComboboxInput 
                    options={existingMethods} 
                    value={methods} 
                    onValueChange={setMethods} 
                    placeholder="z.B. Provokationsregeln, Zeitdruck" 
                  />
                </div>

                {/* Bottom Submit in Sidebar */}
                <div className="pt-2">
                  <Button 
                    type="button"
                    onClick={handleSave} 
                    disabled={isSaving}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-11 text-sm font-semibold rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                    Übung speichern (⌘S)
                  </Button>
                </div>

              </CardContent>
            </Card>

          </div>

        </div>
      </div>

      {/* AI Optimization Modal */}
      {showOptimizationModal && optimizedData && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 border border-slate-200">
            {/* Header */}
            <div className="bg-slate-900 text-white px-5 py-4 flex justify-between items-center shrink-0 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/30">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base leading-tight">Texte harmonisieren & verfeinern</h3>
                  <p className="text-xs text-slate-400">Vergleiche die KI-Optimierung auf einheitliche Fußball-Fachsprache und Lesbarkeit.</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setShowOptimizationModal(false)}
                className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            {/* Content (Scrollable comparison) */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 bg-slate-50/70">
              <div className="bg-blue-50/70 border border-blue-200/70 p-3 rounded-xl text-xs text-blue-900 leading-relaxed flex items-start gap-2.5">
                <ClipboardList className="w-4 h-4 shrink-0 text-blue-600 mt-0.5" />
                <span>
                  Prüfe hier die Änderungen im direkten Vergleich. Du kannst die optimierten Texte mit einem Klick für alle Bereiche übernehmen.
                </span>
              </div>

              {/* Organisation comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs">
                <div className="bg-slate-100/80 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-xs text-slate-700">Organisation</span>
                  {organization.trim() !== (optimizedData.organization || "").trim() && (
                    <span className="text-[11px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-lg">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-3.5 bg-slate-50/30">
                    <span className="text-xs font-bold text-slate-400 block mb-1">Dein Original:</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{organization || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-3.5 bg-blue-50/20">
                    <span className="text-xs font-bold text-blue-600 block mb-1">Optimierte Fassung:</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.organization || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>

              {/* Ablauf comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs">
                <div className="bg-slate-100/80 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-xs text-slate-700">Ablauf</span>
                  {procedure.trim() !== optimizedData.procedure.trim() && (
                    <span className="text-[11px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-lg">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-3.5 bg-slate-50/30">
                    <span className="text-xs font-bold text-slate-400 block mb-1">Dein Original:</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{procedure || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-3.5 bg-blue-50/20">
                    <span className="text-xs font-bold text-blue-600 block mb-1">Optimierte Fassung:</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.procedure || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>

              {/* Variationsmöglichkeiten comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs">
                <div className="bg-slate-100/80 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-xs text-slate-700">Variationsmöglichkeiten</span>
                  {variations.trim() !== optimizedData.variations.trim() && (
                    <span className="text-[11px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-lg">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-3.5 bg-slate-50/30">
                    <span className="text-xs font-bold text-slate-400 block mb-1">Dein Original:</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{variations || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-3.5 bg-blue-50/20">
                    <span className="text-xs font-bold text-blue-600 block mb-1">Optimierte Fassung:</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.variations || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>

              {/* Coachingpunkte comparison */}
              <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-2xs">
                <div className="bg-slate-100/80 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-xs text-slate-700">Coaching-Punkte</span>
                  {coaching.trim() !== optimizedData.coaching.trim() && (
                    <span className="text-[11px] bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded-lg">Optimiert</span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-100">
                  <div className="p-3.5 bg-slate-50/30">
                    <span className="text-xs font-bold text-slate-400 block mb-1">Dein Original:</span>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">{coaching || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                  <div className="p-3.5 bg-blue-50/20">
                    <span className="text-xs font-bold text-blue-600 block mb-1">Optimierte Fassung:</span>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed font-medium">{optimizedData.coaching || <span className="italic text-slate-400">Keine Angabe</span>}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="bg-white px-5 py-3.5 flex flex-col sm:flex-row gap-2 sm:justify-between items-center shrink-0 border-t border-slate-100">
              <Button 
                type="button"
                variant="ghost" 
                onClick={() => setShowOptimizationModal(false)}
                className="w-full sm:w-auto text-slate-600 hover:text-slate-900 text-xs font-semibold"
              >
                Verwerfen
              </Button>
              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                <Button 
                  type="button"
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
                  className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold h-9 px-4 rounded-lg shadow-2xs"
                >
                  <Check className="w-3.5 h-3.5 mr-1.5" />
                  Optimierte Texte übernehmen
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
