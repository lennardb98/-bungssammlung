import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";
import { useAuth } from "./AuthProvider";
import { subscribeToUsers, saveExercise, updateExercise, subscribeToExercises } from "@/lib/db";
import { DesignerToolbar } from "./designer/DesignerToolbar";
import { DesignerCanvas } from "./designer/DesignerCanvas";
import { Save, Layout, ClipboardList, FolderOpen, Users, Target, User as UserIcon, Wand2, Check, X as CloseIcon, Loader2 } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { Exercise, UserProfile } from "@/types";
import { generateFrameImages } from "@/lib/canvasUtils";
import { checkTextQuality } from "../services/geminiService";

interface DesignerTabProps {
  editExercise?: Exercise | null;
  onSaveComplete?: () => void;
}

export function DesignerTab({ editExercise, onSaveComplete }: DesignerTabProps) {
  const { user, profile, isSuperuser } = useAuth();
  // Canvas State
  const [frames, setFrames] = useState<{id: string, elements: any[]}[]>([{ id: 'frame-1', elements: [] }]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const elements = frames[currentFrameIndex]?.elements || [];
  
  // History Undo State
  const [history, setHistory] = useState<{id: string, elements: any[]}[][]>([]);
  const framesRef = useRef(frames);
  useEffect(() => {
    framesRef.current = frames;
  }, [frames]);

  const saveHistory = React.useCallback(() => {
    setHistory(prev => {
      const stateToSave = JSON.parse(JSON.stringify(framesRef.current));
      const nextHistory = [...prev, stateToSave];
      if (nextHistory.length > 50) {
        nextHistory.shift();
      }
      return nextHistory;
    });
  }, []);

  const undo = React.useCallback(() => {
    if (history.length === 0) return;
    setHistory(prev => {
      const newHistory = [...prev];
      const previousState = newHistory.pop();
      if (previousState) {
        setFrames(previousState);
        if (currentFrameIndex >= previousState.length) {
          setCurrentFrameIndex(previousState.length - 1);
        }
      }
      return newHistory;
    });
  }, [history, currentFrameIndex]);

  const setElements = React.useCallback((newElements: any[] | ((prev: any[]) => any[])) => {
    setFrames(prevFrames => {
      const newFrames = [...prevFrames];
      if (!newFrames[currentFrameIndex]) return prevFrames;
      const currentElements = newFrames[currentFrameIndex].elements;
      newFrames[currentFrameIndex].elements = typeof newElements === 'function' ? newElements(currentElements) : newElements;
      return newFrames;
    });
  }, [currentFrameIndex]);

  const [selectedTool, setSelectedTool] = useState('select');
  const [markDashed, setMarkDashed] = useState(false);
  const [coneColor, setConeColor] = useState('#f97316');
  const [playerColor, setPlayerColor] = useState('#ef4444');
  const [lineColor, setLineColor] = useState('#000000');
  const [goalType, setGoalType] = useState('7m');
  const [showConePicker, setShowConePicker] = useState(false);
  const [showPlayerPicker, setShowPlayerPicker] = useState(false);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [showLinePicker, setShowLinePicker] = useState(false);
  const [fieldType, setFieldType] = useState('full');
  const [useGrid, setUseGrid] = useState(false);
  const [markShape, setMarkShape] = useState('line');

  // Form State
  const [name, setName] = useState("");
  const [trainer, setTrainer] = useState("");
  const [trainerId, setTrainerId] = useState("");
  const [goals, setGoals] = useState<string[]>([]);
  const [type, setType] = useState("");
  const [players, setPlayers] = useState("");
  const [phase, setPhase] = useState("");
  const [principles, setPrinciples] = useState<string[]>([]);
  const [methods, setMethods] = useState("");
  const [procedure, setProcedure] = useState("");
  const [variations, setVariations] = useState("");
  const [coaching, setCoaching] = useState("");
  const [isHidden, setIsHidden] = useState(false);

  // AI State
  const [aiLoading, setAiLoading] = useState<Record<string, boolean>>({});
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, string>>({});

  const [existingTypes, setExistingTypes] = useState<string[]>([]);
  const [existingPrinciples, setExistingPrinciples] = useState<string[]>([]);
  const [existingMethods, setExistingMethods] = useState<string[]>([]);
  const [existingTrainers, setExistingTrainers] = useState<string[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [existingGoals, setExistingGoals] = useState<string[]>([]);

  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });

  const canvasRef = useRef<any>(null);

  useEffect(() => {
    const unsubscribeEx = subscribeToExercises((exercises) => {
      setExistingTypes(Array.from(new Set(exercises.map(e => e.type).filter(Boolean))));
      setExistingPrinciples(Array.from(new Set(exercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])))).filter(Boolean) as string[]);
      setExistingMethods(Array.from(new Set(exercises.map(e => e.methods).filter(Boolean))));
      setExistingTrainers(Array.from(new Set(exercises.map(e => e.trainer).filter(Boolean))) as string[]);
      setExistingGoals(Array.from(new Set(exercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])))).filter(Boolean) as string[]);
    });
    const unsubUsers = subscribeToUsers(setAllUsers);
    return () => {
      unsubscribeEx();
      unsubUsers();
    };
  }, []);

  useEffect(() => {
    if (user && !editExercise) {
      setTrainer(profile?.displayName || user.displayName || "");
      setTrainerId(user.uid);
    }
  }, [user, profile, editExercise]);

  useEffect(() => {
    if (editExercise) {
      setName(editExercise.name || "");
      setTrainer(editExercise.trainer || "");
      setTrainerId(editExercise.trainerId || "");
      setGoals(Array.isArray(editExercise.goal) ? editExercise.goal : (editExercise.goal ? [editExercise.goal] : []));
      setType(editExercise.type || "");
      setPlayers(editExercise.players || "");
      setPhase(editExercise.phase || "");
      setPrinciples(Array.isArray(editExercise.principle) ? editExercise.principle : (editExercise.principle ? [editExercise.principle] : []));
      setMethods(editExercise.methods || "");
      setProcedure(editExercise.procedure || "");
      setVariations(editExercise.variations || "");
      setCoaching(editExercise.coaching || "");
      setIsHidden(!!editExercise.isHidden);
      
      if (editExercise.frames && editExercise.frames.length > 0) {
        const loadedFrames = editExercise.frames.map((f, i) => {
          let els = [];
          try { 
            const parsed = typeof f.canvasState === 'string' ? JSON.parse(f.canvasState) : f.canvasState;
            els = parsed.elements || parsed;
          } catch (e) {
            console.error("Error parsing frame canvasState", e);
          }
          return { id: `frame-${i}`, elements: els };
        });
        setFrames(loadedFrames);
        setCurrentFrameIndex(0);
        try {
          const firstState = editExercise.frames[0].canvasState;
          const firstParsed = typeof firstState === 'string' ? JSON.parse(firstState) : firstState;
          if (firstParsed && firstParsed.fieldType) setFieldType(firstParsed.fieldType);
        } catch (e) {}
      } else if (editExercise.canvasState) {
        try {
          const parsed = typeof editExercise.canvasState === 'string' ? JSON.parse(editExercise.canvasState) : editExercise.canvasState;
          const els = parsed.elements || parsed;
          setFrames([{ id: 'frame-1', elements: els }]);
          if (parsed && parsed.fieldType) setFieldType(parsed.fieldType);
        } catch (e) {
          console.error("Failed to parse canvas state", e);
        }
      } else {
        setFrames([{ id: 'frame-1', elements: [] }]);
      }
    }
  }, [editExercise]);

  useEffect(() => {
    if (trainerId && allUsers.length > 0) {
      const found = allUsers.find(u => u.uid === trainerId);
      if (found) {
        setTrainer(found.displayName || found.email);
      }
    }
  }, [allUsers, trainerId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        const target = e.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [undo]);

  const handleSaveToDatabase = async () => {
    if (!name || !trainer || goals.length === 0 || !type || !players || !phase || principles.length === 0 || !procedure || !coaching) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlende Angaben",
        message: "Bitte fülle alle Felder aus (inkl. mindestens einem Trainingsziel und Prinzip), bevor du die Übung speicherst.",
        type: 'error'
      });
      return;
    }

    const framesData = frames.map(f => {
      const { dataUrl, croppedDataUrl } = generateFrameImages(f.elements, fieldType);
      return {
        image: dataUrl,
        imageCropped: croppedDataUrl,
        canvasState: JSON.stringify({ elements: f.elements, fieldType })
      };
    });

    if (framesData.length === 0 || !framesData[0].image) {
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Fehler beim Erstellen der Grafik.",
        type: 'error'
      });
      return;
    }

    const firstFrame = framesData[0];
    const image = firstFrame.image;
    const imageCropped = firstFrame.imageCropped;
    const canvasState = firstFrame.canvasState;

    try {
      if (editExercise && editExercise.id) {
        await updateExercise(editExercise.id, {
          name, trainer, trainerId, goal: goals, type, players, phase, principle: principles, methods, procedure, variations, coaching, image, imageCropped, canvasState, frames: framesData,
          isHidden
        });
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Übung erfolgreich aktualisiert.",
          type: 'success'
        });
        if (onSaveComplete) onSaveComplete();
      } else {
        await saveExercise({
          name, trainer, trainerId, goal: goals, type, players, phase, principle: principles, methods, procedure, variations, coaching, image, imageCropped, canvasState, frames: framesData,
          createdBy: user?.uid || "",
          isHidden
        });
        // Reset form
        setName("");
        setTrainer("");
        setGoals([]);
        setType("");
        setPlayers("");
        setPhase("");
        setPrinciples([]);
        setMethods("");
        setProcedure("");
        setVariations("");
        setCoaching("");
        setElements([]);
        
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Übung erfolgreich zur Sammlung hinzugefügt.",
          type: 'success'
        });
        if (onSaveComplete) onSaveComplete();
      }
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

  const handleAiCheck = async (field: string, text: string, context: string) => {
    if (!text.trim()) return;
    
    setAiLoading(prev => ({ ...prev, [field]: true }));
    try {
      const suggestion = await checkTextQuality(text, context);
      if (suggestion && suggestion !== text) {
        setAiSuggestions(prev => ({ ...prev, [field]: suggestion }));
      } else if (suggestion === text) {
        setPopupConfig({
          isOpen: true,
          title: "Alles super!",
          message: "Die KI hat keine Fehler gefunden und die Lesbarkeit ist bereits sehr gut.",
          type: 'info'
        });
      }
    } catch (error: any) {
      setPopupConfig({
        isOpen: true,
        title: "KI Fehler",
        message: error.message,
        type: 'error'
      });
    } finally {
      setAiLoading(prev => ({ ...prev, [field]: false }));
    }
  };

  const applyAiSuggestion = (field: string, setter: (val: string) => void) => {
    const suggestion = aiSuggestions[field];
    if (suggestion) {
      setter(suggestion);
      setAiSuggestions(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const AiCheckButton = ({ field, text, context, setter }: { field: string, text: string, context: string, setter: (val: string) => void }) => {
    const isLoading = aiLoading[field];
    const suggestion = aiSuggestions[field];

    if (!isSuperuser) return null;

    return (
      <div className="space-y-2 mt-1">
        <div className="flex justify-end">
          <Button 
            variant="ghost" 
            size="sm" 
            className="h-7 px-2 text-[10px] font-bold uppercase tracking-wider text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 gap-1.5"
            onClick={() => handleAiCheck(field, text, context)}
            disabled={isLoading || !text.trim()}
          >
            {isLoading ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
            KI-Check
          </Button>
        </div>
        
        {suggestion && (
          <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 animate-in fade-in slide-in-from-top-2">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">KI Vorschlag:</span>
              <div className="flex gap-1">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 text-red-500 hover:text-red-600 hover:bg-red-100 rounded-full"
                  onClick={() => setAiSuggestions(prev => {
                    const next = { ...prev };
                    delete next[field];
                    return next;
                  })}
                >
                  <CloseIcon size={14} />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-6 w-6 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100 rounded-full"
                  onClick={() => applyAiSuggestion(field, setter)}
                >
                  <Check size={14} />
                </Button>
              </div>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed italic">"{suggestion}"</p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <Popup 
        isOpen={popupConfig.isOpen} 
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">{editExercise ? "Grafik bearbeiten" : "Grafik erstellen"}</h2>
          <p className="text-muted-foreground">{editExercise ? "Bearbeite die Grafik und Details deiner Übung." : "Zeichne eine Übung und speichere sie direkt in der Datenbank."}</p>
        </div>
        <div className="flex gap-2">
          {editExercise && (
            <Button variant="outline" onClick={() => onSaveComplete && onSaveComplete()} className="rounded-xl shadow-sm transition-all">
              Abbrechen
            </Button>
          )}
          <Button onClick={handleSaveToDatabase} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition-all">
            <Save size={16} /> {editExercise ? "Übung aktualisieren" : "Als Übung speichern"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-8">
        {/* Left Column: Designer */}
        <div className="flex-1 flex flex-col items-center">
          <DesignerToolbar
            fieldType={fieldType} setFieldType={setFieldType}
            useGrid={useGrid} setUseGrid={setUseGrid}
            selectedTool={selectedTool} setSelectedTool={setSelectedTool}
            coneColor={coneColor} setConeColor={setConeColor}
            playerColor={playerColor} setPlayerColor={setPlayerColor}
            lineColor={lineColor} setLineColor={setLineColor}
            goalType={goalType} setGoalType={setGoalType}
            showConePicker={showConePicker} setShowConePicker={setShowConePicker}
            showPlayerPicker={showPlayerPicker} setShowPlayerPicker={setShowPlayerPicker}
            showGoalPicker={showGoalPicker} setShowGoalPicker={setShowGoalPicker}
            showLinePicker={showLinePicker} setShowLinePicker={setShowLinePicker}
            markDashed={markDashed} setMarkDashed={setMarkDashed}
            markShape={markShape} setMarkShape={setMarkShape}
            undo={undo}
            canUndo={history.length > 0}
          />
          <DesignerCanvas
            ref={canvasRef}
            elements={elements} setElements={setElements}
            selectedTool={selectedTool}
            coneColor={coneColor}
            playerColor={playerColor}
            lineColor={lineColor}
            goalType={goalType}
            fieldType={fieldType}
            useGrid={useGrid}
            markDashed={markDashed}
            markShape={markShape}
            onSaveHistory={saveHistory}
          />

          {/* Frames UI */}
          <div className="w-full max-w-[800px] mt-4 flex items-center gap-2 overflow-x-auto pb-2">
            {frames.map((frame, idx) => (
              <div 
                key={frame.id} 
                className={`relative flex-shrink-0 w-24 h-16 rounded-lg border-2 cursor-pointer overflow-hidden transition-all ${currentFrameIndex === idx ? 'border-emerald-500 shadow-md' : 'border-slate-200 hover:border-emerald-300'}`}
                onClick={() => setCurrentFrameIndex(idx)}
              >
                <div className="absolute inset-0 bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
                  Bild {idx + 1}
                </div>
                {frames.length > 1 && (
                  <button 
                    className="absolute top-1 right-1 bg-white/80 hover:bg-red-100 text-red-600 rounded-full w-5 h-5 flex items-center justify-center z-10"
                    onClick={(e) => {
                      e.stopPropagation();
                      saveHistory();
                      const newFrames = frames.filter((_, i) => i !== idx);
                      setFrames(newFrames);
                      if (currentFrameIndex >= newFrames.length) {
                        setCurrentFrameIndex(newFrames.length - 1);
                      } else if (currentFrameIndex > idx) {
                        setCurrentFrameIndex(currentFrameIndex - 1);
                      }
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            
            <button 
              className="flex-shrink-0 w-24 h-16 rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 flex flex-col items-center justify-center text-slate-500 hover:text-emerald-600 transition-all"
              onClick={() => {
                saveHistory();
                const newFrame = { id: `frame-${Date.now()}`, elements: JSON.parse(JSON.stringify(elements)) };
                setFrames([...frames, newFrame]);
                setCurrentFrameIndex(frames.length);
              }}
            >
              <span className="text-xl leading-none">+</span>
              <span className="text-[10px] font-bold uppercase mt-1">Duplizieren</span>
            </button>
            
            <button 
              className="flex-shrink-0 w-24 h-16 rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 flex flex-col items-center justify-center text-slate-500 hover:text-emerald-600 transition-all"
              onClick={() => {
                saveHistory();
                const newFrame = { id: `frame-${Date.now()}`, elements: [] };
                setFrames([...frames, newFrame]);
                setCurrentFrameIndex(frames.length);
              }}
            >
              <span className="text-xl leading-none">+</span>
              <span className="text-[10px] font-bold uppercase mt-1">Neu</span>
            </button>
          </div>
        </div>

        {/* Right Column: Form */}
        <div className="w-full xl:w-[400px] shrink-0">
          <Card>
            <CardHeader className="relative">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle>Übungsdetails</CardTitle>
                  <CardDescription>Fülle die Informationen für die Datenbank aus.</CardDescription>
                </div>
                {isSuperuser && (
                  <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-100">
                    <Label htmlFor="hidden-toggle" className="text-[10px] font-bold uppercase cursor-pointer text-amber-700">Versteckt</Label>
                    <input 
                      id="hidden-toggle"
                      type="checkbox" 
                      checked={isHidden} 
                      onChange={(e) => setIsHidden(e.target.checked)}
                      className="w-4 h-4 accent-amber-500 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Name der Übung *</Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="z.B. 4v4 auf 2 Tore" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainer</Label>
                  {isSuperuser ? (
                    <Select value={trainerId} onValueChange={(val) => {
                      setTrainerId(val);
                      const selected = allUsers.find(u => u.uid === val);
                      if (selected) setTrainer(selected.displayName || selected.email);
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Trainer wählen" />
                      </SelectTrigger>
                      <SelectContent>
                        {allUsers.map(u => (
                          <SelectItem key={u.uid} value={u.uid}>{u.displayName || u.email}</SelectItem>
                        ))}
                        {trainerId && !allUsers.find(u => u.uid === trainerId) && (
                          <SelectItem value={trainerId}>{trainer || "Unbekannter Trainer"}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input value={trainer} disabled className="bg-slate-50" />
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Spieleranzahl</Label>
                  <Input value={players} onChange={e => setPlayers(e.target.value)} placeholder="z.B. 8-12" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainingsziel(e)</Label>
                  <MultiSelectCombobox options={existingGoals} selectedValues={goals} onValuesChange={setGoals} placeholder="Wählen..." />
                </div>
                <div className="space-y-2">
                  <Label>Kategorie</Label>
                  <ComboboxInput options={existingTypes} value={type} onValueChange={setType} placeholder="Wählen..." />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainingsphase</Label>
                  <Select value={phase} onValueChange={setPhase}>
                    <SelectTrigger><SelectValue placeholder="Wählen..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Aufwärmen">Aufwärmen</SelectItem>
                      <SelectItem value="Hauptteil">Hauptteil</SelectItem>
                      <SelectItem value="Schlussteil">Schlussteil</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Spielprinzip(ien)</Label>
                  <MultiSelectCombobox options={existingPrinciples} selectedValues={principles} onValuesChange={setPrinciples} placeholder="Wählen..." />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Ablauf</Label>
                <Textarea value={procedure} onChange={e => setProcedure(e.target.value)} placeholder="Wie läuft die Übung ab?" rows={4} />
                <AiCheckButton field="procedure" text={procedure} context="Ablauf" setter={setProcedure} />
              </div>

              <div className="space-y-2">
                <Label>Variationsmöglichkeiten (Optional)</Label>
                <Textarea value={variations} onChange={e => setVariations(e.target.value)} placeholder="Welche Variationen gibt es?" rows={3} />
                <AiCheckButton field="variations" text={variations} context="Variationsmöglichkeiten" setter={setVariations} />
              </div>

              <div className="space-y-2">
                <Label>Coachingpunkte</Label>
                <Textarea value={coaching} onChange={e => setCoaching(e.target.value)} placeholder="Worauf ist zu achten?" rows={3} />
                <AiCheckButton field="coaching" text={coaching} context="Coachingpunkte" setter={setCoaching} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
